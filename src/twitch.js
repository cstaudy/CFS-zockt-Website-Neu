import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { openProviderToken, providerTokenEncryptionStatus, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";

function twitchRedirectUri() {
  return redirectUri("twitch");
}

function tokenScope(value) {
  return Array.isArray(value) ? value.filter(item => typeof item === "string" && item).join(" ") : String(value || "").split(/[\s,]+/).filter(Boolean).join(" ");
}

function tokenResponse(data) {
  if (!data || typeof data !== "object" || typeof data.access_token !== "string" || !data.access_token ||
      typeof data.refresh_token !== "string" || !data.refresh_token || !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) return null;
  return { access_token: data.access_token, refresh_token: data.refresh_token, expires_in: Number(data.expires_in), scope: tokenScope(data.scope) };
}

function userResponse(data) {
  const user = Array.isArray(data?.data) ? data.data[0] : null;
  if (!user || typeof user.id !== "string" || !user.id || typeof user.login !== "string" || !user.login || typeof user.display_name !== "string") return null;
  return { id: user.id, login: user.login, display_name: user.display_name, email: typeof user.email === "string" ? user.email : "" };
}

function providerError(error, fallback, { unauthorized = 401 } = {}) {
  if (error instanceof ProviderHttpError) {
    if (error.code === "PROVIDER_RATE_LIMITED") return { error: `${fallback}_RATE_LIMITED`, status: 429 };
    if (error.code === "PROVIDER_UNAUTHORIZED") return { error: `${fallback}_REAUTH_REQUIRED`, status: unauthorized };
    if (["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE"].includes(error.code)) return { error: `${fallback}_UNAVAILABLE`, status: 503 };
  }
  return { error: fallback, status: 502 };
}

function connectionStatus(row) {
  return row ? tokenStatusFor(row) : "not_connected";
}

function clearOAuthCookies(res) {
  res.setHeader("set-cookie", [cookie(oauthCookieName("twitch"), "", 0), cookie("cfs_twitch_pkce", "", 0)]);
}

export function twitchConfigured() {
  try { twitchRedirectUri(); } catch { return false; }
  return Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET && providerTokenEncryptionStatus().configured);
}

export async function getTwitchStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const row = (await getPool().query("select twitch_user_id,login,display_name,email,expires_at,scope,updated_at from twitch_connections where account_id=$1", [account.id])).rows[0];
  const tokenStatus = row ? tokenStatusFor(row) : "not_connected";
  return {
    ok: true,
    configured: twitchConfigured(),
    connected: Boolean(row),
    token_status: tokenStatus,
    connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER,
    verified: false,
    account: row ? { id: row.twitch_user_id, login: row.login, display_name: row.display_name, email: row.email } : null,
    expires_at: row?.expires_at || null,
    scope: row?.scope || "",
    updated_at: row?.updated_at || null,
    sync_state: row ? "connection_saved" : "not_connected",
    sync: buildProviderSyncMetadata({ provider: "twitch", source: "twitch_helix", configured: twitchConfigured(), connection: row ? "record_present" : "not_connected", tokenStatus, availableFunctions: ["profile_read", "live_read"] })
  };
}

export async function disconnectTwitch(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`provider-refresh:twitch:${account.id}`]);
    const result = await client.query("delete from twitch_connections where account_id=$1 returning account_id", [account.id]);
    await client.query("commit");
    return { ok: true, disconnected: Boolean(result.rowCount) };
  } catch (error) {
    try { await client.query("rollback"); } catch {}
    throw error;
  } finally { client.release(); }
}

async function refreshTwitch(refreshToken) {
  const result = await providerRequest({
    provider: "twitch",
    endpoint: "token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID, client_secret: process.env.TWITCH_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: refreshToken })
  });
  return tokenResponse(result.data);
}

async function providerAccess(accountId, pool) {
  return withProviderAccess({
    pool,
    accountId,
    provider: "twitch",
    selectSql: "select access_token,refresh_token,expires_at,scope from twitch_connections where account_id=$1 for update",
    decrypt: value => openProviderToken(value),
    encrypt: value => sealProviderToken(value),
    refresh: refreshTwitch,
    persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
      const result = await client.query(
        "update twitch_connections set access_token=$2,refresh_token=$3,expires_at=now()+($4||' seconds')::interval,scope=$5,updated_at=now() where account_id=$1 and access_token=$6",
        [id, encryptedAccess, encryptedRefresh, String(token.expires_in), tokenScope(token.scope || row.scope), row.access_token]
      );
      if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
    }
  });
}

export async function syncTwitch(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const access = await providerAccess(account.id, pool);
  if (access.state !== "ready") {
    const statuses = { not_connected: { error: "TWITCH_NOT_CONNECTED", status: 404 }, authorization_required: { error: "TWITCH_REAUTH_REQUIRED", status: 409 }, temporarily_unavailable: { error: "TWITCH_SYNC_UNAVAILABLE", status: 503 }, rate_limited: { error: "TWITCH_SYNC_RATE_LIMITED", status: 429 } };
    return statuses[access.state] || { error: "TWITCH_SYNC_FAILED", status: 502 };
  }
  try {
    await providerRequest({ provider: "twitch", endpoint: "validate", headers: { Authorization: `OAuth ${access.accessToken}` } });
    const result = await providerRequest({ provider: "twitch", endpoint: "users", headers: { Authorization: `Bearer ${access.accessToken}`, "Client-Id": process.env.TWITCH_CLIENT_ID } });
    const user = userResponse(result.data);
    if (!user) return { error: "TWITCH_PROFILE_INVALID", status: 502 };
    const saved = await pool.query("update twitch_connections set twitch_user_id=$2,login=$3,display_name=$4,email=$5,updated_at=now() where account_id=$1", [account.id, user.id, user.login, user.display_name, user.email]);
    if (saved.rowCount !== 1) return { error: "TWITCH_NOT_CONNECTED", status: 404 };
    return { ok: true, connected: true, verified: true, account: user, sync_state: "sync_success", synced_at: new Date().toISOString() };
  } catch (error) {
    return providerError(error, "TWITCH_SYNC_FAILED");
  }
}

export async function startTwitch(req, res) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!twitchConfigured()) return { error: "TWITCH_NOT_CONFIGURED", status: 503 };
  const state = createOAuthState({ pkce: true });
  await getPool().query("insert into oauth_states (account_id, provider, state, expires_at) values ($1, 'twitch', $2, now()+($3 || ' seconds')::interval)", [account.id, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const params = new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID, redirect_uri: twitchRedirectUri(), response_type: "code", scope: "user:read:email", state: state.raw, code_challenge: state.challenge, code_challenge_method: "S256" });
  res.setHeader("set-cookie", [cookie(oauthCookieName("twitch"), state.raw, OAUTH_STATE_TTL_SECONDS), cookie("cfs_twitch_pkce", state.verifier, OAUTH_STATE_TTL_SECONDS)]);
  res.writeHead(302, { location: `https://id.twitch.tv/oauth2/authorize?${params}` });
  res.end();
}

export async function finishTwitch(req, res, url) {
  if (!twitchConfigured()) return { error: "TWITCH_NOT_CONFIGURED", status: 503 };
  const state = String(url.searchParams.get("state") || "");
  const cookieState = readCookie(req, oauthCookieName("twitch"));
  if (!state || !sameSecretValue(state, cookieState)) { clearOAuthCookies(res); return { error: "TWITCH_OAUTH_STATE_INVALID", status: 400 }; }
  const account = await currentAccount(req);
  if (!account) { clearOAuthCookies(res); return { error: "AUTHENTICATION_REQUIRED", status: 401 }; }
  const row = await consumeOAuthState(getPool(), { provider: "twitch", accountId: account.id, rawState: state });
  clearOAuthCookies(res);
  if (!row) return { error: "TWITCH_OAUTH_STATE_EXPIRED", status: 400 };
  if (url.searchParams.has("error") || !url.searchParams.get("code")) return { error: "TWITCH_OAUTH_DENIED", status: 400 };
  const code = String(url.searchParams.get("code"));
  try {
    const body = { client_id: process.env.TWITCH_CLIENT_ID, client_secret: process.env.TWITCH_CLIENT_SECRET, code, grant_type: "authorization_code", redirect_uri: twitchRedirectUri() };
    const verifier = readCookie(req, "cfs_twitch_pkce");
    if (!verifier || verifier.length < 43 || verifier.length > 128) return { error: "TWITCH_OAUTH_PKCE_INVALID", status: 400 };
    body.code_verifier = verifier;
    const tokenResult = await providerRequest({ provider: "twitch", endpoint: "token", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
    const token = tokenResponse(tokenResult.data);
    if (!token) return { error: "TWITCH_TOKEN_EXCHANGE_FAILED", status: 502 };
    const userResult = await providerRequest({ provider: "twitch", endpoint: "users", headers: { Authorization: `Bearer ${token.access_token}`, "Client-Id": process.env.TWITCH_CLIENT_ID } });
    const user = userResponse(userResult.data);
    if (!user) return { error: "TWITCH_PROFILE_INVALID", status: 502 };
    await getPool().query("insert into twitch_connections (account_id,twitch_user_id,login,display_name,email,access_token,refresh_token,expires_at,scope,updated_at) values ($1,$2,$3,$4,$5,$6,$7,now()+($8||' seconds')::interval,$9,now()) on conflict(account_id) do update set twitch_user_id=excluded.twitch_user_id,login=excluded.login,display_name=excluded.display_name,email=excluded.email,access_token=excluded.access_token,refresh_token=excluded.refresh_token,expires_at=excluded.expires_at,scope=excluded.scope,updated_at=now()", [row.account_id, user.id, user.login, user.display_name, user.email, sealProviderToken(token.access_token), sealProviderToken(token.refresh_token), String(token.expires_in), token.scope]);
    res.writeHead(302, { location: "/pages/integrations.html?twitch=connected" });
    res.end();
  } catch (error) {
    return providerError(error, "TWITCH_TOKEN_EXCHANGE_FAILED");
  }
}

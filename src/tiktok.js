import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { openProviderToken, providerTokenEncryptionStatus, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";

function tiktokRedirectUri() {
  return redirectUri("tiktok");
}

function tokenScope(value) {
  return Array.isArray(value) ? value.filter(item => typeof item === "string" && item).join(" ") : String(value || "").split(/[\s,]+/).filter(Boolean).join(" ");
}

function tokenResponse(data, requireRefresh = true) {
  if (!data || typeof data !== "object" || typeof data.access_token !== "string" || !data.access_token ||
      (requireRefresh && (typeof data.refresh_token !== "string" || !data.refresh_token)) ||
      !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) return null;
  return {
    access_token: data.access_token,
    refresh_token: typeof data.refresh_token === "string" && data.refresh_token ? data.refresh_token : null,
    expires_in: Number(data.expires_in),
    refresh_expires_in: Number.isFinite(Number(data.refresh_expires_in)) && Number(data.refresh_expires_in) > 0 ? Number(data.refresh_expires_in) : null,
    open_id: typeof data.open_id === "string" ? data.open_id : "",
    scope: tokenScope(data.scope)
  };
}

function userResponse(data) {
  const user = data?.data?.user;
  if (!user || typeof user !== "object") return null;
  const displayName = typeof user.display_name === "string" ? user.display_name : "";
  const avatar = typeof user.avatar_url === "string" ? user.avatar_url : "";
  const followers = Number(user.follower_count);
  return {
    display_name: displayName,
    avatar_url: avatar,
    follower_count: Number.isFinite(followers) && followers >= 0 ? followers : null
  };
}

function providerError(error, fallback, { unauthorized = 409 } = {}) {
  if (error instanceof ProviderHttpError) {
    if (error.code === "PROVIDER_RATE_LIMITED") return { error: `${fallback}_RATE_LIMITED`, status: 429 };
    if (error.code === "PROVIDER_UNAUTHORIZED") return { error: `${fallback}_REAUTH_REQUIRED`, status: unauthorized };
    if (["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE"].includes(error.code)) return { error: `${fallback}_UNAVAILABLE`, status: 503 };
  }
  return { error: fallback, status: 502 };
}

function clearOAuthCookies(res) {
  res.setHeader("set-cookie", [cookie(oauthCookieName("tiktok"), "", 0)]);
}

export function tiktokConfigured() {
  try { tiktokRedirectUri(); } catch { return false; }
  return Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET && providerTokenEncryptionStatus().configured);
}

export async function getTikTokStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const row = (await getPool().query("select open_id,scope,expires_at,updated_at from tiktok_connections where account_id=$1", [account.id])).rows[0];
  const tokenStatus = row ? tokenStatusFor(row) : "not_connected";
  return { ok: true, configured: tiktokConfigured(), connected: Boolean(row), token_status: tokenStatus, connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, verified: false, profile: row ? { open_id: row.open_id } : null, scope: row?.scope || "", expires_at: row?.expires_at || null, updated_at: row?.updated_at || null, sync_state: row ? "connection_saved" : "not_connected", sync: buildProviderSyncMetadata({ provider: "tiktok", source: "tiktok_display_api", configured: tiktokConfigured(), connection: row ? "record_present" : "not_connected", tokenStatus, availableFunctions: ["profile_read", "video_read"] }) };
}

export async function disconnectTikTok(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`provider-refresh:tiktok:${account.id}`]);
    const result = await client.query("delete from tiktok_connections where account_id=$1 returning account_id", [account.id]);
    await client.query("commit");
    return { ok: true, disconnected: Boolean(result.rowCount) };
  } catch (error) {
    try { await client.query("rollback"); } catch {}
    throw error;
  } finally { client.release(); }
}

async function refreshTikTok(refreshToken) {
  const result = await providerRequest({
    provider: "tiktok",
    endpoint: "token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
    body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY, client_secret: process.env.TIKTOK_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: refreshToken })
  });
  return tokenResponse(result.data, false);
}

async function providerAccess(accountId, pool) {
  return withProviderAccess({
    pool,
    accountId,
    provider: "tiktok",
    selectSql: "select access_token,refresh_token,expires_at,refresh_expires_at,scope from tiktok_connections where account_id=$1 for update",
    decrypt: value => openProviderToken(value),
    encrypt: value => sealProviderToken(value),
    refresh: refreshTikTok,
    persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
      const refreshExpires = token.refresh_expires_in || (row.refresh_expires_at ? null : 15_552_000);
      const result = await client.query(
        "update tiktok_connections set access_token=$2,refresh_token=$3,expires_at=now()+($4||' seconds')::interval,refresh_expires_at=case when $5 is null then refresh_expires_at else now()+($5||' seconds')::interval end,scope=$6,updated_at=now() where account_id=$1 and access_token=$7",
        [id, encryptedAccess, encryptedRefresh, String(token.expires_in), refreshExpires == null ? null : String(refreshExpires), tokenScope(token.scope || row.scope), row.access_token]
      );
      if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
    }
  });
}

export async function syncTikTok(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const access = await providerAccess(account.id, pool);
  if (access.state !== "ready") {
    const statuses = { not_connected: { error: "TIKTOK_NOT_CONNECTED", status: 404 }, authorization_required: { error: "TIKTOK_REAUTH_REQUIRED", status: 409 }, temporarily_unavailable: { error: "TIKTOK_SYNC_UNAVAILABLE", status: 503 }, rate_limited: { error: "TIKTOK_SYNC_RATE_LIMITED", status: 429 } };
    return statuses[access.state] || { error: "TIKTOK_SYNC_FAILED", status: 502 };
  }
  try {
    const result = await providerRequest({ provider: "tiktok", endpoint: "userInfo", search: { fields: "display_name,avatar_url,follower_count" }, headers: { Authorization: `Bearer ${access.accessToken}` } });
    const profile = userResponse(result.data);
    if (!profile) return { error: "TIKTOK_PROFILE_INVALID", status: 502 };
    const saved = await pool.query("update tiktok_connections set updated_at=now() where account_id=$1", [account.id]);
    if (saved.rowCount !== 1) return { error: "TIKTOK_NOT_CONNECTED", status: 404 };
    return { ok: true, connected: true, verified: true, profile, sync_state: "sync_success", synced_at: new Date().toISOString() };
  } catch (error) {
    return providerError(error, "TIKTOK_SYNC_FAILED");
  }
}

export async function publicTikTokVideos() {
  const emails = [process.env.CFS_ADMIN_DESKTOP_OWNER_EMAIL, ...String(process.env.CFS_ADMIN_EMAILS || "").split(",")].map(value => String(value || "").trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return { ok: true, connected: false, videos: [], message: "TikTok-Videos sind noch nicht veröffentlicht." };
  const pool = getPool();
  const row = (await pool.query("select c.account_id,c.scope from tiktok_connections c join accounts a on a.id=c.account_id where lower(a.email)=any($1::text[]) limit 1", [emails])).rows[0];
  if (!row) return { ok: true, connected: false, videos: [], message: "TikTok ist noch nicht verbunden." };
  if (!String(row.scope || "").split(/[ ,]+/).includes("video.list")) return { ok: true, connected: true, videos: [], scope_required: "video.list", message: "TikTok-Videos benötigen noch die Freigabe video.list." };
  const access = await providerAccess(row.account_id, pool);
  if (access.state !== "ready") {
    if (access.state === "not_connected") return { ok: true, connected: false, videos: [], message: "TikTok ist noch nicht verbunden." };
    if (access.state === "temporarily_unavailable" || access.state === "rate_limited") return { ok: false, connected: true, videos: [], state: access.state, message: "TikTok-Videos sind derzeit nicht abrufbar." };
    return { ok: false, connected: true, videos: [], state: "authorization_required", message: "TikTok benötigt eine erneute Autorisierung." };
  }
  try {
    const result = await providerRequest({ provider: "tiktok", endpoint: "videos", search: { fields: "id,title,video_description,cover_image_url,share_url,create_time" }, method: "POST", headers: { Authorization: `Bearer ${access.accessToken}`, "content-type": "application/json" }, body: JSON.stringify({ max_count: 6 }) });
    const rawVideos = Array.isArray(result.data?.data?.videos) ? result.data.data.videos : null;
    if (!rawVideos) return { ok: false, connected: true, videos: [], state: "sync_error", message: "TikTok-Videos konnten nicht validiert werden." };
    const videos = rawVideos.slice(0, 6).map(video => {
      const time = Number(video?.create_time);
      return { id: typeof video?.id === "string" ? video.id : "", title: typeof video?.title === "string" && video.title ? video.title : typeof video?.video_description === "string" ? video.video_description : "TikTok-Video", thumbnail_url: typeof video?.cover_image_url === "string" ? video.cover_image_url : "", url: typeof video?.share_url === "string" ? video.share_url : "", published_at: Number.isFinite(time) ? new Date(time * 1000).toISOString() : null };
    }).filter(video => video.id);
    return { ok: true, connected: true, videos };
  } catch (error) {
    const failure = providerError(error, "TIKTOK_VIDEO_READ_FAILED");
    return { ok: false, connected: true, videos: [], state: failure.status === 429 ? "rate_limited" : /_REAUTH_REQUIRED$/.test(failure.error || "") ? "authorization_required" : failure.status === 503 ? "temporarily_unavailable" : "sync_error", message: "TikTok-Videos konnten nicht geladen werden." };
  }
}

export async function startTikTok(req, res) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!tiktokConfigured()) return { error: "TIKTOK_NOT_CONFIGURED", status: 503 };
  const state = createOAuthState();
  await getPool().query("insert into oauth_states (account_id, provider, state, expires_at) values ($1, 'tiktok', $2, now()+($3 || ' seconds')::interval)", [account.id, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const params = new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY, response_type: "code", scope: "user.info.basic,video.list", redirect_uri: tiktokRedirectUri(), state: state.raw });
  res.setHeader("set-cookie", cookie(oauthCookieName("tiktok"), state.raw, OAUTH_STATE_TTL_SECONDS));
  res.writeHead(302, { location: `https://www.tiktok.com/v2/auth/authorize/?${params}` });
  res.end();
}

export async function finishTikTok(req, res, url) {
  if (!tiktokConfigured()) return { error: "TIKTOK_NOT_CONFIGURED", status: 503 };
  const state = String(url.searchParams.get("state") || "");
  const cookieState = readCookie(req, oauthCookieName("tiktok"));
  if (!state || !sameSecretValue(state, cookieState)) { clearOAuthCookies(res); return { error: "TIKTOK_OAUTH_STATE_INVALID", status: 400 }; }
  const account = await currentAccount(req);
  if (!account) { clearOAuthCookies(res); return { error: "AUTHENTICATION_REQUIRED", status: 401 }; }
  const row = await consumeOAuthState(getPool(), { provider: "tiktok", accountId: account.id, rawState: state });
  clearOAuthCookies(res);
  if (!row) return { error: "TIKTOK_OAUTH_STATE_EXPIRED", status: 400 };
  if (url.searchParams.has("error") || !url.searchParams.get("code")) return { error: "TIKTOK_OAUTH_DENIED", status: 400 };
  const code = String(url.searchParams.get("code"));
  try {
    const result = await providerRequest({ provider: "tiktok", endpoint: "token", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" }, body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY, client_secret: process.env.TIKTOK_CLIENT_SECRET, code, grant_type: "authorization_code", redirect_uri: tiktokRedirectUri() }) });
    const token = tokenResponse(result.data);
    if (!token || !token.open_id) return { error: "TIKTOK_TOKEN_EXCHANGE_FAILED", status: 502 };
    await getPool().query("insert into tiktok_connections (account_id,open_id,access_token,refresh_token,expires_at,refresh_expires_at,scope,updated_at) values ($1,$2,$3,$4,now()+($5||' seconds')::interval,case when $6 is null then null else now()+($6||' seconds')::interval end,$7,now()) on conflict(account_id) do update set open_id=excluded.open_id,access_token=excluded.access_token,refresh_token=excluded.refresh_token,expires_at=excluded.expires_at,refresh_expires_at=excluded.refresh_expires_at,scope=excluded.scope,updated_at=now()", [row.account_id, token.open_id, sealProviderToken(token.access_token), sealProviderToken(token.refresh_token), String(token.expires_in), token.refresh_expires_in == null ? null : String(token.refresh_expires_in), token.scope]);
    res.writeHead(302, { location: "/pages/integrations.html?tiktok=connected" });
    res.end();
  } catch (error) {
    return providerError(error, "TIKTOK_TOKEN_EXCHANGE_FAILED");
  }
}

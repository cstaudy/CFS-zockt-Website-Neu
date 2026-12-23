import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { openProviderToken, providerTokenEncryptionStatus, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { twitchOAuthFailureDiagnostic } from "./twitch-oauth-diagnostics.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";
import {
  normalizeTwitchChannel,
  normalizeTwitchClip,
  normalizeTwitchStream,
  normalizeTwitchTokenResponse,
  normalizeTwitchUser,
  normalizeTwitchVideo,
  parseTwitchScopes,
  TwitchContractError,
  twitchChannelUrl,
  TWITCH_REQUIRED_OAUTH_SCOPES
} from "./twitch-contracts.js";

const CONTENT_TTL_MS = 30_000;
const CONTENT_FIRST_MAX = 20;
const contentCache = new Map();
const contentInFlight = new Map();

function twitchRedirectUri() {
  return redirectUri("twitch");
}
function scopeString(value) {
  return parseTwitchScopes(value).join(" ");
}

function twitchHeaders(accessToken) {
  return { Authorization: `Bearer ${accessToken}`, "Client-Id": process.env.TWITCH_CLIENT_ID };
}

function clearOAuthCookies(res) {
  res.setHeader("set-cookie", [cookie(oauthCookieName("twitch"), "", 0), cookie("cfs_twitch_pkce", "", 0)]);
}

function providerError(error, fallback, { unauthorized = 401 } = {}) {
  if (error instanceof TwitchContractError) return { error: error.code, status: error.status || 502 };
  if (error instanceof ProviderHttpError) {
    if (error.code === "PROVIDER_RATE_LIMITED") return { error: `${fallback}_RATE_LIMITED`, status: 429 };
    if (error.code === "PROVIDER_UNAUTHORIZED") return { error: `${fallback}_REAUTH_REQUIRED`, status: unauthorized };
    if (["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE", "PROVIDER_AUTH_UNAVAILABLE"].includes(error.code)) return { error: `${fallback}_UNAVAILABLE`, status: 503 };
  }
  return { error: fallback, status: 502 };
}

function requiredPermissions(scopes) {
  const granted = new Set(parseTwitchScopes(scopes));
  const required = [...TWITCH_REQUIRED_OAUTH_SCOPES];
  return {
    granted_scopes: [...granted].sort(),
    required_scopes: required,
    missing_scopes: required.filter(scope => !granted.has(scope)),
    follower_read: required.every(scope => granted.has(scope)),
    chat_read: granted.has("user:read:chat")
  };
}

function syncPayload({ configured, row, tokenStatus, state, verified = false, scopes = [], error = null, authorizationRequired = false, validation = null } = {}) {
  const connection = row ? "record_present" : "not_connected";
  return {
    provider: "twitch",
    configured,
    connected: Boolean(row),
    token_status: tokenStatus,
    connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER,
    verified,
    sync_state: state,
    sync: buildProviderSyncMetadata({
      provider: "twitch",
      source: "twitch_helix",
      configured,
      connection,
      tokenStatus,
      verified,
      scopes,
      state,
      error,
      authorizationRequired,
      availableFunctions: ["profile_read", "channel_read", "live_read", "follower_read", "video_read", "clip_read"]
    }),
    permissions: requiredPermissions(scopes),
    validation: validation ? { client_id_bound: true, user_id_bound: true, expires_in: validation.expires_in } : null
  };
}

export function twitchConfigured() {
  try { twitchRedirectUri(); } catch { return false; }
  return Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET && providerTokenEncryptionStatus().configured);
}

export async function validateTwitchAccessToken(accessToken, expectedUserId = null) {
  const result = await providerRequest({
    provider: "twitch",
    endpoint: "validate",
    headers: { Authorization: `OAuth ${accessToken}` }
  });
  const data = result.data;
  if (!data || data.client_id !== process.env.TWITCH_CLIENT_ID ||
      typeof data.user_id !== "string" || (expectedUserId !== null && String(expectedUserId) !== data.user_id)) {
    throw new TwitchContractError("TWITCH_TOKEN_IDENTITY_MISMATCH", 409);
  }
  if (!Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) {
    throw new TwitchContractError("TWITCH_TOKEN_VALIDATION_INVALID", 502);
  }
  return {
    client_id: data.client_id,
    user_id: data.user_id,
    login: typeof data.login === "string" ? data.login : "",
    scopes: parseTwitchScopes(data.scopes),
    expires_in: Number(data.expires_in)
  };
}

async function tokenResponse(data) {
  try { return normalizeTwitchTokenResponse(data); } catch { return null; }
}

async function refreshTwitch(refreshToken) {
  const result = await providerRequest({
    provider: "twitch",
    endpoint: "token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.TWITCH_CLIENT_ID,
      client_secret: process.env.TWITCH_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });
  return tokenResponse(result.data);
}

async function providerAccess(accountId, pool) {
  return withProviderAccess({
    pool,
    accountId,
    provider: "twitch",
    selectSql: "select twitch_user_id,login,display_name,email,access_token,refresh_token,expires_at,scope,updated_at from twitch_connections where account_id=$1 for update",
    decrypt: value => openProviderToken(value),
    encrypt: value => sealProviderToken(value),
    refresh: refreshTwitch,
    persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
      const result = await client.query(
        "update twitch_connections set access_token=$2,refresh_token=$3,expires_at=now()+($4||' seconds')::interval,scope=$5,updated_at=now() where account_id=$1 and access_token=$6",
        [id, encryptedAccess, encryptedRefresh, String(token.expires_in), scopeString(token.scope || row.scope), row.access_token]
      );
      if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
    }
  });
}

function accessFailure(access, fallback = "TWITCH_SYNC_FAILED") {
  const statuses = {
    not_connected: { error: "TWITCH_NOT_CONNECTED", status: 404 },
    authorization_required: { error: "TWITCH_REAUTH_REQUIRED", status: 409 },
    temporarily_unavailable: { error: `${fallback}_UNAVAILABLE`, status: 503 },
    rate_limited: { error: `${fallback}_RATE_LIMITED`, status: 429 },
    sync_error: { error: fallback, status: 502 }
  };
  return statuses[access.state] || { error: fallback, status: 502 };
}

async function twitchUser(accessToken, id = null) {
  const result = await providerRequest({ provider: "twitch", endpoint: "users", search: id ? { id } : undefined, headers: twitchHeaders(accessToken) });
  return normalizeTwitchUser(result.data);
}

async function twitchChannel(accessToken, broadcasterId) {
  const result = await providerRequest({ provider: "twitch", endpoint: "channels", search: { broadcaster_id: broadcasterId }, headers: twitchHeaders(accessToken) });
  return normalizeTwitchChannel(result.data);
}

async function twitchStream(accessToken, broadcasterId) {
  const result = await providerRequest({ provider: "twitch", endpoint: "streams", search: { user_id: broadcasterId }, headers: twitchHeaders(accessToken) });
  return normalizeTwitchStream(result.data);
}

function boundedFirst(value) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? Math.max(1, Math.min(CONTENT_FIRST_MAX, parsed)) : 6;
}

function sortNewest(items, dateKey) {
  return items.sort((a, b) => {
    const dateDifference = (Date.parse(b?.[dateKey] || "") || 0) - (Date.parse(a?.[dateKey] || "") || 0);
    return dateDifference || String(b?.id || "").localeCompare(String(a?.id || ""));
  });
}

async function twitchContentFor(accountId, first) {
  const access = await providerAccess(accountId, getPool());
  if (access.state !== "ready") return accessFailure(access, "TWITCH_CONTENT_FAILED");
  try {
    const validation = await validateTwitchAccessToken(access.accessToken, access.row.twitch_user_id);
    const [profileResult, channelResult, streamResult, videosResult, clipsResult] = await Promise.allSettled([
      twitchUser(access.accessToken, validation.user_id),
      twitchChannel(access.accessToken, validation.user_id),
      twitchStream(access.accessToken, validation.user_id),
      providerRequest({ provider: "twitch", endpoint: "videos", search: { user_id: validation.user_id, first, type: "archive" }, headers: twitchHeaders(access.accessToken) }),
      providerRequest({ provider: "twitch", endpoint: "clips", search: { broadcaster_id: validation.user_id, first }, headers: twitchHeaders(access.accessToken) })
    ]);
    const firstFailure = [profileResult, channelResult, streamResult, videosResult, clipsResult].find(result => result.status === "rejected");
    if (firstFailure && firstFailure.reason instanceof ProviderHttpError && firstFailure.reason.code === "PROVIDER_UNAUTHORIZED") return { error: "TWITCH_CONTENT_REAUTH_REQUIRED", status: 401 };
    const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
    const channel = channelResult.status === "fulfilled" ? channelResult.value : null;
    const live = streamResult.status === "fulfilled" ? streamResult.value : null;
    const videosPayload = videosResult.status === "fulfilled" ? videosResult.value.data : null;
    const clipsPayload = clipsResult.status === "fulfilled" ? clipsResult.value.data : null;
    const scopes = validation.scopes;
    let followers = { available: false, total: null, status: "BERECHTIGUNG FEHLT" };
    if (scopes.includes("moderator:read:followers")) {
      try {
        const followerResult = await providerRequest({ provider: "twitch", endpoint: "followers", search: { broadcaster_id: validation.user_id, first: 1 }, headers: twitchHeaders(access.accessToken) });
        const total = Number(followerResult.data?.total);
        followers = { available: Number.isSafeInteger(total) && total >= 0, total: Number.isSafeInteger(total) && total >= 0 ? total : null, status: Number.isSafeInteger(total) && total >= 0 ? "VERIFIED" : "UNBEKANNT" };
      } catch (error) {
        followers = { available: false, total: null, status: error instanceof ProviderHttpError && error.code === "PROVIDER_RATE_LIMITED" ? "RATE_LIMITED" : "PROVIDER NICHT ERREICHBAR" };
      }
    }
    const now = new Date().toISOString();
    const state = syncPayload({ configured: true, row: access.row, tokenStatus: "not_expired_verified", state: "verified", verified: true, scopes, validation });
    return {
      ok: true,
      ...state,
      synced_at: now,
      channel: profile ? { login: profile.login, display_name: profile.display_name, description: profile.description, profile_image_url: profile.profile_image_url, url: twitchChannelUrl(profile.login), title: channel?.title || "", game: channel?.game_name || null, language: channel?.broadcaster_language || null, tags: channel?.tags || [] } : null,
      live: { status: live ? "live" : streamResult.status === "fulfilled" ? "offline" : "unknown", live: Boolean(live), title: live?.title || null, game: live?.game_name || channel?.game_name || null, viewer_count: live?.viewer_count ?? null, started_at: live?.started_at || null, duration_seconds: live?.duration_seconds ?? null, thumbnail_url: live?.thumbnail_url || null, last_success_at: streamResult.status === "fulfilled" ? now : null },
      followers,
      videos: Array.isArray(videosPayload) ? sortNewest(videosPayload.map(normalizeTwitchVideo).filter(Boolean), "published_at").slice(0, first) : [],
      clips: Array.isArray(clipsPayload) ? sortNewest(clipsPayload.map(normalizeTwitchClip).filter(Boolean), "created_at").slice(0, first) : [],
      media: { videos_status: videosResult.status === "fulfilled" ? "VERIFIED" : "PROVIDER NICHT ERREICHBAR", clips_status: clipsResult.status === "fulfilled" ? "VERIFIED" : "PROVIDER NICHT ERREICHBAR" }
    };
  } catch (error) {
    return providerError(error, "TWITCH_CONTENT_FAILED");
  }
}

export async function getTwitchContent(req, { first = 6 } = {}) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const bounded = boundedFirst(first);
  const key = `${account.id}:${bounded}`;
  const cached = contentCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (contentInFlight.has(key)) return contentInFlight.get(key);
  const promise = twitchContentFor(account.id, bounded).then(result => {
    if (result?.ok) contentCache.set(key, { value: result, expiresAt: Date.now() + CONTENT_TTL_MS });
    return result;
  }).finally(() => contentInFlight.delete(key));
  contentInFlight.set(key, promise);
  return promise;
}

export async function getTwitchStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const configured = twitchConfigured();
  const row = (await getPool().query("select twitch_user_id,login,display_name,email,access_token,refresh_token,expires_at,scope,updated_at from twitch_connections where account_id=$1", [account.id])).rows[0];
  const tokenStatus = row ? tokenStatusFor(row) : "not_connected";
  if (!row) return { ok: true, ...syncPayload({ configured, row: null, tokenStatus, state: configured ? "not_connected" : "not_configured" }), account: null, expires_at: null, scope: "", updated_at: null };
  const base = { account: { login: row.login, display_name: row.display_name, url: twitchChannelUrl(row.login) }, expires_at: row.expires_at || null, scope: row.scope || "", updated_at: row.updated_at || null };
  if (!configured) return { ok: true, ...syncPayload({ configured: false, row, tokenStatus, state: "not_configured" }), ...base };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return { ok: true, ...syncPayload({ configured: true, row, tokenStatus, state: access.state === "authorization_required" ? "authorization_required" : "temporarily_unavailable", authorizationRequired: access.state === "authorization_required", error: access.error_code }), ...base };
  try {
    const validation = await validateTwitchAccessToken(access.accessToken, row.twitch_user_id);
    const profile = await twitchUser(access.accessToken, validation.user_id);
    return { ok: true, ...syncPayload({ configured: true, row, tokenStatus: "not_expired_verified", state: "verified", verified: true, scopes: validation.scopes, validation }), ...base, account: profile ? { login: profile.login, display_name: profile.display_name, profile_image_url: profile.profile_image_url, url: twitchChannelUrl(profile.login) } : base.account, expires_at: new Date(Date.now() + validation.expires_in * 1000).toISOString(), scope: validation.scopes.join(" "), updated_at: row.updated_at || null };
  } catch (error) {
    if (error instanceof ProviderHttpError && error.code === "PROVIDER_UNAUTHORIZED") return { ok: true, ...syncPayload({ configured: true, row, tokenStatus: "expired", state: "authorization_required", authorizationRequired: true, error: "TWITCH_TOKEN_REVOKED" }), ...base, verified: false };
    if (error instanceof TwitchContractError) return { ok: true, ...syncPayload({ configured: true, row, tokenStatus, state: "authorization_required", authorizationRequired: true, error: error.code }), ...base, verified: false };
    return { ok: true, ...syncPayload({ configured: true, row, tokenStatus, state: "temporarily_unavailable", error: error?.code || "TWITCH_STATUS_UNAVAILABLE" }), ...base, verified: false };
  }
}

async function revokeTwitchAccessToken(accessToken) {
  try {
    await providerRequest({
      provider: "twitch",
      endpoint: "revoke",
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID, token: accessToken }),
      expectedStatuses: [200]
    });
    return { revoked: true };
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 400 && ["invalid_token", "invalid_oauth_token"].includes(error.providerReason)) return { revoked: false, already_revoked: true };
    throw error;
  }
}

export async function disconnectTwitch(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!twitchConfigured()) return { error: "TWITCH_NOT_CONFIGURED", status: 503 };
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`provider-refresh:twitch:${account.id}`]);
    const row = (await client.query("select access_token from twitch_connections where account_id=$1 for update", [account.id])).rows[0];
    if (!row) { await client.query("commit"); return { ok: true, disconnected: false, remote_revoked: false }; }
    const accessToken = openProviderToken(row.access_token);
    if (!accessToken) { await client.query("rollback"); return { error: "TWITCH_DISCONNECT_TOKEN_UNREADABLE", status: 409 }; }
    const remote = await revokeTwitchAccessToken(accessToken);
    const result = await client.query("delete from twitch_connections where account_id=$1 returning account_id", [account.id]);
    await client.query("commit");
    contentCache.delete(`${account.id}:6`);
    return { ok: true, disconnected: Boolean(result.rowCount), remote_revoked: remote.revoked === true, remote_already_revoked: remote.already_revoked === true };
  } catch (error) {
    try { await client.query("rollback"); } catch {}
    if (error instanceof ProviderHttpError) return providerError(error, "TWITCH_DISCONNECT_FAILED", { unauthorized: 409 });
    throw error;
  } finally { client.release(); }
}

export async function syncTwitch(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const access = await providerAccess(account.id, pool);
  if (access.state !== "ready") return accessFailure(access);
  try {
    const validation = await validateTwitchAccessToken(access.accessToken, access.row.twitch_user_id);
    const user = await twitchUser(access.accessToken, validation.user_id);
    if (!user) return { error: "TWITCH_PROFILE_INVALID", status: 502 };
    const channel = await twitchChannel(access.accessToken, validation.user_id);
    const saved = await pool.query("update twitch_connections set twitch_user_id=$2,login=$3,display_name=$4,email=case when $5<>'' then $5 else email end,scope=$6,updated_at=now() where account_id=$1", [account.id, user.id, user.login, user.display_name, user.email, validation.scopes.join(" ")]);
    if (saved.rowCount !== 1) return { error: "TWITCH_NOT_CONNECTED", status: 404 };
    contentCache.delete(`${account.id}:6`);
    return { ok: true, connected: true, verified: true, account: { login: user.login, display_name: user.display_name, profile_image_url: user.profile_image_url, url: twitchChannelUrl(user.login) }, channel: channel ? { title: channel.title, game: channel.game_name || null, language: channel.broadcaster_language || null, tags: channel.tags } : null, permissions: requiredPermissions(validation.scopes), sync_state: "sync_success", synced_at: new Date().toISOString() };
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
  const params = new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID, redirect_uri: twitchRedirectUri(), response_type: "code", scope: TWITCH_REQUIRED_OAUTH_SCOPES.join(" "), state: state.raw, code_challenge: state.challenge, code_challenge_method: "S256" });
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
  let stage = "token";
  try {
    const body = { client_id: process.env.TWITCH_CLIENT_ID, client_secret: process.env.TWITCH_CLIENT_SECRET, code, grant_type: "authorization_code", redirect_uri: twitchRedirectUri() };
    const verifier = readCookie(req, "cfs_twitch_pkce");
    if (!verifier || verifier.length < 43 || verifier.length > 128) return { error: "TWITCH_OAUTH_PKCE_INVALID", status: 400 };
    body.code_verifier = verifier;
    const tokenResult = await providerRequest({ provider: "twitch", endpoint: "token", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
    const token = await tokenResponse(tokenResult.data);
    if (!token) return { error: "TWITCH_TOKEN_EXCHANGE_FAILED", status: 502 };
    stage = "validation";
    const validation = await validateTwitchAccessToken(token.access_token);
    stage = "profile";
    const userResult = await providerRequest({ provider: "twitch", endpoint: "users", search: { id: validation.user_id }, headers: twitchHeaders(token.access_token) });
    const user = normalizeTwitchUser(userResult.data);
    if (!user || user.id !== validation.user_id) return { error: "TWITCH_PROFILE_INVALID", status: 502 };
    stage = "persistence";
    await getPool().query("insert into twitch_connections (account_id,twitch_user_id,login,display_name,email,access_token,refresh_token,expires_at,scope,updated_at) values ($1,$2,$3,$4,$5,$6,$7,now()+($8||' seconds')::interval,$9,now()) on conflict(account_id) do update set twitch_user_id=excluded.twitch_user_id,login=excluded.login,display_name=excluded.display_name,email=case when excluded.email<>'' then excluded.email else twitch_connections.email end,access_token=excluded.access_token,refresh_token=excluded.refresh_token,expires_at=excluded.expires_at,scope=excluded.scope,updated_at=now()", [row.account_id, user.id, user.login, user.display_name, user.email, sealProviderToken(token.access_token), sealProviderToken(token.refresh_token), String(token.expires_in), validation.scopes.join(" ")]);
    res.writeHead(302, { location: "/pages/integrations.html?twitch=connected" });
    res.end();
  } catch (error) {
    console.warn(JSON.stringify(twitchOAuthFailureDiagnostic(stage, error)));
    return providerError(error, "TWITCH_TOKEN_EXCHANGE_FAILED");
  }
}

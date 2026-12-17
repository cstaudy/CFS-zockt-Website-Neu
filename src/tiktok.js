import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { requestOriginFor } from "./request-origin.js";
import { openProviderToken, providerTokenEncryptionStatus, providerTokenFormat, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";
import {
  dedupeTikTokVideos,
  fieldsForTikTokScopes,
  missingTikTokScopes,
  normalizeTikTokCursor,
  normalizeTikTokPagination,
  normalizeTikTokTokenResponse,
  normalizeTikTokUserInfo,
  normalizeTikTokVideo,
  parseTikTokScopes,
  tikTokScopeFlags,
  TIKTOK_REQUIRED_OAUTH_SCOPES,
  TIKTOK_VIDEO_LIST_MAX,
  TIKTOK_VIDEO_QUERY_MAX,
  TikTokContractError
} from "./tiktok-contracts.js";

const CONTENT_TTL_MS = 30_000;
const STALE_TTL_MS = 5 * 60_000;
const VIDEO_FIELDS = "id,create_time,cover_image_url,share_url,video_description,duration,height,width,title,embed_link,like_count,comment_count,share_count,view_count,is_aigc";
const TIKTOK_FUNCTIONS = Object.freeze(["profile_read", "stats_read", "video_read", "cover_refresh"]);
const contentCache = new Map();
const contentInFlight = new Map();
const accountEpoch = new Map();
const publicCache = new Map();
const publicInFlight = new Map();

function tiktokRedirectUri(req = null) {
  return redirectUri("tiktok", process.env, req ? requestOriginFor(req) : "");
}

export function shouldShowTikTokConsent(requestUrl) {
  try {
    return new URL(String(requestUrl || "/"), "https://cfs.invalid").searchParams.get("show_consent") === "1";
  } catch {
    return false;
  }
}

export function buildTikTokAuthorizationUrl({ clientKey, scopes, redirectUri: callbackUri, state, showConsent = false }) {
  const params = new URLSearchParams({
    client_key: String(clientKey || ""),
    response_type: "code",
    scope: Array.isArray(scopes) ? scopes.join(",") : String(scopes || ""),
    redirect_uri: String(callbackUri || ""),
    state: String(state || "")
  });
  if (showConsent === true) params.set("disable_auto_auth", "1");
  return `https://www.tiktok.com/v2/auth/authorize/?${params}`;
}

function tiktokLiveProjection() {
  return {
    available: false,
    status: "not_available",
    reason: "NO_OFFICIAL_DISPLAY_API_LIVE_CONTRACT"
  };
}

function scopeText(value) {
  return parseTikTokScopes(value).join(" ");
}

function scopeProjection(value) {
  const granted = parseTikTokScopes(value);
  return {
    granted,
    granted_text: granted.join(" "),
    required: [...TIKTOK_REQUIRED_OAUTH_SCOPES],
    missing: missingTikTokScopes(granted),
    ...tikTokScopeFlags(granted)
  };
}

function emptyStats() {
  return {
    follower_count: null,
    following_count: null,
    likes_count: null,
    video_count: null
  };
}

function publicProfile(info) {
  if (!info?.profile) return null;
  return {
    display_name: info.profile.display_name,
    username: info.profile.username,
    bio_description: info.profile.bio_description,
    profile_deep_link: info.profile.profile_deep_link,
    is_verified: info.profile.is_verified,
    avatar_url: info.profile.avatar_url,
    follower_count: info.stats?.follower_count ?? null,
    following_count: info.stats?.following_count ?? null,
    likes_count: info.stats?.likes_count ?? null,
    video_count: info.stats?.video_count ?? null
  };
}

function profilePersistenceValues(info, openId, scope) {
  const flags = tikTokScopeFlags(scope);
  return [
    openId,
    info?.profile?.display_name || null,
    info?.profile?.avatar_url || null,
    info?.profile?.bio_description || null,
    info?.stats?.follower_count ?? null,
    info?.stats?.following_count ?? null,
    info?.stats?.likes_count ?? null,
    info?.stats?.video_count ?? null,
    flags.profile ? scopeText(scope) : "",
    flags.stats ? scopeText(scope) : ""
  ];
}

async function persistTikTokProjection(client, accountId, info, openId, scope, state = "sync_success", errorCode = null) {
  const now = new Date().toISOString();
  const values = profilePersistenceValues(info, openId, scope);
  await client.query(
    `insert into tiktok_profiles
      (account_id,open_id,display_name,avatar_url,bio_description,follower_count,
       following_count,likes_count,video_count,profile_scope,stats_scope,source,
       last_success_at,last_attempt_at,last_error_code,updated_at)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'tiktok_display_api',$12,$12,$13,now())
     on conflict(account_id) do update set open_id=excluded.open_id,
       display_name=excluded.display_name,avatar_url=excluded.avatar_url,
       bio_description=excluded.bio_description,follower_count=excluded.follower_count,
       following_count=excluded.following_count,likes_count=excluded.likes_count,
       video_count=excluded.video_count,profile_scope=excluded.profile_scope,
       stats_scope=excluded.stats_scope,last_success_at=excluded.last_success_at,
       last_attempt_at=excluded.last_attempt_at,last_error_code=excluded.last_error_code,
       updated_at=now()`,
    [accountId, ...values.slice(0, 11), now, errorCode]
  );
  await client.query(
    `insert into provider_sync_states(account_id,provider,state,source,last_success_at,last_attempt_at,last_error_code,updated_at)
     values($1,'tiktok',$2,'tiktok_display_api',$3,$3,$4,now())
     on conflict(account_id,provider) do update set state=excluded.state,
       source=excluded.source,last_success_at=excluded.last_success_at,
       last_attempt_at=excluded.last_attempt_at,last_error_code=excluded.last_error_code,
       updated_at=now()`,
    [accountId, state, now, errorCode]
  );
}

function tokenResponse(data, { requireRefresh = true } = {}) {
  try {
    return normalizeTikTokTokenResponse(data, { requireRefresh, requireRefreshExpiry: true });
  } catch {
    return null;
  }
}

function providerError(error, fallback, { unauthorized = 409 } = {}) {
  if (error instanceof TikTokContractError) return {
    error: error.code,
    status: error.status || 502,
    ...(Number.isInteger(error.provider_http_status) && error.provider_http_status > 0 ? { provider_http_status: error.provider_http_status } : {}),
    ...(typeof error.provider_error_code === "string" ? { provider_error_code: error.provider_error_code } : {})
  };
  if (error instanceof ProviderHttpError) {
    const diagnostics = {
      provider_http_status: Number.isInteger(error.status) && error.status > 0 ? error.status : null,
      provider_error_code: typeof error.providerReason === "string" ? error.providerReason : error.code
    };
    if (error.code === "PROVIDER_RATE_LIMITED") return { error: `${fallback}_RATE_LIMITED`, status: 429, ...diagnostics };
    if (error.code === "PROVIDER_UNAUTHORIZED" || ["invalid_grant", "invalid_token", "access_token_invalid", "scope_not_authorized", "unauthorized"].includes(error.providerReason)) {
      return { error: `${fallback}_REAUTH_REQUIRED`, status: unauthorized, ...diagnostics };
    }
    if (["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE"].includes(error.code)) return { error: `${fallback}_UNAVAILABLE`, status: 503, ...diagnostics };
    return { error: fallback, status: 502, ...diagnostics };
  }
  return { error: fallback, status: 502 };
}

function providerSuccessCode(result) {
  const code = result?.data?.error?.code;
  if (code === "ok" || code === 0) return "ok";
  if (typeof code === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(code)) return code.toLowerCase();
  return code == null ? "not_returned" : "unrecognized";
}

function failureState(failure) {
  if (failure?.status === 429 || /_RATE_LIMITED$/.test(failure?.error || "")) return "rate_limited";
  if (failure?.status === 409 && /REAUTH_REQUIRED$|SCOPE_REQUIRED$/.test(failure?.error || "")) return "authorization_required";
  if (failure?.status === 503 || /_UNAVAILABLE$/.test(failure?.error || "")) return "temporarily_unavailable";
  return "sync_error";
}

function syncMetadata({ configured, row, tokenStatus, state, verified = false, scopes = [], error = null, authorizationRequired = false, lastSuccessAt = null } = {}) {
  return buildProviderSyncMetadata({
    provider: "tiktok",
    source: "tiktok_display_api",
    configured,
    connection: row ? "record_present" : "not_connected",
    tokenStatus,
    verified,
    scopes,
    state,
    error,
    authorizationRequired,
    availableFunctions: TIKTOK_FUNCTIONS,
    lastSuccessAt
  });
}

function clearOAuthCookies(res) {
  res.setHeader("set-cookie", [cookie(oauthCookieName("tiktok"), "", 0)]);
}

export function tiktokConfigured() {
  try { tiktokRedirectUri(); } catch { return false; }
  return Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET && providerTokenEncryptionStatus().configured);
}

function accessFailure(access, fallback = "TIKTOK_SYNC_FAILED") {
  const statuses = {
    not_connected: { error: "TIKTOK_NOT_CONNECTED", status: 404 },
    not_configured: { error: "TIKTOK_NOT_CONFIGURED", status: 503 },
    authorization_required: { error: "TIKTOK_REAUTH_REQUIRED", status: 409 },
    temporarily_unavailable: { error: `${fallback}_UNAVAILABLE`, status: 503 },
    rate_limited: { error: `${fallback}_RATE_LIMITED`, status: 429 }
  };
  return statuses[access?.state] || { error: fallback, status: 502 };
}

async function userInfo(accessToken, scope, expectedOpenId) {
  const flags = tikTokScopeFlags(scope);
  if (!flags.basic) throw new TikTokContractError("TIKTOK_PROFILE_SCOPE_REQUIRED", 409);
  const result = await providerRequest({
    provider: "tiktok",
    endpoint: "userInfo",
    search: { fields: fieldsForTikTokScopes(scope).join(",") },
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  return normalizeTikTokUserInfo(result.data, { expectedOpenId });
}

async function refreshTikTok(refreshToken, row) {
  const result = await providerRequest({
    provider: "tiktok",
    endpoint: "token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
    body: new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY,
      client_secret: process.env.TIKTOK_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });
  const token = tokenResponse(result.data, { requireRefresh: true });
  if (!token) return null;
  if (row?.open_id && token.open_id !== row.open_id) throw new ProviderHttpError("PROVIDER_IDENTITY_MISMATCH", { status: 409 });
  return token;
}

async function providerAccess(accountId, pool) {
  if (!tiktokConfigured()) return { state: "not_configured", error_code: "TIKTOK_NOT_CONFIGURED" };
  return withProviderAccess({
    pool,
    accountId,
    provider: "tiktok",
    selectSql: "select open_id,access_token,refresh_token,expires_at,refresh_expires_at,scope from tiktok_connections where account_id=$1 for update",
    decrypt: value => openProviderToken(value),
    encrypt: value => sealProviderToken(value),
    shouldReencryptTokens: row => providerTokenEncryptionStatus().dedicated_key && (providerTokenFormat(row.access_token) !== "provider-key-v2" || providerTokenFormat(row.refresh_token) !== "provider-key-v2"),
    persistReencryptedTokens: async (client, { accountId: id, row, encryptedAccess, encryptedRefresh }) => {
      const result = await client.query(
        "update tiktok_connections set access_token=$1,refresh_token=$2 where account_id=$3 and access_token=$4 and refresh_token=$5",
        [encryptedAccess, encryptedRefresh, id, row.access_token, row.refresh_token]
      );
      if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
    },
    refresh: refreshTikTok,
    persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
      if (!Number.isSafeInteger(token.refresh_expires_in) || token.refresh_expires_in <= 0) throw new TikTokContractError("TIKTOK_REFRESH_EXPIRY_INVALID");
      const result = await client.query(
        "update tiktok_connections set open_id=$2,access_token=$3,refresh_token=$4,expires_at=now()+($5||' seconds')::interval,refresh_expires_at=now()+($6||' seconds')::interval,scope=$7,updated_at=now() where account_id=$1 and access_token=$8",
        [id, token.open_id, encryptedAccess, encryptedRefresh, String(token.expires_in), String(token.refresh_expires_in), scopeText(token.scope), row.access_token]
      );
      if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
    }
  });
}

function baseStatus({ configured, row, tokenStatus }) {
  const scopes = scopeProjection(row?.scope || "");
  const state = row ? (configured ? "connection_saved" : "not_configured") : (configured ? "not_connected" : "not_configured");
  return {
    ok: true,
    configured,
    connected: Boolean(row),
    connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER,
    token_status: tokenStatus,
    verified: false,
    profile: null,
    stats: emptyStats(),
    scope: row?.scope || "",
    scopes,
    expires_at: row?.expires_at || null,
    refresh_expires_at: row?.refresh_expires_at || null,
    updated_at: row?.updated_at || null,
    last_success_at: null,
    sync_state: state,
    authorization_required: false,
    live: tiktokLiveProjection(),
    sync: syncMetadata({ configured, row, tokenStatus, state, scopes: row?.scope || "" })
  };
}

export async function getTikTokStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const configured = tiktokConfigured();
  const row = (await getPool().query("select open_id,scope,expires_at,refresh_expires_at,updated_at from tiktok_connections where account_id=$1", [account.id])).rows[0];
  const tokenStatus = row ? tokenStatusFor(row) : "not_connected";
  const base = baseStatus({ configured, row, tokenStatus });
  if (!row || !configured) return base;

  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") {
    const state = access.state === "authorization_required" ? "authorization_required" : access.state === "rate_limited" ? "rate_limited" : "temporarily_unavailable";
    return {
      ...base,
      sync_state: state,
      authorization_required: state === "authorization_required",
      error: access.error_code || null,
      sync: syncMetadata({ configured, row, tokenStatus, state, scopes: row.scope, error: access.error_code, authorizationRequired: state === "authorization_required" })
    };
  }
  try {
    const info = await userInfo(access.accessToken, access.row.scope || row.scope, row.open_id);
    const now = new Date().toISOString();
    const effectiveScope = scopeText(access.row.scope || row.scope);
    return {
      ...base,
      connected: true,
      verified: true,
      profile: publicProfile(info),
      stats: info.stats,
      scope: effectiveScope,
      scopes: scopeProjection(effectiveScope),
      expires_at: access.row.expires_at || row.expires_at || null,
      updated_at: row.updated_at || null,
      last_success_at: now,
      sync_state: "verified",
      sync: syncMetadata({ configured, row, tokenStatus: "not_expired_verified", state: "verified", verified: true, scopes: effectiveScope, lastSuccessAt: now })
    };
  } catch (error) {
    const failure = providerError(error, "TIKTOK_STATUS_FAILED");
    const state = failureState(failure);
    return {
      ...base,
      sync_state: state,
      authorization_required: state === "authorization_required",
      error: failure.error,
      sync: syncMetadata({ configured, row, tokenStatus, state, scopes: row.scope, error: failure.error, authorizationRequired: state === "authorization_required" })
    };
  }
}

async function revokeTikTokAccessToken(accessToken) {
  try {
    await providerRequest({
      provider: "tiktok",
      endpoint: "revoke",
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
      body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY, client_secret: process.env.TIKTOK_CLIENT_SECRET, token: accessToken }),
      expectedStatuses: [200, 204]
    });
    return { revoked: true, status: "revoked" };
  } catch (error) {
    if (error instanceof ProviderHttpError && ["invalid_token", "access_token_invalid"].includes(error.providerReason)) {
      return { revoked: false, already_revoked: true, status: "already_revoked" };
    }
    throw error;
  }
}

function invalidateTikTokCaches(accountId) {
  const current = accountEpoch.get(accountId) || 0;
  accountEpoch.set(accountId, current + 1);
  for (const key of contentCache.keys()) if (key.startsWith(`${accountId}:`)) contentCache.delete(key);
  for (const key of contentInFlight.keys()) if (key.startsWith(`${accountId}:`)) contentInFlight.delete(key);
  publicCache.clear();
  publicInFlight.clear();
}

export async function clearTikTokCaches(accountId = null) {
  if (accountId) invalidateTikTokCaches(accountId);
  else {
    contentCache.clear();
    contentInFlight.clear();
    publicCache.clear();
    publicInFlight.clear();
  }
}

export async function disconnectTikTok(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`provider-refresh:tiktok:${account.id}`]);
    const row = (await client.query("select access_token from tiktok_connections where account_id=$1 for update", [account.id])).rows[0];
    if (!row) {
      await client.query("delete from tiktok_profiles where account_id=$1", [account.id]);
      await client.query("delete from provider_sync_states where account_id=$1 and provider='tiktok'", [account.id]);
      await client.query("commit");
      invalidateTikTokCaches(account.id);
      return { ok: true, disconnected: false, local_deleted: false, remote_status: "not_connected", remote_revoked: false };
    }
    const accessToken = openProviderToken(row.access_token);
    let remote;
    if (!accessToken) remote = { status: "unconfirmed", revoked: false, error: "TIKTOK_DISCONNECT_TOKEN_UNREADABLE" };
    else if (!tiktokConfigured()) remote = { status: "unconfirmed", revoked: false, error: "TIKTOK_NOT_CONFIGURED" };
    else {
      try {
        remote = await revokeTikTokAccessToken(accessToken);
      } catch (error) {
        const failure = providerError(error, "TIKTOK_DISCONNECT_FAILED");
        remote = { status: "unconfirmed", revoked: false, error: failure.error };
      }
    }
    const result = await client.query("delete from tiktok_connections where account_id=$1 returning account_id", [account.id]);
    await client.query("delete from tiktok_profiles where account_id=$1", [account.id]);
    await client.query("delete from provider_sync_states where account_id=$1 and provider='tiktok'", [account.id]);
    await client.query("commit");
    invalidateTikTokCaches(account.id);
    return {
      ok: true,
      disconnected: Boolean(result.rowCount),
      local_deleted: Boolean(result.rowCount),
      remote_revoked: remote.revoked === true,
      remote_already_revoked: remote.already_revoked === true,
      remote_status: remote.status || "unconfirmed",
      remote_error: remote.error || null,
      message: remote.revoked === true || remote.already_revoked === true
        ? "Die lokale Verbindung wurde entfernt und der Providerzugriff ist beendet."
        : "Die lokale Verbindung wurde entfernt. Der externe Widerruf konnte nicht bestätigt werden."
    };
  } catch (error) {
    try { await client.query("rollback"); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

function boundedMaxCount(value, fallback = 6) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 1 ? Math.min(TIKTOK_VIDEO_LIST_MAX, number) : fallback;
}

async function listTikTokVideos(accessToken, cursor, maxCount) {
  const body = { max_count: maxCount };
  if (cursor) body.cursor = Number(cursor);
  const result = await providerRequest({
    provider: "tiktok",
    endpoint: "videos",
    search: { fields: VIDEO_FIELDS },
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!result.data?.data || !Array.isArray(result.data.data.videos)) {
    const error = new TikTokContractError("TIKTOK_VIDEO_LIST_INVALID");
    error.provider_http_status = result.status;
    error.provider_error_code = providerSuccessCode(result);
    throw error;
  }
  return result;
}

async function queryTikTokVideos(accessToken, ids) {
  if (!ids.length) return { data: { videos: [] } };
  const result = await providerRequest({
    provider: "tiktok",
    endpoint: "videoQuery",
    search: { fields: VIDEO_FIELDS },
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({ filters: { video_ids: ids.slice(0, TIKTOK_VIDEO_QUERY_MAX) } })
  });
  if (!result.data?.data || !Array.isArray(result.data.data.videos)) {
    const error = new TikTokContractError("TIKTOK_VIDEO_QUERY_INVALID");
    error.provider_http_status = result.status;
    error.provider_error_code = providerSuccessCode(result);
    throw error;
  }
  return result;
}

function mergeVideoDetails(listVideos, detailVideos) {
  const details = new Map(dedupeTikTokVideos(detailVideos, TIKTOK_VIDEO_QUERY_MAX).map(video => [video.id, video]));
  return dedupeTikTokVideos(listVideos, TIKTOK_VIDEO_LIST_MAX).map(video => {
    const detail = details.get(video.id);
    if (!detail) return video;
    const merged = { ...video };
    for (const [key, value] of Object.entries(detail)) if (value !== null && value !== "") merged[key] = value;
    return merged;
  });
}

function staleProjection(value) {
  if (!value || value.ok !== true) return value;
  return {
    ...value,
    stale: true,
    state: "stale",
    videos: (Array.isArray(value.videos) ? value.videos : []).map(video => ({ ...video, thumbnail_url: null })),
    cache: { ...(value.cache || {}), mode: "stale", cover_urls: "not_cached" }
  };
}

async function readTikTokContentFor(accountId, { cursor = null, maxCount = 6 } = {}) {
  const pool = getPool();
  const access = await providerAccess(accountId, pool);
  if (access.state !== "ready") return accessFailure(access, "TIKTOK_CONTENT_FAILED");
  const scope = scopeText(access.row.scope || "");
  const flags = tikTokScopeFlags(scope);
  if (!flags.basic) return { error: "TIKTOK_PROFILE_SCOPE_REQUIRED", status: 409 };
  if (!flags.videos) return { error: "TIKTOK_VIDEO_SCOPE_REQUIRED", status: 409 };
  try {
    const [info, list] = await Promise.all([
      userInfo(access.accessToken, scope, access.row.open_id),
      listTikTokVideos(access.accessToken, cursor, maxCount)
    ]);
    const rawList = list.data.data.videos;
    const listNormalized = rawList.map(normalizeTikTokVideo).filter(Boolean);
    let videos = listNormalized;
    let coverRefresh = listNormalized.length ? "refreshed" : "not_needed_empty_list";
    let queryDiagnostics = { http_status: null, error_code: "not_called" };
    if (listNormalized.length) {
      try {
        const query = await queryTikTokVideos(access.accessToken, listNormalized.map(video => video.id));
        videos = mergeVideoDetails(rawList, query.data.data.videos);
        queryDiagnostics = { http_status: query.status, error_code: providerSuccessCode(query) };
      } catch (error) {
        const failure = providerError(error, "TIKTOK_VIDEO_QUERY_FAILED");
        coverRefresh = failureState(failure) === "rate_limited" ? "rate_limited" : "unavailable";
        queryDiagnostics = {
          http_status: failure.provider_http_status,
          error_code: failure.provider_error_code || failure.error || "unknown"
        };
        // A list response is still usable, but its cover URLs are not retained
        // when the TTL-refreshing query could not confirm them.
        videos = listNormalized.map(video => ({ ...video, thumbnail_url: null }));
      }
    }
    return {
      ok: true,
      connected: true,
      verified: true,
      profile: publicProfile(info),
      stats: info.stats,
      videos,
      pagination: normalizeTikTokPagination(list.data),
      video_query: { status: coverRefresh, cover_urls: coverRefresh === "refreshed" ? "fresh_from_provider" : "not_cached" },
      provider_diagnostics: {
        video_list: { http_status: list.status, error_code: providerSuccessCode(list) },
        video_query: queryDiagnostics
      },
      scope,
      scopes: scopeProjection(scope),
      live: tiktokLiveProjection(),
      stale: false,
      last_success_at: new Date().toISOString(),
      cache: { mode: "provider", ttl_ms: CONTENT_TTL_MS, cover_urls: coverRefresh === "refreshed" ? "not_persisted" : "not_cached" }
    };
  } catch (error) {
    return providerError(error, "TIKTOK_CONTENT_FAILED");
  }
}

export async function getTikTokContent(req, { cursor = null, maxCount = 6 } = {}) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const normalizedCursor = cursor == null || cursor === "" ? null : normalizeTikTokCursor(cursor);
  if (cursor != null && cursor !== "" && !normalizedCursor) return { error: "TIKTOK_CURSOR_INVALID", status: 400 };
  const bounded = boundedMaxCount(maxCount);
  const key = `${account.id}:${normalizedCursor || "first"}:${bounded}`;
  const cached = contentCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.value, cache: { ...(cached.value.cache || {}), mode: "cache" } };
  if (contentInFlight.has(key)) return contentInFlight.get(key);
  const epoch = accountEpoch.get(account.id) || 0;
  const promise = readTikTokContentFor(account.id, { cursor: normalizedCursor, maxCount: bounded }).then(result => {
    if ((accountEpoch.get(account.id) || 0) !== epoch) return { error: "TIKTOK_CONNECTION_CHANGED", status: 409 };
    if (result?.ok) contentCache.set(key, { value: result, expiresAt: Date.now() + CONTENT_TTL_MS, staleUntil: Date.now() + STALE_TTL_MS });
    else if (cached?.value?.ok && cached.staleUntil > Date.now()) return staleProjection(cached.value);
    return result;
  }).finally(() => contentInFlight.delete(key));
  contentInFlight.set(key, promise);
  return promise;
}

function publicSelector() {
  const accountId = String(process.env.TIKTOK_PUBLIC_ACCOUNT_ID || "").trim();
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,28}$/i.test(accountId)) return { key: `id:${accountId}`, accountId };
  const email = String(process.env.TIKTOK_PUBLIC_ACCOUNT_EMAIL || process.env.CFS_TIKTOK_PUBLIC_ACCOUNT_EMAIL || "").trim().toLowerCase();
  if (email && email.length <= 254 && !/[\u0000-\u001f\u007f]/.test(email)) return { key: `email:${email}`, email };
  return null;
}

async function publicAccount(selector) {
  if (selector.accountId) {
    return (await getPool().query("select account_id,scope from tiktok_connections where account_id=$1", [selector.accountId])).rows[0] || null;
  }
  return (await getPool().query("select c.account_id,c.scope from tiktok_connections c join accounts a on a.id=c.account_id where lower(a.email)=$1 limit 1", [selector.email])).rows[0] || null;
}

function publicFailure(state, message, connected = false) {
  return {
    ok: false,
    connected,
    videos: [],
    profile: null,
    stats: emptyStats(),
    state,
    stale: false,
    live: tiktokLiveProjection(),
    last_success_at: null,
    message
  };
}

export async function publicTikTokVideos({ cursor = null, maxCount = 6 } = {}) {
  const selector = publicSelector();
  if (!selector) return publicFailure("not_configured", "TikTok ist für die öffentliche Website nicht zugeordnet.");
  const normalizedCursor = cursor == null || cursor === "" ? null : normalizeTikTokCursor(cursor);
  if (cursor != null && cursor !== "" && !normalizedCursor) return publicFailure("invalid_request", "TikTok-Pagination ist ungültig.");
  const bounded = boundedMaxCount(maxCount);
  const key = `${selector.key}:${normalizedCursor || "first"}:${bounded}`;
  const cached = publicCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.value, cache: { ...(cached.value.cache || {}), mode: "cache" } };
  if (publicInFlight.has(key)) return publicInFlight.get(key);
  const promise = (async () => {
    let row;
    try { row = await publicAccount(selector); } catch { return publicFailure("temporarily_unavailable", "TikTok ist derzeit nicht abrufbar."); }
    if (!row) return publicFailure("not_connected", "TikTok ist noch nicht für die öffentliche Website veröffentlicht.");
    const result = await readTikTokContentFor(row.account_id, { cursor: normalizedCursor, maxCount: bounded });
    if (result?.ok) {
      const value = { ...result, public: true, connected: true, cache: { ...(result.cache || {}), mode: "provider", cover_urls: result.video_query?.status === "refreshed" ? "not_persisted" : "not_cached" } };
      publicCache.set(key, { value, expiresAt: Date.now() + CONTENT_TTL_MS, staleUntil: Date.now() + STALE_TTL_MS });
      return value;
    }
    if (cached?.value?.ok && cached.staleUntil > Date.now()) {
      return { ...staleProjection(cached.value), public: true, state: "stale", message: "TikTok-Daten sind vorübergehend nicht erreichbar; zuletzt bestätigte Inhalte werden veraltet angezeigt." };
    }
    const state = result?.error === "TIKTOK_REAUTH_REQUIRED" ? "authorization_required" : result?.status === 429 ? "rate_limited" : result?.status === 503 ? "temporarily_unavailable" : result?.error === "TIKTOK_NOT_CONNECTED" ? "not_connected" : "sync_error";
    return publicFailure(state, state === "authorization_required" ? "TikTok benötigt eine erneute Autorisierung." : "TikTok-Inhalte sind derzeit nicht abrufbar.", true);
  })().finally(() => publicInFlight.delete(key));
  publicInFlight.set(key, promise);
  return promise;
}

export async function syncTikTok(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const access = await providerAccess(account.id, pool);
  if (access.state !== "ready") return accessFailure(access);
  try {
    const info = await userInfo(access.accessToken, access.row.scope, access.row.open_id);
    let persistence = "profile_and_sync_ledger";
    const client = await pool.connect();
    try {
      await client.query("begin");
      const saved = await client.query("update tiktok_connections set updated_at=now(),scope=$2 where account_id=$1", [account.id, scopeText(access.row.scope)]);
      if (saved.rowCount !== 1) {
        await client.query("rollback");
        return { error: "TIKTOK_NOT_CONNECTED", status: 404 };
      }
      await persistTikTokProjection(client, account.id, info, access.row.open_id, access.row.scope);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => {});
      if (error?.code !== "42P01") throw error;
      // Migration 028 is additive and may not yet exist on an older local
      // schema. Preserve the prior connection-only sync contract there.
      const saved = await pool.query("update tiktok_connections set updated_at=now(),scope=$2 where account_id=$1", [account.id, scopeText(access.row.scope)]);
      if (saved.rowCount !== 1) return { error: "TIKTOK_NOT_CONNECTED", status: 404 };
      persistence = "connection_metadata_only_migration_required";
    } finally {
      client.release();
    }
    invalidateTikTokCaches(account.id);
    return {
      ok: true,
      connected: true,
      verified: true,
      profile: publicProfile(info),
      stats: info.stats,
      scopes: scopeProjection(access.row.scope),
      live: tiktokLiveProjection(),
      sync_state: "sync_success",
      synced_at: new Date().toISOString(),
      persistence
    };
  } catch (error) {
    return providerError(error, "TIKTOK_SYNC_FAILED");
  }
}

export async function startTikTok(req, res) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!tiktokConfigured()) return { error: "TIKTOK_NOT_CONFIGURED", status: 503 };
  // TikTok Login Kit Web documents state and exact redirect URI binding, but
  // does not document a PKCE parameter for this web flow. Do not invent one.
  const state = createOAuthState();
  await getPool().query("insert into oauth_states (account_id, provider, state, expires_at) values ($1, 'tiktok', $2, now()+($3 || ' seconds')::interval)", [account.id, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const authorizationUrl = buildTikTokAuthorizationUrl({
    clientKey: process.env.TIKTOK_CLIENT_KEY,
    scopes: TIKTOK_REQUIRED_OAUTH_SCOPES,
    redirectUri: tiktokRedirectUri(req),
    state: state.raw,
    showConsent: shouldShowTikTokConsent(req.url)
  });
  res.setHeader("set-cookie", cookie(oauthCookieName("tiktok"), state.raw, OAUTH_STATE_TTL_SECONDS));
  res.writeHead(302, { location: authorizationUrl });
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
    const result = await providerRequest({
      provider: "tiktok",
      endpoint: "token",
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
      body: new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY,
        client_secret: process.env.TIKTOK_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: tiktokRedirectUri(req)
      })
    });
    const exchanged = tokenResponse(result.data, { requireRefresh: true });
    if (!exchanged) return { error: "TIKTOK_TOKEN_EXCHANGE_FAILED", status: 502 };
    const callbackScopes = parseTikTokScopes(url.searchParams.get("scopes"));
    const token = { ...exchanged, scope: exchanged.scope.length ? exchanged.scope : callbackScopes };
    if (tikTokScopeFlags(token.scope).basic) {
      const info = await userInfo(token.access_token, token.scope, token.open_id);
      if (!info?.open_id || info.open_id !== token.open_id) return { error: "TIKTOK_IDENTITY_MISMATCH", status: 409 };
    }
    await getPool().query(
      "insert into tiktok_connections (account_id,open_id,access_token,refresh_token,expires_at,refresh_expires_at,scope,updated_at) values ($1,$2,$3,$4,now()+($5||' seconds')::interval,now()+($6||' seconds')::interval,$7,now()) on conflict(account_id) do update set open_id=excluded.open_id,access_token=excluded.access_token,refresh_token=excluded.refresh_token,expires_at=excluded.expires_at,refresh_expires_at=excluded.refresh_expires_at,scope=excluded.scope,updated_at=now()",
      [row.account_id, token.open_id, sealProviderToken(token.access_token), sealProviderToken(token.refresh_token), String(token.expires_in), String(token.refresh_expires_in), scopeText(token.scope)]
    );
    invalidateTikTokCaches(row.account_id);
    res.writeHead(302, { location: "/pages/integrations.html?tiktok=connected" });
    res.end();
  } catch (error) {
    return providerError(error, "TIKTOK_TOKEN_EXCHANGE_FAILED");
  }
}

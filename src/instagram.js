import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerEndpoint, providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { openProviderToken, providerTokenEncryptionStatus, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";
import { dedupeInstagramMedia, INSTAGRAM_MEDIA_MAX, INSTAGRAM_REQUIRED_OAUTH_SCOPES, normalizeInstagramMedia, normalizeInstagramProfile, normalizeInstagramToken, parseInstagramScopes } from "./instagram-contracts.js";

const PROFILE_FIELDS = "user_id,username,name,biography,profile_picture_url,followers_count,follows_count,media_count";
const MEDIA_FIELDS = "id,media_type,media_product_type,media_url,thumbnail_url,permalink,caption,timestamp,like_count,comments_count,view_count,children{id,media_type,media_url,thumbnail_url}";
const CONTENT_TTL_MS = 60_000;
const contentCache = new Map();
const contentInFlight = new Map();

function instagramRedirectUri() { return redirectUri("instagram"); }
function scopeText(value) { return parseInstagramScopes(value).join(" "); }
function scopes(value) { return parseInstagramScopes(value); }
function providerError(error, fallback) {
  if (error instanceof ProviderHttpError) {
    if (error.code === "PROVIDER_RATE_LIMITED") return { error: `${fallback}_RATE_LIMITED`, status: 429 };
    if (error.code === "PROVIDER_UNAUTHORIZED" || ["invalid_token", "access_token_invalid", "authorization_required", "scope_not_authorized"].includes(error.providerReason)) return { error: `${fallback}_REAUTH_REQUIRED`, status: 409 };
    if (["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE"].includes(error.code)) return { error: `${fallback}_UNAVAILABLE`, status: 503 };
  }
  return { error: fallback, status: 502 };
}
function failureState(failure) {
  if (failure?.status === 429 || /_RATE_LIMITED$/.test(failure?.error || "")) return "rate_limited";
  if (failure?.status === 409 || /REAUTH_REQUIRED$/.test(failure?.error || "")) return "authorization_required";
  if (failure?.status === 503 || /_UNAVAILABLE$/.test(failure?.error || "")) return "temporarily_unavailable";
  return "sync_error";
}
function accessFailure(access, fallback = "INSTAGRAM_SYNC_FAILED") {
  const statuses = {
    not_connected: { error: "INSTAGRAM_NOT_CONNECTED", status: 404 },
    not_configured: { error: "INSTAGRAM_NOT_CONFIGURED", status: 503 },
    authorization_required: { error: "INSTAGRAM_REAUTH_REQUIRED", status: 409 },
    temporarily_unavailable: { error: `${fallback}_UNAVAILABLE`, status: 503 },
    rate_limited: { error: `${fallback}_RATE_LIMITED`, status: 429 }
  };
  return statuses[access?.state] || { error: fallback, status: 502 };
}
function syncMetadata({ configured, row, tokenStatus, state, verified = false, error = null, scopes: granted = [] } = {}) {
  return buildProviderSyncMetadata({
    provider: "instagram",
    source: "instagram_business_login",
    configured,
    connection: row ? "record_present" : "not_connected",
    tokenStatus,
    verified,
    scopes: granted,
    state,
    error,
    authorizationRequired: state === "authorization_required",
    availableFunctions: ["profile_read", "media_read", "media_metrics_read"]
  });
}

export function instagramConfigured() {
  try { instagramRedirectUri(); } catch { return false; }
  return Boolean(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET && providerTokenEncryptionStatus().configured);
}

function clearOAuthCookies(res) { res.setHeader("set-cookie", [cookie(oauthCookieName("instagram"), "", 0)]); }
function apiSearch(accessToken, search = {}) { return { ...search, access_token: accessToken }; }

async function instagramRequest(endpoint, accessToken, search = {}) {
  return (await providerRequest({ provider: "instagram", endpoint, search: apiSearch(accessToken, search), maxBytes: 512 * 1024 })).data;
}

async function fetchProfile(accessToken) {
  return normalizeInstagramProfile(await instagramRequest("me", accessToken, { fields: PROFILE_FIELDS }));
}

async function fetchMedia(accessToken) {
  const payload = await instagramRequest("media", accessToken, { fields: MEDIA_FIELDS, limit: INSTAGRAM_MEDIA_MAX });
  const items = Array.isArray(payload?.data) ? payload.data : [];
  return dedupeInstagramMedia(items.map(normalizeInstagramMedia).filter(Boolean));
}

async function fetchContent(accessToken) {
  const [profile, media] = await Promise.all([fetchProfile(accessToken), fetchMedia(accessToken)]);
  if (!profile) throw new Error("INSTAGRAM_PROFILE_INVALID");
  const sum = key => {
    const values = media.map(item => item[key]).filter(value => Number.isSafeInteger(value) && value >= 0);
    return values.length ? values.reduce((total, value) => total + value, 0) : null;
  };
  return {
    profile,
    stats: {
      follower_count: profile.followers_count,
      following_count: profile.follows_count,
      media_count: profile.media_count,
      visible_media_count: media.length,
      post_count: media.filter(item => item.media_product_type === "FEED").length,
      reel_count: media.filter(item => item.media_product_type === "REELS").length,
      likes_count: sum("like_count"),
      comments_count: sum("comments_count"),
      views_count: sum("view_count"),
      reach: null,
      interactions: null,
      metrics_scope: "returned_media"
    },
    media,
    fetched_at: new Date().toISOString()
  };
}

async function refreshInstagram(accessToken) {
  const result = await providerRequest({
    provider: "instagram",
    endpoint: "refreshToken",
    search: { grant_type: "ig_refresh_token", access_token: accessToken },
    maxBytes: 64 * 1024
  });
  const token = normalizeInstagramToken(result.data, { requireExpiry: true });
  return token ? { ...token, refresh_token: token.access_token, scope: INSTAGRAM_REQUIRED_OAUTH_SCOPES } : null;
}

async function providerAccess(accountId, pool) {
  if (!instagramConfigured()) return { state: "not_configured", error_code: "INSTAGRAM_NOT_CONFIGURED" };
  try {
    return await withProviderAccess({
      pool,
      accountId,
      provider: "instagram",
      selectSql: "select instagram_user_id,username,access_token_ciphertext as access_token,refresh_token_ciphertext as refresh_token,expires_at,scope,verified,authorization_required,updated_at from instagram_connections where account_id=$1 for update",
      decrypt: value => openProviderToken(value),
      encrypt: value => sealProviderToken(value),
      refresh: refreshInstagram,
      persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
        const result = await client.query(
          "update instagram_connections set access_token_ciphertext=$2,refresh_token_ciphertext=$3,expires_at=now()+($4||' seconds')::interval,scope=$5,authorization_required=false,updated_at=now() where account_id=$1 and access_token_ciphertext=$6",
          [id, encryptedAccess, encryptedRefresh, String(token.expires_in), scopeText(token.scope || row.scope), row.access_token]
        );
        if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
      }
    });
  } catch (error) {
    if (error?.code === "42P01") return { state: "temporarily_unavailable", error_code: "INSTAGRAM_SCHEMA_REQUIRED" };
    throw error;
  }
}

function baseStatus({ configured, row, tokenStatus }) {
  const granted = scopes(row?.scope || "");
  const state = row ? (configured ? "connection_saved" : "not_configured") : configured ? "not_connected" : "not_configured";
  return {
    ok: true,
    configured,
    connected: Boolean(row),
    connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER,
    token_status: tokenStatus,
    verified: false,
    profile: null,
    stats: null,
    media: [],
    scope: row?.scope || "",
    scopes: { granted, required: [...INSTAGRAM_REQUIRED_OAUTH_SCOPES], missing: INSTAGRAM_REQUIRED_OAUTH_SCOPES.filter(item => !granted.includes(item)) },
    expires_at: row?.expires_at || null,
    updated_at: row?.updated_at || null,
    last_success_at: null,
    sync_state: state,
    authorization_required: row?.authorization_required === true,
    sync: syncMetadata({ configured, row, tokenStatus, state, scopes: granted })
  };
}

export async function getInstagramStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const configured = instagramConfigured();
  let row;
  try {
    row = (await getPool().query("select instagram_user_id,username,scope,expires_at,updated_at,verified,authorization_required from instagram_connections where account_id=$1", [account.id])).rows[0];
  } catch (error) {
    if (error?.code === "42P01") return { ...baseStatus({ configured, row: null, tokenStatus: "not_connected" }), error: "INSTAGRAM_SCHEMA_REQUIRED" };
    throw error;
  }
  const base = baseStatus({ configured, row, tokenStatus: row ? tokenStatusFor(row) : "not_connected" });
  if (!row || !configured) return base;
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") {
    const state = access.state === "authorization_required" ? "authorization_required" : access.state === "rate_limited" ? "rate_limited" : "temporarily_unavailable";
    return { ...base, sync_state: state, authorization_required: state === "authorization_required", error: access.error_code, sync: syncMetadata({ configured, row, tokenStatus: base.token_status, state, scopes: row.scope, error: access.error_code }) };
  }
  try {
    const content = await getCachedContent(account.id, access.accessToken);
    const now = new Date().toISOString();
    return { ...base, connected: true, verified: true, profile: content.profile, stats: content.stats, media: content.media, scope: scopeText(access.row.scope || row.scope), scopes: { granted: scopes(access.row.scope || row.scope), required: [...INSTAGRAM_REQUIRED_OAUTH_SCOPES], missing: [] }, expires_at: access.row.expires_at || row.expires_at, last_success_at: now, sync_state: "verified", sync: syncMetadata({ configured, row, tokenStatus: "not_expired_verified", state: "verified", verified: true, scopes: access.row.scope || row.scope, lastSuccessAt: now }) };
  } catch (error) {
    const failure = providerError(error, "INSTAGRAM_STATUS_FAILED");
    const state = failureState(failure);
    return { ...base, sync_state: state, authorization_required: state === "authorization_required", error: failure.error, sync: syncMetadata({ configured, row, tokenStatus: base.token_status, state, scopes: row.scope, error: failure.error }) };
  }
}

async function getCachedContent(accountId, accessToken) {
  const cached = contentCache.get(accountId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (contentInFlight.has(accountId)) return contentInFlight.get(accountId);
  const promise = fetchContent(accessToken).then(value => { contentCache.set(accountId, { value, expiresAt: Date.now() + CONTENT_TTL_MS }); return value; }).finally(() => contentInFlight.delete(accountId));
  contentInFlight.set(accountId, promise);
  return promise;
}

export async function getInstagramContent(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return accessFailure(access, "INSTAGRAM_CONTENT_FAILED");
  try { return { ok: true, connected: true, verified: true, ...(await getCachedContent(account.id, access.accessToken)), sync_state: "verified" }; }
  catch (error) { return providerError(error, "INSTAGRAM_CONTENT_FAILED"); }
}

async function persistProjection(client, accountId, content, scope, state = "sync_success", errorCode = null) {
  const now = new Date().toISOString();
  await client.query(
    `insert into instagram_profiles
      (account_id,instagram_user_id,username,name,biography,profile_picture_url,followers_count,follows_count,media_count,scope,source,last_success_at,last_attempt_at,last_error_code,updated_at)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'instagram_business_login',$11,$11,$12,now())
     on conflict(account_id) do update set instagram_user_id=excluded.instagram_user_id,username=excluded.username,name=excluded.name,biography=excluded.biography,profile_picture_url=excluded.profile_picture_url,followers_count=excluded.followers_count,follows_count=excluded.follows_count,media_count=excluded.media_count,scope=excluded.scope,last_success_at=excluded.last_success_at,last_attempt_at=excluded.last_attempt_at,last_error_code=excluded.last_error_code,updated_at=now()`,
    [accountId, content.profile.user_id, content.profile.username || null, content.profile.name || null, content.profile.biography || null, content.profile.profile_picture_url, content.profile.followers_count, content.profile.follows_count, content.profile.media_count, scopeText(scope), now, errorCode]
  );
  await client.query("delete from instagram_media where account_id=$1", [accountId]);
  for (const media of content.media) {
    await client.query(
      `insert into instagram_media
        (account_id,media_id,media_type,media_product_type,caption,media_url,thumbnail_url,permalink,published_at,like_count,comments_count,view_count,reach,total_interactions,updated_at)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,now())`,
      [accountId, media.id, media.media_type, media.media_product_type, media.caption || null, media.media_url, media.thumbnail_url, media.permalink, media.timestamp, media.like_count, media.comments_count, media.view_count, media.reach, media.total_interactions]
    );
  }
  await client.query(
    `insert into provider_sync_states(account_id,provider,state,source,last_success_at,last_attempt_at,freshness_at,last_error_code,updated_at)
     values($1,'instagram',$2,'instagram_business_login',$3,$3,$3,$4,now())
     on conflict(account_id,provider) do update set state=excluded.state,source=excluded.source,last_success_at=excluded.last_success_at,last_attempt_at=excluded.last_attempt_at,freshness_at=excluded.freshness_at,last_error_code=excluded.last_error_code,updated_at=now()`,
    [accountId, state, now, errorCode]
  );
}

export async function syncInstagram(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return accessFailure(access);
  try {
    const content = await fetchContent(access.accessToken);
    const client = await getPool().connect();
    try { await client.query("begin"); await persistProjection(client, account.id, content, access.row.scope); await client.query("commit"); }
    catch (error) { await client.query("rollback").catch(() => {}); if (error?.code === "42P01") return { error: "INSTAGRAM_SCHEMA_REQUIRED", status: 503 }; throw error; }
    finally { client.release(); }
    contentCache.delete(account.id);
    return { ok: true, connected: true, verified: true, ...content, sync_state: "sync_success" };
  } catch (error) { return providerError(error, "INSTAGRAM_SYNC_FAILED"); }
}

export async function startInstagram(req, res) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!instagramConfigured()) return { error: "INSTAGRAM_NOT_CONFIGURED", status: 503 };
  const state = createOAuthState();
  await getPool().query("insert into oauth_states (account_id,provider,state,expires_at) values ($1,'instagram',$2,now()+($3 || ' seconds')::interval)", [account.id, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const params = providerEndpoint("instagram", "authorize", { client_id: process.env.INSTAGRAM_APP_ID, redirect_uri: instagramRedirectUri(), response_type: "code", scope: INSTAGRAM_REQUIRED_OAUTH_SCOPES.join(","), state: state.raw, enable_fb_login: "false" });
  res.setHeader("set-cookie", [cookie(oauthCookieName("instagram"), state.raw, OAUTH_STATE_TTL_SECONDS)]);
  res.writeHead(302, { location: params.href });
  res.end();
}

export async function finishInstagram(req, res, url) {
  if (!instagramConfigured()) return { error: "INSTAGRAM_NOT_CONFIGURED", status: 503 };
  const state = String(url.searchParams.get("state") || "");
  const cookieState = readCookie(req, oauthCookieName("instagram"));
  if (!state || !sameSecretValue(state, cookieState)) { clearOAuthCookies(res); return { error: "INSTAGRAM_OAUTH_STATE_INVALID", status: 400 }; }
  const account = await currentAccount(req);
  if (!account) { clearOAuthCookies(res); return { error: "AUTHENTICATION_REQUIRED", status: 401 }; }
  const row = await consumeOAuthState(getPool(), { provider: "instagram", accountId: account.id, rawState: state });
  clearOAuthCookies(res);
  if (!row) return { error: "INSTAGRAM_OAUTH_STATE_EXPIRED", status: 400 };
  if (url.searchParams.has("error") || !url.searchParams.get("code")) return { error: "INSTAGRAM_OAUTH_DENIED", status: 400 };
  try {
    const shortResult = await providerRequest({ provider: "instagram", endpoint: "token", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID, client_secret: process.env.INSTAGRAM_APP_SECRET, grant_type: "authorization_code", redirect_uri: instagramRedirectUri(), code: String(url.searchParams.get("code")) }), maxBytes: 64 * 1024 });
    const shortToken = normalizeInstagramToken(shortResult.data);
    if (!shortToken) return { error: "INSTAGRAM_TOKEN_EXCHANGE_FAILED", status: 502 };
    const longResult = await providerRequest({ provider: "instagram", endpoint: "longLivedToken", search: { grant_type: "ig_exchange_token", client_secret: process.env.INSTAGRAM_APP_SECRET, access_token: shortToken.access_token }, maxBytes: 64 * 1024 });
    const longToken = normalizeInstagramToken(longResult.data, { requireExpiry: true });
    if (!longToken) return { error: "INSTAGRAM_LONG_LIVED_TOKEN_FAILED", status: 502 };
    const profile = await fetchProfile(longToken.access_token);
    if (!profile) return { error: "INSTAGRAM_PROFILE_NOT_FOUND", status: 409 };
    const tokenScope = scopeText(longToken.scope.length ? longToken.scope : INSTAGRAM_REQUIRED_OAUTH_SCOPES);
    const encrypted = sealProviderToken(longToken.access_token);
    await getPool().query(
      `insert into instagram_connections(account_id,instagram_user_id,username,access_token_ciphertext,refresh_token_ciphertext,expires_at,scope,verified,authorization_required,updated_at)
       values($1,$2,$3,$4,$4,now()+($5||' seconds')::interval,$6,true,false,now())
       on conflict(account_id) do update set instagram_user_id=excluded.instagram_user_id,username=excluded.username,access_token_ciphertext=excluded.access_token_ciphertext,refresh_token_ciphertext=excluded.refresh_token_ciphertext,expires_at=excluded.expires_at,scope=excluded.scope,verified=true,authorization_required=false,updated_at=now()`,
      [account.id, profile.user_id, profile.username || null, encrypted, String(longToken.expires_in), tokenScope]
    );
    contentCache.delete(account.id);
    return { redirect: "/pages/integrations.html?instagram=connected" };
  } catch (error) {
    if (error?.code === "42P01") return { error: "INSTAGRAM_SCHEMA_REQUIRED", status: 503 };
    return providerError(error, "INSTAGRAM_TOKEN_EXCHANGE_FAILED");
  }
}

export async function disconnectInstagram(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const client = await getPool().connect();
  try {
    await client.query("begin");
    await client.query("delete from instagram_media where account_id=$1", [account.id]);
    await client.query("delete from instagram_profiles where account_id=$1", [account.id]);
    await client.query("delete from provider_sync_states where account_id=$1 and provider='instagram'", [account.id]);
    await client.query("delete from instagram_connections where account_id=$1", [account.id]);
    await client.query("update creator_public_visibility set instagram_enabled=false,updated_at=now() where account_id=$1", [account.id]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    if (error?.code === "42P01") return { error: "INSTAGRAM_SCHEMA_REQUIRED", status: 503 };
    throw error;
  } finally { client.release(); }
  contentCache.delete(account.id);
  return { ok: true, connected: false, revocation: "provider_revoke_not_available_for_business_login" };
}

export async function getInstagramVisibility(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    const result = await getPool().query("select instagram_enabled,updated_at from creator_public_visibility where account_id=$1", [account.id]);
    return { ok: true, instagram_enabled: result.rows?.[0]?.instagram_enabled === true, updated_at: result.rows?.[0]?.updated_at || null };
  } catch (error) { if (error?.code === "42703" || error?.code === "42P01") return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 }; throw error; }
}

export async function setInstagramVisibility(req, body) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    const result = await getPool().query("insert into creator_public_visibility(account_id,instagram_enabled,updated_at) values($1,$2,now()) on conflict(account_id) do update set instagram_enabled=excluded.instagram_enabled,updated_at=now() returning instagram_enabled,updated_at", [account.id, body?.instagram_enabled === true]);
    return { ok: true, instagram_enabled: result.rows?.[0]?.instagram_enabled === true, updated_at: result.rows?.[0]?.updated_at || null };
  } catch (error) { if (error?.code === "42703" || error?.code === "42P01") return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 }; throw error; }
}

export async function publicInstagramForAccount(accountId) {
  if (!accountId) return { ok: true, available: false, provider_status: "NOT_CONFIGURED", profile: null, media: [] };
  try {
    const visibility = await getPool().query("select instagram_enabled from creator_public_visibility where account_id=$1", [accountId]);
    if (visibility.rows?.[0]?.instagram_enabled !== true) return { ok: true, available: false, provider_status: "PRIVATE", profile: null, media: [], message: "Instagram-Daten sind nicht öffentlich freigegeben." };
    const access = await providerAccess(accountId, getPool());
    if (access.state !== "ready") return { ok: true, available: false, provider_status: "UNAVAILABLE", profile: null, media: [] };
    const content = await getCachedContent(accountId, access.accessToken);
    return { ok: true, available: true, public: true, provider_status: "VERIFIED", stale: false, profile: { username: content.profile.username, name: content.profile.name, biography: content.profile.biography, profile_picture_url: content.profile.profile_picture_url, followers_count: content.profile.followers_count, follows_count: content.profile.follows_count, media_count: content.profile.media_count, url: content.profile.url }, media: content.media, fetched_at: content.fetched_at };
  } catch (error) {
    if (error?.code === "42703" || error?.code === "42P01") return { ok: true, available: false, provider_status: "PUBLIC_VISIBILITY_UNAVAILABLE", profile: null, media: [] };
    return { ok: true, available: false, provider_status: "UNAVAILABLE", profile: null, media: [] };
  }
}

export async function publicInstagram() {
  const id = String(process.env.INSTAGRAM_PUBLIC_ACCOUNT_ID || "").trim();
  const email = String(process.env.INSTAGRAM_PUBLIC_ACCOUNT_EMAIL || "").trim().toLowerCase();
  let accountId = id || null;
  try {
    if (!accountId && email) accountId = (await getPool().query("select id from accounts where lower(email)=lower($1) limit 1", [email])).rows?.[0]?.id || null;
  } catch { accountId = null; }
  return publicInstagramForAccount(accountId);
}

export function clearInstagramCache(accountId = null) { if (accountId) contentCache.delete(accountId); else { contentCache.clear(); contentInFlight.clear(); } }

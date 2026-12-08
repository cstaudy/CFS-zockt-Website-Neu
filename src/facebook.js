import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerEndpoint, providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { openProviderToken, providerTokenEncryptionStatus, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";
import { FACEBOOK_GRAPH_VERSION, FACEBOOK_REQUIRED_READ_SCOPES, FACEBOOK_PUBLISH_SCOPES, FACEBOOK_STREAM_SCOPES, normalizeFacebookAccount, normalizeFacebookContent, normalizeFacebookPage, normalizeFacebookToken, parseFacebookScopes } from "./facebook-contracts.js";

const PAGE_FIELDS = "id,name,username,link,followers_count,fan_count,picture{url}";
const FEED_FIELDS = "id,message,created_time,permalink_url,type,reactions.limit(0).summary(true),comments.limit(0).summary(true),shares";
const INSIGHT_METRICS = "page_follows,page_post_engagements,page_impressions,page_media_view";
const CONTENT_TTL_MS = 60_000;
const contentCache = new Map();
const contentInFlight = new Map();

function facebookRedirectUri() { return redirectUri("facebook"); }
function scopeText(value) { return parseFacebookScopes(value).join(","); }
function scopes(value) { return parseFacebookScopes(value); }
function schemaError(error) { return error?.code === "42P01" || error?.code === "42703" || error?.code === "23514"; }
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
function syncMetadata({ configured, row, tokenStatus, state, verified = false, error = null, granted = [] } = {}) {
  return buildProviderSyncMetadata({
    provider: "facebook",
    source: "facebook_graph_api",
    configured,
    connection: row ? "record_present" : "not_connected",
    tokenStatus,
    verified,
    scopes: granted,
    state,
    error,
    authorizationRequired: state === "authorization_required",
    availableFunctions: ["page_read", "feed_read", "analytics_read", "reels_publish_prepare", "live_read"]
  });
}

export function facebookConfigured() {
  try { facebookRedirectUri(); } catch { return false; }
  return Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET && providerTokenEncryptionStatus().configured);
}

function clearOAuthCookies(res) { res.setHeader("set-cookie", [cookie(oauthCookieName("facebook"), "", 0)]); }
function apiSearch(accessToken, search = {}) { return { ...search, access_token: accessToken }; }
async function facebookRequest(endpoint, accessToken, search = {}) {
  return (await providerRequest({ provider: "facebook", endpoint, search: apiSearch(accessToken, search), maxBytes: 768 * 1024 })).data;
}
async function fetchPage(accessToken, pageId) { return normalizeFacebookPage(await facebookRequest("page", accessToken, { page_id: pageId, fields: PAGE_FIELDS })); }
async function fetchFeed(accessToken, pageId) { return facebookRequest("feed", accessToken, { page_id: pageId, fields: FEED_FIELDS, limit: 25, summary: "true" }); }
async function fetchInsights(accessToken, pageId) { return facebookRequest("insights", accessToken, { page_id: pageId, metric: INSIGHT_METRICS, period: "day" }); }
async function fetchContent(accessToken, pageId) {
  const [page, feed, insights] = await Promise.all([fetchPage(accessToken, pageId), fetchFeed(accessToken, pageId), fetchInsights(accessToken, pageId)]);
  return normalizeFacebookContent({ page, feed, insights });
}

async function refreshFacebook(userAccessToken, row) {
  const exchanged = await providerRequest({ provider: "facebook", endpoint: "token", search: { grant_type: "fb_exchange_token", client_id: process.env.FACEBOOK_APP_ID, client_secret: process.env.FACEBOOK_APP_SECRET, fb_exchange_token: userAccessToken }, maxBytes: 64 * 1024 });
  const userToken = normalizeFacebookToken(exchanged.data, { requireExpiry: true });
  if (!userToken) return null;
  const accounts = await providerRequest({ provider: "facebook", endpoint: "accounts", search: { access_token: userToken.access_token, fields: "id,name,username,link,followers_count,fan_count,picture{url},tasks,access_token", limit: 100 }, maxBytes: 512 * 1024 });
  const selected = (Array.isArray(accounts.data?.data) ? accounts.data.data : []).map(normalizeFacebookAccount).find(item => item?.page_id === row.facebook_page_id);
  if (!selected) return null;
  return { access_token: selected.page_access_token, refresh_token: userToken.access_token, expires_in: userToken.expires_in, scope: userToken.scope.length ? userToken.scope : FACEBOOK_REQUIRED_READ_SCOPES };
}

async function providerAccess(accountId, pool) {
  if (!facebookConfigured()) return { state: "not_configured", error_code: "FACEBOOK_NOT_CONFIGURED" };
  try {
    return await withProviderAccess({
      pool,
      accountId,
      provider: "facebook",
      selectSql: "select facebook_page_id,page_name,page_access_token_ciphertext as access_token,user_access_token_ciphertext as refresh_token,expires_at,scope,verified,authorization_required,updated_at from facebook_connections where account_id=$1 for update",
      decrypt: value => openProviderToken(value),
      encrypt: value => sealProviderToken(value),
      refresh: (token, row) => refreshFacebook(token, row),
      persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
        const result = await client.query(
          "update facebook_connections set page_access_token_ciphertext=$2,user_access_token_ciphertext=$3,expires_at=now()+($4||' seconds')::interval,scope=$5,authorization_required=false,updated_at=now() where account_id=$1 and page_access_token_ciphertext=$6",
          [id, encryptedAccess, encryptedRefresh, String(token.expires_in), scopeText(token.scope || row.scope), row.access_token]
        );
        if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
      }
    });
  } catch (error) {
    if (schemaError(error)) return { state: "temporarily_unavailable", error_code: "FACEBOOK_SCHEMA_REQUIRED" };
    throw error;
  }
}

function baseStatus({ configured, row, tokenStatus }) {
  const granted = scopes(row?.scope || "");
  const state = row ? (configured ? "connection_saved" : "not_configured") : configured ? "not_connected" : "not_configured";
  return {
    ok: true, configured, connected: Boolean(row), connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER,
    token_status: tokenStatus, verified: false, page: null, stats: null, posts: [], reels: [], insights: {},
    reels_status: "read_not_available_from_page_video_reels_endpoint", live: { status: "read_only_not_verified", video: null },
    scope: row?.scope || "", scopes: { granted, required: [...FACEBOOK_REQUIRED_READ_SCOPES], missing: FACEBOOK_REQUIRED_READ_SCOPES.filter(item => !granted.includes(item)), publish: [...FACEBOOK_PUBLISH_SCOPES], stream: [...FACEBOOK_STREAM_SCOPES] },
    expires_at: row?.expires_at || null, updated_at: row?.updated_at || null, last_success_at: null, sync_state: state,
    authorization_required: row?.authorization_required === true,
    sync: syncMetadata({ configured, row, tokenStatus, state, scopes: granted })
  };
}

export async function getFacebookStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const configured = facebookConfigured();
  let row;
  try { row = (await getPool().query("select facebook_page_id,page_name,scope,expires_at,updated_at,verified,authorization_required from facebook_connections where account_id=$1", [account.id])).rows[0]; }
  catch (error) { if (schemaError(error)) return { ...baseStatus({ configured, row: null, tokenStatus: "not_connected" }), error: "FACEBOOK_SCHEMA_REQUIRED" }; throw error; }
  const base = baseStatus({ configured, row, tokenStatus: row ? tokenStatusFor(row) : "not_connected" });
  if (!row || !configured) return base;
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") {
    const state = access.state === "authorization_required" ? "authorization_required" : access.state === "rate_limited" ? "rate_limited" : "temporarily_unavailable";
    return { ...base, sync_state: state, authorization_required: state === "authorization_required", error: access.error_code, sync: syncMetadata({ configured, row, tokenStatus: base.token_status, state, scopes: row.scope, error: access.error_code }) };
  }
  try {
    const content = await getCachedContent(account.id, access.accessToken, row.facebook_page_id);
    const now = new Date().toISOString();
    return { ...base, connected: true, verified: true, page: content.profile, stats: content.stats, posts: content.posts, reels: content.reels, reels_status: content.reels_status, insights: content.insights, live: content.live, scope: scopeText(access.row.scope || row.scope), scopes: { granted: scopes(access.row.scope || row.scope), required: [...FACEBOOK_REQUIRED_READ_SCOPES], missing: [], publish: [...FACEBOOK_PUBLISH_SCOPES], stream: [...FACEBOOK_STREAM_SCOPES] }, expires_at: access.row.expires_at || row.expires_at, last_success_at: now, sync_state: "verified", sync: syncMetadata({ configured, row, tokenStatus: "not_expired_verified", state: "verified", verified: true, scopes: access.row.scope || row.scope, lastSuccessAt: now }) };
  } catch (error) {
    const failure = providerError(error, "FACEBOOK_STATUS_FAILED");
    const state = failureState(failure);
    return { ...base, sync_state: state, authorization_required: state === "authorization_required", error: failure.error, sync: syncMetadata({ configured, row, tokenStatus: base.token_status, state, scopes: row.scope, error: failure.error }) };
  }
}

async function getCachedContent(accountId, accessToken, pageId) {
  const cached = contentCache.get(accountId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (contentInFlight.has(accountId)) return contentInFlight.get(accountId);
  const promise = fetchContent(accessToken, pageId).then(value => { contentCache.set(accountId, { value, expiresAt: Date.now() + CONTENT_TTL_MS }); return value; }).finally(() => contentInFlight.delete(accountId));
  contentInFlight.set(accountId, promise);
  return promise;
}

export async function getFacebookContent(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return { error: access.error_code || "FACEBOOK_NOT_CONNECTED", status: access.state === "not_connected" ? 404 : 503 };
  try { return { ok: true, connected: true, verified: true, ...(await getCachedContent(account.id, access.accessToken, access.row.facebook_page_id)), sync_state: "verified" }; }
  catch (error) { return providerError(error, "FACEBOOK_CONTENT_FAILED"); }
}

async function persistProjection(client, accountId, content, scope, pageId, state = "sync_success", errorCode = null) {
  const now = new Date().toISOString();
  await client.query(
    `insert into facebook_profiles (account_id,facebook_page_id,page_name,username,link,profile_picture_url,followers_count,fan_count,scope,source,last_success_at,last_attempt_at,last_error_code,updated_at)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9,'facebook_graph_api',$10,$10,$11,now())
     on conflict(account_id) do update set facebook_page_id=excluded.facebook_page_id,page_name=excluded.page_name,username=excluded.username,link=excluded.link,profile_picture_url=excluded.profile_picture_url,followers_count=excluded.followers_count,fan_count=excluded.fan_count,scope=excluded.scope,last_success_at=excluded.last_success_at,last_attempt_at=excluded.last_attempt_at,last_error_code=excluded.last_error_code,updated_at=now()`,
    [accountId, pageId, content.profile.name, content.profile.username, content.profile.link, content.profile.profile_picture_url, content.profile.followers_count, content.profile.fan_count, scopeText(scope), now, errorCode]
  );
  await client.query("delete from facebook_posts where account_id=$1", [accountId]);
  for (const post of content.posts) await client.query(
    `insert into facebook_posts (account_id,post_id,message,permalink_url,created_at,reaction_count,comment_count,share_count,media_type,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,now())`,
    [accountId, post.post_id, post.message, post.permalink_url, post.created_at, post.reaction_count, post.comment_count, post.share_count, post.media_type]
  );
  for (const [metric, value] of Object.entries(content.insights || {})) await client.query(
    `insert into facebook_insights (account_id,metric,period,value,source,updated_at) values($1,$2,'day',$3,'facebook_page_insights',now()) on conflict(account_id,metric,period) do update set value=excluded.value,updated_at=now()`,
    [accountId, metric, value]
  );
  await client.query(
    `insert into provider_sync_states(account_id,provider,state,source,last_success_at,last_attempt_at,freshness_at,last_error_code,updated_at) values($1,'facebook',$2,'facebook_graph_api',$3,$3,$3,$4,now()) on conflict(account_id,provider) do update set state=excluded.state,source=excluded.source,last_success_at=excluded.last_success_at,last_attempt_at=excluded.last_attempt_at,freshness_at=excluded.freshness_at,last_error_code=excluded.last_error_code,updated_at=now()`,
    [accountId, state, now, errorCode]
  );
}

export async function syncFacebook(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return { error: access.error_code || "FACEBOOK_NOT_CONNECTED", status: access.state === "not_connected" ? 404 : 503 };
  try {
    const content = await fetchContent(access.accessToken, access.row.facebook_page_id);
    const client = await getPool().connect();
    try { await client.query("begin"); await persistProjection(client, account.id, content, access.row.scope, access.row.facebook_page_id); await client.query("commit"); }
    catch (error) { await client.query("rollback").catch(() => {}); if (schemaError(error)) return { error: "FACEBOOK_SCHEMA_REQUIRED", status: 503 }; throw error; }
    finally { client.release(); }
    contentCache.delete(account.id);
    return { ok: true, connected: true, verified: true, ...content, sync_state: "sync_success" };
  } catch (error) { return providerError(error, "FACEBOOK_SYNC_FAILED"); }
}

export async function startFacebook(req, res) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!facebookConfigured()) return { error: "FACEBOOK_NOT_CONFIGURED", status: 503 };
  const state = createOAuthState();
  await getPool().query("insert into oauth_states (account_id,provider,state,expires_at) values ($1,'facebook',$2,now()+($3 || ' seconds')::interval)", [account.id, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const params = providerEndpoint("facebook", "authorize", { client_id: process.env.FACEBOOK_APP_ID, redirect_uri: facebookRedirectUri(), response_type: "code", scope: FACEBOOK_REQUIRED_READ_SCOPES.join(","), state: state.raw });
  res.setHeader("set-cookie", [cookie(oauthCookieName("facebook"), state.raw, OAUTH_STATE_TTL_SECONDS)]);
  res.writeHead(302, { location: params.href });
  res.end();
}

export async function finishFacebook(req, res, url) {
  if (!facebookConfigured()) return { error: "FACEBOOK_NOT_CONFIGURED", status: 503 };
  const state = String(url.searchParams.get("state") || "");
  const cookieState = readCookie(req, oauthCookieName("facebook"));
  if (!state || !sameSecretValue(state, cookieState)) { clearOAuthCookies(res); return { error: "FACEBOOK_OAUTH_STATE_INVALID", status: 400 }; }
  const account = await currentAccount(req);
  if (!account) { clearOAuthCookies(res); return { error: "AUTHENTICATION_REQUIRED", status: 401 }; }
  const row = await consumeOAuthState(getPool(), { provider: "facebook", accountId: account.id, rawState: state });
  clearOAuthCookies(res);
  if (!row) return { error: "FACEBOOK_OAUTH_STATE_EXPIRED", status: 400 };
  if (url.searchParams.has("error") || !url.searchParams.get("code")) return { error: "FACEBOOK_OAUTH_DENIED", status: 400 };
  try {
    const tokenResult = await providerRequest({ provider: "facebook", endpoint: "token", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: process.env.FACEBOOK_APP_ID, client_secret: process.env.FACEBOOK_APP_SECRET, redirect_uri: facebookRedirectUri(), code: String(url.searchParams.get("code")) }), maxBytes: 64 * 1024 });
    const shortToken = normalizeFacebookToken(tokenResult.data);
    if (!shortToken) return { error: "FACEBOOK_TOKEN_EXCHANGE_FAILED", status: 502 };
    const longResult = await providerRequest({ provider: "facebook", endpoint: "token", search: { grant_type: "fb_exchange_token", client_id: process.env.FACEBOOK_APP_ID, client_secret: process.env.FACEBOOK_APP_SECRET, fb_exchange_token: shortToken.access_token }, maxBytes: 64 * 1024 });
    const userToken = normalizeFacebookToken(longResult.data, { requireExpiry: true });
    if (!userToken) return { error: "FACEBOOK_LONG_LIVED_TOKEN_FAILED", status: 502 };
    const accounts = await providerRequest({ provider: "facebook", endpoint: "accounts", search: { access_token: userToken.access_token, fields: "id,name,username,link,followers_count,fan_count,picture{url},tasks,access_token", limit: 100 }, maxBytes: 512 * 1024 });
    const selected = (Array.isArray(accounts.data?.data) ? accounts.data.data : []).map(normalizeFacebookAccount).find(item => !process.env.FACEBOOK_PAGE_ID || item?.page_id === process.env.FACEBOOK_PAGE_ID);
    if (!selected) return { error: "FACEBOOK_PAGE_NOT_FOUND", status: 409 };
    const encryptedPage = sealProviderToken(selected.page_access_token);
    const encryptedUser = sealProviderToken(userToken.access_token);
    await getPool().query(
      `insert into facebook_connections(account_id,facebook_page_id,page_name,page_access_token_ciphertext,user_access_token_ciphertext,expires_at,scope,verified,authorization_required,updated_at) values($1,$2,$3,$4,$5,now()+($6||' seconds')::interval,$7,true,false,now()) on conflict(account_id) do update set facebook_page_id=excluded.facebook_page_id,page_name=excluded.page_name,page_access_token_ciphertext=excluded.page_access_token_ciphertext,user_access_token_ciphertext=excluded.user_access_token_ciphertext,expires_at=excluded.expires_at,scope=excluded.scope,verified=true,authorization_required=false,updated_at=now()`,
      [account.id, selected.page_id, selected.name, encryptedPage, encryptedUser, String(userToken.expires_in), scopeText(userToken.scope.length ? userToken.scope : FACEBOOK_REQUIRED_READ_SCOPES)]
    );
    contentCache.delete(account.id);
    return { redirect: "/pages/integrations.html?facebook=connected" };
  } catch (error) { if (schemaError(error)) return { error: "FACEBOOK_SCHEMA_REQUIRED", status: 503 }; return providerError(error, "FACEBOOK_TOKEN_EXCHANGE_FAILED"); }
}

export async function disconnectFacebook(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const client = await getPool().connect();
  try {
    await client.query("begin");
    for (const table of ["facebook_posts", "facebook_profiles", "facebook_insights"]) await client.query(`delete from ${table} where account_id=$1`, [account.id]);
    await client.query("delete from provider_sync_states where account_id=$1 and provider='facebook'", [account.id]);
    await client.query("delete from facebook_connections where account_id=$1", [account.id]);
    await client.query("update creator_public_visibility set facebook_enabled=false,updated_at=now() where account_id=$1", [account.id]);
    await client.query("commit");
  } catch (error) { await client.query("rollback").catch(() => {}); if (schemaError(error)) return { error: "FACEBOOK_SCHEMA_REQUIRED", status: 503 }; throw error; }
  finally { client.release(); }
  contentCache.delete(account.id);
  return { ok: true, connected: false, revocation: "provider_revoke_not_attempted" };
}

export async function getFacebookVisibility(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try { const result = await getPool().query("select facebook_enabled,updated_at from creator_public_visibility where account_id=$1", [account.id]); return { ok: true, facebook_enabled: result.rows?.[0]?.facebook_enabled === true, updated_at: result.rows?.[0]?.updated_at || null }; }
  catch (error) { if (schemaError(error)) return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 }; throw error; }
}

export async function setFacebookVisibility(req, body) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try { const result = await getPool().query("insert into creator_public_visibility(account_id,facebook_enabled,updated_at) values($1,$2,now()) on conflict(account_id) do update set facebook_enabled=excluded.facebook_enabled,updated_at=now() returning facebook_enabled,updated_at", [account.id, body?.facebook_enabled === true]); return { ok: true, facebook_enabled: result.rows?.[0]?.facebook_enabled === true, updated_at: result.rows?.[0]?.updated_at || null }; }
  catch (error) { if (schemaError(error)) return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 }; throw error; }
}

export async function publicFacebookForAccount(accountId) {
  if (!accountId) return { ok: true, available: false, provider_status: "NOT_CONFIGURED", page: null, stats: null, posts: [], reels: [] };
  try {
    const visibility = await getPool().query("select facebook_enabled from creator_public_visibility where account_id=$1", [accountId]);
    if (visibility.rows?.[0]?.facebook_enabled !== true) return { ok: true, available: false, provider_status: "PRIVATE", page: null, stats: null, posts: [], reels: [] };
    const access = await providerAccess(accountId, getPool());
    if (access.state !== "ready") return { ok: true, available: false, provider_status: "UNAVAILABLE", page: null, stats: null, posts: [], reels: [] };
    const content = await getCachedContent(accountId, access.accessToken, access.row.facebook_page_id);
    return { ok: true, available: true, public: true, provider_status: "VERIFIED", page: content.profile, stats: content.stats, posts: content.posts, reels: [], reels_status: content.reels_status, fetched_at: content.fetched_at };
  } catch (error) { return { ok: true, available: false, provider_status: schemaError(error) ? "PUBLIC_VISIBILITY_UNAVAILABLE" : "UNAVAILABLE", page: null, stats: null, posts: [], reels: [] }; }
}

export async function publicFacebook() {
  const id = String(process.env.FACEBOOK_PUBLIC_ACCOUNT_ID || "").trim();
  const email = String(process.env.FACEBOOK_PUBLIC_ACCOUNT_EMAIL || "").trim().toLowerCase();
  let accountId = id || null;
  try { if (!accountId && email) accountId = (await getPool().query("select id from accounts where lower(email)=lower($1) limit 1", [email])).rows?.[0]?.id || null; } catch { accountId = null; }
  return publicFacebookForAccount(accountId);
}

export function clearFacebookCache(accountId = null) { if (accountId) contentCache.delete(accountId); else { contentCache.clear(); contentInFlight.clear(); } }

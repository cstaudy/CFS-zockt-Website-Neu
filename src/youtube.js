import { getPool } from "./db.js";
import { currentAccount, cookie } from "./auth.js";
import { providerRequest, ProviderHttpError } from "./provider-http.js";
import { consumeOAuthState, createOAuthState, hashOAuthState, oauthCookieName, readCookie, redirectUri, sameSecretValue, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { requestOriginFor } from "./request-origin.js";
import { openProviderToken, providerTokenEncryptionStatus, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, tokenStatusFor } from "./provider-contracts.js";
import { dedupeYoutubeVideos, normalizeYoutubeChannel, normalizeYoutubePage, normalizeYoutubeVideo, parseYoutubeDuration, youtubeVideoUrl } from "./youtube-contracts.js";

const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
const YOUTUBE_FUNCTIONS = Object.freeze(["channel_read", "profile_read", "playlist_read", "video_read", "video_stats_read", "live_read"]);
const CONTENT_TTL_MS = 60_000;
const MAX_RESULTS = 20;
const MAX_BYTES = 512 * 1024;
const contentCache = new Map();
const contentInFlight = new Map();

function youtubeRedirectUri() { return redirectUri("youtube"); }
function scopeList(value) { return [...new Set(String(value || "").split(/[\s,]+/).map(item => item.trim()).filter(Boolean))].slice(0, 32); }
function scopeText(value) { return scopeList(value).join(" "); }
function validId(value) { return typeof value === "string" && /^[A-Za-z0-9_-]{6,128}$/.test(value) ? value : ""; }
function text(value, max = 3000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function safeCount(value) { const n = Number(value); return Number.isSafeInteger(n) && n >= 0 ? n : null; }
function youtubeHeaders(accessToken) { return { Authorization: `Bearer ${accessToken}` }; }

export function youtubeOAuthCookieNames(rawState, env = process.env) {
  const state = String(rawState || "");
  if (!state || state.length > 512) return null;
  const suffix = hashOAuthState(state).slice(0, 22);
  const hostPrefix = String(env.CFS_REVIEW_HOST_COOKIE_PREFIX || "").trim().toLowerCase() === "yes" ? "__Host-" : "";
  return {
    state: `${oauthCookieName("youtube", env)}_${suffix}`,
    pkce: `${hostPrefix}cfs_youtube_pkce_${suffix}`
  };
}

export function youtubeOAuthSetCookies(rawState, verifier, env = process.env) {
  const names = youtubeOAuthCookieNames(rawState, env);
  if (!names || !verifier) throw new Error("YOUTUBE_OAUTH_COOKIE_INPUT_INVALID");
  return [cookie(names.state, rawState, OAUTH_STATE_TTL_SECONDS), cookie(names.pkce, verifier, OAUTH_STATE_TTL_SECONDS)];
}

export function youtubeOAuthOriginMatches(req, expectedRedirect) {
  try { return requestOriginFor(req) === new URL(expectedRedirect).origin; } catch { return false; }
}

export function inspectYouTubeOAuthCallback({ state, cookieState, verifier } = {}) {
  const statePresent = typeof state === "string" && state.length > 0;
  const cookiePresent = typeof cookieState === "string" && cookieState.length > 0;
  const stateMatches = statePresent && sameSecretValue(state, cookieState);
  const verifierPresent = typeof verifier === "string" && verifier.length > 0;
  const verifierValid = verifierPresent && verifier.length >= 43 && verifier.length <= 128;
  return {
    statePresent,
    cookiePresent,
    stateMatches,
    verifierPresent,
    verifierValid,
    error: !stateMatches ? "YOUTUBE_OAUTH_STATE_INVALID" : !verifierValid ? "YOUTUBE_OAUTH_PKCE_INVALID" : null
  };
}

function clearOAuthCookies(res, names, clearLegacy = false) {
  const expired = names ? [cookie(names.state, "", 0), cookie(names.pkce, "", 0)] : [];
  if (clearLegacy) expired.push(cookie(oauthCookieName("youtube"), "", 0), cookie("cfs_youtube_pkce", "", 0));
  if (expired.length) res.setHeader("set-cookie", expired);
}

export function youtubeOAuthDiagnostic(req, url, expectedRedirect, result, event = "callback") {
  const expected = new URL(expectedRedirect);
  const actualPath = String(url?.pathname || "").slice(0, 256);
  const requestId = String(req?.cfsRequestId || "");
  const forwardedProto = String(req?.headers?.["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return {
    request_id: /^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(requestId) ? requestId : null,
    event,
    state_present: Boolean(result?.statePresent),
    state_cookie_present: Boolean(result?.flowCookiePresent ?? result?.cookiePresent),
    state_cookie_candidate_present: Boolean(result?.cookiePresent),
    state_match: Boolean(result?.stateMatches),
    pkce_verifier_present: Boolean(result?.flowVerifierPresent ?? result?.verifierPresent),
    pkce_verifier_candidate_present: Boolean(result?.verifierPresent),
    pkce_verifier_valid: Boolean(result?.verifierValid),
    expected_callback_path: expected.pathname,
    actual_path: actualPath,
    callback_path_match: expected.pathname === actualPath,
    callback_origin_match: youtubeOAuthOriginMatches(req, expectedRedirect),
    forwarded_https: forwardedProto === "https"
  };
}

function logYouTubeOAuthDiagnostic(req, url, expectedRedirect, result, event = "callback") {
  console.warn("youtube_oauth_diagnostic", JSON.stringify(youtubeOAuthDiagnostic(req, url, expectedRedirect, result, event)));
}

export function youtubeConfigured() {
  try { youtubeRedirectUri(); } catch { return false; }
  return Boolean(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET && providerTokenEncryptionStatus().configured);
}

function normalizeToken(data) {
  if (!data || typeof data !== "object" || typeof data.access_token !== "string" || !data.access_token.trim()) return null;
  const expires = Number(data.expires_in);
  if (!Number.isSafeInteger(expires) || expires <= 0) return null;
  const refresh = typeof data.refresh_token === "string" ? data.refresh_token.trim() : "";
  return { access_token: data.access_token.trim(), refresh_token: refresh, expires_in: expires, scope: scopeList(data.scope || YOUTUBE_SCOPE), token_type: text(data.token_type, 32) || "Bearer" };
}

function providerError(error, fallback, { unauthorized = 409 } = {}) {
  if (error instanceof ProviderHttpError) {
    if (error.code === "PROVIDER_RATE_LIMITED") return { error: `${fallback}_RATE_LIMITED`, status: 429 };
    if (error.code === "PROVIDER_UNAUTHORIZED" || ["invalid_grant", "invalid_token", "invalid_request", "unauthorized"].includes(error.providerReason)) return { error: `${fallback}_REAUTH_REQUIRED`, status: unauthorized };
    if (["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE"].includes(error.code)) return { error: `${fallback}_UNAVAILABLE`, status: 503 };
  }
  return { error: fallback, status: 502 };
}

function accessFailure(access, fallback = "YOUTUBE_SYNC_FAILED") {
  const statuses = {
    not_connected: { error: "YOUTUBE_NOT_CONNECTED", status: 404 },
    not_configured: { error: "YOUTUBE_NOT_CONFIGURED", status: 503 },
    authorization_required: { error: "YOUTUBE_REAUTH_REQUIRED", status: 409 },
    temporarily_unavailable: { error: `${fallback}_UNAVAILABLE`, status: 503 },
    rate_limited: { error: `${fallback}_RATE_LIMITED`, status: 429 }
  };
  return statuses[access?.state] || { error: fallback, status: 502 };
}

function publicChannel(channel) {
  if (!channel) return null;
  return {
    id: channel.id,
    title: channel.title,
    description: channel.description,
    custom_url: channel.custom_url,
    profile_image_url: channel.profile_image_url,
    subscriber_count: channel.subscriber_count,
    hidden_subscriber_count: channel.hidden_subscriber_count,
    view_count: channel.view_count,
    video_count: channel.video_count,
    uploads_playlist_id: channel.uploads_playlist_id,
    url: channel.url
  };
}

function normalizePlaylist(item) {
  const id = validId(item?.id);
  if (!id) return null;
  const snippet = item.snippet || {};
  const content = item.contentDetails || {};
  return {
    id,
    title: text(snippet.title, 300),
    description: text(snippet.description, 2000),
    published_at: typeof snippet.publishedAt === "string" ? snippet.publishedAt : null,
    item_count: safeCount(content.itemCount),
    url: `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`
  };
}

function normalizePrivateVideo(item) {
  const video = normalizeYoutubeVideo(item);
  if (!video) return null;
  const details = item?.liveStreamingDetails || {};
  return {
    ...video,
    live_started_at: typeof details.actualStartTime === "string" ? details.actualStartTime : null,
    live_scheduled_at: typeof details.scheduledStartTime === "string" ? details.scheduledStartTime : null,
    // The Data API has no authoritative Shorts flag. Do not infer one from
    // duration alone because ordinary short videos can have the same length.
    is_short: null
  };
}

async function youtubeQuery(endpoint, accessToken, search) {
  return (await providerRequest({ provider: "youtube", endpoint, search, headers: youtubeHeaders(accessToken), maxBytes: MAX_BYTES })).data;
}

async function fetchOwnedChannel(accessToken) {
  const payload = await youtubeQuery("channels", accessToken, { part: "snippet,contentDetails,statistics", mine: "true" });
  const channel = normalizeYoutubeChannel(payload);
  if (!channel) return null;
  return channel;
}

async function fetchYoutubeContent(accessToken, { channel = null, pageToken = null, maxResults = MAX_RESULTS } = {}) {
  const owned = channel || await fetchOwnedChannel(accessToken);
  if (!owned?.uploads_playlist_id) return { channel: owned, videos: [], playlists: [], pagination: { next_page_token: null, prev_page_token: null, total_results: null }, live: { status: "unknown", video: null } };
  const bounded = Math.max(1, Math.min(MAX_RESULTS, Number(maxResults) || MAX_RESULTS));
  const pagePayload = await youtubeQuery("playlistItems", accessToken, { part: "snippet,contentDetails", playlistId: owned.uploads_playlist_id, maxResults: bounded, ...(pageToken ? { pageToken: text(pageToken, 200) } : {}) });
  const ids = [...new Set((Array.isArray(pagePayload?.items) ? pagePayload.items : []).map(item => item?.contentDetails?.videoId).filter(validId))].slice(0, bounded);
  const videosPayload = ids.length ? await youtubeQuery("videos", accessToken, { part: "snippet,contentDetails,statistics,liveStreamingDetails", id: ids.join(",") }) : { items: [] };
  const videos = (Array.isArray(videosPayload?.items) ? videosPayload.items : []).map(normalizePrivateVideo).filter(Boolean).sort((a, b) => (Date.parse(b.published_at || "") || 0) - (Date.parse(a.published_at || "") || 0) || a.id.localeCompare(b.id));
  const playlistsPayload = await youtubeQuery("playlists", accessToken, { part: "snippet,contentDetails,status", mine: "true", maxResults: bounded });
  const playlists = (Array.isArray(playlistsPayload?.items) ? playlistsPayload.items : []).map(normalizePlaylist).filter(Boolean);
  const live = videos.find(video => video.live_status === "live") || null;
  return {
    channel: publicChannel(owned),
    videos: dedupeYoutubeVideos(videos, bounded).map(video => videos.find(item => item.id === video.id) || video),
    playlists,
    pagination: normalizeYoutubePage(pagePayload),
    live: { status: live ? "live" : "unknown", video: live },
    fetched_at: new Date().toISOString()
  };
}

async function refreshYoutube(refreshToken) {
  const result = await providerRequest({
    provider: "youtube",
    endpoint: "token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
    body: new URLSearchParams({ client_id: process.env.YOUTUBE_CLIENT_ID, client_secret: process.env.YOUTUBE_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: refreshToken })
  });
  return normalizeToken(result.data);
}

async function providerAccess(accountId, pool) {
  if (!youtubeConfigured()) return { state: "not_configured", error_code: "YOUTUBE_NOT_CONFIGURED" };
  return withProviderAccess({
    pool,
    accountId,
    provider: "youtube",
    selectSql: "select channel_id,channel_title,access_token_ciphertext as access_token,refresh_token_ciphertext as refresh_token,expires_at,scope,verified,authorization_required from youtube_connections where account_id=$1 for update",
    decrypt: value => openProviderToken(value),
    encrypt: value => sealProviderToken(value),
    refresh: refreshYoutube,
    persist: async (client, { accountId: id, row, token, encryptedAccess, encryptedRefresh }) => {
      const result = await client.query(
        "update youtube_connections set access_token_ciphertext=$2,refresh_token_ciphertext=$3,expires_at=now()+($4||' seconds')::interval,scope=$5,authorization_required=false,updated_at=now() where account_id=$1 and access_token_ciphertext=$6",
        [id, encryptedAccess, encryptedRefresh, String(token.expires_in), scopeText(token.scope), row.access_token]
      );
      if (result.rowCount !== 1) throw new Error("PROVIDER_CONNECTION_CHANGED");
    }
  });
}

async function persistYoutubeProjection(client, accountId, channel, scope, state = "sync_success", errorCode = null) {
  const now = new Date().toISOString();
  await client.query(
    `insert into youtube_channel_profiles
      (account_id,channel_id,channel_title,channel_description,custom_url,profile_image_url,
       subscriber_count,hidden_subscriber_count,view_count,video_count,uploads_playlist_id,
       scope,source,last_success_at,last_attempt_at,last_error_code,updated_at)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'youtube_data_api',$13,$13,$14,now())
     on conflict(account_id) do update set channel_id=excluded.channel_id,
       channel_title=excluded.channel_title,channel_description=excluded.channel_description,
       custom_url=excluded.custom_url,profile_image_url=excluded.profile_image_url,
       subscriber_count=excluded.subscriber_count,hidden_subscriber_count=excluded.hidden_subscriber_count,
       view_count=excluded.view_count,video_count=excluded.video_count,
       uploads_playlist_id=excluded.uploads_playlist_id,scope=excluded.scope,
       last_success_at=excluded.last_success_at,last_attempt_at=excluded.last_attempt_at,
       last_error_code=excluded.last_error_code,updated_at=now()`,
    [accountId, channel.id, channel.title || null, channel.description || null, channel.custom_url || null, channel.profile_image_url || null, channel.subscriber_count, channel.hidden_subscriber_count === true, channel.view_count, channel.video_count, channel.uploads_playlist_id || null, scopeText(scope), now, errorCode]
  );
  await client.query(
    `insert into provider_sync_states(account_id,provider,state,source,last_success_at,last_attempt_at,freshness_at,last_error_code,updated_at)
     values($1,'youtube',$2,'youtube_data_api',$3,$3,$3,$4,now())
     on conflict(account_id,provider) do update set state=excluded.state,source=excluded.source,
       last_success_at=excluded.last_success_at,last_attempt_at=excluded.last_attempt_at,
       freshness_at=excluded.freshness_at,last_error_code=excluded.last_error_code,updated_at=now()`,
    [accountId, state, now, errorCode]
  );
}

async function syncProjection(accountId, access, content) {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const saved = await client.query("update youtube_connections set channel_id=$2,channel_title=$3,scope=$4,verified=true,authorization_required=false,updated_at=now() where account_id=$1", [accountId, content.channel.id, content.channel.title || null, scopeText(access.row.scope)]);
    if (saved.rowCount !== 1) { await client.query("rollback"); return { error: "YOUTUBE_NOT_CONNECTED", status: 404 }; }
    await persistYoutubeProjection(client, accountId, content.channel, access.row.scope);
    await client.query("commit");
    return null;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    if (error?.code === "42P01") return { error: "YOUTUBE_SCHEMA_REQUIRED", status: 503 };
    throw error;
  } finally { client.release(); }
}

export async function startYouTube(req, res) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!youtubeConfigured()) return { error: "YOUTUBE_NOT_CONFIGURED", status: 503 };
  const redirect = youtubeRedirectUri();
  if (!youtubeOAuthOriginMatches(req, redirect)) {
    logYouTubeOAuthDiagnostic(req, { pathname: String(req?.url || "").split("?")[0] }, redirect,
      inspectYouTubeOAuthCallback(), "start_origin_mismatch");
    return { error: "YOUTUBE_OAUTH_ORIGIN_MISMATCH", status: 409 };
  }
  const state = createOAuthState({ pkce: true });
  await getPool().query("insert into oauth_states (account_id,provider,state,expires_at) values ($1,'youtube',$2,now()+($3 || ' seconds')::interval)", [account.id, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const cookieNames = youtubeOAuthCookieNames(state.raw);
  const params = new URLSearchParams({ client_id: process.env.YOUTUBE_CLIENT_ID, redirect_uri: redirect, response_type: "code", scope: YOUTUBE_SCOPE, access_type: "offline", include_granted_scopes: "true", prompt: "consent", state: state.raw, code_challenge: state.challenge, code_challenge_method: "S256" });
  res.setHeader("set-cookie", youtubeOAuthSetCookies(state.raw, state.verifier));
  res.writeHead(302, { location: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
  res.end();
}

export async function finishYouTube(req, res, url) {
  if (!youtubeConfigured()) return { error: "YOUTUBE_NOT_CONFIGURED", status: 503 };
  const state = String(url.searchParams.get("state") || "");
  const cookieNames = youtubeOAuthCookieNames(state);
  const flowCookieState = cookieNames ? readCookie(req, cookieNames.state) : "";
  const flowVerifier = cookieNames ? readCookie(req, cookieNames.pkce) : "";
  // Keep callbacks already in flight during a rolling deploy compatible with
  // the former single-cookie names. New starts always use per-flow names.
  const legacyCookieState = readCookie(req, oauthCookieName("youtube"));
  const legacyVerifier = readCookie(req, "cfs_youtube_pkce");
  const cookieState = flowCookieState || legacyCookieState;
  const verifier = flowVerifier || legacyVerifier;
  const legacyUsed = !flowCookieState && Boolean(legacyCookieState);
  const callbackCheck = {
    ...inspectYouTubeOAuthCallback({ state, cookieState, verifier }),
    flowCookiePresent: Boolean(flowCookieState),
    flowVerifierPresent: Boolean(flowVerifier)
  };
  logYouTubeOAuthDiagnostic(req, url, youtubeRedirectUri(), callbackCheck);
  if (callbackCheck.error === "YOUTUBE_OAUTH_STATE_INVALID") { clearOAuthCookies(res, cookieNames, legacyUsed); return { error: callbackCheck.error, status: 400 }; }
  if (callbackCheck.error === "YOUTUBE_OAUTH_PKCE_INVALID") { clearOAuthCookies(res, cookieNames, legacyUsed); return { error: callbackCheck.error, status: 400 }; }
  const account = await currentAccount(req);
  if (!account) { clearOAuthCookies(res, cookieNames, legacyUsed); return { error: "AUTHENTICATION_REQUIRED", status: 401 }; }
  const row = await consumeOAuthState(getPool(), { provider: "youtube", accountId: account.id, rawState: state });
  clearOAuthCookies(res, cookieNames, legacyUsed);
  if (!row) return { error: "YOUTUBE_OAUTH_STATE_EXPIRED", status: 400 };
  if (url.searchParams.has("error") || !url.searchParams.get("code")) return { error: "YOUTUBE_OAUTH_DENIED", status: 400 };
  try {
    const tokenResult = await providerRequest({
      provider: "youtube",
      endpoint: "token",
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
      body: new URLSearchParams({ client_id: process.env.YOUTUBE_CLIENT_ID, client_secret: process.env.YOUTUBE_CLIENT_SECRET, code: String(url.searchParams.get("code")), grant_type: "authorization_code", redirect_uri: youtubeRedirectUri(), code_verifier: verifier })
    });
    const token = normalizeToken(tokenResult.data);
    if (!token || !token.refresh_token) return { error: "YOUTUBE_TOKEN_EXCHANGE_FAILED", status: 502 };
    const channel = await fetchOwnedChannel(token.access_token);
    if (!channel) return { error: "YOUTUBE_CHANNEL_NOT_FOUND", status: 409 };
    const content = await fetchYoutubeContent(token.access_token, { channel, maxResults: 6 });
    const client = await getPool().connect();
    try {
      await client.query("begin");
      await client.query(
        `insert into youtube_connections(account_id,channel_id,channel_title,access_token_ciphertext,refresh_token_ciphertext,expires_at,scope,verified,authorization_required,updated_at)
         values($1,$2,$3,$4,$5,now()+($6||' seconds')::interval,$7,true,false,now())
         on conflict(account_id) do update set channel_id=excluded.channel_id,channel_title=excluded.channel_title,
           access_token_ciphertext=excluded.access_token_ciphertext,refresh_token_ciphertext=excluded.refresh_token_ciphertext,
           expires_at=excluded.expires_at,scope=excluded.scope,verified=true,authorization_required=false,updated_at=now()`,
        [row.account_id, channel.id, channel.title || null, sealProviderToken(token.access_token), sealProviderToken(token.refresh_token), String(token.expires_in), scopeText(token.scope)]
      );
      await persistYoutubeProjection(client, row.account_id, channel, token.scope);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => {});
      if (error?.code === "42P01") return { error: "YOUTUBE_SCHEMA_REQUIRED", status: 503 };
      throw error;
    } finally { client.release(); }
    contentCache.delete(`${row.account_id}:6:first`);
    res.writeHead(302, { location: "/pages/integrations.html?youtube=connected" });
    res.end();
  } catch (error) { return providerError(error, "YOUTUBE_TOKEN_EXCHANGE_FAILED"); }
}

export async function getYouTubeStatus(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!youtubeConfigured()) return { ok: true, configured: false, connected: false, provider: "youtube", sync_state: "not_configured" };
  try {
    const result = await getPool().query(
      "select c.channel_id,c.channel_title,c.scope,c.expires_at,c.verified,c.authorization_required,p.channel_description,p.custom_url,p.profile_image_url,p.subscriber_count,p.hidden_subscriber_count,p.view_count,p.video_count,p.last_success_at,s.state as sync_state,s.last_error_code from youtube_connections c left join youtube_channel_profiles p on p.account_id=c.account_id left join provider_sync_states s on s.account_id=c.account_id and s.provider='youtube' where c.account_id=$1",
      [account.id]
    );
    const row = result.rows?.[0] || null;
    return { ok: true, configured: true, connected: Boolean(row), provider: "youtube", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, verified: row?.verified === true, authorization_required: row?.authorization_required === true, channel: row ? { id: row.channel_id, title: row.channel_title, description: row.channel_description, custom_url: row.custom_url, profile_image_url: row.profile_image_url, subscriber_count: row.subscriber_count, hidden_subscriber_count: row.hidden_subscriber_count, view_count: row.view_count, video_count: row.video_count } : null, scopes: scopeList(row?.scope), token_status: tokenStatusFor(row), sync_state: row?.sync_state || (row ? "not_synced" : "not_connected"), last_success_at: row?.last_success_at || null, error: row?.last_error_code || null };
  } catch (error) {
    if (error?.code === "42P01") return { error: "YOUTUBE_SCHEMA_REQUIRED", status: 503 };
    throw error;
  }
}

export async function getYouTubeContent(req, { pageToken = null, maxResults = 6 } = {}) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return accessFailure(access, "YOUTUBE_CONTENT_FAILED");
  const bounded = Math.max(1, Math.min(6, Number(maxResults) || 6));
  const key = `${account.id}:${bounded}:${text(pageToken, 200) || "first"}`;
  const cached = contentCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (contentInFlight.has(key)) return contentInFlight.get(key);
  const promise = (async () => {
    const content = await fetchYoutubeContent(access.accessToken, { pageToken, maxResults: bounded });
    const value = { ok: true, connected: true, verified: true, ...content, sync_state: "sync_success" };
    contentCache.set(key, { value, expiresAt: Date.now() + CONTENT_TTL_MS });
    return value;
  })().finally(() => contentInFlight.delete(key));
  contentInFlight.set(key, promise);
  return promise;
}

export async function publicYouTubeForAccount(accountId) {
  if (typeof accountId !== "string" || !accountId) return { ok: true, available: false, provider_status: "NOT_CONFIGURED", videos: [], playlists: [], live: { status: "unknown", video: null } };
  try {
    const visibility = await getPool().query("select youtube_enabled from creator_public_visibility where account_id=$1", [accountId]);
    if (visibility.rows?.[0]?.youtube_enabled !== true) return { ok: true, available: false, provider_status: "PRIVATE", videos: [], playlists: [], live: { status: "unknown", video: null }, message: "YouTube-Daten sind nicht öffentlich freigegeben." };
    const access = await providerAccess(accountId, getPool());
    if (access.state !== "ready") return { ok: true, available: false, provider_status: access.state === "authorization_required" ? "AUTHORIZATION REQUIRED" : "UNAVAILABLE", videos: [], playlists: [], live: { status: "unknown", video: null } };
    const content = await fetchYoutubeContent(access.accessToken, { maxResults: 6 });
    return { ok: true, available: true, public: true, provider_status: "VERIFIED", stale: false, ...content, message: "Nur ausdrücklich freigegebene YouTube-Lesedaten werden angezeigt." };
  } catch (error) {
    if (error?.code === "42P01") return { ok: true, available: false, provider_status: "PUBLIC VISIBILITY UNAVAILABLE", videos: [], playlists: [], live: { status: "unknown", video: null } };
    return { ok: true, available: false, provider_status: "UNAVAILABLE", videos: [], playlists: [], live: { status: "unknown", video: null } };
  }
}

export async function syncYouTube(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const access = await providerAccess(account.id, getPool());
  if (access.state !== "ready") return accessFailure(access);
  try {
    const content = await fetchYoutubeContent(access.accessToken, { maxResults: 6 });
    if (!content.channel) return { error: "YOUTUBE_CHANNEL_NOT_FOUND", status: 409 };
    const failure = await syncProjection(account.id, access, content);
    if (failure) return failure;
    contentCache.clear();
    return { ok: true, connected: true, verified: true, channel: content.channel, sync_state: "sync_success", synced_at: new Date().toISOString(), live: content.live };
  } catch (error) { return providerError(error, "YOUTUBE_SYNC_FAILED"); }
}

export async function disconnectYouTube(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  let refreshToken = null;
  try {
    const result = await pool.query("select refresh_token_ciphertext from youtube_connections where account_id=$1", [account.id]);
    refreshToken = openProviderToken(result.rows?.[0]?.refresh_token_ciphertext);
  } catch (error) {
    if (error?.code === "42P01") return { error: "YOUTUBE_NOT_CONNECTED", status: 404 };
    throw error;
  }
  let revocation = "not_available";
  if (refreshToken) {
    try { await providerRequest({ provider: "youtube", endpoint: "revoke", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refreshToken }) }); revocation = "confirmed"; }
    catch { revocation = "not_confirmed"; }
  }
  const client = await pool.connect();
  try {
    await client.query("begin");
    try { await client.query("delete from youtube_channel_profiles where account_id=$1", [account.id]); }
    catch (error) { if (error?.code !== "42P01") throw error; }
    try { await client.query("delete from provider_sync_states where account_id=$1 and provider='youtube'", [account.id]); }
    catch (error) { if (error?.code !== "42P01") throw error; }
    // The connection row is the required 028 boundary; optional projections
    // may be absent on an older additive schema and must not block disconnect.
    await client.query("delete from youtube_connections where account_id=$1", [account.id]);
    try { await client.query("update creator_public_visibility set youtube_enabled=false,updated_at=now() where account_id=$1", [account.id]); }
    catch (error) { if (error?.code !== "42P01") throw error; }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    if (error?.code === "42P01") return { error: "YOUTUBE_SCHEMA_REQUIRED", status: 503 };
    throw error;
  } finally { client.release(); }
  contentCache.clear();
  return { ok: true, connected: false, revocation };
}

export async function getYouTubeVisibility(req) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    const result = await getPool().query("select youtube_enabled,updated_at from creator_public_visibility where account_id=$1", [account.id]);
    return { ok: true, youtube_enabled: result.rows?.[0]?.youtube_enabled === true, updated_at: result.rows?.[0]?.updated_at || null };
  } catch (error) { if (error?.code === "42P01") return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 }; throw error; }
}

export async function setYouTubeVisibility(req, body) {
  const account = await currentAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const enabled = body?.youtube_enabled === true;
  try {
    const result = await getPool().query("insert into creator_public_visibility(account_id,youtube_enabled,updated_at) values($1,$2,now()) on conflict(account_id) do update set youtube_enabled=excluded.youtube_enabled,updated_at=now() returning youtube_enabled,updated_at", [account.id, enabled]);
    return { ok: true, youtube_enabled: result.rows?.[0]?.youtube_enabled === true, updated_at: result.rows?.[0]?.updated_at || null };
  } catch (error) { if (error?.code === "42P01") return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 }; throw error; }
}

export function clearYouTubeCache() { contentCache.clear(); contentInFlight.clear(); }

export { YOUTUBE_SCOPE, parseYoutubeDuration, youtubeVideoUrl };

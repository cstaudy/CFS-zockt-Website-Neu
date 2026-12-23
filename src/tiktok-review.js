import { currentAccount, sessionFromRequest } from "./auth.js";
import { activeTikTokReviewer } from "./tiktok-reviewer-access.js";
import { getPool } from "./db.js";
import { requestOriginFor } from "./request-origin.js";
import { createOAuthState, hashOAuthState, consumeOAuthState, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { providerRequest } from "./provider-http.js";
import { openProviderToken, sealProviderToken } from "./provider-token-crypto.js";
import { withProviderAccess } from "./provider-refresh.js";
import { buildTikTokAuthorizationUrl } from "./tiktok.js";
import { TIKTOK_REQUIRED_OAUTH_SCOPES, missingTikTokScopes, fieldsForTikTokScopes, normalizeTikTokTokenResponse, normalizeTikTokUserInfo, normalizeTikTokVideo, normalizeTikTokCursor, normalizeTikTokPagination } from "./tiktok-contracts.js";

const origin = "https://cfs-zockt.de";
const callback = origin + "/api/auth/tiktok/callback";
export function reviewConfig(env = process.env) {
  if (env.TIKTOK_REVIEW_ENABLED !== "yes" || !env.TIKTOK_REVIEW_CLIENT_KEY ||
      !env.TIKTOK_REVIEW_CLIENT_SECRET || !env.TIKTOK_REVIEW_OWNER_ACCOUNT_ID ||
      !env.PROVIDER_TOKEN_KEY || env.TIKTOK_REVIEW_CLIENT_KEY === env.TIKTOK_CLIENT_KEY) return null;
  if (env.TIKTOK_REVIEW_REDIRECT_URI !== callback) return null;
  return { key: env.TIKTOK_REVIEW_CLIENT_KEY, secret: env.TIKTOK_REVIEW_CLIENT_SECRET,
    owner: env.TIKTOK_REVIEW_OWNER_ACCOUNT_ID, callback };
}
export async function reviewCallbackSelected(req, url) {
  const state = url.searchParams.get("state");
  if (!state || !/^[A-Za-z0-9_-]{43}$/.test(state)) return false;
  const context = await owner(req);
  if (!context) return false;
  const result = await getPool().query(
    "select 1 from oauth_states where provider=$1 and account_id=$2 and state=$3 and expires_at>now() limit 1",
    [context.provider, context.account.id, hashOAuthState(state)]);
  return Boolean(result.rows.length);
}
async function owner(req) {
  const config = reviewConfig();
  if (!config || requestOriginFor(req) !== origin) return null;
  const account = await currentAccount(req);
  const session = sessionFromRequest(req);
  if (!account || !account.email_verified_at || !session ||
      (account.id !== config.owner && !activeTikTokReviewer(account))) return null;
  return { account, config, provider: "tiktok_review:" + hashOAuthState(session) };
}
export async function tiktokReviewAvailable(req) {
  return Boolean(await owner(req));
}
function fail(error = "TIKTOK_REVIEW_UNAVAILABLE", status = 503) { return { error, status }; }
async function profile(access, scopes, openId) {
  const result = await providerRequest({ provider: "tiktok", endpoint: "userInfo",
    search: { fields: fieldsForTikTokScopes(scopes).join(",") }, headers: { Authorization: "Bearer " + access } });
  return normalizeTikTokUserInfo(result.data, { expectedOpenId: openId });
}
async function exchange(config, params) {
  const result = await providerRequest({ provider: "tiktok", endpoint: "token", method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" },
    body: new URLSearchParams({ client_key: config.key, client_secret: config.secret, ...params }) });
  return normalizeTikTokTokenResponse(result.data);
}
export async function startTikTokReview(req, res) {
  const context = await owner(req);
  if (!context) return fail("TIKTOK_REVIEW_NOT_AVAILABLE", 403);
  const state = createOAuthState();
  await getPool().query("insert into oauth_states(account_id,provider,state,expires_at) values($1,$2,$3,now()+($4 || ' seconds')::interval)",
    [context.account.id, context.provider, state.hash, String(OAUTH_STATE_TTL_SECONDS)]);
  const url = buildTikTokAuthorizationUrl({ clientKey: context.config.key, scopes: TIKTOK_REQUIRED_OAUTH_SCOPES,
    redirectUri: context.config.callback, state: state.raw, showConsent: true });
  res.writeHead(302, { location: url, "cache-control": "no-store" }); res.end();
}
export async function finishTikTokReview(req, res, url) {
  const context = await owner(req);
  const state = url.searchParams.get("state");
  if (!context || !state || !/^[A-Za-z0-9_-]{43}$/.test(state)) return fail("TIKTOK_REVIEW_STATE_INVALID", 400);
  const consumed = await consumeOAuthState(getPool(), { provider: context.provider, accountId: context.account.id, rawState: state });
  if (!consumed || url.searchParams.has("error") || !url.searchParams.get("code")) return fail("TIKTOK_REVIEW_STATE_INVALID", 400);
  try {
    const token = await exchange(context.config, { grant_type: "authorization_code", code: url.searchParams.get("code"), redirect_uri: context.config.callback });
    if (missingTikTokScopes(token.scope).length) return fail("TIKTOK_REVIEW_SCOPE_REQUIRED", 409);
    await profile(token.access_token, token.scope, token.open_id);
    await getPool().query(`insert into tiktok_review_connections(account_id,open_id,encrypted_access,encrypted_refresh,expires_at,refresh_expires_at,scope)
      values($1,$2,$3,$4,now()+($5 || ' seconds')::interval,now()+($6 || ' seconds')::interval,$7)
      on conflict(account_id) do update set open_id=excluded.open_id,encrypted_access=excluded.encrypted_access,
      encrypted_refresh=excluded.encrypted_refresh,expires_at=excluded.expires_at,refresh_expires_at=excluded.refresh_expires_at,
      scope=excluded.scope,updated_at=now()`,
      [context.account.id,token.open_id,sealProviderToken(token.access_token),sealProviderToken(token.refresh_token),
        String(token.expires_in),String(token.refresh_expires_in),token.scope.join(" ")]);
    res.writeHead(302, { location: "/pages/tiktok.html?review=connected", "cache-control": "no-store" }); res.end();
  } catch { return fail("TIKTOK_REVIEW_EXCHANGE_FAILED", 502); }
}
async function access(context) {
  const id = context.account.id;
  return withProviderAccess({ pool: getPool(), accountId: id, provider: "tiktok_review",
    selectSql: "select open_id,encrypted_access as access_token,encrypted_refresh as refresh_token,expires_at,refresh_expires_at,scope from tiktok_review_connections where account_id=$1 for update",
    decrypt: openProviderToken, encrypt: sealProviderToken,
    refresh: async (refreshToken, row) => {
      const token = await exchange(context.config, { grant_type: "refresh_token", refresh_token: refreshToken });
      if (token.open_id !== row.open_id) throw new Error("TIKTOK_REVIEW_IDENTITY_MISMATCH");
      return token;
    },
    persist: async (client, { row, token, encryptedAccess, encryptedRefresh }) => {
      const result = await client.query(`update tiktok_review_connections set encrypted_access=$1,encrypted_refresh=$2,
        expires_at=now()+($3 || ' seconds')::interval,refresh_expires_at=now()+($4 || ' seconds')::interval,
        scope=$5,updated_at=now() where account_id=$6 and encrypted_access=$7 and open_id=$8`,
        [encryptedAccess,encryptedRefresh,String(token.expires_in),String(token.refresh_expires_in),token.scope.join(" ") || row.scope,id,row.access_token,row.open_id]);
      if (result.rowCount !== 1) throw new Error("TIKTOK_REVIEW_CONNECTION_CHANGED");
    }
  });
}
export async function readTikTokReview(req, cursorValue) {
  const context = await owner(req);
  if (!context) return fail("TIKTOK_REVIEW_NOT_AVAILABLE", 403);
  try {
    const connection = await access(context);
    if (connection.state !== "ready") return fail("TIKTOK_REVIEW_" + connection.state.toUpperCase(), 409);
    if (missingTikTokScopes(connection.row.scope).length) return fail("TIKTOK_REVIEW_SCOPE_REQUIRED", 409);
    const info = await profile(connection.accessToken, connection.row.scope, connection.row.open_id);
    const cursor = normalizeTikTokCursor(cursorValue);
    if (cursorValue && !cursor) return fail("TIKTOK_REVIEW_CURSOR_INVALID", 400);
    const result = await providerRequest({ provider: "tiktok", endpoint: "videos", method: "POST",
      search: { fields: "id,create_time,cover_image_url,share_url,video_description,duration,height,width,title,like_count,comment_count,share_count,view_count" },
      headers: { Authorization: "Bearer " + connection.accessToken, "content-type": "application/json" },
      body: JSON.stringify({ max_count: 20, ...(cursor ? { cursor: Number(cursor) } : {}) }) });
    if (!Array.isArray(result.data?.data?.videos)) return fail("TIKTOK_REVIEW_VIDEOS_INVALID", 502);
    return { connected: true, profile: info.profile, stats: info.stats, scopes: connection.row.scope,
      videos: result.data.data.videos.map(normalizeTikTokVideo).filter(Boolean), pagination: normalizeTikTokPagination(result.data) };
  } catch { return fail(); }
}
export async function disconnectTikTokReview(req) {
  const context = await owner(req);
  if (!context) return fail("TIKTOK_REVIEW_NOT_AVAILABLE", 403);
  // Remove only the local review connection. Do not revoke a provider grant that may be shared.
  await getPool().query("delete from tiktok_review_connections where account_id=$1", [context.account.id]);
  return { disconnected: true };
}

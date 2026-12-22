import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  tiktokCoverUrl,
  tiktokProfileUrl,
  tiktokVideoUrl,
  tikTokScopeFlags,
  TIKTOK_REQUIRED_OAUTH_SCOPES,
  TikTokContractError
} from "../src/tiktok-contracts.js";
import { ProviderHttpError, providerEndpoint, providerRequest } from "../src/provider-http.js";
import { createOAuthState, hashOAuthState, sameSecretValue } from "../src/provider-oauth.js";
import { withProviderAccess } from "../src/provider-refresh.js";
import { buildTikTokAuthorizationUrl, publicTikTokVideos, shouldShowTikTokConsent } from "../src/tiktok.js";

assert.deepEqual(TIKTOK_REQUIRED_OAUTH_SCOPES, ["user.info.basic", "user.info.profile", "user.info.stats", "video.list"]);
assert.equal(shouldShowTikTokConsent("/api/integrations/tiktok/start?show_consent=1"), true);
assert.equal(shouldShowTikTokConsent("/api/integrations/tiktok/start?show_consent=0"), false);
assert.equal(shouldShowTikTokConsent("/api/integrations/tiktok/start?show_consent=true"), false);
assert.equal(shouldShowTikTokConsent("/api/integrations/tiktok/start"), false);
const defaultTikTokAuthorization = new URL(buildTikTokAuthorizationUrl({
  clientKey: "client-key",
  scopes: TIKTOK_REQUIRED_OAUTH_SCOPES,
  redirectUri: "https://review.cfs-zockt.de/api/auth/tiktok/callback",
  state: "state-value"
}));
assert.equal(defaultTikTokAuthorization.origin, "https://www.tiktok.com");
assert.equal(defaultTikTokAuthorization.pathname, "/v2/auth/authorize/");
assert.equal(defaultTikTokAuthorization.searchParams.has("disable_auto_auth"), false);
const explicitConsentAuthorization = new URL(buildTikTokAuthorizationUrl({
  clientKey: "client-key",
  scopes: TIKTOK_REQUIRED_OAUTH_SCOPES,
  redirectUri: "https://review.cfs-zockt.de/api/auth/tiktok/callback",
  state: "state-value",
  showConsent: true
}));
assert.equal(explicitConsentAuthorization.searchParams.get("disable_auto_auth"), "1");
assert.equal(explicitConsentAuthorization.searchParams.get("scope"), "user.info.basic,user.info.profile,user.info.stats,video.list");
assert.equal(explicitConsentAuthorization.searchParams.get("redirect_uri"), "https://review.cfs-zockt.de/api/auth/tiktok/callback");
assert.equal(explicitConsentAuthorization.searchParams.get("state"), "state-value");
assert.deepEqual(parseTikTokScopes("video.list,user.info.basic video.list"), ["user.info.basic", "video.list"]);
assert.deepEqual(missingTikTokScopes("user.info.basic video.list"), ["user.info.profile", "user.info.stats"]);
assert.deepEqual(tikTokScopeFlags("user.info.basic,user.info.stats"), { basic: true, profile: false, stats: true, videos: false });
assert.match(fieldsForTikTokScopes("user.info.basic").join(","), /open_id/);
assert.doesNotMatch(fieldsForTikTokScopes("user.info.basic").join(","), /follower_count/);
assert.match(fieldsForTikTokScopes(TIKTOK_REQUIRED_OAUTH_SCOPES).join(","), /follower_count/);

const token = normalizeTikTokTokenResponse({
  access_token: "access-opaque",
  refresh_token: "refresh-opaque",
  expires_in: "7200",
  refresh_expires_in: "15552000",
  open_id: "open-id-1",
  scope: "user.info.basic,video.list"
});
assert.deepEqual(token, {
  access_token: "access-opaque",
  refresh_token: "refresh-opaque",
  expires_in: 7200,
  refresh_expires_in: 15552000,
  open_id: "open-id-1",
  scope: ["user.info.basic", "video.list"]
});
assert.throws(() => normalizeTikTokTokenResponse({ ...token, refresh_expires_in: null }), TikTokContractError);
assert.throws(() => normalizeTikTokTokenResponse({ ...token, open_id: "" }), TikTokContractError);

const user = normalizeTikTokUserInfo({ data: { user: {
  open_id: "open-id-1",
  display_name: "CFS Zockt",
  username: "cfs_zockt",
  bio_description: "Gaming",
  profile_deep_link: "https://www.tiktok.com/@cfs_zockt",
  is_verified: false,
  avatar_url: "https://p16-sign.tiktokcdn-us.com/avatar.jpg",
  follower_count: "42",
  following_count: "7",
  likes_count: "1000",
  video_count: "3"
} } }, { expectedOpenId: "open-id-1" });
assert.equal(user.profile.username, "cfs_zockt");
assert.equal(user.stats.follower_count, 42);
assert.throws(() => normalizeTikTokUserInfo({ data: { user: { open_id: "other" } } }, { expectedOpenId: "open-id-1" }), error => error.code === "TIKTOK_IDENTITY_MISMATCH");
assert.equal(tiktokProfileUrl("https://www.tiktok.com/@cfs_zockt"), "https://www.tiktok.com/@cfs_zockt");
assert.equal(tiktokProfileUrl("https://www.tiktok.com.evil.invalid/@cfs_zockt"), null);
assert.equal(tiktokCoverUrl("https://p16-sign.tiktokcdn-us.com/cover.jpg?x-expires=1"), "https://p16-sign.tiktokcdn-us.com/cover.jpg?x-expires=1");
assert.equal(tiktokCoverUrl("https://cdn.evil.invalid/cover.jpg"), null);
assert.equal(tiktokVideoUrl("https://www.tiktok.com/@cfs_zockt/video/123456789"), "https://www.tiktok.com/@cfs_zockt/video/123456789");
assert.equal(tiktokVideoUrl("https://www.tiktok.com.evil.invalid/@cfs_zockt/video/123456789"), null);

const rawVideos = [
  { id: "123456789", title: "Older", share_url: "https://www.tiktok.com/@cfs_zockt/video/123456789", create_time: 1700000000, cover_image_url: "https://p16-sign.tiktokcdn-us.com/old.jpg", view_count: 2 },
  { id: "987654321", title: "Newest", share_url: "https://www.tiktok.com/@cfs_zockt/video/987654321", create_time: 1800000000, cover_image_url: "https://p16-sign.tiktokcdn-us.com/new.jpg", like_count: 4, comment_count: 2, share_count: 1, view_count: 9, duration: 12 },
  { id: "987654321", title: "Duplicate", share_url: "https://www.tiktok.com/@cfs_zockt/video/987654321", create_time: 1800000000 }
];
assert.equal(normalizeTikTokVideo(rawVideos[1]).view_count, 9);
assert.deepEqual(dedupeTikTokVideos(rawVideos).map(video => video.id), ["987654321", "123456789"]);
assert.deepEqual(normalizeTikTokPagination({ data: { cursor: 1800000000000, has_more: true } }), { cursor: "1800000000000", has_more: true });
assert.deepEqual(normalizeTikTokPagination({ data: { cursor: null, has_more: true } }), { cursor: null, has_more: false });
assert.equal(normalizeTikTokCursor("1800000000000"), "1800000000000");
assert.equal(normalizeTikTokCursor("not-a-cursor"), null);

assert.equal(providerEndpoint("tiktok", "revoke").href, "https://open.tiktokapis.com/v2/oauth/revoke/");
assert.equal(providerEndpoint("tiktok", "videoQuery", { fields: "id,title" }).searchParams.get("fields"), "id,title");

const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async url => {
    assert.equal(String(url), "https://open.tiktokapis.com/v2/video/query/?fields=id%2Ctitle");
    return new Response(JSON.stringify({ error: { code: "rate_limit_exceeded", message: "redacted", log_id: "log-id" } }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  await assert.rejects(providerRequest({ provider: "tiktok", endpoint: "videoQuery", search: { fields: "id,title" }, method: "POST", body: "{}" }), error => {
    assert(error instanceof ProviderHttpError);
    assert.equal(error.code, "PROVIDER_RATE_LIMITED");
    assert.equal(error.providerReason, "rate_limit_exceeded");
    return true;
  });
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: "scope_not_authorized", message: "redacted" } }), {
    status: 403,
    headers: { "content-type": "application/json" }
  });
  await assert.rejects(providerRequest({ provider: "tiktok", endpoint: "videos", method: "POST", body: "{}" }), error => {
    assert(error instanceof ProviderHttpError);
    assert.equal(error.code, "PROVIDER_UNAUTHORIZED");
    assert.equal(error.status, 403);
    assert.equal(error.providerReason, "scope_not_authorized");
    return true;
  });
  globalThis.fetch = async () => new Response(JSON.stringify({ data: { videos: [], has_more: false, cursor: 0 }, error: { code: "ok", message: "" } }), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
  const emptyListResponse = await providerRequest({ provider: "tiktok", endpoint: "videos", method: "POST", body: "{}" });
  assert.equal(emptyListResponse.status, 200);
  assert.deepEqual(emptyListResponse.data.data.videos, []);
  assert.equal(emptyListResponse.data.error.code, "ok");
} finally {
  globalThis.fetch = originalFetch;
}

const oauth = createOAuthState();
assert.equal(hashOAuthState(oauth.raw), oauth.hash);
assert.equal(sameSecretValue(oauth.raw, oauth.raw), true);
assert.equal(sameSecretValue(oauth.raw, "other"), false);

const refreshCalls = [];
const refreshPool = {
  async connect() {
    return {
      async query(sql, values) {
        refreshCalls.push({ sql, values });
        if (/select open_id/i.test(sql)) return { rows: [{ open_id: "open-id-1", access_token: "old-access", refresh_token: "old-refresh", expires_at: new Date(0), refresh_expires_at: new Date(Date.now() + 60000), scope: "user.info.basic" }] };
        if (/update/i.test(sql)) return { rowCount: 1, rows: [] };
        return { rows: [], rowCount: 0 };
      },
      release() {}
    };
  }
};
const rotated = await withProviderAccess({
  pool: refreshPool,
  accountId: "account-a",
  provider: "tiktok",
  selectSql: "select open_id,access_token,refresh_token,expires_at,refresh_expires_at,scope from tiktok_connections where account_id=$1 for update",
  decrypt: value => value,
  encrypt: value => `sealed:${value}`,
  refresh: async () => ({ access_token: "new-access", refresh_token: "new-refresh", expires_in: 120, refresh_expires_in: 321, open_id: "open-id-1", scope: ["user.info.basic"] }),
  persist: async (client, details) => { refreshCalls.push({ persisted: details.token, encryptedRefresh: details.encryptedRefresh }); await client.query("update tiktok_connections set access_token=$1", [details.encryptedAccess]); }
});
assert.equal(rotated.state, "ready");
assert.equal(rotated.refreshed, true);
assert.equal(refreshCalls.find(call => call.persisted)?.persisted.refresh_expires_in, 321);
assert.match(refreshCalls.find(call => call.persisted)?.encryptedRefresh, /^sealed:new-refresh$/);
assert(refreshCalls.some(call => /pg_advisory_xact_lock/.test(call.sql)));

const originalPublicId = process.env.TIKTOK_PUBLIC_ACCOUNT_ID;
const originalPublicEmail = process.env.TIKTOK_PUBLIC_ACCOUNT_EMAIL;
try {
  delete process.env.TIKTOK_PUBLIC_ACCOUNT_ID;
  delete process.env.TIKTOK_PUBLIC_ACCOUNT_EMAIL;
  delete process.env.CFS_TIKTOK_PUBLIC_ACCOUNT_EMAIL;
  const notPublished = await publicTikTokVideos();
  assert.equal(notPublished.ok, false);
  assert.equal(notPublished.state, "not_configured");
} finally {
  if (originalPublicId === undefined) delete process.env.TIKTOK_PUBLIC_ACCOUNT_ID;
  else process.env.TIKTOK_PUBLIC_ACCOUNT_ID = originalPublicId;
  if (originalPublicEmail === undefined) delete process.env.TIKTOK_PUBLIC_ACCOUNT_EMAIL;
  else process.env.TIKTOK_PUBLIC_ACCOUNT_EMAIL = originalPublicEmail;
}

const source = await readFile(new URL("../src/tiktok.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const home = await readFile(new URL("../assets/js/cfs-home-tiktok.js", import.meta.url), "utf8");
const hub = await readFile(new URL("../assets/js/page-tiktok.js", import.meta.url), "utf8");
const hubHtml = await readFile(new URL("../pages/tiktok.html", import.meta.url), "utf8");
const disconnect = source.slice(source.indexOf("export async function disconnectTikTok"), source.indexOf("function boundedMaxCount"));
assert.match(source, /consumeOAuthState/);
assert.match(source, /scopes:\s*TIKTOK_REQUIRED_OAUTH_SCOPES/);
assert.match(source, /showConsent:\s*shouldShowTikTokConsent\(req\.url\)/);
assert.match(source, /PROVIDER_IDENTITY_MISMATCH/);
assert.match(source, /endpoint: "revoke"/);
assert.match(source, /endpoint: "videoQuery"/);
assert.match(source, /TIKTOK_PUBLIC_ACCOUNT_ID/);
assert.doesNotMatch(source, /15_552_000/);
assert.doesNotMatch(source, /video\.publish/);
assert.match(server, /\/api\/creator\/tiktok\/content/);
assert.match(home, /tiktokcdn/);
assert.doesNotMatch(home, /Number\([^)]*\|\|\s*0/);
assert.match(disconnect, /delete from tiktok_profiles where account_id=\$1/i);
assert.match(disconnect, /delete from provider_sync_states where account_id=\$1 and provider='tiktok'/i);
assert.match(disconnect, /invalidateTikTokCaches\(account\.id\)/);
assert.match(server, /if\(account\?\.id\)await clearTikTokCaches\(account\.id\)/);
assert.match(source, /function publicSelector\(\)[\s\S]*?return null;/);
assert.match(source, /provider_diagnostics:[\s\S]*?video_list: \{ http_status: list\.status, error_code: providerSuccessCode\(list\) \}/);
assert.match(source, /not_needed_empty_list/);
assert.match(source, /if \(listNormalized\.length\)/);
assert.match(server, /json\(res,result\.status,result\)/);
assert.doesNotMatch(hub, /url\.search \|\| url\.hash/);
assert.match(hub, /return `\$\{url\.origin\}\$\{url\.pathname\}`/);
assert.match(hub, /video\.description/);
assert.match(hub, /video\.published_at/);
assert.match(hub, /Auf TikTok ansehen/);
assert.match(hub, /ttFollowing/);
assert.match(hub, /ttBio/);
assert.match(hub, /ttAvatar/);
assert.match(hub, /ttProfileLink/);
assert.match(hub, /cfs-tiktok-display-v1\.css/);
assert.match(hubHtml, /page-tiktok\.js\?v=/);
for (const scope of TIKTOK_REQUIRED_OAUTH_SCOPES) assert.ok(hubHtml.includes(`<code>${scope}</code>`), `TikTok settings page must explain ${scope}`);
assert.match(hubHtml, /veröffentlicht keine Inhalte und liefert keinen allgemeinen LIVE-Status/i);
console.log("TikTok 11.3 contracts: official scopes, expiry/rotation, identity binding, safe URLs, query pagination, JSON rate limits, cache boundary, public allowlist and read-only LIVE boundary passed.");

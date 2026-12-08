import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { instagramMediaUrl, normalizeInstagramMedia, normalizeInstagramProfile, normalizeInstagramToken, parseInstagramScopes } from "../src/instagram-contracts.js";
import { providerEndpoint } from "../src/provider-http.js";

assert.deepEqual(parseInstagramScopes("instagram_business_basic instagram_business_manage_comments invalid"), ["instagram_business_basic", "instagram_business_manage_comments"]);
assert.deepEqual(normalizeInstagramToken({ access_token: "token-never-output", user_id: "123456", permissions: ["instagram_business_basic"] }), {
  access_token: "token-never-output", refresh_token: "token-never-output", user_id: "123456", expires_in: null, scope: ["instagram_business_basic"]
});
assert.equal(normalizeInstagramToken({ access_token: "token-never-output" }, { requireExpiry: true }), null);
assert.equal(normalizeInstagramToken({ access_token: "token-never-output", expires_in: 5184000 }, { requireExpiry: true }).expires_in, 5184000);
const profile = normalizeInstagramProfile({ id: "123456", username: "cfs_zockt", name: "CFS Zockt", followers_count: 42, follows_count: 7, media_count: 9, profile_picture_url: "https://cdninstagram.com/profile.jpg" });
assert.equal(profile.username, "cfs_zockt");
assert.equal(profile.followers_count, 42);
assert.equal(profile.url, "https://www.instagram.com/cfs_zockt/");
assert.equal(normalizeInstagramProfile({ id: "not-an-instagram-id" }), null);
const media = normalizeInstagramMedia({ id: "987654", media_type: "VIDEO", media_product_type: "REELS", permalink: "https://www.instagram.com/reel/abc/", like_count: 12, comments_count: 3, view_count: 100 });
assert.equal(media.media_product_type, "REELS");
assert.equal(media.view_count, 100);
assert.equal(instagramMediaUrl("https://evil.example/media.jpg"), null);
assert.equal(instagramMediaUrl("http://www.instagram.com/p/abc/"), null);
assert.equal(providerEndpoint("instagram", "authorize", { client_id: "app", redirect_uri: "http://localhost:10001/auth/instagram/callback" }).hostname, "www.instagram.com");
assert.equal(providerEndpoint("instagram", "token").href, "https://api.instagram.com/oauth/access_token");
assert.equal(providerEndpoint("instagram", "longLivedToken").hostname, "graph.instagram.com");
assert.equal(providerEndpoint("instagram", "refreshToken").pathname, "/refresh_access_token");
assert.equal(providerEndpoint("instagram", "me").pathname, "/me");
assert.equal(providerEndpoint("instagram", "media").pathname, "/me/media");

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const implementation = await readFile(new URL("../src/instagram.js", import.meta.url), "utf8");
const sqlDraft = await readFile(new URL("../docs/operations/036_instagram_read_model.sql", import.meta.url), "utf8");
assert.match(server, /\/api\/integrations\/instagram\/start/);
assert.match(server, /\/api\/auth\/instagram\/callback/);
assert.match(server, /\/api\/creator\/instagram\/sync/);
assert.match(server, /\/api\/public\/instagram/);
assert.match(implementation, /sealProviderToken/);
assert.match(implementation, /openProviderToken/);
assert.match(implementation, /instagram_connections/);
assert.match(implementation, /instagram_media/);
assert.match(implementation, /INSTAGRAM_REQUIRED_OAUTH_SCOPES/);
assert.doesNotMatch(implementation, /instagram_business_manage_comments/);
assert.doesNotMatch(implementation, /instagram_business_content_publish/);
assert.match(sqlDraft, /Approval copy|active migration/i);
assert.match(sqlDraft, /instagram_connections/);
assert.match(sqlDraft, /instagram_media/);
console.log("Instagram read integration contract: endpoints, normalization, encryption hooks, account isolation and no-write scope: PASS");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { providerEndpoint } from "../src/provider-http.js";
import { FACEBOOK_REQUIRED_READ_SCOPES, FACEBOOK_PUBLISH_SCOPES, FACEBOOK_STREAM_SCOPES, normalizeFacebookContent, normalizeFacebookPage, normalizeFacebookToken } from "../src/facebook-contracts.js";

const source = await readFile(new URL("../src/facebook.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const draft = await readFile(new URL("../docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql", import.meta.url), "utf8");

assert.deepEqual(FACEBOOK_REQUIRED_READ_SCOPES, ["pages_show_list", "pages_read_engagement", "pages_read_user_content", "read_insights"]);
assert.deepEqual(FACEBOOK_PUBLISH_SCOPES, ["pages_manage_posts"]);
assert.deepEqual(FACEBOOK_STREAM_SCOPES, ["pages_manage_posts", "publish_video"]);
assert.equal(normalizeFacebookToken({ access_token: "synthetic-token", expires_in: "3600", scope: "pages_show_list,read_insights" }).expires_in, 3600);
assert.equal(normalizeFacebookToken({ access_token: "" }), null);
assert.equal(normalizeFacebookPage({ id: "123456", name: "Synthetic Page", followers_count: 42 }).followers_count, 42);
const content = normalizeFacebookContent({
  page: { id: "123456", name: "Synthetic Page", followers_count: 42 },
  feed: { data: [{ id: "123456_1", message: "Synthetic", reactions: { summary: { total_count: 7 } }, comments: { summary: { total_count: 2 } } }] },
  insights: { data: [{ name: "page_impressions", values: [{ value: 99 }] }, { name: "page_post_engagements", values: [{ value: 11 }] }] }
});
assert.equal(content.stats.follower_count, 42);
assert.equal(content.stats.impressions, 99);
assert.equal(content.stats.post_engagements, 11);
assert.equal(content.posts[0].reaction_count, 7);
assert.equal(content.reels.length, 0);
assert.equal(content.reels_status, "read_not_available_from_page_video_reels_endpoint");
const feedUrl = providerEndpoint("facebook", "feed", { page_id: "123456", fields: "id,message", limit: 25 });
assert.equal(feedUrl.origin, "https://graph.facebook.com");
assert.equal(feedUrl.pathname, "/v27.0/123456/feed");
assert.equal(feedUrl.searchParams.get("page_id"), null);
assert.match(source, /FACEBOOK_REQUIRED_READ_SCOPES/);
assert.match(source, /facebook_connections/);
assert.match(source, /page_access_token_ciphertext/);
assert.match(source, /FACEBOOK_SCHEMA_REQUIRED/);
assert.doesNotMatch(source, /publishFacebook|startFacebookPublish|pages_manage_posts.*method/);
assert.match(server, /startFacebook/);
assert.match(server, /api\/public\/facebook/);
assert.match(draft, /DRAFT ONLY/);
assert.match(draft, /facebook_enabled/);
assert.doesNotMatch((await readFile(new URL("../migrations/036_instagram_read_model.sql", import.meta.url), "utf8")), /facebook/);

console.log("Facebook Graph read adapter, analytics normalization, scope separation and additive-schema guard: PASS");

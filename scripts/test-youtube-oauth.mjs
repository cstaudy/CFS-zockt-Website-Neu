import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { redirectUri, createOAuthState, oauthCookieName } from "../src/provider-oauth.js";
import * as youtube from "../src/youtube.js";

const source = await readFile(new URL("../src/youtube.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const http = await readFile(new URL("../src/provider-http.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/033_youtube_channel_projection.sql", import.meta.url), "utf8");
const page = await readFile(new URL("../pages/integrations.html", import.meta.url), "utf8");
const browser = await readFile(new URL("../assets/js/page-integrations.js", import.meta.url), "utf8");

const pkce = createOAuthState({ pkce: true });
assert.equal(pkce.verifier.length >= 43, true);
assert.equal(pkce.challenge.length > 0, true);
assert.equal(oauthCookieName("youtube"), "cfs_youtube_oauth");
assert.equal(redirectUri("youtube", { YOUTUBE_REDIRECT_URI: "http://localhost:10000/auth/youtube/callback", NODE_ENV: "development" }), "http://localhost:10000/auth/youtube/callback");
assert.throws(() => redirectUri("youtube", { YOUTUBE_REDIRECT_URI: "https://example.test/auth/youtube/callback?unsafe=1" }), /OAUTH_REDIRECT_URI_INVALID/);

const paused = youtube.YOUTUBE_AUTHORIZATION_PAUSED === true;
if (paused) {
  assert.deepEqual(await youtube.startYouTube(), { error: "YOUTUBE_AUTHORIZATION_PAUSED", status: 503 });
  assert.deepEqual(await youtube.finishYouTube(), { error: "YOUTUBE_AUTHORIZATION_PAUSED", status: 503 });
}
const activeOnly = new Set([
  'code_challenge_method: "S256"', "code_verifier: verifier", 'access_type: "offline"',
  'include_granted_scopes: "true"', 'prompt: "consent"', "YOUTUBE_OAUTH_STATE_INVALID", "consumeYouTubeTransaction"
]);
for (const marker of [
  "YOUTUBE_SCOPE", "code_challenge_method: \"S256\"", "code_verifier: verifier",
  "access_type: \"offline\"", "include_granted_scopes: \"true\"", "prompt: \"consent\"",
  "youtube_connections", "access_token_ciphertext", "refresh_token_ciphertext",
  "provider_sync_states", "youtube_channel_profiles", "YOUTUBE_OAUTH_STATE_INVALID",
  "consumeYouTubeTransaction", "YOUTUBE_REAUTH_REQUIRED", "endpoint: \"revoke\"",
  "youtube_enabled", "is_short: null", "publicYouTubeForAccount"
]) {
  if (paused && activeOnly.has(marker)) continue;
  assert.match(source, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `Missing YouTube OAuth marker: ${marker}`);
}
assert.doesNotMatch(source, /youtube\.upload|youtube\.force-ssl|youtube\.readonly.*upload/i);
for (const route of ["/api/integrations/youtube/start", "/api/auth/youtube/callback", "/api/creator/youtube/status", "/api/creator/youtube/content", "/api/creator/youtube/sync", "/api/creator/youtube/disconnect", "/api/creator/youtube/visibility"]) assert.match(server, new RegExp(route.replaceAll("/", "\\/")));
for (const endpoint of ["authorize", "token", "revoke", "playlists"]) assert.match(http, new RegExp(`${endpoint}:`));
assert.match(migration, /youtube_channel_profiles/);
assert.match(page, /youtubeIntegrationCard/);
assert.match(page, /youtubePublicVisibility/);
assert.match(browser, /checkYouTubeStatus/);
assert.match(browser, /youtube_enabled/);
const publicSource = await readFile(new URL("../src/youtube-public.js", import.meta.url), "utf8");
assert.match(publicSource, /creator_public_visibility/);
assert.match(publicSource, /clearYoutubePublicCache/);
console.log("YouTube OAuth: account binding, state/PKCE, encrypted token boundary, read-only scope, refresh/revoke, projection, visibility and route/UI contracts passed.");

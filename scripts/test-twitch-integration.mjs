import assert from "node:assert/strict";
import { twitchOAuthFailureDiagnostic } from "../src/twitch-oauth-diagnostics.js";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";

assert.deepEqual(twitchOAuthFailureDiagnostic("token", {
  code: "PROVIDER_UNAUTHORIZED", status: 401, providerReason: "invalid_client",
  message: "private callback and credentials must never be logged"
}), { event: "twitch_oauth_failure", stage: "token", code: "PROVIDER_UNAUTHORIZED", status: 401, reason: "invalid_client" });
assert.deepEqual(twitchOAuthFailureDiagnostic("untrusted", {
  code: "private", status: "401", providerReason: "invalid_grant"
}), { event: "twitch_oauth_failure", stage: "unknown", code: "UNCLASSIFIED", status: null, reason: "invalid_grant" });
import {
  normalizeTwitchChannel,
  normalizeTwitchClip,
  normalizeTwitchDuration,
  normalizeTwitchStream,
  normalizeTwitchTokenResponse,
  normalizeTwitchUser,
  normalizeTwitchVideo,
  TwitchContractError,
  TWITCH_REQUIRED_OAUTH_SCOPES,
  twitchChannelUrl
} from "../src/twitch-contracts.js";
import { providerEndpoint } from "../src/provider-http.js";
import { publicTwitchMedia, publicTwitchState, publicTwitchCommunity } from "../src/public-twitch.js";
import { validateTwitchAccessToken } from "../src/twitch.js";
import {
  buildTwitchEventSubPlan,
  createEventSubReplayGuard,
  verifyEventSubMessage
} from "../src/twitch-eventsub-verification.js";
import { hashEventSubBody, normalizeChatMessage } from "../src/twitch-eventsub-ingestion.js";

const clientId = "clientid1234567890";
const secret = "ci-twitch-eventsub-random-local-secret-2026-11-14";
const originalEnv = {
  clientId: process.env.TWITCH_CLIENT_ID,
  clientSecret: process.env.TWITCH_CLIENT_SECRET,
  channel: process.env.TWITCH_CHANNEL_LOGIN
};
const originalFetch = globalThis.fetch;

assert.deepEqual(TWITCH_REQUIRED_OAUTH_SCOPES, ["moderator:read:followers"]);
assert.equal(hashEventSubBody(Buffer.from("event")).length, 64);
assert.equal(normalizeChatMessage({ event: {}, subscription: { condition: {} } }), null);
assert.equal(normalizeTwitchDuration("1h2m3s"), 3723);
assert.equal(normalizeTwitchDuration("invalid"), null);
assert.equal(twitchChannelUrl("CFS_ZOCKT"), "https://www.twitch.tv/cfs_zockt");
assert.equal(twitchChannelUrl("bad login"), null);
assert.throws(() => normalizeTwitchTokenResponse({ access_token: "a", expires_in: 60 }), TwitchContractError);
assert.deepEqual(normalizeTwitchTokenResponse({ access_token: "a", refresh_token: "r", expires_in: "60", scope: ["moderator:read:followers"] }), {
  access_token: "a", refresh_token: "r", expires_in: 60, scope: ["moderator:read:followers"]
});
assert.equal(normalizeTwitchUser({ data: [{ id: "12345", login: "cfs_zockt", display_name: "cfs_zockt", description: "Gaming" }] }).id, "12345");
assert.equal(normalizeTwitchChannel({ data: [{ broadcaster_id: "12345", title: "Live", game_name: "Game" }] }).title, "Live");
const rawStream = { data: [{ id: "456", user_id: "12345", type: "live", title: "Now", game_name: "Game", started_at: "2026-11-29T20:00:00.000Z", viewer_count: 7 }] };
assert.equal(normalizeTwitchStream(rawStream, Date.parse("2026-11-29T20:01:00.000Z")).viewer_count, 7);
assert.equal(normalizeTwitchVideo({ id: "789", title: "VOD", published_at: "2026-11-29T19:00:00Z", duration: "1m2s" }).url, "https://www.twitch.tv/videos/789");
assert.equal(normalizeTwitchClip({ id: "clip_789", title: "Clip" }).url, "https://clips.twitch.tv/clip_789");

assert.equal(providerEndpoint("twitch", "channels").href, "https://api.twitch.tv/helix/channels");
assert.equal(providerEndpoint("twitch", "videos", { user_id: "12345", first: 6 }).searchParams.get("first"), "6");
assert.equal(providerEndpoint("twitch", "revoke").origin, "https://id.twitch.tv");

const now = Date.parse("2026-11-29T20:00:00.000Z");
const followSubscription = {
  id: "123e4567-e89b-42d3-a456-426614174001",
  type: "channel.follow", version: "2",
  condition: { broadcaster_user_id: "12345", moderator_user_id: "12345" },
  transport: { method: "webhook" }
};
function signed(payload, { type = "notification", subscriptionType = followSubscription.type, version = followSubscription.version, id = `msg-${Math.random()}` } = {}) {
  const bytes = Buffer.from(JSON.stringify(payload));
  const timestamp = new Date(now).toISOString();
  const signature = "sha256=" + createHmac("sha256", secret).update(id).update(timestamp).update(bytes).digest("hex");
  return {
    bytes,
    headers: {
      "twitch-eventsub-message-id": id,
      "twitch-eventsub-message-timestamp": timestamp,
      "twitch-eventsub-message-type": type,
      "twitch-eventsub-subscription-type": subscriptionType,
      "twitch-eventsub-subscription-version": version,
      "twitch-eventsub-message-signature": signature
    }
  };
}
const guard = createEventSubReplayGuard({ maxEntries: 32 });
assert.equal(guard.accept("replay-1", now), true);
assert.equal(guard.accept("replay-1", now), false);
const followMessage = signed({ subscription: followSubscription, event: {
  broadcaster_user_id: "12345", user_id: "987", user_name: "viewer", followed_at: new Date(now - 1000).toISOString()
} }, { id: "follow-1" });
assert.equal(verifyEventSubMessage(followMessage.headers, followMessage.bytes, secret, now, { replayGuard: createEventSubReplayGuard() }).type, "notification");
const updateSubscription = { id: "123e4567-e89b-42d3-a456-426614174002", type: "channel.update", version: "2", condition: { broadcaster_user_id: "12345" } };
const updateMessage = signed({ subscription: updateSubscription, event: { broadcaster_user_id: "12345", title: "New title", game_id: "" } }, { subscriptionType: "channel.update", version: "2", id: "update-1" });
assert.equal(verifyEventSubMessage(updateMessage.headers, updateMessage.bytes, secret, now).subscription_type, "channel.update");
const revokeSubscription = { id: "123e4567-e89b-42d3-a456-426614174003", type: "user.authorization.revoke", version: "1", condition: { client_id: clientId } };
const revokeMessage = signed({ subscription: revokeSubscription, subscription_status: "authorization_revoked" }, { type: "revocation", subscriptionType: "user.authorization.revoke", version: "1", id: "revoke-1" });
assert.equal(verifyEventSubMessage(revokeMessage.headers, revokeMessage.bytes, secret, now, { expectedClientId: clientId }).type, "revocation");
assert.equal(buildTwitchEventSubPlan({ broadcasterId: "12345", callbackUrl: "https://example.test/api/webhooks/twitch/eventsub", secret }).real_subscriptions_created, false);
assert.doesNotMatch(JSON.stringify(buildTwitchEventSubPlan({ broadcasterId: "12345", callbackUrl: "https://example.test/api/webhooks/twitch/eventsub", secret })), new RegExp(secret));
assert.equal(buildTwitchEventSubPlan({ broadcasterId: "bad", callbackUrl: "https://example.test/" }).ok, false);

try {
  delete process.env.TWITCH_CLIENT_ID;
  delete process.env.TWITCH_CLIENT_SECRET;
  delete process.env.TWITCH_CHANNEL_LOGIN;
  const unavailableState = await publicTwitchState();
  assert.equal(unavailableState.status, "unknown");
  assert.equal(unavailableState.provider_status, "NICHT KONFIGURIERT");
  const unavailableMedia = await publicTwitchMedia({ first: 6 });
  assert.equal(unavailableMedia.available, false);
  assert.equal((await publicTwitchCommunity()).twitch_followers, null);

  process.env.TWITCH_CLIENT_ID = clientId;
  process.env.TWITCH_CLIENT_SECRET = "ci-application-secret";
  process.env.TWITCH_CHANNEL_LOGIN = "cfs_zockt";
  globalThis.fetch = async url => {
    const href = String(url);
    if (href === "https://id.twitch.tv/oauth2/token") return new Response(JSON.stringify({ access_token: "app-token", expires_in: 3600 }), { status: 200, headers: { "content-type": "application/json" } });
    if (href.includes("/helix/users?login=cfs_zockt")) return new Response(JSON.stringify({ data: [{ id: "12345", login: "cfs_zockt", display_name: "cfs_zockt", description: "Gaming" }] }), { status: 200 });
    if (href.includes("/helix/streams?user_id=12345")) return new Response(JSON.stringify(rawStream), { status: 200 });
    if (href.includes("/helix/channels?broadcaster_id=12345")) return new Response(JSON.stringify({ data: [{ broadcaster_id: "12345", broadcaster_login: "cfs_zockt", broadcaster_name: "cfs_zockt", title: "Live", game_name: "Game" }] }), { status: 200 });
    if (href.includes("/helix/videos?user_id=12345") && href.includes("type=highlight")) return new Response(JSON.stringify({ data: [{ id: "790", title: "Highlight", published_at: "2026-11-29T18:00:00Z", duration: "42s" }] }), { status: 200 });
    if (href.includes("/helix/videos?user_id=12345")) return new Response(JSON.stringify({ data: [{ id: "789", title: "VOD", published_at: "2026-11-29T19:00:00Z", duration: "1m2s" }] }), { status: 200 });
    if (href.includes("/helix/clips?broadcaster_id=12345")) return new Response(JSON.stringify({ data: [{ id: "clip_789", title: "Clip", created_at: "2026-11-29T19:30:00Z" }] }), { status: 200 });
    if (href === "https://id.twitch.tv/oauth2/validate") return new Response(JSON.stringify({ client_id: clientId, user_id: "12345", login: "cfs_zockt", scopes: ["moderator:read:followers"], expires_in: 3600 }), { status: 200 });
    throw new Error(`Unexpected mocked Twitch endpoint: ${href}`);
  };
  const state = await publicTwitchState();
  assert.equal(state.status, "live");
  assert.equal(state.live, true);
  assert.equal(state.viewer_count, 7);
  const media = await publicTwitchMedia({ first: 6 });
  assert.equal(media.available, true);
  assert.equal(media.videos[0].url, "https://www.twitch.tv/videos/789");
  assert.equal(media.highlights[0].url, "https://www.twitch.tv/videos/790");
  assert.equal(media.clips[0].url, "https://clips.twitch.tv/clip_789");
  const validation = await validateTwitchAccessToken("user-token", "12345");
  assert.equal(validation.user_id, "12345");
  await assert.rejects(validateTwitchAccessToken("user-token", "999"), error => error instanceof TwitchContractError && error.code === "TWITCH_TOKEN_IDENTITY_MISMATCH");
} finally {
  globalThis.fetch = originalFetch;
  if (originalEnv.clientId === undefined) delete process.env.TWITCH_CLIENT_ID;
  else process.env.TWITCH_CLIENT_ID = originalEnv.clientId;
  if (originalEnv.clientSecret === undefined) delete process.env.TWITCH_CLIENT_SECRET;
  else process.env.TWITCH_CLIENT_SECRET = originalEnv.clientSecret;
  if (originalEnv.channel === undefined) delete process.env.TWITCH_CHANNEL_LOGIN;
  else process.env.TWITCH_CHANNEL_LOGIN = originalEnv.channel;
}

const twitchSource = await readFile(new URL("../src/twitch.js", import.meta.url), "utf8");
const serverSource = await readFile(new URL("../server.js", import.meta.url), "utf8");
const publicTwitchSource = await readFile(new URL("../src/public-twitch.js", import.meta.url), "utf8");
const twitchHomeSource = await readFile(new URL("../assets/js/cfs-home-twitch.js", import.meta.url), "utf8");
assert.match(publicTwitchSource, /type: "highlight"/);
assert.match(twitchHomeSource, /refTwitchHighlights/);
assert.match(twitchSource, /endpoint: "validate"/);
assert.match(twitchSource, /endpoint: "revoke"/);
assert.doesNotMatch(twitchSource, /channel:read:stream_key/);
assert.match(serverSource, /\/api\/creator\/twitch\/content/);
assert.match(serverSource, /\/api\/public\/twitch\/media/);
console.log("Twitch integration contracts: normalized public state/media, token validation binding, minimal scopes, EventSub plan/replay guard and safe route wiring passed.");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  applyGameEventToRuntime,
  normalizeGameConfig,
  normalizeGameRule,
  normalizeTwitchGameEvent,
  publicGamePayload
} from "../src/games.js";

const config = normalizeGameConfig({ title: "Test Battle", target_score: 10, round_seconds: 60 });
const rule = normalizeGameRule({ event_type: "cheer", team: "a", points: 2, amount_mode: "multiply", min_amount: 1 });
assert.equal(rule.event_type, "cheer");
assert.equal(normalizeGameRule({ event_type: "not-official", team: "a" }), null);

let runtime = { status: "running", state: { score_a: 0, score_b: 0, round: 1 } };
const event = { event_id: "evt-1", event_type: "cheer", actor_id: "viewer-1", actor_name: "Viewer", amount: 3 };
let result = applyGameEventToRuntime(runtime, config, [rule], event, new Date("2026-12-08T10:00:00.000Z"));
assert.equal(result.applied, true);
assert.equal(result.runtime.state.score_a, 6);
assert.equal(result.runtime.participants[0].score, 6);
assert.equal(result.runtime.rankings[0].name, "Viewer");
result = applyGameEventToRuntime(result.runtime, config, [rule], event);
assert.equal(result.duplicate, true);
assert.equal(result.runtime.state.score_a, 6);

const publicPayload = publicGamePayload({
  config,
  runtime: { ...result.runtime, public_game: { enabled: true, token_hash: "private-token-hash" } },
  updated_at: "2026-12-08T10:00:00.000Z"
});
assert.equal(publicPayload.game.score_a, 6);
assert.equal(JSON.stringify(publicPayload).includes("private-token-hash"), false);
assert.equal(JSON.stringify(publicPayload).includes("viewer-1"), false);

const twitchEvent = normalizeTwitchGameEvent({
  verified: { id: "twitch-evt-1", subscription_type: "channel.follow" },
  payload: {
    subscription: { condition: { broadcaster_user_id: "12345" } },
    event: { user_id: "67890", user_name: "Follower", followed_at: "2026-12-08T10:00:00.000Z" }
  }
});
assert.deepEqual(twitchEvent, {
  event_id: "twitch-evt-1", event_type: "follow", actor_id: "67890", actor_name: "Follower",
  amount: 1, gift_name: "", gift_id: "", message: "", created_at: "2026-12-08T10:00:00.000Z", source: "twitch_eventsub"
});
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.equal(server.includes("runtime\\/(start|stop|reset|score|pause|resume|next_round|participant|event|publish|revoke)"), true);
assert.equal(server.includes("const publicGameRuntime"), true);
const page = await readFile(new URL("../pages/games.html", import.meta.url), "utf8");
assert.equal(page.includes("Game-Ausgabe"), true);
console.log("Game runtime: rules, participants, rankings, deduplication and revocable public output passed.");

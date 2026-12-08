import assert from "node:assert/strict";
import { runLocalMultistreamTest } from "../src/local-multistream.js";

const result = await runLocalMultistreamTest({ targets: ["local_twitch", "local_tiktok", "local_custom"], payloadBytes: 16 * 1024 });
assert.equal(result.ok, true);
assert.equal(result.mode, "local_loopback");
assert.equal(result.external_live_started, false);
assert.equal(result.obs_write_performed, false);
assert.equal(result.targets.length, 3);
assert.equal(result.targets.every(target => target.state === "completed" && target.host === "127.0.0.1" && target.bytes === result.payload_bytes), true);

const isolatedFailure = await runLocalMultistreamTest({ targets: ["local_a", "local_b"], payloadBytes: 4096, failureTarget: "local_b" });
assert.equal(isolatedFailure.targets.find(target => target.id === "local_a")?.state, "completed");
assert.equal(isolatedFailure.targets.find(target => target.id === "local_b")?.state, "failed");
console.log("Local multistream acceptance: synthetic loopback transfer to three isolated targets, per-target failure isolation and no external/OBS side effects passed.");

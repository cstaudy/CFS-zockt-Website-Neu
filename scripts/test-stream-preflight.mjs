import assert from "node:assert/strict";
import { buildStreamPreflight } from "../src/stream-preflight.js";

const base = { config: { preview_scene_id: "scene-1", program_scene_id: "", capture_sources: { display: true }, audio: { microphone: { level: 80, muted: false } }, output: { profile: "1080p60", destination: "recording_only", bitrate_kbps: 6000, encoder: "auto" }, multistream: { destinations: [] } }, scenes: [{ id: "scene-1", status: "live", published_config: {} }], launcher: { online: true, obs_connected: true }, providerTargets: {} };
const ready = buildStreamPreflight(base);
assert.equal(ready.ready, true);
assert.equal(ready.guardrails.external_publish, false);
assert.equal(ready.guardrails.obs_write, false);
const blocked = buildStreamPreflight({ ...base, launcher: { online: false, obs_connected: false }, config: { ...base.config, output: { ...base.config.output, bitrate_kbps: 0 } } });
assert.equal(blocked.ready, false);
assert(blocked.checks.some(item => item.key === "launcher" && item.ok === false));
assert(blocked.checks.some(item => item.key === "output" && item.ok === false));
console.log("Stream Preflight contract: launcher/OBS read-only checks, output guards and no-external-action policy passed.");

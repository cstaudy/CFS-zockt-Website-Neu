import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeAudioSample } from "../src/modules.js";

const sample = {
  source_name: "alert.wav",
  asset_id: "123e4567-e89b-42d3-a456-426614174000",
  duration_ms: 2000,
  start_ms: 250,
  end_ms: 1250,
  fade_in_ms: 100,
  fade_out_ms: 150,
  gain_db: -3,
  peak_limit: true
};
assert.deepEqual(normalizeAudioSample(sample), sample);
assert.equal(normalizeAudioSample({ ...sample, end_ms: 200 }), null);
assert.equal(normalizeAudioSample({ ...sample, asset_id: "not-an-asset" }), null);
assert.equal(normalizeAudioSample({ ...sample, extra: true }), null);

const modules = await readFile(new URL("../src/modules.js", import.meta.url), "utf8");
assert.match(modules, /sample:storedAudioSample/);
assert.match(modules, /AUDIO_PRESET_VERSION_CONFLICT/);

const audio = await readFile(new URL("../assets/js/audio-sample-studio-v32062.js", import.meta.url), "utf8");
assert.match(audio, /audio_studio\/state/);
assert.match(audio, /persistEditorState/);
assert.match(audio, /audio_asset/);

const audioPage = await readFile(new URL("../pages/audio-studio.html", import.meta.url), "utf8");
assert.match(audioPage, /tonePersist/);
assert.match(audioPage, /toneOpenCut/);

const cutPage = await readFile(new URL("../pages/cut-studio.html", import.meta.url), "utf8");
assert.match(cutPage, /cutMusicAsset/);
assert.match(cutPage, /cfs-cut-audio-library\.js/);
const handoff = await readFile(new URL("../assets/js/cfs-cut-audio-library.js", import.meta.url), "utf8");
assert.match(handoff, /creator\/widget-studio\/assets/);
assert.match(handoff, /cutMusicName/);
assert.match(handoff, /audio_asset/);

console.log("Audio project persistence and Cut Studio library handoff: PASS");

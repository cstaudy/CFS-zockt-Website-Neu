import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = file => readFile(new URL(file, root), "utf8");
const [page, studio, core] = await Promise.all([
  read("pages/audio-studio.html"),
  read("assets/js/audio-sample-studio-v32062.js"),
  read("assets/js/audio-sample-core-v32062.js")
]);

assert.match(page, /id="toneLibrarySave"/);
assert.match(page, /id="mixSaveToLibrary"/);
assert.match(page, /id="mixOpenCut"/);
assert.match(page, /bestehenden Creator-Asset-Bestand/);
assert.match(studio, /\/api\/creator\/widget-studio\/assets/);
assert.match(studio, /'content-type': 'audio\/wav'/);
assert.match(studio, /credentials: 'same-origin'/);
assert.match(studio, /core\.encodeWav\(core\.process/);
assert.match(core, /function encodeWav/);
const mixerStudio = await read("assets/js/audio-mixer-studio-v1.js");
assert.match(mixerStudio, /\/api\/creator\/widget-studio\/assets/);
assert.match(mixerStudio, /credentials: 'same-origin'/);
assert.match(mixerStudio, /audio_asset=/);
assert.match(mixerStudio, /media_type !== 'audio'/);
console.log("AUDIO_STUDIO_LIBRARY_TEST_PASS");

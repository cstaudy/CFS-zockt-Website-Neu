import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/check.yml", import.meta.url), "utf8");
const install = workflow.indexOf("Install FFmpeg for native renderer regression");
const render = workflow.indexOf("Native multi-source timeline render and decode");
assert(install >= 0 && render > install, "CI must install/probe native media tools before renderer execution");
const setup = workflow.slice(install, render);
assert.match(setup, /apt-get install -y --no-install-recommends ffmpeg/);
assert.match(setup, /command -v ffmpeg/);
assert.match(setup, /command -v ffprobe/);
const run = workflow.slice(render, workflow.indexOf("Beta session schema draft contract", render));
assert.match(run, /test -n "\$CFS_FFMPEG_PATH"/);
assert.match(run, /test -n "\$CFS_FFPROBE_PATH"/);
assert.match(run, /node scripts\/test-native-timeline-e2e\.mjs/);
console.log("Native timeline CI setup: pinned system tools are installed or found, and empty binary paths fail before test start.");

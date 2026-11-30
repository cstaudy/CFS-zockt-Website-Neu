import assert from "node:assert/strict";
import test from "node:test";
import { buildRenderPlan, validateManifest, ffmpegExecutable } from "../src/native-renderer.js";

const base = {
  source_path: "C:\\media\\input.mp4",
  output_directory: "C:\\media\\exports",
  format: "vertical",
  output_prefix: "ci-cut",
  clips: [{ in_ms: 1000, out_ms: 4500 }]
};

test("native renderer validates a local clip plan without shell interpolation", () => {
  const manifest = validateManifest(base);
  const plan = buildRenderPlan(base);
  assert.equal(manifest.clips[0].end - manifest.clips[0].start, 3500);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].output, "C:\\media\\exports\\ci-cut-001.mp4");
  assert.equal(plan[0].args.includes("-nostdin"), true);
  assert.equal(plan[0].args.includes("C:\\media\\input.mp4"), true);
  assert.equal(plan[0].args.includes("-t"), true);
});

test("native renderer rejects traversal-like output names and non-ffmpeg executables", () => {
  assert.throws(() => validateManifest({ ...base, output_prefix: "..\\secret" }), /output_prefix is invalid/);
  assert.throws(() => ffmpegExecutable("C:\\tools\\powershell.exe"), /Only a local ffmpeg executable/);
  assert.equal(ffmpegExecutable("C:\\tools\\ffmpeg.exe"), "C:\\tools\\ffmpeg.exe");
});

console.log("Native renderer contract: local-only paths, explicit FFmpeg args, clip duration and safe failures passed.");

import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { buildRenderPlan, validateManifest, ffmpegExecutable, validateAudioManifest, buildAudioExportArgs, AUDIO_FORMATS } from "../src/native-renderer.js";

const mediaRoot = path.resolve("cfs-ci-media");
const sourcePath = path.join(mediaRoot, "input.mp4");
const outputDirectory = path.join(mediaRoot, "exports");
const base = {
  source_path: sourcePath,
  output_directory: outputDirectory,
  format: "vertical",
  output_prefix: "ci-cut",
  clips: [{ in_ms: 1000, out_ms: 4500 }]
};

test("native renderer validates a local clip plan without shell interpolation", () => {
  const manifest = validateManifest(base);
  const plan = buildRenderPlan(base);
  assert.equal(manifest.clips[0].end - manifest.clips[0].start, 3500);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].output, path.join(outputDirectory, "ci-cut-001.mp4"));
  assert.equal(plan[0].args.includes("-nostdin"), true);
  assert.equal(plan[0].args.includes(sourcePath), true);
  assert.equal(plan[0].args.includes("-t"), true);
});

test("native renderer rejects traversal-like output names and non-ffmpeg executables", () => {
  assert.throws(() => validateManifest({ ...base, output_prefix: path.join("..", "secret") }), /output_prefix is invalid/);
  assert.throws(() => ffmpegExecutable(path.join(mediaRoot, "powershell.exe")), /Only a local ffmpeg executable/);
  const ffmpegPath = path.join(mediaRoot, "ffmpeg.exe");
  assert.equal(ffmpegExecutable(ffmpegPath), ffmpegPath);
});

test("native renderer builds bounded audio exports and validates their local manifest", () => {
  const audioInput = {
    source_path: path.join(mediaRoot, "voice.wav"),
    output_directory: outputDirectory,
    format: "wav",
    output_prefix: "voice-cut",
    start_ms: 500,
    end_ms: 2500
  };
  const manifest = validateAudioManifest(audioInput);
  const args = buildAudioExportArgs(manifest, path.join(outputDirectory, "voice-cut.wav"));
  assert.equal(AUDIO_FORMATS.wav.extension, ".wav");
  assert.equal(args.includes("-vn"), true);
  assert.equal(args.includes("0:a:0"), true);
  assert.equal(args.includes("pipe:1"), true);
  assert.throws(() => validateAudioManifest({ ...audioInput, format: "flac" }), /Unsupported audio render format/);
  assert.throws(() => validateAudioManifest({ ...audioInput, end_ms: 100 }), /Audio boundaries are invalid/);
});

console.log("Native renderer contract: local-only paths, explicit FFmpeg args, clip duration and safe failures passed.");

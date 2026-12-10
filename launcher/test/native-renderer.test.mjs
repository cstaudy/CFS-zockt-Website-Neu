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

test("native cut plan includes local multitrack mix, timing, fades, pan, FPS, quality, and refuses missing bindings", () => {
  const music = path.join(mediaRoot, "music.wav");
  const voice = path.join(mediaRoot, "voice.wav");
  const plan = buildRenderPlan({
    ...base,
    audio_sources: [{ key: "music", source_path: music }, { key: "voiceover", source_path: voice }],
    export_preset: {
      fps: 60, quality: "ultra", audio_bitrate_kbps: 256, audio_normalize: true,
      source_tracks: [{ stream_index: 0, enabled: true, gain_db: -3, pan: -0.25 }],
      music_enabled: true, music_start_ms: 750, music_gain_db: -12, music_fade_in_ms: 250,
      music_fade_out_ms: 500, music_pan: 0.4, music_loop: true,
      voiceover_enabled: true, voiceover_start_ms: 1000, voiceover_gain_db: 2,
      voiceover_fade_in_ms: 100, voiceover_fade_out_ms: 300, voiceover_solo: false
    }
  });
  assert.equal(plan[0].args.includes(music), true);
  assert.equal(plan[0].args.includes(voice), true);
  assert.equal(plan[0].args.some(value => value.includes("fps=60")), true);
  assert.equal(plan[0].args.includes("-crf"), true);
  const graph = plan[0].args[plan[0].args.indexOf("-filter_complex") + 1];
  assert.match(graph, /amix=inputs=3/);
  assert.match(graph, /adelay=750\|750/);
  assert.match(graph, /afade=t=in/);
  assert.match(graph, /pan=stereo/);
  assert.match(graph, /loudnorm/);
  assert.throws(() => buildRenderPlan({
    ...base, export_preset: { music_enabled: true, music_name: "Musik" }
  }), error => error.code === "RENDER_AUDIO_SOURCE_REQUIRED");
  assert.throws(() => buildRenderPlan({ ...base, audio_sources: [{ key: "music", source_path: "relative.wav" }] }), /absolute local path/);
});

console.log("Native renderer contract: local-only paths, explicit FFmpeg args, clip duration and safe failures passed.");

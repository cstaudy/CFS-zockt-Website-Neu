import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { renderNative, probeMedia } from "../launcher/src/native-renderer.js";

if (process.env.CFS_NATIVE_MEDIA_ACCEPTANCE !== "yes") {
  throw new Error("Native media acceptance is blocked: set CFS_NATIVE_MEDIA_ACCEPTANCE=yes explicitly.");
}
const ffmpegPath = process.env.CFS_FFMPEG_PATH;
const ffprobePath = process.env.CFS_FFPROBE_PATH;
if (!ffmpegPath || !ffprobePath) throw new Error("CFS_FFMPEG_PATH and CFS_FFPROBE_PATH are required.");

function run(executable, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { shell: false, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-4000); });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error(`${executable} exited ${code}: ${stderr}`)));
  });
}

const root = await mkdtemp(join(tmpdir(), "cfs-zockt-native-14-3-"));
try {
  const source = join(root, "synthetic-source.mp4");
  const music = join(root, "synthetic-music.wav");
  const voice = join(root, "synthetic-voice.wav");
  const outputDirectory = join(root, "outputs");
  await run(ffmpegPath, [
    "-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=25",
    "-f", "lavfi", "-i", "sine=frequency=880:sample_rate=48000", "-t", "4",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", source
  ]);
  await run(ffmpegPath, ["-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "5", "-c:a", "pcm_s16le", music]);
  await run(ffmpegPath, ["-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000", "-t", "5", "-c:a", "pcm_s16le", voice]);
  const sourceProbe = await probeMedia(source, { ffprobePath });
  assert(sourceProbe.streams.some(stream => stream.codec_type === "video"));
  assert(sourceProbe.streams.some(stream => stream.codec_type === "audio"));

  const renderProgress = [];
  const rendered = await renderNative({
    source_path: source, output_directory: outputDirectory, output_prefix: "acceptance-14-3", format: "vertical",
    audio_sources: [{ key: "music", source_path: music }, { key: "voiceover", source_path: voice }],
    export_preset: { fps: 30, quality: "high", audio_bitrate_kbps: 192, audio_normalize: true,
      music_enabled: true, music_start_ms: 250, music_gain_db: -12, music_fade_in_ms: 100, music_fade_out_ms: 250,
      music_loop: true, voiceover_enabled: true, voiceover_start_ms: 500, voiceover_gain_db: 1,
      voiceover_fade_in_ms: 100, voiceover_fade_out_ms: 200 },
    clips: [{ in_ms: 0, out_ms: 1500 }, { in_ms: 2000, out_ms: 3500 }]
  }, { ffmpegPath, ffprobePath, timeoutMs: 120000, onProgress: progress => renderProgress.push(progress) });
  assert.equal(rendered.outputs.length, 2);
  assert.equal(renderProgress[0]?.phase, "starting");
  assert.equal(renderProgress.at(-1)?.phase, "complete");
  assert.equal(renderProgress.at(-1)?.percent, 100);
  assert.equal(renderProgress.filter(item => item.phase === "clip_complete").length, 2);
  assert(renderProgress.every(item => Number.isInteger(item.percent) && item.percent >= 0 && item.percent <= 100));
  for (const output of rendered.outputs) {
    const digest = createHash("sha256").update(await (await import("node:fs/promises")).readFile(output.path)).digest("hex");
    const video = output.probe.streams.find(stream => stream.codec_type === "video");
    const audio = output.probe.streams.find(stream => stream.codec_type === "audio");
    assert.equal(video.codec_name, "h264");
    assert.equal(audio.codec_name, "aac");
    assert.equal(`${video.width}x${video.height}`, "1080x1920");
    assert.equal(video.r_frame_rate, "30/1");
    assert(Number(output.probe.format.duration) > 1.2 && Number(output.probe.format.duration) < 1.8);
    assert.match(digest, /^[a-f0-9]{64}$/);
    await run(ffmpegPath, ["-hide_banner", "-nostdin", "-v", "error", "-i", output.path, "-f", "null", "-"]);
  }
  const reel = await renderNative({
    source_path: source, output_directory: join(root, "reel-outputs"), output_prefix: "acceptance-reel", format: "vertical",
    audio_sources: [{ key: "music", source_path: music }, { key: "voiceover", source_path: voice }],
    export_preset: { mode: "reel", transition: "fade", transition_ms: 250, fps: 30, quality: "standard",
      music_enabled: true, music_start_ms: 250, music_gain_db: -12, music_fade_in_ms: 100, music_fade_out_ms: 250,
      music_loop: true, voiceover_enabled: true, voiceover_start_ms: 500, voiceover_gain_db: 1,
      voiceover_fade_in_ms: 100, voiceover_fade_out_ms: 200 },
    clips: [{ in_ms: 0, out_ms: 1500 }, { in_ms: 2000, out_ms: 3500 }]
  }, { ffmpegPath, ffprobePath, timeoutMs: 120000 });
  assert.equal(reel.outputs.length, 1, "Reel mode returns only the assembled deliverable");
  assert.equal(reel.outputs[0].clip, "reel");
  assert.equal(`${reel.outputs[0].probe.streams.find(stream => stream.codec_type === "video").width}x${reel.outputs[0].probe.streams.find(stream => stream.codec_type === "video").height}`, "1080x1920");
  assert(Number(reel.outputs[0].probe.format.duration) > 2.4 && Number(reel.outputs[0].probe.format.duration) < 3.1,
    "The two trimmed clips must be joined with a real 250 ms cross-fade");
  await run(ffmpegPath, ["-hide_banner", "-nostdin", "-v", "error", "-i", reel.outputs[0].path, "-f", "null", "-"]);
  const repeated = await renderNative({
    source_path: source, output_directory: outputDirectory, output_prefix: "acceptance-14-3", format: "vertical",
    clips: [{ in_ms: 0, out_ms: 1200 }]
  }, { ffmpegPath, ffprobePath, timeoutMs: 120000 });
  assert.equal(repeated.outputs.length, 1);
  assert.notEqual(repeated.outputs[0].path, rendered.outputs[0].path, "Existing export files must never be overwritten");
  await assert.rejects(() => renderNative({
    source_path: join(root, "does-not-exist.mp4"), output_directory: outputDirectory, output_prefix: "acceptance-14-3", format: "vertical",
    clips: [{ in_ms: 0, out_ms: 1000 }]
  }, { ffmpegPath, ffprobePath, timeoutMs: 120000 }), /ENOENT|no such file|access/i);
  const abortController = new AbortController();
  const abortRun = renderNative({
    source_path: source, output_directory: join(root, "abort-output"), output_prefix: "acceptance-abort", format: "vertical",
    clips: [{ in_ms: 0, out_ms: 3000 }]
  }, { ffmpegPath, ffprobePath, timeoutMs: 120000, signal: abortController.signal });
  await new Promise(resolve => setTimeout(resolve, 50));
  abortController.abort();
  await assert.rejects(abortRun, /canceled|cancelled/i);
  const sourceSize = (await stat(source)).size;
  console.log(JSON.stringify({ ok: true, source_bytes: sourceSize, outputs: rendered.outputs.map(({ clip, path, bytes, probe }) => ({ clip, path, bytes, duration: probe.format.duration, streams: probe.streams.map(stream => ({ type: stream.codec_type, codec: stream.codec_name, width: stream.width, height: stream.height })) })) }, null, 2));
} finally {
  await rm(root, { recursive: true, force: true });
}

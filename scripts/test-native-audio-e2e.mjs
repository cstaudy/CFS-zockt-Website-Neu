import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { renderAudioNative } from "../launcher/src/native-renderer.js";

if (process.env.CFS_NATIVE_MEDIA_ACCEPTANCE !== "yes") {
  throw new Error("Native audio acceptance is blocked: set CFS_NATIVE_MEDIA_ACCEPTANCE=yes explicitly.");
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

const root = await mkdtemp(join(tmpdir(), "cfs-zockt-native-audio-"));
try {
  const source = join(root, "synthetic-source.wav");
  const outputDirectory = join(root, "outputs");
  await run(ffmpegPath, ["-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000", "-t", "2", "-c:a", "pcm_s16le", source]);
  const rendered = await renderAudioNative({ source_path: source, output_directory: outputDirectory, format: "mp3", output_prefix: "acceptance-audio", start_ms: 250, end_ms: 1250 }, { ffmpegPath, ffprobePath, timeoutMs: 120000 });
  const info = await stat(rendered.output.path);
  const digest = createHash("sha256").update(await readFile(rendered.output.path)).digest("hex");
  const audio = rendered.output.probe.streams.find(stream => stream.codec_type === "audio");
  assert(info.size > 0);
  assert(audio);
  assert.equal(audio.codec_name, "mp3");
  assert(Number(rendered.output.probe.format.duration) > 0.8 && Number(rendered.output.probe.format.duration) < 1.3);
  assert.match(digest, /^[a-f0-9]{64}$/);
  console.log(JSON.stringify({ ok: true, output: rendered.output.path, bytes: info.size, duration: rendered.output.probe.format.duration, codec: audio.codec_name, sha256: digest }));
} finally {
  await rm(root, { recursive: true, force: true });
}

"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");

const MAX_CLIPS = 100;
const MAX_TIMEOUT_MS = 30 * 60 * 1000;
const SAFE_NAME = /^[a-zA-Z0-9._-]{1,180}$/;
const FFMPEG_NAME = /^ffmpeg(?:\.exe)?$/i;
const FFPROBE_NAME = /^ffprobe(?:\.exe)?$/i;
const FORMATS = new Set(["vertical", "landscape", "square"]);

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function rendererError(message, code) {
  return Object.assign(new Error(message), { code });
}

function absolutePath(value, field) {
  if (typeof value !== "string" || !value || !path.isAbsolute(value) || value.includes("\0")) {
    throw rendererError(`${field} must be an absolute local path`, "INVALID_RENDER_PATH");
  }
  return path.resolve(value);
}

function seconds(milliseconds) {
  return (milliseconds / 1000).toFixed(3);
}

function validateClip(clip, index) {
  if (!object(clip)) throw rendererError(`Clip ${index + 1} is invalid`, "INVALID_RENDER_CLIP");
  const start = Number(clip.in_ms);
  const end = Number(clip.out_ms);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start) {
    throw rendererError(`Clip ${index + 1} has invalid boundaries`, "INVALID_RENDER_CLIP_RANGE");
  }
  return { index, start, end };
}

function validateManifest(manifest) {
  if (!object(manifest)) throw rendererError("A render manifest is required", "INVALID_RENDER_MANIFEST");
  const source = absolutePath(manifest.source_path, "source_path");
  const outputDirectory = absolutePath(manifest.output_directory, "output_directory");
  const format = String(manifest.format || "vertical");
  if (!FORMATS.has(format)) throw rendererError("Unsupported render format", "INVALID_RENDER_FORMAT");
  if (!Array.isArray(manifest.clips) || manifest.clips.length === 0 || manifest.clips.length > MAX_CLIPS) {
    throw rendererError("At least one and at most 100 clips are required", "INVALID_RENDER_CLIPS");
  }
  const clips = manifest.clips.map(validateClip);
  const prefix = String(manifest.output_prefix || "cfs-cut").trim();
  if (!SAFE_NAME.test(prefix)) throw rendererError("output_prefix is invalid", "INVALID_RENDER_OUTPUT_NAME");
  return { source, outputDirectory, format, clips, prefix };
}

function ffmpegExecutable(candidate = process.env.CFS_FFMPEG_PATH) {
  if (typeof candidate !== "string" || !candidate.trim()) {
    throw rendererError("FFmpeg is not configured on this device", "FFMPEG_NOT_CONFIGURED");
  }
  const executable = absolutePath(candidate.trim(), "ffmpeg_path");
  if (!FFMPEG_NAME.test(path.basename(executable))) {
    throw rendererError("Only a local ffmpeg executable is allowed", "INVALID_FFMPEG_PATH");
  }
  return executable;
}

function ffprobeExecutable(candidate = process.env.CFS_FFPROBE_PATH) {
  if (typeof candidate !== "string" || !candidate.trim()) {
    throw rendererError("FFprobe is not configured on this device", "FFPROBE_NOT_CONFIGURED");
  }
  const executable = absolutePath(candidate.trim(), "ffprobe_path");
  if (!FFPROBE_NAME.test(path.basename(executable))) {
    throw rendererError("Only a local ffprobe executable is allowed", "INVALID_FFPROBE_PATH");
  }
  return executable;
}

function outputSize(format) {
  return format === "landscape" ? "1920x1080" : format === "square" ? "1080x1080" : "1080x1920";
}

function outputDimensions(format) {
  const [width, height] = outputSize(format).split("x");
  return { width, height };
}

function buildClipArgs(manifest, clip, outputPath) {
  const { width, height } = outputDimensions(manifest.format);
  return [
    "-hide_banner", "-nostdin", "-y",
    "-ss", seconds(clip.start), "-t", seconds(clip.end - clip.start),
    "-i", manifest.source,
    "-map", "0:v:0?", "-map", "0:a:0?",
    "-vf", `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", "-progress", "pipe:1", "-nostats", outputPath
  ];
}

function buildRenderPlan(manifest) {
  const checked = validateManifest(manifest);
  return checked.clips.map(clip => {
    const name = `${checked.prefix}-${String(clip.index + 1).padStart(3, "0")}.mp4`;
    return { clip: clip.index, output: path.join(checked.outputDirectory, name), args: buildClipArgs(checked, clip, path.join(checked.outputDirectory, name)) };
  });
}

async function runProcess(executable, args, { timeoutMs = 30 * 60 * 1000, signal, onProgress } = {}) {
  const timeout = Math.max(1_000, Math.min(MAX_TIMEOUT_MS, Number(timeoutMs) || MAX_TIMEOUT_MS));
  return await new Promise((resolve, reject) => {
    const child = spawn(executable, args, { shell: false, windowsHide: true, stdio: ["ignore", onProgress ? "pipe" : "ignore", "pipe"] });
    let stderr = "";
    let progress = {};
    let settled = false;
    const finish = (error, result) => { if (settled) return; settled = true; clearTimeout(timer); signal?.removeEventListener?.("abort", abort); error ? reject(error) : resolve(result); };
    const abort = () => { child.kill("SIGTERM"); finish(rendererError("Render was canceled", "RENDER_CANCELED")); };
    const timer = setTimeout(() => { child.kill("SIGTERM"); finish(rendererError("Render timed out", "RENDER_TIMEOUT")); }, timeout);
    signal?.addEventListener?.("abort", abort, { once: true });
    child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-4_000); });
    child.stdout?.on("data", chunk => {
      for (const line of String(chunk).split(/\r?\n/)) {
        const separator = line.indexOf("=");
        if (separator <= 0) continue;
        progress[line.slice(0, separator)] = line.slice(separator + 1);
        if (line.startsWith("progress=")) {
          try { onProgress?.({ ...progress }); } catch { /* progress observers cannot fail a render */ }
        }
      }
    });
    child.on("error", error => finish(rendererError(error.code === "ENOENT" ? "FFmpeg executable was not found" : "Native renderer failed to start", error.code === "ENOENT" ? "FFMPEG_NOT_FOUND" : "RENDER_START_FAILED")));
    child.on("close", code => code === 0 ? finish(null, { code: 0, stderr }) : finish(rendererError(`FFmpeg exited with code ${code}`, "RENDER_PROCESS_FAILED")));
  });
}

async function probeMedia(filePath, { ffprobePath, timeoutMs, signal } = {}) {
  const executable = ffprobeExecutable(ffprobePath);
  const input = absolutePath(filePath, "media_path");
  await fs.access(input);
  return await new Promise((resolve, reject) => {
    const timeout = Math.max(1_000, Math.min(MAX_TIMEOUT_MS, Number(timeoutMs) || MAX_TIMEOUT_MS));
    const child = spawn(executable, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", input], {
      shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", abort);
      error ? reject(error) : resolve(result);
    };
    const abort = () => { child.kill("SIGTERM"); finish(rendererError("Media inspection was canceled", "PROBE_CANCELED")); };
    const timer = setTimeout(() => { child.kill("SIGTERM"); finish(rendererError("Media inspection timed out", "PROBE_TIMEOUT")); }, timeout);
    signal?.addEventListener?.("abort", abort, { once: true });
    child.stdout.on("data", chunk => { stdout = (stdout + String(chunk)).slice(-128_000); });
    child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-4_000); });
    child.on("error", error => finish(rendererError(error.code === "ENOENT" ? "FFprobe executable was not found" : "Media inspector failed to start", error.code === "ENOENT" ? "FFPROBE_NOT_FOUND" : "PROBE_START_FAILED")));
    child.on("close", code => {
      if (code !== 0) return finish(rendererError(`FFprobe exited with code ${code}`, "PROBE_PROCESS_FAILED"));
      try { finish(null, JSON.parse(stdout)); }
      catch { finish(rendererError(`FFprobe returned invalid JSON${stderr ? `: ${stderr}` : ""}`, "PROBE_OUTPUT_INVALID")); }
    });
  });
}

async function validateRenderedOutput(filePath, { ffprobePath, timeoutMs, signal } = {}) {
  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat || !stat.isFile() || stat.size <= 0) throw rendererError("Native renderer produced no output", "RENDER_OUTPUT_INVALID");
  const probe = await probeMedia(filePath, { ffprobePath, timeoutMs, signal });
  const streams = Array.isArray(probe.streams) ? probe.streams : [];
  if (!streams.some(stream => stream.codec_type === "video")) throw rendererError("Rendered output has no video stream", "RENDER_OUTPUT_INVALID");
  return { bytes: stat.size, probe };
}

async function renderNative(manifest, { ffmpegPath, ffprobePath, timeoutMs, signal, onProgress, validateWithFfprobe = true } = {}) {
  const executable = ffmpegExecutable(ffmpegPath);
  const checked = validateManifest(manifest);
  const plan = buildRenderPlan(manifest);
  await fs.access(checked.source);
  await fs.mkdir(checked.outputDirectory, { recursive: true });
  const outputs = [];
  const emit = progress => { try { onProgress?.(progress); } catch { /* progress observers cannot fail a render */ } };
  emit({ phase: "starting", clip_index: 0, clip_count: plan.length, percent: 0 });
  for (const item of plan) {
    const durationUs = (item.args.includes("-t") ? Number(item.args[item.args.indexOf("-t") + 1]) : 0) * 1_000_000;
    await runProcess(executable, item.args, { timeoutMs, signal, onProgress: progress => {
      const outputUs = Number(progress.out_time_us ?? progress.out_time_ms ?? 0);
      const fraction = durationUs > 0 && Number.isFinite(outputUs) ? Math.max(0, Math.min(1, outputUs / durationUs)) : 0;
      emit({ phase: "rendering", clip_index: item.clip + 1, clip_count: plan.length,
        percent: Math.min(99, Math.floor(((item.clip + fraction) / plan.length) * 100)),
        output_time_ms: Number.isFinite(outputUs) ? Math.max(0, Math.floor(outputUs / 1000)) : 0 });
    } });
    const checkedOutput = validateWithFfprobe
      ? await validateRenderedOutput(item.output, { ffprobePath, timeoutMs, signal })
      : { bytes: (await fs.stat(item.output)).size };
    outputs.push({ clip: item.clip, path: item.output, bytes: checkedOutput.bytes, ...(checkedOutput.probe ? { probe: checkedOutput.probe } : {}) });
    emit({ phase: "clip_complete", clip_index: item.clip + 1, clip_count: plan.length,
      percent: Math.floor(((item.clip + 1) / plan.length) * 100) });
  }
  emit({ phase: "complete", clip_index: plan.length, clip_count: plan.length, percent: 100 });
  return { ok: true, renderer: "ffmpeg-local", outputs };
}

const AUDIO_FORMATS = Object.freeze({
  wav: { extension: ".wav", args: ["-c:a", "pcm_s16le"] },
  mp3: { extension: ".mp3", args: ["-c:a", "libmp3lame", "-b:a", "192k"] },
  m4a: { extension: ".m4a", args: ["-c:a", "aac", "-b:a", "192k"] },
  ogg: { extension: ".ogg", args: ["-c:a", "libvorbis", "-q:a", "5"] }
});

function validateAudioManifest(manifest) {
  if (!object(manifest)) throw rendererError("An audio render manifest is required", "INVALID_AUDIO_MANIFEST");
  const source = absolutePath(manifest.source_path, "source_path");
  const outputDirectory = absolutePath(manifest.output_directory, "output_directory");
  const format = String(manifest.format || "wav").toLowerCase();
  if (!Object.hasOwn(AUDIO_FORMATS, format)) throw rendererError("Unsupported audio render format", "INVALID_AUDIO_FORMAT");
  const prefix = String(manifest.output_prefix || "cfs-audio").trim();
  if (!SAFE_NAME.test(prefix)) throw rendererError("output_prefix is invalid", "INVALID_RENDER_OUTPUT_NAME");
  const start = manifest.start_ms === undefined ? 0 : Number(manifest.start_ms);
  const end = manifest.end_ms === undefined ? null : Number(manifest.end_ms);
  if (!Number.isSafeInteger(start) || start < 0 || (end !== null && (!Number.isSafeInteger(end) || end <= start))) {
    throw rendererError("Audio boundaries are invalid", "INVALID_AUDIO_RANGE");
  }
  return { source, outputDirectory, format, prefix, start, end };
}

function buildAudioExportArgs(manifest, outputPath) {
  const format = AUDIO_FORMATS[manifest.format];
  const args = ["-hide_banner", "-nostdin", "-y", "-i", manifest.source, "-vn", "-map", "0:a:0"];
  if (manifest.start > 0) args.push("-ss", seconds(manifest.start));
  if (manifest.end !== null) args.push("-t", seconds(manifest.end - manifest.start));
  return [...args, "-ar", "48000", ...format.args, "-progress", "pipe:1", "-nostats", outputPath];
}

async function validateRenderedAudioOutput(filePath, { ffprobePath, timeoutMs, signal } = {}) {
  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat || !stat.isFile() || stat.size <= 0) throw rendererError("Native audio renderer produced no output", "AUDIO_OUTPUT_INVALID");
  const probe = await probeMedia(filePath, { ffprobePath, timeoutMs, signal });
  if (!Array.isArray(probe.streams) || !probe.streams.some(stream => stream.codec_type === "audio")) {
    throw rendererError("Rendered audio output has no audio stream", "AUDIO_OUTPUT_INVALID");
  }
  return { bytes: stat.size, probe };
}

async function renderAudioNative(manifest, { ffmpegPath, ffprobePath, timeoutMs, signal, onProgress, validateWithFfprobe = true } = {}) {
  const executable = ffmpegExecutable(ffmpegPath);
  const checked = validateAudioManifest(manifest);
  const output = path.join(checked.outputDirectory, `${checked.prefix}${AUDIO_FORMATS[checked.format].extension}`);
  await fs.access(checked.source);
  await fs.mkdir(checked.outputDirectory, { recursive: true });
  await runProcess(executable, buildAudioExportArgs(checked, output), { timeoutMs, signal, onProgress });
  const verified = validateWithFfprobe
    ? await validateRenderedAudioOutput(output, { ffprobePath, timeoutMs, signal })
    : { bytes: (await fs.stat(output)).size };
  return { ok: true, renderer: "ffmpeg-local", output: { path: output, bytes: verified.bytes, ...(verified.probe ? { probe: verified.probe } : {}) } };
}

module.exports = {
  MAX_CLIPS, AUDIO_FORMATS, buildRenderPlan, validateManifest, ffmpegExecutable, ffprobeExecutable,
  probeMedia, validateRenderedOutput, renderNative, validateAudioManifest, buildAudioExportArgs,
  validateRenderedAudioOutput, renderAudioNative
};

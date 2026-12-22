"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { validateTimeline, buildTimelineArgs } = require("./native-timeline.cjs");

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
  const preset = object(manifest.export_preset) ? manifest.export_preset : {};
  const mode = String(preset.mode || "clips");
  if (!["clips", "reel", "both"].includes(mode)) throw rendererError("Unsupported cut export mode", "INVALID_RENDER_MODE");
  const transition = String(preset.transition || "cut");
  if (!["cut", "fade", "dissolve", "wipeleft", "wiperight", "slideleft", "slideright"].includes(transition))
    throw rendererError("Unsupported reel transition", "INVALID_RENDER_TRANSITION");
  if (preset.encoder && preset.encoder !== "software") throw rendererError("The selected hardware encoder is not available on this device", "RENDER_ENCODER_UNAVAILABLE");
  const audioSources = Array.isArray(manifest.audio_sources) ? manifest.audio_sources : [];
  if (audioSources.length > 16) throw rendererError("At most 16 local audio sources are supported", "INVALID_RENDER_AUDIO_SOURCES");
  const sources = new Map();
  for (const item of audioSources) {
    if (!object(item) || typeof item.key !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.key) || sources.has(item.key))
      throw rendererError("A local audio source binding is invalid", "INVALID_RENDER_AUDIO_SOURCES");
    sources.set(item.key, absolutePath(item.source_path, "audio_source_path"));
  }
  return { source, outputDirectory, format, clips, prefix, preset, audioSources: sources, mode, transition };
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

function finiteRange(value, min, max, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

function dbGain(value, fallback = 0) { return finiteRange(value, -60, 18, fallback); }

function activeAudioTracks(preset) {
  const tracks = [];
  const musicRows = Array.isArray(preset.music_tracks) ? preset.music_tracks : [];
  const voiceRows = Array.isArray(preset.voice_tracks) ? preset.voice_tracks : [];
  const sfxRows = Array.isArray(preset.sfx_tracks) ? preset.sfx_tracks : [];
  const sourceRows = Array.isArray(preset.source_tracks) ? preset.source_tracks : [];
  const add = (key, row, enabled, role = "music") => {
    if (!enabled || !object(row) || row.mute === true || row.enabled === false) return;
    tracks.push({
      key, role, startMs: Math.max(0, Math.round(finiteRange(row.start_ms, 0, 24 * 60 * 60 * 1000))),
      gainDb: dbGain(row.gain_db), fadeInMs: Math.round(finiteRange(row.fade_in_ms, 0, 10_000)),
      fadeOutMs: Math.round(finiteRange(row.fade_out_ms, 0, 10_000)),
      pan: finiteRange(row.pan, -1, 1), loop: row.loop === true, solo: row.solo === true
    });
  };
  add("music", { start_ms: preset.music_start_ms, gain_db: preset.music_gain_db,
    fade_in_ms: preset.music_fade_in_ms, fade_out_ms: preset.music_fade_out_ms,
    pan: preset.music_pan, loop: preset.music_loop, mute: preset.music_mute, solo: preset.music_solo }, preset.music_enabled === true);
  for (const row of musicRows.slice(0, 3))
    add(String(row?.id || ""), row, row?.enabled !== false);
  add("voiceover", { start_ms: preset.voiceover_start_ms, gain_db: preset.voiceover_gain_db,
    fade_in_ms: preset.voiceover_fade_in_ms, fade_out_ms: preset.voiceover_fade_out_ms,
    pan: preset.voiceover_pan, mute: preset.voiceover_mute, solo: preset.voiceover_solo }, preset.voiceover_enabled === true, "voice");
  for (const row of voiceRows.slice(0, 3))
    add(String(row?.id || ""), row, row?.enabled !== false, "voice");
  for (const row of sfxRows.slice(0, 8))
    add(String(row?.id || ""), row, row?.enabled === true, "sfx");
  const solo = tracks.filter(track => track.solo);
  const hasSourceSolo = preset.source_audio_solo === true || sourceRows.some(row => row?.enabled !== false && row?.mute !== true && row?.solo === true);
  const seen = new Set();
  for (const track of tracks) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(track.key) || seen.has(track.key))
      throw rendererError("An enabled audio track has a missing or duplicate identifier", "INVALID_RENDER_AUDIO_TRACK");
    seen.add(track.key);
  }
  return hasSourceSolo ? solo : solo.length ? solo : tracks;
}

function audioFilter(track, inputLabel, durationSeconds, clipTimelineStartMs) {
  const trackEndMs = clipTimelineStartMs + durationSeconds * 1000;
  if (track.startMs >= trackEndMs) return null;
  const delayMs = Math.max(0, track.startMs - clipTimelineStartMs);
  const trimStart = Math.max(0, clipTimelineStartMs - track.startMs) / 1000;
  const availableSeconds = Math.max(0.001, durationSeconds - delayMs / 1000);
  const fadeIn = Math.min(track.fadeInMs / 1000, availableSeconds);
  const fadeOut = Math.min(track.fadeOutMs / 1000, availableSeconds);
  const gain = Math.pow(10, track.gainDb / 20).toFixed(6);
  const left = (track.pan <= 0 ? 1 : 1 - track.pan).toFixed(4);
  const right = (track.pan >= 0 ? 1 : 1 + track.pan).toFixed(4);
  const filters = [
    `atrim=start=${trimStart.toFixed(3)}:duration=${availableSeconds.toFixed(3)}`,
    "asetpts=PTS-STARTPTS", "aformat=sample_rates=48000:channel_layouts=stereo",
    `volume=${gain}`, `pan=stereo|c0=${left}*c0|c1=${right}*c1`
  ];
  if (delayMs > 0) filters.push(`adelay=${delayMs}|${delayMs}`);
  if (fadeIn > 0) filters.push(`afade=t=in:st=${(delayMs / 1000).toFixed(3)}:d=${fadeIn.toFixed(3)}`);
  if (fadeOut > 0) filters.push(`afade=t=out:st=${Math.max(delayMs / 1000, durationSeconds - fadeOut).toFixed(3)}:d=${fadeOut.toFixed(3)}`);
  filters.push(`apad=whole_dur=${durationSeconds.toFixed(3)}`, `atrim=duration=${durationSeconds.toFixed(3)}`);
  return `[${inputLabel}]${filters.join(",")}[_audio_mix]`;
}

function buildClipArgs(manifest, clip, outputPath, clipTimelineStartMs = 0) {
  const { width, height } = outputDimensions(manifest.format);
  const duration = (clip.end - clip.start) / 1000;
  const args = ["-hide_banner", "-nostdin", "-n", "-ss", seconds(clip.start), "-t", seconds(clip.end - clip.start), "-i", manifest.source];
  const preset = manifest.preset || {};
  const tracks = activeAudioTracks(preset);
  const bindings = new Map();
  for (const track of tracks) {
    const source = manifest.audioSources.get(track.key);
    if (!source) throw rendererError(`A local audio file must be selected for track ${track.key}`, "RENDER_AUDIO_SOURCE_REQUIRED");
    bindings.set(track.key, { track, source });
  }
  let nextInput = 1;
  for (const { track, source } of bindings.values()) {
    if (track.loop) args.push("-stream_loop", "-1");
    args.push("-i", source);
    track.inputIndex = nextInput++;
  }
  const filters = [];
  const audioLabels = [];
  const sourceTrackRows = Array.isArray(preset.source_tracks) ? preset.source_tracks.slice(0, 8) : [];
  const sourceEnabled = sourceTrackRows.filter(row => row?.enabled !== false && row?.mute !== true);
  const sourceSolo = preset.source_audio_solo === true || sourceEnabled.some(row => row.solo === true);
  const anySolo = sourceSolo || preset.music_solo === true || preset.voiceover_solo === true ||
    [ ...(Array.isArray(preset.music_tracks) ? preset.music_tracks : []), ...(Array.isArray(preset.voice_tracks) ? preset.voice_tracks : []), ...(Array.isArray(preset.sfx_tracks) ? preset.sfx_tracks : []) ].some(row => row?.enabled !== false && row?.mute !== true && row?.solo === true);
  const selectedSourceTracks = sourceSolo ? sourceEnabled.filter(row => row.solo === true) : sourceEnabled;
  const sourceAudioMuted = preset.source_audio_mute === true || (anySolo && !sourceSolo) || (selectedSourceTracks.length === 0 && sourceTrackRows.length > 0);
  if (!sourceAudioMuted && Number(manifest.source_audio_stream_count ?? 1) > 0) {
    const sourceRows = selectedSourceTracks.length ? selectedSourceTracks : [{ stream_index: 0, gain_db: preset.source_audio_gain_db, pan: preset.source_audio_pan, enabled: true }];
    for (const [index, row] of sourceRows.entries()) {
      const stream = Math.max(0, Math.min(7, Math.floor(finiteRange(row.stream_index, 0, 7))));
      const label = `source_${index}`;
      const gain = Math.pow(10, dbGain(Number(row.gain_db || 0) + Number(clip.audio_gain_db || 0)) / 20).toFixed(6);
      const pan = finiteRange(row.pan, -1, 1);
      const left = (pan <= 0 ? 1 : 1 - pan).toFixed(4), right = (pan >= 0 ? 1 : 1 + pan).toFixed(4);
      if (stream >= Number(manifest.source_audio_stream_count ?? 1)) throw rendererError("A selected source audio track is not present in the chosen video", "SOURCE_AUDIO_TRACK_MISSING");
      const fadeIn = Math.min(finiteRange(clip.audio_fade_in_ms, 0, 10_000) / 1000, duration);
      const fadeOut = Math.min(finiteRange(clip.audio_fade_out_ms, 0, 10_000) / 1000, duration);
      const fades = `${fadeIn ? `,afade=t=in:st=0:d=${fadeIn.toFixed(3)}` : ""}${fadeOut ? `,afade=t=out:st=${Math.max(0, duration - fadeOut).toFixed(3)}:d=${fadeOut.toFixed(3)}` : ""}`;
      filters.push(`[0:a:${stream}]aformat=sample_rates=48000:channel_layouts=stereo,volume=${gain},pan=stereo|c0=${left}*c0|c1=${right}*c1${fades},apad=whole_dur=${duration.toFixed(3)},atrim=duration=${duration.toFixed(3)}[${label}]`);
      audioLabels.push(`[${label}]`);
    }
  }
  for (const { track } of bindings.values()) {
    const label = `audio_${track.inputIndex}`;
    const filter = audioFilter(track, `${track.inputIndex}:a:0`, duration, clipTimelineStartMs);
    if (filter) {
      filters.push(filter.replace(/\[[^\]]+_mix\]$/, `[${label}]`));
      audioLabels.push(`[${label}]`);
    }
  }
  const fps = Math.round(finiteRange(preset.fps, 24, 60, 30));
  const quality = String(preset.quality || "high");
  const crf = ({ low: "30", medium: "26", standard: "26", high: "20", ultra: "16" })[quality] || "20";
  const filtersForVideo = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,fps=${fps}`;
  args.push("-map", "0:v:0?", "-vf", filtersForVideo);
  if (audioLabels.length) {
    filters.push(`${audioLabels.join("")}amix=inputs=${audioLabels.length}:duration=longest:normalize=0,alimiter=limit=0.95${preset.audio_normalize === true ? ",loudnorm=I=-16:LRA=11:TP=-1.5" : ""}[aout]`);
    args.push("-filter_complex", filters.join(";"), "-map", "[aout]");
  } else {
    args.push("-f", "lavfi", "-t", duration.toFixed(3), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000", "-map", `${nextInput}:a:0`);
  }
  return [...args, "-c:v", "libx264", "-preset", quality === "ultra" ? "slow" : "veryfast", "-crf", crf,
    "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", `${Math.round(finiteRange(preset.audio_bitrate_kbps, 64, 320, 160))}k`,
    "-movflags", "+faststart", "-progress", "pipe:1", "-nostats", outputPath];
}

function buildRenderPlan(manifest) {
  const checked = validateManifest(manifest);
  let timelineStartMs = 0;
  return checked.clips.map(clip => {
    const name = `${checked.prefix}-${String(clip.index + 1).padStart(3, "0")}.mp4`;
    const output = path.join(checked.outputDirectory, name);
    const item = { clip: clip.index, timelineStartMs, output, args: buildClipArgs(checked, clip, output, timelineStartMs) };
    timelineStartMs += clip.end - clip.start;
    return item;
  });
}

function buildReelArgs(segmentPaths, durations, manifest, outputPath) {
  if (!Array.isArray(segmentPaths) || segmentPaths.length < 1 || segmentPaths.length !== durations.length)
    throw rendererError("A reel requires matching rendered clips and durations", "INVALID_REEL_INPUT");
  const preset = manifest.export_preset || {};
  const transition = String(preset.transition || "cut");
  const duration = Math.max(0.1, Math.min(1.5, finiteRange(preset.transition_ms, 100, 1500, 350) / 1000));
  const fps = Math.round(finiteRange(preset.fps, 24, 60, 30));
  const graph = [];
  const args = ["-hide_banner", "-nostdin", "-n"];
  for (const mediaPath of segmentPaths) args.push("-i", absolutePath(mediaPath, "rendered_clip_path"));
  for (let index = 0; index < segmentPaths.length; index += 1) {
    graph.push(`[${index}:v:0]settb=AVTB,setpts=PTS-STARTPTS,fps=${fps},format=yuv420p[v${index}]`);
    graph.push(`[${index}:a:0]asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo[a${index}]`);
  }
  let currentVideo = "[v0]", currentAudio = "[a0]";
  let currentDuration = Number(durations[0]);
  for (let index = 1; index < segmentPaths.length; index += 1) {
    const videoLabel = `vjoin${index}`, audioLabel = `ajoin${index}`;
    if (transition === "cut") {
      graph.push(`${currentVideo}[v${index}]concat=n=2:v=1:a=0[${videoLabel}]`);
      graph.push(`${currentAudio}[a${index}]concat=n=2:v=0:a=1[${audioLabel}]`);
      currentDuration += Number(durations[index]);
    } else {
      const fadeSeconds = Math.min(duration, Math.max(0.1, Number(durations[index]) - 0.05), Math.max(0.1, currentDuration - 0.05));
      const offset = Math.max(0, currentDuration - fadeSeconds);
      graph.push(`${currentVideo}[v${index}]xfade=transition=${transition}:duration=${fadeSeconds.toFixed(3)}:offset=${offset.toFixed(3)}[${videoLabel}]`);
      graph.push(`${currentAudio}[a${index}]acrossfade=d=${fadeSeconds.toFixed(3)}:c1=tri:c2=tri[${audioLabel}]`);
      currentDuration += Number(durations[index]) - fadeSeconds;
    }
    currentVideo = `[${videoLabel}]`;
    currentAudio = `[${audioLabel}]`;
  }
  const quality = String(preset.quality || "high");
  const crf = ({ low: "30", medium: "26", standard: "26", high: "20", ultra: "16" })[quality] || "20";
  const bitrate = Math.round(finiteRange(preset.audio_bitrate_kbps, 64, 320, 160));
  args.push("-filter_complex", graph.join(";"), "-map", currentVideo, "-map", currentAudio,
    "-c:v", "libx264", "-preset", quality === "ultra" ? "slow" : "veryfast", "-crf", crf,
    "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", `${bitrate}k`, "-movflags", "+faststart",
    "-progress", "pipe:1", "-nostats", outputPath);
  return args;
}

async function availableOutputPath(outputPath) {
  const extension = path.extname(outputPath), stem = outputPath.slice(0, -extension.length);
  for (let suffix = 1; suffix <= 999; suffix += 1) {
    const candidate = suffix === 1 ? outputPath : `${stem}-${suffix}${extension}`;
    try { await fs.access(candidate); }
    catch (error) { if (error.code === "ENOENT") return candidate; throw error; }
  }
  throw rendererError("No unused output filename is available", "RENDER_OUTPUT_NAME_EXHAUSTED");
}

async function runProcess(executable, args, { timeoutMs = 30 * 60 * 1000, signal, onProgress, cwd } = {}) {
  const timeout = Math.max(1_000, Math.min(MAX_TIMEOUT_MS, Number(timeoutMs) || MAX_TIMEOUT_MS));
  return await new Promise((resolve, reject) => {
    const child = spawn(executable, args, { shell: false, windowsHide: true, stdio: ["ignore", onProgress ? "pipe" : "ignore", "pipe"], cwd });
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
    child.on("close", code => code === 0 ? finish(null, { code: 0, stderr }) : finish(rendererError(`FFmpeg exited with code ${code}${stderr ? `: ${stderr.slice(-1600)}` : ""}`, "RENDER_PROCESS_FAILED")));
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
  if (manifest?.render_timeline) {
    const timeline = validateTimeline(manifest.render_timeline);
    const directory = absolutePath(manifest.output_directory, "output_directory");
    const prefix = String(manifest.output_prefix || "cfs-timeline");
    if (!SAFE_NAME.test(prefix)) throw rendererError("Invalid output name", "INVALID_RENDER_OUTPUT_NAME");
    const bindings = new Map(), audioPresent = new Set(), textFiles = new Map();
    for (const item of manifest.timeline_sources || []) {
      if (!object(item) || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.key) || bindings.has(item.key))
        throw rendererError("Invalid local timeline binding", "INVALID_RENDER_TIMELINE_SOURCE");
      const file = absolutePath(item.source_path, "timeline_source_path");
      if (!(await fs.stat(file)).isFile()) throw rendererError("Invalid local media", "INVALID_RENDER_TIMELINE_SOURCE");
      bindings.set(item.key, file);
    }
    for (const row of timeline.video) {
      const file = bindings.get(row.source_key);
      if (!file) throw rendererError("Local video selection required", "RENDER_TIMELINE_SOURCE_REQUIRED");
      const probe = await probeMedia(file, { ffprobePath, timeoutMs, signal });
      if (!probe.streams?.some(s => s.codec_type === "video")) throw rendererError("Video stream missing", "SOURCE_VIDEO_STREAM_MISSING");
      if (row.audio_enabled && !probe.streams.some(s => s.codec_type === "audio")) throw rendererError("Requested source audio is missing", "SOURCE_AUDIO_TRACK_MISSING");
      const duration = Number(probe.format?.duration);
      if (Number.isFinite(duration) && row.in_ms + row.end_ms - row.start_ms > duration * 1000 + 50)
        throw rendererError("Video range exceeds source duration", "RENDER_TIMELINE_RANGE_INVALID");
      if (probe.streams.some(s => s.codec_type === "audio")) audioPresent.add(row.source_key);
    }
    for (const row of timeline.overlays.filter(r => r.kind !== "text")) {
      const file = bindings.get(row.source_key);
      if (!file || !/\.(png|jpe?g|webp)$/i.test(file)) throw rendererError("Select a local raster image", "RENDER_TIMELINE_IMAGE_REQUIRED");
    }
    for (const row of timeline.audio) {
      const file = bindings.get(row.source_key);
      if (!file || !(await probeMedia(file, { ffprobePath, timeoutMs, signal })).streams?.some(s => s.codec_type === "audio"))
        throw rendererError("Audio stream missing", "SOURCE_AUDIO_TRACK_MISSING");
    }
    await fs.mkdir(directory, { recursive:true });
    const output = await availableOutputPath(path.join(directory, prefix + "-timeline.mp4"));
    const temp = await fs.mkdtemp(path.join(require("node:os").tmpdir(), "cfs-timeline-"));
    try {
      for (const [index, row] of timeline.overlays.entries()) {
        if (row.kind !== "text") continue;
        const file = path.join(temp, "text-" + index + ".txt");
        await fs.writeFile(file, row.text, "utf8");
        textFiles.set(row.text, path.basename(file));
      }
      const fonts = [process.env.CFS_RENDER_FONT_PATH, "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"].filter(Boolean);
      let fontFile;
      for (const font of fonts) if (path.isAbsolute(font) && (await fs.stat(font).catch(() => null))?.isFile()) { fontFile = font; break; }
      if (textFiles.size && !fontFile) throw rendererError("A local font is required", "RENDER_FONT_REQUIRED");
      if (textFiles.size) {
        await fs.copyFile(fontFile, path.join(temp, "font.ttf"));
        fontFile = "font.ttf";
      }
      const args = buildTimelineArgs(timeline, { ...outputDimensions(manifest.format), fps:Math.round(finiteRange(manifest.export_preset?.fps,24,60,30)),
        bindings, audioPresent, textFiles, fontFile, output });
      const emit = data => { try { onProgress?.(data); } catch {} };
      emit({ phase:"starting", percent:0 });
      await runProcess(executable, args, { timeoutMs, signal, cwd:temp, onProgress:p => {
        const us = Number(p.out_time_us ?? p.out_time_ms ?? 0);
        emit({ phase:"rendering", percent:Math.min(99, Math.max(0, Math.floor(us / (timeline.duration_ms * 10)))) });
      } });
      const verified = validateWithFfprobe ? await validateRenderedOutput(output, { ffprobePath, timeoutMs, signal }) : { bytes:(await fs.stat(output)).size };
      emit({ phase:"complete", percent:100 });
      return { ok:true, renderer:"ffmpeg-local", outputs:[{ clip:"timeline", path:output, ...verified }] };
    } finally { await fs.rm(temp, { recursive:true, force:true }); }
  }
  const checked = validateManifest(manifest);
  await fs.access(checked.source);
  await fs.mkdir(checked.outputDirectory, { recursive: true });
  let audioStreamCount = Number.isSafeInteger(manifest.source_audio_stream_count) ? manifest.source_audio_stream_count : 1;
  if (validateWithFfprobe) {
    const sourceProbe = await probeMedia(checked.source, { ffprobePath, timeoutMs, signal });
    if (!sourceProbe.streams?.some(stream => stream.codec_type === "video")) throw rendererError("The selected source contains no video stream", "SOURCE_VIDEO_STREAM_MISSING");
    audioStreamCount = sourceProbe.streams.filter(stream => stream.codec_type === "audio").length;
  }
  const plan = buildRenderPlan({ ...manifest, source_audio_stream_count: audioStreamCount });
  const outputs = [];
  const emit = progress => { try { onProgress?.(progress); } catch { /* progress observers cannot fail a render */ } };
  emit({ phase: "starting", clip_index: 0, clip_count: plan.length, percent: 0 });
  for (const item of plan) {
    item.output = await availableOutputPath(item.output);
    item.args[item.args.length - 1] = item.output;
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
  if (checked.mode === "reel" || checked.mode === "both") {
    const reelPath = await availableOutputPath(path.join(checked.outputDirectory, `${checked.prefix}-reel.mp4`));
    const reelArgs = buildReelArgs(outputs.map(row => row.path), outputs.map(row => Number(row.probe?.format?.duration) || 0), manifest, reelPath);
    emit({ phase: "assembling", clip_index: plan.length, clip_count: plan.length, percent: 95 });
    await runProcess(executable, reelArgs, { timeoutMs, signal, onProgress: progress => {
      const outputUs = Number(progress.out_time_us ?? progress.out_time_ms ?? 0);
      const fraction = Math.max(0, Math.min(1, outputUs / 1_000_000 / Math.max(0.001, outputs.reduce((total, row) => total + (Number(row.probe?.format?.duration) || 0), 0))));
      emit({ phase: "assembling", clip_index: plan.length, clip_count: plan.length, percent: 95 + Math.floor(fraction * 4) });
    } });
    const checkedReel = validateWithFfprobe
      ? await validateRenderedOutput(reelPath, { ffprobePath, timeoutMs, signal })
      : { bytes: (await fs.stat(reelPath)).size };
    const reel = { clip: "reel", path: reelPath, bytes: checkedReel.bytes, ...(checkedReel.probe ? { probe: checkedReel.probe } : {}) };
    if (checked.mode === "reel") {
      await Promise.all(outputs.map(output => fs.rm(output.path, { force: true })));
      outputs.splice(0, outputs.length, reel);
    } else outputs.push(reel);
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
  MAX_CLIPS, AUDIO_FORMATS, buildClipArgs, buildRenderPlan, buildReelArgs, activeAudioTracks, validateManifest, ffmpegExecutable, ffprobeExecutable,
  probeMedia, validateRenderedOutput, renderNative, validateAudioManifest, buildAudioExportArgs,
  validateRenderedAudioOutput, renderAudioNative
};

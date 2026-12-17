"use strict";

const KEY = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_MS = 600000;
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const key = value => typeof value === "string" && KEY.test(value);
const rect = r => r && integer(r.x, 0, 9999) && integer(r.y, 0, 9999) &&
  integer(r.width, 1, 10000 - r.x) && integer(r.height, 1, 10000 - r.y);
const geometry = r => ({ x: r.x, y: r.y, width: r.width, height: r.height });
function validateTimeline(t) {
  if (!t || t.version !== 1 || !integer(t.duration_ms, 1, MAX_MS) ||
      !Array.isArray(t.video) || !t.video.length || t.video.length > 8 ||
      !Array.isArray(t.overlays) || t.overlays.length > 16 ||
      !Array.isArray(t.audio) || t.audio.length > 16) throw new Error("INVALID_RENDER_TIMELINE");
  const timing = r => r && integer(r.start_ms, 0, t.duration_ms - 1) &&
    integer(r.end_ms, r.start_ms + 1, t.duration_ms);
  const layer = r => integer(r.layer, 0, 100) && typeof r.opacity === "number" &&
    Number.isFinite(r.opacity) && r.opacity >= 0 && r.opacity <= 1;
  const source = r => key(r.source_key) && integer(r.in_ms, 0, MAX_MS) &&
    r.in_ms + r.end_ms - r.start_ms <= MAX_MS;
  const gain = r => typeof r.gain_db === "number" && Number.isFinite(r.gain_db) && r.gain_db >= -60 && r.gain_db <= 18;
  if (t.video.some(r => !timing(r) || !source(r) || !rect(r.rect) || !layer(r) ||
      (r.audio_enabled !== undefined && typeof r.audio_enabled !== "boolean")) ||
      t.overlays.some(r => !timing(r) || !rect(r.rect) || !layer(r) ||
        !["image", "text", "scene", "widget"].includes(r.kind) ||
        (r.kind === "text" ? typeof r.text !== "string" || !r.text.trim() || r.text.length > 500 ||
          !/^#[0-9a-f]{6}$/i.test(r.color) || !integer(r.font_size, 8, 180) : !key(r.source_key))) ||
      t.audio.some(r => !timing(r) || !source(r) || !gain(r))) throw new Error("INVALID_RENDER_TIMELINE");
  const mediaTypes = new Map();
  for (const [rows, type] of [[t.video,"video"],[t.overlays.filter(r => r.kind !== "text"),"raster"],[t.audio,"audio"]]) {
    for (const row of rows) {
      if (mediaTypes.has(row.source_key) && mediaTypes.get(row.source_key) !== type) throw new Error("INVALID_RENDER_TIMELINE");
      mediaTypes.set(row.source_key,type);
    }
  }
  const common = r => ({ start_ms:r.start_ms, end_ms:r.end_ms });
  const visual = r => ({ ...common(r), rect:geometry(r.rect), layer:r.layer, opacity:r.opacity });
  return { version:1, duration_ms:t.duration_ms,
    video:t.video.map(r => ({ ...visual(r), source_key:r.source_key, in_ms:r.in_ms, audio_enabled:r.audio_enabled === true })),
    overlays:t.overlays.map(r => ({ ...visual(r), kind:r.kind, ...(r.kind === "text"
      ? { text:r.text, color:r.color, font_size:r.font_size } : { source_key:r.source_key }) })),
    audio:t.audio.map(r => ({ ...common(r), source_key:r.source_key, in_ms:r.in_ms, gain_db:r.gain_db })) };
}
const filterPath = value => value.split(String.fromCharCode(92)).join("/").replace(/:/g, String.fromCharCode(92,92) + ":").replace(/'/g, String.fromCharCode(92,92) + "'");
function buildTimelineArgs(t, { width, height, fps, bindings, audioPresent, textFiles, fontFile, output }) {
  t = validateTimeline(t);
  const args = ["-hide_banner", "-nostdin", "-n", "-filter_complex_threads", "1",
    "-f", "lavfi", "-i", `color=c=black:s=${width}x${height}:r=${fps}:d=${t.duration_ms/1000}`];
  const graph = ["[0:v]format=rgba[base0]"];
  let input = 1, current = "base0", step = 0;
  const layers = [...t.video.map(r => ({ ...r, kind:"video" })), ...t.overlays].sort((a,b) => a.layer-b.layer);
  const binding = id => {
    const p = bindings.get(id);
    if (!p) throw Object.assign(new Error("Local media selection required: " + id), { code:"RENDER_TIMELINE_SOURCE_REQUIRED" });
    return p;
  };
  const enabled = r => `between(t,${r.start_ms/1000},${r.end_ms/1000})`;
  const audioLabels = [];
  for (const r of layers) {
    const x = Math.floor(r.rect.x * width / 10000), y = Math.floor(r.rect.y * height / 10000);
    const w = Math.max(2, Math.floor(r.rect.width * width / 10000 / 2) * 2);
    const h = Math.max(2, Math.floor(r.rect.height * height / 10000 / 2) * 2);
    const next = `base${++step}`;
    if (r.kind === "text") {
      const file = textFiles.get(r);
      // textFiles are indexed by overlay position, since validation creates fresh objects.
      const textFile = file || textFiles.get(r.text);
      if (!textFile) throw new Error("RENDER_TEXT_FILE_REQUIRED");
      const font = fontFile ? `fontfile='${filterPath(fontFile)}':` : "";
      graph.push(`[${current}]drawtext=${font}textfile='${filterPath(textFile)}':expansion=none:fontsize=${r.font_size}:fontcolor=0x${r.color.slice(1)}@${r.opacity}:x=${x}:y=${y}:enable='${enabled(r)}'[${next}]`);
    } else {
      const index = input++;
      if (r.kind === "video") args.push("-i", binding(r.source_key));
      else args.push("-loop", "1", "-i", binding(r.source_key));
      const dur = (r.end_ms-r.start_ms)/1000, start = r.start_ms/1000;
      const trim = r.kind === "video" ? `trim=start=${r.in_ms/1000}:duration=${dur},` : "";
      graph.push(`[${index}:v]${trim}setpts=PTS-STARTPTS+${start}/TB,scale=${w}:${h}:force_original_aspect_ratio=decrease,format=rgba,colorchannelmixer=aa=${r.opacity}[layer${step}]`);
      graph.push(`[${current}][layer${step}]overlay=x=${x}:y=${y}:eof_action=pass:repeatlast=0:enable='${enabled(r)}'[${next}]`);
      if (r.kind === "video" && r.audio_enabled && audioPresent.has(r.source_key)) {
        const label = `aud${audioLabels.length}`;
        graph.push(`[${index}:a:0]atrim=start=${r.in_ms/1000}:duration=${dur},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,adelay=${r.start_ms}|${r.start_ms}[${label}]`);
        audioLabels.push(`[${label}]`);
      }
    }
    current = next;
  }
  for (const r of t.audio) {
    const index = input++, label = `aud${audioLabels.length}`;
    args.push("-i", binding(r.source_key));
    graph.push(`[${index}:a:0]atrim=start=${r.in_ms/1000}:duration=${(r.end_ms-r.start_ms)/1000},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${r.gain_db}dB,adelay=${r.start_ms}|${r.start_ms}[${label}]`);
    audioLabels.push(`[${label}]`);
  }
  graph.push(`[${current}]format=yuv420p[vout]`);
  if (audioLabels.length) graph.push(`${audioLabels.join("")}amix=inputs=${audioLabels.length}:duration=longest:normalize=0,alimiter=limit=0.95[aout]`);
  else graph.push("anullsrc=channel_layout=stereo:sample_rate=48000[aout]");
  args.push("-filter_complex", graph.join(";"), "-map", "[vout]", "-map", "[aout]", "-t", String(t.duration_ms/1000),
    "-r", String(fps), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-progress", "pipe:1", "-nostats", output);
  return args;
}
module.exports = { validateTimeline, buildTimelineArgs };

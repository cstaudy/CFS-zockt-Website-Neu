import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { tmpdir } from "node:os";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { mediaUploadsEnabled, uploadStorage } from "./upload-storage.js";
import { storeUploadWithRecord } from "./upload-write.js";
import { registerAssetWithinQuota } from "./asset-quota.js";
import { registerMediaWithinQuota } from "./media-quota.js";
import { mediaProcessTimeoutMs, runMediaProcess } from "./publisher-pipeline.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VIDEO_PROFILES = Object.freeze({
  landscape: { width: 1920, height: 1080 },
  vertical: { width: 1080, height: 1920 }
});
const OUTPUTS = new Set(["video_landscape", "video_vertical", "audio_mp3", "audio_wav"]);
const safeName = value => String(value || "CFS-Konvertierung").replace(/[^a-z0-9._-]/gi, "-").slice(0, 100) || "CFS-Konvertierung";
const fail = (error, status = 400) => ({ error, status });

export function normalizeMediaConversion(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("INVALID_MEDIA_CONVERSION");
  const sourceKind = String(input.source_kind || "");
  const sourceId = String(input.source_id || "");
  const output = String(input.output || "");
  if (!["media", "asset"].includes(sourceKind) || !UUID.test(sourceId) || !OUTPUTS.has(output)) return fail("INVALID_MEDIA_CONVERSION");
  return { source_kind: sourceKind, source_id: sourceId, output, name: safeName(input.name) };
}

function outputSpec(output) {
  if (output === "video_landscape" || output === "video_vertical") {
    const profile = VIDEO_PROFILES[output === "video_vertical" ? "vertical" : "landscape"];
    return { kind: "video", mime: "video/mp4", extension: ".mp4", profile };
  }
  return output === "audio_wav"
    ? { kind: "audio", mime: "audio/wav", extension: ".wav" }
    : { kind: "audio", mime: "audio/mpeg", extension: ".mp3" };
}

export function buildMediaConversionArgs({ inputPath, outputPath, output }) {
  const spec = outputSpec(output);
  if (spec.kind === "video") {
    const { width, height } = spec.profile;
    return ["-hide_banner", "-nostdin", "-y", "-i", inputPath, "-vf", `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`, "-map", "0:v:0?", "-map", "0:a:0?", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", "-progress", "pipe:1", outputPath];
  }
  return ["-hide_banner", "-nostdin", "-y", "-i", inputPath, "-vn", "-map", "0:a:0", "-c:a", spec.mime === "audio/wav" ? "pcm_s16le" : "libmp3lame", ...(spec.mime === "audio/wav" ? [] : ["-b:a", "192k"]), "-progress", "pipe:1", outputPath];
}

async function findSource(pool, accountId, normalized) {
  if (normalized.source_kind === "media") {
    return (await pool.query("select id,name,mime_type,storage_path,duration_ms from user_media where id=$1 and account_id=$2 and folder in ('videos','clips')", [normalized.source_id, accountId])).rows[0] || null;
  }
  return (await pool.query("select id,name,media_type,mime_type,storage_path from creator_assets where id=$1 and account_id=$2", [normalized.source_id, accountId])).rows[0] || null;
}

function mediaView(row) {
  return { id: row.id, folder: row.folder, name: row.name, mime_type: row.mime_type, size: Number(row.size_bytes), duration_ms: row.duration_ms, metadata: row.metadata || {}, url: `/assets/uploads/${row.storage_path}`, created_at: row.created_at, updated_at: row.updated_at };
}

function assetView(row) {
  return { id: row.id, name: row.name, media_type: row.media_type, mime_type: row.mime_type, size: Number(row.size_bytes), category: row.category, url: `/assets/uploads/${row.storage_path}`, created_at: row.created_at };
}

function ffmpegPath() { return process.env.CFS_FFMPEG_PATH || null; }
function ffprobePath() { return process.env.CFS_FFPROBE_PATH || null; }

export async function convertMedia(req, body) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  if (!mediaUploadsEnabled) return fail("MEDIA_UPLOADS_DISABLED", 503);
  const normalized = normalizeMediaConversion(body);
  if (normalized.error) return normalized;
  if (!ffmpegPath() || !ffprobePath()) return fail("FFMPEG_NOT_CONFIGURED", 503);
  const pool = getPool();
  const source = await findSource(pool, account.id, normalized);
  if (!source || typeof source.storage_path !== "string") return fail("MEDIA_SOURCE_NOT_FOUND", 404);
  const spec = outputSpec(normalized.output);
  const outputStorage = `${account.id}-${randomUUID()}${spec.extension}`;
  let workDirectory = null;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  req.once?.("aborted", onAbort);
  try {
    let sourceObject;
    try { sourceObject = await uploadStorage.get(source.storage_path); }
    catch (error) { if (error?.status === 404 || error?.code === "ENOENT") return fail("MEDIA_SOURCE_NOT_FOUND", 404); throw error; }
    workDirectory = await mkdtemp(join(tmpdir(), "cfs-media-converter-"));
    const inputPath = join(workDirectory, `input${extname(source.storage_path).toLowerCase() || ".bin"}`);
    const outputPath = join(workDirectory, `output${spec.extension}`);
    await writeFile(inputPath, sourceObject.bytes, { flag: "wx", mode: 0o600 });
    await runMediaProcess(ffmpegPath(), buildMediaConversionArgs({ inputPath, outputPath, output: normalized.output }), undefined, mediaProcessTimeoutMs(), { signal: controller.signal });
    const probe = await runMediaProcess(ffprobePath(), ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", outputPath], undefined, mediaProcessTimeoutMs(), { signal: controller.signal });
    const parsed = JSON.parse(probe.stdout || "{}");
    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    if (spec.kind === "video") {
      const video = streams.find(item => item.codec_type === "video");
      if (!video || Number(video.width) !== spec.profile.width || Number(video.height) !== spec.profile.height) return fail("MEDIA_CONVERSION_VERIFICATION_FAILED", 503);
      const durationMs = Math.max(0, Math.round(Number(parsed.format?.duration || 0) * 1000));
      const info = await stat(outputPath);
      const bytes = await readFile(outputPath);
      const row = (await storeUploadWithRecord(outputStorage, bytes, (objectKey, transaction) => registerMediaWithinQuota(pool, account.id, { folder: "videos", name: `${normalized.name}${extname(normalized.name) ? "" : "-"}${spec.profile.width}x${spec.profile.height}.mp4`, mime: spec.mime, size: info.size, stored: objectKey, durationMs, metadata: JSON.stringify({ source: "cfs_media_converter", output: normalized.output, processor: "ffmpeg", verified: true }), client: transaction.client, uploadObjectWriteId: transaction.uploadObjectWriteId }), { contentType: spec.mime, pool, accountId: account.id, targetKind: "media", folder: "videos" })).rows[0];
      return { ok: true, processor: "ffmpeg", output: normalized.output, media: mediaView(row), progress: 100 };
    }
    const audio = streams.find(item => item.codec_type === "audio");
    if (!audio) return fail("MEDIA_CONVERSION_VERIFICATION_FAILED", 503);
    const info = await stat(outputPath);
    const bytes = await readFile(outputPath);
    const row = (await storeUploadWithRecord(outputStorage, bytes, (objectKey, transaction) => registerAssetWithinQuota(pool, account.id, { name: `${normalized.name}${spec.extension}`, mediaType: "audio", category: "audio", mime: spec.mime, size: info.size, stored: objectKey, client: transaction.client, uploadObjectWriteId: transaction.uploadObjectWriteId }), { contentType: spec.mime, pool, accountId: account.id, targetKind: "asset" })).rows[0];
    return { ok: true, processor: "ffmpeg", output: normalized.output, asset: assetView(row), progress: 100 };
  } catch (error) {
    return fail(error?.code === "MEDIA_PROCESSOR_CANCELED" ? "MEDIA_CONVERSION_CANCELED" : error?.code || "MEDIA_CONVERSION_FAILED", error?.code === "MEDIA_PROCESSOR_CANCELED" ? 499 : 503);
  } finally {
    req.removeListener?.("aborted", onAbort);
    if (workDirectory) await rm(workDirectory, { recursive: true, force: true }).catch(error => console.error("media_converter_cleanup_failed", error.code || "UNKNOWN"));
  }
}

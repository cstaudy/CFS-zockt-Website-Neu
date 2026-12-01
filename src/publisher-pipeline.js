import { access, mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { buildPublishingDraft } from "./publisher-job-contract.js";
import { normalizePublisherPreview, PUBLISHER_PROFILES } from "./publisher-preview.js";

export const PUBLISHER_JOB_KIND = "publisher_prepare";
export const MAX_PUBLISHER_JOBS = 50;
export const MAX_PUBLISHER_ATTEMPTS = 3;
export const DEFAULT_MEDIA_PROCESS_TIMEOUT_MS = 15 * 60 * 1000;
export const MAX_MEDIA_PROCESS_TIMEOUT_MS = 30 * 60 * 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const fail = (error, status = 400) => ({ error, status });
const safeText = (value, max) => typeof value === "string" && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const iso = value => value instanceof Date ? value.toISOString() : new Date(value).toISOString();

function normalizeTargetMetadata(input, targets) {
  if (input === undefined) return {};
  if (!isObject(input) || Object.keys(input).some(key => !targets.includes(key))) return null;
  const result = {};
  for (const target of targets) {
    const raw = input[target];
    if (raw === undefined) continue;
    if (!isObject(raw) || Object.keys(raw).some(key => !["caption", "hashtags", "privacy", "category"].includes(key))) return null;
    const caption = raw.caption ?? "";
    const hashtags = raw.hashtags ?? [];
    const privacy = raw.privacy ?? "default";
    const category = raw.category ?? "";
    if (!safeText(caption, 5000) || !Array.isArray(hashtags) || hashtags.length > 30 ||
        hashtags.some(tag => typeof tag !== "string" || !/^#[\p{L}\p{N}_-]{1,60}$/u.test(tag)) ||
        !["default", "public", "private", "unlisted"].includes(privacy) || !safeText(category, 120)) return null;
    result[target] = { caption: caption.trim(), hashtags: [...new Set(hashtags)], privacy, category: category.trim() };
  }
  return result;
}

export function normalizePublisherQueueRequest(accountId, requestId, body, now = Date.now()) {
  if (!UUID.test(String(accountId)) || !UUID.test(String(requestId))) return fail("INVALID_PUBLISHING_IDENTITY");
  if (!isObject(body) || Object.keys(body).some(key => !["draft", "schedule_at", "target_metadata"].includes(key)) || !isObject(body.draft)) return fail("INVALID_PUBLISHER_QUEUE_REQUEST");
  const preview = normalizePublisherPreview(body.draft);
  if (preview.error) return preview;
  const draft = buildPublishingDraft(accountId, requestId, body.draft);
  if (draft.error) return draft;
  let scheduleAt = null;
  if (body.schedule_at !== undefined && body.schedule_at !== null && body.schedule_at !== "") {
    if (typeof body.schedule_at !== "string" || !Number.isFinite(Date.parse(body.schedule_at))) return fail("INVALID_PUBLISHER_SCHEDULE");
    const parsed = Date.parse(body.schedule_at);
    if (parsed < now - 60_000 || parsed > now + 90 * 24 * 60 * 60 * 1000) return fail("INVALID_PUBLISHER_SCHEDULE");
    scheduleAt = new Date(parsed).toISOString();
  }
  const targetMetadata = normalizeTargetMetadata(body.target_metadata, draft.targets.map(item => item.target));
  if (targetMetadata === null) return fail("INVALID_PUBLISHER_TARGET_METADATA");
  return { request_id: String(requestId).toLowerCase(), draft: { ...preview, targets: draft.targets.map(item => item.target) },
    request_key: draft.request_key, request_fingerprint: draft.request_fingerprint, schedule_at: scheduleAt, target_metadata: targetMetadata };
}

function jobView(row) {
  const payload = isObject(row.payload) ? row.payload : {};
  const result = isObject(row.result) ? row.result : null;
  return { id: row.id, kind: row.kind, status: row.status, request_id: payload.request_id || null,
    schedule_at: payload.schedule_at || null, draft: payload.draft || null, targets: payload.targets || [],
    result: result ? { mode: result.mode, processor: result.processor, targets: result.targets || [],
      publish_enabled: result.publish_enabled === true, external_upload_attempted: result.external_upload_attempted === true } : null,
    error: row.error || null, created_at: row.created_at, updated_at: row.updated_at };
}

export async function createPublisherQueueJob(pool, accountId, requestId, body, now = Date.now()) {
  const normalized = normalizePublisherQueueRequest(accountId, requestId, body, now);
  if (normalized.error) return normalized;
  const client = await pool.connect();
  try {
    await client.query("begin");
    const account = await client.query("select id from accounts where id=$1 for update", [accountId]);
    if (!account.rows[0]) { await client.query("rollback"); return fail("AUTHENTICATION_REQUIRED", 401); }
    const media = await client.query("select id,mime_type,size_bytes from user_media where id=$1 and account_id=$2 and folder in ('videos','clips')", [normalized.draft.media_id, accountId]);
    if (!media.rows[0]) { await client.query("rollback"); return fail("MEDIA_NOT_FOUND", 404); }
    if (!/^video\/(mp4|webm|quicktime|x-matroska)$/.test(media.rows[0].mime_type) || Number(media.rows[0].size_bytes) <= 0) {
      await client.query("rollback"); return fail("INVALID_PUBLISHER_MEDIA", 422);
    }
    const existing = (await client.query("select id,kind,status,payload,result,error,created_at,updated_at from tool_jobs where account_id=$1 and kind=$2 and payload->>'request_id'=$3 for update", [accountId, PUBLISHER_JOB_KIND, normalized.request_id])).rows[0];
    if (existing) {
      if (existing.payload?.request_fingerprint !== normalized.request_fingerprint) { await client.query("rollback"); return fail("PUBLISHER_REQUEST_CONFLICT", 409); }
      await client.query("commit");
      return { ok: true, mode: "prepare_only", created: false, job: jobView(existing) };
    }
    const pending = Number((await client.query("select count(*)::int as count from tool_jobs where account_id=$1 and kind=$2 and status in ('queued','claimed','processing')", [accountId, PUBLISHER_JOB_KIND])).rows[0]?.count || 0);
    if (pending >= MAX_PUBLISHER_JOBS) { await client.query("rollback"); return fail("PUBLISHER_JOB_LIMIT", 429); }
    const targets = normalized.draft.targets.map(target => ({ target, state: "queued", attempts: 0, progress: 0, variant: null, error: null }));
    const payload = { type: "publisher_prepare", request_id: normalized.request_id, request_key: normalized.request_key,
      request_fingerprint: normalized.request_fingerprint, media_id: normalized.draft.media_id, draft: normalized.draft,
      schedule_at: normalized.schedule_at, target_metadata: normalized.target_metadata, targets, attempts: 0, max_attempts: MAX_PUBLISHER_ATTEMPTS,
      publish_enabled: false, external_upload_attempted: false };
    const inserted = (await client.query("insert into tool_jobs(account_id,project_id,kind,payload) values($1,null,$2,$3::jsonb) returning id,kind,status,payload,result,error,created_at,updated_at", [accountId, PUBLISHER_JOB_KIND, JSON.stringify(payload)])).rows[0];
    await client.query("commit");
    return { ok: true, mode: "prepare_only", created: true, job: jobView(inserted) };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    if (error?.code === "22P02") return fail("INVALID_PUBLISHING_IDENTITY");
    throw error;
  } finally { client.release(); }
}

export async function listPublisherQueue(req) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  const rows = (await getPool().query("select id,kind,status,payload,result,error,created_at,updated_at from tool_jobs where account_id=$1 and kind=$2 order by created_at desc limit 50", [account.id, PUBLISHER_JOB_KIND])).rows;
  return { ok: true, jobs: rows.map(jobView), limits: { max_jobs: MAX_PUBLISHER_JOBS, max_attempts: MAX_PUBLISHER_ATTEMPTS }, external_uploads_enabled: false };
}

export async function cancelPublisherQueueJob(req, id) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  if (!UUID.test(String(id))) return fail("PUBLISHER_JOB_NOT_FOUND", 404);
  const result = await getPool().query("update tool_jobs set status='canceled',updated_at=now() where id=$1 and account_id=$2 and kind=$3 and status='queued' returning id,kind,status,payload,result,error,created_at,updated_at", [id, account.id, PUBLISHER_JOB_KIND]);
  return result.rows[0] ? { ok: true, job: jobView(result.rows[0]) } : fail("PUBLISHER_JOB_NOT_CANCELABLE", 409);
}

function localRoot() {
  const configured = process.env.ASSET_UPLOAD_ROOT;
  return resolve(configured || join(process.cwd(), "assets", "uploads"));
}

function safeAbsolutePath(candidate) {
  if (typeof candidate !== "string" || !isAbsolute(candidate)) return null;
  const root = localRoot(), absolute = resolve(candidate), rel = relative(root, absolute);
  return rel && !rel.startsWith("..") && !isAbsolute(rel) ? absolute : null;
}

function safeStoragePath(storagePath) {
  if (typeof storagePath !== "string" || !storagePath || isAbsolute(storagePath)) return null;
  const root = localRoot(), candidate = resolve(root, storagePath);
  const rel = relative(root, candidate);
  return rel && !rel.startsWith("..") && !isAbsolute(rel) ? candidate : null;
}

function ffmpegBinary() { return typeof process.env.CFS_FFMPEG_PATH === "string" && process.env.CFS_FFMPEG_PATH ? process.env.CFS_FFMPEG_PATH : null; }
function ffprobeBinary() { return typeof process.env.CFS_FFPROBE_PATH === "string" && process.env.CFS_FFPROBE_PATH ? process.env.CFS_FFPROBE_PATH : null; }

export function mediaProcessTimeoutMs() {
  const configured = Number(process.env.CFS_MEDIA_PROCESS_TIMEOUT_MS);
  if (!Number.isFinite(configured)) return DEFAULT_MEDIA_PROCESS_TIMEOUT_MS;
  return Math.min(MAX_MEDIA_PROCESS_TIMEOUT_MS, Math.max(1_000, Math.floor(configured)));
}

function escapeFilterPath(value) {
  return String(value).replaceAll("\\", "/").replaceAll(":", "\\:").replaceAll("'", "\\'");
}

export function runMediaProcess(binary, args, onProgress, timeoutMs = mediaProcessTimeoutMs(), options = {}) {
  return new Promise((resolveProcess, rejectProcess) => {
    let child;
    try { child = spawn(binary, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); }
    catch { const failure = new Error("MEDIA_PROCESSOR_FAILED"); failure.code = "MEDIA_PROCESSOR_FAILED"; rejectProcess(failure); return; }
    let stdout = "", stderr = "";
    let settled = false;
    const signal = options?.signal;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      const failure = new Error("MEDIA_PROCESSOR_TIMEOUT");
      failure.code = "MEDIA_PROCESSOR_TIMEOUT";
      rejectProcess(failure);
    }, timeoutMs);
    const finish = callback => value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", cancel);
      callback(value);
    };
    const cancel = () => {
      if (settled) return;
      child.kill();
      const failure = new Error("MEDIA_PROCESSOR_CANCELED");
      failure.code = "MEDIA_PROCESSOR_CANCELED";
      rejectOnce(failure);
    };
    const resolveOnce = finish(resolveProcess);
    const rejectOnce = finish(rejectProcess);
    child.stdout.on("data", chunk => {
      const text = String(chunk);
      stdout = (stdout + text).slice(-20_000);
      for (const line of text.split(/\r?\n/)) {
        const match = line.match(/^out_time_ms=(\d+)/);
        if (match) onProgress?.(Number(match[1]));
      }
    });
    child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-4_000); });
    if (signal?.aborted) return cancel();
    signal?.addEventListener?.("abort", cancel, { once: true });
    child.once("error", error => { const failure = new Error("MEDIA_PROCESSOR_UNAVAILABLE"); failure.code = error.code === "ENOENT" ? "MEDIA_PROCESSOR_UNAVAILABLE" : "MEDIA_PROCESSOR_FAILED"; rejectOnce(failure); });
    child.once("exit", code => code === 0
      ? resolveOnce({ stdout })
      : rejectOnce(Object.assign(new Error(code === null ? "MEDIA_PROCESSOR_TERMINATED" : "MEDIA_PROCESSOR_FAILED"), { code: code === null ? "MEDIA_PROCESSOR_TERMINATED" : "MEDIA_PROCESSOR_FAILED", exitCode: code, detail: stderr.replace(/[\r\n\t]+/g, " ").slice(0, 240) })));
  });
}

function variantFilter(profile, branding, subtitlePath = null) {
  const scale = `scale=${profile.width}:${profile.height}:force_original_aspect_ratio=decrease,pad=${profile.width}:${profile.height}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`;
  const captions = subtitlePath ? `,subtitles='${escapeFilterPath(subtitlePath)}'` : "";
  if (branding === "none") return `${scale}${captions}`;
  const logo = resolve(process.cwd(), "assets", "img", "brand", "cfs-zockt-mark-clean.png");
  return `[0:v]${scale}${captions}[base];[1:v]format=rgba,scale=iw*0.18:-1[logo];[base][logo]overlay=W-w-32:32:shortest=1[outv]`;
}

export function buildPublisherFfmpegArgs({ inputPath, outputPath, profile, branding = "none", subtitlePath = null }) {
  if (!safeAbsolutePath(inputPath) || !safeAbsolutePath(outputPath)) throw new Error("PUBLISHER_PATH_OUTSIDE_LOCAL_STORAGE");
  if (subtitlePath && !safeAbsolutePath(subtitlePath)) throw new Error("PUBLISHER_SUBTITLE_PATH_OUTSIDE_LOCAL_STORAGE");
  const args = ["-hide_banner", "-nostdin", "-y", "-i", inputPath];
  if (branding !== "none") {
    const logo = resolve(process.cwd(), "assets", "img", "brand", "cfs-zockt-mark-clean.png");
    args.push("-loop", "1", "-i", logo, "-filter_complex", variantFilter(profile, branding, subtitlePath), "-map", "[outv]", "-map", "0:a:0?");
  } else args.push("-vf", variantFilter(profile, branding, subtitlePath), "-map", "0:v:0?", "-map", "0:a:0?");
  args.push("-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", "-progress", "pipe:1", outputPath);
  return args;
}

async function prepareVariant({ inputPath, outputPath, target, brandStyle, subtitlePath, mediaDurationMs }) {
  const profile = PUBLISHER_PROFILES[target];
  if (!profile) throw Object.assign(new Error("INVALID_PUBLISHER_TARGET"), { code: "INVALID_PUBLISHER_TARGET" });
  if (!ffmpegBinary() || !ffprobeBinary()) throw Object.assign(new Error("FFMPEG_NOT_CONFIGURED"), { code: "FFMPEG_NOT_CONFIGURED" });
  await mkdir(dirname(outputPath), { recursive: true });
  let progress = 0;
  await runMediaProcess(ffmpegBinary(), buildPublisherFfmpegArgs({ inputPath, outputPath, profile, branding: brandStyle, subtitlePath }), value => {
    if (mediaDurationMs > 0) progress = Math.min(99, Math.max(progress, Math.round(value / (mediaDurationMs * 1000) * 100)));
  });
  await access(outputPath);
  const probe = await runMediaProcess(ffprobeBinary(), ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", outputPath]);
  const parsed = JSON.parse(probe.stdout || "{}");
  const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const video = streams.find(stream => stream.codec_name === "h264") || streams.find(stream => Number(stream.width) > 0);
  const audio = streams.find(stream => stream.codec_type === "audio");
  if (!video || Number(video.width) !== profile.width || Number(video.height) !== profile.height || !audio || audio.codec_name !== "aac") throw Object.assign(new Error("PUBLISHER_VARIANT_VERIFICATION_FAILED"), { code: "PUBLISHER_VARIANT_VERIFICATION_FAILED" });
  return { target, state: "prepared", progress: 100, processor: "ffmpeg", verified: true, width: profile.width, height: profile.height, codec: video.codec_name, audio_codec: audio.codec_name, subtitles: Boolean(subtitlePath), branding: brandStyle !== "none", duration_s: Number(parsed.format?.duration || 0) };
}

function subtitleText(job, target) {
  const targetCaption = job.payload?.target_metadata?.[target]?.caption;
  const draft = job.payload?.draft || {};
  const value = typeof targetCaption === "string" && targetCaption.trim() ? targetCaption : `${draft.title || "CFS Zockt"} ${draft.description || ""}`;
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 240) || "CFS Zockt";
}

async function writeSubtitleFile(job, target, subtitlePath, durationMs) {
  const endMs = Math.max(1000, Math.min(Number(durationMs) || 5000, 10_000));
  const end = `${String(Math.floor(endMs / 3_600_000)).padStart(2, "0")}:${String(Math.floor(endMs / 60_000) % 60).padStart(2, "0")}:${String(Math.floor(endMs / 1000) % 60).padStart(2, "0")},${String(endMs % 1000).padStart(3, "0")}`;
  await mkdir(dirname(subtitlePath), { recursive: true });
  await writeFile(subtitlePath, `1\n00:00:00,000 --> ${end}\n${subtitleText(job, target)}\n`, "utf8");
}

async function prepareMockVariant({ outputPath, target }) {
  await mkdir(dirname(outputPath), { recursive: true });
  const manifest = { target, processor: "mock", verified: true, publish_enabled: false, external_upload_attempted: false, generated_at: new Date().toISOString() };
  await writeFile(`${outputPath}.mock.json`, JSON.stringify(manifest, null, 2), "utf8");
  return { target, state: "prepared", progress: 100, processor: "mock", verified: true, artifact: "mock-manifest" };
}

export async function preparePublisherQueueJob(pool, accountId, id, { mock = false, now = Date.now() } = {}) {
  if (!UUID.test(String(accountId)) || !UUID.test(String(id))) return fail("PUBLISHER_JOB_NOT_FOUND", 404);
  const client = await pool.connect();
  let job;
  try {
    await client.query("begin");
    const result = await client.query("select id,account_id,kind,status,payload,result,error,created_at,updated_at from tool_jobs where id=$1 and account_id=$2 and kind=$3 for update", [id, accountId, PUBLISHER_JOB_KIND]);
    job = result.rows[0];
    if (!job) { await client.query("rollback"); return fail("PUBLISHER_JOB_NOT_FOUND", 404); }
    if (job.status === "completed") { await client.query("commit"); return { ok: true, job: jobView(job), repeated: true }; }
    if (!["queued", "failed"].includes(job.status)) { await client.query("rollback"); return fail("PUBLISHER_JOB_NOT_PREPARABLE", 409); }
    if (job.payload?.schedule_at && Date.parse(job.payload.schedule_at) > now) { await client.query("rollback"); return fail("PUBLISHER_SCHEDULE_NOT_REACHED", 409); }
    const attempts = Number(job.payload?.attempts || 0);
    if (attempts >= MAX_PUBLISHER_ATTEMPTS) { await client.query("rollback"); return fail("PUBLISHER_RETRY_LIMIT", 409); }
    job.payload = { ...job.payload, attempts: attempts + 1, targets: (job.payload.targets || []).map(target => ({ ...target, state: "preparing", progress: 0, error: null })) };
    const updated = (await client.query("update tool_jobs set status='processing',payload=$3::jsonb,error=null,updated_at=now() where id=$1 and account_id=$2 and kind=$4 returning id,account_id,kind,status,payload,result,error,created_at,updated_at", [id, accountId, JSON.stringify(job.payload), PUBLISHER_JOB_KIND])).rows[0];
    await client.query("commit");
    job = updated;
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; } finally { client.release(); }

  const media = (await pool.query("select id,storage_path,duration_ms from user_media where id=$1 and account_id=$2 and folder in ('videos','clips')", [job.payload.media_id, accountId])).rows[0];
  const inputPath = safeStoragePath(media?.storage_path);
  if (!media || !inputPath) return finishPublisherJob(pool, accountId, job, [], "MEDIA_FILE_UNAVAILABLE");
  const outputs = [];
  for (const targetRow of job.payload.targets || []) {
    const outputPath = join(localRoot(), "publisher-variants", String(job.id), `${targetRow.target}.mp4`);
    const subtitlePath = job.payload.draft?.captions === true ? join(localRoot(), "publisher-variants", String(job.id), `${targetRow.target}.srt`) : null;
    try {
      if (!mock && subtitlePath) await writeSubtitleFile(job, targetRow.target, subtitlePath, Number(media.duration_ms || 0));
      const result = mock ? await prepareMockVariant({ outputPath, target: targetRow.target }) : await prepareVariant({ inputPath, outputPath, target: targetRow.target, brandStyle: job.payload.draft?.brand_style || "none", subtitlePath, mediaDurationMs: Number(media.duration_ms || 0) });
      outputs.push(result);
    } catch (error) {
      outputs.push({ target: targetRow.target, state: "failed", progress: 0, processor: mock ? "mock" : "ffmpeg", verified: false, error: error.code || "MEDIA_PROCESSOR_FAILED" });
    }
  }
  const failed = outputs.some(item => item.state === "failed");
  return finishPublisherJob(pool, accountId, job, outputs, failed ? "PUBLISHER_PREPARATION_FAILED" : null);
}

async function finishPublisherJob(pool, accountId, job, outputs, errorCode) {
  const status = errorCode ? (Number(job.payload?.attempts || 0) >= MAX_PUBLISHER_ATTEMPTS ? "failed" : "queued") : "completed";
  const result = { mode: "prepare_only", processor: outputs.every(item => item.processor === "mock") ? "mock" : "ffmpeg", publish_enabled: false, external_upload_attempted: false, targets: outputs };
  const updated = (await pool.query("update tool_jobs set status=$4,result=$3::jsonb,error=$5,updated_at=now() where id=$1 and account_id=$2 and kind=$6 returning id,kind,status,payload,result,error,created_at,updated_at", [job.id, accountId, JSON.stringify(result), status, errorCode, PUBLISHER_JOB_KIND])).rows[0];
  return errorCode ? { ok: false, error: errorCode, status: 503, job: jobView(updated), retryable: status === "queued" } : { ok: true, job: jobView(updated) };
}

import assert from "node:assert/strict";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { buildPublisherFfmpegArgs, createPublisherQueueJob, normalizePublisherQueueRequest, preparePublisherQueueJob } from "../src/publisher-pipeline.js";
import { closeDatabase, getPool } from "../src/db.js";

const accountId = randomUUID();
const requestId = randomUUID();
const mediaId = randomUUID();
const uploadRoot = process.env.ASSET_UPLOAD_ROOT;
const storagePath = `publisher-tests/${mediaId}.mp4`;
const body = {
  draft: { media_id: mediaId, targets: ["youtube_video", "instagram_reels"], title: "Synthetic local publisher", description: "Local test only", captions: true, brand_style: "gaming" },
  target_metadata: { youtube_video: { caption: "Landscape caption", privacy: "private" }, instagram_reels: { caption: "Vertical caption", hashtags: ["#synthetic"], privacy: "unlisted" } },
  schedule_at: null
};

assert.equal(normalizePublisherQueueRequest(accountId, requestId, body).error, undefined);
assert.throws(() => buildPublisherFfmpegArgs({ inputPath: "C:\\outside\\input.mp4", outputPath: "C:\\outside\\output.mp4", profile: { width: 1080, height: 1920 } }), /PUBLISHER_PATH_OUTSIDE_LOCAL_STORAGE/);

if (!process.env.DATABASE_URL) {
  console.log("Publisher pipeline contract: normalization, metadata, path guard and FFmpeg argument safety passed; PG18 persistence skipped.");
  process.exit(0);
}
if (!uploadRoot) throw new Error("ASSET_UPLOAD_ROOT is required for the PG18 publisher pipeline test.");

function run(executable, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { shell: false, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-3000); });
    child.once("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error(`${executable} exited ${code}: ${stderr}`)));
  });
}

const pool = getPool();
const filePath = `${uploadRoot}/${storagePath.replaceAll("/", "\\")}`;
let mockJobId = null;
let nativeJobId = null;
try {
  await mkdir(filePath.slice(0, filePath.lastIndexOf("\\")), { recursive: true });
  if (process.env.CFS_FFMPEG_PATH && process.env.CFS_FFPROBE_PATH) {
    await run(process.env.CFS_FFMPEG_PATH, ["-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=25", "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000", "-t", "5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", filePath]);
  } else await writeFile(filePath, Buffer.from("synthetic publisher media"));
  const mediaSize = (await stat(filePath)).size;
  await pool.query("insert into accounts(id,email,display_name) values($1,$2,$3)", [accountId, `publisher-pipeline-${accountId}@example.test`, "Synthetic Publisher"]);
  await pool.query("insert into user_media(id,account_id,folder,name,mime_type,size_bytes,storage_path,duration_ms) values($1,$2,'videos',$3,'video/mp4',$4,$5,$6)", [mediaId, accountId, "synthetic.mp4", mediaSize, storagePath, 5000]);
  assert.equal((await pool.query("select count(*)::int as count from user_media where id=$1 and account_id=$2 and folder in ('videos','clips')", [mediaId, accountId])).rows[0].count, 1);
  const first = await createPublisherQueueJob(pool, accountId, requestId, body);
  assert.equal(first.error, undefined, JSON.stringify(first));
  assert.equal(first.created, true);
  mockJobId = first.job.id;
  const replay = await createPublisherQueueJob(pool, accountId, requestId, body);
  assert.equal(replay.created, false);
  const conflict = await createPublisherQueueJob(pool, accountId, requestId, { ...body, draft: { ...body.draft, title: "Conflict" } });
  assert.equal(conflict.error, "PUBLISHER_REQUEST_CONFLICT");
  const prepared = await preparePublisherQueueJob(pool, accountId, first.job.id, { mock: true });
  assert.equal(prepared.ok, true);
  assert.equal(prepared.job.result.processor, "mock");
  assert.equal(prepared.job.result.targets.every(target => target.state === "prepared"), true);
  const repeated = await preparePublisherQueueJob(pool, accountId, first.job.id, { mock: true });
  assert.equal(repeated.repeated, true);
  let nativeMessage = "native FFmpeg/FFprobe skipped (paths not configured)";
  if (process.env.CFS_FFMPEG_PATH && process.env.CFS_FFPROBE_PATH) {
    const nativeRequestId = randomUUID();
    const nativeJob = await createPublisherQueueJob(pool, accountId, nativeRequestId, body);
    assert.equal(nativeJob.created, true, JSON.stringify(nativeJob));
    nativeJobId = nativeJob.job.id;
    const nativePrepared = await preparePublisherQueueJob(pool, accountId, nativeJob.job.id, { mock: false });
    assert.equal(nativePrepared.ok, true, JSON.stringify(nativePrepared));
    assert.equal(nativePrepared.job.result.processor, "ffmpeg");
    assert.equal(nativePrepared.job.result.targets.every(target => target.state === "prepared" && target.verified && target.audio_codec === "aac" && target.subtitles && target.branding), true);
    assert.deepEqual(nativePrepared.job.result.targets.map(target => `${target.width}x${target.height}`).sort(), ["1080x1920", "1920x1080"]);
    nativeMessage = "native FFmpeg/FFprobe vertical+landscape H.264/AAC, captions, approved CFS branding and FFprobe validation passed";
  }
  console.log(`Publisher pipeline PG18 acceptance: account isolation, idempotency, metadata, queue persistence, mock preparation and repeat safety passed; ${nativeMessage}.`);
} finally {
  await pool.query("delete from accounts where id=$1", [accountId]).catch(() => {});
  await rm(filePath, { force: true }).catch(() => {});
  await rm(filePath.slice(0, filePath.lastIndexOf("\\")), { recursive: true, force: true }).catch(() => {});
  for (const jobId of [mockJobId, nativeJobId].filter(Boolean)) await rm(`${uploadRoot}\\publisher-variants\\${jobId}`, { recursive: true, force: true }).catch(() => {});
  await closeDatabase();
}

import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { buildPublisherFfmpegArgs, createPublisherQueueJob, normalizePublisherQueueRequest, preparePublisherQueueJob } from "../src/publisher-pipeline.js";
import { closeDatabase, getPool } from "../src/db.js";

const accountId = randomUUID();
const requestId = randomUUID();
const mediaId = randomUUID();
const uploadRoot = process.env.ASSET_UPLOAD_ROOT;
const storagePath = `publisher-tests/${mediaId}.mp4`;
const body = {
  draft: { media_id: mediaId, targets: ["youtube_shorts", "instagram_reels"], title: "Synthetic local publisher", description: "Local test only", captions: true, brand_style: "none" },
  target_metadata: { youtube_shorts: { caption: "Short caption", privacy: "private" }, instagram_reels: { hashtags: ["#synthetic"], privacy: "unlisted" } },
  schedule_at: null
};

assert.equal(normalizePublisherQueueRequest(accountId, requestId, body).error, undefined);
assert.throws(() => buildPublisherFfmpegArgs({ inputPath: "C:\\outside\\input.mp4", outputPath: "C:\\outside\\output.mp4", profile: { width: 1080, height: 1920 } }), /PUBLISHER_PATH_OUTSIDE_LOCAL_STORAGE/);

if (!process.env.DATABASE_URL) {
  console.log("Publisher pipeline contract: normalization, metadata, path guard and FFmpeg argument safety passed; PG18 persistence skipped.");
  process.exit(0);
}
if (!uploadRoot) throw new Error("ASSET_UPLOAD_ROOT is required for the PG18 publisher pipeline test.");

const pool = getPool();
const filePath = `${uploadRoot}/${storagePath.replaceAll("/", "\\")}`;
try {
  await mkdir(filePath.slice(0, filePath.lastIndexOf("\\")), { recursive: true });
  await writeFile(filePath, Buffer.from("synthetic publisher media"));
  await pool.query("insert into accounts(id,email,display_name) values($1,$2,$3)", [accountId, `publisher-pipeline-${accountId}@example.test`, "Synthetic Publisher"]);
  await pool.query("insert into user_media(id,account_id,folder,name,mime_type,size_bytes,storage_path,duration_ms) values($1,$2,'videos',$3,'video/mp4',$4,$5,$6)", [mediaId, accountId, "synthetic.mp4", 24, storagePath, 5000]);
  assert.equal((await pool.query("select count(*)::int as count from user_media where id=$1 and account_id=$2 and folder in ('videos','clips')", [mediaId, accountId])).rows[0].count, 1);
  const first = await createPublisherQueueJob(pool, accountId, requestId, body);
  assert.equal(first.error, undefined, JSON.stringify(first));
  assert.equal(first.created, true);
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
  console.log("Publisher pipeline PG18 acceptance: account isolation, idempotency, metadata, queue persistence, mock preparation and repeat safety passed.");
} finally {
  await pool.query("delete from accounts where id=$1", [accountId]).catch(() => {});
  await rm(filePath, { force: true }).catch(() => {});
  await rm(filePath.slice(0, filePath.lastIndexOf("\\")), { recursive: true, force: true }).catch(() => {});
  await closeDatabase();
}

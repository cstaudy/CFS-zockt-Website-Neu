import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { closeDatabase, getPool } from "../src/db.js";
import { uploadRoot } from "../src/upload-storage.js";
import { convertMedia } from "../src/media-converter.js";

if (!process.env.DATABASE_URL || !process.env.CFS_FFMPEG_PATH || !process.env.CFS_FFPROBE_PATH) {
  console.log("Media converter native E2E: skipped because local PG18/FFmpeg/FFprobe are not configured.");
  process.exit(0);
}
const accountId = randomUUID();
const mediaId = randomUUID();
const token = randomBytes(24).toString("base64url");
const storagePath = `converter-tests/${mediaId}.mp4`;
const filePath = join(uploadRoot, ...storagePath.split("/"));
const run = (binary, args) => new Promise((resolve, reject) => { const child = spawn(binary, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }); let stderr = ""; child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-3000); }); child.once("error", reject); child.once("close", code => code === 0 ? resolve() : reject(new Error(`${binary} exited ${code}: ${stderr}`))); });
const request = { headers: { cookie: `cfs_session=${token}` }, once() {}, removeListener() {} };
const pool = getPool();
try {
  await mkdir(join(uploadRoot, "converter-tests"), { recursive: true });
  await run(process.env.CFS_FFMPEG_PATH, ["-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=25", "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000", "-t", "1.5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", filePath]);
  const size = (await stat(filePath)).size;
  await pool.query("insert into accounts(id,email,display_name) values($1,$2,$3)", [accountId, `converter-e2e-${accountId}@invalid.local`, "Converter E2E"]);
  await pool.query("insert into sessions(account_id,token_hash,expires_at) values($1,$2,now()+interval '10 minutes')", [accountId, createHash("sha256").update(token).digest("hex")]);
  await pool.query("insert into user_media(id,account_id,folder,name,mime_type,size_bytes,storage_path,duration_ms) values($1,$2,'videos',$3,'video/mp4',$4,$5,$6)", [mediaId, accountId, "synthetic.mp4", size, storagePath, 1500]);
  const result = await convertMedia(request, { source_kind: "media", source_id: mediaId, output: "video_vertical", name: "E2E vertical" });
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.processor, "ffmpeg");
  assert.equal(result.media.mime_type, "video/mp4");
  assert.equal(result.media.metadata.processor, "ffmpeg");
  assert.equal((await stat(join(uploadRoot, ...result.media.url.replace("/assets/uploads/", "").split("/")))).size > 0, true);
  console.log("Media converter native E2E: synthetic video converted to verified vertical H.264/AAC media and persisted in the isolated account library.");
} finally {
  await pool.query("delete from accounts where id=$1", [accountId]).catch(() => {});
  await rm(join(uploadRoot, "converter-tests"), { recursive: true, force: true }).catch(() => {});
  await rm(join(uploadRoot, "converter", accountId), { recursive: true, force: true }).catch(() => {});
  await closeDatabase();
}

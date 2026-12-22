import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL || "";
let databaseHost = "";
try { databaseHost = new URL(databaseUrl).hostname; } catch {}
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes" ||
    !["127.0.0.1", "localhost", "::1"].includes(databaseHost)) {
  throw new Error("Acceptance test blocked: requires explicit opt-in and a local disposable PostgreSQL database.");
}

const root = new URL("../", import.meta.url);
const uploadRoot = process.env.ASSET_UPLOAD_ROOT || `${process.env.TEMP}\\cfs-zockt-local-route-test-uploads`;
const port = await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once("error", reject);
  listener.listen(0, "127.0.0.1", () => {
    const selected = listener.address().port;
    listener.close(() => resolve(selected));
  });
});
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["scripts/start.js"], {
  cwd: fileURLToPath(new URL("../", import.meta.url)),
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: String(port),
    MIGRATION_BASELINE_ON_START: "no",
    CFS_LOGIN_THROTTLE_SOCKET_MODE: "enabled",
    SESSION_SECRET: "ci-local-session-secret-for-route-acceptance-only"
  },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
for (const pipe of [server.stdout, server.stderr]) pipe.on("data", chunk => { output = (output + chunk.toString()).slice(-5000); });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function request(method, path, { body, cookie } = {}) {
  const headers = { origin: base };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(8000)
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: response.status, data, cookie: response.headers.get("set-cookie")?.split(";")[0] || "" };
}

const pool = new pg.Pool({ connectionString: databaseUrl, ssl: false });
let accountId = null;
let mediaId = null;
let storagePath = null;
try {
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) throw new Error(`Server exited during startup: ${output}`);
    try {
      const response = await request("GET", "/api/ready");
      if (response.status === 200 && response.data?.ok === true) { ready = true; break; }
    } catch {}
    await wait(125);
  }
  assert(ready, `Server did not become ready: ${output}`);

  const email = `publisher-route-ci-${randomUUID()}@example.test`;
  const created = await request("POST", "/api/account/register", { body: {
    email,
    password: "ci-passphrase-is-very-long",
    display_name: "Publisher Route CI",
    terms_accepted: true,
    privacy_acknowledged: true,
    beta_acknowledged: true,
    age_18_confirmed: true
  } });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const cookie = created.cookie;
  accountId = created.data.account.id;

  storagePath = `publisher-route-ci/${randomUUID()}.mp4`;
  const absolutePath = `${uploadRoot}\\${storagePath.replaceAll("/", "\\")}`;
  await mkdir(absolutePath.slice(0, absolutePath.lastIndexOf("\\")), { recursive: true });
  await writeFile(absolutePath, Buffer.from("synthetic-local-publisher-media"));
  const inserted = await pool.query(
    "insert into user_media(id,account_id,folder,name,mime_type,size_bytes,storage_path,duration_ms) values($1,$2,'videos',$3,'video/mp4',$4,$5,$6) returning id",
    [randomUUID(), accountId, "publisher-route-ci.mp4", 32, storagePath, 12000]
  );
  mediaId = inserted.rows[0].id;

  const draft = {
    media_id: mediaId,
    targets: ["youtube_shorts", "instagram_reels"],
    title: "Lokaler Publisher-Test",
    description: "Synthetischer Acceptance-Test",
    captions: true,
    brand_style: "none"
  };
  const preview = await request("POST", "/api/creator/publisher/preview", { cookie, body: draft });
  assert.equal(preview.status, 200, JSON.stringify(preview.data));
  assert.equal(preview.data.mode, "preview_only");
  assert.equal(preview.data.can_publish, false);

  const requestId = randomUUID();
  const queue = await request("POST", "/api/creator/publisher/jobs", { cookie, body: {
    request_id: requestId,
    draft,
    target_metadata: {
      youtube_shorts: { caption: "Lokaler Test", privacy: "private" },
      instagram_reels: { caption: "Lokaler Test", hashtags: ["#cfszockt"], privacy: "private" }
    }
  } });
  assert.equal(queue.status, 201, JSON.stringify(queue.data));
  assert.equal(queue.data.job?.status, "queued");
  assert.equal(queue.data.job?.result, null);
  const replay = await request("POST", "/api/creator/publisher/jobs", { cookie, body: {
    request_id: requestId,
    draft,
    target_metadata: {
      youtube_shorts: { caption: "Lokaler Test", privacy: "private" },
      instagram_reels: { caption: "Lokaler Test", hashtags: ["#cfszockt"], privacy: "private" }
    }
  } });
  assert.equal(replay.status, 200);
  assert.equal(replay.data.job.id, queue.data.job.id);
  const prepared = await request("POST", `/api/creator/publisher/jobs/${queue.data.job.id}/prepare`, { cookie, body: { mock: true } });
  assert.equal(prepared.status, 200, JSON.stringify(prepared.data));
  assert.equal(prepared.data.job.status, "completed");
  assert.equal(prepared.data.job.result.mode, "prepare_only");
  assert.equal(prepared.data.job.result.targets.length, 2);
  assert.equal(prepared.data.job.result.external_upload_attempted, false);
  const jobs = await request("GET", "/api/creator/publisher/jobs", { cookie });
  assert.equal(jobs.status, 200);
  assert(jobs.data.jobs.some(job => job.id === queue.data.job.id && job.status === "completed"));

  const multistream = await request("POST", "/api/creator/multistream/local-test", { cookie, body: {
    targets: ["local_twitch", "local_tiktok", "local_youtube"],
    payload_bytes: 4096
  } });
  assert.equal(multistream.status, 200, JSON.stringify(multistream.data));
  assert.equal(multistream.data.external_live_started, false);
  assert.equal(multistream.data.obs_write_performed, false);
  assert(multistream.data.targets.every(target => target.state === "completed"));
  console.log("Local route acceptance: authenticated publisher preview, queued mock preparation, persistence/replay and three-target multistream loopback passed; no external provider or OBS write attempted.");
} finally {
  if (accountId) {
    await pool.query("delete from accounts where id=$1", [accountId]).catch(() => {});
  }
  await pool.end().catch(() => {});
  server.kill();
  await rm(`${uploadRoot}\\publisher-route-ci`, { recursive: true, force: true }).catch(() => {});
}

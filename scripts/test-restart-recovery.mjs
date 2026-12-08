import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";

const { Pool } = pg;
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const databaseUrl = String(process.env.DATABASE_URL || "");
const parsed = new URL(databaseUrl);
assert.equal(parsed.hostname, "127.0.0.1");
assert.equal(parsed.port, "64549");
const uploadRoot = process.env.ASSET_UPLOAD_ROOT || join(process.env.TEMP || ".", `cfs-zockt-restart-${process.pid}`);
const sessionSecret = process.env.STABILITY_SESSION_SECRET || randomUUID();
const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 3 });
async function freePort() { return await new Promise((resolvePort, reject) => { const server = createServer(); server.once("error", reject); server.listen(0, "127.0.0.1", () => { const port = server.address().port; server.close(error => error ? reject(error) : resolvePort(port)); }); }); }
function start(port) { return spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: databaseUrl, DATABASE_SSL: "false", NODE_ENV: "test", SESSION_SECRET: sessionSecret, ASSET_UPLOAD_ROOT: uploadRoot }, stdio: ["ignore", "ignore", "ignore"] }); }
async function request(base, method, path, { cookie = "", body } = {}) { const headers = { origin: base }; if (cookie) headers.cookie = cookie; const payload = body === undefined ? undefined : JSON.stringify(body); if (payload) headers["content-type"] = "application/json"; const response = await fetch(base + path, { method, headers, body: payload, signal: AbortSignal.timeout(10_000) }); const text = await response.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch {} return { status: response.status, data, cookie: response.headers.get("set-cookie")?.split(";")[0] || "" }; }
async function waitReady(base, child) { for (let attempt = 0; attempt < 120; attempt += 1) { if (child.exitCode !== null) throw new Error("server exited during restart recovery"); try { if ((await request(base, "GET", "/api/ready")).status === 200) return; } catch {} await delay(100); } throw new Error("server did not become ready"); }

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
await mkdir(uploadRoot, { recursive: true });
const serverEnv = { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: databaseUrl, DATABASE_SSL: "false", NODE_ENV: "test", SESSION_SECRET: sessionSecret, ASSET_UPLOAD_ROOT: uploadRoot };
let server = null;
let accountId = null;
try {
  server = start(port);
  await waitReady(base, server);
  const registration = await request(base, "POST", "/api/account/register", { body: { email: `restart-${randomUUID()}@example.test`, password: "restart-recovery-passphrase-2026", display_name: "Synthetic Restart", terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true } });
  assert.equal(registration.status, 201);
  const cookie = registration.cookie;
  accountId = registration.data.account.id;
  const mediaId = randomUUID();
  const storagePath = `${accountId}/restart-input.mp4`;
  const mediaFile = join(uploadRoot, storagePath.replaceAll("/", "\\"));
  await mkdir(join(uploadRoot, accountId), { recursive: true });
  const mediaBytes = Buffer.from("synthetic restart media");
  await writeFile(mediaFile, mediaBytes);
  assert.deepEqual(await readFile(mediaFile), mediaBytes, "synthetic media must exist before restart");
  await pool.query("insert into user_media(id,account_id,folder,name,mime_type,size_bytes,storage_path,duration_ms) values($1,$2,'videos','restart-input.mp4','video/mp4',23,$3,1000)", [mediaId, accountId, storagePath]);
  const requestId = randomUUID();
  const queued = await request(base, "POST", "/api/creator/publisher/jobs", { cookie, body: { request_id: requestId, draft: { media_id: mediaId, targets: ["youtube_video"], title: "Restart recovery", description: "Synthetic local recovery", captions: false, brand_style: "none" } } });
  assert.equal(queued.status, 201, JSON.stringify(queued.data));
  const jobId = queued.data.job.id;
  assert.ok(jobId);
  server.kill("SIGTERM");
  await new Promise(resolveExit => server.once("exit", resolveExit));
  server = start(port);
  await waitReady(base, server);
  assert.deepEqual(await readFile(mediaFile), mediaBytes, "media bytes must survive website restart");
  const listed = await request(base, "GET", "/api/creator/publisher/jobs", { cookie });
  assert.equal(listed.status, 200);
  assert.equal(listed.data.jobs.some(job => job.id === jobId && job.status === "queued"), true, "queued publisher job must survive restart");
  const prepared = await request(base, "POST", `/api/creator/publisher/jobs/${encodeURIComponent(jobId)}/prepare`, { cookie, body: { mock: true } });
  assert.equal(prepared.status, 200, JSON.stringify(prepared.data));
  assert.equal(prepared.data.job.result.processor, "mock");
  const persisted = await pool.query("select status,result->>'processor' as processor from tool_jobs where id=$1 and account_id=$2", [jobId, accountId]);
  assert.deepEqual(persisted.rows[0], { status: "completed", processor: "mock" });
  console.log(JSON.stringify({ status: "PASS", persisted_job_id: jobId, media_persisted: true, pre_restart: "queued", post_restart: "queued", resumed: "completed", processor: "mock" }));
} finally {
  if (server && !server.killed) server.kill("SIGTERM");
  if (server && server.exitCode === null) await new Promise(resolveExit => server.once("exit", resolveExit));
  await pool.query("delete from accounts where id=$1", [accountId]).catch(() => {});
  await pool.end();
  await rm(uploadRoot, { recursive: true, force: true }).catch(() => {});
}

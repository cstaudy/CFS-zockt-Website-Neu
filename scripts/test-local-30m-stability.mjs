import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";

const { Pool } = pg;
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const databaseUrl = String(process.env.DATABASE_URL || "");
const parsedDatabaseUrl = new URL(databaseUrl);
assert.equal(parsedDatabaseUrl.hostname, "127.0.0.1", "30-minute stability test requires local PostgreSQL");
assert.equal(parsedDatabaseUrl.port, "64549", "30-minute stability test requires isolated PG18 port 64549");
const uploadRoot = process.env.ASSET_UPLOAD_ROOT || join(process.env.TEMP || ".", `cfs-zockt-30m-${process.pid}`);
const runtimeRoot = join(process.env.TEMP || ".", "cfs-zockt-pg18-local-14-9-runtime");
const postgresPidFile = join(runtimeRoot, "data", "postmaster.pid");
const pgIsReady = "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_isready.exe";
const ffmpeg = process.env.CFS_FFMPEG_PATH || "";
const ffprobe = process.env.CFS_FFPROBE_PATH || "";
const nativeMediaAvailable = Boolean(ffmpeg && ffprobe);
const stabilityReportPath = String(process.env.CFS_STABILITY_REPORT_PATH || "").trim();
const sessionSecret = process.env.STABILITY_SESSION_SECRET || randomUUID();
const durationMs = Math.min(2 * 60 * 60 * 1000, Math.max(5_000, Number(process.env.CFS_STABILITY_DURATION_MS) || 30 * 60 * 1000));
const useExistingWebsite = process.env.CFS_STABILITY_USE_EXISTING_WEBSITE === "yes";
const configuredBase = String(process.env.CFS_STABILITY_BASE_URL || "").replace(/\/$/, "");
const longRun = durationMs >= 30 * 60 * 1000;
const testAccountEmail = `stability-${randomUUID()}@example.test`;
const testPassword = "local-stability-passphrase-2026";

async function freePort() {
  return await new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => { const port = probe.address().port; probe.close(error => error ? reject(error) : resolvePort(port)); });
  });
}
function processSnapshot(pid) {
  if (!Number.isInteger(Number(pid)) || Number(pid) <= 0) return null;
  try {
    return JSON.parse(execFileSync("powershell.exe", ["-NoProfile", "-Command", `(Get-Process -Id ${Number(pid)} | Select-Object ProcessName,WorkingSet64,HandleCount,@{n='cpu_ms';e={$_.TotalProcessorTime.TotalMilliseconds}} | ConvertTo-Json -Compress)`], { encoding: "utf8", timeout: 5000 }).trim());
  } catch { return null; }
}
function listeningProcessId(port) {
  try {
    const value = Number(execFileSync("powershell.exe", ["-NoProfile", "-Command", `(Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort ${Number(port)} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess)`], { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] }).trim());
    if (Number.isInteger(value) && value > 0) return value;
  } catch {}
  try {
    const output = execFileSync("netstat.exe", ["-ano", "-p", "tcp"], { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] });
    const match = output.split(/\r?\n/).find(line => new RegExp(`^\\s*TCP\\s+127\\.0\\.0\\.1:${Number(port)}\\s+\\S+\\s+\\S+\\s+(\\d+)\\s*$`, "i").test(line));
    const value = Number(match?.trim().split(/\s+/).at(-1));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch { return null; }
}
async function postgresSnapshot() {
  let pid = null;
  try { pid = Number((await readFile(postgresPidFile, "utf8")).split(/\r?\n/)[0]); } catch {}
  const ready = spawnSync(pgIsReady, ["-h", "127.0.0.1", "-p", "64549", "-U", "cfs_local_14_9", "-d", "postgres"], { windowsHide: true, stdio: "ignore" });
  return { pid: Number.isInteger(pid) && pid > 0 ? pid : null, ready: ready.status === 0, process: pid ? processSnapshot(pid) : null };
}
async function fileStats(directory) {
  let count = 0, bytes = 0;
  async function walk(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) await walk(full);
      else { count += 1; bytes += (await stat(full)).size; }
    }
  }
  try { await walk(directory); } catch { /* directory may not exist during startup/cleanup */ }
  return { count, bytes };
}
function run(binary, args) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(binary, args, { cwd: root, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr = (stderr + String(chunk)).slice(-2000); });
    child.once("error", rejectRun);
    child.once("close", code => code === 0 ? resolveRun() : rejectRun(new Error(`${binary} exited ${code}: ${stderr}`)));
  });
}
function percentile(values, ratio) { const sorted = [...values].sort((a, b) => a - b); return Number((sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))] || 0).toFixed(2)); }
async function request(base, method, path, { cookie = "", body, headers = {} } = {}) {
  const requestHeaders = { origin: base, ...headers };
  if (cookie) requestHeaders.cookie = cookie;
  let payload = body;
  if (body !== undefined && !(body instanceof Buffer) && typeof body !== "string") { requestHeaders["content-type"] = "application/json"; payload = JSON.stringify(body); }
  const started = performance.now();
  const response = await fetch(`${base}${path}`, { method, headers: requestHeaders, body: payload, signal: AbortSignal.timeout(20_000) });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* binary/HTML response */ }
  return { status: response.status, data, text, cookie: response.headers.get("set-cookie")?.split(";")[0] || "", ms: performance.now() - started };
}
function assertStatus(result, expected, label) { assert.equal(result.status, expected, `${label}: ${result.status} ${JSON.stringify(result.data || result.text).slice(0, 400)}`); }

const port = useExistingWebsite ? Number(new URL(configuredBase || "http://127.0.0.1:10001").port || 80) : await freePort();
const base = useExistingWebsite ? (configuredBase || "http://127.0.0.1:10001") : `http://127.0.0.1:${port}`;
await mkdir(uploadRoot, { recursive: true });
const server = useExistingWebsite ? null : spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), APP_BASE_URL: base, DATABASE_URL: databaseUrl, DATABASE_SSL: "false", NODE_ENV: "test", SESSION_SECRET: sessionSecret, ASSET_UPLOAD_ROOT: uploadRoot, CFS_FFMPEG_PATH: ffmpeg, CFS_FFPROBE_PATH: ffprobe }, stdio: ["ignore", "ignore", "ignore"] });
const websitePid = useExistingWebsite ? Number(process.env.CFS_STABILITY_WEBSITE_PID || listeningProcessId(port)) || null : null;
const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000 });
let accountId = null;
let cookie = "";
let projectId = null;
let projectVersion = 1;
let mediaId = null;
let inputPath = join(uploadRoot, "stability-input.mp4");
const requestTimes = [];
const failures = [];
const samples = [];
const publisherRuns = [];
const multistreamRuns = [];
let iterations = 0;
let requestCount = 0;
let serverReady = false;
const runStarted = Date.now();

assert.equal((await stat(pgIsReady).then(() => true).catch(() => false)), true, `pg_isready fehlt: ${pgIsReady}`);

try {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try { if ((await request(base, "GET", "/api/ready")).status === 200) { serverReady = true; break; } } catch { /* retry while server starts */ }
    await delay(250);
  }
  assert.equal(serverReady, true, "DB-backed stability server must become ready");
  const registered = await request(base, "POST", "/api/account/register", { body: { email: testAccountEmail, password: testPassword, display_name: "Synthetic 30m Stability", terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true } });
  assertStatus(registered, 201, "synthetic account registration");
  accountId = registered.data.account.id;
  cookie = registered.cookie;
  assert.ok(cookie.startsWith("cfs_session="));
  const anonymousUploadStatus = await request(base, "GET", "/api/integrations/status");
  assertStatus(anonymousUploadStatus, 401, "anonymous integration status must require authentication");
  assert.equal(anonymousUploadStatus.data?.error, "AUTHENTICATION_REQUIRED", "anonymous status response must be an explicit auth rejection");
  const authenticatedUploadStatus = await request(base, "GET", "/api/integrations/status", { cookie });
  assertStatus(authenticatedUploadStatus, 200, "authenticated synthetic integration status");
  const uploadsEnabled = authenticatedUploadStatus.data?.integrations?.storage?.uploadsEnabled;
  assert.equal(typeof uploadsEnabled, "boolean", "authenticated response must expose the actual boolean upload status");
  assert.deepEqual(authenticatedUploadStatus.data, { ok: true, integrations: { storage: { uploadsEnabled } } }, "status response must remain limited to the documented upload field");

  const expiredSessionToken = randomBytes(32).toString("base64url");
  const expiredSessionHash = createHash("sha256").update(expiredSessionToken).digest("hex");
  await pool.query("insert into sessions(account_id, token_hash, expires_at) values ($1, $2, now() - interval '1 minute')", [accountId, expiredSessionHash]);
  const expiredUploadStatus = await request(base, "GET", "/api/integrations/status", { cookie: `cfs_session=${expiredSessionToken}` });
  assertStatus(expiredUploadStatus, 401, "expired synthetic session must be rejected");
  assert.equal(expiredUploadStatus.data?.error, "AUTHENTICATION_REQUIRED", "expired session must not reveal upload configuration");
  const project = await request(base, "POST", "/api/creator/projects", { cookie, body: { kind: "widget", name: "30m stability project", data: { synthetic: true, iteration: 0 } } });
  assertStatus(project, 201, "synthetic project creation");
  projectId = project.data.project.id;
  projectVersion = project.data.project.version;
  if (ffmpeg && ffprobe) await run(ffmpeg, ["-hide_banner", "-nostdin", "-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=25", "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000", "-t", "2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", inputPath]);
  if (ffmpeg && ffprobe) {
    const media = await request(base, "POST", "/api/creator/media/videos", { cookie, headers: { "content-type": "video/mp4", "x-cfs-file-name": "stability-input.mp4", "x-cfs-duration-ms": "2000" }, body: await readFile(inputPath) });
    assertStatus(media, 201, "synthetic media upload");
    mediaId = media.data.media.id;
  }
  const end = Date.now() + durationMs;
  while (Date.now() < end) {
    iterations += 1;
    const cycleStart = performance.now();
    const nextData = { synthetic: true, iteration: iterations, observed_at: new Date().toISOString() };
    const actions = [
      ["GET", "/", {}], ["GET", "/api/health", {}], ["GET", "/api/ready", {}],
      ["GET", "/api/creator/projects", { cookie }], ["GET", "/api/creator/media/videos", { cookie }], ["GET", "/api/creator/publisher/jobs", { cookie }],
      ["GET", "/api/creator/launcher/devices", { cookie }], ["GET", "/api/creator/technical-status", { cookie }],
      ["PATCH", `/api/creator/projects/${encodeURIComponent(projectId)}`, { cookie, body: { expected_version: projectVersion, data: nextData } }]
    ];
    const responses = await Promise.all(actions.map(async ([method, path, options]) => { try { return { method, path, result: await request(base, method, path, options) }; } catch (error) { return { method, path, result: { status: 0, ms: 0, error: error.message } }; } }));
    for (const response of responses) {
      requestCount += 1;
      if (response.result.ms) requestTimes.push(response.result.ms);
      const acceptable = response.path === "/api/creator/technical-status" ? [200, 503] : [200];
      if (!acceptable.includes(response.result.status)) failures.push({ iteration: iterations, path: response.path, status: response.result.status, error: response.result.error || response.result.data?.error || null });
      if (response.path.includes(`/api/creator/projects/${projectId}`) && response.result.status === 200) projectVersion = response.result.data.project.version;
    }
    const [anonymousStatus, authenticatedStatus] = await Promise.all([
      request(base, "GET", "/api/integrations/status"),
      request(base, "GET", "/api/integrations/status", { cookie })
    ]);
    requestCount += 2;
    requestTimes.push(anonymousStatus.ms, authenticatedStatus.ms);
    if (anonymousStatus.status !== 401 || anonymousStatus.data?.error !== "AUTHENTICATION_REQUIRED") {
      failures.push({ iteration: iterations, path: "/api/integrations/status (anonymous auth guard)", status: anonymousStatus.status, error: anonymousStatus.data?.error || null });
    }
    if (authenticatedStatus.status !== 200 || authenticatedStatus.data?.ok !== true ||
        typeof authenticatedStatus.data?.integrations?.storage?.uploadsEnabled !== "boolean" ||
        authenticatedStatus.data.integrations.storage.uploadsEnabled !== uploadsEnabled) {
      failures.push({ iteration: iterations, path: "/api/integrations/status (authenticated)", status: authenticatedStatus.status,
        error: authenticatedStatus.data?.error || (authenticatedStatus.status === 401 ? "AUTHENTICATED_SESSION_EXPIRED_OR_REVOKED" : "INVALID_OR_CHANGED_UPLOAD_STATUS") });
    }
    const elapsed = Date.now() - runStarted;
    if (mediaId && Math.floor(elapsed / 600_000) > publisherRuns.length) {
      const requestId = randomUUID();
      const queued = await request(base, "POST", "/api/creator/publisher/jobs", { cookie, body: { request_id: requestId, draft: { media_id: mediaId, targets: ["youtube_video", "instagram_reels"], title: "Synthetic stability publisher", description: "Local only", captions: true, brand_style: "gaming" }, target_metadata: { youtube_video: { caption: "Synthetic", privacy: "private" }, instagram_reels: { caption: "Synthetic", privacy: "private" } } } });
      if (queued.status === 201 && queued.data?.job?.id) {
        const prepared = await request(base, "POST", `/api/creator/publisher/jobs/${encodeURIComponent(queued.data.job.id)}/prepare`, { cookie, body: { mock: false } });
        publisherRuns.push({ at_ms: elapsed, queue_status: queued.status, prepare_status: prepared.status, processor: prepared.data?.job?.result?.processor || null });
        if (prepared.status !== 200 || prepared.data?.job?.result?.processor !== "ffmpeg") failures.push({ iteration: iterations, path: "publisher-native", status: prepared.status, error: prepared.data?.error || "NATIVE_PROCESSOR_NOT_CONFIRMED" });
      } else failures.push({ iteration: iterations, path: "publisher-queue", status: queued.status, error: queued.data?.error || "QUEUE_NOT_CREATED" });
    }
    if (Math.floor(elapsed / 60_000) > multistreamRuns.length) {
      const multi = await request(base, "POST", "/api/creator/multistream/local-test", { cookie, body: { targets: ["stability-a", "stability-b", "stability-c"], payload_bytes: 16384, failure_target: "stability-b" } });
      multistreamRuns.push({ at_ms: elapsed, status: multi.status, isolated_failure: multi.data?.targets?.find(target => target.target === "stability-b")?.state || null });
      if (multi.status !== 200) failures.push({ iteration: iterations, path: "multistream", status: multi.status, error: multi.data?.error || "MULTISTREAM_FAILED" });
    }
    if (iterations % 12 === 0 || !longRun) {
      const process = processSnapshot(server?.pid || websitePid);
      const postgres = await postgresSnapshot();
      if (!postgres.ready || postgres.process?.ProcessName?.toLowerCase() !== "postgres") {
        failures.push({ iteration: iterations, path: "postgres-runtime", status: postgres.ready ? 0 : 2, error: "SOURCE_POSTGRES_NOT_READY" });
      }
      const db = await pool.query("select count(*)::int as connections from pg_stat_activity where datname=current_database() and usename=current_user");
      const leases = await pool.query("select count(*)::int as total, count(*) filter (where claimed_by_device is not null)::int as claimed from tool_jobs where account_id=$1", [accountId]);
      const files = await fileStats(uploadRoot);
      samples.push({ elapsed_ms: elapsed, process, postgres, db_connections: db.rows[0].connections, pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount }, files, job_leases: leases.rows[0] });
      console.log(JSON.stringify({ progress: `${Math.floor(elapsed / 60_000)}m`, iterations, requests: requestCount, failures: failures.length, publisher_runs: publisherRuns.length, multistream_runs: multistreamRuns.length, sample: samples.at(-1) }));
    }
    await delay(Math.max(100, 5000 - (performance.now() - cycleStart)));
  }
  assert.equal(failures.length, 0, `30-minute stability failures: ${JSON.stringify(failures.slice(0, 5))}`);
  assert.ok(iterations >= (longRun ? 300 : 1), `expected stability iterations, got ${iterations}`);
  if (longRun) {
    if (nativeMediaAvailable) assert.ok(publisherRuns.length >= 2, `expected native publisher runs, got ${publisherRuns.length}`);
    assert.ok(multistreamRuns.length >= 20, `expected multistream runs, got ${multistreamRuns.length}`);
  }
  const first = samples[0], last = samples.at(-1);
  const processSamples = samples.map(sample => sample.process).filter(Boolean);
  const processMonitoring = processSamples.length === samples.length ? "PASS" : "BLOCKED_PROCESS_SNAPSHOT";
  const summary = { status: processMonitoring === "PASS" ? "PASS" : "BLOCKED", duration_minutes: Number((durationMs / 60_000).toFixed(2)), iterations, requests: requestCount, request_median_ms: percentile(requestTimes, 0.5), request_p95_ms: percentile(requestTimes, 0.95), error_count: failures.length, integration_status_contract: { anonymous_http: 401, authenticated_http: 200, expired_session_http: 401, uploads_enabled: uploadsEnabled }, process_monitoring: processMonitoring, native_media: nativeMediaAvailable ? "PASS" : "BLOCKED_TOOLS_MISSING", publisher_runs: publisherRuns, multistream_runs: multistreamRuns.length, first_sample: first, last_sample: last, rss_delta_bytes: processMonitoring === "PASS" ? last.process.WorkingSet64 - first.process.WorkingSet64 : null, handle_delta: processMonitoring === "PASS" ? last.process.HandleCount - first.process.HandleCount : null, max_db_connections: Math.max(...samples.map(sample => sample.db_connections)), max_temp_files: Math.max(...samples.map(sample => sample.files.count)), max_claimed_leases: Math.max(...samples.map(sample => sample.job_leases.claimed)) };
  if (stabilityReportPath) await writeFile(stabilityReportPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (server && !server.killed) server.kill("SIGTERM");
  if (server) await new Promise(resolveExit => { if (server.exitCode !== null) resolveExit(); else server.once("exit", resolveExit); });
  await pool.query("delete from accounts where id=$1", [accountId]).catch(() => {});
  await pool.end();
  await rm(uploadRoot, { recursive: true, force: true }).catch(() => {});
}

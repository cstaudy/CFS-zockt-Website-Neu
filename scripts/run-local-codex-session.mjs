import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { access, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { release, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import pg from "pg";
import { runOwnedProcess, terminateOwnedProcessTree } from "./lib/owned-process.mjs";
import { scrubDiagnosticText } from "./lib/scrub-diagnostic-text.mjs";
import { buildPostgresCommandDiagnostic } from "./lib/postgres-process-diagnostic.mjs";
import { runLocalPasswordLoginAcceptance } from "./lib/local-password-login-acceptance.mjs";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
if (process.env.CFS_LOCAL_INTERACTIVE_ACCEPTANCE !== "yes") throw new Error("REFUSED: explicitly opt in with CFS_LOCAL_INTERACTIVE_ACCEPTANCE=yes.");
if (process.env.NODE_ENV === "production" || process.env.RENDER || process.env.NEON_DATABASE_URL || process.env.TIKTOK_REVIEW_DATABASE_URL) throw new Error("REFUSED: this interactive session is local-only.");
if (process.env.DATABASE_URL || process.env.WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL) throw new Error("REFUSED: inherited database URLs are not accepted; no external database will be contacted.");
const pgBin = process.env.PG18_BIN || "C:\\Program Files\\PostgreSQL\\18\\bin";
const pgPort = 64549;
const webPort = 10001;
for (const binary of ["initdb.exe", "pg_ctl.exe", "pg_isready.exe", "postgres.exe"]) await access(join(pgBin, binary)).catch(() => { throw new Error(`REFUSED: PostgreSQL 18 binary is missing: ${binary}`); });
const pgPortWasFree = await portIsFree(pgPort);
const webPortWasFree = await portIsFree(webPort);
if (!pgPortWasFree || !webPortWasFree) {
  throw new Error(`REFUSED: local port occupied (postgres=${pgPortWasFree ? "free" : "busy"}, website=${webPortWasFree ? "free" : "busy"}); no process was stopped and no temporary session directory was created.`);
}
const diagnosticsDir = await mkdtemp(join(tmpdir(), "cfs-codex-session-diagnostics-"));
const diagnosticsPath = join(diagnosticsDir, "session-start-failure.json");
const sessionDir = await mkdtemp(join(tmpdir(), "cfs-codex-interactive-"));
const dataDir = join(sessionDir, "postgres-data");
const uploadRoot = join(sessionDir, "uploads");
const passwordFile = join(sessionDir, "bootstrap-password.txt");
const pgLog = join(sessionDir, "postgres.log");
const adminEmail = `admin-${randomUUID()}@example.test`;
const creatorEmail = `creator-${randomUUID()}@example.test`;
const adminPassword = `CfsLocal-${randomBytes(24).toString("base64url")}!`;
const creatorPassword = `CfsLocal-${randomBytes(24).toString("base64url")}!`;
const pgUser = `cfs_local_${randomBytes(5).toString("hex")}`;
const pgPassword = randomBytes(32).toString("base64url");
const databaseUrl = new URL(`postgresql://${encodeURIComponent(pgUser)}:${encodeURIComponent(pgPassword)}@127.0.0.1:${pgPort}/postgres`);
const safeEnvKeys = ["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "USERPROFILE", "APPDATA", "LOCALAPPDATA"];
const baseEnv = Object.fromEntries(safeEnvKeys.map(key => [key, process.env[key]]).filter(([, value]) => value));
const adminClient = new pg.Client({ connectionString: databaseUrl.toString(), ssl: false, connectionTimeoutMillis: 5000, query_timeout: 15000, statement_timeout: 15000 });
let server = null;
let postgresStarted = false;
let postgresStartAttempted = false;
let clusterSafeToRemove = true;
let adminClientConnected = false;
let exitCode = 1;
let websiteStdout = "";
let websiteStderr = "";
let websiteStartedAt = null;
let websiteExited = null;
let websiteProcessError = null;
let failureReason = null;
let failureProbeSnapshot = null;
let websiteStartAllowedPortFree = webPortWasFree;
let passwordRemovedForDiagnostics = false;
let websiteStoppedForDiagnostics = true;
let sessionDirectoryRemovedForDiagnostics = false;
const postgresCommands = [];
let postgresVersion = null;
let postgresPreflight = { locale_mode: "--no-locale", encoding: "UTF8", writable_temp_dir: "not_checked" };
let temporaryDirectoryStateBeforeCleanup = null;

function appendTail(current, value, maxChars = 16000) {
  return (current + String(value)).slice(-maxChars);
}

function sanitizePostgresOutput(value) {
  return scrubDiagnosticText(value)
    .replaceAll(sessionDir, "[TEMP_SESSION]")
    .replaceAll(sessionDir.replaceAll("\\", "/"), "[TEMP_SESSION]")
    .replace(/\^/g, "")
    .replace(/[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s]+[\\/]+AppData[\\/]+Local[\\/]+Temp[\\/]+[^\s"']+/gi, "[USER_TEMP_PATH]");
}

function portIsFree(port) {
  return new Promise(resolvePort => {
    const probe = net.createServer();
    probe.once("error", () => resolvePort(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolvePort(true)));
  });
}

async function runPostgresCommand(phase, executableName, args, timeoutMs) {
  const executable = join(pgBin, executableName);
  try {
    const result = await runOwnedProcess(executable, args, { cwd: root, env: baseEnv, timeoutMs, captureOutput: true, maxOutputChars: 8000 });
    const record = buildPostgresCommandDiagnostic({ phase, executable, timeoutMs, result });
    record.stdout = sanitizePostgresOutput(record.stdout);
    record.stderr = sanitizePostgresOutput(record.stderr);
    postgresCommands.push(record);
    if (phase === "version") postgresVersion = scrubDiagnosticText(`${record.stdout} ${record.stderr}`).trim().slice(-300);
    return result;
  } catch (error) {
    const record = buildPostgresCommandDiagnostic({ phase, executable, timeoutMs, error });
    record.stdout = sanitizePostgresOutput(record.stdout);
    record.stderr = sanitizePostgresOutput(record.stderr);
    record.spawn_error = sanitizePostgresOutput(record.spawn_error);
    postgresCommands.push(record);
    return { code: null, signal: null, timedOut: record.timed_out, stdout: record.stdout, stderr: record.stderr, spawnError: true };
  }
}

function pgCtl(action) {
  const args = action === "start"
    ? ["-D", dataDir, "-l", pgLog, "-o", `-h 127.0.0.1 -p ${pgPort}`, "-w", "start"]
    : action === "stop"
      ? ["-D", dataDir, "-m", "fast", "-w", "stop"]
      : ["-D", dataDir, "status"];
  return runPostgresCommand(`pg_ctl_${action}`, "pg_ctl.exe", args, action === "start" ? 60_000 : 20_000);
}

async function inspectTemporaryDirectory() {
  const snapshot = async path => {
    try { return { exists: true, entries: (await readdir(path)).length }; }
    catch (error) { return { exists: false, error: error?.code === "ENOENT" ? null : error?.code || "READ_FAILED" }; }
  };
  return { session_directory: await snapshot(sessionDir), postgres_data_directory: await snapshot(dataDir), upload_directory: await snapshot(uploadRoot), bootstrap_password_file_exists: !(await pathIsAbsent(passwordFile)) };
}

async function verifyWritableSessionDirectory() {
  const marker = join(sessionDir, `.write-check-${randomUUID()}`);
  try {
    await writeFile(marker, "ok", { encoding: "utf8", flag: "wx" });
    await rm(marker);
    postgresPreflight.writable_temp_dir = await pathIsAbsent(marker) ? "write_and_cleanup_verified" : "cleanup_failed";
  } catch (error) {
    postgresPreflight.writable_temp_dir = `failed_${error?.code || "unknown"}`;
    throw new Error(`REFUSED: owned temporary directory write preflight failed (${error?.code || "unknown"}).`);
  }
}

async function waitReady() {
  const base = `http://127.0.0.1:${webPort}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) throw new Error(`Local website process stopped before readiness (exit=${server.exitCode}, signal=${server.signalCode || "none"}).`);
    try {
      const response = await fetch(`${base}/api/ready`, { signal: AbortSignal.timeout(1000) });
      let payload = null;
      try { payload = await response.json(); } catch {}
      readinessProbe = { checked_at: new Date().toISOString(), status_code: response.status, ok: response.ok, body_status: payload?.status || null, database_connected: payload?.checks?.database?.connected === true };
      if (response.status === 200) {
        if (payload?.ok === true && payload?.checks?.database?.connected === true) return;
      }
    } catch (error) { readinessProbe = { checked_at: new Date().toISOString(), error: error?.name || "FETCH_FAILED" }; }
    await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
  }
  throw new Error("Local website/database readiness timed out after 120 bounded attempts.");
}

let readinessProbe = null;

async function probeEndpoint(path) {
  try {
    const response = await fetch(`http://127.0.0.1:${webPort}${path}`, { signal: AbortSignal.timeout(1500) });
    let payload = null;
    try { payload = await response.json(); } catch {}
    return {
      checked_at: new Date().toISOString(),
      status_code: response.status,
      ok: response.ok,
      body_status: typeof payload?.status === "string" ? payload.status : null,
      database_connected: payload?.checks?.database?.connected === true || payload?.database?.connected === true
    };
  } catch (error) {
    return { checked_at: new Date().toISOString(), error: error?.name || "FETCH_FAILED" };
  }
}

function websitePortListening() {
  return new Promise(resolveListening => {
    const socket = net.createConnection({ host: "127.0.0.1", port: webPort });
    const timer = setTimeout(() => { socket.destroy(); resolveListening(false); }, 1000);
    socket.once("connect", () => { clearTimeout(timer); socket.destroy(); resolveListening(true); });
    socket.once("error", () => { clearTimeout(timer); resolveListening(false); });
  });
}

async function captureFailureProbes() {
  const listening = await websitePortListening();
  // Only query the loopback HTTP endpoints while our own child is still alive.
  // After teardown the same port could have been claimed by an unrelated app.
  const mayProbeManagedWebsite = Boolean(server && server.exitCode === null && websiteStartedAt);
  const [health, ready] = mayProbeManagedWebsite
    ? await Promise.all([probeEndpoint("/api/health"), probeEndpoint("/api/ready")])
    : [null, null];
  return { port_listening_on_loopback: listening, health, readiness: ready };
}

async function persistFailureDiagnostics() {
  const payload = {
    generated_at: new Date().toISOString(),
    target: { host: "127.0.0.1", website_port: webPort, postgres_port: pgPort, database_name: "postgres" },
    failure_reason: scrubDiagnosticText(failureReason),
    postgres_program_directory: pgBin,
    postgres_version: postgresVersion,
    postgres_process_context: { platform: process.platform, architecture: process.arch, node_version: process.version, windows_release: process.platform === "win32" ? release() : null },
    postgres_preflight: postgresPreflight,
    postgres_commands: postgresCommands,
    temporary_directory_state_before_cleanup: temporaryDirectoryStateBeforeCleanup,
    temporary_directory_state_after_cleanup: await inspectTemporaryDirectory(),
    website_process: {
      started: Boolean(websiteStartedAt),
      started_at: websiteStartedAt,
      pid: server?.pid || null,
      exit_code: server?.exitCode ?? websiteExited?.code ?? null,
      signal: server?.signalCode || websiteExited?.signal || null,
      process_error: scrubDiagnosticText(websiteProcessError)
    },
    initial_port_was_free: websiteStartAllowedPortFree,
    readiness_at_timeout: readinessProbe,
    probes_when_failure_was_observed: failureProbeSnapshot,
    probes_after_cleanup: { port_listening_on_loopback: await websitePortListening() },
    stdout_tail: scrubDiagnosticText(websiteStdout),
    stderr_tail: scrubDiagnosticText(websiteStderr),
    cleanup: { website_stopped_and_verified: websiteStoppedForDiagnostics, postgres_start_attempted: postgresStartAttempted, postgres_stopped_and_verified: clusterSafeToRemove, bootstrap_password_removed: passwordRemovedForDiagnostics, session_directory_removed: sessionDirectoryRemovedForDiagnostics },
    credentials_or_tokens_included: false
  };
  await writeFile(diagnosticsPath, `${JSON.stringify(payload, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  console.error(`Bereinigte Startdiagnose außerhalb des Wegwerf-Datenbankordners: ${diagnosticsPath}`);
}

async function api(path, { method = "GET", body, cookie, headers = {} } = {}) {
  const response = await fetch(`http://127.0.0.1:${webPort}${path}`, {
    method,
    headers: {
      origin: `http://127.0.0.1:${webPort}`,
      ...(cookie ? { cookie } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000)
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text.slice(0, 300) }; }
  const cookies = response.headers.getSetCookie?.() || (response.headers.get("set-cookie") ? [response.headers.get("set-cookie")] : []);
  return { status: response.status, data, cookie: cookies.find(value => value.startsWith("cfs_session="))?.split(";")[0] || "" };
}

async function createAccount(email, password, displayName) {
  const result = await api("/api/account/register", {
    method: "POST",
    body: { email, password, display_name: displayName, terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true }
  });
  assert.equal(result.status, 201, `Synthetic account setup failed (${result.status}); see private website log.`);
  assert(result.cookie, "Registration did not issue a local session cookie.");
  await adminClient.query("update accounts set email_verified_at=now() where id=$1", [result.data.account.id]);
  return { id: result.data.account.id, cookie: result.cookie };
}

try {
  await mkdir(uploadRoot, { recursive: true });
  await verifyWritableSessionDirectory();
  const version = await runPostgresCommand("version", "postgres.exe", ["--version"], 10_000);
  if (version.code !== 0 || version.timedOut || !/PostgreSQL\)?\s+18\./i.test(`${version.stdout} ${version.stderr}`)) {
    const diag = postgresCommands.at(-1);
    throw new Error(`REFUSED: PostgreSQL version preflight failed (classification=${diag.classification}, exit_code=${diag.exit_code}, timed_out=${diag.timed_out}).`);
  }
  await writeFile(passwordFile, pgPassword, { encoding: "utf8", flag: "wx" });
  const init = await runPostgresCommand("initdb", "initdb.exe", ["-D", dataDir, "-U", pgUser, `--pwfile=${passwordFile}`, "--auth-host=scram-sha-256", "--auth-local=scram-sha-256", "--encoding=UTF8", "--no-locale"], 120_000);
  if (init.code !== 0 || init.timedOut) {
    const diag = postgresCommands.at(-1);
    throw new Error(`REFUSED: isolated PostgreSQL initdb failed (classification=${diag.classification}, exit_code=${diag.exit_code}, signal=${diag.signal || "none"}, timed_out=${diag.timed_out}).`);
  }
  await rm(passwordFile, { force: true });
  await assertPathAbsent(passwordFile, "bootstrap password file");
  passwordRemovedForDiagnostics = true;

  clusterSafeToRemove = false;
  postgresStartAttempted = true;
  const start = await pgCtl("start");
  const status = await pgCtl("status");
  postgresStarted = status.code === 0;
  if (status.code === 3) clusterSafeToRemove = true;
  if (start.code !== 0 || start.timedOut || !postgresStarted) {
    const diag = postgresCommands.findLast(item => item.phase === "pg_ctl_start");
    throw new Error(`REFUSED: isolated PostgreSQL pg_ctl start failed (classification=${diag?.classification || "not_recorded"}, exit_code=${diag?.exit_code ?? "unknown"}, signal=${diag?.signal || "none"}, timed_out=${diag?.timed_out ?? false}, status_verified=${postgresStarted}).`);
  }
  const ready = await runPostgresCommand("pg_isready", "pg_isready.exe", ["-h", "127.0.0.1", "-p", String(pgPort), "-U", pgUser, "-t", "5"], 10000);
  if (ready.code !== 0 || ready.timedOut) {
    const diag = postgresCommands.at(-1);
    throw new Error(`REFUSED: isolated PostgreSQL readiness failed (classification=${diag.classification}, exit_code=${diag.exit_code}, timed_out=${diag.timed_out}).`);
  }

  const localEnv = {
    ...baseEnv, HOST: "127.0.0.1", PORT: String(webPort), APP_BASE_URL: `http://127.0.0.1:${webPort}`,
    DATABASE_URL: databaseUrl.toString(), DATABASE_SSL: "false", NODE_ENV: "test", SESSION_SECRET: randomBytes(48).toString("base64url"),
    LAUNCHER_DEVICE_SIGNING_SECRET: randomBytes(48).toString("base64url"),
    MIGRATION_BASELINE_ON_START: "no", CFS_CI_DATABASE_ACCEPTANCE: "yes", CFS_CI_ADMIN_EMAILS: adminEmail,
    ASSET_UPLOAD_ROOT: uploadRoot, PAYPAL_MODE: "disabled"
  };
  const migration = await runOwnedProcess(process.execPath, ["scripts/migrate.js"], { cwd: root, env: localEnv, timeoutMs: 180_000 });
  if (migration.code !== 0 || migration.timedOut) throw new Error("REFUSED: local registered migrations 001-037 and 042 failed. Feature drafts 038-041 were not loaded.");

  server = spawn(process.execPath, ["scripts/start.js"], { cwd: root, env: localEnv, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  websiteStartedAt = new Date().toISOString();
  server.stdout.on("data", chunk => { websiteStdout = appendTail(websiteStdout, chunk.toString()); });
  server.stderr.on("data", chunk => { websiteStderr = appendTail(websiteStderr, chunk.toString()); });
  server.once("error", error => { websiteProcessError = error?.message || "SPAWN_FAILED"; });
  server.once("exit", (code, signal) => { websiteExited = { at: new Date().toISOString(), code, signal }; });
  await waitReady();
  await adminClient.connect();
  adminClientConnected = true;
  const admin = await createAccount(adminEmail, adminPassword, "Lokaler Test-Admin");
  await adminClient.query("update accounts set role='admin' where id=$1", [admin.id]);
  const creator = await createAccount(creatorEmail, creatorPassword, "Lokaler Test-Creator");
  const loginAcceptance = await runLocalPasswordLoginAcceptance({
    baseUrl: `http://127.0.0.1:${webPort}`,
    creator: { email: creatorEmail, password: creatorPassword },
    admin: { email: adminEmail, password: adminPassword }
  });
  creator.cookie = loginAcceptance.creatorCookie;
  admin.cookie = loginAcceptance.adminCookie;
  console.log(`Regulärer Passwort-Login: ${loginAcceptance.checks.length} synthetische Creator-/Admin-Prüfungen PASS.`);

  const registration = await api("/api/launcher/devices/register", {
    method: "POST",
    body: { machine_name: "Synthetisches lokales Testgerät", client_version: "local-acceptance" }
  });
  assert.equal(registration.status, 201, `Synthetic launcher registration failed (${registration.status}); no credential is printed.`);
  const deviceId = registration.data?.device?.id;
  const deviceToken = registration.data?.device_token;
  const userCode = registration.data?.device?.user_code;
  assert.match(deviceId || "", /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, "Launcher registration did not return a valid synthetic device ID.");
  assert.equal(registration.data?.device?.status, "pending", "New launcher devices must remain unpaired until explicit creator confirmation.");
  assert.match(deviceToken || "", /^cfsd_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/, "Launcher registration did not issue an opaque signed local credential.");
  assert.match(userCode || "", /^[A-F0-9]{10}$/, "Launcher registration did not issue a bounded one-time pairing code.");
  const creatorConfirmation = await api("/api/creator/launcher/device-link/confirm", {
    method: "POST", cookie: creator.cookie, body: { user_code: userCode }
  });
  assert.equal(creatorConfirmation.status, 200, "Creator could not explicitly pair the synthetic device.");
  assert.equal(creatorConfirmation.data?.device?.id, deviceId);
  const creatorDevices = await api("/api/creator/launcher/devices", { cookie: creator.cookie });
  assert.equal(creatorDevices.status, 200);
  assert(creatorDevices.data?.devices?.some(device => device.id === deviceId), "Paired device is missing from its owner's list.");
  assert(!JSON.stringify(creatorDevices.data).includes(deviceToken), "Device credentials must never be exposed in account device lists.");
  const adminDevices = await api("/api/creator/launcher/devices", { cookie: admin.cookie });
  assert.equal(adminDevices.status, 200);
  assert(!adminDevices.data?.devices?.some(device => device.id === deviceId), "Another account must not see the creator's launcher device.");
  const heartbeat = await api("/api/launcher/heartbeat", {
    method: "POST",
    body: { obs: { connected: false, version: "synthetic-check-only" } },
    headers: { "x-cfs-device-id": deviceId, "x-cfs-device-token": deviceToken }
  });
  assert.equal(heartbeat.status, 200, "Paired synthetic device could not send a signed heartbeat.");
  const revocation = await api(`/api/creator/launcher/devices/${encodeURIComponent(deviceId)}`, { method: "DELETE", cookie: creator.cookie });
  assert.equal(revocation.status, 200);
  assert.equal(revocation.data?.revoked, true);
  const revokedHeartbeat = await api("/api/launcher/heartbeat", {
    method: "POST",
    body: {},
    headers: { "x-cfs-device-id": deviceId, "x-cfs-device-token": deviceToken }
  });
  assert.equal(revokedHeartbeat.status, 403, "Revoked synthetic device credentials must stop authorizing requests.");
  assert.equal(revokedHeartbeat.data?.error, "DEVICE_REVOKED");

  const project = await api("/api/creator/projects", { method: "POST", cookie: creator.cookie, body: { kind: "widget", name: "Lokales Testprojekt", data: { synthetic: true, source: "local-codex-session" } } });
  assert.equal(project.status, 201, "Synthetic creator project was not created.");

  const mp4 = Buffer.alloc(24);
  mp4.writeUInt32BE(24, 0); mp4.write("ftyp", 4, "ascii"); mp4.write("isom", 8, "ascii"); mp4.writeUInt32BE(0, 12); mp4.write("isom", 16, "ascii"); mp4.write("cfs!", 20, "ascii");
  const mediaResponse = await fetch(`http://127.0.0.1:${webPort}/api/creator/media/videos`, {
    method: "POST", headers: { origin: `http://127.0.0.1:${webPort}`, cookie: creator.cookie, "content-type": "video/mp4", "x-cfs-file-name": "lokales-testmedium.mp4", "x-cfs-duration-ms": "1000" }, body: mp4, signal: AbortSignal.timeout(10000)
  });
  assert.equal(mediaResponse.status, 201, "Synthetic creator test media was not stored in the session-local upload volume.");

  console.log("\nCFS-ZOCKT INTERAKTIVE LOKALE SITZUNG – Loopback-only, synthetische Daten\n");
  console.log(`Website: http://127.0.0.1:${webPort}`);
  console.log(`Admin:   ${adminEmail}  | Passwort: ${adminPassword}`);
  console.log(`Creator: ${creatorEmail}  | Passwort: ${creatorPassword}`);
  console.log(`Testdatenbank, Projekte und Uploads bleiben bis zum Beenden in: ${sessionDir}`);
  console.log("Es werden keine externen Provider-, Publishing-, Commerce- oder Billing-Konfigurationen geerbt.");
  console.log("Mit Ctrl+C kontrolliert beenden; Website, PostgreSQL, synthetische Daten und Uploads werden danach entfernt.\n");
  exitCode = 0;
  await new Promise((resolveStop, rejectStop) => {
    const onSignal = () => resolveStop();
    const onExit = code => rejectStop(new Error(`Website stopped unexpectedly with exit code ${code}.`));
    process.once("SIGINT", onSignal);
    process.once("SIGTERM", onSignal);
    server.once("exit", onExit);
  });
} catch (error) {
  failureReason = error?.message || "Unknown local session startup failure.";
  failureProbeSnapshot = await captureFailureProbes();
  console.error(`LOCAL SESSION FAILED: ${scrubDiagnosticText(failureReason)}`);
  exitCode = 1;
} finally {
  if (adminClientConnected) await adminClient.end().catch(() => {});
  if (server) {
    websiteStoppedForDiagnostics = await terminateOwnedProcessTree(server).catch(() => false);
    if (!websiteStoppedForDiagnostics) {
      exitCode = 1;
      failureReason ||= "Website process stop could not be verified; owned session files must be preserved.";
    }
  }
  if (postgresStartAttempted) {
    const beforeStop = await pgCtl("status").catch(() => ({ code: null, timedOut: true }));
    if (beforeStop.code === 0) {
      const stopped = await pgCtl("stop").catch(() => ({ code: null, timedOut: true }));
      const afterStop = await pgCtl("status").catch(() => ({ code: null, timedOut: true }));
      clusterSafeToRemove = stopped.code === 0 && !stopped.timedOut && afterStop.code === 3;
    } else clusterSafeToRemove = beforeStop.code === 3 && !beforeStop.timedOut;
  }
  temporaryDirectoryStateBeforeCleanup = await inspectTemporaryDirectory().catch(() => ({ inspection: "failed" }));
  await rm(passwordFile, { force: true }).catch(() => {});
  const passwordRemoved = await pathIsAbsent(passwordFile);
  passwordRemovedForDiagnostics = passwordRemoved;
  if (websiteStoppedForDiagnostics && clusterSafeToRemove && passwordRemoved) {
    await rm(sessionDir, { recursive: true, force: true }).catch(() => {});
    sessionDirectoryRemovedForDiagnostics = await pathIsAbsent(sessionDir);
    if (!sessionDirectoryRemovedForDiagnostics) {
      exitCode = 1;
      failureReason ||= "Cleanup verification failed; the owned temporary session directory still exists.";
      console.error(`CLEANUP BLOCKED: temporary session directory could not be verified as removed: ${sessionDir}`);
    } else console.log("LOCAL SESSION CLEANUP: PostgreSQL stopped, private temporary data and credentials removed.");
  } else {
    exitCode = 1;
    failureReason ||= "Cleanup verification failed; owned database artifacts were preserved.";
    console.error(`CLEANUP BLOCKED: website/PostgreSQL stop or password-file removal is unconfirmed. Preserve the private diagnostic directory: ${sessionDir}`);
  }
  if (exitCode !== 0) {
    failureProbeSnapshot ||= await captureFailureProbes();
    await persistFailureDiagnostics().catch(error => console.error(`DIAGNOSTICS WRITE FAILED: ${scrubDiagnosticText(error?.message || error)}`));
  } else {
    await rm(diagnosticsDir, { recursive: true, force: true }).catch(() => {});
    if (!(await pathIsAbsent(diagnosticsDir))) {
      exitCode = 1;
      console.error(`CLEANUP BLOCKED: diagnostics temporary directory could not be verified as removed: ${diagnosticsDir}`);
      process.exitCode = exitCode;
    }
  }
  if (exitCode !== 0) process.exitCode = exitCode;
}

async function pathIsAbsent(path) {
  try { await access(path); return false; } catch (error) { return error?.code === "ENOENT"; }
}

async function assertPathAbsent(path, label) {
  if (!(await pathIsAbsent(path))) throw new Error(`REFUSED: ${label} could not be removed from the temporary session.`);
}

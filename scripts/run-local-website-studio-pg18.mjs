import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { runOwnedProcess } from "./lib/owned-process.mjs";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const pgBin = process.env.PG18_BIN || "C:\\Program Files\\PostgreSQL\\18\\bin";
const port = 64549;
const headed = process.argv.includes("--headed");
const testScript = "scripts/test-website-studio-existing-pg.mjs";
const captureRoot = join(tmpdir(), `cfs-local-website-studio-captures-${randomUUID()}`);

if (process.env.CFS_LOCAL_PG18_ACCEPTANCE !== "yes") {
  throw new Error("REFUSED: explicitly opt in with CFS_LOCAL_PG18_ACCEPTANCE=yes.");
}
if (process.env.NODE_ENV === "production" || process.env.RENDER || process.env.NEON_DATABASE_URL) {
  throw new Error("REFUSED: this local acceptance runner cannot run in a production or cloud service environment.");
}
if (process.env.DATABASE_URL || process.env.WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL) {
  throw new Error("REFUSED: unset inherited database URLs first; the runner creates and owns its own temporary PostgreSQL cluster.");
}

for (const binary of ["initdb.exe", "pg_ctl.exe", "pg_isready.exe"]) {
  await access(join(pgBin, binary)).catch(() => {
    throw new Error(`REFUSED: required local PostgreSQL 18 binary is missing: ${binary}`);
  });
}

async function portIsFree(selectedPort) {
  return await new Promise(resolvePort => {
    const probe = net.createServer();
    probe.once("error", () => resolvePort(false));
    probe.listen(selectedPort, "127.0.0.1", () => probe.close(() => resolvePort(true)));
  });
}

const run = (executable, args, { env = process.env, timeoutMs = 120_000 } = {}) =>
  runOwnedProcess(executable, args, { cwd: root, env, timeoutMs });

function pgCtlArgs(dataDir, action) {
  if (action === "start") return ["-D", dataDir, "-l", logFile, "-o", `-h 127.0.0.1 -p ${port}`, "-w", "start"];
  if (action === "stop") return ["-D", dataDir, "-m", "fast", "-w", "stop"];
  return ["-D", dataDir, "status"];
}

assert(await portIsFree(port), `REFUSED: 127.0.0.1:${port} is already in use; no process will be stopped.`);
const tempRoot = await mkdtemp(join(tmpdir(), "cfs-local-pg18-website-studio-"));
const resolvedTempRoot = resolve(tempRoot);
const normalizedTemp = resolve(tmpdir()).replace(/[\\/]+$/, "") + "\\";
assert(resolvedTempRoot.toLowerCase().startsWith(normalizedTemp.toLowerCase()),
  "REFUSED: temporary cluster directory is outside the system temp root.");
const dataDir = join(tempRoot, "data");
const uploadRoot = join(tempRoot, "uploads");
const logFile = join(tempRoot, "postgres.log");
const passwordFile = join(tempRoot, "bootstrap-password.txt");
const adminUser = `cfs_test_${randomBytes(4).toString("hex")}`;
const password = randomBytes(32).toString("base64url");
const databaseUrl = new URL(`postgresql://${encodeURIComponent(adminUser)}:${encodeURIComponent(password)}@127.0.0.1:${port}/postgres`);
let startAttempted = false;
let safeToRemoveCluster = true;
let resultCode = 1;

try {
  await mkdir(uploadRoot, { recursive: true });
  await mkdir(captureRoot, { recursive: true });
  await writeFile(passwordFile, password, { encoding: "utf8", mode: 0o600, flag: "wx" });

  console.log("LOCAL PG18 ACCEPTANCE: initialize a new loopback-only temporary cluster");
  let result = await run(join(pgBin, "initdb.exe"), [
    "-D", dataDir, "-U", adminUser, `--pwfile=${passwordFile}`,
    "--auth-host=scram-sha-256", "--auth-local=scram-sha-256", "--encoding=UTF8", "--no-locale"
  ], { timeoutMs: 120_000 });
  if (result.code !== 0 || result.timedOut) throw new Error("initdb failed; see local PostgreSQL output above.");

  console.log("LOCAL PG18 ACCEPTANCE: start the owned temporary PostgreSQL instance");
  startAttempted = true;
  safeToRemoveCluster = false;
  const start = await run(join(pgBin, "pg_ctl.exe"), pgCtlArgs(dataDir, "start"), { timeoutMs: 60_000 });
  const statusAfterStart = await run(join(pgBin, "pg_ctl.exe"), pgCtlArgs(dataDir, "status"), { timeoutMs: 10_000 });
  const serverStarted = statusAfterStart.code === 0;
  if (statusAfterStart.code === 3) safeToRemoveCluster = true;
  if (start.code !== 0 || start.timedOut || !serverStarted) {
    throw new Error(`pg_ctl start failed (exit=${start.code ?? "unknown"}, timeout=${start.timedOut}); temporary-cluster status was ${statusAfterStart.code ?? "unknown"}.`);
  }

  const ready = await run(join(pgBin, "pg_isready.exe"), ["-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-t", "5"], { timeoutMs: 10_000 });
  if (ready.code !== 0) throw new Error("The isolated PostgreSQL cluster did not become ready.");

  console.log(`LOCAL PG18 ACCEPTANCE: run migration and authenticated browser checks${headed ? " (visible browser)" : ""}`);
  const childEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl.toString(),
    WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL: databaseUrl.toString(),
    DATABASE_SSL: "false",
    NODE_ENV: "test",
    CFS_CI_DATABASE_ACCEPTANCE: "yes",
    CFS_BROWSER_ACCEPTANCE: "yes",
    CFS_BROWSER_ENGINE: "native",
    CFS_BROWSER_HEADLESS: headed ? "no" : "yes",
    CFS_BROWSER_TEST_SCRIPT: "scripts/test-authenticated-browser.mjs",
    CFS_BROWSER_CAPTURE_ROOT: captureRoot,
    ASSET_UPLOAD_ROOT: uploadRoot,
    MIGRATION_BASELINE_ON_START: "no",
    SESSION_SECRET: randomBytes(48).toString("base64url")
  };
  const test = await run(process.execPath, [testScript], { env: childEnv, timeoutMs: 30 * 60_000 });
  if (test.timedOut) throw new Error("The authenticated local test exceeded 30 minutes and was stopped.");
  if (test.code !== 0) throw new Error(`The isolated migration/browser test failed with exit code ${test.code ?? "unknown"}.`);
  resultCode = 0;
} finally {
  let cleanupFailed = false;
  if (startAttempted) {
    const status = await run(join(pgBin, "pg_ctl.exe"), pgCtlArgs(dataDir, "status"), { timeoutMs: 10_000 }).catch(() => ({ code: null, timedOut: true }));
    if (status.code === 0) {
      const stopped = await run(join(pgBin, "pg_ctl.exe"), pgCtlArgs(dataDir, "stop"), { timeoutMs: 30_000 }).catch(() => ({ code: null, timedOut: true }));
      const afterStop = await run(join(pgBin, "pg_ctl.exe"), pgCtlArgs(dataDir, "status"), { timeoutMs: 10_000 }).catch(() => ({ code: null, timedOut: true }));
      safeToRemoveCluster = afterStop.code === 3 && stopped.code === 0 && !stopped.timedOut;
    } else {
      safeToRemoveCluster = status.code === 3 && !status.timedOut;
    }
    if (!safeToRemoveCluster) {
      cleanupFailed = true;
      console.error(`CLEANUP BLOCKED: PostgreSQL stop is not verified for this temporary data directory. Its process was not force-killed; preserve the private directory for inspection: ${tempRoot}`);
    }
  }

  await rm(passwordFile, { force: true }).catch(() => {});
  let passwordRemoved = false;
  try { await access(passwordFile); }
  catch (error) { passwordRemoved = error?.code === "ENOENT"; }
  if (!passwordRemoved) {
    cleanupFailed = true;
    console.error(`CLEANUP BLOCKED: temporary bootstrap-password file could not be confirmed absent: ${passwordFile}`);
  }

  if (safeToRemoveCluster && passwordRemoved) {
    await rm(resolvedTempRoot, { recursive: true, force: true }).catch(() => {});
    try { await access(resolvedTempRoot); }
    catch (error) { safeToRemoveCluster = error?.code === "ENOENT"; }
    if (!safeToRemoveCluster) {
      cleanupFailed = true;
      console.error(`CLEANUP BLOCKED: temporary cluster directory remains and was not removed: ${resolvedTempRoot}`);
    }
  }
  if (cleanupFailed) resultCode = 1;
}

if (resultCode === 0) {
  console.log(`LOCAL PG18 ACCEPTANCE: PASS; screenshots and sanitized report retained at ${captureRoot}`);
} else {
  process.exitCode = 1;
}

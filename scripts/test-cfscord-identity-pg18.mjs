import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (process.platform !== "win32") throw new Error("This one-command acceptance runner currently requires the local Windows PostgreSQL 18 tools.");
if (process.env.CFS_ECOSYSTEM_IDENTITY_BROWSER_ACCEPTANCE !== "yes") {
  throw new Error("REFUSED: set CFS_ECOSYSTEM_IDENTITY_BROWSER_ACCEPTANCE=yes for this disposable two-database browser acceptance.");
}
const websiteRoot = resolve(fileURLToPath(new URL("../", import.meta.url)));
const cfscordRoot = resolve(String(process.env.CFS_CFSCORD_ROOT || "C:\\Users\\cstau\\Documents\\Codex\\CFScord-identity-spike-20261230"));
const cfsAiRoot = resolve(String(process.env.CFS_AI_ROOT || ""));
const computeRoot = resolve(String(process.env.CFS_AI_COMPUTE_ROOT || ""));
const pgBin = process.env.CFS_PG18_BIN || "C:\\Program Files\\PostgreSQL\\18\\bin";
const tool = name => join(pgBin, `${name}.exe`);
for (const name of ["initdb", "pg_ctl", "pg_isready", "createdb", "psql", "pg_dump", "pg_restore"]) {
  const result = await import("node:fs/promises").then(fs => fs.access(tool(name)).then(() => true, () => false));
  if (!result) throw new Error(`REFUSED: PostgreSQL 18 tool not found (${name}); no process or database was changed.`);
}
await import("node:fs/promises").then(fs => fs.access(join(cfscordRoot, "node_modules/prisma/build/index.js")));
await import("node:fs/promises").then(fs => fs.access(join(cfsAiRoot, "cfs_ai/knowledge_service.py")));
await import("node:fs/promises").then(fs => fs.access(join(cfsAiRoot, "docs/product-knowledge-v1.json")));
await import("node:fs/promises").then(fs => fs.access(join(computeRoot, "research/vnpu/r78-evidence-status.md")));

const envNames = ["DATABASE_URL", "DATABASE_SSL", "SESSION_SECRET", "CFSCORD_TEST_DATABASE_URL", "CFSCORD_ROOT", "CFS_CI_DATABASE_ACCEPTANCE", "CFS_CFSCORD_IDENTITY_BROWSER_ACCEPTANCE", "CFS_LOCAL_INTERACTIVE_ACCEPTANCE", "CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED", "CFS_ECOSYSTEM_OUTBOX_WORKER", "CFS_ECOSYSTEM_RUNTIME", "CFS_AI_MUSIC_FEEDBACK_ENABLED", "CFS_ECOSYSTEM_MEDIA_ENABLED", "CFS_ECOSYSTEM_CFSCORD_SHARED_KEY", "CFS_MEDIA_UPLOADS_ENABLED", "ASSET_UPLOAD_ROOT", "PGPASSWORD", "CFS_CFSCORD_IDENTITY_PG_ACCEPTANCE"];
const originalEnv = Object.fromEntries(envNames.map(name => [name, process.env[name]]));
const tempRoot = await mkdtemp(join(tmpdir(), "cfs-identity-e2e-"));
const dataDir = join(tempRoot, "data");
const passwordFile = join(tempRoot, "initdb-password.txt");
const logFile = join(tempRoot, "postgres.log");
const password = `CfsIdentityE2e_${randomBytes(32).toString("base64url")}`;
const adminUser = "cfs_identity_e2e_admin";
let portServer;
let pgStarted = false;
let runFailure = null;

function run(file, args, { cwd = websiteRoot, env = process.env, timeout = 120_000 } = {}) {
  const result = spawnSync(file, args, { cwd, env, encoding: "utf8", windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.status !== 0) {
    let detail = `${result.stdout || ""}\n${result.stderr || ""}\n${result.error?.message || ""}`.trim();
    detail = detail.replaceAll(password, "[redacted]").replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+@/gi, "$1[redacted]@");
    throw new Error(`Isolated local acceptance command failed (${result.status ?? result.signal ?? "spawn"}): ${file.split(/[\\/]/).at(-1)}. ${detail.slice(-3000)}`);
  }
  return result.stdout.trim();
}

async function allocatePort() {
  portServer = createServer();
  await new Promise((resolveListen, reject) => { portServer.once("error", reject); portServer.listen(0, "127.0.0.1", resolveListen); });
  const value = portServer.address().port;
  await new Promise(resolveClose => portServer.close(resolveClose));
  portServer = null;
  return value;
}

try {
  const port = await allocatePort();
  await mkdir(dataDir, { recursive: false });
  await writeFile(passwordFile, password, { encoding: "ascii", flag: "wx" });
  run(tool("initdb"), ["-D", dataDir, "-U", adminUser, `--pwfile=${passwordFile}`, "--auth-host=scram-sha-256", "--auth-local=scram-sha-256", "--encoding=UTF8", "--no-locale"]);
  await rm(passwordFile, { force: true });
  // On Windows pg_ctl may report “server started” but keep its wrapper process
  // alive until the spawn timeout. Treat readiness as authoritative, not the
  // wrapper's process lifetime, and still fail if the server never accepts.
  let startResult = spawnSync(tool("pg_ctl"), ["-D", dataDir, "-o", `-h 127.0.0.1 -p ${port}`, "-l", logFile, "-w", "start"], {
    cwd: websiteRoot, env: process.env, encoding: "utf8", windowsHide: true, timeout: 15_000, maxBuffer: 8 * 1024 * 1024,
  });
  const pgEnv = { ...process.env, PGPASSWORD: password };
  const probeReady = () => spawnSync(tool("pg_isready"), ["-h", "127.0.0.1", "-p", String(port), "-U", adminUser], {
    env: pgEnv, windowsHide: true, timeout: 2_500,
  }).status === 0;
  const waitForPgReady = async () => {
    for (let attempt = 0; attempt < 120; attempt++) {
      if (probeReady()) return true;
      await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
    }
    return false;
  };
  if (!startResult.error && startResult.status === 0) pgStarted = true;
  else if (startResult.error?.code === "ETIMEDOUT" && await waitForPgReady()) pgStarted = true;
  else {
    const detail = `${startResult.stdout || ""}\n${startResult.stderr || ""}\n${startResult.error?.message || ""}`.trim();
    throw new Error(`Isolated PostgreSQL 18 did not start cleanly: ${detail.slice(-1000)}`);
  }
  startResult = null;
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    const probe = spawnSync(tool("pg_isready"), ["-h", "127.0.0.1", "-p", String(port), "-U", adminUser], { env: pgEnv, windowsHide: true, timeout: 2500 });
    if (probe.status === 0) { ready = true; break; }
    await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
  }
  assert.equal(ready, true, "ephemeral PostgreSQL 18 must be local and ready");
  const createEnv = { ...process.env, PGPASSWORD: password };
  for (const name of ["cfs_identity_website", "cfs_identity_cfscord"]) {
    run(tool("createdb"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, name], { env: createEnv });
  }
  const encoded = encodeURIComponent(password);
  const websiteUrl = `postgresql://${adminUser}:${encoded}@127.0.0.1:${port}/cfs_identity_website`;
  const cfscordUrl = `postgresql://${adminUser}:${encoded}@127.0.0.1:${port}/cfs_identity_cfscord?schema=public`;
  const knowledgeDb = join(tempRoot, "approved-product-knowledge.sqlite3");
  const aiKeys = { website: randomBytes(32).toString("hex"), cfscord: randomBytes(32).toString("hex"), compute: randomBytes(32).toString("hex") };
  const knowledgeBundlePath = join(cfsAiRoot, "docs/product-knowledge-v1.json");
  const knowledgeBundle = JSON.parse(await readFile(knowledgeBundlePath, "utf8"));
  const sourceCheckoutRoots = { website: websiteRoot, cfscord: cfscordRoot, compute: computeRoot };
  const pinnedSourceRoots = {};
  const materializedSources = new Set();
  for (const item of knowledgeBundle.entries) {
    const checkout = sourceCheckoutRoots[item.source_id];
    if (!checkout || !/^[a-f0-9]{40}$/i.test(item.source_commit) || !item.source_path || item.source_path.split(/[\\/]/).some(part => !part || part === "." || part === "..")) {
      throw new Error("REFUSED: reviewed knowledge source metadata is invalid.");
    }
    const result = spawnSync("git", ["show", `${item.source_commit}:${item.source_path}`], { cwd: checkout, encoding: null, windowsHide: true, timeout: 15_000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error || result.status !== 0 || !Buffer.isBuffer(result.stdout)) throw new Error(`REFUSED: pinned knowledge source is not available in the local repository (${item.source_id}).`);
    const sourceRoot = join(tempRoot, "pinned-knowledge-sources", item.source_id);
    const sourcePath = resolve(sourceRoot, item.source_path);
    if (!sourcePath.startsWith(`${resolve(sourceRoot)}\\`)) throw new Error("REFUSED: reviewed knowledge source path escapes its temporary root.");
    const sourceKey = `${item.source_id}:${item.source_commit}:${item.source_path}`;
    if (!materializedSources.has(sourceKey)) {
      await mkdir(resolve(sourcePath, ".."), { recursive: true });
      await writeFile(sourcePath, result.stdout, { flag: "wx" });
      materializedSources.add(sourceKey);
    }
    pinnedSourceRoots[item.source_id] = sourceRoot;
  }
  const importBundle = String.raw`from pathlib import Path
from cfs_ai.knowledge_store import SQLiteKnowledgeStore
from cfs_ai.product_knowledge import import_reviewed_bundle
with SQLiteKnowledgeStore(Path(r'''${knowledgeDb}''')) as store:
    ids = import_reviewed_bundle(store, Path(r'''${join(cfsAiRoot, "docs/product-knowledge-v1.json")}'''), {
        'website': Path(r'''${pinnedSourceRoots.website}'''), 'cfscord': Path(r'''${pinnedSourceRoots.cfscord}'''), 'compute': Path(r'''${pinnedSourceRoots.compute}''')
    }, reviewer_id='local-e2e-source-verifier')
    print(f'Imported {len(ids)} verified source-pinned product facts.')
`;
  run("python", ["-c", importBundle], { cwd: cfsAiRoot, env: { ...process.env, PYTHONPATH: cfsAiRoot } });
  const knowledgePort = await allocatePort();
  const ecosystemSharedKey = randomBytes(32).toString("hex");
  const knowledgeUrl = `http://127.0.0.1:${knowledgePort}`;
  const websiteEnv = { ...process.env, DATABASE_URL: websiteUrl, DATABASE_SSL: "false", CFS_CI_DATABASE_ACCEPTANCE: "yes", SESSION_SECRET: `cfs-e2e-${randomBytes(48).toString("base64url")}` };
  console.log("Applying Website migrations to the disposable Website database.");
  run(process.execPath, ["scripts/migrate.js"], { cwd: websiteRoot, env: websiteEnv });
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/CFSCORD_IDENTITY_CODES_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/ECOSYSTEM_MUSIC_FEEDBACK_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/ECOSYSTEM_MEDIA_SHARING_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  // The actual Website link receiver reads an opaque CFScord account-deletion
  // fence before accepting a new link. Keep this unregistered schema in the
  // same disposable Website database so the real signed identity route can
  // be exercised without weakening its fail-closed check.
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/ECOSYSTEM_CFSCORD_DELETION_RECEIVER_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  // The browser acceptance enables local transactional link-event delivery.
  // Keep the outbox schema unregistered in production manifests, but create it
  // in this owned disposable Website database before starting either app.
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/ECOSYSTEM_EVENT_OUTBOX_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  console.log("Applying CFScord migrations to its separate disposable CFScord database.");
  // A fresh CFS_CFSCORD_ROOT worktree has dependencies but no generated client.
  // Generate it from that checkout's own schema before either migrations or
  // the actual Next.js application starts; never rely on another worktree's
  // ignored generated files.
  run(process.execPath, [join(cfscordRoot, "node_modules/prisma/build/index.js"), "generate"], { cwd: cfscordRoot, env: { ...process.env, DATABASE_URL: cfscordUrl } });
  run(process.execPath, [join(cfscordRoot, "node_modules/prisma/build/index.js"), "migrate", "deploy"], { cwd: cfscordRoot, env: { ...process.env, DATABASE_URL: cfscordUrl } });
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_cfscord", "-v", "ON_ERROR_STOP=1", "-f", join(cfscordRoot, "docs/operations/ECOSYSTEM_MUSIC_WORLD_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  // Signed event and restore-fence acceptance requires the separate local-only
  // inbox/version tombstone draft. It remains outside every product manifest.
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_cfscord", "-v", "ON_ERROR_STOP=1", "-f", join(cfscordRoot, "docs/operations/ECOSYSTEM_EVENT_INBOX_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  // The account-deletion schema remains an unregistered draft. Apply it only
  // to this owned disposable database so the authenticated route test exercises
  // real PostgreSQL constraints without touching a product migration manifest.
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_cfscord", "-v", "ON_ERROR_STOP=1", "-f", join(cfscordRoot, "prisma/drafts/auftrag17-account-deletion.sql")], { env: { ...process.env, PGPASSWORD: password } });
  // The unregistered draft schemas must be safe to re-apply on a disposable DB.
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_website", "-v", "ON_ERROR_STOP=1", "-f", join(websiteRoot, "docs/operations/ECOSYSTEM_MEDIA_SHARING_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });
  run(tool("psql"), ["-w", "-h", "127.0.0.1", "-p", String(port), "-U", adminUser, "-d", "cfs_identity_cfscord", "-v", "ON_ERROR_STOP=1", "-f", join(cfscordRoot, "docs/operations/ECOSYSTEM_MUSIC_WORLD_DRAFT.sql")], { env: { ...process.env, PGPASSWORD: password } });

  for (const [name, value] of Object.entries({
    DATABASE_URL: websiteUrl, DATABASE_SSL: "false", CFS_CI_DATABASE_ACCEPTANCE: "yes",
    CFS_LOCAL_INTERACTIVE_ACCEPTANCE: "yes", SESSION_SECRET: websiteEnv.SESSION_SECRET,
    ASSET_UPLOAD_ROOT: join(tempRoot, "website-uploads"),
    CFSCORD_TEST_DATABASE_URL: cfscordUrl, CFSCORD_ROOT: cfscordRoot,
    CFS_CFSCORD_IDENTITY_BROWSER_ACCEPTANCE: "yes",
    CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED: "local", CFS_MEDIA_UPLOADS_ENABLED: "true",
    CFS_ECOSYSTEM_OUTBOX_WORKER: "local",
    CFS_ECOSYSTEM_RUNTIME: "local",
    CFS_ECOSYSTEM_MEDIA_ENABLED: "local", CFS_ECOSYSTEM_CFSCORD_SHARED_KEY: ecosystemSharedKey,
    CFS_AI_MUSIC_FEEDBACK_ENABLED: "local",
    CFS_AI_ROOT: cfsAiRoot, CFS_AI_KNOWLEDGE_DB: knowledgeDb, CFS_AI_KNOWLEDGE_URL: knowledgeUrl,
    CFS_AI_KEY_WEBSITE: aiKeys.website, CFS_AI_KEY_CFSCORD: aiKeys.cfscord, CFS_AI_KEY_COMPUTE: aiKeys.compute,
  })) process.env[name] = value;
  await mkdir(process.env.ASSET_UPLOAD_ROOT, { recursive: true });
  console.log("Starting the two actual loopback applications and running the browser flow.");
  run(process.execPath, ["scripts/test-cfscord-identity-browser.mjs"], { cwd: websiteRoot, env: process.env, timeout: 600_000 });
  console.log("Website → CFScord isolated two-product browser acceptance passed.");
  if (process.env.CFS_ECOSYSTEM_SPLIT_RESTORE_ONLY === "local") {
    console.log("Focused split-restore mode: skipped the unrelated authenticated Website matrix after the actual deletion and restore checks.");
  } else {
    console.log("Running the authenticated Website browser matrix against the same disposable PostgreSQL 18 cluster.");
    run(process.execPath, ["scripts/test-authenticated-browser.mjs"], { cwd: websiteRoot, env: { ...process.env, CFS_BROWSER_ACCEPTANCE: "yes", CFS_BROWSER_CAPTURE_ROOT: join(tempRoot, "authenticated-browser-captures") }, timeout: 600_000 });
    console.log("Authenticated Website browser matrix and persistent beta-session flow passed.");
  }
} catch (error) {
  runFailure = error;
}

let cleanupFailure = null;
try {
  if (portServer?.listening) await new Promise(resolveClose => portServer.close(resolveClose));
  for (const name of envNames) {
    if (originalEnv[name] === undefined) delete process.env[name];
    else process.env[name] = originalEnv[name];
  }
  if (pgStarted) {
    const stopped = spawnSync(tool("pg_ctl"), ["-D", dataDir, "-m", "fast", "-w", "-t", "20", "stop"], { encoding: "utf8", windowsHide: true, timeout: 25_000 });
    if (stopped.error || stopped.status !== 0) throw new Error(`Isolated PostgreSQL stop was not confirmed. Temporary files were retained at ${tempRoot}.`);
  }
  const absoluteTemp = resolve(tempRoot);
  const allowedPrefix = resolve(tmpdir()) + "\\cfs-identity-e2e-";
  if (!absoluteTemp.toLowerCase().startsWith(allowedPrefix.toLowerCase())) throw new Error("Refused cleanup because the generated acceptance folder was outside the expected temporary path.");
  let removed = false;
  for (let attempt = 0; attempt < 20; attempt++) {
    try { await rm(absoluteTemp, { recursive: true, force: true, maxRetries: 2, retryDelay: 250 }); removed = true; break; }
    catch (error) {
      if (!new Set(["EBUSY", "EPERM", "ENOTEMPTY"]).has(error?.code)) throw error;
      await new Promise(resolveDelay => setTimeout(resolveDelay, 500));
    }
  }
  if (!removed) throw new Error(`The isolated cluster stopped, but Windows still holds its generated temp folder. Retained it for safe inspection at ${absoluteTemp}.`);
  console.log("Stopped and removed only the disposable PostgreSQL cluster created for this synthetic acceptance run.");
} catch (error) {
  cleanupFailure = error;
}
if (runFailure && cleanupFailure) throw new AggregateError([runFailure, cleanupFailure], "Identity acceptance failed and disposable-cluster cleanup also needs attention.");
if (runFailure) throw runFailure;
if (cleanupFailure) throw cleanupFailure;

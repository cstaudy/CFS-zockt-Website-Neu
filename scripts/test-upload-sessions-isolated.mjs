import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { readFile as readText } from "node:fs/promises";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";
import { applyMigrations } from "../src/migration-runner.js";
import { abortUploadSession, claimUploadSessionFinalize, createUploadSession, expireUploadSessions, getUploadSession, putUploadSessionPart, uploadSessionPolicy } from "../src/upload-sessions.js";
import { PART_BYTES, syntheticMp4, digest } from "./upload-session-test-fixture.mjs";

const source = String(process.env.UPLOAD_SESSION_SCHEMA_TEST_DATABASE_URL || "");
if (!source) {
  if (process.env.CI === "true" || process.env.UPLOAD_SESSION_CI_REQUIRED === "yes") {
    throw new Error("Persistent upload sessions are mandatory in CI; loopback PostgreSQL URL is missing.");
  }
  console.log("Persistent upload sessions: SKIPPED (provide an explicit loopback-only disposable PostgreSQL maintenance URL).");
  process.exit(0);
}
const parsed = new URL(source);
if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(parsed.hostname) || /render\.com|neon\.tech|supabase\.co/i.test(source) || process.env.NODE_ENV === "production") {
  throw new Error("Refusing non-local or production-looking upload session schema test target.");
}
const { Client, Pool } = pg;
const ssl = process.env.DATABASE_SSL === "false" ? false : undefined;
const quote = value => `"${String(value).replaceAll('"', '""')}"`;
const dbName = `cfs_upload_sessions_${process.pid}_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
const maintenanceUrl = new URL(parsed.toString()); maintenanceUrl.pathname = "/postgres";
const tempRoot = await mkdtemp(join(tmpdir(), "cfs-upload-session-acceptance-"));
let maintenance, target, pool, pool2, storageRoot;
try {
  maintenance = new Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await maintenance.connect();
  await maintenance.query(`create database ${quote(dbName)}`);
  await maintenance.end(); maintenance = null;

  const isolatedUrl = new URL(parsed.toString()); isolatedUrl.pathname = `/${dbName}`;
  target = new Client({ connectionString: isolatedUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await target.connect();
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  await target.query(await readText("docs/operations/RESUMABLE_UPLOAD_SESSIONS_DRAFT.sql", "utf8"));
  const ledger = Number((await target.query("select count(*) from schema_migrations")).rows[0].count);
  assert.equal(ledger, migrationFiles.length, "candidate remains outside the regular migration ledger");

  const accountA = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Upload A','creator') returning id", [`upload-a-${process.pid}@invalid.local`])).rows[0].id;
  const accountB = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Upload B','creator') returning id", [`upload-b-${process.pid}@invalid.local`])).rows[0].id;
  const poolUrl = isolatedUrl.toString();
  const child = spawn(process.execPath, ["scripts/test-upload-session-process.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, UPLOAD_SESSION_TEST_DATABASE_URL: poolUrl, UPLOAD_SESSION_TEST_ACCOUNT_ID: accountA, DATABASE_SSL: "false" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stdout = "", stderr = "";
  child.stdout.setEncoding("utf8"); child.stdout.on("data", part => stdout += part);
  child.stderr.setEncoding("utf8"); child.stderr.on("data", part => stderr += part);
  const childCode = await new Promise((resolve, reject) => {
    child.once("error", reject); child.once("close", resolve);
  });
  assert.equal(childCode, 0, `first application process exited unsuccessfully: ${stderr.slice(-1000)}`);
  const sessionId = JSON.parse(stdout).session_id;

  pool = new Pool({ connectionString: poolUrl, ssl, max: 5, connectionTimeoutMillis: 5000 });
  pool2 = new Pool({ connectionString: poolUrl, ssl, max: 5, connectionTimeoutMillis: 5000 });
  const bytes = syntheticMp4();
  const resumed = await getUploadSession(pool, accountA, sessionId);
  assert.deepEqual(resumed.received_parts, [0], "a new process sees the previously committed part");
  assert.deepEqual(resumed.missing_parts, [1]);
  await assert.rejects(getUploadSession(pool, accountB, sessionId), error => error.code === "UPLOAD_SESSION_NOT_FOUND",
    "another account cannot inspect an upload session");
  await assert.rejects(putUploadSessionPart(pool, accountB, sessionId, 1, bytes.subarray(PART_BYTES)), error => error.code === "UPLOAD_SESSION_NOT_FOUND",
    "another account cannot append a part");
  await putUploadSessionPart(pool, accountA, sessionId, 0, bytes.subarray(0, PART_BYTES));
  await assert.rejects(putUploadSessionPart(pool, accountA, sessionId, 0, Buffer.alloc(PART_BYTES, 7)), error => error.code === "UPLOAD_PART_CONFLICT",
    "a duplicate part cannot replace persisted bytes");
  const resumedComplete = await putUploadSessionPart(pool, accountA, sessionId, 1, bytes.subarray(PART_BYTES));
  assert.deepEqual(resumedComplete.missing_parts, []);
  const claimed = await claimUploadSessionFinalize(pool, accountA, sessionId);
  assert.deepEqual(claimed.content, bytes);
  assert.equal(createHash("sha256").update(claimed.content).digest("hex"), digest(bytes));

  storageRoot = join(tempRoot, "objects");
  // The actual storage modules are initialized only after this explicit pin;
  // inherited S3 configuration must never be reached by an isolated test.
  process.env.ASSET_STORAGE_PROVIDER = "local";
  process.env.ASSET_UPLOAD_ROOT = storageRoot;
  const [{ storeUploadWithRecord }, { registerMediaWithinQuota }, storage] = await Promise.all([
    import("../src/upload-write.js"), import("../src/media-quota.js"), import("../src/upload-storage.js")
  ]);
  assert.equal(storage.provider, "local", "the isolated PostgreSQL rehearsal must never contact remote object storage");
  assert.equal(storage.uploadRoot, storageRoot, "upload bytes must remain under the owned temporary directory");
  const incomingDir = join(tempRoot, "incoming"); await mkdir(incomingDir, { recursive: true });
  const incomingPath = join(incomingDir, "fixture"); await writeFile(incomingPath, claimed.content, { flag: "wx", mode: 0o600 });
  const stored = `${accountA}-${randomUUID()}.mp4`;
  const registered = await storeUploadWithRecord(stored, { path: incomingPath, size: claimed.content.length, sha256: digest(claimed.content) },
    () => registerMediaWithinQuota(pool, accountA, { folder: "videos", name: "process-restart-fixture.mp4", mime: "video/mp4",
      size: claimed.content.length, stored, durationMs: 1000, metadata: JSON.stringify({ source: "upload_session_test" }), uploadSessionId: sessionId }));
  assert.equal(registered.rows[0].storage_path, stored);
  assert.deepEqual(await readFile(join(storage.uploadRoot, stored)), bytes, "finalized bytes reached the local storage adapter");
  assert.equal((await getUploadSession(pool, accountA, sessionId)).status, "completed");
  assert.deepEqual(await claimUploadSessionFinalize(pool, accountA, sessionId), { completed: true, record: { kind: "media", id: registered.rows[0].id } },
    "a repeated finalization returns the existing completed record");
  assert.equal((await pool.query("select count(*)::int as count from creator_upload_session_parts where session_id=$1", [sessionId])).rows[0].count, 0,
    "completed parts and their reserved capacity are released atomically with the media row");

  const badHash = "0".repeat(64);
  const badSession = await createUploadSession(pool, accountA, { target_kind: "media", folder: "clips", name: "bad-hash.mp4", mime_type: "video/mp4", expected_bytes: 32, expected_sha256: badHash });
  await putUploadSessionPart(pool, accountA, badSession.id, 0, Buffer.alloc(32, 1));
  await assert.rejects(claimUploadSessionFinalize(pool, accountA, badSession.id), error => error.code === "UPLOAD_CHECKSUM_MISMATCH");
  assert.equal((await getUploadSession(pool, accountA, badSession.id)).status, "open", "checksum failure retains resumable parts until explicit abort/expiry");
  await abortUploadSession(pool, accountA, badSession.id);

  const reservationAttempts = await Promise.allSettled(Array.from({ length: 5 }, (_, i) => createUploadSession(i % 2 ? pool2 : pool, accountA, {
    target_kind: "media", folder: "clips", name: `reserve-${i}.mp4`, mime_type: "video/mp4",
    expected_bytes: uploadSessionPolicy.maxFileBytes, expected_sha256: "a".repeat(64)
  })));
  assert.equal(reservationAttempts.filter(item => item.status === "fulfilled").length, 4, "account row locking caps reservations at four concurrent sessions");
  assert.equal(reservationAttempts.filter(item => item.status === "rejected" && item.reason?.code === "UPLOAD_RESERVATION_LIMIT").length, 1);
  const activeIds = reservationAttempts.filter(item => item.status === "fulfilled").map(item => item.value.id);
  await Promise.all(activeIds.map(id => abortUploadSession(pool, accountA, id)));

  const processReservations = await Promise.all(Array.from({ length: 5 }, () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/test-upload-session-process.mjs"], {
      cwd: process.cwd(), env: { ...process.env, UPLOAD_SESSION_TEST_DATABASE_URL: poolUrl,
        UPLOAD_SESSION_TEST_ACCOUNT_ID: accountA, UPLOAD_SESSION_TEST_MODE: "reserve", DATABASE_SSL: "false" },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout="",stderr="";child.stdout.setEncoding("utf8");child.stderr.setEncoding("utf8");
    child.stdout.on("data",part=>stdout+=part);child.stderr.on("data",part=>stderr+=part);
    child.once("error",reject);child.once("close",code=>{
      if(code!==0)return reject(new Error(`reservation child failed: ${stderr.slice(-500)}`));
      try{resolve(JSON.parse(stdout))}catch{return reject(new Error(`reservation child returned invalid result: ${stderr.slice(-500)}`))}
    });
  })));
  assert.equal(processReservations.filter(item=>item.ok===true).length,4,"separate processes must share the per-account reservation cap");
  assert.equal(processReservations.filter(item=>item.ok===false&&item.error==="UPLOAD_RESERVATION_LIMIT").length,1);
  await Promise.all(processReservations.filter(item=>item.ok).map(item=>abortUploadSession(pool,item.account_id,item.session_id)));

  const expiring = await createUploadSession(pool, accountA, { target_kind: "media", folder: "clips", name: "expires.mp4", mime_type: "video/mp4", expected_bytes: 32, expected_sha256: "b".repeat(64) });
  await putUploadSessionPart(pool, accountA, expiring.id, 0, Buffer.alloc(32, 2));
  await pool.query("update creator_upload_sessions set expires_at=now()-interval '1 second' where id=$1", [expiring.id]);
  assert.equal(await expireUploadSessions(pool), 1);
  assert.equal((await pool.query("select count(*)::int as count from creator_upload_session_parts where session_id=$1", [expiring.id])).rows[0].count, 0,
    "expiry deletes part bytes and releases reservation");
  await rm(storage.uploadRoot, { recursive: true, force: true });
  console.log(`Resumable upload isolated PostgreSQL rehearsal PASS: loopback PG; regular ledger=${ledger}; draft-only tables; child process restart; owner isolation; duplicate-part guard; SHA-256; local object finalization; idempotent finalization; two-pool and five-process reservation limits; expiry and cleanup.`);
} finally {
  await pool2?.end().catch(() => {});
  await pool?.end().catch(() => {});
  await target?.end().catch(() => {});
  await maintenance?.end().catch(() => {});
  maintenance = new Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  try { await maintenance.connect(); await maintenance.query(`drop database if exists ${quote(dbName)} with (force)`);
    const leaked = await maintenance.query("select 1 from pg_database where datname=$1", [dbName]);
    assert.equal(leaked.rowCount, 0, "isolated upload test database drop is verified"); }
  finally { await maintenance.end().catch(() => {}); }
  if (storageRoot) await rm(storageRoot, { recursive: true, force: true }).catch(() => {});
  await rm(tempRoot, { recursive: true, force: true });
}

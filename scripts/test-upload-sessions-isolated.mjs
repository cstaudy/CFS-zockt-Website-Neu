import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { migrationFiles as registeredMigrationFiles, loadMigrationSql } from "../src/migrations.js";
// Historical rehearsal through 043; 044 has separate acceptance coverage.
const migrationFiles = registeredMigrationFiles.filter(name => Number(name.slice(0, 3)) <= 43);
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
const upgradeDbName = `cfs_upload_upgrade_${process.pid}_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
const maintenanceUrl = new URL(parsed.toString()); maintenanceUrl.pathname = "/postgres";
const tempRoot = await mkdtemp(join(tmpdir(), "cfs-upload-session-acceptance-"));
let maintenance, target, upgrade, upgradePool, pool, pool2, storageRoot;
try {
  maintenance = new Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await maintenance.connect();
  await maintenance.query(`create database ${quote(dbName)}`);
  await maintenance.query(`create database ${quote(upgradeDbName)}`);
  await maintenance.end(); maintenance = null;

  const isolatedUrl = new URL(parsed.toString()); isolatedUrl.pathname = `/${dbName}`;
  target = new Client({ connectionString: isolatedUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await target.connect();
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  const ledger = Number((await target.query("select count(*) from schema_migrations")).rows[0].count);
  assert.equal(ledger, migrationFiles.length, "registered session and object journal schemas are present in the regular test ledger");
  assert.equal(migrationFiles.at(-3), "037_resumable_upload_sessions.sql");
  assert.equal(migrationFiles.at(-2), "042_upload_object_lifecycle.sql");
  assert.equal(migrationFiles.at(-1), "043_beta_test_sessions.sql");

  const upgradeUrl = new URL(parsed.toString()); upgradeUrl.pathname = `/${upgradeDbName}`;
  upgrade = new Client({ connectionString: upgradeUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await upgrade.connect();
  upgradePool = new Pool({ connectionString: upgradeUrl.toString(), ssl, max: 2, connectionTimeoutMillis: 5000 });
  const previousFiles = migrationFiles.slice(0, -3);
  await applyMigrations(upgrade, previousFiles, loadMigrationSql);
  assert.equal((await upgrade.query("select to_regclass('public.creator_upload_sessions') as relation")).rows[0].relation, null);
  const retainedAccount = (await upgrade.query("insert into accounts(email,display_name,role) values($1,'Retained migration fixture','creator') returning id", [`upload-upgrade-${process.pid}@invalid.local`])).rows[0].id;
  const retainedAsset = (await upgrade.query("insert into creator_assets(account_id,name,media_type,mime_type,size_bytes,storage_path,category) values($1,'retained.png','image','image/png',3,'retained-upgrade.png','image') returning id", [retainedAccount])).rows[0].id;
  await assert.rejects(createUploadSession(upgradePool, retainedAccount, {
    target_kind: "media", folder: "clips", name: "before-migration.mp4", mime_type: "video/mp4",
    expected_bytes: 32, expected_sha256: "c".repeat(64)
  }), error => error?.code === "42P01", "the 36-migration schema reproduces the missing upload-session relation");
  await applyMigrations(upgrade, migrationFiles, loadMigrationSql);
  assert.equal(Number((await upgrade.query("select count(*) from schema_migrations")).rows[0].count), migrationFiles.length);
  assert.equal((await upgrade.query("select id from creator_assets where id=$1 and account_id=$2", [retainedAsset, retainedAccount])).rowCount, 1,
    "upgrading from 036 preserves pre-existing creator rows");
  const upgradedSession = await createUploadSession(upgradePool, retainedAccount, {
    target_kind: "media", folder: "clips", name: "after-migration.mp4", mime_type: "video/mp4",
    expected_bytes: 32, expected_sha256: "d".repeat(64)
  });
  assert.equal(upgradedSession.status, "open", "the registered migration enables real session creation after upgrade");
  assert.equal(Number((await upgrade.query("select reserved_bytes from creator_upload_sessions where id=$1", [upgradedSession.id])).rows[0].reserved_bytes), 32);
  const upgradeLedger = (await upgrade.query("select name,checksum from schema_migrations order by name")).rows;
  await applyMigrations(upgrade, migrationFiles, loadMigrationSql);
  assert.deepEqual((await upgrade.query("select name,checksum from schema_migrations order by name")).rows, upgradeLedger,
    "a repeat migration run is a no-op");
  await abortUploadSession(upgradePool, retainedAccount, upgradedSession.id);
  await upgradePool.end(); upgradePool = null;
  await upgrade.end(); upgrade = null;

  const accountA = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Upload A','creator') returning id", [`upload-a-${process.pid}@invalid.local`])).rows[0].id;
  const accountB = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Upload B','creator') returning id", [`upload-b-${process.pid}@invalid.local`])).rows[0].id;
  const quotaAccount = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Quota fixture','creator') returning id", [`upload-quota-${process.pid}@invalid.local`])).rows[0].id;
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

  const concurrentFinalizeBytes = Buffer.alloc(32, 3);
  const concurrentFinalize = await createUploadSession(pool, accountA, { target_kind: "media", folder: "clips", name: "parallel-finalize.mp4", mime_type: "video/mp4", expected_bytes: concurrentFinalizeBytes.length, expected_sha256: digest(concurrentFinalizeBytes) });
  await putUploadSessionPart(pool, accountA, concurrentFinalize.id, 0, concurrentFinalizeBytes);
  const finalizeClaims = await Promise.allSettled([
    claimUploadSessionFinalize(pool, accountA, concurrentFinalize.id),
    claimUploadSessionFinalize(pool2, accountA, concurrentFinalize.id)
  ]);
  assert.equal(finalizeClaims.filter(item => item.status === "fulfilled").length, 1, "only one concurrent finalizer claims a session");
  assert.equal(finalizeClaims.filter(item => item.status === "rejected" && item.reason?.code === "UPLOAD_SESSION_FINALIZING").length, 1);
  await abortUploadSession(pool, accountA, concurrentFinalize.id);

  const processFinalizeBytes = Buffer.alloc(32, 4);
  const processFinalizeSession = await createUploadSession(pool, accountA, { target_kind: "media", folder: "clips", name: "process-finalize.mp4", mime_type: "video/mp4", expected_bytes: processFinalizeBytes.length, expected_sha256: digest(processFinalizeBytes) });
  await putUploadSessionPart(pool, accountA, processFinalizeSession.id, 0, processFinalizeBytes);
  const processFinalizeResults = await Promise.all(Array.from({ length: 2 }, () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/test-upload-session-process.mjs"], {
      cwd: process.cwd(), env: { ...process.env, UPLOAD_SESSION_TEST_DATABASE_URL: poolUrl,
        UPLOAD_SESSION_TEST_ACCOUNT_ID: accountA, UPLOAD_SESSION_TEST_SESSION_ID: processFinalizeSession.id,
        UPLOAD_SESSION_TEST_MODE: "finalize", DATABASE_SSL: "false" }, stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout="",stderr="";child.stdout.setEncoding("utf8");child.stderr.setEncoding("utf8");
    child.stdout.on("data",part=>stdout+=part);child.stderr.on("data",part=>stderr+=part);
    child.once("error",reject);child.once("close",code=>{
      if(code!==0)return reject(new Error(`finalize child failed: ${stderr.slice(-500)}`));
      try{resolve(JSON.parse(stdout))}catch{return reject(new Error(`finalize child returned invalid result: ${stderr.slice(-500)}`))}
    });
  })));
  assert.equal(processFinalizeResults.filter(item=>item.ok===true).length,1,"independent processes serialize claims with PostgreSQL row locking");
  assert.equal(processFinalizeResults.filter(item=>item.ok===false&&item.error==="UPLOAD_SESSION_FINALIZING").length,1);
  await abortUploadSession(pool, accountA, processFinalizeSession.id);

  storageRoot = join(tempRoot, "objects");
  // The actual storage modules are initialized only after this explicit pin;
  // inherited S3 configuration must never be reached by an isolated test.
  process.env.ASSET_STORAGE_PROVIDER = "local";
  process.env.ASSET_UPLOAD_ROOT = storageRoot;
  const [{ storeUploadWithRecord }, { registerMediaWithinQuota }, { uploadStorage, uploadRoot }] = await Promise.all([
    import("../src/upload-write.js"), import("../src/media-quota.js"), import("../src/upload-storage.js")
  ]);
  const lifecycle = await import("../src/upload-object-lifecycle.js");
  assert.equal(uploadStorage.provider, "local", "the isolated PostgreSQL rehearsal must never contact remote object storage");
  assert.equal(uploadRoot, storageRoot, "upload bytes must remain under the owned temporary directory");
  const incomingDir = join(tempRoot, "incoming"); await mkdir(incomingDir, { recursive: true });
  const incomingPath = join(incomingDir, "fixture"); await writeFile(incomingPath, claimed.content, { flag: "wx", mode: 0o600 });
  const stored = `${accountA}-${randomUUID()}.mp4`;
  const registered = await storeUploadWithRecord(stored, { path: incomingPath, size: claimed.content.length, sha256: digest(claimed.content) },
    (objectKey, transaction) => registerMediaWithinQuota(pool, accountA, { folder: "videos", name: "process-restart-fixture.mp4", mime: "video/mp4",
      size: claimed.content.length, stored: objectKey, durationMs: 1000, metadata: JSON.stringify({ source: "upload_session_test" }), uploadSessionId: sessionId,
      client: transaction.client, uploadObjectWriteId: transaction.uploadObjectWriteId }),
    { contentType: "video/mp4", pool, accountId: accountA, targetKind: "media", folder: "videos", uploadSessionId: sessionId });
assert.equal(registered.rows[0].storage_path, stored, "the pinned local adapter preserves the synthetic key while the unique DB journal prevents reuse");
  assert.deepEqual(await readFile(join(uploadRoot, registered.rows[0].storage_path)), bytes, "finalized bytes reached the local storage adapter");
  const journal = (await pool.query("select id as write_id,state,registered_record_kind,registered_record_id,expected_sha256 from creator_upload_object_writes where object_key=$1", [registered.rows[0].storage_path])).rows[0];
  assert.equal(journal.state, "registered");
  assert.equal(journal.registered_record_kind, "media");
  assert.equal(journal.registered_record_id, registered.rows[0].id);
  assert.equal(journal.expected_sha256, digest(bytes),
    "object reservation and media record commit atomically");
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second' where id=$1", [journal.write_id]);
  assert.equal((await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: true, batchSize: 1 })).candidates, 0,
    "registered media is excluded from orphan cleanup even when its grace date is due");
  assert.equal((await uploadStorage.head(registered.rows[0].storage_path)).writeId, journal.write_id,
    "registered object remains available after the cleanup dry-run");
  assert.equal((await getUploadSession(pool, accountA, sessionId)).status, "completed");
  assert.deepEqual(await claimUploadSessionFinalize(pool, accountA, sessionId), { completed: true, record: { kind: "media", id: registered.rows[0].id } },
    "a repeated finalization returns the existing completed record");
  assert.equal((await pool.query("select count(*)::int as count from creator_upload_session_parts where session_id=$1", [sessionId])).rows[0].count, 0,
    "completed parts and their reserved capacity are released atomically with the media row");

  const journalOptions = (key, owner = accountA, size = 32) => ({ accountId: owner, objectKey: key,
    targetKind: "media", folder: "clips", size, digest: "c".repeat(64), contentType: "video/mp4" });
  const ageForCleanup = async (id, writeWindowElapsed = true) => pool.query(`update creator_upload_object_writes set cleanup_after=now()-interval '1 second',
    next_attempt_at=now()-interval '1 second',lease_token=$3,lease_until=now()-interval '1 second',
    put_deadline_at=case when $2 then now()-interval '1 second' else now()+interval '1 hour' end where id=$1`, [id, writeWindowElapsed, randomUUID()]);
  async function orphanAfterPut(key, content, metadataWriteId = null) {
    const reservation = await lifecycle.reserveUploadObjectWrite(pool, { ...journalOptions(key, accountA, content.length), digest: digest(content) });
    await lifecycle.beginUploadObjectWrite(pool, reservation);
    await uploadStorage.put(key, content, { contentType: "video/mp4", writeId: metadataWriteId || reservation.id });
    await ageForCleanup(reservation.id);
    return reservation;
  }

  const raceKey = `${accountA}-${randomUUID()}-registration-race.mp4`;
  const raceBytes = Buffer.from("registration is protected by the journal lease");
  const raceReservation = await lifecycle.reserveUploadObjectWrite(pool, {
    ...journalOptions(raceKey, accountA, raceBytes.length), digest: digest(raceBytes)
  });
  await lifecycle.beginUploadObjectWrite(pool, raceReservation);
  await uploadStorage.put(raceKey, raceBytes, { contentType: "video/mp4", writeId: raceReservation.id });
  assert.equal(await lifecycle.markUploadObjectPutCompleted(pool, raceReservation), true);
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second' where id=$1", [raceReservation.id]);
  let releaseRegistration;
  let registrationStarted;
  const registrationStartedPromise = new Promise(resolve => { registrationStarted = resolve; });
  const registrationGate = new Promise(resolve => { releaseRegistration = resolve; });
  const registrationRace = lifecycle.finalizeUploadObjectWrite(pool, raceReservation, "media", async client => {
    registrationStarted();
    await registrationGate;
    return client.query(`insert into user_media(account_id,folder,name,mime_type,size_bytes,storage_path)
      values($1,'clips','registration-race.mp4','video/mp4',$2,$3) returning id`,
    [accountA, raceBytes.length, raceKey]);
  });
  await registrationStartedPromise;
  const concurrentCleanup = await lifecycle.cleanupOrphanUploadObjects(pool2, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(concurrentCleanup.candidates, 0, "cleanup does not claim a PUT under the active registration lease");
  releaseRegistration();
  await registrationRace;
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [raceReservation.id])).rows[0].state, "registered",
    "registration wins its transaction while concurrent cleanup leaves the active row untouched");

  const active = await lifecycle.reserveUploadObjectWrite(pool, journalOptions(`${accountA}-active.mp4`));
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [active.id])).rows[0].state, "reserved",
    "a newly reserved journal row remains reserved before the write begins");
  await lifecycle.beginUploadObjectWrite(pool, active);
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [active.id])).rows[0].state, "uploading",
    "beginUploadObjectWrite persists uploading before storage I/O");
  const beforeHeartbeat = (await pool.query("select lease_until from creator_upload_object_writes where id=$1", [active.id])).rows[0].lease_until;
  assert.equal(await lifecycle.heartbeatUploadObjectWrite(pool2, active), true, "upload lease refresh is coordinated through PostgreSQL across processes");
  const afterHeartbeat = (await pool.query("select lease_until from creator_upload_object_writes where id=$1", [active.id])).rows[0].lease_until;
  assert(new Date(afterHeartbeat).getTime() >= new Date(beforeHeartbeat).getTime());
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second' where id=$1", [active.id]);
  const activeDry = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: true, batchSize: 1 });
  assert.equal(activeDry.candidates, 0, "unexpired reservation leases are excluded from bounded cleanup dry-run");
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [active.id])).rows[0].state, "uploading",
    "dry-run preserves the uploading state already persisted before the write");

  const prePut = await lifecycle.reserveUploadObjectWrite(pool, journalOptions(`${accountA}-before-put.mp4`));
  await ageForCleanup(prePut.id);
  await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [prePut.id])).rows[0].state, "settling",
    "an absent object remains covered by the permanent tombstone reconciliation policy");

  const crashBytes = Buffer.from("synthetic object after process crash");
  const crashKey = `${accountA}-${randomUUID()}.mp4`;
  const crash = await orphanAfterPut(crashKey, crashBytes);
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [crash.id])).rows[0].state, "uploading",
    "journal transitions from reserved to uploading before the successful provider PUT is reconciled");
  const cleanupPreview = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: true, batchSize: 1 });
  assert.equal(cleanupPreview.dryRun, true);
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [crash.id])).rows[0].state, "uploading",
    "after beginUploadObjectWrite and a successful PUT, the durable journal remains uploading until PUT completion is recorded");
  const removedCrash = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(removedCrash.removed, 1, "a verified object left after PUT and before DB commit is removed");
  await assert.rejects(uploadStorage.head(crashKey), error => error.status === 404, "verified orphan is absent after cleanup");

  const lateKey = `${accountA}-${randomUUID()}-late.mp4`;
  const lateBytes = Buffer.from("late provider completion after cleanup");
  const late = await lifecycle.reserveUploadObjectWrite(pool, { ...journalOptions(lateKey, accountA, lateBytes.length), digest: digest(lateBytes) });
  await lifecycle.beginUploadObjectWrite(pool, late);
  await ageForCleanup(late.id, false);
  await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [late.id])).rows[0].state, "settling",
    "first absence check retains a permanent tombstone independent of the nominal PUT deadline");
  await uploadStorage.put(lateKey, lateBytes, { contentType: "video/mp4", writeId: late.id });
  assert.equal(await lifecycle.markUploadObjectPutCompleted(pool, late), false,
    "a late PUT cannot be registered after cleanup has claimed its reservation");
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [late.id])).rows[0].state, "cleanup_pending",
    "late PUT completion reopens the durable cleanup intent");
  const lateCleanup = await lifecycle.cleanupOrphanUploadObjects(pool2, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(lateCleanup.removed, 1, "late PUT completed after an initial orphan cleanup is discovered and deleted on a subsequent worker pass");
  await assert.rejects(uploadStorage.head(lateKey), error => error.status === 404);

  const restartKey = `${accountA}-${randomUUID()}-restart.mp4`;
  const restartBytes = Buffer.from("provider PUT finishes after cleaner process exited");
  const restart = await lifecycle.reserveUploadObjectWrite(pool, { ...journalOptions(restartKey, accountA, restartBytes.length), digest: digest(restartBytes) });
  await lifecycle.beginUploadObjectWrite(pool, restart);
  await ageForCleanup(restart.id, false);
  await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  await uploadStorage.put(restartKey, restartBytes, { contentType: "video/mp4", writeId: restart.id });
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=$1", [restart.id]);
  const restartWorker = spawn(process.execPath, ["scripts/test-upload-cleanup-worker.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, UPLOAD_CLEANUP_WORKER_DATABASE_URL: poolUrl, ASSET_UPLOAD_ROOT: storageRoot, NODE_ENV: "test", DATABASE_SSL: "false" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let restartStdout = "", restartStderr = "";
  restartWorker.stdout.setEncoding("utf8"); restartWorker.stderr.setEncoding("utf8");
  restartWorker.stdout.on("data", part => restartStdout += part); restartWorker.stderr.on("data", part => restartStderr += part);
  const restartCode = await new Promise((resolve, reject) => {
    restartWorker.once("error", reject); restartWorker.once("close", resolve);
  });
  assert.equal(restartCode, 0, `cleanup worker after process restart failed: ${restartStderr.slice(-500)}`);
  assert.equal(JSON.parse(restartStdout).removed, 1, "a fresh cleanup process discovers and removes a PUT completed after the prior process stopped");
  await assert.rejects(uploadStorage.head(restartKey), error => error.status === 404);

  // Model objects that become visible only after a worker process has ended.
  // Synthetic DB timestamps exercise 24h, 7d and 30d without wall-clock waits.
  for (const [label, age] of [["24h", "24 hours"], ["7d", "7 days"], ["30d", "30 days"]]) {
    const key = `${accountA}-${randomUUID()}-late-${label}.mp4`;
    const content = Buffer.from(`provider delayed object ${label}`);
    const reservation = await lifecycle.reserveUploadObjectWrite(pool, {
      ...journalOptions(key, accountA, content.length), digest: digest(content)
    });
    await lifecycle.beginUploadObjectWrite(pool, reservation);
    await ageForCleanup(reservation.id);
    await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
    const first = (await pool.query("select state,put_deadline_at from creator_upload_object_writes where id=$1", [reservation.id])).rows[0];
    assert.equal(first.state, "settling");
    await pool.query(`update creator_upload_object_writes set put_deadline_at=now()-($2::text)::interval,
      cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=$1`, [reservation.id, age]);
    await uploadStorage.put(key, content, { contentType: "video/mp4", writeId: reservation.id });
    const delayedWorker = spawn(process.execPath, ["scripts/test-upload-cleanup-worker.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, UPLOAD_CLEANUP_WORKER_DATABASE_URL: poolUrl, ASSET_UPLOAD_ROOT: storageRoot, NODE_ENV: "test", DATABASE_SSL: "false" },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let delayedStdout = "", delayedStderr = "";
    delayedWorker.stdout.setEncoding("utf8"); delayedWorker.stderr.setEncoding("utf8");
    delayedWorker.stdout.on("data", part => delayedStdout += part); delayedWorker.stderr.on("data", part => delayedStderr += part);
    const delayedCode = await new Promise((resolve, reject) => {
      delayedWorker.once("error", reject); delayedWorker.once("close", resolve);
    });
    assert.equal(delayedCode, 0, `${label} late-PUT worker failed: ${delayedStderr.slice(-500)}`);
    assert.equal(JSON.parse(delayedStdout).removed, 1, `${label} late PUT without a callback is found after process restart`);
    await assert.rejects(uploadStorage.head(key), error => error.status === 404);
    const tombstone = (await pool.query(`select state,cleanup_after,next_attempt_at from creator_upload_object_writes where id=$1`, [reservation.id])).rows[0];
    assert.equal(tombstone.state, "settling", `${label} reconciliation keeps permanent tombstone state`);
    assert(new Date(tombstone.cleanup_after).getTime() > Date.now(), `${label} schedules a bounded future recheck`);
    assert(new Date(tombstone.next_attempt_at).getTime() > Date.now(), `${label} avoids hot-loop storage requests`);
  }

  const recurringKey = `${accountA}-${randomUUID()}-recurring-late.mp4`;
  const recurringBytes = Buffer.from("the same unique key can reappear after later provider completion");
  const recurring = await lifecycle.reserveUploadObjectWrite(pool, {
    ...journalOptions(recurringKey, accountA, recurringBytes.length), digest: digest(recurringBytes)
  });
  await lifecycle.beginUploadObjectWrite(pool, recurring);
  await ageForCleanup(recurring.id);
  await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  for (let occurrence = 1; occurrence <= 3; occurrence++) {
    await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=$1", [recurring.id]);
    await uploadStorage.put(recurringKey, recurringBytes, { contentType: "video/mp4", writeId: recurring.id });
    const repeated = await lifecycle.cleanupOrphanUploadObjects(pool2, uploadStorage, { dryRun: false, batchSize: 1 });
    assert.equal(repeated.removed, 1, `reconciliation catches repeated late appearance ${occurrence}`);
    assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [recurring.id])).rows[0].state, "settling");
  }

  const boundedIds = [];
  for (let index = 0; index < 3; index++) {
    const item = await lifecycle.reserveUploadObjectWrite(pool, journalOptions(`${accountA}-${randomUUID()}-bounded-${index}.mp4`));
    await ageForCleanup(item.id);
    await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
    boundedIds.push(item.id);
  }
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=any($1::uuid[])", [boundedIds]);
  const boundedPreview = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: true, batchSize: 2 });
  assert.equal(boundedPreview.candidates, 2, "dry-run counts no more than the requested bounded batch");
  const boundedPass = await lifecycle.cleanupOrphanUploadObjects(pool2, uploadStorage, { dryRun: false, batchSize: 2 });
  assert.equal(boundedPass.candidates, 2, "a worker claims at most the configured batch size");
  assert.equal((await pool.query("select count(*)::int as count from creator_upload_object_writes where id=any($1::uuid[]) and state='settling' and cleanup_after<=now()", [boundedIds])).rows[0].count, 1,
    "unprocessed tombstone remains due for a later bounded pass");
  const boundedRemainder = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(boundedRemainder.candidates, 1, "the next bounded pass processes the remaining due row");
  assert.equal(boundedRemainder.absent, 1, "the remaining absent key returns to scheduled reconciliation");

  const registrationFailureKey = `${accountA}-${randomUUID()}.mp4`;
  const registrationFailure = Object.assign(new Error("synthetic registration rejection"), { code: "SYNTHETIC_REGISTER_FAILURE" });
  await assert.rejects(storeUploadWithRecord(registrationFailureKey, crashBytes, async () => { throw registrationFailure; },
    { contentType: "video/mp4", pool, accountId: accountA, targetKind: "media", folder: "clips" }), error => error === registrationFailure);
  const failedWrite = (await pool.query("select id,state from creator_upload_object_writes where object_key=$1", [registrationFailureKey])).rows[0];
  assert.equal(failedWrite.state, "cleanup_pending", "a normal DB registration failure persists a delayed cleanup intent");
  await ageForCleanup(failedWrite.id);
  const failedWriteCleanup = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(failedWriteCleanup.removed, 1, "a failed registration object is later removed through the journal worker");

  const unknownKey = `${accountA}-${randomUUID()}.mp4`;
  const unknown = await orphanAfterPut(unknownKey, crashBytes, randomUUID());
  const unknownResult = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(unknownResult.unknown, 1, "unmatched ownership metadata is quarantined");
  assert.deepEqual((await uploadStorage.get(unknownKey)).bytes, crashBytes, "unknown objects are retained for manual review");
  const unknownWriteId = (await pool.query("select id from creator_upload_object_writes where object_key=$1", [unknownKey])).rows[0].id;
  const opsMetrics = await lifecycle.getUploadObjectCleanupMetrics(pool);
  assert(opsMetrics.unknownCount >= 1 && Number.isFinite(opsMetrics.oldestUnknownStateAgeSeconds) && opsMetrics.oldestUnknownStateAgeSeconds >= 0,
    "unknown state duration is reported from the supported state-age field");
  assert(Number.isFinite(opsMetrics.oldestUnknownJournalAgeSeconds) && opsMetrics.oldestUnknownJournalAgeSeconds >= 0,
    "unknown journal age is reported separately from state duration");
  assert(opsMetrics.unknownErrorCategories.OBJECT_OWNERSHIP_UNVERIFIED >= 1);
  assert.equal(opsMetrics.theoreticalDailyCandidateLimit, 960);
  const unknownPreview = await lifecycle.recheckUnknownUploadObject(pool, null, unknownWriteId);
  assert.equal(unknownPreview.status, "would_recheck");
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [unknownWriteId])).rows[0].state, "unknown",
    "single-entry default preview does not mutate an unknown journal row");
  const unknownRetry = await lifecycle.recheckUnknownUploadObject(pool, uploadStorage, unknownWriteId, { dryRun: false });
  assert.equal(unknownRetry.status, "unknown", "a recheck still quarantines metadata whose ownership does not match");
  assert.deepEqual((await uploadStorage.get(unknownKey)).bytes, crashBytes, "manual recheck never deletes an unverified object");

  const partialKey = `${accountA}-${randomUUID()}.mp4`;
  const partial = await lifecycle.reserveUploadObjectWrite(pool, journalOptions(partialKey, accountA, 8));
  await lifecycle.beginUploadObjectWrite(pool, partial);
  await writeFile(join(storageRoot, partialKey), Buffer.from("partial!"), { flag: "wx", mode: 0o600 });
  await ageForCleanup(partial.id);
  const partialResult = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(partialResult.unknown, 1, "an interrupted local PUT without complete ownership metadata is quarantined");
  assert.equal((await readFile(join(storageRoot, partialKey))).toString(), "partial!", "partial unknown bytes are retained for manual review");

  const retryKey = `${accountA}-${randomUUID()}.mp4`;
  const retry = await orphanAfterPut(retryKey, crashBytes);
  let headFailed = false;
  const headRetryStorage = { head: async key => {
    if (!headFailed) { headFailed = true; throw Object.assign(new Error("synthetic storage HEAD outage"), { code: "SYNTHETIC_HEAD_RETRY" }); }
    return uploadStorage.head(key);
  }, openRead: (...args) => uploadStorage.openRead(...args), delete: (...args) => uploadStorage.delete(...args) };
  const headRetry = await lifecycle.cleanupOrphanUploadObjects(pool, headRetryStorage, { dryRun: false, batchSize: 1 });
  assert.equal(headRetry.retried, 1, "a network failure during recheck is persisted and rescheduled");
  assert.deepEqual((await uploadStorage.get(retryKey)).bytes, crashBytes, "HEAD outage cannot authorize deletion");
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=$1", [retry.id]);
  const headRetryPass = await lifecycle.cleanupOrphanUploadObjects(pool, headRetryStorage, { dryRun: false, batchSize: 1 });
  assert.equal(headRetryPass.removed, 1, "a recheck after the network recovers verifies and removes only the owned object");

  const deleteRetry = await orphanAfterPut(`${accountA}-${randomUUID()}-delete-retry.mp4`, crashBytes);
  let deleteFailed = false;
  const retryStorage = { head: key => uploadStorage.head(key), openRead: (...args) => uploadStorage.openRead(...args), delete: async key => {
    if (!deleteFailed) { deleteFailed = true; throw Object.assign(new Error("synthetic storage retry"), { code: "SYNTHETIC_RETRY" }); }
    return uploadStorage.delete(key);
  }};
  const firstRetry = await lifecycle.cleanupOrphanUploadObjects(pool, retryStorage, { dryRun: false, batchSize: 1 });
  assert.equal(firstRetry.retried, 1, "failed provider delete is rescheduled instead of being forgotten");
  await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=$1", [deleteRetry.id]);
  const secondRetry = await lifecycle.cleanupOrphanUploadObjects(pool, retryStorage, { dryRun: false, batchSize: 1 });
  assert.equal(secondRetry.removed, 1, "a later idempotent retry removes the verified orphan");

  const recoveryKey = `${accountA}-${randomUUID()}-manual-recheck.mp4`;
  const recoveryBytes = Buffer.from("verified storage error can be retried by explicit operator action");
  const recoveryWrite = await orphanAfterPut(recoveryKey, recoveryBytes);
  const repeatedOutage = { head: async () => { throw Object.assign(new Error("synthetic persistent HEAD outage"), { code: "SYNTHETIC_HEAD_OUTAGE" }); },
    openRead: (...args) => uploadStorage.openRead(...args), delete: (...args) => uploadStorage.delete(...args) };
  for (let attempt = 1; attempt <= 6; attempt++) {
    await pool.query("update creator_upload_object_writes set cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second' where id=$1", [recoveryWrite.id]);
    const outcome = await lifecycle.cleanupOrphanUploadObjects(pool, repeatedOutage, { dryRun: false, batchSize: 1 });
    assert.equal(attempt < 6 ? outcome.retried : outcome.unknown, 1,
      `storage outage attempt ${attempt} remains bounded and quarantines only after configured retry limit`);
  }
  assert.deepEqual((await uploadStorage.get(recoveryKey)).bytes, recoveryBytes, "six failed storage checks never delete bytes");
  const recovery = await lifecycle.recheckUnknownUploadObject(pool2, uploadStorage, recoveryWrite.id, { dryRun: false });
  assert.equal(recovery.status, "verified_pending_cleanup", "explicit single-entry recheck restores verification after provider recovery without deleting");
  assert.deepEqual((await uploadStorage.get(recoveryKey)).bytes, recoveryBytes, "the operator recheck itself never deletes the recovered object");
  const authorizedCleanup = await lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(authorizedCleanup.removed, 1, "the separately enabled regular cleanup path deletes only after the explicit cleanup pass");
  await assert.rejects(uploadStorage.head(recoveryKey), error => error.status === 404);
  assert.equal((await pool.query("select state from creator_upload_object_writes where id=$1", [recoveryWrite.id])).rows[0].state, "settling");

  const interruptedKey = `${accountA}-${randomUUID()}-interrupted-cleanup.mp4`;
  const interrupted = await orphanAfterPut(interruptedKey, crashBytes);
  await pool.query(`update creator_upload_object_writes set state='cleanup_pending',lease_token=$2,
    lease_until=now()+interval '5 minutes',cleanup_after=now()-interval '1 second',next_attempt_at=now()-interval '1 second'
    where id=$1`, [interrupted.id, randomUUID()]);
  // Simulate process death after the persistent claim but before any storage call.
  await pool.query("update creator_upload_object_writes set lease_until=now()-interval '1 second' where id=$1", [interrupted.id]);
  const resumedCleanup = await lifecycle.cleanupOrphanUploadObjects(pool2, uploadStorage, { dryRun: false, batchSize: 1 });
  assert.equal(resumedCleanup.removed, 1, "an abandoned cleanup lease is reclaimed by another process after restart");

  const parallelKey = `${accountA}-${randomUUID()}.mp4`;
  await orphanAfterPut(parallelKey, crashBytes);
  const parallelCleanup = await Promise.all([
    lifecycle.cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 }),
    lifecycle.cleanupOrphanUploadObjects(pool2, uploadStorage, { dryRun: false, batchSize: 1 })
  ]);
  assert.equal(parallelCleanup.reduce((sum, item) => sum + item.removed, 0), 1,
    "independent cleanup workers claim and delete an object at most once");

  const reusedKey = `${accountA}-forced-reuse.mp4`;
  const forcedReuse = await Promise.allSettled([
    lifecycle.reserveUploadObjectWrite(pool, journalOptions(reusedKey)),
    lifecycle.reserveUploadObjectWrite(pool2, journalOptions(reusedKey))
  ]);
  assert.equal(forcedReuse.filter(item => item.status === "fulfilled").length, 1,
    "database uniqueness rejects forced physical-key reuse across processes");
  assert.equal(forcedReuse.filter(item => item.status === "rejected" && item.reason?.code === "23505").length, 1);

  const quotaBytes = 268435456;
  const largeA = await lifecycle.reserveUploadObjectWrite(pool, journalOptions(`${quotaAccount}-large-a.mp4`, quotaAccount, quotaBytes));
  const largeB = await lifecycle.reserveUploadObjectWrite(pool2, journalOptions(`${quotaAccount}-large-b.mp4`, quotaAccount, quotaBytes));
  await assert.rejects(lifecycle.reserveUploadObjectWrite(pool, journalOptions(`${quotaAccount}-large-c.mp4`, quotaAccount, quotaBytes)),
    error => error?.code === "ACCOUNT_STORAGE_LIMIT_REACHED", "pending writes count against per-account storage quota");
  const accountBReservation = await lifecycle.reserveUploadObjectWrite(pool2, journalOptions(`${accountB}-large.mp4`, accountB, quotaBytes));
  assert.equal((await pool.query("select count(*)::int as count from creator_upload_object_writes where owner_id=$1 and state='reserved'", [accountB])).rows[0].count, 1,
    "pending object reservations are isolated by owner account");
  await pool.query("update creator_upload_object_writes set state='deleted',deleted_at=now(),lease_token=null,lease_until=null where id=any($1::uuid[])",
    [[active.id, largeA.id, largeB.id, accountBReservation.id, forcedReuse.find(item => item.status === "fulfilled").value.id]]);
  const quotaAfterCleanup = await lifecycle.reserveUploadObjectWrite(pool, journalOptions(`${quotaAccount}-large-after-cleanup.mp4`, quotaAccount, quotaBytes));
  await pool.query("update creator_upload_object_writes set state='deleted',deleted_at=now(),lease_token=null,lease_until=null where id=$1", [quotaAfterCleanup.id]);

  const registeredObject = await uploadStorage.head(registered.rows[0].storage_path);
  assert.equal(registeredObject.writeId, journal.write_id,
    "registered local bytes retain their write journal identity");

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

  // Distinguish state duration from journal age and due backlog duration using
  // intentionally different timestamps in this disposable database.
  await pool.query(`update creator_upload_object_writes set cleanup_after=now()+interval '1 day',
    next_attempt_at=now()+interval '1 day' where state in ('reserved','uploading','put_complete','cleanup_pending','settling','registered')`);
  await pool.query("update creator_upload_object_writes set updated_at=now() where state='unknown'");
  const metricUnknownId = randomUUID();
  await pool.query(`insert into creator_upload_object_writes
    (id,account_id,owner_id,object_key,target_kind,target_folder,expected_bytes,expected_sha256,content_type,state,
     created_at,updated_at,cleanup_after,next_attempt_at)
    values($1,$2,$2,$3,'media','clips',3,$4,'video/mp4','unknown',now()-interval '10 days',now()-interval '60 seconds',
      now()+interval '1 day',now()+interval '1 day')`,
  [metricUnknownId, accountA, `${accountA}-${metricUnknownId}.metric-unknown`, "e".repeat(64)]);
  const metricDueId = randomUUID();
  await pool.query(`insert into creator_upload_object_writes
    (id,account_id,owner_id,object_key,target_kind,target_folder,expected_bytes,expected_sha256,content_type,state,
     created_at,updated_at,cleanup_after,next_attempt_at)
    values($1,$2,$2,$3,'media','clips',3,$4,'video/mp4','cleanup_pending',now()-interval '10 days',now(),
      now()-interval '10 days',now()-interval '60 seconds')`,
  [metricDueId, accountA, `${accountA}-${metricDueId}.metric-due`, "f".repeat(64)]);
  const { getUploadObjectCleanupMetrics } = await import("../src/upload-object-lifecycle.js");
  const ageMetrics = await getUploadObjectCleanupMetrics(pool);
  assert(ageMetrics.oldestUnknownStateAgeSeconds >= 55 && ageMetrics.oldestUnknownStateAgeSeconds <= 65,
    "unknown-state duration is approximately 60 seconds from updated_at");
  assert(ageMetrics.oldestUnknownJournalAgeSeconds >= 864000 && ageMetrics.oldestUnknownJournalAgeSeconds <= 864005,
    "unknown journal age separately reflects the approximately 10-day created_at timestamp");
  assert(ageMetrics.oldestDueBacklogAgeSeconds >= 55 && ageMetrics.oldestDueBacklogAgeSeconds <= 65,
    "due backlog age is approximately 60 seconds from the latest eligibility timestamp");
  await rm(uploadRoot, { recursive: true, force: true });
  console.log(`Resumable upload and crash-safe object lifecycle isolated PostgreSQL rehearsal PASS: loopback PG; regular ledger=${ledger}; empty-database apply and 036-to-042 upgrade with retained data; migration 042 repeatability; child-process resume and post-restart late-PUT cleanup; account isolation; atomic media/journal commit; late PUT recheck; simultaneous registration and cleanup; partial and unknown object retention; registered-object protection; dry-run; forced-key uniqueness; cross-process cleanup lease; interrupted-cleanup recovery; network retry/backoff; reserved-byte quotas and release; session expiry.`);
} finally {
  await upgrade?.end().catch(() => {});
  await upgradePool?.end().catch(() => {});
  await pool2?.end().catch(() => {});
  await pool?.end().catch(() => {});
  await target?.end().catch(() => {});
  await maintenance?.end().catch(() => {});
  maintenance = new Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  try { await maintenance.connect(); for (const name of [dbName, upgradeDbName]) await maintenance.query(`drop database if exists ${quote(name)} with (force)`);
    for (const name of [dbName, upgradeDbName]) { const leaked = await maintenance.query("select 1 from pg_database where datname=$1", [name]); assert.equal(leaked.rowCount, 0, `isolated database ${name} removal is verified`); } }
  finally { await maintenance.end().catch(() => {}); }
  if (storageRoot) await rm(storageRoot, { recursive: true, force: true }).catch(() => {});
  await rm(tempRoot, { recursive: true, force: true });
}

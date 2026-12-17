import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";
import { applyMigrations } from "../src/migration-runner.js";
import { inspectReleaseReadiness } from "../src/release-readiness.js";

// Only the exact ephemeral GitHub Actions service; no supplied remote DB or
// arbitrary database name. Historical SQL is a test fixture, not a migration.
const ciUrl = "postgresql://cfs_ci:ci_test_only_password@127.0.0.1:5432/cfs_ci";
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes" ||
    process.env.DATABASE_URL !== ciUrl ||
    process.env.GITHUB_ACTIONS !== "true" ||
    process.env.GITHUB_REPOSITORY !== "cstaudy/CFS-zockt-Website-Neu" ||
    process.env.GITHUB_JOB !== "check") {
  throw new Error("REFUSED: staging upgrade rehearsal requires the disposable CI service.");
}
const historical026 = "create table if not exists password_recovery_attempts (\n  id bigint generated always as identity primary key,\n  account_id uuid references accounts(id) on delete cascade,\n  ip_hash text not null,\n  created_at timestamptz not null default now()\n);\ncreate index if not exists password_recovery_attempt_account_idx\n  on password_recovery_attempts(account_id, created_at desc);\ncreate index if not exists password_recovery_attempt_ip_idx\n  on password_recovery_attempts(ip_hash, created_at desc);\n".replace(/\n/g, "\r\n");
const historicalChecksum = "58f7d968386934ab145db5636400ba8476d9ca57ffe14a8126e721d46ae6ad07";
const hash = value => createHash("sha256").update(value).digest("hex");
assert.equal(hash(historical026), historicalChecksum);
assert.equal(migrationFiles.length, 27);
assert.deepEqual(migrationFiles.slice(25), [
  "026_password_recovery_rate_limit.sql", "027_launcher_job_claims.sql"
]);
assert.notEqual(hash(await loadMigrationSql(migrationFiles[25])), historicalChecksum);
const admin = new pg.Client({ connectionString: ciUrl, ssl: false });
const nonce = randomBytes(6).toString("hex");
const created = [];
const clients = [];
const history = async db => (await db.query("select name, checksum from public.schema_migrations order by name")).rows;
const preflight = async db => {
  await db.query("BEGIN TRANSACTION READ ONLY");
  try { return await inspectReleaseReadiness(db); }
  finally { await db.query("ROLLBACK"); }
};
const newDb = async suffix => {
  const name = "cfs_ci_staging_upgrade_" + nonce + "_" + suffix;
  await admin.query('create database "' + name + '"');
  created.push(name);
  const db = new pg.Client({ connectionString: ciUrl.replace(/\/cfs_ci$/, "/" + name), ssl: false });
  clients.push(db);
  await db.connect();
  return db;
};
const jobs = async (db, upgraded = false) => (await db.query(
  "select " + (upgraded ? "(to_jsonb(t) - 'claimed_by_device')" : "to_jsonb(t)") +
  " as job from public.tool_jobs t order by id"
)).rows;
try {
  await admin.connect();
  const version = (await admin.query("show server_version_num")).rows[0].server_version_num;
  assert.equal(Math.floor(Number(version) / 10000), 18);
  const stage = await newDb("stage");
  await applyMigrations(stage, migrationFiles.slice(0, 25), loadMigrationSql);
  const ledger25 = await history(stage);
  assert.equal(ledger25.length, 25);
  const account = (await stage.query("insert into accounts(email,display_name,role,password_hash) values('staging-upgrade@example.test','Synthetic creator','creator','ci-only') returning id")).rows[0];
  await stage.query("insert into creator_settings(account_id,settings) values($1,$2::jsonb)", [account.id, JSON.stringify({ preserve: true })]);
  const device = (await stage.query("insert into launcher_devices(account_id,machine_name,status) values($1,'Synthetic PC','active') returning id",[account.id])).rows[0];
  await stage.query("insert into tool_jobs(account_id,kind,status) select $1,'cut_export',s from unnest(array['queued','claimed','processing','completed']) s",[account.id]);
  const before = await jobs(stage);
  const settingsBefore = (await stage.query("select settings from creator_settings where account_id=$1",[account.id])).rows;
  const pending = await preflight(stage);
  assert.equal(pending.migration_history, "incomplete");
  assert.deepEqual(pending.pending_migration_files, migrationFiles.slice(25));
  assert.equal(pending.database_ready_for_nonmigrating_start, false);
  await applyMigrations(stage, migrationFiles, loadMigrationSql);
  assert.deepEqual((await history(stage)).slice(0,25), ledger25);
  assert.equal((await history(stage)).length, 27);
  assert.deepEqual(await jobs(stage,true),before,"Additive migrations must preserve old job state and payload");
  assert.deepEqual((await stage.query("select settings from creator_settings where account_id=$1",[account.id])).rows,settingsBefore);
  assert.equal((await stage.query("select count(*)::int as n from tool_jobs where claimed_by_device is not null")).rows[0].n,0,"Legacy jobs must not acquire an invented device claim");
  const current = await preflight(stage);
  assert.equal(current.migration_history,"verified");
  assert.equal(current.database_ready_for_nonmigrating_start,true);
  assert.equal(current.production_release_approved,false);
  await applyMigrations(stage,migrationFiles,loadMigrationSql);
  assert.deepEqual(await jobs(stage,true),before);
  const bound = (await stage.query("update tool_jobs set claimed_by_device=$1 where status='queued' returning id",[device.id])).rows[0].id;
  await assert.rejects(stage.query("update tool_jobs set claimed_by_device=gen_random_uuid() where id=$1",[bound]),{code:"23503"});
  await stage.query("delete from launcher_devices where id=$1",[device.id]);
  assert.equal((await stage.query("select claimed_by_device from tool_jobs where id=$1",[bound])).rows[0].claimed_by_device,null);

  const recovery = await newDb("recovery");
  await applyMigrations(recovery,migrationFiles.slice(0,25),loadMigrationSql);
  await applyMigrations(recovery,migrationFiles.slice(0,26),file =>
    file === migrationFiles[25] ? historical026 : loadMigrationSql(file));
  const oldLedger = await history(recovery);
  assert.equal(oldLedger[25].checksum,historicalChecksum);
  const conflict = await preflight(recovery);
  assert.equal(conflict.migration_history,"inconsistent");
  assert.deepEqual(conflict.checksum_mismatch_files,[migrationFiles[25]]);
  assert.equal(conflict.database_ready_for_nonmigrating_start,false);
  await assert.rejects(applyMigrations(recovery,migrationFiles,loadMigrationSql),/Migration wurde nach Ausführung geändert: 026_/);
  assert.deepEqual(await history(recovery),oldLedger,"Refusal must leave the historical ledger intact");
  assert.equal((await recovery.query("select count(*)::int as n from information_schema.columns where table_schema='public' and table_name='tool_jobs' and column_name='claimed_by_device'")).rows[0].n,0);
  console.log("PG18 staging rehearsal: exact 025 -> 027, legacy job preservation, device FK, repeatability and historical CRLF 026 refusal passed.");
} finally {
  try {
    for (const db of clients) await db.end();
    for (const name of created.reverse()) await admin.query('drop database "' + name + '" with (force)');
  } finally { await admin.end(); }
}

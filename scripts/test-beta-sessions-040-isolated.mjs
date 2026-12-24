import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { migrationFiles as registeredMigrationFiles, loadMigrationSql } from "../src/migrations.js";
// Historical rehearsal through 043; 044 has separate acceptance coverage.
const migrationFiles = registeredMigrationFiles.filter(name => Number(name.slice(0, 3)) <= 43);
import { applyMigrations } from "../src/migration-runner.js";
import { adminBetaTestSessionDetail, adminBetaTestSessions, normalizeBetaSessionRecords } from "../src/beta-test-sessions.js";
import { closeDatabase } from "../src/db.js";
import { sessionCookieName } from "../src/auth.js";

const source = String(process.env.BETA_SESSION_SCHEMA_TEST_DATABASE_URL || "");
if (!source) throw new Error("Set BETA_SESSION_SCHEMA_TEST_DATABASE_URL to an isolated local PostgreSQL maintenance database.");
const parsed = new URL(source);
if (!["127.0.0.1", "localhost", "::1"].includes(parsed.hostname)) throw new Error("Refusing non-loopback database target.");
if (/render\.com|neon\.tech|supabase\.co/i.test(source)) throw new Error("Refusing cloud database target.");
const ssl = process.env.DATABASE_SSL === "false" ? false : undefined;
const quote = value => `"${String(value).replaceAll('"', '""')}"`;
const nonce = randomUUID().replaceAll("-", "").slice(0, 10);
const dbName = `cfs_beta043_${process.pid}_${nonce}`;
const maintenanceUrl = new URL(parsed.toString()); maintenanceUrl.pathname = "/postgres";
const isolatedUrl = new URL(parsed.toString()); isolatedUrl.pathname = `/${dbName}`;
let target;
let adminFunctionsUsed = false;
const savedEnv = Object.fromEntries(["DATABASE_URL", "DATABASE_SSL", "CFS_CI_DATABASE_ACCEPTANCE", "CFS_CI_ADMIN_EMAILS", "NODE_ENV"].map(key => [key, process.env[key]]));
try {
  const maintenance = new pg.Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await maintenance.connect();
  await maintenance.query(`create database ${quote(dbName)}`);
  await maintenance.end();

  target = new pg.Client({ connectionString: isolatedUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await target.connect();
  assert.equal(migrationFiles.length, 39);
  assert.equal(migrationFiles.at(-2), "042_upload_object_lifecycle.sql");
  assert.equal(migrationFiles.at(-1), "043_beta_test_sessions.sql");

  // This is the actual current staging baseline: migrations 001-037 and 042.
  const baselineFiles = migrationFiles.slice(0, -1);
  await applyMigrations(target, baselineFiles, loadMigrationSql);
  const baselineLedger = (await target.query("select name,checksum from schema_migrations order by name")).rows;
  assert.equal(baselineLedger.length, 38);
  assert.equal(baselineLedger.at(-1).name, "042_upload_object_lifecycle.sql");
  assert.deepEqual((await target.query("select to_regclass('public.beta_test_sessions') as sessions, to_regclass('public.beta_test_session_steps') as steps")).rows[0], { sessions: null, steps: null });

  const creatorEmail = `beta-creator-${nonce}@invalid.local`;
  const adminEmail = `beta-admin-${nonce}@invalid.local`;
  const creator = (await target.query("insert into accounts(email,password_hash,display_name,role,email_verified_at) values($1,'synthetic-fixture','Synthetic creator','creator',now()) returning id", [creatorEmail])).rows[0].id;
  const outsider = (await target.query("insert into accounts(email,password_hash,display_name,role,email_verified_at) values($1,'synthetic-fixture','Synthetic outsider','creator',now()) returning id", [`beta-outsider-${nonce}@invalid.local`])).rows[0].id;
  const adminId = (await target.query("insert into accounts(email,password_hash,display_name,role,email_verified_at) values($1,'synthetic-fixture','Synthetic admin','admin',now()) returning id", [adminEmail])).rows[0].id;
  const cohort = (await target.query("insert into beta_cohorts(name,status,feature_key) values('Isolated beta migration 043','active',$1) returning id", [`website3:test:${nonce}`])).rows[0].id;
  await target.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')", [cohort, creator]);
  const retainedBefore = (await target.query("select count(*)::int as accounts from accounts where id=any($1::uuid[])", [[creator, outsider, adminId]])).rows[0].accounts;
  assert.equal(retainedBefore, 3);

  // Apply only the new regular migration on top of the exact 38-entry baseline.
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  const upgraded = (await target.query("select name,checksum from schema_migrations order by name")).rows;
  assert.equal(upgraded.length, 39);
  assert.deepEqual(upgraded.slice(0, 38), baselineLedger, "all previous ledger names/checksums must remain unchanged");
  const expected043 = createHash("sha256").update(await loadMigrationSql("043_beta_test_sessions.sql")).digest("hex");
  assert.equal(upgraded.at(-1).name, "043_beta_test_sessions.sql");
  assert.equal(upgraded.at(-1).checksum, expected043);
  assert.equal((await target.query("select count(*)::int as n from accounts where id=any($1::uuid[])", [[creator, outsider, adminId]])).rows[0].n, 3, "existing accounts must be preserved");
  assert.equal((await target.query("select count(*)::int as n from beta_cohort_members where cohort_id=$1 and account_id=$2 and status=$3", [cohort, creator, "active"])).rows[0].n, 1, "existing cohort membership must be preserved");

  const tables = (await target.query("select table_name from information_schema.tables where table_schema='public' and table_name=any($1::text[]) order by table_name", [["beta_test_sessions", "beta_test_session_steps"]])).rows.map(row => row.table_name);
  assert.deepEqual(tables, ["beta_test_session_steps", "beta_test_sessions"]);
  const expectedIndexes = ["beta_test_sessions_account_recent_idx", "beta_test_sessions_cohort_status_idx", "beta_test_session_steps_status_idx"];
  const indexes = (await target.query("select indexname from pg_indexes where schemaname='public' and indexname=any($1::text[]) order by indexname", [expectedIndexes])).rows.map(row => row.indexname);
  assert.deepEqual(indexes, [...expectedIndexes].sort());
  const foreignKeys = (await target.query(`select conname,confdeltype from pg_constraint where conrelid in ('public.beta_test_sessions'::regclass,'public.beta_test_session_steps'::regclass) and contype='f' order by conname`)).rows;
  assert.deepEqual(foreignKeys, [
    { conname: "beta_test_session_steps_session_id_fkey", confdeltype: "c" },
    { conname: "beta_test_sessions_account_id_fkey", confdeltype: "c" },
    { conname: "beta_test_sessions_cohort_id_fkey", confdeltype: "r" }
  ]);
  assert.equal((await target.query("select 1 from pg_trigger where tgrelid='public.beta_test_sessions'::regclass and tgname='beta_test_sessions_active_member_trg' and not tgisinternal")).rowCount, 1);
  const privileges = (await target.query("select has_table_privilege(current_user,'public.beta_test_sessions','select') and has_table_privilege(current_user,'public.beta_test_sessions','insert') and has_table_privilege(current_user,'public.beta_test_sessions','update') and has_table_privilege(current_user,'public.beta_test_sessions','delete') as sessions_dml, has_table_privilege(current_user,'public.beta_test_session_steps','select') and has_table_privilege(current_user,'public.beta_test_session_steps','insert') and has_table_privilege(current_user,'public.beta_test_session_steps','update') and has_table_privilege(current_user,'public.beta_test_session_steps','delete') as steps_dml, has_table_privilege(current_user,'public.beta_cohorts','references') as cohort_references")).rows[0];
  assert.equal(privileges.sessions_dml, true);
  assert.equal(privileges.steps_dml, true);
  assert.equal(privileges.cohort_references, true, "migration execution role must have REFERENCES on beta_cohorts");

  const sessionId = (await target.query(`insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment,catalog_snapshot)
    values($1,$2,'3.20.57','3.20.57','isolated-postgres-test',$3::jsonb) returning id`, [cohort, creator, JSON.stringify({ version: "3.20.57" })])).rows[0].id;
  await target.query(`insert into beta_test_session_steps(session_id,item_id,group_id,title,requirement,status,evidence_ref)
    values($1,'ready','A','Readiness','required','pass','local://evidence/readiness')`, [sessionId]);
  await assert.rejects(() => target.query(`insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment)
    values($1,$2,'3.20.57','3.20.57','negative')`, [cohort, outsider]), error => error.code === "23503", "active membership trigger must reject an outsider");
  await assert.rejects(() => target.query(`insert into beta_test_session_steps(session_id,item_id,group_id,title,requirement,status)
    values($1,'invalid-skip','A','Required skip','required','skip')`, [sessionId]), error => error.code === "23514");
  const revision = (await target.query("update beta_test_sessions set revision=revision+1 where id=$1 and revision=1 returning revision", [sessionId])).rows[0];
  assert.equal(revision.revision, 2);
  assert.equal((await target.query("update beta_test_sessions set revision=revision+1 where id=$1 and revision=1 returning revision", [sessionId])).rowCount, 0);
  await target.query("update beta_test_sessions set status='completed',completed_at=now() where id=$1", [sessionId]);
  assert.equal(Number((await target.query("select count(*)::int as n from beta_test_session_steps where session_id=$1", [sessionId])).rows[0].n), 1);

  // The migration rehearsal above stays pinned to 043. Runtime authentication
  // requires the complete current schema, including the invitation column.
  await applyMigrations(target, registeredMigrationFiles, loadMigrationSql);
  // Exercise the real administrator readers against this isolated database.
  process.env.DATABASE_URL = isolatedUrl.toString();
  process.env.DATABASE_SSL = "false";
  process.env.NODE_ENV = "test";
  process.env.CFS_CI_DATABASE_ACCEPTANCE = "yes";
  process.env.CFS_CI_ADMIN_EMAILS = adminEmail;
  const creatorToken = randomBytes(32).toString("base64url");
  await target.query("insert into sessions(account_id,token_hash,expires_at) values($1,$2,now()+interval '10 minutes')", [creator, createHash("sha256").update(creatorToken).digest("hex")]);
  const cookieName = sessionCookieName();
  const creatorList = await adminBetaTestSessions({ url: "/api/admin/creator-suite/beta-sessions", headers: { cookie: cookieName + "=" + creatorToken } });
  assert.equal(creatorList.status, 403, "creator cannot access administrative beta session reports");
  const anonymousList = await adminBetaTestSessions({ url: "/api/admin/creator-suite/beta-sessions", headers: {} });
  assert.equal(anonymousList.status, 401, "anonymous caller cannot access administrative beta session reports");
  const adminToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(adminToken).digest("hex");
  await target.query("insert into sessions(account_id,token_hash,expires_at) values($1,$2,now()+interval '10 minutes')", [adminId, tokenHash]);
  const request = { url: "/api/admin/creator-suite/beta-sessions?limit=10", headers: { cookie: cookieName + "=" + adminToken } };
  adminFunctionsUsed = true;
  const listing = await adminBetaTestSessions(request);
  assert.equal(listing.ok, true);
  assert.equal(listing.summary.total, 1);
  assert.equal(listing.sessions.some(row => row.id === sessionId), true);
  const detail = await adminBetaTestSessionDetail(request, sessionId);
  assert.equal(detail.ok, true);
  assert.equal(detail.session.steps.some(step => step.id === "ready"), true);

  const saved = await target.query(`select s.status,s.revision,count(st.item_id)::int as steps,
      count(st.item_id) filter(where st.status='pass')::int as passed
    from beta_test_sessions s left join beta_test_session_steps st on st.session_id=s.id
    where s.id=$1 group by s.id`, [sessionId]);
  assert.deepEqual(saved.rows[0], { status: "completed", revision: 2, steps: 1, passed: 1 });
  await target.query("delete from beta_cohort_members where cohort_id=$1 and account_id=$2", [cohort, creator]);
  assert.equal(Number((await target.query("select count(*)::int as n from beta_test_session_steps where session_id=$1", [sessionId])).rows[0].n), 1);
  await assert.rejects(() => target.query("delete from beta_cohorts where id=$1", [cohort]), error => ["23001", "23503"].includes(error.code));
  await target.query("delete from accounts where id=$1", [creator]);
  assert.equal(Number((await target.query("select count(*)::int as n from beta_test_sessions where id=$1", [sessionId])).rows[0].n), 0);
  assert.equal(Number((await target.query("select count(*)::int as n from beta_test_session_steps where session_id=$1", [sessionId])).rows[0].n), 0);

  const rerunLedger = (await target.query("select name,checksum from schema_migrations order by name")).rows;
  await applyMigrations(target, registeredMigrationFiles, loadMigrationSql);
  assert.deepEqual((await target.query("select name,checksum from schema_migrations order by name")).rows, rerunLedger);
  const good = normalizeBetaSessionRecords([{ id: "ready", group: "A", title: "Ready", requirement: "required", status: "pass", reference: "local://evidence" }]);
  assert.equal(good.length, 1);
  assert.equal(normalizeBetaSessionRecords([{ id: "ready", group: "A", title: "Ready", requirement: "required", status: "pass" }]), null);
  assert.equal(normalizeBetaSessionRecords([{ id: "skip", group: "A", title: "Skip", requirement: "required", status: "skip" }]), null);
  console.log(`Beta session migration 043 isolated PASS: PostgreSQL 18 loopback; ledger 38->39; prior checksums preserved; FKs/indexes/trigger/DML privileges PASS; admin list/detail PASS; account isolation and cascades PASS; runner rerun no-op PASS.`);
} finally {
  if (adminFunctionsUsed) await closeDatabase().catch(() => {});
  await target?.end().catch(() => {});
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  const cleanup = new pg.Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  try {
    await cleanup.connect();
    await cleanup.query(`drop database if exists ${quote(dbName)} with (force)`);
    assert.equal((await cleanup.query("select 1 from pg_database where datname=$1", [dbName])).rowCount, 0, "disposable database removal must be verified");
  } finally { await cleanup.end().catch(() => {}); }
}

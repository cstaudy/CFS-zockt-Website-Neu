import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";
import { applyMigrations } from "../src/migration-runner.js";
import { normalizeBetaSessionRecords } from "../src/beta-test-sessions.js";

const source = String(process.env.BETA_SESSION_SCHEMA_TEST_DATABASE_URL || "");
if (!source) throw new Error("Set BETA_SESSION_SCHEMA_TEST_DATABASE_URL to an isolated local PostgreSQL maintenance database.");
const parsed = new URL(source);
if (!["127.0.0.1", "localhost", "::1"].includes(parsed.hostname)) throw new Error("Refusing non-loopback database target.");
if (/render\.com|neon\.tech|supabase\.co/i.test(source)) throw new Error("Refusing cloud database target.");
const ssl = process.env.DATABASE_SSL === "false" ? false : undefined;
const quote = value => `"${String(value).replaceAll('"', '""')}"`;
const dbName = `cfs_beta040_${process.pid}_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
const maintenanceUrl = new URL(parsed.toString()); maintenanceUrl.pathname = "/postgres";
let target;
try {
  const maintenance = new pg.Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await maintenance.connect(); await maintenance.query(`create database ${quote(dbName)}`); await maintenance.end();
  const isolatedUrl = new URL(parsed.toString()); isolatedUrl.pathname = `/${dbName}`;
  target = new pg.Client({ connectionString: isolatedUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await target.connect();
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  await target.query(await readFile("docs/operations/BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql", "utf8"));

  const ledger = Number((await target.query("select count(*) from schema_migrations")).rows[0].count);
  assert.equal(ledger, migrationFiles.length, "draft rehearsal must not register the candidate in the regular ledger");
  const tables = (await target.query(`select table_name from information_schema.tables where table_schema='public'
    and table_name=any($1::text[])`, [["beta_test_sessions", "beta_test_session_steps"]])).rows.map(row => row.table_name);
  assert.deepEqual(new Set(tables), new Set(["beta_test_sessions", "beta_test_session_steps"]));
  const accountA = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Tester A','creator') returning id", [`beta-a-${process.pid}@invalid.local`])).rows[0].id;
  const accountB = (await target.query("insert into accounts(email,password_hash,display_name,role) values($1,'fixture','Tester B','creator') returning id", [`beta-b-${process.pid}@invalid.local`])).rows[0].id;
  const cohort = (await target.query("insert into beta_cohorts(name,status,feature_key) values('Isolated beta rehearsal','active','website3:pilot:5') returning id")).rows[0].id;
  await target.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')", [cohort, accountA]);
  const sessionId = (await target.query(`insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment,catalog_snapshot)
    values($1,$2,'3.20.57','3.20.57','isolated-postgres-test',$3::jsonb) returning id`, [cohort, accountA, JSON.stringify({ version: "3.20.57" })])).rows[0].id;
  await target.query(`insert into beta_test_session_steps(session_id,item_id,group_id,title,requirement,status,evidence_ref)
    values($1,'ready','A','Readiness','required','pass','local://evidence/readiness')`, [sessionId]);
  await assert.rejects(() => target.query(`insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment)
    values($1,$2,'3.20.57','3.20.57','negative')`, [cohort, accountB]), error => error.code === "23503");
  await assert.rejects(() => target.query(`insert into beta_test_session_steps(session_id,item_id,group_id,title,requirement,status)
    values($1,'invalid-skip','A','Required skip','required','skip')`, [sessionId]), error => error.code === "23514");
  const revision = (await target.query("update beta_test_sessions set revision=revision+1 where id=$1 and revision=1 returning revision", [sessionId])).rows[0];
  assert.equal(revision.revision, 2);
  assert.equal((await target.query("update beta_test_sessions set revision=revision+1 where id=$1 and revision=1 returning revision", [sessionId])).rowCount, 0, "stale revision update must conflict");
  await target.query("update beta_test_sessions set status='completed',completed_at=now() where id=$1", [sessionId]);
  const saved = (await target.query(`select s.status,s.revision,count(st.item_id)::int as steps,
      count(st.item_id) filter(where st.status='pass')::int as passed
    from beta_test_sessions s left join beta_test_session_steps st on st.session_id=s.id
    where s.id=$1 group by s.id`, [sessionId])).rows[0];
  assert.deepEqual(saved, { status: "completed", revision: 2, steps: 1, passed: 1 });

  await target.query("delete from beta_cohort_members where cohort_id=$1 and account_id=$2", [cohort, accountA]);
  const retained = await target.query(`select s.status,count(st.item_id)::int as steps,
      max(st.evidence_ref) as evidence from beta_test_sessions s
      join beta_test_session_steps st on st.session_id=s.id where s.id=$1 group by s.id`, [sessionId]);
  assert.deepEqual(retained.rows[0], { status: "completed", steps: 1, evidence: "local://evidence/readiness" },
    "membership removal must preserve stored session evidence");
  await assert.rejects(() => target.query("delete from beta_cohorts where id=$1", [cohort]), error => ["23001", "23503"].includes(error.code),
    "cohort deletion must be restricted while evidence exists");
  await target.query("delete from accounts where id=$1", [accountA]);
  assert.equal((await target.query("select count(*)::int as n from beta_test_sessions where id=$1", [sessionId])).rows[0].n, 0,
    "explicit account deletion must remove that account's session data");
  assert.equal((await target.query("select count(*)::int as n from beta_test_session_steps where session_id=$1", [sessionId])).rows[0].n, 0,
    "session-owned steps must cascade with their session");
  const good = normalizeBetaSessionRecords([{ id: "ready", group: "A", title: "Ready", requirement: "required", status: "pass", reference: "local://evidence" }]);
  assert.equal(good.length, 1);
  assert.equal(normalizeBetaSessionRecords([{ id: "ready", group: "A", title: "Ready", requirement: "required", status: "pass" }]), null);
  assert.equal(normalizeBetaSessionRecords([{ id: "skip", group: "A", title: "Skip", requirement: "required", status: "skip" }]), null);
  console.log(`Beta session migration 040 isolated rehearsal PASS: PostgreSQL loopback; regular ledger=${ledger}; draft tables=${tables.length}; cohort/account FK=PASS; step constraints=PASS; revision conflict=PASS; result aggregation=PASS; member-delete evidence retention=PASS; account privacy cascade=PASS; normalizer=PASS.`);
} finally {
  await target?.end().catch(() => {});
  const cleanup = new pg.Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  try { await cleanup.connect(); await cleanup.query(`drop database if exists ${quote(dbName)}`); }
  finally { await cleanup.end().catch(() => {}); }
}

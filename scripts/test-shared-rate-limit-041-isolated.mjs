import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { migrationFiles } from "../src/migrations.js";

const { Client, Pool } = pg;
const fail = code => { throw new Error(code); };
if (process.env.CFS_SHARED_RATE_LIMIT_PG18_ACCEPTANCE !== "yes" || process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes") {
  fail("SHARED_RATE_LIMIT_CI_OPT_IN_REQUIRED");
}

const baseUrl = new URL(String(process.env.DATABASE_URL || ""));
if (!(["localhost", "127.0.0.1", "::1"].includes(baseUrl.hostname)) || baseUrl.pathname !== "/cfs_ci") {
  fail("SHARED_RATE_LIMIT_CI_DATABASE_MUST_BE_LOOPBACK_CFS_CI");
}
if (migrationFiles.includes("041_shared_rate_limit_store.sql")) {
  fail("SHARED_RATE_LIMIT_DRAFT_MUST_REMAIN_UNREGISTERED");
}

const databaseName = `cfs_rate_limit_test_${randomBytes(6).toString("hex")}`;
const roleName = `cfs_limit_${randomBytes(6).toString("hex")}`;
const rolePassword = randomBytes(24).toString("base64url");
const adminClient = new Client({ connectionString: baseUrl.toString(), ssl: false, connectionTimeoutMillis: 5000 });
let runtimePool;
let secondRuntimePool;
let databaseCreated = false;
let roleCreated = false;

try {
  await adminClient.connect();
  await adminClient.query(`create role "${roleName}" login password '${rolePassword}'`);
  roleCreated = true;
  await adminClient.query(`create database "${databaseName}"`);
  databaseCreated = true;

  const migrationSql = await readFile(new URL("../migrations/041_shared_rate_limit_store.sql", import.meta.url), "utf8");
  const ownerUrl = new URL(baseUrl);
  ownerUrl.pathname = `/${databaseName}`;
  const ownerClient = new Client({ connectionString: ownerUrl.toString(), ssl: false, connectionTimeoutMillis: 5000 });
  await ownerClient.connect();
  await ownerClient.query(migrationSql);
  await ownerClient.query(`grant connect on database "${databaseName}" to "${roleName}"`);
  await ownerClient.query(`grant usage on schema public to "${roleName}"`);
  await ownerClient.query(`grant select,insert,update,delete on shared_rate_limit_buckets to "${roleName}"`);
  await ownerClient.end();

  const runtimeUrl = new URL(ownerUrl);
  runtimeUrl.username = roleName;
  runtimeUrl.password = rolePassword;
  process.env.DATABASE_URL = runtimeUrl.toString();
  process.env.DATABASE_SSL = "false";
  process.env.CFS_SHARED_RATE_LIMITS_ENABLED = "yes";
  process.env.CFS_RATE_LIMIT_HMAC_SECRET = "synthetic-shared-rate-limiter-ci-secret-only-32-bytes";
  const [{ consumeSharedRateLimits, cleanupExpiredSharedRateLimits }, db] = await Promise.all([
    import("../src/shared-rate-limit.js"),
    import("../src/db.js")
  ]);
  runtimePool = db.getPool();
  secondRuntimePool = new Pool({ connectionString: runtimeUrl.toString(), ssl: false, max: 2, connectionTimeoutMillis: 5000 });

  const privileges = (await runtimePool.query(`
    select r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolreplication,r.rolbypassrls,
      has_database_privilege(current_user,current_database(),'CREATE') as can_create_database_objects,
      has_schema_privilege(current_user,'public','CREATE') as can_create_public_objects
    from pg_roles r where r.rolname=current_user
  `)).rows[0];
  assert.ok(privileges, "test runtime role must exist");
  for (const [key, value] of Object.entries(privileges)) assert.equal(value, false, `runtime role privilege ${key} must remain disabled`);

  const buckets = [
    { scope: "ci-registration-ip", key: "synthetic-address-01", limit: 10, windowSeconds: 900 },
    { scope: "ci-registration-pair", key: "synthetic-address-01\0synthetic-user@example.test", limit: 6, windowSeconds: 3600 }
  ];
  const attempts = await Promise.all(Array.from({ length: 16 }, (_, index) =>
    consumeSharedRateLimits({ buckets }, { poolOverride: index % 2 ? runtimePool : secondRuntimePool })
  ));
  assert.equal(attempts.filter(result => result.allowed).length, 6, "two independent pools must share the same concurrent limit");
  assert.equal(attempts.filter(result => !result.allowed).length, 10);
  assert.ok(attempts.filter(result => !result.allowed).every(result => result.retryAfter > 0));

  const afterRestart = await consumeSharedRateLimits({ buckets }, { poolOverride: secondRuntimePool });
  assert.equal(afterRestart.allowed, false, "a fresh connection pool must observe the persisted limit window");

  const expiredBuckets = [{ scope: "ci-expired", key: randomUUID(), limit: 2, windowSeconds: 1 }];
  const oldTime = Date.now() - 10_000;
  assert.equal((await consumeSharedRateLimits({ buckets: expiredBuckets }, { poolOverride: runtimePool, now: oldTime })).allowed, true);
  assert.ok(await cleanupExpiredSharedRateLimits({ poolOverride: runtimePool, batchSize: 10 }));
  assert.equal((await runtimePool.query("select count(*)::int as count from shared_rate_limit_buckets where scope='ci-expired'")).rows[0].count, 0,
    "expired hashed buckets must be removed by bounded cleanup");

  console.log("Shared rate limit migration 041: isolated PostgreSQL 18 concurrency across independent pools, persisted windows, least-privilege runtime role and bounded expiry cleanup passed; draft remains unregistered.");
} finally {
  await secondRuntimePool?.end().catch(() => {});
  if (runtimePool) {
    const { closeDatabase } = await import("../src/db.js");
    await closeDatabase().catch(() => {});
  }
  if (databaseCreated) {
    await adminClient.query("select pg_terminate_backend(pid) from pg_stat_activity where datname=$1 and pid<>pg_backend_pid()", [databaseName]).catch(() => {});
    await adminClient.query(`drop database if exists "${databaseName}"`).catch(() => {});
  }
  if (roleCreated) await adminClient.query(`drop role if exists "${roleName}"`).catch(() => {});
  await adminClient.end().catch(() => {});
}

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runRuntimeDatabaseIdentityDiagnostic } from "../src/runtime-db-identity-diagnostic.js";

const databaseUrl = "postgresql://cfs_prod_runtime_20261222:fixture-not-a-credential@ep-plain-shadow-badv1kt1-pooler.c-8.eu-central-1.aws.neon.tech/cfs_zockt_render_import?sslmode=verify-full";
const expected = {
  endpointId: "ep-plain-shadow-badv1kt1",
  database: "cfs_zockt_render_import",
  runtimeRole: "cfs_prod_runtime_20261222"
};
const env = { CFS_DATABASE_IDENTITY_DIAGNOSTIC: "once", DATABASE_URL: databaseUrl, DATABASE_SSL: "true" };
const calls = [];
const logs = [];
const result = await runRuntimeDatabaseIdentityDiagnostic({
  env,
  expected,
  getPool: () => ({ query: async sql => {
    calls.push(sql);
    return { rows: [{ database_name: expected.database, runtime_role: expected.runtimeRole, tls_active: true }] };
  } }),
  databasePoolOptions: input => ({ connectionString: input.DATABASE_URL, ssl: { rejectUnauthorized: true } }),
  logger: (...args) => logs.push(args)
});

assert.equal(result.ok, true);
assert.equal(result.code, "DATABASE_IDENTITY_CONFIRMED");
assert.equal(env.CFS_DATABASE_IDENTITY_DIAGNOSTIC, "off", "the process-local opt-in is consumed before the query");
assert.equal(calls.length, 1, "the diagnostic performs one read-only identity query through the injected application pool");
assert.match(calls[0], /current_database\(\)/);
assert.match(calls[0], /current_user/);
assert.match(calls[0], /pg_stat_ssl/);
assert.equal(logs.length, 1);
assert.equal(logs[0][0], "database_identity_diagnostic");
assert(!JSON.stringify(logs).includes("fixture-not-a-credential"), "database credentials must not be logged");
assert(!JSON.stringify(logs).includes("postgresql://"), "the connection string must not be logged");

const disabled = { CFS_DATABASE_IDENTITY_DIAGNOSTIC: "off", DATABASE_URL: databaseUrl, DATABASE_SSL: "true" };
let queriedWhenDisabled = false;
const skipped = await runRuntimeDatabaseIdentityDiagnostic({
  env: disabled,
  getPool: () => ({ query: async () => { queriedWhenDisabled = true; return { rows: [] }; } }),
  databasePoolOptions: () => ({ ssl: { rejectUnauthorized: true } }),
  logger: () => assert.fail("disabled diagnostics must not write logs")
});
assert.equal(skipped.code, "DIAGNOSTIC_DISABLED");
assert.equal(queriedWhenDisabled, false);

const mismatchEnv = { CFS_DATABASE_IDENTITY_DIAGNOSTIC: "once", DATABASE_URL: databaseUrl, DATABASE_SSL: "true" };
const mismatch = await runRuntimeDatabaseIdentityDiagnostic({
  env: mismatchEnv,
  expected,
  getPool: () => ({ query: async () => ({ rows: [{ database_name: expected.database, runtime_role: "other_role", tls_active: true }] }) }),
  databasePoolOptions: () => ({ ssl: { rejectUnauthorized: true } }),
  logger: () => {}
});
assert.equal(mismatch.ok, false);
assert.equal(mismatch.code, "DATABASE_IDENTITY_MISMATCH");

const unsafeTlsEnv = { CFS_DATABASE_IDENTITY_DIAGNOSTIC: "once", DATABASE_URL: databaseUrl, DATABASE_SSL: "true" };
const unsafeTls = await runRuntimeDatabaseIdentityDiagnostic({
  env: unsafeTlsEnv,
  expected,
  getPool: () => assert.fail("diagnostic must not connect if application TLS verification is not required"),
  databasePoolOptions: () => ({ ssl: { rejectUnauthorized: false } }),
  logger: () => {}
});
assert.equal(unsafeTls.code, "DATABASE_TLS_VERIFICATION_NOT_REQUIRED");

const serverSource = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(serverSource, /runRuntimeDatabaseIdentityDiagnostic\(\{\s*getPool,\s*databasePoolOptions\s*\}\)/,
  "startup diagnostic must reuse the application's shared pool and TLS options");
assert.doesNotMatch(serverSource, /\/api\/.*database.*identity/i,
  "database identity must not be exposed through an HTTP endpoint");

console.log("Runtime database identity diagnostic: opt-in, shared-pool identity, strict TLS and secret-free logs passed.");

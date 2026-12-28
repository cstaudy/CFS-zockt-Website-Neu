import assert from "node:assert/strict";
import { inspectNeonTarget, inspectRuntimeDatabaseIdentity } from "../src/neon-target-check.js";

const base = {
  EXPECTED_NEON_HOST: "ep-production.eu-central-1.aws.neon.tech",
  EXPECTED_NEON_DATABASE: "cfs_zockt_production",
  DATABASE_URL: "postgresql://deploy-user:masked@ep-production.eu-central-1.aws.neon.tech/cfs_zockt_production?sslmode=verify-full&application_name=cfs-zockt",
  DATABASE_SSL: "true"
};
assert.deepEqual(inspectNeonTarget(base), {
  ok: true,
  code: "NEON_TARGET_VERIFIED",
  hostname: base.EXPECTED_NEON_HOST,
  database: base.EXPECTED_NEON_DATABASE
});
for (const [name, change, code] of [
  ["host", { DATABASE_URL: base.DATABASE_URL.replace("ep-production.eu-central-1.aws.neon.tech", "ep-other.eu-central-1.aws.neon.tech") }, "NEON_TARGET_HOST_MISMATCH"],
  ["database", { DATABASE_URL: base.DATABASE_URL.replace("cfs_zockt_production", "other_db") }, "NEON_TARGET_DATABASE_MISMATCH"],
  ["tls", { DATABASE_URL: base.DATABASE_URL.replace("sslmode=verify-full", "sslmode=require") }, "NEON_TLS_VERIFY_FULL_REQUIRED"],
  ["ssl flag", { DATABASE_SSL: "false" }, "NEON_TLS_DISABLED"],
  ["parameters", { DATABASE_URL: `${base.DATABASE_URL}&sslmode=require` }, "NEON_DATABASE_URL_PARAMETERS_INVALID"]
]) {
  assert.equal(inspectNeonTarget({ ...base, ...change }).code, code, `${name} must fail closed`);
}
const serialized = JSON.stringify(inspectNeonTarget(base));
assert(!serialized.includes("masked"), "target result must not echo credentials");
const runtimeBase = {
  CFS_EXPECTED_NEON_ENDPOINT_ID: "ep-plain-shadow-badv1kt1",
  CFS_EXPECTED_NEON_DATABASE: "cfs_zockt_render_import",
  CFS_EXPECTED_NEON_RUNTIME_ROLE: "cfs_prod_runtime_20261222",
  DATABASE_URL: "postgresql://cfs_prod_runtime_20261222:runtime-secret-must-not-leak@ep-plain-shadow-badv1kt1-pooler.c-8.eu-central-1.aws.neon.tech/cfs_zockt_render_import?sslmode=verify-full",
  DATABASE_SSL: "true"
};
const runtimeIdentity = inspectRuntimeDatabaseIdentity(runtimeBase);
assert.deepEqual(runtimeIdentity, {
  ok: true,
  code: "NEON_RUNTIME_IDENTITY_MATCH",
  identity: { endpointId: "ep-plain-shadow-badv1kt1", database: "cfs_zockt_render_import", runtimeRole: "cfs_prod_runtime_20261222", tlsVerifyFull: true }
});
assert.equal(inspectRuntimeDatabaseIdentity({ ...runtimeBase, DATABASE_URL: runtimeBase.DATABASE_URL.replace("ep-plain-shadow-badv1kt1", "ep-other") }).code, "NEON_RUNTIME_ENDPOINT_MISMATCH");
assert.equal(inspectRuntimeDatabaseIdentity({ ...runtimeBase, DATABASE_URL: runtimeBase.DATABASE_URL.replace("cfs_prod_runtime_20261222", "wrong_runtime") }).code, "NEON_RUNTIME_ROLE_MISMATCH");
assert.equal(inspectRuntimeDatabaseIdentity({ ...runtimeBase, DATABASE_URL: runtimeBase.DATABASE_URL.replace("sslmode=verify-full", "sslmode=require") }).code, "NEON_RUNTIME_TLS_NOT_VERIFIED");
assert(!JSON.stringify(runtimeIdentity).includes("runtime-secret-must-not-leak"), "runtime identity must never echo the database credential");
console.log("Neon target contract: exact host/database, verify-full, parameters and fail-closed checks passed.");

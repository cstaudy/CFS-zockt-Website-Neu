import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { assertReviewDatabaseTarget } from "../src/review-db-target.js";
import { databasePoolOptions } from "../src/db.js";

const base = {
  CFS_TIKTOK_REVIEW_MODE: "yes",
  DATABASE_URL: "postgresql://review_runtime:synthetic@ep-review-unique.us-east-2.aws.neon.tech/review_db?sslmode=disable&application_name=cfs-review",
  DATABASE_SSL: "true",
  CFS_REVIEW_DATABASE_PROJECT_ID: "review-project-2026",
  CFS_REVIEW_DATABASE_BRANCH_ID: "br-reviewunique123",
  CFS_REVIEW_DATABASE_ENDPOINT_ID: "ep-review-unique",
  CFS_REVIEW_DATABASE_HOST: "ep-review-unique.us-east-2.aws.neon.tech",
  CFS_REVIEW_DATABASE_NAME: "review_db",
  CFS_REVIEW_DATABASE_ROLE: "review_runtime",
  CFS_PRODUCTION_DATABASE_PROJECT_ID: "production-project-2026",
  CFS_PRODUCTION_DATABASE_BRANCH_ID: "br-production123",
  CFS_PRODUCTION_DATABASE_ENDPOINT_ID: "ep-production-unique",
  CFS_PRODUCTION_DATABASE_HOST: "ep-production-unique.eu-central-1.aws.neon.tech",
  CFS_PRODUCTION_DATABASE_NAME: "production_db",
  CFS_PRODUCTION_DATABASE_ROLE: "production_owner"
};

assert.deepEqual(assertReviewDatabaseTarget({ ...base, CFS_TIKTOK_REVIEW_MODE: "no" }), { reviewMode: false });
assert.equal(assertReviewDatabaseTarget(base).branchId, "br-reviewunique123");
assert.equal(assertReviewDatabaseTarget(base).endpointId, "ep-review-unique");

for (const [change, code] of [
  [{ CFS_TIKTOK_REVIEW_MODE: "true" }, "REVIEW_MODE_INVALID"],
  [{ DATABASE_URL: "" }, "REVIEW_DATABASE_URL_REQUIRED"],
  [{ CFS_REVIEW_DATABASE_PROJECT_ID: "" }, "REVIEW_DATABASE_IDENTITY_REQUIRED"],
  [{ CFS_REVIEW_DATABASE_BRANCH_ID: "" }, "REVIEW_DATABASE_IDENTITY_REQUIRED"],
  [{ CFS_REVIEW_DATABASE_ENDPOINT_ID: "" }, "REVIEW_DATABASE_IDENTITY_REQUIRED"],
  [{ CFS_REVIEW_DATABASE_HOST: "" }, "REVIEW_DATABASE_DIRECT_ENDPOINT_REQUIRED"],
  [{ CFS_REVIEW_DATABASE_ROLE: "" }, "REVIEW_DATABASE_IDENTITY_REQUIRED"],
  [{ CFS_PRODUCTION_DATABASE_HOST: "" }, "REVIEW_DATABASE_DIRECT_ENDPOINT_REQUIRED"],
  [{ CFS_PRODUCTION_DATABASE_BRANCH_ID: "" }, "REVIEW_DATABASE_IDENTITY_REQUIRED"],
  [{ DATABASE_SSL: "false" }, "REVIEW_DATABASE_TLS_REQUIRED"],
  [{ DATABASE_URL: "not a connection string" }, "REVIEW_DATABASE_URL_INVALID"],
  [{ DATABASE_URL: "postgresql://review_runtime:synthetic@ep-production-unique.eu-central-1.aws.neon.tech/review_db" }, "REVIEW_DATABASE_HOST_MISMATCH"],
  [{ DATABASE_URL: "postgresql://review_runtime:synthetic@ep-review-unique-pooler.us-east-2.aws.neon.tech/review_db" }, "REVIEW_DATABASE_POOLER_NOT_ALLOWED"],
  [{ CFS_REVIEW_DATABASE_HOST: "review-alias.example.test" }, "REVIEW_DATABASE_DIRECT_ENDPOINT_REQUIRED"],
  [{ CFS_REVIEW_DATABASE_ENDPOINT_ID: "ep-other", CFS_REVIEW_DATABASE_HOST: "ep-review-unique.us-east-2.aws.neon.tech" }, "REVIEW_DATABASE_ENDPOINT_HOST_MISMATCH"],
  [{ CFS_REVIEW_DATABASE_BRANCH_ID: "br-production123" }, "REVIEW_DATABASE_MATCHES_PRODUCTION"],
  [{ CFS_REVIEW_DATABASE_ENDPOINT_ID: "ep-production-unique", CFS_REVIEW_DATABASE_HOST: "ep-production-unique.eu-central-1.aws.neon.tech", DATABASE_URL: "postgresql://review_runtime:synthetic@ep-production-unique.eu-central-1.aws.neon.tech/review_db" }, "REVIEW_DATABASE_MATCHES_PRODUCTION"],
  [{ CFS_REVIEW_DATABASE_ROLE: "production_owner", DATABASE_URL: "postgresql://production_owner:synthetic@ep-review-unique.us-east-2.aws.neon.tech/review_db" }, "REVIEW_DATABASE_MATCHES_PRODUCTION"],
  [{ DATABASE_URL: "postgresql://other_role:synthetic@ep-review-unique.us-east-2.aws.neon.tech/review_db" }, "REVIEW_DATABASE_ROLE_MISMATCH"],
  [{ DATABASE_URL: "postgresql://review_runtime:synthetic@localhost/review_db" }, "REVIEW_DATABASE_NEON_HOST_REQUIRED"]
]) {
  assert.throws(() => assertReviewDatabaseTarget({ ...base, ...change }), new RegExp(code));
}

const poolOptions = databasePoolOptions(base);
assert.equal(poolOptions.ssl.rejectUnauthorized, true, "review connections must validate the server certificate");
assert.equal(poolOptions.connectionString.includes("sslmode="), false, "URL SSL flags must not override the explicit TLS policy");
assert.equal(poolOptions.connectionString.includes("application_name=cfs-review"), true);

const verifier = fileURLToPath(new URL("./verify-review-db-isolation.mjs", import.meta.url));
const noOptIn = spawnSync(process.execPath, [verifier], {
  encoding: "utf8",
  env: { CFS_REVIEW_DB_VERIFY: "no", CFS_REVIEW_DATABASE_EMPTY_EXPECTED: "no" }
});
assert.equal(noOptIn.status, 1, "the isolation verifier must refuse to connect without explicit opt-in");
assert.match(noOptIn.stderr, /REVIEW_DB_VERIFY_EXPLICIT_OPT_IN_REQUIRED/);
assert.doesNotMatch(`${noOptIn.stdout}${noOptIn.stderr}`, /DATABASE_URL|password=|postgres(?:ql)?:\/\//i);

const noTarget = spawnSync(process.execPath, [verifier], {
  encoding: "utf8",
  env: { CFS_REVIEW_DB_VERIFY: "yes", CFS_REVIEW_DATABASE_EMPTY_EXPECTED: "yes", CFS_TIKTOK_REVIEW_MODE: "yes" }
});
assert.equal(noTarget.status, 1, "the isolation verifier must refuse when no review DB URL is configured");
assert.match(noTarget.stderr, /REVIEW_DATABASE_URL_REQUIRED/);

const verifierSource = await readFile(verifier, "utf8");
assert.match(verifierSource, /BEGIN READ ONLY/);
assert.doesNotMatch(verifierSource, /\b(?:CREATE|INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE)\s+(?:TABLE|SCHEMA|DATABASE|INTO|SET|FROM)\b/i);

console.log("Review database target: exact project/branch/endpoint/role, direct TLS endpoint, no pooler/alias, production separation and read-only verification opt-in checks passed.");

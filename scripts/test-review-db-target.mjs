import assert from "node:assert/strict";
import { assertReviewDatabaseTarget } from "../src/review-db-target.js";

const base = {
  CFS_TIKTOK_REVIEW_MODE: "yes",
  DATABASE_URL: "postgresql://review_user:private@ep-review.us-east-2.aws.neon.tech/review_db?sslmode=require",
  DATABASE_SSL: "true",
  CFS_REVIEW_DATABASE_HOST: "ep-review.us-east-2.aws.neon.tech",
  CFS_REVIEW_DATABASE_NAME: "review_db",
  CFS_PRODUCTION_DATABASE_HOST: "ep-production.us-east-2.aws.neon.tech"
};

assert.deepEqual(assertReviewDatabaseTarget({ ...base, CFS_TIKTOK_REVIEW_MODE: "no" }), { reviewMode: false });
assert.deepEqual(assertReviewDatabaseTarget(base), {
  reviewMode: true,
  host: "ep-review.us-east-2.aws.neon.tech",
  database: "review_db"
});

for (const [change, code] of [
  [{ CFS_REVIEW_DATABASE_HOST: "" }, "REVIEW_DATABASE_TARGET_EXPECTATION_REQUIRED"],
  [{ DATABASE_URL: "postgresql://u:p@ep-production.us-east-2.aws.neon.tech/review_db" }, "REVIEW_DATABASE_HOST_MISMATCH"],
  [{ DATABASE_URL: "postgresql://u:p@ep-review.us-east-2.aws.neon.tech/production_db" }, "REVIEW_DATABASE_NAME_MISMATCH"],
  [{ DATABASE_URL: "postgresql://review_user:private@ep-production.us-east-2.aws.neon.tech/review_db", CFS_REVIEW_DATABASE_HOST: "ep-production.us-east-2.aws.neon.tech", CFS_PRODUCTION_DATABASE_HOST: "ep-production.us-east-2.aws.neon.tech" }, "REVIEW_DATABASE_MATCHES_PRODUCTION"],
  [{ DATABASE_SSL: "false" }, "REVIEW_DATABASE_TLS_REQUIRED"],
  [{ DATABASE_URL: "postgresql://u:p@localhost/review_db" }, "REVIEW_DATABASE_MUST_USE_NEON_TLS"]
]) {
  assert.throws(() => assertReviewDatabaseTarget({ ...base, ...change }), new RegExp(code));
}

console.log("Review database target: explicit Neon host/name, TLS and production-host mismatch fail-closed checks passed.");

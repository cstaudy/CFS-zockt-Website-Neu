import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const workflow = fileURLToPath(new URL("../.github/workflows/check.yml", import.meta.url));
const source = await readFile(workflow, "utf8");

assert.match(source, /image:\s*postgres:18\b/, "CI must use disposable PostgreSQL 18");
for (const contract of [
  /POSTGRES_DB:\s*cfs_ci/,
  /POSTGRES_USER:\s*cfs_ci/,
  /POSTGRES_PASSWORD:\s*ci_test_only_password/,
  /pg_isready -U cfs_ci -d cfs_ci/,
  /CFS_CI_DATABASE_ACCEPTANCE:\s*['"]yes['"]/,
  /DATABASE_URL:\s*postgresql:\/\/cfs_ci:ci_test_only_password@127\.0\.0\.1:5432\/cfs_ci/,
  /node scripts\/test-auth-concurrency-pg18\.mjs/,
  /node scripts\/test-legacy-upgrade-pg18\.mjs/,
  /node scripts\/test-legacy-dump-restore-upgrade-pg18\.mjs/,
  /npm run release:preflight/,
  /bash scripts\/test-pg18-backup-restore\.sh/
]) assert.match(source, contract);

let previous = -1;
for (const step of [
  "node scripts/test-auth-concurrency-pg18.mjs",
  "node scripts/test-legacy-upgrade-pg18.mjs",
  "node scripts/test-legacy-dump-restore-upgrade-pg18.mjs",
  "bash scripts/test-pg18-backup-restore.sh"
]) {
  const index = source.indexOf(step);
  assert(index > previous, `PG18 acceptance step is missing or out of order: ${step}`);
  previous = index;
}

assert.doesNotMatch(source, /render\.com|neon\.tech|production/i,
  "PG18 acceptance workflow must not point at a production target");

console.log("PG18 workflow contract: disposable postgres:18 service, explicit CI opt-in, ordered acceptance checks and no production target passed.");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const workflow = fileURLToPath(new URL("../.github/workflows/check.yml", import.meta.url));
const source = await readFile(workflow, "utf8");
const localRunner = await readFile(fileURLToPath(new URL("./run-local-website-studio-pg18.mjs", import.meta.url)), "utf8");
const ownedProcess = await readFile(fileURLToPath(new URL("./lib/owned-process.mjs", import.meta.url)), "utf8");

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

assert.match(localRunner, /runOwnedProcess\(executable, args/);
assert.match(localRunner, /`-h 127\.0\.0\.1 -p \$\{port\}`/);
assert.match(localRunner, /-l", logFile/);
assert.match(localRunner, /statusAfterStart\.code === 3/);
assert.match(localRunner, /afterStop\.code === 3/);
assert.match(localRunner, /if \(!passwordRemoved\)/);
assert.match(localRunner, /if \(safeToRemoveCluster && passwordRemoved\)/);
assert.match(ownedProcess, /stdio = "inherit"/);
assert.match(ownedProcess, /taskkill\.exe/);
assert.match(ownedProcess, /detached: platform !== "win32"/);
assert.doesNotMatch(localRunner, /child\.stdout\.on|child\.stderr\.on|child\.kill\("SIGTERM"\)/);

console.log("PG18 workflow contract: disposable postgres:18 service, bounded owned processes, verified cluster/password cleanup, ordered checks and no production target passed.");

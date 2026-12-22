import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { assertManualMigrationIntent, assertMigrationTarget, hostedRelease, releaseManifest } from "../src/release-migration-guard.js";

const manifest = await releaseManifest();
assert.equal(manifest.entries.length, 40);
assert.match(manifest.digest, /^[a-f0-9]{64}$/);
assert.equal(hostedRelease({ RENDER: "true" }), true);
assert.equal(hostedRelease({ NODE_ENV: "production" }), true);
assert.equal(hostedRelease({ NODE_ENV: "test" }), false);

const intent = {
  NODE_ENV: "test", CFS_REQUIRE_MANUAL_MIGRATION_GATE: "yes",
  CFS_MAINTENANCE_MODE: "true", CFS_MANUAL_MIGRATION_CONFIRM: "apply-reviewed-manifest",
  CONFIRM_VERIFIED_DATABASE_BACKUP: "yes", DATABASE_URL: "postgresql://test@127.0.0.1:51610/cfs_test",
  CFS_MIGRATION_EXPECTED_HOST: "127.0.0.1", CFS_MIGRATION_EXPECTED_DATABASE: "cfs_test",
  CFS_MIGRATION_EXPECTED_ROLE: "test", CFS_MIGRATION_EXPECTED_MANIFEST_SHA256: manifest.digest
};
await assertManualMigrationIntent(intent);
for (const override of [
  { CFS_MAINTENANCE_MODE: "false" }, { CONFIRM_VERIFIED_DATABASE_BACKUP: "no" },
  { CFS_MANUAL_MIGRATION_CONFIRM: "" }, { CFS_MIGRATION_EXPECTED_HOST: "other.example" },
  { CFS_MIGRATION_EXPECTED_ROLE: "" }, { CFS_MIGRATION_EXPECTED_MANIFEST_SHA256: "0".repeat(64) }
]) await assert.rejects(assertManualMigrationIntent({ ...intent, ...override }));
await assert.rejects(assertManualMigrationIntent({ DATABASE_URL: "postgresql://test@remote.example/db" }));
await assertMigrationTarget({ query: async () => ({ rows: [{ database: "cfs_test", role: "test" }] }) }, intent);
await assert.rejects(assertMigrationTarget({ query: async () => ({ rows: [{ database: "other", role: "test" }] }) }, intent));
const start = await readFile(new URL("./start.js", import.meta.url), "utf8");
assert.doesNotMatch(start, /import\(["']\.\/migrate\.js["']\)/);
console.log("Release migration guard: intent, target, manifest and startup checks passed.");

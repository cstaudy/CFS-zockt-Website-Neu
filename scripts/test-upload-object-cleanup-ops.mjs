import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { getUploadObjectCleanupMetrics, recheckUnknownUploadObject } from "../src/upload-object-lifecycle.js";

const sample = { state_counts: { settling: 4, unknown: 2 }, due_count: 7, oldest_due_age_seconds: "3600",
  unknown_count: 2, oldest_unknown_age_seconds: "86400",
  unknown_error_categories: { CLEANUP_RETRY_LIMIT_REACHED: 2 }, settling_recently_updated: 3 };
let metricSql = "";
const metrics = await getUploadObjectCleanupMetrics({ async query(sql) { metricSql = sql; return { rows: [sample] }; } });
assert.equal(metrics.dueCount, 7);
assert.equal(metrics.oldestDueAgeSeconds, 3600);
assert.equal(metrics.unknownCount, 2);
assert.equal(metrics.oldestUnknownAgeSeconds, 86400);
assert.deepEqual(metrics.unknownErrorCategories, { CLEANUP_RETRY_LIMIT_REACHED: 2 });
assert.equal(metrics.settlingRecentlyUpdated, 3);
assert.equal(metrics.theoreticalDailyCandidateLimit, 960);
assert.equal(metrics.recommendedBetaTombstoneLimit, 400);
assert.equal(metrics.recommendedBetaWarningThreshold, 200);
assert.equal(metrics.recommendedBetaDueBacklogLimit, 100);
assert.doesNotMatch(metricSql, /select\s+w\.(object_key|owner_id)/i, "operations metrics do not return storage keys or owners");

const id = "f248af7a-90ed-4bd0-9f8b-155f855bb6a5";
const calls = [];
const pool = { async connect() { return {
  async query(sql, params) {
    calls.push({ sql, params });
    if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
    if (/select id,state,last_error_code,created_at/.test(sql)) return { rows: [{ id, state: "unknown", last_error_code: "CLEANUP_RETRY_LIMIT_REACHED", created_at: new Date(0) }] };
    throw new Error("Dry-run must not mutate the database");
  }, release() { calls.push({ sql: "RELEASE" }); }
}; } };
const dryRun = await recheckUnknownUploadObject(pool, null, id);
assert.equal(dryRun.status, "would_recheck");
assert.equal(dryRun.dryRun, true);
assert.equal(dryRun.errorCategory, "CLEANUP_RETRY_LIMIT_REACHED");
assert.equal(calls.some(call => /update creator_upload_object_writes/i.test(call.sql)), false);
assert.equal(calls.some(call => call.sql === "ROLLBACK"), false);
await assert.rejects(recheckUnknownUploadObject(pool, null, "not-an-id"), error => error.code === "INVALID_UPLOAD_OBJECT_ID");

const previousProvider = process.env.ASSET_STORAGE_PROVIDER;
const previousRoot = process.env.ASSET_UPLOAD_ROOT;
const isolatedRoot = join(tmpdir(), `cfs-upload-module-import-${randomUUID()}`);
try {
  process.env.ASSET_STORAGE_PROVIDER = "local";
  process.env.ASSET_UPLOAD_ROOT = isolatedRoot;
  const { uploadStorage, uploadRoot } = await import(`../src/upload-storage.js?ops-test=${randomUUID()}`);
  assert.equal(uploadStorage.provider, "local");
  assert.equal(uploadRoot, resolve(isolatedRoot), "the test pins the real exported root to its own disposable local path");
} finally {
  if (previousProvider === undefined) delete process.env.ASSET_STORAGE_PROVIDER;
  else process.env.ASSET_STORAGE_PROVIDER = previousProvider;
  if (previousRoot === undefined) delete process.env.ASSET_UPLOAD_ROOT;
  else process.env.ASSET_UPLOAD_ROOT = previousRoot;
}

const absentTarget = spawnSync(process.execPath, ["scripts/manage-upload-object-cleanup.mjs", "status"], {
  cwd: process.cwd(), env: { ...process.env, UPLOAD_CLEANUP_ADMIN_DATABASE_URL: "", DATABASE_URL: "", NEON_DATABASE_URL: "", TIKTOK_REVIEW_DATABASE_URL: "", RENDER: "" },
  encoding: "utf8", timeout: 5000
});
assert.equal(absentTarget.status, 1);
assert.match(absentTarget.stderr, /LOCAL_CLEANUP_DATABASE_URL_REQUIRED/);
assert.doesNotMatch(absentTarget.stderr, /postgres(?:ql)?:\/\//i);
console.log("Upload cleanup operations: actual local storage export, privacy-safe metrics, bounded-capacity indicator, exact-ID dry-run, no-mutation and missing-target refusal verified.");

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { getUploadObjectCleanupMetrics, recheckUnknownUploadObject } from "../src/upload-object-lifecycle.js";
import { resolveUploadCleanupOperatorTarget } from "../src/upload-cleanup-operator-target.js";
import { buildS3Adapter, createLocalUploadStorage } from "../src/upload-storage.js";

const sample = { state_counts: { settling: 4, unknown: 2 }, due_count: 7, oldest_due_backlog_age_seconds: "60",
  unknown_count: 2, oldest_unknown_state_age_seconds: "60", oldest_unknown_journal_age_seconds: "864000",
  unknown_error_categories: { CLEANUP_RETRY_LIMIT_REACHED: 2 }, settling_recently_updated: 3 };
let metricSql = "";
const metrics = await getUploadObjectCleanupMetrics({ async query(sql) { metricSql = sql; return { rows: [sample] }; } });
assert.equal(metrics.dueCount, 7);
assert.equal(metrics.oldestDueBacklogAgeSeconds, 60, "backlog age starts at the most recent eligibility time, not the oldest expired timestamp");
assert.equal(metrics.unknownCount, 2);
assert.equal(metrics.oldestUnknownStateAgeSeconds, 60, "unknown-state age uses updated_at, which every transition into unknown sets");
assert.equal(metrics.oldestUnknownJournalAgeSeconds, 864000, "journal age is kept separate from duration in unknown");
assert.deepEqual(metrics.unknownErrorCategories, { CLEANUP_RETRY_LIMIT_REACHED: 2 });
assert.equal(metrics.settlingRecentlyUpdated, 3);
assert.equal(metrics.theoreticalDailyCandidateLimit, 960);
assert.equal(metrics.recommendedBetaTombstoneLimit, 400);
assert.equal(metrics.recommendedBetaWarningThreshold, 200);
assert.equal(metrics.recommendedBetaDueBacklogLimit, 100);
assert.doesNotMatch(metricSql, /select\s+w\.(object_key|owner_id)/i, "operations metrics do not return storage keys or owners");
assert.match(metricSql, /case when w\.state='registered'[\s\S]*greatest\(w\.cleanup_after,w\.next_attempt_at/i);
assert.doesNotMatch(metricSql, /least\(w\.cleanup_after,w\.next_attempt_at/i);
assert.match(metricSql, /now\(\)-updated_at\).*state='unknown'/s);
assert.match(metricSql, /now\(\)-created_at\).*state='unknown'/s);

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

const stagingEnv = {
  UPLOAD_CLEANUP_ADMIN_DATABASE_URL: "postgresql://synthetic:synthetic@ep-staging.test.neon.tech/cfs_staging?sslmode=require",
  UPLOAD_CLEANUP_TARGET_ENV: "neon-staging", UPLOAD_CLEANUP_EXPECTED_DATABASE_HOST: "ep-staging.test.neon.tech",
  UPLOAD_CLEANUP_EXPECTED_DATABASE_NAME: "cfs_staging", UPLOAD_CLEANUP_EXPECTED_STORAGE_ENDPOINT: "https://objects.invalid/cfs",
  UPLOAD_CLEANUP_EXPECTED_STORAGE_BUCKET: "cfs-staging-bucket", UPLOAD_CLEANUP_EXPECTED_STORAGE_REGION: "eu-central-1",
  ASSET_STORAGE_PROVIDER: "s3", ASSET_STORAGE_ENDPOINT: "https://objects.invalid/cfs",
  ASSET_STORAGE_BUCKET: "cfs-staging-bucket", ASSET_STORAGE_REGION: "eu-central-1",
  ASSET_STORAGE_ACCESS_KEY_ID: "synthetic-access", ASSET_STORAGE_SECRET_ACCESS_KEY: "synthetic-secret", NODE_ENV: "test"
};
const mappingText = "neon-staging|ep-staging.test.neon.tech|cfs_staging|https://objects.invalid/cfs|cfs-staging-bucket|eu-central-1";
const { createHash } = await import("node:crypto");
const mappingHash = createHash("sha256").update(mappingText).digest("hex").toUpperCase();
assert.equal(resolveUploadCleanupOperatorTarget(["recheck", id, "--target", "neon-staging", "--confirm-target", "neon-staging", "--confirm-mapping", mappingHash], stagingEnv).storageProvider, "s3");
assert.throws(() => resolveUploadCleanupOperatorTarget(["recheck", id, "--target", "neon-staging", "--confirm-target", "neon-staging", "--confirm-mapping", "wrong"], stagingEnv),
  error => error.code === "CLEANUP_TARGET_MAPPING_CONFIRMATION_REQUIRED");
assert.throws(() => resolveUploadCleanupOperatorTarget(["recheck", id, "--target", "neon-staging", "--confirm-target", "neon-staging", "--confirm-mapping", mappingHash],
  { ...stagingEnv, ASSET_STORAGE_BUCKET: "different-bucket" }), error => error.code === "CLEANUP_TARGET_MAPPING_MISMATCH");
assert.throws(() => resolveUploadCleanupOperatorTarget(["recheck", id, "--target", "neon-staging", "--confirm-target", "neon-staging", "--confirm-mapping", mappingHash],
  { ...stagingEnv, NODE_ENV: "production" }), error => error.code === "REFUSING_NON_LOCAL_OR_RELEASE_TARGET");

// Exercise the real SigV4 S3 adapter and lifecycle verification against a
// loopback-only fake response. No cloud endpoint or credentials are contacted.
const previousFetch = globalThis.fetch;
const s3Bytes = Buffer.from("synthetic object for isolated S3 recheck");
const s3Digest = (await import("node:crypto")).createHash("sha256").update(s3Bytes).digest("hex");
const s3Id = "a2d4d945-77f0-420c-99b3-1d9a8f52fc34";
const s3ObjectKey = "synthetic-staging-fixture.bin";
globalThis.fetch = async (url, options) => {
  assert.equal(new URL(url).hostname, "127.0.0.1", "simulated S3 requests stay on loopback");
  assert.match(options.headers.authorization, /^AWS4-HMAC-SHA256 /);
  if (options.method === "HEAD") return new Response(null, { status: 200, headers: {
    "content-length": String(s3Bytes.length), "x-amz-meta-cfs-sha256": s3Digest,
    "x-amz-meta-cfs-write-id": s3Id, "x-amz-meta-cfs-content-type": "application/octet-stream"
  } });
  if (options.method === "GET") return new Response(s3Bytes, { status: 200 });
  throw new Error("unexpected simulated S3 method");
};
try {
  const simulatedS3 = buildS3Adapter({ ...stagingEnv, ASSET_STORAGE_ENDPOINT: "http://127.0.0.1:19091/test", NODE_ENV: "test" },
    { clock: () => new Date("2026-12-19T12:00:00.000Z") });
  const s3Calls = [];
  let state = "unknown";
  const s3Pool = { async connect() { return { async query(sql) {
    s3Calls.push(sql);
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
    if (/select id,state,last_error_code,created_at/.test(sql)) return { rows: [{ id: s3Id, state: "unknown", last_error_code: "CLEANUP_RETRY_LIMIT_REACHED", created_at: new Date(0) }] };
    if (/update creator_upload_object_writes set state='cleanup_pending'/.test(sql)) {
      state = "cleanup_pending";
      return { rows: [{ id: s3Id, object_key: s3ObjectKey, expected_bytes: s3Bytes.length, expected_sha256: s3Digest,
        owner_id: "8f0bd3cc-7fac-43c9-92ba-7149914b6a2a", state, lease_token: "7ed8a653-f805-432e-8e38-ed70eb161de4", attempt_count: 1 }] };
    }
    if (/select \* from creator_upload_object_writes/.test(sql)) return { rows: [{ id: s3Id, state,
      object_key: s3ObjectKey, expected_bytes: s3Bytes.length, expected_sha256: s3Digest,
      owner_id: "8f0bd3cc-7fac-43c9-92ba-7149914b6a2a", lease_token: "7ed8a653-f805-432e-8e38-ed70eb161de4" }] };
    if (/select\s+exists\(select 1 from creator_assets/.test(sql)) return { rows: [{ referenced: false }] };
    if (/OPERATOR_RECHECK_VERIFIED/.test(sql)) { state = "cleanup_pending"; return { rows: [], rowCount: 1 }; }
    throw new Error(`unexpected simulated database query: ${sql.slice(0, 80)}`);
  }, release() {} }; } };
  const s3Recheck = await recheckUnknownUploadObject(s3Pool, simulatedS3, s3Id, { dryRun: false });
  assert.equal(s3Recheck.status, "verified_pending_cleanup");
  assert.equal(state, "cleanup_pending");
  assert.equal(s3Calls.some(sql => /OPERATOR_RECHECK_VERIFIED/.test(sql)), true);
  assert.equal(s3Calls.some(sql => /^\s*delete\s/i.test(sql)), false, "operator recheck never deletes an S3 object");
} finally { globalThis.fetch = previousFetch; }
console.log("Upload cleanup target/S3 simulation: exact Neon-staging mapping and confirmation, mismatch/production refusal, SigV4 loopback adapter, integrity-checked single-entry recovery and no deletion verified.");

const localRecoveryId = "a0f36d7d-150e-4955-8af1-0b2f9813c908";
const localRecoveryBytes = Buffer.from("local isolated recovery object");
const localRecoveryHash = (await import("node:crypto")).createHash("sha256").update(localRecoveryBytes).digest("hex");
const localRecoveryRoot = await mkdtemp(join(tmpdir(), "cfs-upload-cleanup-local-recheck-"));
try {
  const localAdapter = createLocalUploadStorage(localRecoveryRoot);
  await localAdapter.put("synthetic-local-recovery.bin", localRecoveryBytes, { contentType: "application/octet-stream", writeId: localRecoveryId });
  let localState = "unknown";
  const localPool = { async connect() { return { async query(sql) {
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
    if (/select id,state,last_error_code,created_at/.test(sql)) return { rows: [{ id: localRecoveryId, state: "unknown", last_error_code: "CLEANUP_RETRY_LIMIT_REACHED", created_at: new Date(0) }] };
    if (/update creator_upload_object_writes set state='cleanup_pending'/.test(sql)) {
      localState = "cleanup_pending";
      return { rows: [{ id: localRecoveryId, object_key: "synthetic-local-recovery.bin", expected_bytes: localRecoveryBytes.length,
        expected_sha256: localRecoveryHash, owner_id: "8f0bd3cc-7fac-43c9-92ba-7149914b6a2a", state: localState,
        lease_token: "7ed8a653-f805-432e-8e38-ed70eb161de4", attempt_count: 1 }] };
    }
    if (/select \* from creator_upload_object_writes/.test(sql)) return { rows: [{ id: localRecoveryId, state: localState,
      object_key: "synthetic-local-recovery.bin", expected_bytes: localRecoveryBytes.length, expected_sha256: localRecoveryHash,
      owner_id: "8f0bd3cc-7fac-43c9-92ba-7149914b6a2a", lease_token: "7ed8a653-f805-432e-8e38-ed70eb161de4" }] };
    if (/select\s+exists\(select 1 from creator_assets/.test(sql)) return { rows: [{ referenced: false }] };
    if (/OPERATOR_RECHECK_VERIFIED/.test(sql)) { localState = "cleanup_pending"; return { rows: [], rowCount: 1 }; }
    throw new Error(`unexpected local simulation query: ${sql.slice(0, 80)}`);
  }, release() {} }; } };
  const localRecheck = await recheckUnknownUploadObject(localPool, localAdapter, localRecoveryId, { dryRun: false });
  assert.equal(localRecheck.status, "verified_pending_cleanup");
  assert.equal((await localAdapter.get("synthetic-local-recovery.bin")).sha256, localRecoveryHash,
    "local recovery validates and preserves bytes without deleting them");
} finally { await rm(localRecoveryRoot, { recursive: true, force: true }); }
console.log("Upload cleanup local simulation: isolated object ownership, byte integrity and preserve-only recheck passed.");

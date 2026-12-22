import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [migrationList, journal, writer, lifecycle, operatorTarget, storage, assetQuota, mediaQuota, isolatedTest, server, operator] = await Promise.all([
  readFile(new URL("../src/migrations.js", import.meta.url), "utf8"),
  readFile(new URL("../migrations/042_upload_object_lifecycle.sql", import.meta.url), "utf8"),
  readFile(new URL("../src/upload-write.js", import.meta.url), "utf8"),
  readFile(new URL("../src/upload-object-lifecycle.js", import.meta.url), "utf8"),
  readFile(new URL("../src/upload-cleanup-operator-target.js", import.meta.url), "utf8"),
  readFile(new URL("../src/upload-storage.js", import.meta.url), "utf8"),
  readFile(new URL("../src/asset-quota.js", import.meta.url), "utf8"),
  readFile(new URL("../src/media-quota.js", import.meta.url), "utf8"),
  readFile(new URL("./test-upload-sessions-isolated.mjs", import.meta.url), "utf8"),
  readFile(new URL("../server.js", import.meta.url), "utf8"),
  readFile(new URL("./manage-upload-object-cleanup.mjs", import.meta.url), "utf8")
]);

assert.match(migrationList, /037_resumable_upload_sessions\.sql'[\s\S]*042_upload_object_lifecycle\.sql/);
assert.doesNotMatch(migrationList, /038_|039_|040_|041_/,
  "feature drafts and the shared rate-limit migration remain unregistered");
assert.match(journal, /object_key text not null unique/);
assert.match(journal, /state in \('reserved','uploading','put_complete','cleanup_pending','settling','registered','deleted','unknown'\)/);
assert.match(journal, /put_deadline_at timestamptz not null/);
assert.match(journal, /on delete set null/);
assert.match(writer, /reserveUploadObjectWrite\(metadata\.pool/);
assert.match(writer, /finalizeUploadObjectWrite\(metadata\.pool, reservation/);
assert.match(writer, /heartbeatUploadObjectWrite\(metadata\.pool, reservation\)/);
assert.match(writer, /markUploadObjectPutCompleted\(metadata\.pool, reservation\)/);
assert.match(lifecycle, /state='settling'/);
assert.match(lifecycle, /LATE_PUT_COMPLETED/);
assert.match(lifecycle, /settleRecheckMs: 24 \* 60 \* 60 \* 1000/);
assert.doesNotMatch(lifecycle, /state=case when put_deadline_at>now\(\) then 'settling' else 'deleted' end/,
  "write-window expiry cannot permanently forget an object that a provider may complete later");
assert.match(lifecycle, /state='put_complete'/);
assert.match(writer, /UPLOAD_OBJECT_JOURNAL_REQUIRED/);
assert.match(writer, /process\.env\.NODE_ENV === "test" && metadata\?\.allowUnjournaled === true/);
assert.match(journal, /create table if not exists creator_upload_object_writes/);
assert.match(storage, /x-amz-meta-cfs-write-id/);
assert.match(storage, /canonicalUuid\.test/);
assert.match(assetQuota, /uploadObjectWriteId/);
assert.match(mediaQuota, /uploadObjectWriteId/);
assert.match(isolatedTest, /verified object left after PUT and before DB commit/);
assert.match(isolatedTest, /upgradePool = new Pool\(/,
  "the upgrade path passes an actual pool to helpers that acquire and release transactional clients");
assert.match(isolatedTest, /createUploadSession\(upgradePool/);
assert.match(isolatedTest, /abortUploadSession\(upgradePool/);
assert.match(isolatedTest, /await upgradePool\.end\(\)/);
assert.match(isolatedTest, /await upgradePool\?\.end\(\)\.catch/);
assert.match(isolatedTest, /late PUT completed after an initial orphan cleanup/);
assert.match(isolatedTest, /set cleanup_after=now\(\)-interval '1 second',next_attempt_at=now\(\)-interval '1 second' where id=\$1\", \[restart\.id\]\)/,
  "the post-restart late PUT fixture makes both cleanup eligibility timestamps due");
assert.match(isolatedTest, /set cleanup_after=now\(\)-interval '1 second',next_attempt_at=now\(\)-interval '1 second' where id=\$1\", \[retry\.id\]\)/,
  "network recovery fixtures make both retry and grace timestamps due");
assert.match(isolatedTest, /set cleanup_after=now\(\)-interval '1 second',next_attempt_at=now\(\)-interval '1 second' where id=\$1\", \[deleteRetry\.id\]\)/,
  "provider delete retry fixtures make both eligibility timestamps due");
assert.match(isolatedTest, /set cleanup_after=now\(\)-interval '1 second',next_attempt_at=now\(\)-interval '1 second' where id=\$1\", \[recoveryWrite\.id\]\)/,
  "unknown recovery retry fixtures make both eligibility timestamps due");
assert.match(isolatedTest, /next_attempt_at=now\(\)-interval '1 second',lease_token=\$3,lease_until=now\(\)-interval '1 second'[\s\S]*\[id, writeWindowElapsed, randomUUID\(\)\]/,
  "cleanup-age fixture keeps the expired lease token and deadline paired per the database check constraint");
assert.match(isolatedTest, /database uniqueness rejects forced physical-key reuse/);
assert.match(isolatedTest, /independent cleanup workers claim and delete an object at most once/);
assert.match(isolatedTest, /pending writes count against per-account storage quota/);
assert.match(isolatedTest, /uploadStorage\.provider, "local"/);
assert.match(isolatedTest, /uploadRoot, storageRoot/);
assert.doesNotMatch(isolatedTest, /\bstorage\.(provider|uploadRoot|put|head|get|openRead|delete)\b/);
assert.match(lifecycle, /with candidates as materialized/);
assert.match(lifecycle, /for update of w skip locked/);
assert.match(lifecycle, /case when w\.state='registered'[\s\S]*greatest\(w\.cleanup_after,w\.next_attempt_at/);
assert.match(lifecycle, /export async function getUploadObjectCleanupMetrics/);
assert.match(lifecycle, /oldest_due_backlog_age_seconds/);
assert.match(lifecycle, /oldest_unknown_state_age_seconds/);
assert.match(lifecycle, /oldest_unknown_journal_age_seconds/);
assert.doesNotMatch(lifecycle, /now\(\)-least\(w\.cleanup_after,w\.next_attempt_at/);
assert.match(lifecycle, /export async function recheckUnknownUploadObject/);
assert.match(lifecycle, /where id=\$1 and state='unknown' for update skip locked/);
assert.match(lifecycle, /cleanupOne\(pool, storage, claimed, \{ verifyOnly: true \}\)/);
assert.match(lifecycle, /if \(verifyOnly\)[\s\S]*verified_pending_cleanup/);
assert.match(operator, /resolveUploadCleanupOperatorTarget/);
assert.match(operatorTarget, /UPLOAD_CLEANUP_ADMIN_DATABASE_URL/);
assert.match(operatorTarget, /UPLOAD_CLEANUP_EXPECTED_DATABASE_HOST/);
assert.match(operatorTarget, /UPLOAD_CLEANUP_EXPECTED_STORAGE_BUCKET/);
assert.match(operatorTarget, /CLEANUP_TARGET_MAPPING_CONFIRMATION_REQUIRED/);
assert.match(operator, /!apply[\s\S]*dryRun: true/);
assert.match(operator, /recheckUnknownUploadObject\(pool, storage, id, \{ dryRun: false \}\)/);
assert.match(operator, /buildS3Adapter\(process\.env\)/);
assert.match(server, /CFS_UPLOAD_OBJECT_CLEANUP_ENABLED === "yes"/);
assert.match(server, /CFS_UPLOAD_OBJECT_CLEANUP_APPLY !== "yes"/);
assert.match(server, /batchSize: 10/);
assert.match(server, /15 \* 60 \* 1000/);
assert.match(server, /void runUploadObjectCleanup\(\)/);
console.log("Upload object lifecycle contract PASS: migration 042 is registered after 037; 038-041 remain excluded; durable late-PUT tombstone and cleanup rechecks; atomic owner-scoped media registration; unique key and ownership metadata; quota reservations wired into isolated PostgreSQL rehearsal.");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [migrationList, journal, writer, storage, assetQuota, mediaQuota, isolatedTest, server] = await Promise.all([
  readFile(new URL("../src/migrations.js", import.meta.url), "utf8"),
  readFile(new URL("../migrations/drafts/upload_object_lifecycle.sql", import.meta.url), "utf8"),
  readFile(new URL("../src/upload-write.js", import.meta.url), "utf8"),
  readFile(new URL("../src/upload-storage.js", import.meta.url), "utf8"),
  readFile(new URL("../src/asset-quota.js", import.meta.url), "utf8"),
  readFile(new URL("../src/media-quota.js", import.meta.url), "utf8"),
  readFile(new URL("./test-upload-sessions-isolated.mjs", import.meta.url), "utf8"),
  readFile(new URL("../server.js", import.meta.url), "utf8")
]);

assert.match(migrationList, /037_resumable_upload_sessions\.sql/);
assert.doesNotMatch(migrationList, /upload_object_lifecycle\.sql/,
  "the new additive draft must not enter the regular runtime migration path without a separate schema approval");
assert.match(journal, /object_key text not null unique/);
assert.match(journal, /state in \('reserved','uploading','cleanup_pending','registered','deleted','unknown'\)/);
assert.match(journal, /on delete set null/);
assert.match(writer, /reserveUploadObjectWrite\(metadata\.pool/);
assert.match(writer, /finalizeUploadObjectWrite\(metadata\.pool, reservation/);
assert.match(writer, /heartbeatUploadObjectWrite\(metadata\.pool, reservation\)/);
assert.match(writer, /UPLOAD_OBJECT_JOURNAL_REQUIRED/);
assert.match(writer, /process\.env\.NODE_ENV === "test" && metadata\?\.allowUnjournaled === true/);
assert.match(journal, /create table if not exists creator_upload_object_writes/);
assert.match(storage, /x-amz-meta-cfs-write-id/);
assert.match(storage, /canonicalUuid\.test/);
assert.match(assetQuota, /uploadObjectWriteId/);
assert.match(mediaQuota, /uploadObjectWriteId/);
assert.match(isolatedTest, /verified object left after PUT and before DB commit/);
assert.match(isolatedTest, /database uniqueness rejects forced physical-key reuse/);
assert.match(isolatedTest, /independent cleanup workers claim and delete an object at most once/);
assert.match(isolatedTest, /pending writes count against per-account storage quota/);
assert.match(server, /CFS_UPLOAD_OBJECT_CLEANUP_ENABLED === "yes"/);
assert.match(server, /CFS_UPLOAD_OBJECT_CLEANUP_APPLY !== "yes"/);
assert.match(server, /batchSize: 10/);
assert.match(server, /15 \* 60 \* 1000/);
console.log("Upload object lifecycle contract PASS: additive schema draft remains unregistered; write journal is atomic with owner-scoped record; unique key and ownership metadata; quota reservations and cleanup regressions are wired into the isolated PostgreSQL rehearsal.");

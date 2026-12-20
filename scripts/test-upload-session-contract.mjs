import assert from "node:assert/strict";
import { abortUploadSession, claimUploadSessionFinalize, createUploadSession, expireUploadSessions, getUploadSession, putUploadSessionPart, uploadSessionPolicy } from "../src/upload-sessions.js";

assert.deepEqual(uploadSessionPolicy, {
  maxFileBytes: 16 * 1024 * 1024, partBytes: 256 * 1024, maxParts: 64,
  maxOpenSessionsPerAccount: 4, maxReservedBytesPerAccount: 64 * 1024 * 1024,
  lifetimeHours: 24, finalizeLeaseMs: 10 * 60 * 1000,
  accountStorageBytes: 512 * 1024 * 1024, maxAssetCount: 120,
  maxAssetBytes: 128 * 1024 * 1024, maxMediaCountPerFolder: 500
});
const unusedPool = { async connect() { throw new Error("validation must precede DB access"); }, async query() { throw new Error("validation must precede DB access"); } };
const valid = { target_kind: "media", folder: "videos", name: "synthetic.mp4", mime_type: "video/mp4", expected_bytes: 32, expected_sha256: "a".repeat(64) };
for (const body of [null, [], { ...valid, expected_bytes: 0 }, { ...valid, expected_bytes: 16 * 1024 * 1024 + 1 }, { ...valid, expected_sha256: "bad" }, { ...valid, mime_type: "text/html" }, { ...valid, name: "bad\nname.mp4" }, { ...valid, folder: "../../" }]) {
  await assert.rejects(createUploadSession(unusedPool, "synthetic-account", body), error => error.code === "INVALID_UPLOAD_SESSION");
}
await assert.rejects(putUploadSessionPart(unusedPool, "account", "not-a-uuid", 0, Buffer.from("x")), error => error.code === "INVALID_UPLOAD_PART");
await assert.rejects(getUploadSession(unusedPool, "account", "not-a-uuid"), error => error.code === "UPLOAD_SESSION_NOT_FOUND");
await assert.rejects(claimUploadSessionFinalize(unusedPool, "account", "not-a-uuid"), error => error.code === "UPLOAD_SESSION_NOT_FOUND");
await assert.rejects(abortUploadSession(unusedPool, "account", "not-a-uuid"), error => error.code === "UPLOAD_SESSION_NOT_FOUND");
assert.equal(await expireUploadSessions(null), 0);
assert.equal(await expireUploadSessions({ async query() { return { rows: [{ table_name: null }] }; } }), 0,
  "regular runtime without the unregistered draft schema is a no-op");
console.log("Persistent upload session contract: 16 MiB cap, chunk bounds, MIME/name/hash validation, owner-required API primitives, safe no-schema cleanup PASS.");

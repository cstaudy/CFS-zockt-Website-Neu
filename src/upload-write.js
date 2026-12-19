import { randomUUID } from "node:crypto";
import { createLocalUploadStorage, uploadRoot, uploadStorage } from "./upload-storage.js";
import { isAbsolute } from "node:path";
import { beginUploadObjectWrite, failUploadObjectWrite, finalizeUploadObjectWrite, heartbeatUploadObjectWrite,
  markUploadObjectPutCompleted,
  reserveUploadObjectWrite, uploadObjectDigest, uploadObjectLifecyclePolicy } from "./upload-object-lifecycle.js";

// The application generates opaque UUID-based names; this guard also ensures
// a future caller cannot turn the helper into an arbitrary-path file writer.
const STORAGE_LEAF = /^[A-Za-z0-9][A-Za-z0-9_-]{0,199}\.[a-z0-9]{1,8}$/;

/**
 * Persist upload bytes and register metadata. The configured production root
 * requires a PostgreSQL journal reservation before PUT and an atomic media-row
 * commit. Explicit temporary roots retain immediate best-effort compensation
 * for isolated tests; production orphans are handled by the delayed verifier.
 */
export async function storeUploadWithRecord(stored, bytes, register, rootOrMetadata = uploadRoot, metadata = {}) {
  const streamedFile = bytes && typeof bytes === "object" && !Buffer.isBuffer(bytes) &&
    typeof bytes.path === "string" && isAbsolute(bytes.path) && Number.isSafeInteger(bytes.size) &&
    bytes.size > 0 && /^[0-9a-f]{64}$/.test(bytes.sha256 || "");
  if (typeof stored !== "string" || !STORAGE_LEAF.test(stored) ||
      (!Buffer.isBuffer(bytes) && !streamedFile) || typeof register !== "function") {
    throw new TypeError("INVALID_UPLOAD_STORAGE_REQUEST");
  }

  const root = typeof rootOrMetadata === "string" ? rootOrMetadata : uploadRoot;
  if (rootOrMetadata && typeof rootOrMetadata === "object" && !Array.isArray(rootOrMetadata)) metadata = rootOrMetadata;
  const storage = root === uploadRoot ? uploadStorage : createLocalUploadStorage(root);
  // S3-compatible services do not all enforce If-None-Match atomically. Never
  // let two independent registration attempts address the same remote object:
  // a fresh opaque suffix isolates both the bytes and compensation cleanup.
  const extensionIndex = stored.lastIndexOf(".");
  const objectKey = storage.provider === "s3"
    ? `${stored.slice(0, Math.min(extensionIndex, 150))}-${randomUUID()}${stored.slice(extensionIndex)}`
    : stored;
  const journalled = root === uploadRoot && metadata?.pool && metadata?.accountId && metadata?.targetKind;
  const testOnlyUnjournaled = process.env.NODE_ENV === "test" && metadata?.allowUnjournaled === true;
  if (root === uploadRoot && !journalled && !testOnlyUnjournaled) {
    throw new Error("UPLOAD_OBJECT_JOURNAL_REQUIRED");
  }
  if (journalled) {
    let reservation;
    let heartbeatTimer;
    let heartbeatChain = Promise.resolve();
    let leaseLost = false;
    try {
      const digest = uploadObjectDigest(bytes);
      reservation = await reserveUploadObjectWrite(metadata.pool, {
        accountId: metadata.accountId,
        objectKey,
        targetKind: metadata.targetKind,
        folder: metadata.folder || null,
        size: streamedFile ? bytes.size : bytes.length,
        digest,
        contentType: metadata.contentType || "application/octet-stream",
        uploadSessionId: metadata.uploadSessionId || null
      });
      await beginUploadObjectWrite(metadata.pool, reservation);
      heartbeatTimer = setInterval(() => {
        heartbeatChain = heartbeatChain.then(async () => {
          if (!await heartbeatUploadObjectWrite(metadata.pool, reservation)) leaseLost = true;
        }).catch(() => { leaseLost = true; });
      }, uploadObjectLifecyclePolicy.heartbeatMs);
      heartbeatTimer.unref?.();
      try {
        if (streamedFile) await storage.putFile(objectKey, bytes, { ...metadata, writeId: reservation.id });
        else await storage.put(objectKey, bytes, { ...metadata, writeId: reservation.id });
      } finally {
        clearInterval(heartbeatTimer);
        await heartbeatChain;
      }
      if (leaseLost) throw new Error("UPLOAD_OBJECT_LEASE_LOST");
      if (!await markUploadObjectPutCompleted(metadata.pool, reservation)) {
        throw new Error("UPLOAD_OBJECT_CLEANUP_CLAIMED");
      }
      return await finalizeUploadObjectWrite(metadata.pool, reservation, metadata.targetKind,
        client => register(objectKey, { client, uploadObjectWriteId: reservation.id }));
    } catch (error) {
      clearInterval(heartbeatTimer);
      if (reservation) {
        try { await failUploadObjectWrite(metadata.pool, reservation.id, error); }
        catch { console.error("upload_object_journal_failure", "JOURNAL_UPDATE_FAILED"); }
      }
      throw error;
    }
  }
  // The adapter sends a conditional-create header where supported. The unique
  // per-operation key above remains the correctness boundary if the provider
  // accepts competing conditional writes.
  const receipt = streamedFile ? await storage.putFile(objectKey, bytes, metadata) : await storage.put(objectKey, bytes, metadata);
  try {
    return await register(objectKey);
  } catch (error) {
    try { await storage.rollbackPut(objectKey, receipt); }
    catch (cleanupError) {
      console.error("upload_orphan_cleanup_failed", /^[A-Z0-9_]{1,64}$/.test(String(cleanupError?.code || "")) ? cleanupError.code : "UNKNOWN");
    }
    throw error;
  }
}

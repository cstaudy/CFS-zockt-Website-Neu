import { createLocalUploadStorage, uploadRoot, uploadStorage } from "./upload-storage.js";
import { isAbsolute } from "node:path";

// The application generates opaque UUID-based names; this guard also ensures
// a future caller cannot turn the helper into an arbitrary-path file writer.
const STORAGE_LEAF = /^[A-Za-z0-9][A-Za-z0-9_-]{0,199}\.[a-z0-9]{1,8}$/;

/**
 * Persist upload bytes and then register their database metadata.
 *
 * If registration rejects, delete only the file this invocation successfully
 * created (never an existing file). Filesystem and PostgreSQL cannot form one
 * atomic transaction: cleanup is best-effort and must not mask the original
 * registration failure. A cleanup failure is signalled without logging names,
 * paths or bytes, so an operator can investigate orphaned storage.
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
  // The adapter must implement conditional creation. In particular, a failed
  // duplicate key must never be treated as an object created by this request.
  const receipt = streamedFile ? await storage.putFile(stored, bytes, metadata) : await storage.put(stored, bytes, metadata);
  try {
    return await register();
  } catch (error) {
    try { await storage.rollbackPut(stored, receipt); }
    catch (cleanupError) {
      console.error("upload_orphan_cleanup_failed", cleanupError?.code || "UNKNOWN");
    }
    throw error;
  }
}

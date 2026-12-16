import { removeDeletedMediaFile } from "./media-file-cleanup.js";
import { uploadRoot } from "./upload-storage.js";

/** Delete an account and its cascading metadata, then remove only unreferenced
 * opaque files whose names prove ownership by that account. */
export async function deleteAccountAndOwnedMedia(pool, accountId, root = uploadRoot) {
  if (!pool || typeof accountId !== "string") throw new TypeError("INVALID_ACCOUNT_DELETE_REQUEST");
  const media = await pool.query(
    "select storage_path from creator_assets where account_id=$1 union select storage_path from user_media where account_id=$1",
    [accountId]
  );
  const deleted = await pool.query("delete from accounts where id=$1 returning id", [accountId]);
  if (!deleted.rowCount) return { deleted: false, media_cleanup: "not-needed" };

  let cleanupFailed = false;
  for (const stored of new Set(media.rows.map(row => row.storage_path).filter(Boolean))) {
    try {
      await removeDeletedMediaFile(stored, accountId, async storagePath => {
        const remaining = await pool.query(
          "select (exists(select 1 from creator_assets where storage_path=$1) or exists(select 1 from user_media where storage_path=$1)) as referenced",
          [storagePath]
        );
        return remaining.rows[0]?.referenced !== false;
      }, root);
    } catch (error) {
      cleanupFailed = true;
      console.error("account_delete_storage_cleanup_failed", error?.code || "UNKNOWN");
    }
  }
  return { deleted: true, media_cleanup: cleanupFailed ? "incomplete" : "attempted" };
}

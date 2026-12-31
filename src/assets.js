import { randomUUID } from "node:crypto";
import { storeUploadWithRecord } from "./upload-write.js";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { decodeUploadFilename } from "./upload-filename.js";
import { uploadStorageExtension, validAudioSignature, validImageSignature, validVideoSignature } from "./upload-media-policy.js";
import { maxBufferedUploadBytes } from "./request-raw.js";
import { assetQuota, registerAssetWithinQuota } from "./asset-quota.js";
import { removeDeletedMediaFile } from "./media-file-cleanup.js";

const categories = { image: "Bilder", overlay: "Overlays", frame_overlay: "Rahmen", background: "Hintergründe", audio: "Audio", video: "Video" };

function asset(row) {
  const actions = row.media_type === "audio" ? [{ key: "preview_audio", label: "AUDIO VORSCHAU" }] : row.media_type === "video" ? [{ key: "preview_video", label: "VIDEO VORSCHAU" }, { key: "add_video", label: "ALS VIDEO EINFÜGEN" }, { key: "video_background", label: "ALS VIDEO-HINTERGRUND" }] : [{ key: "add_image", label: "ALS BILD EINFÜGEN" }, { key: "add_overlay", label: "ALS OVERLAY EINFÜGEN" }];
  return { id: row.id, name: row.name, original_name: row.name, media_type: row.media_type, format: row.mime_type.split("/")[1] || "bin", mime_type: row.mime_type, size: Number(row.size_bytes), category: row.category, auto_category: row.category, has_alpha: row.mime_type === "image/png" || row.mime_type === "image/webp", url: `/assets/uploads/${row.storage_path}`, created_at: row.created_at, actions };
}

function cleanName(value) { return String(value || "upload").replace(/[^a-z0-9._-]/gi, "-").slice(0, 120) || "upload"; }

const categoryKeys = new Set(["image", "overlay", "frame_overlay", "background", "audio", "video"]);
const assetIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function listAssets(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const result = await getPool().query("select id, name, media_type, mime_type, size_bytes, storage_path, category, created_at from creator_assets where account_id = $1 order by created_at desc", [account.id]);
  const accountUsage = await getPool().query("select (coalesce((select sum(greatest(size_bytes,0)) from creator_assets where account_id=$1),0) + coalesce((select sum(greatest(size_bytes,0)) from user_media where account_id=$1),0))::text as total_bytes", [account.id]);
  const rows = result.rows.map(asset);
  return { assets: rows, categories, limits: assetQuota, usage: { count: rows.length, bytes: rows.reduce((sum, row) => sum + row.size, 0), account_total_bytes: Number(accountUsage.rows?.[0]?.total_bytes || 0) } };
}

export async function uploadAsset(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const mime = String(req.headers["content-type"] || "application/octet-stream").split(";")[0];
  const image = /^image\/(png|jpeg|webp|gif)$/.test(mime);
  const audio = /^audio\/(mpeg|wav|x-wav|ogg|webm|mp4)$/.test(mime);
  const video = /^video\/(mp4|webm|quicktime|x-matroska)$/.test(mime);
  if (!image && !audio && !video) return { error: "UNSUPPORTED_MEDIA_TYPE", status: 415 };
  const size = Buffer.isBuffer(body) ? body.length : Number(body?.size);
  const prefix = Buffer.isBuffer(body) ? body : body?.prefix;
  if (!Number.isSafeInteger(size) || size < 1 || size > maxBufferedUploadBytes) return { error: "INVALID_ASSET_SIZE", status: 413 };
  const validSignature = image ? validImageSignature(mime, prefix) : video ? validVideoSignature(mime, prefix) : validAudioSignature(mime, prefix);
  if (!validSignature) return { error: "INVALID_ASSET_SIGNATURE", status: 415 };
  const original = decodeUploadFilename(req.headers["x-cfs-file-name"], "upload");
  if (original === null) return { error: "INVALID_FILE_NAME", status: 400 };
  // Store by validated MIME, not a client-chosen filename extension.
  const stored = `${account.id}-${randomUUID()}${uploadStorageExtension(mime)}`;
  try {
    const pool = getPool();
    const result = await storeUploadWithRecord(stored, body, (objectKey, transaction) =>
      registerAssetWithinQuota(pool, account.id, {
        name: cleanName(original), mime, size, stored: objectKey,
        mediaType: image ? "image" : video ? "video" : "audio", category: req.uploadSessionCategory || (image ? "image" : video ? "video" : "audio"),
        uploadSessionId: req.uploadSessionId || null, client: transaction.client,
        uploadObjectWriteId: transaction.uploadObjectWriteId
      }), { contentType: mime, pool, accountId: account.id, targetKind: "asset", uploadSessionId: req.uploadSessionId || null });
    return { ok: true, asset: asset(result.rows[0]) };
  } catch (error) {
    if (["ASSET_LIMIT_REACHED", "ASSET_STORAGE_LIMIT_REACHED", "ACCOUNT_STORAGE_LIMIT_REACHED",
      "INVALID_ASSET_SIZE", "AUTHENTICATION_REQUIRED"].includes(error?.code)) {
      return { error: error.code, status: error.status, limits: assetQuota };
    }
    throw error;
  }
}

export async function updateAsset(req, id, body = {}) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!assetIdPattern.test(String(id)) || !body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "INVALID_ASSET_REQUEST", status: 400 };
  }
  if (Object.keys(body).some(key => key !== "category") || !categoryKeys.has(String(body.category || ""))) {
    return { error: "INVALID_ASSET_CATEGORY", status: 400 };
  }
  const row = (await getPool().query(
    "update creator_assets set category=$3 where id=$1 and account_id=$2 returning id,name,media_type,mime_type,size_bytes,storage_path,category,created_at",
    [id, account.id, String(body.category)]
  )).rows[0];
  return row ? { ok: true, asset: asset(row) } : { error: "ASSET_NOT_FOUND", status: 404 };
}

export async function deleteAsset(req, id) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!assetIdPattern.test(String(id))) return { error: "ASSET_NOT_FOUND", status: 404 };
  const pool = getPool();
  if (!pool) return { error: "DATABASE_NOT_CONFIGURED", status: 503 };
  const client = await pool.connect();
  let stored = null;
  try {
    await client.query("begin");
    const row = (await client.query(
      "select id,storage_path from creator_assets where id=$1 and account_id=$2 for update",
      [id, account.id]
    )).rows[0];
    if (!row) {
      await client.query("rollback");
      return { error: "ASSET_NOT_FOUND", status: 404 };
    }
    stored = row.storage_path;
    const projectReference = (await client.query(
      "select exists(select 1 from creator_projects where account_id=$1 and status <> 'archived' and jsonb_path_exists(data,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text))) as referenced",
      [account.id, `/assets/uploads/${stored}`]
    )).rows[0]?.referenced;
    if (projectReference !== false) {
      await client.query("rollback");
      return { error: "ASSET_IN_USE", status: 409 };
    }
    const websiteMediaTable = (await client.query("select to_regclass('public.website_studio_media') as table_name")).rows[0]?.table_name;
    if (websiteMediaTable) {
      const websiteReference = (await client.query(
        "select exists(select 1 from website_studio_media where account_id=$1 and asset_key=$2) as referenced",
        [account.id, id]
      )).rows[0]?.referenced;
      if (websiteReference !== false) {
        await client.query("rollback");
        return { error: "ASSET_IN_USE", status: 409 };
      }
    }
    const musicFeedbackTable = (await client.query("select to_regclass('public.creator_music_feedback_tracks') as table_name")).rows[0]?.table_name;
    if (musicFeedbackTable) {
      const feedbackReference = await client.query(
        "select exists(select 1 from creator_music_feedback_tracks where account_id=$1 and asset_id=$2) as referenced",
        [id, account.id]
      );
      if (feedbackReference.rows[0]?.referenced !== false) {
        await client.query("rollback");
        return { error: "ASSET_IN_USE", status: 409 };
      }
    }
    await client.query("delete from creator_assets where id=$1 and account_id=$2", [id, account.id]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    // Keep the API's reference-conflict contract even when another table's
    // RESTRICT constraint is the final authority (or wins a concurrent race).
    if (["23001", "23503"].includes(String(error?.code || ""))) return { error: "ASSET_IN_USE", status: 409 };
    throw error;
  } finally {
    client.release();
  }

  try {
    await removeDeletedMediaFile(stored, account.id, async storagePath => {
      const remaining = await pool.query(
        "select (exists(select 1 from creator_assets where storage_path=$1) or exists(select 1 from user_media where storage_path=$1)) as referenced",
        [storagePath]
      );
      return remaining.rows[0]?.referenced !== false;
    });
  } catch (error) {
    console.error("asset_delete_storage_cleanup_failed", error?.code || "UNKNOWN");
  }
  return { ok: true, deleted: true };
}

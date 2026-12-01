import { randomUUID } from "node:crypto";
import { storeUploadWithRecord } from "./upload-write.js";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { decodeUploadFilename } from "./upload-filename.js";
import { uploadStorageExtension, validAudioSignature, validImageSignature } from "./upload-media-policy.js";
import { maxBufferedUploadBytes } from "./request-raw.js";
import { assetQuota, registerAssetWithinQuota } from "./asset-quota.js";

const categories = { image: "Bilder", overlay: "Overlays", frame_overlay: "Rahmen", background: "Hintergründe", audio: "Audio", video: "Video" };

function asset(row) {
  const actions = row.media_type === "audio" ? [{ key: "preview_audio", label: "AUDIO VORSCHAU" }] : row.media_type === "video" ? [{ key: "preview_video", label: "VIDEO VORSCHAU" }] : [{ key: "add_image", label: "ALS BILD EINFÜGEN" }, { key: "add_overlay", label: "ALS OVERLAY EINFÜGEN" }];
  return { id: row.id, name: row.name, original_name: row.name, media_type: row.media_type, format: row.mime_type.split("/")[1] || "bin", mime_type: row.mime_type, size: Number(row.size_bytes), category: row.category, auto_category: row.category, has_alpha: row.mime_type === "image/png" || row.mime_type === "image/webp", url: `/assets/uploads/${row.storage_path}`, created_at: row.created_at, actions };
}

function cleanName(value) { return String(value || "upload").replace(/[^a-z0-9._-]/gi, "-").slice(0, 120) || "upload"; }

export async function listAssets(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const result = await getPool().query("select id, name, media_type, mime_type, size_bytes, storage_path, category, created_at from creator_assets where account_id = $1 order by created_at desc", [account.id]);
  const rows = result.rows.map(asset);
  return { assets: rows, categories, limits: assetQuota, usage: { count: rows.length, bytes: rows.reduce((sum, row) => sum + row.size, 0) } };
}

export async function uploadAsset(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const mime = String(req.headers["content-type"] || "application/octet-stream").split(";")[0];
  const image = /^image\/(png|jpeg|webp|gif)$/.test(mime);
  const audio = /^audio\/(mpeg|wav|x-wav|ogg|webm|mp4)$/.test(mime);
  if (!image && !audio) return { error: "UNSUPPORTED_MEDIA_TYPE", status: 415 };
  if (!body?.length || body.length > maxBufferedUploadBytes) return { error: "INVALID_ASSET_SIZE", status: 400 };
  if (!(image ? validImageSignature(mime, body) : validAudioSignature(mime, body))) return { error: "INVALID_ASSET_SIGNATURE", status: 415 };
  const original = decodeUploadFilename(req.headers["x-cfs-file-name"], "upload");
  if (original === null) return { error: "INVALID_FILE_NAME", status: 400 };
  // Store by validated MIME, not a client-chosen filename extension.
  const stored = `${randomUUID()}${uploadStorageExtension(mime)}`;
  try {
    const result = await storeUploadWithRecord(stored, body, () =>
      registerAssetWithinQuota(getPool(), account.id, {
        name: cleanName(original), mime, size: body.length, stored,
        mediaType: image ? "image" : "audio", category: image ? "image" : "audio"
      }));
    return { asset: asset(result.rows[0]) };
  } catch (error) {
    if (["ASSET_LIMIT_REACHED", "ASSET_STORAGE_LIMIT_REACHED",
      "INVALID_ASSET_SIZE", "AUTHENTICATION_REQUIRED"].includes(error?.code)) {
      return { error: error.code, status: error.status, limits: assetQuota };
    }
    throw error;
  }
}

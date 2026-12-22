export function mediaUploadStatusPayload(uploadsEnabled) {
  if (typeof uploadsEnabled !== "boolean") throw new TypeError("UPLOAD_STATUS_MUST_BE_BOOLEAN");
  return { ok: true, integrations: { storage: { uploadsEnabled } } };
}

const publicSessionErrors = new Set([
  "INVALID_UPLOAD_SESSION", "AUTHENTICATION_REQUIRED", "UPLOAD_RESERVATION_LIMIT",
  "ACCOUNT_STORAGE_LIMIT_REACHED", "ASSET_RESERVATION_LIMIT", "MEDIA_RESERVATION_LIMIT",
  "INVALID_UPLOAD_PART", "INVALID_UPLOAD_PART_SIZE", "UPLOAD_SESSION_NOT_FOUND",
  "UPLOAD_SESSION_EXPIRED", "UPLOAD_SESSION_NOT_OPEN", "UPLOAD_PART_CONFLICT",
  "UPLOAD_SESSION_FINALIZING", "UPLOAD_PARTS_MISSING", "UPLOAD_PART_INTEGRITY_FAILED",
  "UPLOAD_SIZE_MISMATCH", "UPLOAD_CHECKSUM_MISMATCH", "UPLOAD_SESSION_ALREADY_COMPLETED"
]);

/** Convert database failures to a stable response without exposing SQL details. */
export function uploadSessionHttpError(error, fallback, defaultStatus = 503) {
  if (error?.code === "42P01") return { status: 503, error: "UPLOAD_SESSION_SCHEMA_REQUIRED" };
  const code = String(error?.code || "");
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599
    ? error.status : defaultStatus;
  return { status, error: publicSessionErrors.has(code) ? code : fallback };
}

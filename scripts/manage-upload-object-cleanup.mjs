import pg from "pg";
import { getUploadObjectCleanupMetrics, recheckUnknownUploadObject } from "../src/upload-object-lifecycle.js";

const localUrl = String(process.env.UPLOAD_CLEANUP_ADMIN_DATABASE_URL || "");
const command = process.argv[2] || "status";
const id = process.argv[3] || "";
const apply = process.argv.slice(3).includes("--apply");

function safeFailure(code) {
  process.stderr.write(`${code}\n`);
  process.exitCode = 1;
}

try {
  if (!localUrl) throw Object.assign(new Error(), { code: "LOCAL_CLEANUP_DATABASE_URL_REQUIRED" });
  const target = new URL(localUrl);
  if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(target.hostname) ||
      process.env.NODE_ENV === "production" || process.env.CFS_RELEASE_MODE === "yes" ||
      process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.TIKTOK_REVIEW_DATABASE_URL || process.env.RENDER) {
    throw Object.assign(new Error(), { code: "REFUSING_NON_LOCAL_OR_RELEASE_TARGET" });
  }
  if (!new Set(["status", "recheck"]).has(command) || (command === "recheck" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
    throw Object.assign(new Error(), { code: "USAGE_STATUS_OR_RECHECK_ID" });
  }

  const pool = new pg.Pool({ connectionString: localUrl, ssl: false, max: 1,
    connectionTimeoutMillis: 5000, query_timeout: 15000, statement_timeout: 15000 });
  try {
    if (command === "status") {
      const metrics = await getUploadObjectCleanupMetrics(pool);
      process.stdout.write(`${JSON.stringify({ target: "loopback-only", dryRun: true, metrics }, null, 2)}\n`);
    } else if (!apply) {
      const result = await recheckUnknownUploadObject(pool, null, id, { dryRun: true });
      process.stdout.write(`${JSON.stringify({ target: "loopback-only", dryRun: true, result }, null, 2)}\n`);
    } else {
      if (String(process.env.ASSET_STORAGE_PROVIDER || "local").trim().toLowerCase() !== "local") {
        throw Object.assign(new Error(), { code: "LOCAL_STORAGE_PROVIDER_REQUIRED" });
      }
      const { uploadStorage } = await import("../src/upload-storage.js");
      if (uploadStorage.provider !== "local") throw Object.assign(new Error(), { code: "LOCAL_STORAGE_PROVIDER_REQUIRED" });
      const result = await recheckUnknownUploadObject(pool, uploadStorage, id, { dryRun: false });
      process.stdout.write(`${JSON.stringify({ target: "loopback-only", dryRun: false, result }, null, 2)}\n`);
    }
  } finally { await pool.end(); }
} catch (error) {
  safeFailure(/^[A-Z0-9_]{1,64}$/.test(String(error?.code || "")) ? error.code : "CLEANUP_OPERATOR_COMMAND_FAILED");
}

import pg from "pg";
import { getUploadObjectCleanupMetrics, recheckUnknownUploadObject } from "../src/upload-object-lifecycle.js";
import { resolveUploadCleanupOperatorTarget } from "../src/upload-cleanup-operator-target.js";

const args = process.argv.slice(2);
const command = args[0] || "status";
const id = command === "recheck" ? args[1] || "" : "";
const apply = args.includes("--apply");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeFailure(code) {
  process.stderr.write(`${code}\n`);
  process.exitCode = 1;
}

try {
  if (!new Set(["status", "recheck"]).has(command) || (command === "recheck" && !UUID.test(id)) ||
      (command === "status" && (id || apply))) {
    throw Object.assign(new Error(), { code: "USAGE_STATUS_OR_RECHECK_ID" });
  }
  const target = resolveUploadCleanupOperatorTarget(args, process.env);
  const pool = new pg.Pool({ connectionString: target.databaseUrl, ssl: target.ssl, max: 1,
    connectionTimeoutMillis: 5000, query_timeout: 15000, statement_timeout: 15000 });
  try {
    const identity = await pool.query("select current_database() as database_name");
    if (identity.rows?.[0]?.database_name !== target.databaseName) {
      throw Object.assign(new Error(), { code: "CLEANUP_DATABASE_IDENTITY_MISMATCH" });
    }
    if (command === "status") {
      const metrics = await getUploadObjectCleanupMetrics(pool);
      process.stdout.write(`${JSON.stringify({ target: target.name, dryRun: true, metrics }, null, 2)}\n`);
    } else if (!apply) {
      const result = await recheckUnknownUploadObject(pool, null, id, { dryRun: true });
      process.stdout.write(`${JSON.stringify({ target: target.name, dryRun: true, result }, null, 2)}\n`);
    } else {
      let storage;
      if (target.storageProvider === "local") {
        const { uploadStorage } = await import("../src/upload-storage.js");
        if (uploadStorage.provider !== "local") throw Object.assign(new Error(), { code: "LOCAL_STORAGE_PROVIDER_REQUIRED" });
        storage = uploadStorage;
      } else {
        // Use the explicitly matched configured S3 endpoint directly. Do not
        // allow the application's legacy local fallback to change the target.
        const { buildS3Adapter } = await import("../src/upload-storage.js");
        storage = buildS3Adapter(process.env);
        if (storage.provider !== "s3") throw Object.assign(new Error(), { code: "S3_STORAGE_PROVIDER_REQUIRED" });
      }
      const result = await recheckUnknownUploadObject(pool, storage, id, { dryRun: false });
      process.stdout.write(`${JSON.stringify({ target: target.name, dryRun: false, result }, null, 2)}\n`);
    }
  } finally { await pool.end(); }
} catch (error) {
  safeFailure(/^[A-Z0-9_]{1,64}$/.test(String(error?.code || "")) ? error.code : "CLEANUP_OPERATOR_COMMAND_FAILED");
}

import pg from "pg";
import { cleanupOrphanUploadObjects } from "../src/upload-object-lifecycle.js";
import { uploadStorage } from "../src/upload-storage.js";

const target = new URL(String(process.env.UPLOAD_CLEANUP_WORKER_DATABASE_URL || ""));
const database = decodeURIComponent(target.pathname.replace(/^\//, ""));
if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(target.hostname) ||
    !/^cfs_upload_sessions_[a-z0-9_]+$/i.test(database) || process.env.NODE_ENV === "production" ||
    !process.env.ASSET_UPLOAD_ROOT) {
  throw new Error("REFUSING_NON_ISOLATED_UPLOAD_CLEANUP_TEST");
}

const pool = new pg.Pool({ connectionString: target.toString(), ssl: false, max: 1, connectionTimeoutMillis: 5000 });
try {
  const result = await cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun: false, batchSize: 1 });
  process.stdout.write(`${JSON.stringify(result)}\n`);
} finally {
  await pool.end();
}

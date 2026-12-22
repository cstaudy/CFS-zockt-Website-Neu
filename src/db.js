import pg from "pg";
import { assertReviewDatabaseTarget } from "./review-db-target.js";

const { Pool } = pg;
let pool;

export function databaseConfigured() {
  assertReviewDatabaseTarget(process.env);
  return Boolean(process.env.DATABASE_URL);
}

// Keep TLS policy outside the URL so pg cannot replace the SSL options.
export function databasePoolOptions(env = process.env) {
  assertReviewDatabaseTarget(env);
  const url = new URL(env.DATABASE_URL);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new Error("Invalid PostgreSQL connection URL");
  }
  // Only retain URL options explicitly supported by this application.
  for (const key of [...url.searchParams.keys()]) {
    if (key !== "application_name") url.searchParams.delete(key);
  }
  const mode = env.DATABASE_SSL;
  if (mode !== undefined && mode !== "" && mode !== "true" && mode !== "false") {
    throw new Error("Invalid DATABASE_SSL setting");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (mode === "false" && (!local || env.NODE_ENV === "production")) {
    throw new Error("Unencrypted PostgreSQL is allowed only for local non-production use");
  }
  const ssl = mode === "false" ? false : { rejectUnauthorized: true };
  if (ssl && env.DATABASE_SSL_CA) ssl.ca = env.DATABASE_SSL_CA;
  const reviewTarget = assertReviewDatabaseTarget(env);
  if (reviewTarget.reviewMode && (!ssl || ssl.rejectUnauthorized !== true)) {
    throw new Error("REVIEW_DATABASE_TLS_CERTIFICATE_VERIFICATION_REQUIRED");
  }
  const configuredTimeout = Number(env.DB_QUERY_TIMEOUT_MS);
  const queryTimeout = Number.isFinite(configuredTimeout) ? Math.min(10_000, Math.max(1_000, Math.floor(configuredTimeout))) : 3_000;
  return {
    connectionString: url.toString(),
    max: Number(env.DB_POOL_MAX || 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    query_timeout: queryTimeout,
    statement_timeout: queryTimeout,
    ssl
  };
}

export function getPool() {
  if (!databaseConfigured()) return null;
  if (!pool) {
    pool = new Pool(databasePoolOptions());
    pool.on("error", error => console.error("database_pool_error", {
      error_name: /^[A-Za-z0-9_.-]{1,64}$/.test(String(error?.name || "")) ? error.name : "Error",
      error_code: /^[A-Za-z0-9_.-]{1,64}$/.test(String(error?.code || "")) ? error.code : undefined
    }));
  }
  return pool;
}

export async function databaseCheck() {
  let activePool;
  try {
    activePool = getPool();
  } catch {
    return {
      configured: Boolean(process.env.DATABASE_URL || process.env.CFS_TIKTOK_REVIEW_MODE),
      connected: false,
      error: "DATABASE_CONFIGURATION_INVALID",
      error_code: "DATABASE_CONFIGURATION_INVALID"
    };
  }
  if (!activePool) return { configured: false, connected: false };
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await activePool.query("select 1");
      return { configured: true, connected: true };
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  return { configured: true, connected: false, error: "DATABASE_UNAVAILABLE", error_code: lastError?.code || "DATABASE_CHECK_FAILED" };
}

export async function closeDatabase() {
  if (pool) await pool.end();
  pool = undefined;
}


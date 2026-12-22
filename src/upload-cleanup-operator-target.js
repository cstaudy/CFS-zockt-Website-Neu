import { createHash } from "node:crypto";

const loopbackHosts = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const forbiddenEnvironment = env => env.NODE_ENV === "production" || env.CFS_RELEASE_MODE === "yes" ||
  Boolean(env.DATABASE_URL || env.NEON_DATABASE_URL || env.TIKTOK_REVIEW_DATABASE_URL || env.RENDER);

function parsedDatabaseUrl(env) {
  const raw = String(env.UPLOAD_CLEANUP_ADMIN_DATABASE_URL || "");
  if (!raw) throw Object.assign(new Error(), { code: "LOCAL_CLEANUP_DATABASE_URL_REQUIRED" });
  try { return new URL(raw); }
  catch { throw Object.assign(new Error(), { code: "CLEANUP_DATABASE_TARGET_INVALID" }); }
}

function getFlag(argv, name) {
  const index = argv.indexOf(name);
  return index < 0 ? "" : String(argv[index + 1] || "");
}

/** Fail-closed target binding. Returned values are for internal use only; never serialize them. */
export function resolveUploadCleanupOperatorTarget(argv, env) {
  if (forbiddenEnvironment(env)) throw Object.assign(new Error(), { code: "REFUSING_NON_LOCAL_OR_RELEASE_TARGET" });
  const selected = getFlag(argv, "--target") || "local";
  const database = parsedDatabaseUrl(env);
  const databaseName = decodeURIComponent(database.pathname.replace(/^\//, ""));

  if (selected === "local") {
    if (!loopbackHosts.has(database.hostname) || env.ASSET_STORAGE_PROVIDER && env.ASSET_STORAGE_PROVIDER.toLowerCase() !== "local" ||
        env.UPLOAD_CLEANUP_TARGET_ENV || env.UPLOAD_CLEANUP_EXPECTED_DATABASE_HOST || env.UPLOAD_CLEANUP_EXPECTED_STORAGE_ENDPOINT) {
      throw Object.assign(new Error(), { code: "REFUSING_NON_LOCAL_OR_RELEASE_TARGET" });
    }
    return { name: "local", databaseUrl: database.toString(), databaseName, ssl: false, storageProvider: "local" };
  }

  if (selected !== "neon-staging" || env.UPLOAD_CLEANUP_TARGET_ENV !== "neon-staging" ||
      getFlag(argv, "--confirm-target") !== "neon-staging") {
    throw Object.assign(new Error(), { code: "CLEANUP_TARGET_CONFIRMATION_REQUIRED" });
  }
  if (String(env.ASSET_STORAGE_PROVIDER || "").toLowerCase() !== "s3") {
    throw Object.assign(new Error(), { code: "S3_STORAGE_PROVIDER_REQUIRED" });
  }

  const expected = {
    databaseHost: String(env.UPLOAD_CLEANUP_EXPECTED_DATABASE_HOST || "").trim().toLowerCase(),
    databaseName: String(env.UPLOAD_CLEANUP_EXPECTED_DATABASE_NAME || "").trim(),
    storageEndpoint: String(env.UPLOAD_CLEANUP_EXPECTED_STORAGE_ENDPOINT || "").trim().replace(/\/$/, ""),
    bucket: String(env.UPLOAD_CLEANUP_EXPECTED_STORAGE_BUCKET || "").trim(),
    region: String(env.UPLOAD_CLEANUP_EXPECTED_STORAGE_REGION || "").trim()
  };
  let endpoint;
  try { endpoint = new URL(String(env.ASSET_STORAGE_ENDPOINT || "")); }
  catch { throw Object.assign(new Error(), { code: "S3_STORAGE_MAPPING_INVALID" }); }
  if (!expected.databaseHost || !expected.databaseName || !expected.storageEndpoint || !expected.bucket || !expected.region ||
      !/\.neon\.tech$/i.test(database.hostname) || database.hostname.toLowerCase() !== expected.databaseHost ||
      databaseName !== expected.databaseName || !new Set(["require", "verify-ca", "verify-full"]).has(String(database.searchParams.get("sslmode") || "").toLowerCase()) ||
      endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
      `${endpoint.origin}${endpoint.pathname.replace(/\/$/, "")}` !== expected.storageEndpoint ||
      String(env.ASSET_STORAGE_BUCKET || "").trim() !== expected.bucket || String(env.ASSET_STORAGE_REGION || "").trim() !== expected.region) {
    throw Object.assign(new Error(), { code: "CLEANUP_TARGET_MAPPING_MISMATCH" });
  }

  const mapping = `neon-staging|${database.hostname.toLowerCase()}|${databaseName}|${expected.storageEndpoint}|${expected.bucket}|${expected.region}`;
  const confirmation = createHash("sha256").update(mapping).digest("hex").toUpperCase();
  if (getFlag(argv, "--confirm-mapping") !== confirmation) {
    throw Object.assign(new Error(), { code: "CLEANUP_TARGET_MAPPING_CONFIRMATION_REQUIRED" });
  }
  return { name: "neon-staging", databaseUrl: database.toString(), databaseName, ssl: { rejectUnauthorized: true },
    storageProvider: "s3", storage: { endpoint: expected.storageEndpoint, bucket: expected.bucket, region: expected.region } };
}

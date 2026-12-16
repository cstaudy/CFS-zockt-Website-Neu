const enabled = env => String(env.CFS_TIKTOK_REVIEW_MODE || "").trim().toLowerCase() === "yes";

export function assertReviewDatabaseTarget(env = process.env) {
  if (!enabled(env)) return { reviewMode: false };

  let url;
  try {
    url = new URL(String(env.DATABASE_URL || ""));
  } catch {
    throw new Error("REVIEW_DATABASE_URL_INVALID");
  }

  const expectedHost = String(env.CFS_REVIEW_DATABASE_HOST || "").trim().toLowerCase();
  const expectedDatabase = String(env.CFS_REVIEW_DATABASE_NAME || "").trim();
  const productionHost = String(env.CFS_PRODUCTION_DATABASE_HOST || "").trim().toLowerCase();
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));

  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname.endsWith(".neon.tech")) {
    throw new Error("REVIEW_DATABASE_MUST_USE_NEON_TLS");
  }
  if (!expectedHost || !expectedDatabase) throw new Error("REVIEW_DATABASE_TARGET_EXPECTATION_REQUIRED");
  if (url.hostname.toLowerCase() !== expectedHost) throw new Error("REVIEW_DATABASE_HOST_MISMATCH");
  if (!database || database !== expectedDatabase) throw new Error("REVIEW_DATABASE_NAME_MISMATCH");
  if (productionHost && url.hostname.toLowerCase() === productionHost) throw new Error("REVIEW_DATABASE_MATCHES_PRODUCTION");
  if (String(env.DATABASE_SSL || "").trim().toLowerCase() !== "true") throw new Error("REVIEW_DATABASE_TLS_REQUIRED");

  return { reviewMode: true, host: expectedHost, database };
}

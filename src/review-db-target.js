const REVIEW_MODE_ON = "yes";
const REVIEW_MODE_OFF = "no";
const PROJECT_ID = /^[a-z0-9-]{8,64}$/;
const BRANCH_ID = /^br-[a-z0-9]+$/;
const ENDPOINT_ID = /^ep-[a-z0-9-]+$/;

const text = value => String(value ?? "").trim();
const lower = value => text(value).toLowerCase();
const fail = code => { throw new Error(code); };

function readMode(env) {
  const raw = lower(env.CFS_TIKTOK_REVIEW_MODE);
  if (!raw || raw === REVIEW_MODE_OFF) return false;
  if (raw === REVIEW_MODE_ON) return true;
  return fail("REVIEW_MODE_INVALID");
}

function identifier(env, key, pattern) {
  const value = text(env[key]);
  if (!pattern.test(value)) fail("REVIEW_DATABASE_IDENTITY_REQUIRED");
  return value;
}

function directEndpointHost(env, hostKey, endpointId) {
  const host = lower(env[hostKey]);
  if (!host || !host.endsWith(".neon.tech") || host.includes("-pooler.")) {
    fail("REVIEW_DATABASE_DIRECT_ENDPOINT_REQUIRED");
  }
  if (host.split(".", 1)[0] !== endpointId) fail("REVIEW_DATABASE_ENDPOINT_HOST_MISMATCH");
  return host;
}

function identity(env, prefix) {
  const projectId = identifier(env, `${prefix}_PROJECT_ID`, PROJECT_ID);
  const branchId = identifier(env, `${prefix}_BRANCH_ID`, BRANCH_ID);
  const endpointId = identifier(env, `${prefix}_ENDPOINT_ID`, ENDPOINT_ID);
  const host = directEndpointHost(env, `${prefix}_HOST`, endpointId);
  const role = text(env[`${prefix}_ROLE`]);
  const database = text(env[`${prefix}_NAME`]);
  if (!/^[a-zA-Z_][a-zA-Z0-9_$-]{0,62}$/.test(role) || !database) {
    fail("REVIEW_DATABASE_IDENTITY_REQUIRED");
  }
  return { projectId, branchId, endpointId, host, role, database };
}

export function assertReviewDatabaseTarget(env = process.env) {
  if (!readMode(env)) return { reviewMode: false };

  const rawUrl = text(env.DATABASE_URL);
  if (!rawUrl) fail("REVIEW_DATABASE_URL_REQUIRED");

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    fail("REVIEW_DATABASE_URL_INVALID");
  }

  if (!["postgres:", "postgresql:"].includes(url.protocol)) fail("REVIEW_DATABASE_URL_INVALID");
  if (lower(env.DATABASE_SSL) !== "true") fail("REVIEW_DATABASE_TLS_REQUIRED");

  const review = identity(env, "CFS_REVIEW_DATABASE");
  const production = identity(env, "CFS_PRODUCTION_DATABASE");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  let role;
  try {
    role = decodeURIComponent(url.username);
  } catch {
    fail("REVIEW_DATABASE_URL_INVALID");
  }

  const actualHost = lower(url.hostname);
  if (!actualHost.endsWith(".neon.tech")) fail("REVIEW_DATABASE_NEON_HOST_REQUIRED");
  if (actualHost.includes("-pooler.")) fail("REVIEW_DATABASE_POOLER_NOT_ALLOWED");
  if (actualHost !== review.host) fail("REVIEW_DATABASE_HOST_MISMATCH");
  if (actualHost.split(".", 1)[0] !== review.endpointId) fail("REVIEW_DATABASE_ENDPOINT_HOST_MISMATCH");
  if (database !== review.database) fail("REVIEW_DATABASE_NAME_MISMATCH");
  if (!role || role !== review.role) fail("REVIEW_DATABASE_ROLE_MISMATCH");

  if (review.projectId === production.projectId && review.branchId === production.branchId) {
    fail("REVIEW_DATABASE_MATCHES_PRODUCTION_BRANCH");
  }
  if (review.branchId === production.branchId || review.endpointId === production.endpointId ||
      review.host === production.host || review.role === production.role) {
    fail("REVIEW_DATABASE_MATCHES_PRODUCTION");
  }

  return {
    reviewMode: true,
    projectId: review.projectId,
    branchId: review.branchId,
    endpointId: review.endpointId,
    host: review.host,
    database: review.database,
    role: review.role
  };
}

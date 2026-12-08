import { createHash } from "node:crypto";
import { getPool } from "./db.js";
import { currentAccount, sessionFromRequest, verifyAccountPassword } from "./auth.js";
import { requireAdmin } from "./projects.js";

const ELEVATION_MINUTES = 10;

function sessionHash(req) {
  const token = sessionFromRequest(req);
  return token ? createHash("sha256").update(token).digest("hex") : "";
}

function expectedOrigin(req) {
  const configured = String(process.env.APP_BASE_URL || "").trim();
  if (configured) {
    try { return new URL(configured).origin; } catch { return ""; }
  }
  const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "").split(",")[0].trim();
  const protocol = forwardedProto || (req.socket?.encrypted ? "https" : "http");
  return `${protocol}://${req.headers?.host || ""}`;
}

// Admin mutations require a browser origin or same-origin referrer. This is
// deliberately stricter than the public API's compatibility rule that allows
// origin-less non-browser requests.
export function sameOriginMutation(req) {
  const expected = expectedOrigin(req);
  if (!expected) return false;
  const origin = String(req.headers?.origin || "").trim();
  if (origin) return origin === expected;
  const referer = String(req.headers?.referer || "").trim();
  if (!referer) return false;
  try { return new URL(referer).origin === expected; } catch { return false; }
}

export function activeElevation(row, now = Date.now()) {
  if (!row || row.revoked_at) return false;
  const expiry = Date.parse(String(row.expires_at || ""));
  return Number.isFinite(expiry) && expiry > now;
}

function schemaError(error) {
  return error?.code === "42P01" ? { error: "ADMIN_ELEVATION_SCHEMA_REQUIRED", status: 503 } : null;
}

function reauthRequired() {
  return { error: "ADMIN_REAUTH_REQUIRED", code: "admin_reauth_required", status: 428 };
}

export async function readAdminElevation(req) {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  const hash = sessionHash(req);
  if (!hash) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    const row = (await getPool().query(
      "select expires_at,revoked_at from admin_elevations where session_token_hash=$1 and account_id=$2",
      [hash, admin.id]
    )).rows[0];
    return { ok: true, available: true, active: activeElevation(row), expires_at: activeElevation(row) ? row.expires_at : null };
  } catch (error) { return schemaError(error) || { error: "ADMIN_ELEVATION_READ_FAILED", status: 503 }; }
}

export async function grantAdminElevation(req, body = {}) {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  if (!sameOriginMutation(req)) return { error: "CSRF_ORIGIN_REQUIRED", status: 403 };
  const password = String(body?.password || "");
  if (!password || password.length > 128) return { error: "INVALID_CURRENT_PASSWORD", status: 401 };
  const verified = await verifyAccountPassword(req, password);
  if (!verified) return { error: "INVALID_CURRENT_PASSWORD", status: 401 };
  const hash = sessionHash(req);
  if (!hash) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    const row = (await getPool().query(`
      insert into admin_elevations(session_token_hash,account_id,expires_at,revoked_at)
      values($1,$2,now()+($3 || ' minutes')::interval,null)
      on conflict(session_token_hash) do update set account_id=excluded.account_id,
        expires_at=excluded.expires_at,revoked_at=null,last_used_at=now()
      returning expires_at`, [hash, admin.id, String(ELEVATION_MINUTES)])).rows[0];
    await getPool().query(
      "insert into audit_events(account_id,event_name,metadata) values($1,'admin_elevation_granted',$2::jsonb)",
      [admin.id, JSON.stringify({ duration_minutes: ELEVATION_MINUTES, session_bound: true })]
    );
    return { ok: true, available: true, active: true, expires_at: row.expires_at, duration_minutes: ELEVATION_MINUTES };
  } catch (error) { return schemaError(error) || { error: "ADMIN_ELEVATION_FAILED", status: 503 }; }
}

export async function revokeAdminElevation(req) {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  if (!sameOriginMutation(req)) return { error: "CSRF_ORIGIN_REQUIRED", status: 403 };
  const hash = sessionHash(req);
  if (!hash) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    await getPool().query("update admin_elevations set revoked_at=now(),last_used_at=now() where session_token_hash=$1 and account_id=$2 and revoked_at is null", [hash, admin.id]);
    await getPool().query(
      "insert into audit_events(account_id,event_name,metadata) values($1,'admin_elevation_revoked',$2::jsonb)",
      [admin.id, JSON.stringify({ session_bound: true })]
    );
    return { ok: true, available: true, active: false, expires_at: null };
  } catch (error) { return schemaError(error) || { error: "ADMIN_ELEVATION_REVOKE_FAILED", status: 503 }; }
}

export async function requireAdminMutation(req, deps = {}) {
  const admin = deps.admin || await requireAdmin(req);
  if (admin.error) return admin;
  if (!sameOriginMutation(req)) return { error: "CSRF_ORIGIN_REQUIRED", status: 403 };
  const hash = sessionHash(req);
  if (!hash) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = deps.pool || getPool();
  try {
    const row = (await pool.query(
      "select expires_at,revoked_at from admin_elevations where session_token_hash=$1 and account_id=$2",
      [hash, admin.id]
    )).rows[0];
    if (!activeElevation(row, deps.now ?? Date.now())) return reauthRequired();
    await pool.query("update admin_elevations set last_used_at=now() where session_token_hash=$1 and account_id=$2", [hash, admin.id]);
    return { ...admin, pool, elevation: row };
  } catch (error) { return schemaError(error) || { error: "ADMIN_ELEVATION_CHECK_FAILED", status: 503 }; }
}

export { ELEVATION_MINUTES };

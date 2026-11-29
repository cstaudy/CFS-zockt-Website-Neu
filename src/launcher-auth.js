import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getPool } from "./db.js";

// Launcher calls require either the legacy server-side bridge credential or a
// signed per-device credential, plus a paired, active device at the database
// boundary. Use constant-time verification and retain legacy compatibility
// only for the staged rollout.
// Secret rotation / minimum strength changes require separate operational rollout.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DEVICE_TOKEN_PREFIX = "cfsd_";
const DEVICE_TOKEN_PATTERN = /^cfsd_([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/;

function header(req, name) {
  const value = req?.headers?.[name];
  return typeof value === "string" ? value : "";
}

// The signing key is a server-only secret. It is never shipped to the
// launcher. A dedicated key is preferred; the legacy bridge key remains a
// compatibility fallback during the staged rollout.
export function launcherSigningSecret() {
  const dedicated = process.env.LAUNCHER_DEVICE_SIGNING_SECRET;
  if (typeof dedicated === "string" && dedicated.length > 0) return dedicated;
  const legacy = process.env.LAUNCHER_BRIDGE_SECRET;
  return typeof legacy === "string" && legacy.length > 0 ? legacy : null;
}

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

function safeEqualText(left, right) {
  const leftDigest = createHash("sha256").update(left).digest();
  const rightDigest = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

/**
 * Create a device credential whose secret material is known only to the
 * server and the newly registering launcher. The payload is intentionally
 * opaque to the UI; it contains only a device id and an expiry timestamp.
 */
export function deviceCredentialForId(deviceId, expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000) {
  const secret = launcherSigningSecret();
  if (!secret || typeof deviceId !== "string" || !UUID.test(deviceId)) return null;
  const expiry = Number(expiresAt);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now()) return null;
  const payload = `${deviceId.toLowerCase()}|${expiry}`;
  const encodedPayload = base64url(payload);
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${DEVICE_TOKEN_PREFIX}${encodedPayload}.${signature}`;
}

export function verifyDeviceCredential(token) {
  const secret = launcherSigningSecret();
  if (!secret || typeof token !== "string" || token.length > 512) return null;
  const match = DEVICE_TOKEN_PATTERN.exec(token);
  if (!match) return null;
  const [, encodedPayload, suppliedSignature] = match;
  const expectedSignature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  if (!safeEqualText(expectedSignature, suppliedSignature)) return null;
  let payload;
  try {
    payload = Buffer.from(encodedPayload, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const separator = payload.lastIndexOf("|");
  if (separator <= 0) return null;
  const deviceId = payload.slice(0, separator);
  const expiresAt = Number(payload.slice(separator + 1));
  if (!UUID.test(deviceId) || !Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) return null;
  return { deviceId: deviceId.toLowerCase(), expiresAt };
}

export function launcherAuthorized(req) {
  const expected = process.env.LAUNCHER_BRIDGE_SECRET;
  const supplied = header(req, "x-cfs-launcher-secret");
  if (typeof expected === "string" && expected.length > 0 && supplied.length > 0 && safeEqualText(expected, supplied)) return true;

  // The per-device credential is bound to the id header before any database
  // access. This prevents a credential for device A from being replayed as
  // device B. The database status check remains mandatory in each operation.
  const credential = verifyDeviceCredential(header(req, "x-cfs-device-token"));
  const deviceId = header(req, "x-cfs-device-id");
  return Boolean(credential && UUID.test(deviceId) && credential.deviceId === deviceId.toLowerCase());
}

export async function activeLauncherDevice(req) {
  if (!launcherAuthorized(req)) return { error: "LAUNCHER_UNAUTHORIZED", status: 401 };
  const id = req?.headers?.["x-cfs-device-id"];
  if (typeof id !== "string" || !UUID.test(id)) return { error: "DEVICE_ID_REQUIRED", status: 400 };
  const result = await getPool().query(
    "update launcher_devices set last_seen_at=now(),updated_at=now() where id=$1 and status='active' and account_id is not null returning id,account_id",
    [id]
  );
  return result.rows[0] || { error: "DEVICE_NOT_ACTIVE", status: 403 };
}

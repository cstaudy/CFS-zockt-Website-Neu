import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_TTL_SECONDS = 300;
const sign = (value, secret) => createHmac("sha256", secret).update(value).digest();
const secretFrom = env => String(env.CFS_STORAGE_ACCESS_SECRET || "");

export function createStorageAccessToken({ accountId, storagePath, ttlSeconds = 120, secret, now = Date.now() }) {
  if (!UUID.test(String(accountId)) || typeof storagePath !== "string" || !storagePath ||
      storagePath.length > 512 || storagePath.startsWith("/") || storagePath.includes("\\") ||
      storagePath.split("/").some(part => !part || part === "." || part === ".." || part.startsWith(".")) ||
      !Number.isInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > MAX_TTL_SECONDS ||
      typeof secret !== "string" || Buffer.byteLength(secret) < 32 || !Number.isSafeInteger(now)) {
    throw new Error("STORAGE_ACCESS_TOKEN_REQUEST_INVALID");
  }
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: accountId.toLowerCase(), key: storagePath,
    iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + ttlSeconds,
    nonce: randomBytes(12).toString("base64url") })).toString("base64url");
  const signature = sign(payload, secret).toString("base64url");
  return `${payload}.${signature}`;
}

export function verifyStorageAccessToken(token, { storagePath, secret, now = Date.now() }) {
  if (typeof token !== "string" || token.length > 1600 || typeof secret !== "string" ||
      Buffer.byteLength(secret) < 32 || !Number.isSafeInteger(now)) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null;
  let actual;
  try { actual = Buffer.from(parts[1], "base64url"); } catch { return null; }
  const expected = sign(parts[0], secret);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")); } catch { return null; }
  const current = Math.floor(now / 1000);
  if (payload?.v !== 1 || !UUID.test(String(payload.sub || "")) ||
      typeof payload.key !== "string" || payload.key !== storagePath ||
      !Number.isSafeInteger(payload.iat) || !Number.isSafeInteger(payload.exp) ||
      payload.iat > current + 30 || payload.exp <= current || payload.exp <= payload.iat ||
      payload.exp - payload.iat > MAX_TTL_SECONDS ||
      typeof payload.nonce !== "string" || !/^[A-Za-z0-9_-]{16}$/.test(payload.nonce)) return null;
  return { accountId: payload.sub, expiresAt: payload.exp * 1000 };
}

export async function issueOwnedStorageAccess(req, kind, id) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!UUID.test(String(id)) || !["asset", "media"].includes(kind)) return { error: "MEDIA_NOT_FOUND", status: 404 };
  const secret = secretFrom(process.env);
  if (Buffer.byteLength(secret) < 32) return { error: "STORAGE_ACCESS_UNAVAILABLE", status: 503 };
  const table = kind === "asset" ? "creator_assets" : "user_media";
  const row = (await getPool().query(`select storage_path from ${table} where id=$1 and account_id=$2`, [id, account.id])).rows[0];
  if (!row?.storage_path) return { error: "MEDIA_NOT_FOUND", status: 404 };
  const ttlSeconds = 120;
  const token = createStorageAccessToken({ accountId: account.id, storagePath: row.storage_path,
    ttlSeconds, secret });
  const key = String(row.storage_path).split("/").map(encodeURIComponent).join("/");
  return { ok: true, url: `/assets/uploads/${key}?access_token=${encodeURIComponent(token)}`,
    expires_in_seconds: ttlSeconds, expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString() };
}

export function verifyConfiguredStorageAccess(token, storagePath, env = process.env, options = {}) {
  return verifyStorageAccessToken(token, { storagePath, secret: secretFrom(env), ...options });
}

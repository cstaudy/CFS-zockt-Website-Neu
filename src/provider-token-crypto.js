import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// The three-part envelope is the format used by the existing Twitch/TikTok
// rows. Keep it readable during a controlled key transition. New rows use the
// versioned envelope only when PROVIDER_TOKEN_KEY is configured.
const LEGACY_PARTS = 3;
const VERSIONED_PREFIX = "v2";

function digest(label, value) {
  return createHash("sha256").update(`${label}\0${value}`, "utf8").digest();
}

function legacyKey(env) {
  return env?.SESSION_SECRET ? createHash("sha256").update(String(env.SESSION_SECRET), "utf8").digest() : null;
}

function dedicatedKey(env) {
  return env?.PROVIDER_TOKEN_KEY ? digest("cfs-provider-token-v2", String(env.PROVIDER_TOKEN_KEY)) : null;
}

function envelope(secret, value, prefix = "") {
  if (!secret) throw new Error("PROVIDER_TOKEN_KEY_UNAVAILABLE");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const data = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  const fields = [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")];
  return prefix ? `${prefix}.${fields.join(".")}` : fields.join(".");
}

function decode(secret, fields) {
  if (!secret || fields.length !== LEGACY_PARTS || fields.some(value => !value)) return null;
  if (fields.some(value => !/^[A-Za-z0-9_-]+$/.test(value) || Buffer.from(value, "base64url").toString("base64url") !== value)) return null;
  try {
    const iv = Buffer.from(fields[0], "base64url");
    const tag = Buffer.from(fields[1], "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = createDecipheriv("aes-256-gcm", secret, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(Buffer.from(fields[2], "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function sealProviderToken(value, { env = process.env } = {}) {
  const dedicated = dedicatedKey(env);
  return dedicated ? envelope(dedicated, value, VERSIONED_PREFIX) : envelope(legacyKey(env), value);
}

export function openProviderToken(value, { env = process.env } = {}) {
  const text = String(value || "");
  const fields = text.split(".");
  if (fields.length === LEGACY_PARTS) return decode(legacyKey(env), fields);
  if (fields.length === LEGACY_PARTS + 1 && fields[0] === VERSIONED_PREFIX) return decode(dedicatedKey(env), fields.slice(1));
  return null;
}

export function providerTokenFormat(value) {
  const fields = String(value || "").split(".");
  if (fields.length === LEGACY_PARTS) return "legacy-session-secret";
  if (fields.length === LEGACY_PARTS + 1 && fields[0] === VERSIONED_PREFIX) return "provider-key-v2";
  return "invalid";
}

export function providerTokenEncryptionStatus(env = process.env) {
  return {
    configured: Boolean(env?.PROVIDER_TOKEN_KEY || env?.SESSION_SECRET),
    dedicated_key: Boolean(env?.PROVIDER_TOKEN_KEY),
    legacy_compatibility: Boolean(env?.SESSION_SECRET)
  };
}

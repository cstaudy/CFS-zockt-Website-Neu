import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { clientAddress } from "./client-address.js";

export const SUPPORT_LIMIT = 10;
export const SUPPORT_WINDOW_SECONDS = 900;

function canonicalAddress(req, env) {
  // Without a configured proxy policy, never trust forwarded headers. The
  // socket fallback can group multiple visitors behind the same reverse proxy.
  const configured = String(env.CFS_RATE_LIMIT_CLIENT_IP_SOURCE || "").trim();
  const address = configured ? clientAddress(req, env) : String(req?.socket?.remoteAddress || "").trim();
  const version = isIP(address);
  if (version === 4) return address;
  if (version !== 6) throw new Error("SUPPORT_CLIENT_ADDRESS_UNAVAILABLE");
  const normalized = new URL(`http://[${address}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(normalized);
  if (!mapped) return normalized;
  const high = parseInt(mapped[1], 16), low = parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join(".");
}

export function createSupportThrottle({ clock = () => performance.now(),
  limit = SUPPORT_LIMIT, windowSeconds = SUPPORT_WINDOW_SECONDS, capacity = 20000 } = {}) {
  if (![limit, windowSeconds, capacity].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new Error("SUPPORT_RATE_LIMIT_CONFIGURATION_INVALID");
  }
  const salt = randomBytes(32);
  const buckets = new Map();
  return {
    allow(req, env = process.env) {
      const address = canonicalAddress(req, env);
      const key = createHmac("sha256", salt).update(address).digest("hex");
      const now = clock();
      // Fixed windows inserted in monotonic expiry order: prune only the
      // expired prefix. Never evict a live bucket to admit a new client.
      for (const [candidate, entry] of buckets) {
        if (entry.expiresAt > now) break;
        buckets.delete(candidate);
      }
      let bucket = buckets.get(key);
      if (!bucket) {
        if (buckets.size >= capacity) return { allowed: false, retryAfter: 60 };
        bucket = { count: 0, expiresAt: now + windowSeconds * 1000 };
        buckets.set(key, bucket);
      }
      if (bucket.count >= limit) {
        return { allowed: false, retryAfter: Math.max(1, Math.ceil((bucket.expiresAt - now) / 1000)) };
      }
      bucket.count++;
      return { allowed: true, retryAfter: 0 };
    }
  };
}

const supportThrottle = createSupportThrottle();

// Reuse the existing shared-store policy when enabled. Never downgrade a
// failed or misconfigured shared limiter to the process-local fallback.
export async function enforceSupportLimit(req, res, { sharedEnabled, sharedLimit, json,
  localThrottle = supportThrottle }) {
  let enabled;
  try { enabled = sharedEnabled(); }
  catch { json(res, 503, { error: "RATE_LIMIT_CONFIGURATION_INVALID" }); return false; }
  if (enabled) return sharedLimit(req, res, "support-report", SUPPORT_LIMIT, SUPPORT_WINDOW_SECONDS);
  let result;
  try { result = localThrottle.allow(req); }
  catch { json(res, 503, { error: "SUPPORT_RATE_LIMIT_UNAVAILABLE" }); return false; }
  if (result.allowed) return true;
  res.setHeader("retry-after", String(result.retryAfter));
  json(res, 429, { error: "RATE_LIMITED", code: "rate_limited" });
  return false;
}

import { createHash, randomBytes } from "node:crypto";

// Process-local protection for the explicitly enabled public sign-up route.
// Multi-instance deployments still need a shared rate-limit store.
const salt = randomBytes(24);
const windowMs = 60 * 60 * 1000;
const addressLimit = 6;
const addressEmailLimit = 3;
const capacity = 20000;

const digest = value => createHash("sha256").update(salt).update(String(value)).digest("hex");

export function createRegistrationThrottle() {
  const buckets = new Map();

  function reserve(key, maximum, now) {
    let bucket = buckets.get(key);
    if (!bucket || bucket.expiresAt <= now) {
      if (!bucket && buckets.size >= capacity) {
        for (const [candidate, entry] of buckets) {
          if (entry.expiresAt <= now) buckets.delete(candidate);
        }
        if (buckets.size >= capacity) return { allowed: false, retryAfter: 60 };
      }
      bucket = { count: 0, expiresAt: now + windowMs };
      buckets.set(key, bucket);
    }
    if (bucket.count >= maximum) {
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((bucket.expiresAt - now) / 1000)) };
    }
    bucket.count += 1;
    return { allowed: true, retryAfter: 0 };
  }

  return {
    allow(address, email, now = Date.now()) {
      const source = String(address || "unknown").slice(0, 128);
      const identity = String(email || "").trim().toLowerCase().slice(0, 320);
      const ipResult = reserve(`ip:${digest(source)}`, addressLimit, now);
      if (!ipResult.allowed) return ipResult;
      return reserve(`pair:${digest(`${source}\0${identity}`)}`, addressEmailLimit, now);
    }
  };
}

export const registrationThrottle = createRegistrationThrottle();

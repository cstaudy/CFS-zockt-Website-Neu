import { createHmac } from "node:crypto";
import { getPool } from "./db.js";

export function sharedRateLimitsEnabled(env = process.env) {
  const raw = String(env.CFS_SHARED_RATE_LIMITS_ENABLED ?? "").trim().toLowerCase();
  if (!raw || raw === "no") return false;
  if (raw !== "yes") throw new Error("SHARED_RATE_LIMIT_CONFIGURATION_INVALID");
  return true;
}

function makeHash(secret, scope, value) {
  return createHmac("sha256", secret).update(scope).update("\0").update(String(value)).digest("hex");
}

function normalizeBuckets(buckets, secret) {
  if (!Array.isArray(buckets) || !buckets.length || buckets.length > 8) {
    throw new Error("SHARED_RATE_LIMIT_BUCKETS_INVALID");
  }
  const normalized = new Map();
  for (const bucket of buckets) {
    const scope = String(bucket?.scope || "").trim().toLowerCase();
    const key = String(bucket?.key ?? "").slice(0, 2048);
    const limit = Number(bucket?.limit);
    const windowSeconds = Number(bucket?.windowSeconds);
    if (!/^[a-z][a-z0-9_-]{1,63}$/.test(scope) || !key ||
        !Number.isInteger(limit) || limit < 1 || limit > 100_000 ||
        !Number.isInteger(windowSeconds) || windowSeconds < 1 || windowSeconds > 86_400) {
      throw new Error("SHARED_RATE_LIMIT_BUCKETS_INVALID");
    }
    const keyHash = makeHash(secret, scope, key);
    const existing = normalized.get(keyHash);
    if (!existing) normalized.set(keyHash, { keyHash, scope, limit, windowSeconds });
    else {
      existing.limit = Math.min(existing.limit, limit);
      existing.windowSeconds = Math.max(existing.windowSeconds, windowSeconds);
    }
  }
  return [...normalized.values()].sort((a, b) => a.keyHash.localeCompare(b.keyHash));
}

export async function consumeSharedRateLimits({ buckets }, { poolOverride = null, env = process.env, now = null } = {}) {
  if (!sharedRateLimitsEnabled(env)) throw new Error("SHARED_RATE_LIMIT_STORE_DISABLED");
  const secret = String(env.CFS_RATE_LIMIT_HMAC_SECRET || "");
  if (secret.length < 32) throw new Error("SHARED_RATE_LIMIT_SECRET_REQUIRED");
  const entries = normalizeBuckets(buckets, secret);
  const pool = poolOverride || getPool();
  if (!pool) throw new Error("SHARED_RATE_LIMIT_STORE_UNAVAILABLE");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const timeResult = now
      ? { rows: [{ current_time: new Date(now) }] }
      : await client.query("select transaction_timestamp() as current_time");
    const currentTime = new Date(timeResult.rows[0].current_time);
    for (const entry of entries) {
      await client.query("select pg_advisory_xact_lock(hashtext($1))", [entry.keyHash]);
    }

    let allowed = true;
    let retryAfter = 0;
    for (const entry of entries) {
      const current = (await client.query(
        "select hit_count, window_started_at, expires_at from shared_rate_limit_buckets where key_hash=$1 for update",
        [entry.keyHash]
      )).rows[0];
      if (!current || new Date(current.expires_at) <= currentTime) {
        await client.query(`
          insert into shared_rate_limit_buckets(key_hash,scope,hit_count,window_started_at,expires_at,updated_at)
          values($1,$2,1,$3::timestamptz,$3::timestamptz + ($4::integer * interval '1 second'),$3::timestamptz)
          on conflict(key_hash) do update set scope=excluded.scope,hit_count=1,
            window_started_at=excluded.window_started_at,expires_at=excluded.expires_at,updated_at=excluded.updated_at
        `, [entry.keyHash, entry.scope, currentTime, entry.windowSeconds]);
        continue;
      }

      if (Number(current.hit_count) >= entry.limit) {
        allowed = false;
        retryAfter = Math.max(retryAfter, Math.ceil((new Date(current.expires_at).getTime() - currentTime.getTime()) / 1000));
        continue;
      }
      await client.query(
        "update shared_rate_limit_buckets set hit_count=hit_count+1,updated_at=$2 where key_hash=$1",
        [entry.keyHash, currentTime]
      );
    }

    await client.query("COMMIT");
    return { allowed, retryAfter: allowed ? 0 : Math.max(1, retryAfter) };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error?.code === "42P01") throw new Error("SHARED_RATE_LIMIT_SCHEMA_REQUIRED");
    throw error;
  } finally {
    client.release();
  }
}

export async function cleanupExpiredSharedRateLimits({ poolOverride = null, batchSize = 1000 } = {}) {
  const safeBatch = Math.max(1, Math.min(10_000, Math.floor(Number(batchSize) || 1000)));
  const pool = poolOverride || getPool();
  if (!pool) throw new Error("SHARED_RATE_LIMIT_STORE_UNAVAILABLE");
  const result = await pool.query(`
    with expired as (
      select key_hash from shared_rate_limit_buckets
      where expires_at <= now()
      order by expires_at
      limit $1
      for update skip locked
    )
    delete from shared_rate_limit_buckets b using expired e
    where b.key_hash=e.key_hash
    returning b.key_hash
  `, [safeBatch]);
  return result.rowCount;
}

export function sharedRateLimitSecretStrength(env = process.env) {
  return String(env.CFS_RATE_LIMIT_HMAC_SECRET || "").length >= 32;
}

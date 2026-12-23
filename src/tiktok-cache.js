// Expire provider responses in memory, including stale fallback entries.
export function setExpiringCacheEntry(cache, key, value, ttlMs, staleMs, { now = Date.now, schedule = setTimeout } = {}) {
  const started = now();
  const entry = { value, expiresAt: started + ttlMs, staleUntil: started + staleMs };
  cache.set(key, entry);
  const timer = schedule(() => {
    if (cache.get(key) === entry) cache.delete(key);
  }, staleMs);
  timer?.unref?.();
  return entry;
}

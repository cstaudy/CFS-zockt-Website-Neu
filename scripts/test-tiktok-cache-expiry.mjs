import assert from "node:assert/strict";
import { test } from "node:test";
import { setExpiringCacheEntry } from "../src/tiktok-cache.js";

test("stale entries expire without another request and cannot remove replacements", () => {
  const cache = new Map(), callbacks = [];
  const options = { now: () => 1000, schedule: (callback, delay) => {
    assert.equal(delay, 300000);
    callbacks.push(callback);
    return { unref() {} };
  } };
  setExpiringCacheEntry(cache, "key", "old", 30000, 300000, options);
  assert.equal(cache.get("key").expiresAt, 31000);
  assert.equal(cache.get("key").staleUntil, 301000);
  setExpiringCacheEntry(cache, "key", "new", 30000, 300000, options);
  callbacks[0]();
  assert.equal(cache.get("key").value, "new");
  callbacks[1]();
  assert.equal(cache.has("key"), false);
});

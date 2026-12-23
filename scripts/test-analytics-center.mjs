import assert from "node:assert/strict";
import { ANALYTICS_PROVIDER_DEFINITIONS, analyticsFixture, buildAnalyticsProvider, buildAnalyticsSnapshot, normalizeAnalyticsMetric } from "../src/analytics-center.js";

assert.deepEqual(normalizeAnalyticsMetric("facebook", "reach", 12, "fixture", true).value, 12);
assert.equal(normalizeAnalyticsMetric("facebook", "private_messages", 12, "fixture"), null);
assert.equal(normalizeAnalyticsMetric("youtube", "subscribers", -1, "fixture"), null);
for (const value of [null, undefined, "", " ", false, true, [], "1e3", Infinity]) {
  assert.equal(normalizeAnalyticsMetric("youtube", "subscribers", value, "fixture"), null);
}
assert.equal(normalizeAnalyticsMetric("youtube", "subscribers", "0", "fixture", true).value, 0);
const queries = [];
const pool = { query: async (sql, args) => {
  queries.push(args);
  if (sql.includes("youtube_channel_profiles")) return { rows: [{ subscriber_count: 7, view_count: null, video_count: 3, last_success_at: null }] };
  if (sql.includes("tiktok_profiles")) return { rows: [{ follower_count: 0, following_count: null, likes_count: "12", video_count: null, last_success_at: "2026-01-01T00:00:00Z" }] };
  if (sql.includes("instagram_media")) return { rows: [{ media_count: 0, likes: 0, updated_at: null }] };
  return { rows: [] };
} };
const snapshot = await buildAnalyticsSnapshot(pool, "synthetic-account");
assert.deepEqual(snapshot.find(item => item.provider === "tiktok").metrics.map(item => [item.metric, item.value]), [["followers", 0], ["likes", 12]]);
assert.equal(snapshot.find(item => item.provider === "youtube").metrics.length, 0);
assert.equal(snapshot.find(item => item.provider === "instagram").metrics.length, 0);
assert(queries.every(args => args[0] === "synthetic-account"));
assert.equal(Object.keys(ANALYTICS_PROVIDER_DEFINITIONS).length, 7);
const provider = buildAnalyticsProvider("instagram", false, "fixture_only", [], ["synthetic"]);
assert.equal(provider.metrics.length, 0);
assert.equal(provider.verified, false);
assert.ok(provider.available_metrics.includes("reach"));
const fixture = analyticsFixture();
assert.equal(fixture.providers.length, 7);
assert(fixture.providers.every(item => item.configured === false && item.metrics.length === 0));
console.log("Analytics Center contract: official metric catalog, neutral missing state and synthetic fixture isolation passed.");

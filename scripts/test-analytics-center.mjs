import assert from "node:assert/strict";
import { ANALYTICS_PROVIDER_DEFINITIONS, analyticsFixture, buildAnalyticsProvider, normalizeAnalyticsMetric } from "../src/analytics-center.js";

assert.deepEqual(normalizeAnalyticsMetric("facebook", "reach", 12, "fixture", true).value, 12);
assert.equal(normalizeAnalyticsMetric("facebook", "private_messages", 12, "fixture"), null);
assert.equal(normalizeAnalyticsMetric("youtube", "subscribers", -1, "fixture"), null);
assert.equal(Object.keys(ANALYTICS_PROVIDER_DEFINITIONS).length, 7);
const provider = buildAnalyticsProvider("instagram", false, "fixture_only", [], ["synthetic"]);
assert.equal(provider.metrics.length, 0);
assert.equal(provider.verified, false);
assert.ok(provider.available_metrics.includes("reach"));
const fixture = analyticsFixture();
assert.equal(fixture.providers.length, 7);
assert(fixture.providers.every(item => item.configured === false && item.metrics.length === 0));
console.log("Analytics Center contract: official metric catalog, neutral missing state and synthetic fixture isolation passed.");

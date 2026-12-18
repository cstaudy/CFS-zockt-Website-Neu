import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { recordRequest, requestFailureSummary, resetRuntimeMetrics, runtimeSnapshot } from "../src/runtime-metrics.js";

resetRuntimeMetrics();
recordRequest("/api/health?secret=must-not-be-stored", "get", 200, 12.4);
recordRequest("/api/health", "GET", 503, 28.9);
const snapshot = runtimeSnapshot();
assert.equal(snapshot.requests.total, 2);
assert.equal(snapshot.requests.routes[0].path, "/api/health");
assert.equal(snapshot.requests.routes[0].errors, 1);
assert.equal(snapshot.requests.routes[0].error_rate, 0.5);
assert.equal(snapshot.requests.routes[0].average_ms, 20.5);
assert.equal(snapshot.requests.routes[0].p95_ms, 12);
assert.equal(snapshot.requests.routes[0].path.includes("secret"), false);
assert.equal(typeof snapshot.process.rss_bytes, "number");
const syntheticSecret = "synthetic-oauth-code-DO-NOT-LOG";
const failure = requestFailureSummary({
  requestId: "request-123",
  method: "GET",
  path: `/api/auth/tiktok/callback?code=${syntheticSecret}&state=synthetic-state`,
  status: 502,
  error: Object.assign(new Error(`provider failure ${syntheticSecret} https://provider.invalid/callback?access_token=${syntheticSecret}`), {
    code: "ETIMEDOUT",
    details: { token: syntheticSecret },
    stack: `Error: ${syntheticSecret}`
  })
});
assert.deepEqual(failure, {
  request_id: "request-123", method: "GET", path: "/api/auth/tiktok/callback",
  status: 502, error_name: "Error", error_code: "ETIMEDOUT"
});
assert.equal(JSON.stringify(failure).includes(syntheticSecret), false);
assert.equal(JSON.stringify(failure).includes("access_token"), false);
assert.equal(JSON.stringify(failure).includes("synthetic-state"), false);
const [serverSource, dbSource] = await Promise.all([
  readFile(new URL("../server.js", import.meta.url), "utf8"),
  readFile(new URL("../src/db.js", import.meta.url), "utf8")
]);
assert.match(serverSource, /console\.error\("request_failed", requestFailureSummary\(/);
assert.doesNotMatch(serverSource, /console\.error\("request_failed",\s*error\)/);
assert.match(dbSource, /database_pool_error", \{/);
assert.doesNotMatch(dbSource, /database_pool_error",\s*error\.message/);
resetRuntimeMetrics();
console.log("Runtime diagnostics contract: bounded route metrics, redacted OAuth/error logs, and sanitized DB pool logging passed.");

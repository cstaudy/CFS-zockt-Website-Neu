import assert from "node:assert/strict";
import { recordRequest, resetRuntimeMetrics, runtimeSnapshot } from "../src/runtime-metrics.js";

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
resetRuntimeMetrics();
console.log("Runtime diagnostics contract: bounded in-memory route metrics and secret-free paths passed.");

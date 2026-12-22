const MAX_ROUTES = 200;
const MAX_SAMPLES = 40;
const routes = new Map();
const startedAt = Date.now();

function safePath(path) {
  let value = "/";
  try { value = new URL(String(path || "/"), "http://cfs.invalid").pathname; } catch {}
  value = value.replace(/[\u0000-\u001f\u007f]/g, "");
  return value.length <= 240 ? value : `${value.slice(0, 237)}...`;
}

const SAFE_LABEL = /^[A-Za-z0-9_.-]{1,64}$/;
const SAFE_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

// Request failures are useful to correlate, but exception messages and stacks
// can contain provider URLs, OAuth codes, tokens, or database connection data.
// Keep this summary deliberately allowlisted and never serialize the Error.
export function requestFailureSummary({ requestId = "", method = "", path = "/", status = 500, error } = {}) {
  const numericStatus = Number(status);
  const errorName = String(error?.name || "Error");
  const errorCode = String(error?.code || "");
  return {
    request_id: SAFE_LABEL.test(String(requestId)) ? String(requestId) : "unavailable",
    method: SAFE_METHODS.has(String(method).toUpperCase()) ? String(method).toUpperCase() : "UNKNOWN",
    path: safePath(path),
    status: Number.isInteger(numericStatus) && numericStatus >= 100 && numericStatus <= 599 ? numericStatus : 500,
    error_name: SAFE_LABEL.test(errorName) ? errorName : "Error",
    ...(SAFE_LABEL.test(errorCode) ? { error_code: errorCode } : {})
  };
}

export function recordRequest(path, method, status, durationMs) {
  const key = `${String(method || "GET").toUpperCase()} ${safePath(path)}`;
  if (!routes.has(key) && routes.size >= MAX_ROUTES) return;
  const current = routes.get(key) || { method: String(method || "GET").toUpperCase(), path: safePath(path), count: 0, errors: 0, total_ms: 0, max_ms: 0, samples_ms: [] };
  const duration = Math.max(0, Math.round(Number(durationMs) || 0));
  current.count += 1;
  if (Number(status) >= 500) current.errors += 1;
  current.total_ms += duration;
  current.max_ms = Math.max(current.max_ms, duration);
  current.samples_ms.push(duration);
  if (current.samples_ms.length > MAX_SAMPLES) current.samples_ms.shift();
  routes.set(key, current);
}

function percentile(samples, ratio) {
  if (!samples.length) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))];
}

export function runtimeSnapshot() {
  const requestRoutes = [...routes.values()].map(item => ({
    method: item.method,
    path: item.path,
    count: item.count,
    errors: item.errors,
    error_rate: Number((item.errors / item.count).toFixed(4)),
    average_ms: Number((item.total_ms / item.count).toFixed(1)),
    p95_ms: percentile(item.samples_ms, 0.95),
    max_ms: item.max_ms
  })).sort((a, b) => b.count - a.count || b.p95_ms - a.p95_ms);
  const memory = process.memoryUsage();
  return {
    ok: true,
    process: { uptime_seconds: Math.floor(process.uptime()), started_at: new Date(startedAt).toISOString(), node: process.version,
      rss_bytes: memory.rss, heap_used_bytes: memory.heapUsed, heap_total_bytes: memory.heapTotal },
    requests: { total: requestRoutes.reduce((sum, item) => sum + item.count, 0), routes: requestRoutes }
  };
}

export function resetRuntimeMetrics() {
  routes.clear();
}

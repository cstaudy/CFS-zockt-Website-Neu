(function installDashboardStatusBatch(global) {
  "use strict";

  global.CFSDashboardStatusBatch = function createDashboardStatusBatch(client, paths, {
    concurrency = 4,
    timeoutMs = 8000
  } = {}) {
    if (!client || typeof client.json !== "function" || !Array.isArray(paths)) {
      throw new TypeError("INVALID_DASHBOARD_STATUS_BATCH");
    }
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8 ||
        !Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) {
      throw new RangeError("INVALID_DASHBOARD_STATUS_LIMITS");
    }

    const uniquePaths = [...new Set(paths)];
    const results = new Map();
    let cursor = 0;
    const worker = async () => {
      while (cursor < uniquePaths.length) {
        const path = uniquePaths[cursor++];
        try {
          const value = await client.json(path, { signal: AbortSignal.timeout(timeoutMs) });
          results.set(path, { ok: true, value });
        } catch (error) {
          results.set(path, { ok: false, error });
        }
      }
    };

    const settled = Promise.all(Array.from(
      { length: Math.min(concurrency, uniquePaths.length) },
      () => worker()
    ));

    return {
      async get(path) {
        if (!results.has(path) && !uniquePaths.includes(path)) throw new Error("UNKNOWN_DASHBOARD_STATUS_PATH");
        await settled;
        const result = results.get(path);
        if (!result?.ok) throw result?.error || new Error("DASHBOARD_STATUS_UNAVAILABLE");
        return result.value;
      }
    };
  };
})(window);

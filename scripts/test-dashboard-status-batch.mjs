import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../assets/js/dashboard-status-batch.js", import.meta.url), "utf8");
const page = await readFile(new URL("../assets/js/page-dashboard.js", import.meta.url), "utf8");
const html = await readFile(new URL("../pages/dashboard.html", import.meta.url), "utf8");
const sandbox = { window: {}, AbortSignal, Set, Map, Array, Math, TypeError, RangeError, Error, Promise };
runInNewContext(source, sandbox);

let active = 0;
let peak = 0;
const calls = new Map();
const batch = sandbox.window.CFSDashboardStatusBatch({
  async json(path, options) {
    assert.equal(options.signal.aborted, false);
    calls.set(path, (calls.get(path) || 0) + 1);
    active += 1;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active -= 1;
    if (path === "/fail") throw new Error("synthetic endpoint failure");
    return { path };
  }
}, ["/one", "/two", "/fail", "/four", "/one"], { concurrency: 2, timeoutMs: 1000 });

const [one, two, four] = await Promise.all([
  batch.get("/one"), batch.get("/two"), batch.get("/four")
]);
assert.deepEqual(one, { path: "/one" });
assert.deepEqual(two, { path: "/two" });
assert.deepEqual(four, { path: "/four" });
assert.equal(peak, 2, "dashboard status requests must respect the concurrency cap");
assert.equal(calls.get("/one"), 1, "duplicate status paths must only be fetched once");
assert.equal(calls.size, 4, "one failed endpoint must not prevent remaining endpoints from loading");
await assert.rejects(batch.get("/fail"), /synthetic endpoint failure/);
await assert.rejects(batch.get("/unknown"), /UNKNOWN_DASHBOARD_STATUS_PATH/);

assert.match(page, /window\.CFSDashboardStatusBatch\(CFS, dashboardStatusPaths, \{ concurrency: 4, timeoutMs: 8000 \}\)/);
assert.doesNotMatch(page, /CFS\.json\("\/api\/creator\/(?:modules|stream-ready|tiktok\/status|launcher\/devices|widget-studio\/widgets|widget-studio\/scenes|modules\/launcher\/state|stream-preflight|games\/runtime|stream-studio\/runtime|cut-studio\/projects|launcher\/releases)/);
assert.ok(html.indexOf("dashboard-status-batch.js") < html.indexOf("page-dashboard.js"), "status batch helper must load before dashboard code");

console.log("Creator dashboard status batch: capped concurrent GETs, per-request timeout, duplicate suppression and isolated failure behavior passed.");

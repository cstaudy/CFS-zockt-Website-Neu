import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
function snapshot(pid) { try { return JSON.parse(execFileSync("powershell.exe", ["-NoProfile", "-Command", `(Get-Process -Id ${Number(pid)} | Select-Object WorkingSet64,HandleCount,@{n='cpu_ms';e={$_.TotalProcessorTime.TotalMilliseconds}} | ConvertTo-Json -Compress)`], { encoding: "utf8", timeout: 5000 }).trim()); } catch { return null; } }
async function freePort() { const { createServer } = await import("node:net"); return await new Promise((resolvePort, reject) => { const server = createServer(); server.once("error", reject); server.listen(0, "127.0.0.1", () => { const port = server.address().port; server.close(error => error ? reject(error) : resolvePort(port)); }); }); }
async function request(base, path) { try { const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(5000) }); const text = await response.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch {} return { path, status: response.status, data }; } catch { return { path, status: 0, data: null }; } }

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", SESSION_SECRET: "" }, stdio: ["ignore", "ignore", "ignore"] });
const samples = [];
let failures = 0;
let requestCount = 0;
let expectedAuthRejections = 0;
let end;
try {
  let started = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if ((await request(base, "/api/health")).status === 200) { started = true; break; }
    await delay(100);
  }
  assert.equal(started, true, "stability server must become ready before the timed run");
  end = Date.now() + 60_000;
  while (Date.now() < end) {
    const statuses = await Promise.all(["/", "/api/health", "/api/integrations/status", "/pages/creator-suite.html"].map(path => request(base, path)));
    requestCount += statuses.length;
    const authGuard = statuses[2];
    if (authGuard.status === 401 && authGuard.data?.error === "AUTHENTICATION_REQUIRED") expectedAuthRejections += 1;
    failures += statuses.filter((result, index) => result.status !== 200 && !(index === 2 && result.status === 401 && result.data?.error === "AUTHENTICATION_REQUIRED")).length;
    const current = snapshot(child.pid);
    if (current) samples.push(current);
    await delay(500);
  }
  const first = samples[0], last = samples.at(-1);
  assert.equal(failures, 0, "stability run must not produce HTTP or network failures");
  assert.ok(samples.length >= 20, "stability run must collect at least 20 process samples");
  const maxRss = Math.max(...samples.map(item => item.WorkingSet64));
  const maxHandles = Math.max(...samples.map(item => item.HandleCount));
  const rssDelta = last.WorkingSet64 - first.WorkingSet64;
  const handleDelta = last.HandleCount - first.HandleCount;
  assert.ok(rssDelta < 128 * 1024 * 1024, `unexpected RSS growth: ${rssDelta}`);
  assert.ok(handleDelta < 200, `unexpected handle growth: ${handleDelta}`);
  console.log(JSON.stringify({ status: "PASS", duration_seconds: 60, samples: samples.length, requests: requestCount, failures, expected_authentication_rejections: { endpoint: "/api/integrations/status", status: 401, count: expectedAuthRejections }, first, last, rss_delta_bytes: rssDelta, max_rss_bytes: maxRss, handle_delta: handleDelta, max_handles: maxHandles }, null, 2));
} finally { if (!child.killed) child.kill("SIGTERM"); }

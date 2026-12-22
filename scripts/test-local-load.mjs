import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
function snapshot(pid) {
  try { return JSON.parse(execFileSync("powershell.exe", ["-NoProfile", "-Command", `(Get-Process -Id ${Number(pid)} | Select-Object WorkingSet64,@{n='cpu_ms';e={$_.TotalProcessorTime.TotalMilliseconds}} | ConvertTo-Json -Compress)`], { encoding: "utf8", timeout: 5000 }).trim()); }
  catch { return null; }
}
function percentile(values, ratio) { const sorted = [...values].sort((a, b) => a - b); return Number((sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))] || 0).toFixed(2)); }
function summarize(values) { return { count: values.length, median_ms: percentile(values, 0.5), p95_ms: percentile(values, 0.95), max_ms: percentile(values, 1) }; }
async function freePort() { const { createServer } = await import("node:net"); return await new Promise((resolvePort, reject) => { const server = createServer(); server.once("error", reject); server.listen(0, "127.0.0.1", () => { const port = server.address().port; server.close(error => error ? reject(error) : resolvePort(port)); }); }); }
async function request(base, path) { const start = performance.now(); try { const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(10_000) }); const text = await response.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch {} return { path, status: response.status, data, ms: performance.now() - start }; } catch (error) { return { path, status: 0, error: error.name, ms: performance.now() - start }; } }

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", SESSION_SECRET: "" }, stdio: ["ignore", "ignore", "ignore"] });
try {
  for (let attempt = 0; attempt < 40; attempt += 1) { try { if ((await request(base, "/api/health")).status === 200) break; } catch {} await delay(100); }
  const publicPaths = ["/", "/api/health"];
  const authGuardPath = "/api/integrations/status";
  const levels = {};
  for (const users of [1, 10, 25, 50]) {
    const before = snapshot(child.pid);
    const started = performance.now();
    const responses = (await Promise.all(Array.from({ length: users }, () => Promise.all([...publicPaths, authGuardPath].map(path => request(base, path)))))).flat();
    const after = snapshot(child.pid);
    const authGuard = responses.filter(result => result.path === authGuardPath);
    const publicResponses = responses.filter(result => result.path !== authGuardPath);
    const failures = [
      ...publicResponses.filter(result => result.status !== 200 || result.error),
      ...authGuard.filter(result => result.status !== 401 || result.data?.error !== "AUTHENTICATION_REQUIRED" || result.error)
    ];
    assert.equal(failures.length, 0, `${users}-user load had unexpected failures: ${JSON.stringify(failures.slice(0, 3))}`);
    levels[users] = { requests: responses.length, wall_ms: Number((performance.now() - started).toFixed(2)), public_success: { samples: publicResponses.length, statuses: [...new Set(publicResponses.map(result => result.status))], response: summarize(publicResponses.map(result => result.ms)) }, expected_authentication_rejection: { endpoint: authGuardPath, samples: authGuard.length, statuses: [...new Set(authGuard.map(result => result.status))], classification: "HTTP_401_AUTHENTICATION_REQUIRED" }, rss_delta_bytes: before && after ? after.WorkingSet64 - before.WorkingSet64 : null, cpu_delta_ms: before && after ? after.cpu_ms - before.cpu_ms : null };
  }
  console.log(JSON.stringify({ status: "PASS", target: base, levels }, null, 2));
} finally { if (!child.killed) child.kill("SIGTERM"); }

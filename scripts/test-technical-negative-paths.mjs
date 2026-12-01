import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
async function freePort() { const { createServer } = await import("node:net"); return await new Promise((resolvePort, reject) => { const server = createServer(); server.once("error", reject); server.listen(0, "127.0.0.1", () => { const port = server.address().port; server.close(error => error ? reject(error) : resolvePort(port)); }); }); }
const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", SESSION_SECRET: "" }, stdio: ["ignore", "ignore", "ignore"] });
async function request(path, options = {}) { const response = await fetch(`${base}${path}`, { ...options, signal: AbortSignal.timeout(5000) }); return { status: response.status, body: await response.text() }; }
try {
  for (let attempt = 0; attempt < 40; attempt += 1) { try { if ((await request("/api/health")).status === 200) break; } catch {} await delay(100); }
  assert.equal((await request("/%2e%2e/server.js")).status, 403);
  assert.equal((await request("/api/admin/creator-suite/runtime")).status, 401);
  assert.equal((await request("/api/creator/media/videos", { method: "POST", headers: { "content-type": "video/mp4" }, body: Buffer.from("not-a-video") })).status, 401);
  assert.equal((await request("/api/health", { method: "POST", headers: { origin: "https://attacker.invalid", "content-type": "application/json" }, body: "{}" })).status, 403);
  const unknown = await request("/api/not-implemented");
  assert.equal(unknown.status, 501);
  assert.match(unknown.body, /API_NOT_IMPLEMENTED/);
  console.log("Technical negative paths: traversal, unauthenticated media/admin, cross-origin mutation and unknown API guards passed.");
} finally { if (!child.killed) child.kill("SIGTERM"); }

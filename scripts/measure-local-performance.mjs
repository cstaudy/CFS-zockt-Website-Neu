import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const pagesRoot = join(root, "pages");
const staticExtensions = new Set([".js", ".css", ".webp", ".png", ".jpg", ".jpeg", ".svg", ".woff", ".woff2", ".mp4", ".webm"]);

function percentile(values, ratio) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))] || 0;
}

function stats(values) {
  return { count: values.length, median_ms: Number(percentile(values, 0.5).toFixed(2)), p95_ms: Number(percentile(values, 0.95).toFixed(2)), max_ms: Number(Math.max(...values).toFixed(2)) };
}

async function get(path, base) {
  const start = performance.now();
  const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(10_000) });
  const body = await response.arrayBuffer();
  return { status: response.status, bytes: body.byteLength, ms: performance.now() - start };
}

async function batch(paths, base, concurrency = 10) {
  const results = [];
  for (let index = 0; index < paths.length; index += concurrency) {
    results.push(...await Promise.all(paths.slice(index, index + concurrency).map(path => get(path, base))));
  }
  return results;
}

async function findFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await findFiles(path));
    else files.push(path);
  }
  return files;
}

async function resourceInventory() {
  const htmlFiles = [join(root, "index.html"), ...(await readdir(pagesRoot)).filter(name => name.endsWith(".html")).map(name => join(pagesRoot, name))];
  const unique = new Map();
  const pageStats = [];
  for (const htmlFile of htmlFiles) {
    const html = await (await import("node:fs/promises")).readFile(htmlFile, "utf8");
    const refs = [...html.matchAll(/(?:src|href|poster)=["']([^"']+)["']/gi)].map(match => match[1]);
    let bytes = 0;
    let count = 0;
    for (const ref of refs) {
      if (!ref.startsWith("/") || ref.startsWith("//")) continue;
      const clean = ref.split(/[?#]/, 1)[0];
      const extension = clean.slice(clean.lastIndexOf(".")).toLowerCase();
      if (!staticExtensions.has(extension)) continue;
      const path = resolve(root, `.${clean}`);
      if (!path.startsWith(root) || unique.has(path)) {
        if (unique.has(path)) { bytes += unique.get(path); count += 1; }
        continue;
      }
      try {
        const size = (await stat(path)).size;
        unique.set(path, size);
        bytes += size;
        count += 1;
      } catch { /* broken references are covered by the existing HTML integrity test */ }
    }
    pageStats.push({ page: "/" + relative(root, htmlFile).replaceAll("\\", "/"), refs: count, bytes });
  }
  const files = await findFiles(join(root, "assets"));
  const images = [];
  for (const path of files) {
    if (!/[.]((webp)|(png)|(jpe?g)|(gif)|(svg))$/i.test(path)) continue;
    images.push({ path: relative(root, path).replaceAll("\\", "/"), bytes: (await stat(path)).size });
  }
  pageStats.sort((a, b) => b.bytes - a.bytes);
  images.sort((a, b) => b.bytes - a.bytes);
  return { pages: pageStats.length, unique_resources: unique.size, referenced_bytes: [...unique.values()].reduce((sum, size) => sum + size, 0), top_pages: pageStats.slice(0, 5), images: { count: images.length, total_bytes: images.reduce((sum, item) => sum + item.bytes, 0), largest: images.slice(0, 10) } };
}

function processSnapshot(pid) {
  try {
    const command = `(Get-Process -Id ${Number(pid)} | Select-Object Id,WorkingSet64,@{n='cpu_ms';e={$_.TotalProcessorTime.TotalMilliseconds}} | ConvertTo-Json -Compress)`;
    return JSON.parse(execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8", timeout: 5000 }).trim());
  } catch { return null; }
}

async function freePort() {
  const { createServer } = await import("node:net");
  return await new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => { const port = probe.address().port; probe.close(error => error ? reject(error) : resolvePort(port)); });
  });
}

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", SESSION_SECRET: "" }, stdio: ["ignore", "ignore", "ignore"] });
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try { if ((await get("/api/health", base)).status === 200) { ready = true; break; } } catch { /* retry during startup */ }
    await delay(100);
  }
  assert.equal(ready, true, "isolated measurement server must start");
  const pagePaths = ["/", ...(await readdir(pagesRoot)).filter(name => name.endsWith(".html")).map(name => `/pages/${name}`)];
  const pageResults = await batch(pagePaths, base, 10);
  const apiPaths = ["/api/health", "/api/ready", "/api/integrations/status", "/api/public/shop/catalog"];
  const apiResults = await batch(apiPaths.flatMap(path => Array.from({ length: 100 }, () => path)), base, 20);
  const before = processSnapshot(child.pid);
  await batch(pagePaths.concat(apiPaths), base, 10);
  await delay(1000);
  const after = processSnapshot(child.pid);
  const apiSummary = Object.fromEntries(apiPaths.map(path => {
    const values = apiResults.filter(result => result.status !== undefined);
    const pathResults = apiResults.slice(apiPaths.indexOf(path) * 100, (apiPaths.indexOf(path) + 1) * 100);
    return [path, { statuses: [...new Set(pathResults.map(result => result.status))], ...stats(pathResults.map(result => result.ms)) }];
  }));
  const inventory = await resourceInventory();
  console.log(JSON.stringify({ commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), server: { base, pages: { statuses: [...new Set(pageResults.map(result => result.status))], ...stats(pageResults.map(result => result.ms)) }, api: apiSummary }, resources: inventory, process: { before, after, rss_delta_bytes: before && after ? after.WorkingSet64 - before.WorkingSet64 : null, cpu_delta_ms: before && after ? after.cpu_ms - before.cpu_ms : null } }, null, 2));
} finally {
  if (!child.killed) child.kill("SIGTERM");
}

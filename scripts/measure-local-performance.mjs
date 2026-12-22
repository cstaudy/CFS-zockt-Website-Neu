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

async function get(path, base, headers = {}) {
  const start = performance.now();
  const response = await fetch(`${base}${path}`, { headers, signal: AbortSignal.timeout(10_000) });
  const body = await response.arrayBuffer();
  return { status: response.status, bytes: body.byteLength, ms: performance.now() - start };
}

async function batch(paths, base, concurrency = 10, headers = {}) {
  const results = [];
  for (let index = 0; index < paths.length; index += concurrency) {
    results.push(...await Promise.all(paths.slice(index, index + concurrency).map(path => get(path, base, headers))));
  }
  return results;
}

async function jsonRequest(base, path, { method = "GET", body, cookie = "" } = {}) {
  const started = performance.now();
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      origin: base,
      ...(cookie ? { cookie } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    redirect: "manual",
    signal: AbortSignal.timeout(10_000)
  });
  let data = null;
  try { data = await response.json(); } catch {}
  const setCookie = response.headers.getSetCookie?.() || (response.headers.get("set-cookie") ? [response.headers.get("set-cookie")] : []);
  return { status: response.status, data, cookie: setCookie.find(value => /^cfs_session=/.test(value))?.split(";")[0] || "", ms: performance.now() - started };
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

const authAcceptance = process.env.CFS_LOCAL_PERF_ALLOW_AUTH === "yes";
const authBaseValue = String(process.env.CFS_LOCAL_PERF_BASE_URL || "").trim();
const authEmail = String(process.env.CFS_LOCAL_PERF_TEST_EMAIL || "").trim();
const authPassword = String(process.env.CFS_LOCAL_PERF_TEST_PASSWORD || "");
const authInputsPresent = Boolean(authBaseValue || authEmail || authPassword);
if (authAcceptance !== authInputsPresent) throw new Error("REFUSED: Authentifizierte Messung benötigt gemeinsam CFS_LOCAL_PERF_ALLOW_AUTH=yes, Loopback-URL sowie synthetische Zugangsdaten.");

let child = null;
let base;
if (authAcceptance) {
  if (process.env.DATABASE_URL || process.env.WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.TIKTOK_REVIEW_DATABASE_URL || process.env.RENDER) {
    throw new Error("REFUSED: Authentifizierte Performance-Messung akzeptiert keine geerbte externe Datenbank- oder Providerkonfiguration.");
  }
  let target;
  try { target = new URL(authBaseValue); } catch { throw new Error("REFUSED: Auth-Performanceziel ist keine gültige URL."); }
  if (target.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(target.hostname) || target.port !== "10001" || target.pathname !== "/" || target.search || target.hash || target.username || target.password) {
    throw new Error("REFUSED: Authentifizierte Messung ist ausschließlich für http://127.0.0.1:10001/ (oder localhost) zugelassen.");
  }
  if (!/@example\.test$/i.test(authEmail) || !authPassword) throw new Error("REFUSED: Es werden ausschließlich synthetische Konten unter example.test akzeptiert.");
  base = target.origin;
} else {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", SESSION_SECRET: "" }, stdio: ["ignore", "ignore", "ignore"] });
}
let sessionCookie = "";
let authReport = { mode: "not_requested", authenticated_status: "BLOCKED_NO_LOCAL_TEST_SESSION" };
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try { if ((await get("/api/health", base)).status === 200) { ready = true; break; } } catch { /* retry during startup */ }
    await delay(100);
  }
  assert.equal(ready, true, "isolated measurement server must start");
  const anonymousStatus = await jsonRequest(base, "/api/integrations/status");
  assert.equal(anonymousStatus.status, 401, "anonymous integration-status access must be classified as the expected HTTP 401 auth guard");
  assert.deepEqual(anonymousStatus.data, { error: "AUTHENTICATION_REQUIRED" }, "anonymous status response must not expose integration settings");

  if (authAcceptance) {
    const login = await jsonRequest(base, "/api/account/login", { method: "POST", body: { email: authEmail, password: authPassword } });
    assert.equal(login.status, 200, "synthetic local account password login must succeed before authenticated performance measurement");
    assert.equal(login.data?.authenticated, true, "login must establish a real authenticated account session");
    assert.match(login.cookie, /^cfs_session=.+$/, "successful local login must issue the standard session cookie");
    sessionCookie = login.cookie;
    const me = await jsonRequest(base, "/api/account/me", { cookie: sessionCookie });
    assert.equal(me.status, 200);
    assert.equal(me.data?.authenticated, true, "session must be validated by the account endpoint before measurement");
    const actualStatus = await jsonRequest(base, "/api/integrations/status", { cookie: sessionCookie });
    assert.equal(actualStatus.status, 200, "valid synthetic session must receive HTTP 200 from the actual integration-status route");
    const uploadsEnabled = actualStatus.data?.integrations?.storage?.uploadsEnabled;
    assert.equal(typeof uploadsEnabled, "boolean", "actual upload status must be a boolean in the real server response");
    assert.deepEqual(actualStatus.data, { ok: true, integrations: { storage: { uploadsEnabled } } }, "authenticated status payload must not contain unrelated integration secrets");
    authReport = { mode: "authenticated_loopback", status: 200, uploads_enabled: uploadsEnabled };
  }
  const pagePaths = ["/", ...(await readdir(pagesRoot)).filter(name => name.endsWith(".html")).map(name => `/pages/${name}`)];
  const pageResults = await batch(pagePaths, base, 10);
  assert(pageResults.every(result => result.status === 200), "page timing samples must all be actual HTTP 200 responses");
  const publicApiPaths = ["/api/health"];
  const publicApiResults = await batch(publicApiPaths.flatMap(path => Array.from({ length: 100 }, () => path)), base, 20);
  assert(publicApiResults.every(result => result.status === 200), "public API timing samples must all be actual HTTP 200 responses");
  const catalogResults = await batch(Array.from({ length: 100 }, () => "/api/public/shop/catalog"), base, 10);
  const expectedCatalogStatus = authAcceptance ? 200 : 503;
  assert(catalogResults.every(result => result.status === expectedCatalogStatus),
    authAcceptance ? "database-backed catalog samples must return HTTP 200" : "catalog samples without a database must be explicitly unavailable, not counted as public successes");
  const expectedAuthFailureResults = await Promise.all(Array.from({ length: 100 }, () => jsonRequest(base, "/api/integrations/status")));
  assert(expectedAuthFailureResults.every(result => result.status === 401 && result.data?.error === "AUTHENTICATION_REQUIRED"),
    "all anonymous auth-guard samples must be HTTP 401 and are excluded from successful endpoint latency summaries");
  const authenticatedStatusResults = [];
  if (authAcceptance) {
    for (let index = 0; index < 100; index += 5) {
      const sample = await Promise.all(Array.from({ length: Math.min(5, 100 - index) }, () => jsonRequest(base, "/api/integrations/status", { cookie: sessionCookie })));
      for (const result of sample) {
        assert.equal(result.status, 200, "authenticated status timing samples must all be real HTTP 200 responses");
        assert.deepEqual(result.data, { ok: true, integrations: { storage: { uploadsEnabled: authReport.uploads_enabled } } }, "each timed response must contain the same actual upload-status boolean and no unrelated fields");
        authenticatedStatusResults.push(result);
      }
    }
  }
  const readyProbe = await get("/api/ready", base);
  assert.equal(readyProbe.status, authAcceptance ? 200 : 503,
    authAcceptance ? "database-backed local readiness must be HTTP 200" : "the isolated no-database baseline must expose unavailable readiness, not fake readiness");
  const before = child ? processSnapshot(child.pid) : null;
  await batch(pagePaths.concat(publicApiPaths), base, 10);
  await delay(1000);
  const after = child ? processSnapshot(child.pid) : null;
  const publicApiSummary = Object.fromEntries(publicApiPaths.map(path => {
    const pathResults = publicApiResults.slice(publicApiPaths.indexOf(path) * 100, (publicApiPaths.indexOf(path) + 1) * 100);
    return [path, { expected_status: 200, statuses: [...new Set(pathResults.map(result => result.status))], ...stats(pathResults.map(result => result.ms)) }];
  }));
  const authenticatedStatusSummary = authAcceptance
    ? { expected_status: 200, statuses: [...new Set(authenticatedStatusResults.map(result => result.status))], ...stats(authenticatedStatusResults.map(result => result.ms)) }
    : { status: "NOT_MEASURED", reason: "Requires a running isolated database-backed local session and synthetic example.test credentials." };
  const expectedAuthFailureSummary = { expected_status: 401, statuses: [...new Set(expectedAuthFailureResults.map(result => result.status))], samples: expectedAuthFailureResults.length, classification: "expected_authentication_rejection_not_a_successful_endpoint_measurement" };
  const dataBackedPublicSummary = { expected_status: expectedCatalogStatus, statuses: [...new Set(catalogResults.map(result => result.status))], classification: authAcceptance ? "public_database_backed_catalog" : "expected_unavailable_without_database_not_counted_as_success" , ...(authAcceptance ? stats(catalogResults.map(result => result.ms)) : {}) };
  const inventory = await resourceInventory();
  if (sessionCookie) {
    await jsonRequest(base, "/api/account/logout", { method: "POST", cookie: sessionCookie });
    const stale = await jsonRequest(base, "/api/integrations/status", { cookie: sessionCookie });
    assert.equal(stale.status, 401, "logged-out synthetic session must no longer authorize the integration-status endpoint");
    authReport.session_cleanup = "PASS_LOGOUT_REVOKED";
    sessionCookie = "";
  }
  console.log(JSON.stringify({ commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), server: { base, pages: { statuses: [...new Set(pageResults.map(result => result.status))], ...stats(pageResults.map(result => result.ms)) }, public_api: publicApiSummary, database_backed_public_api: { "/api/public/shop/catalog": dataBackedPublicSummary }, readiness: { status: readyProbe.status, classification: authAcceptance ? "database_backed_local_readiness" : "expected_unavailable_without_database" }, expected_authentication_failures: expectedAuthFailureSummary, authenticated_status: authenticatedStatusSummary, synthetic_login_verified: authAcceptance, login_status: authAcceptance ? 200 : null, session_cleanup: authReport.session_cleanup || "NOT_APPLICABLE" }, resources: inventory, process: { before, after, rss_delta_bytes: before && after ? after.WorkingSet64 - before.WorkingSet64 : null, cpu_delta_ms: before && after ? after.cpu_ms - before.cpu_ms : null } }, null, 2));
} finally {
  if (sessionCookie) {
    await jsonRequest(base, "/api/account/logout", { method: "POST", cookie: sessionCookie }).catch(() => {});
  }
  if (child && !child.killed) child.kill("SIGTERM");
}

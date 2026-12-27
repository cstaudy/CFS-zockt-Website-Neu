import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url).pathname.replace(/^\//, "").replaceAll("/", "\\");
const probe = net.createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    APP_BASE_URL: base,
    DATABASE_URL: "",
    DATABASE_SSL: "false",
    SESSION_SECRET: "isolated-admin-pwa-browser-test-only",
    NODE_ENV: "test",
    MIGRATION_BASELINE_ON_START: "no",
    RENDER: "",
    RENDER_SERVICE_ID: ""
  },
  stdio: "ignore",
  windowsHide: true
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error(`Local test server exited with ${child.exitCode}`);
    try { ready = (await fetch(`${base}/api/health`)).ok; } catch {}
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.equal(ready, true, "Isolated no-database server must become healthy without running migrations.");
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "allow" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const response = await page.goto(`${base}/pages/admin.html`, { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200);
  assert.match(page.url(), /\/pages\/login\.html\?returnTo=/, "Unauthorized admin must retain its normal login gate.");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const manifestResponse = await page.request.get(`${base}/cfs-admin.webmanifest`);
  assert.equal(manifestResponse.status(), 200);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.scope, "/pages/");
  const workerState = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/pages/");
    const cacheNames = await caches.keys();
    return { scope: registration?.scope, controlled: Boolean(navigator.serviceWorker.controller), cacheNames, overflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert.equal(workerState.scope, `${base}/pages/`);
  assert.equal(workerState.overflow, false, "Login redirect must fit a 390px mobile viewport.");
  assert.deepEqual(workerState.cacheNames, [], "No cache storage may contain admin pages or API responses.");
  await context.setOffline(true);
  await page.goto(`${base}/pages/admin.html`, { waitUntil: "domcontentloaded" }).catch(() => {});
  const offlineText = await page.locator("body").innerText({ timeout: 5000 });
  assert.match(offlineText, /Keine Verbindung/);
  assert.match(offlineText, /Anmeldedaten, Sitzungen und Admin-Daten werden nicht offline gespeichert/);
  assert.deepEqual(pageErrors, []);
  console.log(JSON.stringify({ status: "PASS", admin_login_gate: "preserved", manifest: "served", worker_scope: workerState.scope, mobile_width: 390, horizontal_overflow: workerState.overflow, cache_storage: workerState.cacheNames, offline_fallback: "generic only; no session or API cache", page_errors: pageErrors.length }, null, 2));
  await context.close();
} finally {
  await browser?.close().catch(() => {});
  if (child.exitCode === null) {
    child.kill();
    await Promise.race([once(child, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
  }
}

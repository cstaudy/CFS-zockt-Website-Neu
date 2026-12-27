import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const routes = [
  ["/pages/dashboard.html", "/pages/dashboard.html"],
  ["/pages/account.html", "/pages/account.html"],
  ["/pages/launcher.html", "/pages/creator-suite.html"],
  ["/pages/creator-planner.html", "/pages/creator-suite.html"],
  ["/pages/analytics.html", "/pages/creator-suite.html"],
  ["/pages/media-converter.html", "/pages/creator-suite.html"]
];
const primaryDestinations = ["/pages/dashboard.html", "/pages/creator-suite.html", "/pages/stream-studio.html", "/pages/integrations.html", "/pages/account.html"];
const widths = [390, 768, 1440];

function freePort() {
  return new Promise((resolvePort, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(error => error ? reject(error) : resolvePort(port));
    });
  });
}

const port = await freePort();
const baseUrl = `http://127.0.0.1:${port}`;
const envKeys = ["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "USERPROFILE", "APPDATA", "LOCALAPPDATA"];
const safeEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]).filter(([, value]) => value));
const server = spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: { ...safeEnv, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", DATABASE_SSL: "false", SESSION_SECRET: "", MIGRATION_BASELINE_ON_START: "no", NODE_ENV: "test" },
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"]
});
let serverOutput = "";
for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverOutput = (serverOutput + chunk.toString()).slice(-4000); });
let browser;
let cases = 0;

try {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Local web process exited early: ${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) { ready = true; break; }
    } catch {}
    await new Promise(resolveDelay => setTimeout(resolveDelay, 100));
  }
  assert(ready, `Local web process did not become available: ${serverOutput}`);
  browser = await chromium.launch({ headless: true });

  for (const [route, expectedActiveHref] of routes) {
    for (const width of widths) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("requestfailed", request => errors.push(`${request.url()}: ${request.failure()?.errorText}`));
      await page.route("**/assets/js/**", routeRequest => routeRequest.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
      await page.goto(`${baseUrl}/pages/login.html`, { waitUntil: "load", timeout: 20000 });
      await page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="/assets/css/cfs-brand-v198.css"></head><body class="creator-workspace" data-cfs-brand-v198="1"><header class="site-header"><div class="container header-inner"><a class="creator-brand" href="/pages/dashboard.html">Brand</a><button class="mobile-toggle" data-mobile-toggle type="button">MENÜ</button><nav class="creator-nav" data-creator-nav data-nav aria-label="Creator Suite Navigation"><a data-creator-link href="/pages/dashboard.html">Dashboard</a><a data-creator-link href="/pages/account.html">Account</a><details class="creator-nav-more"><summary>Mehr</summary><div class="creator-nav-more-menu"><a href="/pages/launcher.html">Launcher</a></div></details><button data-logout type="button">Logout</button></nav></div></header><main class="container"><h1>Navigation contract test</h1></main></body></html>`);
      await page.evaluate(path => history.replaceState(null, "", path), route);
      await page.addScriptTag({ path: resolve(root, "assets/js/cfs-shell-v3.js") });
      await page.waitForFunction(() => document.body.classList.contains("cfs-sidebar-ready"));
      await page.waitForTimeout(80);
      const state = await page.evaluate(() => {
        const nav = document.querySelector(".site-header .creator-nav[data-creator-nav]");
        const logout = document.querySelector(".site-header [data-logout]");
        const sidebar = document.querySelector(".cfs-global-sidebar");
        return {
          compact: document.body.classList.contains("cfs-compact-creator-nav"),
          navHidden: nav?.hidden === true,
          navAriaHidden: nav?.getAttribute("aria-hidden") === "true",
          toggleHidden: document.querySelector(".site-header [data-mobile-toggle]")?.hidden === true,
          logoutInHeader: Boolean(logout && logout.closest(".site-header")),
          logoutVisible: Boolean(logout && getComputedStyle(logout).display !== "none" && logout.getBoundingClientRect().width > 0),
          sidebarLinks: sidebar ? [...sidebar.querySelectorAll("a")].map(link => link.textContent.trim()) : [],
          sidebarHrefs: sidebar ? [...sidebar.querySelectorAll("a")].map(link => new URL(link.href).pathname) : [],
          activeHref: sidebar?.querySelector('a[aria-current="page"]') ? new URL(sidebar.querySelector('a[aria-current="page"]').href).pathname : null,
          activeLinkCount: sidebar?.querySelectorAll('a[aria-current="page"]').length ?? 0,
          bodyClass: document.body.className,
          shellScript: [...document.scripts].some(script => script.src.endsWith("/assets/js/cfs-shell-v3.js")),
          width: document.documentElement.scrollWidth
        };
      });
      assert.equal(state.compact, true, `${route} should use the compact shell: ${JSON.stringify(state)}`);
      assert.equal(state.navHidden, true, `${route} should not show a duplicate header menu`);
      assert.equal(state.navAriaHidden, true, `${route} hidden nav should be removed from accessibility navigation`);
      assert.equal(state.toggleHidden, true, `${route} should not show a dead menu toggle`);
      assert.equal(state.logoutInHeader, true, `${route} should keep logout in the header`);
      assert.equal(state.logoutVisible, true, `${route} should keep logout visible`);
      assert.equal(state.activeLinkCount, 1, `${route} should have one active sidebar destination`);
      assert.deepEqual(state.sidebarHrefs, primaryDestinations, `${route} should expose the five primary areas in order`);
      assert.equal(state.activeHref, expectedActiveHref, `${route} should be assigned to its correct primary area`);
      assert.equal(state.width, width, `${route} should not overflow horizontally at ${width}px`);
      assert.deepEqual(errors, [], `${route} should not raise browser errors`);
      cases += 1;
      await page.close();
    }
  }
  console.log(JSON.stringify({ status: "PASS", cases, routes: routes.map(([route]) => route), widths, checks: ["five primary areas", "tool-area assignment", "single navigation", "logout access", "active destination", "mobile overflow", "browser errors"] }, null, 2));
} finally {
  await browser?.close().catch(() => {});
  if (server.exitCode === null) server.kill();
  await new Promise(resolveExit => {
    if (server.exitCode !== null) return resolveExit();
    server.once("exit", resolveExit);
    setTimeout(resolveExit, 2000).unref();
  });
}

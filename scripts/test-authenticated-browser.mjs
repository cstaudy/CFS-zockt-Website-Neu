import assert from "node:assert/strict";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";

if (process.env.CFS_BROWSER_ACCEPTANCE !== "yes") throw new Error("Browser acceptance is blocked: set CFS_BROWSER_ACCEPTANCE=yes.");
const databaseUrl = String(process.env.DATABASE_URL || "");
const dbHost = (() => { try { return new URL(databaseUrl).hostname; } catch { return ""; } })();
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes" || !["127.0.0.1", "localhost", "::1"].includes(dbHost)) {
  throw new Error("Browser acceptance requires an explicitly opted-in local disposable PostgreSQL database.");
}

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const pagesRoot = join(root, "pages");
const reportRoot = join(root, "docs", "operations", "browser-captures", "20261201-authenticated");
const edgePath = process.env.CFS_EDGE_PATH || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const password = `CfsBrowser14_3_${randomUUID()}`;
const accounts = {
  standard: { email: `standard-14-3-${randomUUID()}@example.test`, display_name: "Synthetic Standard" },
  creator: { email: `creator-14-3-${randomUUID()}@example.test`, display_name: "Synthetic Creator" },
  beta: { email: `beta-14-3-${randomUUID()}@example.test`, display_name: "Synthetic Beta" },
  secondCreator: { email: `creator-two-14-3-${randomUUID()}@example.test`, display_name: "Synthetic Second Creator" },
  admin: { email: `admin-14-3-${randomUUID()}@example.test`, display_name: "Synthetic Admin" }
};

const delay = ms => new Promise(resolveDelay => setTimeout(resolveDelay, ms));
const port = await new Promise((resolvePort, reject) => {
  const listener = createServer();
  listener.once("error", reject);
  listener.listen(0, "127.0.0.1", () => { const selected = listener.address().port; listener.close(() => resolvePort(selected)); });
});
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), MIGRATION_BASELINE_ON_START: "no", CFS_LOGIN_THROTTLE_SOCKET_MODE: "enabled", CFS_CI_ADMIN_EMAILS: accounts.admin.email },
  stdio: ["ignore", "pipe", "pipe"]
});
let serverOutput = "";
for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverOutput = (serverOutput + chunk.toString()).slice(-6000); });

async function request(method, pathname, { body, cookie, extraHeaders = {} } = {}) {
  const headers = { origin: base, ...extraHeaders };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + pathname, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(10000) });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { text: text.slice(0, 500) }; }
  const setCookies = response.headers.getSetCookie?.() || (response.headers.get("set-cookie") ? [response.headers.get("set-cookie")] : []);
  return { status: response.status, data, cookie: setCookies[0]?.split(";")[0] || "" };
}

async function createAccount(account) {
  const response = await request("POST", "/api/account/register", { body: {
    email: account.email, password, display_name: account.display_name,
    terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true
  } });
  assert.equal(response.status, 201, `Synthetic registration failed: ${JSON.stringify(response.data)}`);
  assert(response.cookie.startsWith("cfs_session="));
  account.cookie = response.cookie;
  account.id = response.data.account.id;
}

async function cdpConnect() {
  const targets = await (await fetch(`http://127.0.0.1:${browserPort}/json/list`)).json();
  const target = targets.find(item => item.type === "page" && item.webSocketDebuggerUrl);
  if (!target) throw new Error("Edge did not expose a page target");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  let id = 0;
  socket.addEventListener("message", event => {
    const message = JSON.parse(String(event.data));
    if (message.id && pending.has(message.id)) { const item = pending.get(message.id); pending.delete(message.id); message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result); }
  });
  await new Promise((resolveSocket, rejectSocket) => { socket.addEventListener("open", resolveSocket, { once: true }); socket.addEventListener("error", rejectSocket, { once: true }); });
  const call = (method, params = {}) => new Promise((resolveCall, rejectCall) => {
    const requestId = ++id;
    const timer = setTimeout(() => { pending.delete(requestId); rejectCall(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(requestId, { resolve: value => { clearTimeout(timer); resolveCall(value); }, reject: error => { clearTimeout(timer); rejectCall(error); } });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  await call("Page.enable");
  await call("Network.enable");
  return { socket, call };
}

async function evaluate(cdp, expression) {
  const result = await cdp.call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || "Browser evaluation failed");
  return result.result?.value;
}

let browserPort;
const browserProfile = join(process.env.TEMP || process.env.TMP || ".", `cfs-zockt-browser-14-3-${randomUUID()}`);
let actualBrowser = null;
let cdp = null;

try {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 2 });
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Server exited during startup: ${serverOutput}`);
    try { const response = await request("GET", "/api/ready"); if (response.status === 200 && response.data.ok === true) { ready = true; break; } } catch {}
    await delay(100);
  }
  assert(ready, `Local server did not become ready: ${serverOutput}`);
  await createAccount(accounts.standard);
  await createAccount(accounts.creator);
  await createAccount(accounts.beta);
  await createAccount(accounts.secondCreator);
  await createAccount(accounts.admin);
  await pool.query("update accounts set role='admin', email_verified_at=now() where id=$1", [accounts.admin.id]);
  const cohort = (await pool.query("insert into beta_cohorts(name,status,feature_key,created_by) values($1,'active','creator-suite',$2) returning id", ["Synthetic Auftrag 14.3", accounts.admin.id])).rows[0];
  await pool.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')", [cohort.id, accounts.beta.id]);
  assert.equal((await request("GET", "/api/account/me", { cookie: accounts.creator.cookie })).data.authenticated, true);
  assert.equal((await request("GET", "/api/admin/status", { cookie: accounts.creator.cookie })).status, 403);
  assert.equal((await request("GET", "/api/admin/status", { cookie: accounts.admin.cookie })).status, 200);
  assert.equal((await request("GET", "/api/creator/beta-web-feedback", { cookie: accounts.beta.cookie })).status, 200);
  const elevationBefore = await request("GET", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie });
  assert.equal(elevationBefore.status, 200);
  const elevation = await request("POST", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie, body: { password } });
  assert.equal(elevation.status, 200, JSON.stringify(elevation.data));
  assert.equal(elevation.data.active, true);
  const elevationAfter = await request("GET", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie });
  assert.equal(elevationAfter.data.active, true);
  const revoked = await request("DELETE", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.data.active, false);

  const pageNames = await readdir(pagesRoot, { withFileTypes: true });
  const paths = ["/", ...pageNames.filter(entry => entry.isFile() && entry.name.endsWith(".html")).map(entry => `/pages/${entry.name}`).sort()];
  const widths = [{ name: "desktop", width: 1280, height: 900 }, { name: "laptop", width: 1024, height: 768 }, { name: "tablet", width: 768, height: 1024 }, { name: "mobile", width: 390, height: 844 }];
  const screenshots = new Set(["/", "/pages/dashboard.html", "/pages/creator-suite.html", "/pages/account.html", "/pages/admin.html", "/pages/cut-studio.html", "/pages/audio-studio.html", "/pages/stream-maker.html", "/pages/universal-builder.html", "/pages/admin-creators.html", "/pages/playstation.html", "/pages/shop.html"]);
  await mkdir(reportRoot, { recursive: true });
  const results = [];
  const errors = [];
  const screenshotErrors = [];
  const cdpPortProbe = await new Promise((resolvePort, rejectPort) => { const listener = createServer(); listener.once("error", rejectPort); listener.listen(0, "127.0.0.1", () => { const selected = listener.address().port; listener.close(() => resolvePort(selected)); }); });
  actualBrowser = spawn(edgePath, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", `--user-data-dir=${browserProfile}`, `--remote-debugging-address=127.0.0.1`, `--remote-debugging-port=${cdpPortProbe}`, "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "ignore"] });
  browserPort = cdpPortProbe;
  let cdpReady = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if ((await (await fetch(`http://127.0.0.1:${browserPort}/json/version`)).json()).webSocketDebuggerUrl) { cdpReady = true; break; } } catch {}
    await delay(100);
  }
  assert(cdpReady, "Edge CDP did not become ready");
  cdp = await cdpConnect();
  const anonymousLoginScreenshots = [];
  for (const viewport of widths.filter(item => item.name === "desktop" || item.name === "mobile")) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.name === "mobile" });
    await cdp.call("Page.navigate", { url: base + "/pages/login.html" });
    for (let readyAttempt = 0; readyAttempt < 20; readyAttempt++) {
      const state = await evaluate(cdp, "document.readyState").catch(() => "loading");
      if (state === "interactive" || state === "complete") break;
      await delay(100);
    }
    await delay(150);
    const loginState = await evaluate(cdp, "({ path: location.pathname, loginPanel: Boolean(document.querySelector('#loginPanel')) })");
    assert.equal(loginState.path, "/pages/login.html", `Anonymous login capture redirected unexpectedly at ${viewport.name}.`);
    assert.equal(loginState.loginPanel, true, `Anonymous login panel missing at ${viewport.name}.`);
    const image = await cdp.call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    const filename = `anonymous-login-${viewport.name}.png`;
    await writeFile(join(reportRoot, filename), Buffer.from(image.data, "base64"));
    anonymousLoginScreenshots.push(filename);
  }
  for (const account of [accounts.creator, accounts.admin]) {
    await cdp.call("Network.setCookie", { url: base, name: "cfs_session", value: account.cookie.slice("cfs_session=".length), domain: "127.0.0.1", path: "/", secure: false, httpOnly: true, sameSite: "Lax" });
    for (const targetPath of paths) {
      for (const viewport of widths) {
        await cdp.call("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.name === "mobile" });
        await cdp.call("Page.navigate", { url: base + targetPath });
        for (let readyAttempt = 0; readyAttempt < 20; readyAttempt++) {
          const state = await evaluate(cdp, "document.readyState").catch(() => "loading");
          if (state === "interactive" || state === "complete") break;
          await delay(100);
        }
        await delay(150);
        const snapshot = await evaluate(cdp, `(() => { const visible = el => { const style = getComputedStyle(el); return !el.disabled && style.display !== 'none' && style.visibility !== 'hidden' && Boolean(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }; const wideElements = (document.documentElement?.scrollWidth || 0) > innerWidth + 1 ? [...document.querySelectorAll('body *')].map(el => { const rect = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), id: el.id || '', className: typeof el.className === 'string' ? el.className.slice(0, 120) : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: el.scrollWidth || 0 }; }).filter(item => item.right > innerWidth + 1 || item.left < -1 || item.scrollWidth > innerWidth + 1).sort((a,b) => (b.right - b.left) - (a.right - a.left)).slice(0, 12) : []; const layoutDetails = ['.admin-control-links','.admin-start-grid'].map(selector => { const el = document.querySelector(selector); if (!el) return null; const style = getComputedStyle(el); return { selector, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, gridTemplateColumns: style.gridTemplateColumns, width: style.width, boxSizing: style.boxSizing, overflow: style.overflow, children: [...el.children].map(child => { const rect = child.getBoundingClientRect(); const childStyle = getComputedStyle(child); return { tag: child.tagName.toLowerCase(), className: typeof child.className === 'string' ? child.className : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: child.scrollWidth, minWidth: childStyle.minWidth, widthStyle: childStyle.width }; }) }; }).filter(Boolean); return { path: location.pathname, title: document.title, ready: document.readyState, viewport: innerWidth, contentWidth: document.documentElement?.scrollWidth || 0, overflow: (document.documentElement?.scrollWidth || 0) > innerWidth + 1, wideElements, layoutDetails, headings: document.querySelectorAll('h1,h2,h3').length, missingAlt: [...(document.images || [])].filter(image => visible(image) && !image.hasAttribute('alt')).length, unlabeledInputs: [...document.querySelectorAll('input,select,textarea')].filter(el => visible(el) && el.type !== 'hidden' && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !(el.labels && el.labels.length) && !el.closest('label')).length, focusable: [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(el => visible(el) && el.tabIndex >= 0).length, visibleErrors: [...document.querySelectorAll('[role=alert],.error,.notice-error')].filter(el => visible(el) && el.textContent.trim()).length, bodyTextLength: document.body?.innerText?.length || 0 }; })()`);
        const record = { account: account.display_name, path: targetPath, viewport: viewport.name, ...snapshot };
        results.push(record);
        if (record.overflow || record.missingAlt || record.unlabeledInputs) errors.push(record);
        if (screenshots.has(targetPath) && (viewport.name === "desktop" || viewport.name === "mobile")) {
          try {
            const image = await cdp.call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
            const filename = `${account.display_name.toLowerCase().replaceAll(" ", "-")}-${targetPath === "/" ? "home" : targetPath.split("/").pop().replace(".html", "")}-${viewport.name}.png`;
            await writeFile(join(reportRoot, filename), Buffer.from(image.data, "base64"));
          } catch (error) {
            screenshotErrors.push({ account: account.display_name, path: targetPath, viewport: viewport.name, error: String(error.message || error) });
          }
        }
        if (results.length % 20 === 0) console.log(`Browser matrix progress: ${results.length}/${paths.length * widths.length * 2}`);
      }
    }
  }
  const accessibilityErrors = results.filter(record => record.missingAlt || record.unlabeledInputs);
  const layoutErrors = results.filter(record => record.overflow);
  await writeFile(join(reportRoot, "authenticated-browser-results.json"), JSON.stringify({ generated_at: new Date().toISOString(), base, accounts: Object.fromEntries(Object.entries(accounts).map(([key, account]) => [key, { email: "[redacted]", display_name: account.display_name, synthetic: true }])), page_count: paths.length, viewports: widths, results, accessibility_scope: "DOM-level automated checks plus layout/focus/form labels; screen-reader/manual WCAG audit not claimed", error_records: errors, accessibility_errors: accessibilityErrors, layout_overflow_records: layoutErrors, screenshot_errors: screenshotErrors }, null, 2));
  assert.equal(accessibilityErrors.length, 0, `Browser accessibility checks found ${accessibilityErrors.length} records; see report.`);
  cdp.socket.close();
  actualBrowser.kill();
  await pool.end();
  console.log(JSON.stringify({ ok: true, pages: paths.length, viewports: widths.length, authenticated_accounts: ["creator", "admin"], anonymous_login_screenshots: anonymousLoginScreenshots, screenshots: screenshots.size * 2 + anonymousLoginScreenshots.length, report: join(reportRoot, "authenticated-browser-results.json") }, null, 2));
} finally {
  try { cdp?.socket?.close(); } catch {}
  try { if (actualBrowser?.exitCode === null) actualBrowser.kill(); } catch {}
  if (server.exitCode === null) server.kill();
}

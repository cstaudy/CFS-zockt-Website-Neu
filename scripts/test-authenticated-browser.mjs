import assert from "node:assert/strict";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { runLocalPasswordLoginAcceptance } from "./lib/local-password-login-acceptance.mjs";

if (process.env.CFS_BROWSER_ACCEPTANCE !== "yes") throw new Error("Browser acceptance is blocked: set CFS_BROWSER_ACCEPTANCE=yes.");
const databaseUrl = String(process.env.DATABASE_URL || "");
const dbHost = (() => { try { return new URL(databaseUrl).hostname; } catch { return ""; } })();
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes" || !["127.0.0.1", "localhost", "::1"].includes(dbHost)) {
  throw new Error("Browser acceptance requires an explicitly opted-in local disposable PostgreSQL database.");
}

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const require = createRequire(import.meta.url);
require("../assets/js/audio-mixer-core-v1.js");
const audioMixerCore = globalThis.CFSAudioMixerCore;
const isolatedUploadRoot = await mkdtemp(join(tmpdir(), "cfs-auth-browser-uploads-"));
const pagesRoot = join(root, "pages");
const reportRoot = process.env.CFS_BROWSER_CAPTURE_ROOT ? resolve(process.env.CFS_BROWSER_CAPTURE_ROOT) : join(root, "docs", "operations", "browser-captures", "20261201-authenticated");
const edgePath = process.env.CFS_EDGE_PATH || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const browserEngine = String(process.env.CFS_BROWSER_ENGINE || "native").toLowerCase();
if (!['native', 'edge-cdp'].includes(browserEngine)) throw new Error("CFS_BROWSER_ENGINE must be native or edge-cdp.");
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
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), ASSET_UPLOAD_ROOT: isolatedUploadRoot, MIGRATION_BASELINE_ON_START: "no", CFS_LOGIN_THROTTLE_SOCKET_MODE: "enabled", CFS_CI_ADMIN_EMAILS: accounts.admin.email },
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

async function nativePlaywrightConnect() {
  const browser = await chromium.launch({ headless: process.env.CFS_BROWSER_HEADLESS !== "no", args: ["--disable-gpu"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const call = async (method, params = {}) => {
    if (method === "Page.enable" || method === "Network.enable") return {};
    if (method === "Page.navigate") {
      await page.goto(params.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      return {};
    }
    if (method === "Runtime.evaluate") {
      try { return { result: { value: await page.evaluate(params.expression) } }; }
      catch (error) { return { exceptionDetails: { exception: { description: String(error?.message || error) } } }; }
    }
    if (method === "Emulation.setDeviceMetricsOverride") {
      await page.setViewportSize({ width: params.width, height: params.height });
      return {};
    }
    if (method === "Network.setCookie") {
      const cookieUrl = new URL(String(params.url));
      cookieUrl.pathname = "/";
      await context.addCookies([{ url: cookieUrl.toString(), name: params.name, value: params.value, secure: Boolean(params.secure), httpOnly: Boolean(params.httpOnly), sameSite: params.sameSite || "Lax" }]);
      return { success: true };
    }
    if (method === "Page.captureScreenshot") {
      return { data: (await page.screenshot({ type: params.format || "png", fullPage: false })).toString("base64") };
    }
    throw new Error(`Unsupported native browser operation: ${method}`);
  };
  return { browser, context, page, socket: { close: () => {} }, call };
}

async function evaluate(cdp, expression) {
  const result = await cdp.call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || "Browser evaluation failed");
  return result.result?.value;
}

// Only retry read-only DOM observations interrupted by a navigation.
// Never replay a click, input event, or other mutating browser operation.
async function observeStablePage(cdp, expression, description) {
  let lastError;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const before = await evaluate(cdp, "({url:location.href, timeOrigin:performance.timeOrigin, ready:document.readyState})");
      if (before.ready !== "interactive" && before.ready !== "complete") {
        await delay(150);
        continue;
      }
      const result = await evaluate(cdp, expression);
      await delay(150);
      const after = await evaluate(cdp, "({url:location.href, timeOrigin:performance.timeOrigin, ready:document.readyState})");
      if (before.url === after.url && before.timeOrigin === after.timeOrigin &&
          (after.ready === "interactive" || after.ready === "complete")) return result;
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context with specified id|Cannot find execution context|Inspected target navigated/i.test(String(error?.message || error))) throw error;
      lastError = error;
    }
    await delay(150);
  }
  throw new Error(`Unstable browser document during ${description}: ${lastError?.message || "navigation did not settle"}`);
}

async function browserWait(expression, description, attempts = 40, diagnosticExpression = null) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const result = await evaluate(cdp, expression).catch(() => false);
    if (result) return result;
    await delay(150);
  }
  const diagnostic = diagnosticExpression ? await evaluate(cdp, diagnosticExpression).catch(error => ({ diagnosticError: error.message })) : null;
  throw new Error(`Browser flow timeout: ${description}${diagnostic ? `; state=${JSON.stringify(diagnostic)}` : ""}`);
}

async function browserClick(selector) {
  return evaluate(cdp, `(() => { const selector = ${JSON.stringify(selector)}; const element = document.querySelector(selector); if (!element) throw new Error("Missing browser control: " + selector); element.click(); return true; })()`);
}

async function browserSetValue(selector, value, eventName = "input") {
  return evaluate(cdp, `(() => { const element = document.querySelector(${JSON.stringify(selector)}); if (!element) throw new Error("Missing browser field: ${selector}"); element.value = ${JSON.stringify(value)}; element.dispatchEvent(new Event(${JSON.stringify(eventName)}, { bubbles: true })); return element.value; })()`);
}

async function browserNavigate(pathname) {
  await cdp.call("Page.navigate", { url: base + pathname });
  await browserWait("document.readyState === 'interactive' || document.readyState === 'complete'", `${pathname} document ready`);
  await delay(250);
}

let browserPort;
const browserProfile = join(process.env.TEMP || process.env.TMP || ".", `cfs-zockt-browser-14-3-${randomUUID()}`);
let actualBrowser = null;
let cdp = null;
let nativeBrowser = null;

try {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 2 });
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Server exited during startup: ${serverOutput}`);
    try { const response = await request("GET", "/api/ready"); if (response.status === 200 && response.data.ok === true) { ready = true; break; } } catch {}
    await delay(100);
  }
  assert(ready, `Local server did not become ready: ${serverOutput}`);
  const requiredWebsiteStudioTables = [
    "website_studio_pages", "website_studio_page_versions", "website_studio_designs",
    "website_studio_navigation", "website_studio_templates", "website_studio_components",
    "website_studio_media", "website_studio_audit"
  ];
  const availableWebsiteStudioTables = (await pool.query(
    "select table_name from information_schema.tables where table_schema='public' and table_name = any($1::text[])",
    [requiredWebsiteStudioTables]
  )).rows.map(row => row.table_name);
  if (availableWebsiteStudioTables.length !== requiredWebsiteStudioTables.length) {
    await pool.end();
    if (server.exitCode === null) server.kill();
    console.error(`AUTHENTICATED_BROWSER_SCHEMA_REQUIRED: Website Studio requires the isolated additive schema (8 tables); available=${availableWebsiteStudioTables.length}/8. No migration was applied.`);
    process.exit(2);
  }
  await createAccount(accounts.standard);
  await createAccount(accounts.creator);
  await createAccount(accounts.beta);
  await createAccount(accounts.secondCreator);
  await createAccount(accounts.admin);
  await pool.query("update accounts set email_verified_at=now() where id=$1", [accounts.creator.id]);
  await pool.query("update accounts set role='admin', email_verified_at=now() where id=$1", [accounts.admin.id]);
  const cohort = (await pool.query("insert into beta_cohorts(name,status,feature_key,created_by) values($1,'active','creator-suite',$2) returning id", ["Synthetic Auftrag 14.3", accounts.admin.id])).rows[0];
  await pool.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')", [cohort.id, accounts.beta.id]);
  const betaStepRecords = [
    { id: "account-login", group: "A", title: "Account login", requirement: "required", status: "pass", reference: "local://beta-session/login" },
    { id: "broken-check", group: "B", title: "Issue reproduction", requirement: "required", status: "fail", notes: "Synthetic isolated failure detail" },
    { id: "provider-skip", group: "C", title: "Optional provider", requirement: "conditional", status: "skip", notes: "Provider intentionally unavailable in fixture" },
    { id: "later-check", group: "D", title: "Later check", requirement: "required", status: "pending" }
  ];
  assert.equal((await request("GET", "/api/creator/beta-test-sessions")).status, 401, "Beta session list must require authentication");
  assert.equal((await request("GET", "/api/creator/beta-test-sessions", { cookie: accounts.standard.cookie })).status, 200);
  const forbiddenSession = await request("POST", "/api/creator/beta-test-sessions", { cookie: accounts.standard.cookie, body: { cohort_id: cohort.id, app_version: "test", matrix_version: "test", environment: "isolated", records: betaStepRecords } });
  assert.equal(forbiddenSession.status, 403, "Non-members must not create sessions in another cohort");
  const createdBetaSession = await request("POST", "/api/creator/beta-test-sessions", { cookie: accounts.beta.cookie, body: { cohort_id: cohort.id, app_version: "3.20.57-test", matrix_version: "3.20.57", environment: "synthetic PostgreSQL 18", target: "CI local fixture", tester_label: "Synthetic Beta", records: betaStepRecords, catalog_snapshot: { version: "3.20.57" } } });
  assert.equal(createdBetaSession.status, 201, JSON.stringify(createdBetaSession.data));
  const betaSessionId = createdBetaSession.data.session.id;
  assert.equal((await request("GET", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.beta.cookie })).status, 200, "Owner can reopen saved session");
  assert.equal((await request("GET", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.secondCreator.cookie })).status, 404, "Other account cannot read session");
  const betaSessionUpdate = await request("PUT", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.beta.cookie, body: { expected_revision: 1, records: betaStepRecords, overall_comment: JSON.stringify({ A: "Session comment is persisted" }), complete: false } });
  assert.equal(betaSessionUpdate.status, 200, JSON.stringify(betaSessionUpdate.data));
  assert.equal(betaSessionUpdate.data.session.revision, 2);
  const staleSessionUpdate = await request("PUT", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.beta.cookie, body: { expected_revision: 1, records: betaStepRecords, overall_comment: "stale", complete: false } });
  assert.equal(staleSessionUpdate.status, 409, "Concurrent stale writes must be rejected");
  const completedBetaSession = await request("PUT", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.beta.cookie, body: { expected_revision: 2, records: betaStepRecords, overall_comment: JSON.stringify({ A: "Session comment is persisted" }), complete: true } });
  assert.equal(completedBetaSession.status, 200, JSON.stringify(completedBetaSession.data));
  assert.equal(completedBetaSession.data.session.status, "completed");
  assert.equal(completedBetaSession.data.session.steps.find(step => step.id === "account-login")?.reference, "local://beta-session/login");
  assert.equal(completedBetaSession.data.session.steps.find(step => step.id === "broken-check")?.notes, "Synthetic isolated failure detail");
  const reopenedBetaSession = await request("PUT", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.beta.cookie, body: { expected_revision: 3, records: betaStepRecords, overall_comment: JSON.stringify({ A: "Reopened session" }), reopen: true } });
  assert.equal(reopenedBetaSession.status, 200, JSON.stringify(reopenedBetaSession.data));
  assert.equal(reopenedBetaSession.data.session.status, "in_progress");
  assert.equal(reopenedBetaSession.data.session.reopen_count, 1);
  const reconfirmedBetaSession = await request("PUT", `/api/creator/beta-test-sessions/${betaSessionId}`, { cookie: accounts.beta.cookie, body: { expected_revision: 4, records: betaStepRecords, overall_comment: JSON.stringify({ A: "Reopened and completed" }), complete: true } });
  assert.equal(reconfirmedBetaSession.status, 200, JSON.stringify(reconfirmedBetaSession.data));
  assert.equal(reconfirmedBetaSession.data.session.status, "completed");
  const adminBetaSessions = await request("GET", "/api/admin/creator-suite/beta-sessions", { cookie: accounts.admin.cookie });
  assert.equal(adminBetaSessions.status, 200, JSON.stringify(adminBetaSessions.data));
  assert.equal(adminBetaSessions.data.summary.total, 1);
  assert.equal(adminBetaSessions.data.summary.completed, 1);
  assert.equal(adminBetaSessions.data.summary.testers, 1);
  assert.equal(adminBetaSessions.data.cohorts.find(item => item.cohort_id === cohort.id)?.completed, 1);
  const adminBetaSessionDetail = await request("GET", `/api/admin/creator-suite/beta-sessions/${betaSessionId}`, { cookie: accounts.admin.cookie });
  assert.equal(adminBetaSessionDetail.data.session.steps.length, 5, "Admin detail includes the overall comment plus four test steps");
  assert.equal(adminBetaSessionDetail.data.session.steps[0].id, "overall-comment");
  await pool.query(`insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment,updated_at)
    select $1,$2,'pagination-fixture','matrix-fixture','isolated pagination test',now()-n*interval '1 second'
    from generate_series(1,101) as n`, [cohort.id, accounts.beta.id]);
  const firstBetaSessionPage = await request("GET", "/api/creator/beta-test-sessions?limit=50", { cookie: accounts.beta.cookie });
  assert.equal(firstBetaSessionPage.status, 200, JSON.stringify(firstBetaSessionPage.data));
  assert.equal(firstBetaSessionPage.data.sessions.length, 50);
  assert.equal(firstBetaSessionPage.data.pagination.has_more, true);
  assert(firstBetaSessionPage.data.pagination.next_cursor);
  const betaSessionPageTwo = await request("GET", `/api/creator/beta-test-sessions?limit=50&cursor=${encodeURIComponent(firstBetaSessionPage.data.pagination.next_cursor)}`, { cookie: accounts.beta.cookie });
  assert.equal(betaSessionPageTwo.status, 200, JSON.stringify(betaSessionPageTwo.data));
  assert.equal(betaSessionPageTwo.data.sessions.length, 50);
  assert.equal(betaSessionPageTwo.data.pagination.has_more, true);
  const betaSessionPageThree = await request("GET", `/api/creator/beta-test-sessions?limit=50&cursor=${encodeURIComponent(betaSessionPageTwo.data.pagination.next_cursor)}`, { cookie: accounts.beta.cookie });
  assert.equal(betaSessionPageThree.status, 200, JSON.stringify(betaSessionPageThree.data));
  assert.equal(betaSessionPageThree.data.sessions.length, 2);
  assert.equal(betaSessionPageThree.data.pagination.has_more, false);
  assert.equal(new Set([...firstBetaSessionPage.data.sessions, ...betaSessionPageTwo.data.sessions, ...betaSessionPageThree.data.sessions].map(item => item.id)).size, 102, "Keyset pages must have no duplicates and cover every account session");
  const olderBetaSessionId = betaSessionPageThree.data.sessions.at(-1).id;
  assert.equal((await request("GET", "/api/creator/beta-test-sessions?limit=50&cursor=invalid", { cookie: accounts.beta.cookie })).status, 400);
  assert.equal((await request("GET", `/api/creator/beta-test-sessions?limit=50&cursor=${encodeURIComponent(firstBetaSessionPage.data.pagination.next_cursor)}`, { cookie: accounts.secondCreator.cookie })).data.sessions.length, 0, "Keyset listing remains account isolated");
  const firstAdminSessionPage = await request("GET", "/api/admin/creator-suite/beta-sessions?limit=50", { cookie: accounts.admin.cookie });
  assert.equal(firstAdminSessionPage.status, 200, JSON.stringify(firstAdminSessionPage.data));
  assert.equal(firstAdminSessionPage.data.summary.total, 102, "Admin aggregate remains global while rows are paged");
  assert.equal(firstAdminSessionPage.data.sessions.length, 50);
  assert.equal(firstAdminSessionPage.data.pagination.has_more, true);
  const secondAdminSessionPage = await request("GET", `/api/admin/creator-suite/beta-sessions?limit=50&cursor=${encodeURIComponent(firstAdminSessionPage.data.pagination.next_cursor)}`, { cookie: accounts.admin.cookie });
  assert.equal(secondAdminSessionPage.data.sessions.length, 50);
  assert.equal(secondAdminSessionPage.data.pagination.has_more, true);
  const thirdAdminSessionPage = await request("GET", `/api/admin/creator-suite/beta-sessions?limit=50&cursor=${encodeURIComponent(secondAdminSessionPage.data.pagination.next_cursor)}`, { cookie: accounts.admin.cookie });
  assert.equal(thirdAdminSessionPage.data.sessions.length, 2);
  assert.equal(thirdAdminSessionPage.data.pagination.has_more, false);
  assert.equal(new Set([...firstAdminSessionPage.data.sessions, ...secondAdminSessionPage.data.sessions, ...thirdAdminSessionPage.data.sessions].map(item => item.id)).size, 102, "Admin keyset pages must cover all sessions without duplicates");
  assert.equal((await request("GET", "/api/admin/creator-suite/beta-sessions?limit=50&cursor=invalid", { cookie: accounts.admin.cookie })).status, 400);
  assert.equal((await request("GET", "/api/admin/creator-suite/beta-sessions", { cookie: accounts.creator.cookie })).status, 403, "Admin overview must remain admin-only");
  assert.equal((await request("GET", "/api/account/me", { cookie: accounts.creator.cookie })).data.authenticated, true);
  assert.equal((await request("GET", "/api/admin/status", { cookie: accounts.creator.cookie })).status, 403);
  assert.equal((await request("GET", "/api/admin/status", { cookie: accounts.admin.cookie })).status, 200);
  assert.equal((await request("GET", "/api/creator/beta-web-feedback", { cookie: accounts.beta.cookie })).status, 200);
  assert.equal((await request("GET", "/api/creator/beta-web-feedback")).status, 401);
  assert.equal((await request("GET", "/api/creator/beta-web-feedback", { cookie: accounts.standard.cookie })).status, 403);
  const unauthorizedBetaReport = await request("POST", "/api/creator/beta-web-feedback", { cookie: accounts.standard.cookie, body: { subject: "Not a beta member", message: "Must not create a beta report." } });
  assert.equal(unauthorizedBetaReport.status, 403);
  assert.equal(unauthorizedBetaReport.data.error, "BETA_ACCESS_REQUIRED");
  const elevationBefore = await request("GET", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie });
  assert.equal(elevationBefore.status, 200);
  const elevation = await request("POST", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie, body: { password } });
  assert.equal(elevation.status, 200, JSON.stringify(elevation.data));
  assert.equal(elevation.data.active, true);
  const elevationAfter = await request("GET", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie });
  assert.equal(elevationAfter.data.active, true);
  const submittedBetaFeedback = await request("POST", "/api/creator/beta-web-feedback", {
    cookie: accounts.beta.cookie,
    body: { subject: "Isolierter Moderationstest", priority: "critical", message: "Dieser synthetische Beta-Hinweis prüft die Admin-Inbox und Speicherung." }
  });
  assert.equal(submittedBetaFeedback.status, 201, JSON.stringify(submittedBetaFeedback.data));
  const submittedFeedbackId = submittedBetaFeedback.data.feedback?.id;
  assert(submittedFeedbackId, "Creator beta feedback must return its persisted id");
  const planCatalog = await request("GET", "/api/plans/catalog");
  assert.equal(planCatalog.status, 200);
  assert.equal(planCatalog.data.configured, false, "Paid plan catalog must remain disabled");
  assert.deepEqual(planCatalog.data.plans, [], "Disabled paid catalog must not expose products");
  const billingStatus = await request("GET", "/api/creator/billing/status", { cookie: accounts.creator.cookie });
  assert.equal(billingStatus.status, 200);
  assert.equal(billingStatus.data.configured, false, "Creator billing must remain disabled");
  assert.equal(billingStatus.data.subscription?.plan, "free");
  assert.equal(billingStatus.data.subscription?.configured, false);
  assert.equal(billingStatus.data.subscription?.access_active, false);
  assert.equal(billingStatus.data.subscription?.status, "not_configured");
  const billingCheckout = await request("POST", "/api/creator/billing/checkout", { cookie: accounts.creator.cookie, body: { plan: "creator" } });
  assert.equal(billingCheckout.status, 503);
  assert.equal(billingCheckout.data.error, "BILLING_NOT_CONFIGURED");
  const adminBetaCenter = await request("GET", "/api/admin/creator-suite/beta-center", { cookie: accounts.admin.cookie });
  assert.equal(adminBetaCenter.status, 200, JSON.stringify(adminBetaCenter.data));
  assert.equal(adminBetaCenter.data.beta_center, true);
  const feedbackInCenter = adminBetaCenter.data.feedback?.find(item => item.id === submittedFeedbackId);
  assert.equal(feedbackInCenter?.title, "Isolierter Moderationstest", "Admin beta center must read persisted support_reports");
  assert.equal(feedbackInCenter?.creator?.display_name, accounts.beta.email);
  assert.equal(feedbackInCenter?.status, "new");
  assert.equal(adminBetaCenter.data.summary?.open_feedback, 1);
  assert.equal(feedbackInCenter?.severity, "critical");
  assert.equal(adminBetaCenter.data.summary?.open_critical, 1);
  assert.equal(adminBetaCenter.data.summary?.completed_sessions, 1, "Admin beta center must report persisted completed sessions");
  assert.equal(adminBetaCenter.data.summary?.tested_creators, 1, "Admin beta center must report distinct testers");
  const moderation = await request("PUT", `/api/admin/owner-beta/feedback/${encodeURIComponent(submittedFeedbackId)}`, {
    cookie: accounts.admin.cookie,
    body: { status: "resolved", admin_notes: "Isolierter Persistenznachweis" }
  });
  assert.equal(moderation.status, 200, JSON.stringify(moderation.data));
  const moderatedCenter = await request("GET", "/api/admin/creator-suite/beta-center", { cookie: accounts.admin.cookie });
  assert.equal(moderatedCenter.status, 200);
  const persistedModeration = moderatedCenter.data.feedback?.find(item => item.id === submittedFeedbackId);
  assert.equal(persistedModeration?.status, "fixed", "Stored resolved status must map back to the admin inbox");
  assert.equal(persistedModeration?.admin_notes, "Isolierter Persistenznachweis");
  const creatorHistory = await request("GET", "/api/creator/beta-web-feedback", { cookie: accounts.beta.cookie });
  assert.equal(creatorHistory.status, 200);
  const ownReport = creatorHistory.data.feedback.find(item => item.id === submittedFeedbackId);
  assert.equal(ownReport.status, "resolved");
  assert.equal(ownReport.priority, "critical");
  assert.equal(Object.hasOwn(ownReport, "admin_note"), false, "Internal moderation notes must not be sent to a tester.");
  assert.equal(moderatedCenter.data.summary?.open_feedback, 0);
  assert.equal(moderatedCenter.data.summary?.open_critical, 0);
  const invalidModeration = await request("PUT", `/api/admin/owner-beta/feedback/${encodeURIComponent(submittedFeedbackId)}`, {
    cookie: accounts.admin.cookie,
    body: { status: "invalid", admin_notes: "Must not overwrite existing moderation" }
  });
  assert.equal(invalidModeration.status, 400, JSON.stringify(invalidModeration.data));
  assert.equal(invalidModeration.data.error, "INVALID_BETA_FEEDBACK_STATUS");
  const afterInvalidModeration = await request("GET", "/api/admin/creator-suite/beta-center", { cookie: accounts.admin.cookie });
  assert.equal(afterInvalidModeration.status, 200);
  const unchangedFeedback = afterInvalidModeration.data.feedback?.find(item => item.id === submittedFeedbackId);
  assert.equal(unchangedFeedback?.status, "fixed");
  assert.equal(unchangedFeedback?.admin_notes, "Isolierter Persistenznachweis");
  assert(adminBetaCenter.data.cohorts?.items?.some(item => item.members?.some(member => member.account_id === accounts.beta.id && member.status === "active")), "Admin beta center must show the synthetic active member");
  const adminBillingCenter = await request("GET", "/api/admin/creator-suite/billing-center", { cookie: accounts.admin.cookie });
  assert.equal(adminBillingCenter.status, 200, JSON.stringify(adminBillingCenter.data));
  assert.equal(adminBillingCenter.data.billing_enabled, false);
  const invitationPreview = await request("GET", `/api/admin/owner-beta/invitation-preview?email=${encodeURIComponent(accounts.beta.email)}`, { cookie: accounts.admin.cookie });
  assert.equal(invitationPreview.status, 200);
  assert.equal(invitationPreview.data.sent, undefined, "Invitation preview must not claim delivery");
  const invitationAttempt = await request("POST", "/api/admin/owner-beta/invitations", { cookie: accounts.admin.cookie, body: { confirmation: "EINLADUNGEN SENDEN", emails: [accounts.beta.email] } });
  assert.equal(invitationAttempt.status, 503);
  assert.equal(invitationAttempt.data.error, "BETA_MAIL_NOT_CONFIGURED");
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
  if (browserEngine === "native") {
    nativeBrowser = await nativePlaywrightConnect();
    cdp = nativeBrowser;
    actualBrowser = { exitCode: null, kill: async () => { await nativeBrowser.browser.close(); actualBrowser.exitCode = 0; } };
  } else {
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
  }
  const functionalFlows = { website_studio: {}, shops: {}, plans_billing_beta: { paid_catalog_disabled: true, checkout_blocked: true, admin_beta_projection: true, invitation_delivery_blocked: true } };
  const passwordLoginAcceptance = await runLocalPasswordLoginAcceptance({
    baseUrl: base,
    creator: { email: accounts.creator.email, password },
    admin: { email: accounts.admin.email, password }
  });
  functionalFlows.password_login = { checks: passwordLoginAcceptance.checks, synthetic_accounts_only: true, cookie_injection_matrix_remains_separate: true };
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
    const loginState = await observeStablePage(cdp, "({ path: location.pathname, loginPanel: Boolean(document.querySelector('#loginPanel')) })", `anonymous login ${viewport.name}`);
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
        const snapshot = await observeStablePage(cdp, `(() => { const visible = el => { const style = getComputedStyle(el); return !el.disabled && style.display !== 'none' && style.visibility !== 'hidden' && Boolean(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }; const wideElements = (document.documentElement?.scrollWidth || 0) > innerWidth + 1 ? [...document.querySelectorAll('body *')].map(el => { const rect = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), id: el.id || '', className: typeof el.className === 'string' ? el.className.slice(0, 120) : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: el.scrollWidth || 0 }; }).filter(item => item.right > innerWidth + 1 || item.left < -1 || item.scrollWidth > innerWidth + 1).sort((a,b) => (b.right - b.left) - (a.right - a.left)).slice(0, 12) : []; const layoutDetails = ['.admin-control-links','.admin-start-grid'].map(selector => { const el = document.querySelector(selector); if (!el) return null; const style = getComputedStyle(el); return { selector, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, gridTemplateColumns: style.gridTemplateColumns, width: style.width, boxSizing: style.boxSizing, overflow: style.overflow, children: [...el.children].map(child => { const rect = child.getBoundingClientRect(); const childStyle = getComputedStyle(child); return { tag: child.tagName.toLowerCase(), className: typeof child.className === 'string' ? child.className : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: child.scrollWidth, minWidth: childStyle.minWidth, widthStyle: childStyle.width }; }) }; }).filter(Boolean); return { path: location.pathname, title: document.title, ready: document.readyState, viewport: innerWidth, contentWidth: document.documentElement?.scrollWidth || 0, overflow: (document.documentElement?.scrollWidth || 0) > innerWidth + 1, wideElements, layoutDetails, headings: document.querySelectorAll('h1,h2,h3').length, missingAlt: [...(document.images || [])].filter(image => visible(image) && !image.hasAttribute('alt')).length, unlabeledInputs: [...document.querySelectorAll('input,select,textarea')].filter(el => visible(el) && el.type !== 'hidden' && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !(el.labels && el.labels.length) && !el.closest('label')).length, focusable: [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(el => visible(el) && el.tabIndex >= 0).length, visibleErrors: [...document.querySelectorAll('[role=alert],.error,.notice-error')].filter(el => visible(el) && el.textContent.trim()).length, bodyTextLength: document.body?.innerText?.length || 0 }; })()`, `${account.display_name} ${targetPath} ${viewport.name}`);
        const record = { ...snapshot, account: account.display_name, requested_path: targetPath, viewport_name: viewport.name };
        results.push(record);
        if (record.overflow || record.missingAlt || record.unlabeledInputs) errors.push(record);
        if (account === accounts.creator && targetPath === "/pages/dashboard.html" && viewport.width <= 760) {
          const dashboardMobile = await evaluate(cdp, `(() => { const sidebar=document.querySelector('.cfs-global-sidebar'); const onboarding=document.querySelector('.cfs-onboarding-v4'); return { sidebarDisplay:sidebar?getComputedStyle(sidebar).display:'missing', onboardingClient:onboarding?.clientWidth||0, onboardingScroll:onboarding?.scrollWidth||0, viewport:innerWidth }; })()`);
          assert(dashboardMobile.sidebarDisplay === "none" || dashboardMobile.sidebarDisplay === "missing",
            `Mobile dashboard must not render a second horizontally scrolling navigation bar: ${JSON.stringify(dashboardMobile)}`);
          assert(dashboardMobile.onboardingScroll <= dashboardMobile.onboardingClient + 1,
            `Mobile onboarding content must fit its card: ${JSON.stringify(dashboardMobile)}`);
        }
        if (account === accounts.creator && viewport.width === 768 && ["/pages/widget-studio.html", "/pages/stream-maker.html"].includes(targetPath)) {
          const helpLayout = await evaluate(cdp, `(() => { const strip=document.querySelector('.cfs-help-strip'); if(!strip)return null; const copy=strip.querySelector('.cfs-help-strip-copy')?.getBoundingClientRect(); const actions=strip.querySelector('.cfs-help-strip-actions')?.getBoundingClientRect(); return {copyBottom:copy?.bottom||0,actionsTop:actions?.top||0,actionsWidth:actions?.width||0,stripWidth:strip.clientWidth}; })()`);
          if (helpLayout?.actionsWidth) assert(helpLayout.actionsTop >= helpLayout.copyBottom - 1,
            `Tablet help actions must wrap below readable help text: ${JSON.stringify(helpLayout)}`);
        }
        if (targetPath === "/pages/creator-suite.html") {
          const shell = await evaluate(cdp, `(() => { const visible = node => { if (!node) return false; const style = getComputedStyle(node); const rect = node.getBoundingClientRect(); return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0; }; const nav = document.querySelector(".cfs-r23-top .cfs-r14-links"); const menuTrigger = document.querySelector(".cfs-r23-menu > summary"); return { width: innerWidth, visibleTopHeaders: [...document.querySelectorAll("body > header")].filter(visible).length, visiblePrimaryNav: visible(nav), primaryNavLinks: nav?.querySelectorAll("a[href]").length || 0, visibleMenuTrigger: visible(menuTrigger), visibleFooters: [...document.querySelectorAll("body > footer")].filter(visible).length, contentWidth: document.documentElement.scrollWidth }; })()`);
          assert.equal(shell.width, viewport.width, `Creator Suite viewport width must be ${viewport.width}px.`);
          assert.equal(shell.visibleTopHeaders, 1, `Creator Suite must render exactly one visible global header at ${viewport.name}.`);
          assert(shell.primaryNavLinks >= 5, `Creator Suite main navigation is incomplete at ${viewport.name}.`);
          assert.equal(shell.visibleFooters, 1, `Creator Suite must render exactly one visible page footer at ${viewport.name}.`);
          assert(shell.contentWidth <= shell.width + 1, `Creator Suite must not overflow horizontally at ${viewport.name}.`);
          if (viewport.width <= 760) {
            assert(shell.visibleMenuTrigger, `Creator Suite must expose its mobile menu trigger at ${viewport.name}.`);
            if (!shell.visiblePrimaryNav) await browserClick(".cfs-r23-menu > summary");
            const opened = await evaluate(cdp, `(() => { const node = document.querySelector(".cfs-r23-top .cfs-r14-links"); const rect = node?.getBoundingClientRect(); const style = node && getComputedStyle(node); return Boolean(node && rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden"); })()`);
            assert.equal(opened, true, "Creator Suite mobile navigation must open from its menu control.");
            await browserClick(".cfs-r23-menu > summary");
          } else {
            assert.equal(shell.visiblePrimaryNav, true, "Creator Suite desktop main navigation must be visible.");
          }
        }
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

  // Exercise the real closed-beta feedback form with an active cohort member.
  await cdp.call("Network.setCookie", { url: base, name: "cfs_session", value: accounts.beta.cookie.slice("cfs_session=".length), domain: "127.0.0.1", path: "/", secure: false, httpOnly: true, sameSite: "Lax" });
  const preservedLocalBeta = JSON.stringify({ version: "3.20.57", target: "Local-only evidence", tester: "Synthetic local", items: {}, itemNotes: {}, notes: {}, references: {}, testedAt: {} });
  await browserNavigate("/pages/beta-feedback.html");
  await evaluate(cdp, `localStorage.setItem("cfs_beta_acceptance_v32057", ${JSON.stringify(preservedLocalBeta)}); window.confirm=()=>true`);
  await browserNavigate("/pages/beta-acceptance.html");
  await browserWait("document.querySelector('#acceptanceBlocks .acceptance-block') && document.querySelector('#acceptanceCohort option[value]')", "Beta acceptance matrix and active session cohort");
  await browserSetValue("#acceptanceEnvironment", "Synthetic PostgreSQL 18 browser", "input");
  await browserSetValue("#acceptanceTarget", "Synthetic browser device", "input");
  await browserSetValue("#acceptanceTester", "Synthetic Beta UI", "input");
  await evaluate(cdp, "window.confirm=()=>true");
  await browserClick("#saveAcceptanceSession");
  await browserWait("document.querySelector('#acceptanceServerStatus')?.textContent.includes('Session dauerhaft gespeichert')", "Explicit server session creation from browser UI");
  const browserBetaSessionId = await evaluate(cdp, "document.querySelector('#acceptanceSessions')?.value");
  assert(browserBetaSessionId, "The UI must expose the newly saved session for reopening");
  const localBeforeReopen = await evaluate(cdp, "localStorage.getItem('cfs_beta_acceptance_v32057')");
  await browserNavigate("/pages/beta-acceptance.html");
  await browserWait(`document.querySelector('#acceptanceSessions option[value=${JSON.stringify(browserBetaSessionId)}]')`, "Persisted beta session after page reload");
  await browserWait("document.querySelector('#loadMoreAcceptanceSessions')?.hidden === false", "Older beta session pagination control");
  await browserClick("#loadMoreAcceptanceSessions");
  await browserWait("document.querySelector('#acceptanceSessions')?.options.length === 101", "Second beta session page appends without duplicates");
  await browserClick("#loadMoreAcceptanceSessions");
  await browserWait(`document.querySelector('#acceptanceSessions option[value=${JSON.stringify(olderBetaSessionId)}]')`, "Older account beta session appears after loading another page");
  await browserSetValue("#acceptanceSessions", browserBetaSessionId, "change");
  await evaluate(cdp, "window.confirm=()=>true");
  await browserClick("#openAcceptanceSession");
  await browserWait("document.querySelector('#acceptanceServerStatus')?.textContent.includes('Server-Session geöffnet')", "Reopen saved beta session");
  const localArchive = await evaluate(cdp, `Object.keys(localStorage).filter(key=>key.startsWith('cfs_beta_acceptance_v32057_preserved_')).map(key=>localStorage.getItem(key))`);
  assert(localArchive.some(value => value === localBeforeReopen || value === preservedLocalBeta), "Reopening must preserve the prior LocalStorage state as a separate archive");
  await evaluate(cdp, "window.confirm=()=>true");
  await browserClick("#completeAcceptanceSession");
  await browserWait("document.querySelector('#acceptanceServerStatus')?.textContent.includes('Session gespeichert und abgeschlossen')", "Complete beta session from browser UI");
  await browserWait("document.querySelector('#reopenAcceptanceSession')?.hidden === false", "Completed session exposes explicit reopen action");
  await evaluate(cdp, "window.confirm=()=>true");
  await browserClick("#reopenAcceptanceSession");
  await browserWait("document.querySelector('#acceptanceServerStatus')?.textContent.includes('Session wieder geöffnet')", "Reopen completed beta session from browser UI");
  await evaluate(cdp, "window.confirm=()=>true");
  await browserClick("#completeAcceptanceSession");
  await browserWait("document.querySelector('#acceptanceServerStatus')?.textContent.includes('Session gespeichert und abgeschlossen')", "Re-complete reopened beta session");
  const browserSessionRow = (await pool.query("select status,environment,target,reopen_count from beta_test_sessions where id=$1 and account_id=$2", [browserBetaSessionId, accounts.beta.id])).rows[0];
  assert.equal(browserSessionRow.status, "completed");
  assert.equal(browserSessionRow.environment, "Synthetic PostgreSQL 18 browser");
  assert.equal(browserSessionRow.target, "Synthetic browser device");
  assert.equal(browserSessionRow.reopen_count, 1);
  functionalFlows.plans_billing_beta.acceptance_session_ui_persist_reopen = true;
  await browserNavigate("/pages/beta-feedback.html");
  await browserWait("document.querySelector('#r77-feedback-form')?.hidden === false", "Active beta member feedback form");
  const legacyBetaTitle = `Browser Beta ${randomUUID().slice(0, 8)}`;
  const legacyBetaMessage = "Synthetischer Browsernachweis für das Beta-Feedbackformular.";
  await browserSetValue("#r77-feedback-form [name=title]", legacyBetaTitle);
  await browserSetValue("#r77-feedback-form [name=description]", legacyBetaMessage);
  await browserSetValue("#r77-feedback-form [name=severity]", "high", "change");
  await browserSetValue("#r77-feedback-form [name=test_build]", "Synthetic CI build");
  await browserClick("#r77-send-feedback");
  await browserWait(`document.querySelector('#r77-my-feedback')?.innerText.includes(${JSON.stringify(legacyBetaTitle)}) && document.querySelector('#r77-web-access')?.textContent.includes('Bericht gespeichert')`, "Real beta form submission and history");
  const betaRows = (await pool.query("select subject,message,priority from support_reports where category='beta' and contact_email=$1 and subject=$2", [accounts.beta.email, legacyBetaTitle])).rows;
  assert.equal(betaRows.length, 1);
  assert.equal(betaRows[0].priority, "high");
  assert(betaRows[0].message.includes(legacyBetaMessage));
  assert(betaRows[0].message.includes("Teststand: Synthetic CI build"));
  await browserNavigate("/pages/beta-feedback.html");
  await browserWait(`document.querySelector('#r77-my-feedback')?.innerText.includes(${JSON.stringify(legacyBetaTitle)})`, "Beta feedback history after reload");
  await cdp.call("Network.setCookie", { url: base, name: "cfs_session", value: accounts.admin.cookie.slice("cfs_session=".length), domain: "127.0.0.1", path: "/", secure: false, httpOnly: true, sameSite: "Lax" });
  await browserNavigate("/pages/admin-creators.html");
  await browserClick("#adminBetaPanel > summary");
  await browserWait("document.querySelector('#betaSessionSummary')?.innerText.includes('SESSIONS')", "Admin persistent beta session summary");
  await browserClick(`[data-beta-session-detail="${browserBetaSessionId}"]`);
  await browserWait(`document.querySelector('[data-beta-session-detail-host="${browserBetaSessionId}"]')?.innerText.includes('Allgemeiner Kommentar')`, "Admin beta session evidence and comments detail");
  await browserWait("document.querySelector('#loadMoreBetaSessions')?.hidden === false", "Admin older beta sessions pagination control");
  await browserClick("#loadMoreBetaSessions");
  await browserWait("document.querySelectorAll('#betaSessionList .beta-session-card').length === 100", "Admin second page appends 50 unique sessions");
  await browserClick("#loadMoreBetaSessions");
  await browserWait(`document.querySelectorAll('#betaSessionList .beta-session-card').length === 103 && document.querySelector('[data-beta-session-detail="${olderBetaSessionId}"]')`, "Admin can reach older beta sessions after three pages");
  functionalFlows.plans_billing_beta.admin_session_summary_and_detail = true;
  await pool.query("update beta_cohort_members set status='revoked' where cohort_id=$1 and account_id=$2", [cohort.id, accounts.beta.id]);
  try {
    assert.equal((await request("GET", "/api/creator/beta-web-feedback", { cookie: accounts.beta.cookie })).status, 403);
    assert.equal((await request("POST", "/api/creator/beta-web-feedback", { cookie: accounts.beta.cookie, body: { subject: "Revoked beta member", message: "Must not create a beta report." } })).status, 403);
  } finally {
    await pool.query("update beta_cohort_members set status='active' where cohort_id=$1 and account_id=$2", [cohort.id, accounts.beta.id]);
  }
  functionalFlows.plans_billing_beta.feedback_browser_persistence = true;
  functionalFlows.plans_billing_beta.feedback_membership_revocation = true;

  // The following mutations intentionally run only against the opted-in
  // disposable database. They exercise the real admin pages, not only APIs.
  const flowElevation = await request("POST", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie, body: { password } });
  assert.equal(flowElevation.status, 200, JSON.stringify(flowElevation.data));
  assert.equal(flowElevation.data.active, true);
  await cdp.call("Network.setCookie", { url: base, name: "cfs_session", value: accounts.admin.cookie.slice("cfs_session=".length), domain: "127.0.0.1", path: "/", secure: false, httpOnly: true, sameSite: "Lax" });

  const studioSlug = `browser-studio-${randomUUID().slice(0, 8)}`;
  const studioTitle = `Browser Studio ${randomUUID().slice(0, 8)}`;
  const studioTextV1 = `Browser-Text ${randomUUID().slice(0, 8)}`;
  const studioTextV2 = `Browser-Text-Revision ${randomUUID().slice(0, 8)}`;
  const studioTextV3 = `Browser-Text-Während-Speichern ${randomUUID().slice(0, 8)}`;
  await browserNavigate("/pages/website-studio.html");
  await browserWait("Boolean(document.querySelector('#studioNew') && !document.querySelector('#studioNew').disabled && document.querySelector('#studioDesignSave') && document.querySelector('#studioPageList'))", "Website Studio controls enabled");
  await browserClick("#studioNew");
  await browserWait("document.querySelector('#studioDialog')?.hidden === false", "Website Studio new-page dialog");
  await browserSetValue("#studioNewForm input[name=slug]", studioSlug);
  await browserSetValue("#studioNewForm input[name=title]", studioTitle);
  await browserClick("#studioNewForm button[type=submit]");
  await browserWait(`document.querySelector('#studioCanvasTitle')?.textContent.includes(${JSON.stringify(studioTitle)})`, "Website Studio page creation");
  await browserClick("#studioCanvas [data-node-path]");
  await browserWait("Boolean(document.querySelector('#studioProperties textarea[data-prop=text]'))", "Website Studio text property");
  await browserSetValue("#studioProperties textarea[data-prop=text]", studioTextV1);
  await browserClick("#studioSave");
  await browserWait(`document.querySelector('#studioRevision')?.textContent.startsWith('Revision 2 ·') && document.querySelector('#studioNotice')?.textContent.includes('Entwurf gespeichert') && document.querySelector('#studioCanvas')?.innerText.includes(${JSON.stringify(studioTextV1)})`, "Website Studio draft revision 2 committed");
  await browserClick("#studioCanvas [data-node-path]");
  await browserSetValue("#studioProperties textarea[data-prop=text]", studioTextV2);
  const studioPageId = await evaluate(cdp, `(() => [...document.querySelectorAll('#studioPageList button[data-page-id]')].find(button => button.innerText.includes(${JSON.stringify(studioTitle)}))?.dataset.pageId || '')()`);
  assert(studioPageId, "Website Studio test page remains selected");
  await evaluate(cdp, `(() => { const original=window.fetch.bind(window);let delayed=false;window.__cfsRestoreFetch=()=>{window.fetch=original;delete window.__cfsRestoreFetch};window.fetch=async(input,init={})=>{const url=String(typeof input==='string'?input:input.url||'');if(!delayed&&url.includes(${JSON.stringify(`/api/admin/website-studio/pages/${studioPageId}`)})&&String(init.method||'GET').toUpperCase()==='PUT'){delayed=true;await new Promise(resolve=>setTimeout(resolve,900));}return original(input,init)};return true})()`);
  try {
    await browserClick("#studioSave");
    await browserWait("document.querySelector('#studioSave')?.disabled === true", "Website Studio draft save starts");
    await browserSetValue("#studioProperties textarea[data-prop=text]", studioTextV3);
    await browserWait("document.querySelector('#studioSave')?.disabled === false && document.querySelector('#studioNotice')?.textContent.includes('Weitere Änderungen bleiben als Entwurf offen') && document.querySelector('#studioCanvas')?.innerText.includes(" + JSON.stringify(studioTextV3) + ")", "Website Studio preserves edits made during an in-flight save", 100);
  } finally {
    await evaluate(cdp, "window.__cfsRestoreFetch?.()");
  }
  await browserClick("#studioSave");
  await browserWait(`document.querySelector('#studioRevision')?.textContent.startsWith('Revision 4 ·') && document.querySelector('#studioNotice')?.textContent.includes('Entwurf gespeichert') && document.querySelector('#studioCanvas')?.innerText.includes(${JSON.stringify(studioTextV3)})`, "Website Studio resaves edits preserved during the prior request");
  await evaluate(cdp, "window.prompt = () => '2'; true");
  await browserClick("#studioVersions");
  await browserWait(`document.querySelector('#studioRevision')?.textContent.startsWith('Revision 5 ·') && document.querySelector('#studioNotice')?.textContent.includes('Revision 2') && document.querySelector('#studioCanvas')?.innerText.includes(${JSON.stringify(studioTextV1)})`, "Website Studio version 2 restored as revision 5");
  const restoredText = await evaluate(cdp, "document.querySelector('#studioCanvas')?.innerText || ''");
  assert(restoredText.includes(studioTextV1), "Website Studio version restore did not restore the earlier text");
  await browserNavigate("/pages/website-studio.html");
  await browserWait(`document.querySelector('#studioPageList')?.innerText.includes(${JSON.stringify(studioTitle)})`, "Website Studio persisted page after reload");
  await evaluate(cdp, `(() => { const button = [...document.querySelectorAll('#studioPageList button[data-page-id]')].find(item => item.innerText.includes(${JSON.stringify(studioTitle)})); if (!button) throw new Error('Persisted Website Studio page was not selectable'); button.click(); return true; })()`);
  await browserWait(`document.querySelector('#studioRevision')?.textContent.startsWith('Revision 5 ·') && document.querySelector('#studioCanvas')?.innerText.includes(${JSON.stringify(studioTextV1)})`, "Website Studio persisted revision 5 after reload");
  const persistedStudioText = await evaluate(cdp, "document.querySelector('#studioCanvas')?.innerText || ''");
  assert(persistedStudioText.includes(studioTextV1), "Website Studio text was not persisted after reload");
  const designTitle = `Browser Design ${randomUUID().slice(0, 8)}`;
  await browserSetValue("#studioHeaderTitle", designTitle);
  await browserClick("#studioDesignSave");
  await browserWait("document.querySelector('#studioNotice')?.textContent.includes('Globaler Designentwurf gespeichert')", "Website Studio global design save");
  await browserNavigate("/pages/website-studio.html");
  await browserWait(`document.querySelector('#studioHeaderTitle')?.value === ${JSON.stringify(designTitle)}`, "Website Studio global design persistence");
  await browserClick("#studioDesignRestore");
  await browserWait("document.querySelector('#studioHeaderTitle')?.value === 'cfs_zockt' && document.querySelector('#studioNotice')?.textContent.includes('Ursprüngliches CFS-Design als neuer lokaler Entwurf gespeichert')", "Website Studio original design restore committed");
  functionalFlows.website_studio = { created_page: true, edited_text: true, autosave_race_preserves_latest_edit: true, saved_after_reload: true, restored_version: true, saved_global_design: true, restored_original_design: true, published: false };

  const productKey = `browser-shop-${randomUUID().slice(0, 8)}`;
  const productTitle = `Browser Shop Draft ${randomUUID().slice(0, 8)}`;
  await browserNavigate("/pages/shop-admin.html");
  await browserWait("Boolean(document.querySelector('#shopProductForm') && document.querySelector('#shopVariantAdd'))", "Shop administration controls");
  await browserSetValue("#shopProductForm [name=product_key_input]", productKey);
  await browserSetValue("#shopProductForm [name=title]", productTitle);
  await browserSetValue("#shopProductForm [name=description]", "Isolierter Browser-Testentwurf.");
  await browserSetValue("#shopProductForm [name=categories]", "Browser-Test, Entwurf");
  await browserClick("#shopVariantAdd");
  await browserWait("Boolean(document.querySelector('#shopVariantRows .shop-variant-row'))", "Shop variant row");
  await browserSetValue("#shopVariantRows [data-variant-key]", "standard");
  await browserSetValue("#shopVariantRows [data-variant-label]", "Standard");
  await browserClick("#shopProductForm button[type=submit]");
  await browserWait(`document.querySelector('#shopProductList')?.innerText.includes(${JSON.stringify(productTitle)})`, "Shop product draft persistence");
  functionalFlows.shops = { shared_catalog: true, created_draft: true, categories: true, variants: true, published: false, commerce: false, billing: false };

  // Exercise the remaining creator-tool persistence and local signed-output
  // flows against the same disposable database. No provider publication is
  // performed; all created rows disappear with the isolated database.
  const toolPages = ["/pages/audio-studio.html", "/pages/cut-studio.html", "/pages/widget-studio.html", "/pages/scene-studio.html", "/pages/stream-maker.html", "/pages/universal-builder.html", "/pages/games.html"];
  for (const toolPath of toolPages) {
    await browserNavigate(toolPath);
    await browserWait("document.readyState === 'interactive' || document.readyState === 'complete'", `${toolPath} load`);
  }
  await cdp.call("Network.setCookie", { url: base, name: "cfs_session", value: accounts.creator.cookie.slice("cfs_session=".length), domain: "127.0.0.1", path: "/", secure: false, httpOnly: true, sameSite: "Lax" });
  const mixerSample = Float32Array.from({ length: 4800 }, (_, index) => Math.sin(index * Math.PI * 2 * 220 / 48000) * 0.6);
  const mixerFixture = { numberOfChannels: 1, sampleRate: 48000, length: mixerSample.length, duration: mixerSample.length / 48000, getChannelData: () => mixerSample };
  const mixerFixturePath = join(isolatedUploadRoot, "mixdown-source.wav");
  await writeFile(mixerFixturePath, Buffer.from(audioMixerCore.encodeWav(audioMixerCore.mixTracks([{ buffer: mixerFixture }]))));
  await browserNavigate("/pages/audio-studio.html");
  if (browserEngine === "native") {
    await nativeBrowser.page.locator("#mixVoiceFile").setInputFiles(mixerFixturePath);
  } else {
    const audioDocument = await cdp.call("DOM.getDocument", { depth: 0 });
    const audioInput = await cdp.call("DOM.querySelector", { nodeId: audioDocument.root.nodeId, selector: "#mixVoiceFile" });
    assert(audioInput.nodeId, "Audio mixdown file input must exist");
    await cdp.call("DOM.setFileInputFiles", { nodeId: audioInput.nodeId, files: [mixerFixturePath] });
  }
  await browserWait("document.querySelector('[data-audio-track=voice] [data-track-name]')?.textContent.includes('mixdown-source.wav') && document.querySelector('#mixSaveToLibrary')?.disabled === false", "Audio Studio local mixdown fixture loaded");
  await browserClick("#mixSaveToLibrary");
  await browserWait("document.querySelector('#mixStatus')?.textContent.includes('in deiner Creator-Mediathek gespeichert') && document.querySelector('#mixOpenCut')?.hidden === false", "Audio mix saved to the real isolated creator library");
  const cutHandoffUrl = await evaluate(cdp, "document.querySelector('#mixOpenCut')?.href || ''");
  const mixAssetId = new URL(cutHandoffUrl).searchParams.get("audio_asset");
  assert.match(mixAssetId || "", /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  const creatorAssets = await request("GET", "/api/creator/widget-studio/assets", { cookie: accounts.creator.cookie });
  assert.equal(creatorAssets.status, 200);
  const savedMixAsset = creatorAssets.data.assets.find(asset => asset.id === mixAssetId);
  assert(savedMixAsset && savedMixAsset.media_type === "audio" && savedMixAsset.name === "cfs_zockt-audio-mix.wav");
  const savedMixDownload = await request("GET", savedMixAsset.url, { cookie: accounts.creator.cookie });
  assert.equal(savedMixDownload.status, 200, "saved mix must remain downloadable from the isolated account media library");
  const cutUrl = new URL(cutHandoffUrl);
  await browserNavigate(cutUrl.pathname + cutUrl.search);
  await browserWait(`document.querySelector('#cutMusicAsset')?.value === ${JSON.stringify(mixAssetId)} && document.querySelector('#cutMusicEnabled')?.value === 'true'`, "saved Audio Studio mix selected in Cut Studio");
  functionalFlows.audio_mixdown_library = { local_mix_created: true, saved_to_account_media_library: true, download_verified: true, cut_studio_handoff: true };
  const audioPreset = { preset_name: `Browser Audio ${randomUUID().slice(0, 8)}`, master: 80, voice: 85, game: 65, soundboard: 70 };
  const audioSaved = await request("PUT", "/api/creator/modules/audio_studio/state", { cookie: accounts.creator.cookie, body: { expected_version: null, state: audioPreset } });
  assert.equal(audioSaved.status, 200, JSON.stringify(audioSaved.data));
  const audioReloaded = await request("GET", "/api/creator/modules/audio_studio/state", { cookie: accounts.creator.cookie });
  assert.equal(audioReloaded.status, 200);
  assert.equal(audioReloaded.data.state.preset_name, audioPreset.preset_name);
  const cutCreated = await request("POST", "/api/creator/cut-studio/projects", { cookie: accounts.creator.cookie, body: { title: `Browser Cut ${randomUUID().slice(0, 8)}`, format: "vertical", source_kind: "audio-handoff" } });
  assert.equal(cutCreated.status, 201, JSON.stringify(cutCreated.data));
  const cutId = cutCreated.data.project.id;
  const clipCreated = await request("POST", `/api/creator/cut-studio/projects/${cutId}/clips`, { cookie: accounts.creator.cookie, body: { label: "Audio-Handoff", source_name: audioPreset.preset_name, in_ms: 0, out_ms: 1000, audio_asset: true } });
  assert.equal(clipCreated.status, 201, JSON.stringify(clipCreated.data));
  const cutReloaded = await request("GET", `/api/creator/cut-studio/projects/${cutId}`, { cookie: accounts.creator.cookie });
  assert.equal(cutReloaded.status, 200);
  assert.equal(cutReloaded.data.clips.length, 1);
  const cutRaceTitle = `Cut Save Race ${randomUUID().slice(0, 8)}`;
  const cutRaceFinalTitle = `${cutRaceTitle} latest`;
  await browserNavigate(`/pages/cut-studio.html?project=${encodeURIComponent(cutId)}`);
  await browserWait(`document.querySelector('#cutTitle')?.value === ${JSON.stringify(cutReloaded.data.project.title)} && document.querySelector('#cutClipList [data-field="label"]')`, "Cut Studio project and handoff clip open in the editor");
  await browserSetValue("#cutTitle", cutRaceTitle);
  await evaluate(cdp, `(() => { const original=window.fetch.bind(window);let delayed=false;window.__cfsRestoreFetch=()=>{window.fetch=original;delete window.__cfsRestoreFetch};window.fetch=async(input,init={})=>{const url=String(typeof input==='string'?input:input.url||'');if(!delayed&&url.includes(${JSON.stringify(`/api/creator/cut-studio/projects/${cutId}/save`)})){delayed=true;await new Promise(resolve=>setTimeout(resolve,900));}return original(input,init)};return true})()`);
  try {
    await browserClick("#saveCutProject");
    await browserWait("document.querySelector('#cutSaveState')?.textContent === 'Wird gespeichert …'", "Cut Studio combined project/clip save starts");
    await browserSetValue("#cutTitle", cutRaceFinalTitle);
    await browserWait("document.querySelector('#cutSaveState')?.textContent.includes('Änderungen nicht gespeichert') && document.querySelector('#cutTitle')?.value === " + JSON.stringify(cutRaceFinalTitle), "Cut Studio keeps later edits visible after the first commit", 100);
  } finally {
    await evaluate(cdp, "window.__cfsRestoreFetch?.()");
  }
  await browserClick("#saveCutProject");
  await browserWait("document.querySelector('#cutSaveState')?.hidden === true", "Cut Studio saves the later project edits on the next explicit save");
  const cutRacePersisted = await request("GET", `/api/creator/cut-studio/projects/${cutId}`, { cookie: accounts.creator.cookie });
  assert.equal(cutRacePersisted.status, 200);
  assert.equal(cutRacePersisted.data.project.title, cutRaceFinalTitle, "Cut Studio must persist the latest edit rather than the in-flight response snapshot");
  functionalFlows.cut_studio_save_race = { keeps_later_edits_visible: true, explicit_resave_persists_latest: true };

  const widgetCreated = await request("POST", "/api/creator/widget-studio/widgets", { cookie: accounts.creator.cookie, body: { widget_type: "obs_overlay", template_key: "blank", name: `Browser Widget ${randomUUID().slice(0, 8)}` } });
  assert.equal(widgetCreated.status, 201, JSON.stringify(widgetCreated.data));
  const widget = widgetCreated.data.widget;
  const widgetDraft = await request("PUT", `/api/creator/widget-studio/widgets/${widget.id}/draft`, { cookie: accounts.creator.cookie, body: { name: widget.name, expected_version: widget.version, config: { ...widget.draft_config, elements: [{ type: "text", position: { x: 10, y: 10 }, size: { width: 320, height: 80 }, data: { text: "Browser Widget" } }] } } });
  assert.equal(widgetDraft.status, 200, JSON.stringify(widgetDraft.data));
  const widgetPublished = await request("POST", `/api/creator/widget-studio/widgets/${widget.id}/publish`, { cookie: accounts.creator.cookie, body: { expected_version: widgetDraft.data.widget.version } });
  assert.equal(widgetPublished.status, 200, JSON.stringify(widgetPublished.data));
  const publicWidget = await request("GET", `/api/public/widgets/${widget.id}`);
  assert.equal(publicWidget.status, 200);

  await browserNavigate("/pages/widget-studio.html?platform=obs&open=create&quick=manual");
  await browserWait("document.querySelector('#wsWidgetTypeGrid [data-widget-type=manual_counter]') && document.querySelector('#wsCreateWidget')", "Widget Studio manual create view renders without missing-container errors", 120, "(() => ({ href: location.href, view: document.body.dataset.wsView, createHidden: [...document.querySelectorAll('[data-view]')].find(node => node.dataset.view === 'create')?.hidden, typeGrid: document.querySelector('#wsWidgetTypeGrid')?.innerText?.slice(0, 500), manualType: !!document.querySelector('#wsWidgetTypeGrid [data-widget-type=manual_counter]'), createButton: !!document.querySelector('#wsCreateWidget'), message: document.querySelector('#wsMessage')?.textContent }))()");
  await browserWait("document.querySelector('#wsCreateWidget')?.disabled === false", "Widget Studio enables creation for an available manual counter");
  await browserClick("#wsCreateWidget");
  await browserWait("document.querySelector('#wsManualCounterControl')?.hidden === false && document.querySelector('[data-manual-counter=\"5\"]')", "manual counter editor opens", 120, "(() => ({ href: location.href, view: document.body.dataset.wsView, message: document.querySelector('#wsMessage')?.textContent, messageHidden: document.querySelector('#wsMessage')?.hidden, manualControlHidden: document.querySelector('#wsManualCounterControl')?.hidden, widgetName: document.querySelector('#wsWidgetName')?.value, saveState: document.querySelector('#wsSaveState')?.textContent, createDisabled: document.querySelector('#wsCreateWidget')?.disabled }))()");
  await browserClick('[data-manual-counter="5"]');
  await browserWait("document.querySelector('#wsManualCounterValue')?.textContent === '5'", "manual counter UI persists +5 action");
  const initialManualWidgetName = await evaluate(cdp, "document.querySelector('#wsWidgetName')?.value || ''");
  let manualWidgetList = await request("GET", "/api/creator/widget-studio/widgets", { cookie: accounts.creator.cookie });
  assert.equal(manualWidgetList.status, 200);
  let manualWidget = manualWidgetList.data.widgets.find(item => item.name === initialManualWidgetName);
  assert(manualWidget, "The widget created from its actual editor is stored under the signed-in creator");
  assert.equal(manualWidget.draft_config.settings.manualValue, 5);
  const queuedSaveName = `Queued autosave ${randomUUID().slice(0, 8)}`;
  const finalQueuedSaveName = `${queuedSaveName} final`;
  await evaluate(cdp, `(() => { const original=window.fetch.bind(window); let delayed=false; window.__cfsRestoreFetch=()=>{window.fetch=original;delete window.__cfsRestoreFetch}; window.fetch=async (input,init={})=>{const url=String(typeof input==='string'?input:input.url||'');if(!delayed&&url.includes(${JSON.stringify(`/api/creator/widget-studio/widgets/${manualWidget.id}/draft`)})){delayed=true;await new Promise(resolve=>setTimeout(resolve,1000));}return original(input,init)};return true})()`);
  try {
    await browserSetValue("#wsWidgetName", queuedSaveName);
    await browserWait("document.querySelector('#wsSaveState')?.textContent === 'Speichert…'", "Widget Studio autosave request starts");
    await browserSetValue("#wsWidgetName", finalQueuedSaveName);
    await browserWait("document.querySelector('#wsSaveState')?.textContent === 'Gespeichert' && document.querySelector('#wsWidgetName')?.value === " + JSON.stringify(finalQueuedSaveName), "Widget Studio queues edits made during an in-flight save", 100);
  } finally {
    await evaluate(cdp, "window.__cfsRestoreFetch?.()");
  }
  manualWidgetList = await request("GET", "/api/creator/widget-studio/widgets", { cookie: accounts.creator.cookie });
  assert.equal(manualWidgetList.status, 200);
  const persistedQueuedWidget = manualWidgetList.data.widgets.find(item => item.id === manualWidget.id);
  assert.equal(persistedQueuedWidget.name, finalQueuedSaveName, "Edits made during an in-flight autosave are serialized and persist as the latest revision");
  manualWidget = persistedQueuedWidget;
  const manualWidgetPublished = await request("POST", `/api/creator/widget-studio/widgets/${manualWidget.id}/publish`, {
    cookie: accounts.creator.cookie, body: { expected_version: manualWidget.version }
  });
  assert.equal(manualWidgetPublished.status, 200, JSON.stringify(manualWidgetPublished.data));
  const manualWidgetAdjusted = await request("POST", `/api/creator/widget-studio/widgets/${manualWidget.id}/control`, {
    cookie: accounts.creator.cookie, body: { action: "increment", amount: 1, expected_version: manualWidgetPublished.data.widget.version }
  });
  assert.equal(manualWidgetAdjusted.status, 200, JSON.stringify(manualWidgetAdjusted.data));
  assert.equal(manualWidgetAdjusted.data.widget.published_config.settings.manualValue, 6);
  assert.equal((await request("GET", `/api/public/widgets/${manualWidget.id}`)).data.widget.config.settings.manualValue, 6);
  assert.equal((await request("POST", `/api/creator/widget-studio/widgets/${manualWidget.id}/control`, {
    cookie: accounts.secondCreator.cookie, body: { action: "increment", amount: 1, expected_version: manualWidgetAdjusted.data.widget.version }
  })).status, 404, "Counter controls remain scoped to their creator account");
  assert.equal((await request("POST", `/api/creator/widget-studio/widgets/${manualWidget.id}/control`, {
    cookie: accounts.creator.cookie, body: { action: "increment", amount: 1, expected_version: manualWidgetPublished.data.widget.version }
  })).status, 409, "Counter controls reject an outdated revision");
  const manualWidgetReset = await request("POST", `/api/creator/widget-studio/widgets/${manualWidget.id}/control`, {
    cookie: accounts.creator.cookie, body: { action: "reset", expected_version: manualWidgetAdjusted.data.widget.version }
  });
  assert.equal(manualWidgetReset.status, 200);
  assert.equal(manualWidgetReset.data.widget.published_config.settings.manualValue, 0);
  assert.equal((await request("POST", `/api/creator/widget-studio/widgets/${manualWidget.id}/control`, {
    cookie: accounts.creator.cookie, body: { action: "increment", amount: -1, expected_version: manualWidgetReset.data.widget.version }
  })).status, 400, "Manual counter cannot decrease below zero");
  await browserNavigate(`/pages/widget-studio.html?widget=${encodeURIComponent(manualWidget.id)}`);
  await browserWait("document.querySelector('#wsManualCounterValue')?.textContent === '0'", "manual counter reset survives page reload and matches published state");
  functionalFlows.widget_studio_manual_counter = { create_view: true, autosave_race_preserves_latest_edit: true, authenticated_persisted_control: true, published_value_update: true, reset: true, lower_bound: true, revision_conflict: true, account_isolation: true, reload_preserves_value: true };
  const sceneCreated = await request("POST", "/api/creator/widget-studio/scenes", { cookie: accounts.creator.cookie, body: { name: `Browser Scene ${randomUUID().slice(0, 8)}`, profile: "landscape", config: { profile: "landscape", canvas: { width: 1920, height: 1080, background: "#020711" }, items: [{ id: "browser-widget", widget_id: widget.id, x: 0, y: 0, scale: 1, visible: true }] } } });
  assert.equal(sceneCreated.status, 201, JSON.stringify(sceneCreated.data));
  const scene = sceneCreated.data.scene;
  const scenePublished = await request("POST", `/api/creator/widget-studio/scenes/${scene.id}/publish`, { cookie: accounts.creator.cookie, body: { expected_version: scene.version } });
  assert.equal(scenePublished.status, 200, JSON.stringify(scenePublished.data));
  const publicScene = await request("GET", `/api/public/scenes/${scene.id}`);
  assert.equal(publicScene.status, 200);

  await cdp.call("Network.setCookie", { url: base, name: "cfs_session", value: accounts.creator.cookie.slice("cfs_session=".length), domain: "127.0.0.1", path: "/", secure: false, httpOnly: true, sameSite: "Lax" });
  await browserNavigate("/pages/scene-studio.html");
  await browserWait("Boolean(document.querySelector('[data-scene=\"" + scene.id + "\"]'))", "published source scene appears in Scene Studio");
  await browserClick("[data-scene=\"" + scene.id + "\"]");
  await browserWait("document.querySelector('#sceneName')?.value === " + JSON.stringify(scene.name), "source scene opens in editor");
  assert.equal(await evaluate(cdp, "document.querySelector('#duplicateScene')?.disabled"), false, "Duplicate action is enabled for a selected scene");
  await browserClick("#duplicateScene");
  await browserWait("document.querySelector('#sceneName')?.value.startsWith(" + JSON.stringify("Kopie von " + scene.name) + ")", "scene duplication completes in the editor");
  const duplicateUi = await evaluate(cdp, "({name:document.querySelector('#sceneName')?.value,status:document.querySelector('#sceneStatus')?.textContent,activeId:document.querySelector('.scene-list-item.active')?.dataset.scene})");
  assert.notEqual(duplicateUi.activeId, scene.id, "Duplicate receives a distinct scene id");
  assert.match(duplicateUi.status, /DRAFT/i, "Duplicate remains unpublished");
  const ownerScenes = await request("GET", "/api/creator/widget-studio/scenes", { cookie: accounts.creator.cookie });
  assert.equal(ownerScenes.status, 200, JSON.stringify(ownerScenes.data));
  const duplicateRecord = ownerScenes.data.scenes.find(item => String(item.id) === String(duplicateUi.activeId));
  assert(duplicateRecord, "Owner can retrieve the saved duplicate");
  assert.equal(duplicateRecord.status, "draft");
  assert.deepEqual(duplicateRecord.draft_config.items.map(({ id, ...item }) => item), scene.draft_config.items.map(({ id, ...item }) => item), "Copied scene settings remain intact");
  assert.equal(new Set(duplicateRecord.draft_config.items.map(item => item.id)).size, duplicateRecord.draft_config.items.length, "Duplicate item ids are unique");
  assert(duplicateRecord.draft_config.items.every(item => item.id !== "browser-widget"), "Duplicate items receive new ids");
  assert.equal((await request("GET", `/api/public/scenes/${duplicateRecord.id}`)).status, 404, "Unpublished duplicate is not public");
  const otherScenes = await request("GET", "/api/creator/widget-studio/scenes", { cookie: accounts.secondCreator.cookie });
  assert.equal(otherScenes.status, 200, JSON.stringify(otherScenes.data));
  assert(!otherScenes.data.scenes.some(item => String(item.id) === String(duplicateRecord.id)), "A different creator cannot list the duplicate");
  const originalPublicSceneAfterDuplicate = await request("GET", `/api/public/scenes/${scene.id}`);
  assert.equal(originalPublicSceneAfterDuplicate.status, 200);
  assert.deepEqual(originalPublicSceneAfterDuplicate.data, publicScene.data, "Duplicating does not change the original published scene");
  await browserNavigate("/pages/scene-studio.html");
  await browserWait("Boolean(document.querySelector('[data-scene=\"" + duplicateRecord.id + "\"]'))", "saved duplicate returns after page reload");
  await browserClick("[data-scene=\"" + duplicateRecord.id + "\"]");
  await browserWait("document.querySelector('#sceneName')?.value === " + JSON.stringify(duplicateRecord.name), "saved duplicate reopens");
  assert.match(await evaluate(cdp, "document.querySelector('#sceneStatus')?.textContent||''"), /DRAFT/i, "Reopened duplicate is still a private draft");
  assert.equal((await request("GET", `/api/public/scenes/${scene.id}`)).status, 200, "Source public scene remains available after reopening the draft");
  functionalFlows.scene_duplication = { ui_duplicate: true, deep_copy_and_fresh_layer_ids: true, remains_unpublished_after_reload: true, owner_persistence: true, other_account_isolation: true, original_public_output_unchanged: true };

  const groupSceneCreated = await request("POST", "/api/creator/widget-studio/scenes", { cookie: accounts.creator.cookie, body: { name: "Browser Group Scene " + randomUUID().slice(0, 8), profile: "landscape", config: { profile: "landscape", canvas: { width: 1920, height: 1080, background: "transparent" }, items: [{ id: "group-left", widget_id: widget.id, x: 100, y: 100, scale: 1, visible: true }, { id: "group-right", widget_id: widget.id, x: 240, y: 160, scale: 1, visible: true }] } } });
  assert.equal(groupSceneCreated.status, 201, JSON.stringify(groupSceneCreated.data));
  const groupScene = groupSceneCreated.data.scene;
  await browserNavigate("/pages/scene-studio.html");
  await browserWait("Boolean(document.querySelector('[data-scene=\"" + groupScene.id + "\"]'))", "group test scene appears");
  await browserClick("[data-scene=\"" + groupScene.id + "\"]");
  await browserWait("document.querySelector('#sceneName')?.value === " + JSON.stringify(groupScene.name), "group test scene opens");
  await browserClick("[data-r55-select=\"group-left\"]");
  await evaluate(cdp, "(() => { const button=document.querySelector('[data-r55-select=\"group-right\"]'); if(!button) throw new Error('Missing second scene layer'); button.dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true})); return true; })()");
  assert.equal(await evaluate(cdp, "document.querySelector('#sceneGroupSelected')?.disabled"), false, "Shift selection enables grouping");
  await browserClick("#sceneGroupSelected");
  await browserClick("[data-scene-align=\"x:start\"]");
  await evaluate(cdp, "document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
  await browserClick("#sceneLockSelected");
  await browserClick("#saveScene");
  await browserWait("document.querySelector('#sceneUnsavedStatus')?.hidden === true", "group transforms save");
  let groupedScenes = await request("GET", "/api/creator/widget-studio/scenes", { cookie: accounts.creator.cookie });
  let persistedGroupScene = groupedScenes.data.scenes.find(item => String(item.id) === String(groupScene.id));
  assert(persistedGroupScene, "Grouped scene remains owned by creator");
  let groupedItems = persistedGroupScene.draft_config.items;
  assert(groupedItems.every(item => item.group_id && item.group_id === groupedItems[0].group_id), "Both selected layers persist in the same group");
  assert.deepEqual(groupedItems.map(item => item.x), [101, 101], "Group alignment and joint keyboard movement persist for both layers");
  assert(groupedItems.every(item => item.locked === true), "Locking applies to the whole selection");
  await browserClick("#sceneUnlockSelected");
  await browserClick("#saveScene");
  await browserWait("document.querySelector('#sceneUnsavedStatus')?.hidden === true", "unlock state saves");
  await browserNavigate("/pages/scene-studio.html");
  await browserClick("[data-scene=\"" + groupScene.id + "\"]");
  await browserWait("document.querySelector('#sceneName')?.value === " + JSON.stringify(groupScene.name), "saved grouped scene reopens");
  groupedScenes = await request("GET", "/api/creator/widget-studio/scenes", { cookie: accounts.creator.cookie });
  persistedGroupScene = groupedScenes.data.scenes.find(item => String(item.id) === String(groupScene.id));
  assert(persistedGroupScene.draft_config.items.every(item => item.locked === false), "Unlock state persists after reopening");
  await browserClick("[data-r55-select=\"group-left\"]");
  await browserClick("#sceneUngroupSelected");
  await browserClick("#saveScene");
  await browserWait("document.querySelector('#sceneUnsavedStatus')?.hidden === true", "ungroup state saves");
  groupedScenes = await request("GET", "/api/creator/widget-studio/scenes", { cookie: accounts.creator.cookie });
  persistedGroupScene = groupedScenes.data.scenes.find(item => String(item.id) === String(groupScene.id));
  assert(persistedGroupScene.draft_config.items.every(item => !item.group_id), "Ungrouping persists for all group members");
  assert.equal((await request("GET", "/api/public/scenes/" + groupScene.id)).status, 404, "Group editor keeps the draft private");
  functionalFlows.scene_groups = { ui_multi_select: true, grouping: true, align: true, joint_move: true, lock_unlock: true, save_reopen: true, ungroup: true, draft_private: true };

  const uiMakerName = `Browser Maker UI ${randomUUID().slice(0, 8)}`;
  await browserNavigate("/pages/stream-maker.html");
  await browserWait("document.querySelector('#name') && document.querySelector('#save')", "Stream Maker editor and save action load");
  await browserSetValue("#name", uiMakerName);
  await browserClick("#save");
  await browserWait("document.querySelector('#saveState')?.textContent === 'Gespeichert'", "Stream Maker first bundle save reports success");
  let uiMakerList = await request("GET", "/api/creator/stream-maker", { cookie: accounts.creator.cookie });
  assert.equal(uiMakerList.status, 200);
  const uiMakerBundle = uiMakerList.data.bundles.find(bundle => bundle.config.name === uiMakerName);
  assert(uiMakerBundle, "Stream Maker first-save flow created a persistent account bundle");
  await browserNavigate("/pages/stream-maker.html");
  await browserWait(`Boolean(document.querySelector('[data-open="${uiMakerBundle.id}"]'))`, "first saved Stream Maker bundle appears after reload");
  await browserClick(`[data-open="${uiMakerBundle.id}"]`);
  await browserWait(`document.querySelector('#name')?.value === ${JSON.stringify(uiMakerName)}`, "first saved Stream Maker bundle reopens");
  await browserSetValue("#subtitle", "Nach dem Reload weiterbearbeitet");
  await browserClick("#save");
  await browserWait("document.querySelector('#saveState')?.textContent === 'Gespeichert'", "reopened Stream Maker bundle saves a second revision");
  uiMakerList = await request("GET", "/api/creator/stream-maker", { cookie: accounts.creator.cookie });
  const updatedUiMaker = uiMakerList.data.bundles.find(bundle => bundle.id === uiMakerBundle.id);
  assert(updatedUiMaker.config.elements.some(element => element.subtitle === "Nach dem Reload weiterbearbeitet"),
    "A reopened Stream Maker bundle persists subsequent edits");
  functionalFlows.stream_maker_first_save = { create: true, saved_server_side: true, reload_reopen: true, edit_and_resave: true };

  const makerConfig = { name: `Browser Maker ${randomUUID().slice(0, 8)}`, design: "aurora", library_design: "blitze", library_color: "gold", theme: { libraryScale: 125, libraryX: 38, libraryY: 62, libraryLocked: true }, elements: [{ id: "browser-countdown", template: "countdown", label: "Browser Countdown", text: "Browser Countdown", subtitle: "Isolierter Test", width: 960, height: 320, box: { x: 10, y: 28, w: 80, h: 48 }, cutout: { x: 3, y: 4, w: 94, h: 87 }, runtime: { running: false, anchor: 0, elapsed: 0, alertUntil: 0 } }] };
  const makerSaved = await request("POST", "/api/creator/stream-maker", { cookie: accounts.creator.cookie, body: { config: makerConfig } });
  assert.equal(makerSaved.status, 201, JSON.stringify(makerSaved.data));
  assert.equal(makerSaved.data.bundle.config.library_design, "blitze");
  assert.equal(makerSaved.data.bundle.config.library_color, "gold");
  assert.deepEqual(Object.fromEntries(Object.keys(makerConfig.theme).map(key => [key, makerSaved.data.bundle.config.theme[key]])), makerConfig.theme, "the selected CFS variant and crop/lock settings persist alongside default theme settings");
  const makerToken = makerSaved.data.bundle.public_token;
  const publicMaker = await request("GET", `/api/public/stream-maker/${encodeURIComponent(makerToken)}`);
  assert.equal(publicMaker.status, 200);
  assert.equal(publicMaker.data.config.elements.length, 1);

  await browserNavigate("/pages/stream-maker.html");
  await browserWait("Boolean(document.querySelector('[data-copy-bundle=\"" + makerSaved.data.bundle.id + "\"]'))", "saved Stream Maker bundle appears");
  await browserClick("[data-copy-bundle=\"" + makerSaved.data.bundle.id + "\"]");
  await browserWait("document.querySelector('#saveState')?.textContent === \"Gespeichert\"", "private Stream Maker copy saves");
  const makerBundles = await request("GET", "/api/creator/stream-maker", { cookie: accounts.creator.cookie });
  assert.equal(makerBundles.status, 200, JSON.stringify(makerBundles.data));
  const makerCopy = makerBundles.data.bundles.find(bundle => bundle.config.name.startsWith("Kopie von " + makerSaved.data.bundle.config.name));
  assert(makerCopy, "Copied Stream Maker bundle is persisted");
  assert.notEqual(makerCopy.id, makerSaved.data.bundle.id, "Copy receives a new bundle identity");
  assert.equal(makerCopy.published, false, "Saved copy remains private");
  assert.deepEqual(makerCopy.config.elements, makerSaved.data.bundle.config.elements, "Copy preserves the original design elements");
  assert.equal(makerCopy.config.library_color, "gold", "copy retains the selected CFS color variant");
  assert.deepEqual(Object.fromEntries(Object.keys(makerConfig.theme).map(key => [key, makerCopy.config.theme[key]])), makerConfig.theme, "copy retains CFS background crop/lock settings alongside default theme settings");
  const originalMakerAfterCopy = await request("GET", "/api/public/stream-maker/" + encodeURIComponent(makerToken));
  assert.deepEqual(originalMakerAfterCopy.data, publicMaker.data, "Copying leaves original public bundle output unchanged");
  await browserNavigate("/pages/stream-maker.html");
  await browserWait("Boolean(document.querySelector('[data-open=\"" + makerCopy.id + "\"]'))", "saved copy returns after page reload");
  await browserClick("[data-open=\"" + makerCopy.id + "\"]");
  await browserWait("document.querySelector('#name')?.value === " + JSON.stringify(makerCopy.config.name), "saved Stream Maker copy reopens");
  functionalFlows.stream_maker_copy = { ui_copy: true, persistent_private_bundle: true, elements_preserved: true, reopen_after_reload: true, original_public_output_unchanged: true };

  const builderConfig = { design_key: "blitze", platforms: ["obs"], elements: [{ id: "browser-text", type: "text", platform: "obs", position: { x: 0, y: 0 }, size: { width: 320, height: 80 }, source_url: "/assets/img/brand/cfs-zockt-mark-clean.png" }], settings: { cfs_design_id: "blitze", cfs_design_color: "gold", cfs_background_scale: 125, cfs_background_x: 38, cfs_background_y: 62, cfs_background_locked: true } };
  const bundleSaved = await request("POST", "/api/creator/universal-builder/bundles", { cookie: accounts.creator.cookie, body: { name: `Browser Bundle ${randomUUID().slice(0, 8)}`, config: builderConfig } });
  assert.equal(bundleSaved.status, 201, JSON.stringify(bundleSaved.data));
  assert.deepEqual(bundleSaved.data.bundle.settings, builderConfig.settings, "Universal Builder persists selected variant and crop/lock settings");
  const builderReload = await request("GET", "/api/creator/universal-builder", { cookie: accounts.creator.cookie });
  assert.equal(builderReload.status, 200);
  assert.deepEqual(builderReload.data.bundles.find(row => row.id === bundleSaved.data.bundle.id)?.settings, builderConfig.settings, "Universal Builder restores selected variant after reload");
  const anonymousBuilder = await request("GET", "/api/creator/universal-builder");
  assert.equal(anonymousBuilder.status, 401, "Universal Builder personal templates require an authenticated account");
  const templateName = `Browser Template ${randomUUID().slice(0, 8)}`;
  const personalTemplate = await request("POST", "/api/creator/universal-builder/templates", {
    cookie: accounts.creator.cookie,
    body: { name: templateName, category: "overlay", config: builderConfig }
  });
  assert.equal(personalTemplate.status, 201, JSON.stringify(personalTemplate.data));
  const template = personalTemplate.data.template;
  assert.equal(template.type, "universal_template");
  assert.equal(template.category, "overlay");
  assert.deepEqual(template.settings, builderConfig.settings, "Personal template persists the selected CFS variant and crop settings");
  const templateReload = await request("GET", "/api/creator/universal-builder", { cookie: accounts.creator.cookie });
  assert.equal(templateReload.status, 200);
  assert.deepEqual(templateReload.data.templates.find(row => row.id === template.id)?.elements, builderConfig.elements, "Personal template reload restores saved elements");
  const otherCreatorBuilder = await request("GET", "/api/creator/universal-builder", { cookie: accounts.secondCreator.cookie });
  assert.equal(otherCreatorBuilder.status, 200);
  assert.equal(otherCreatorBuilder.data.templates.some(row => row.id === template.id), false, "Another creator cannot list a private personal template");
  const otherCreatorRename = await request("PATCH", `/api/creator/universal-builder/templates/${encodeURIComponent(template.id)}`, {
    cookie: accounts.secondCreator.cookie,
    body: { name: "Must stay private", category: "custom", version: template.version }
  });
  assert.equal(otherCreatorRename.status, 404, "Another creator cannot rename a private personal template");
  const renamedTemplate = await request("PATCH", `/api/creator/universal-builder/templates/${encodeURIComponent(template.id)}`, {
    cookie: accounts.creator.cookie,
    body: { name: `${templateName} Renamed`, category: "social", version: template.version }
  });
  assert.equal(renamedTemplate.status, 200, JSON.stringify(renamedTemplate.data));
  assert.equal(renamedTemplate.data.template.version, template.version + 1, "Rename advances the optimistic version");
  assert.equal(renamedTemplate.data.template.category, "social");
  const staleTemplateRename = await request("PATCH", `/api/creator/universal-builder/templates/${encodeURIComponent(template.id)}`, {
    cookie: accounts.creator.cookie,
    body: { name: "Stale write", category: "custom", version: template.version }
  });
  assert.equal(staleTemplateRename.status, 409, "Stale personal-template writes are rejected");
  const reopenedTemplate = await request("GET", "/api/creator/universal-builder", { cookie: accounts.creator.cookie });
  const reopenedRow = reopenedTemplate.data.templates.find(row => row.id === template.id);
  assert.equal(reopenedRow?.name, `${templateName} Renamed`);
  assert.deepEqual(reopenedRow?.settings, builderConfig.settings, "Renamed personal template remains reusable after reload");
  const otherCreatorDelete = await request("DELETE", `/api/creator/universal-builder/templates/${encodeURIComponent(template.id)}`, {
    cookie: accounts.secondCreator.cookie,
    body: { version: renamedTemplate.data.template.version }
  });
  assert.equal(otherCreatorDelete.status, 404, "Another creator cannot delete a private personal template");
  const removedTemplate = await request("DELETE", `/api/creator/universal-builder/templates/${encodeURIComponent(template.id)}`, {
    cookie: accounts.creator.cookie,
    body: { version: renamedTemplate.data.template.version }
  });
  assert.equal(removedTemplate.status, 200, JSON.stringify(removedTemplate.data));
  assert.equal(removedTemplate.data.deleted, true);
  const archivedTemplate = await pool.query("select account_id,status,data->>'type' as type from creator_projects where id=$1", [template.id]);
  assert.equal(archivedTemplate.rows[0]?.account_id, accounts.creator.id, "Archived template retains its original owner");
  assert.equal(archivedTemplate.rows[0]?.status, "archived", "Delete archives the template instead of removing project history");
  assert.equal(archivedTemplate.rows[0]?.type, "universal_template");
  const finalTemplateReload = await request("GET", "/api/creator/universal-builder", { cookie: accounts.creator.cookie });
  assert.equal(finalTemplateReload.data.templates.some(row => row.id === template.id), false, "Archived template is absent from the active personal library");
  const gameStarted = await request("POST", "/api/creator/games/runtime/start", { cookie: accounts.creator.cookie, body: {} });
  assert.equal(gameStarted.status, 200);
  const gameScored = await request("POST", "/api/creator/games/runtime/score", { cookie: accounts.creator.cookie, body: { team: "a", delta: 2 } });
  assert.equal(gameScored.status, 200);
  const gamePublished = await request("POST", "/api/creator/games/runtime/publish", { cookie: accounts.creator.cookie, body: {} });
  assert.equal(gamePublished.status, 200, JSON.stringify(gamePublished.data));
  const gameToken = new URL(base + gamePublished.data.source_url).searchParams.get("game");
  assert(gameToken);
  const publicGame = await request("GET", `/api/public/games/runtime/${encodeURIComponent(gameToken)}`);
  assert.equal(publicGame.status, 200);
  assert(!JSON.stringify(publicGame.data).includes(accounts.creator.id), "Public game output leaked the account identifier");
  const gameRevoked = await request("POST", "/api/creator/games/runtime/revoke", { cookie: accounts.creator.cookie, body: {} });
  assert.equal(gameRevoked.status, 200);
  const revokedGame = await request("GET", `/api/public/games/runtime/${encodeURIComponent(gameToken)}`);
  assert.equal(revokedGame.status, 404);
  functionalFlows.creator_tools = { audio_save_reload: true, audio_to_cut_project: true, cut_persistence: true, widget_saved_published: true, scene_saved_published: true, stream_maker_saved: true, universal_builder_saved: true, universal_builder_personal_templates: true, universal_builder_personal_template_account_isolation: true, game_output_published: true, game_output_public_read: true, game_output_revoked: true, provider_publishing: false };
  const flowRevoked = await request("DELETE", "/api/admin/creator-suite/elevation", { cookie: accounts.admin.cookie });
  assert.equal(flowRevoked.status, 200);
  assert.equal(flowRevoked.data.active, false);
  const accessibilityErrors = results.filter(record => record.missingAlt || record.unlabeledInputs);
  const layoutErrors = results.filter(record => record.overflow);
  await writeFile(join(reportRoot, "authenticated-browser-results.json"), JSON.stringify({ generated_at: new Date().toISOString(), base, accounts: Object.fromEntries(Object.entries(accounts).map(([key, account]) => [key, { email: "[redacted]", display_name: account.display_name, synthetic: true }])), page_count: paths.length, viewports: widths, results, functional_flows: functionalFlows, accessibility_scope: "DOM-level automated checks plus layout/focus/form labels; screen-reader/manual WCAG audit not claimed", error_records: errors, accessibility_errors: accessibilityErrors, layout_overflow_records: layoutErrors, screenshot_errors: screenshotErrors }, null, 2));
  assert.equal(accessibilityErrors.length, 0, `Browser accessibility checks found ${accessibilityErrors.length} records; see report.`);
  assert.equal(layoutErrors.length, 0, `Browser layout checks found ${layoutErrors.length} overflow records; see report.`);
  assert.equal(screenshotErrors.length, 0, `Browser screenshot capture found ${screenshotErrors.length} errors; see report.`);
  cdp.socket.close();
  actualBrowser.kill();
  await pool.end();
  console.log(JSON.stringify({ ok: true, browser_engine: browserEngine, pages: paths.length, viewports: widths.length, authenticated_accounts: ["creator", "admin"], functional_flows: functionalFlows, anonymous_login_screenshots: anonymousLoginScreenshots, screenshots: screenshots.size * 2 + anonymousLoginScreenshots.length, report: join(reportRoot, "authenticated-browser-results.json") }, null, 2));
} finally {
  try { cdp?.socket?.close(); } catch {}
  try { if (actualBrowser?.exitCode === null) await actualBrowser.kill(); } catch {}
  if (server.exitCode === null) server.kill();
  try { await rm(isolatedUploadRoot, { recursive: true, force: true }); } catch {}
  try { await rm(browserProfile, { recursive: true, force: true }); } catch {}
}



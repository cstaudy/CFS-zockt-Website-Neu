import assert from "node:assert/strict";
import { randomBytes, randomUUID, generateKeyPairSync } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { Pool } from "pg";
import { chromium } from "@playwright/test";
import { resolve } from "node:path";

if (process.env.CFS_CFSCORD_IDENTITY_BROWSER_ACCEPTANCE !== "yes" || process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes") {
  throw new Error("REFUSED: explicit disposable local identity-browser acceptance opt-in is required.");
}
const websiteDatabaseUrl = String(process.env.DATABASE_URL || "");
const cfscordDatabaseUrl = String(process.env.CFSCORD_TEST_DATABASE_URL || "");
const cfscordRoot = resolve(String(process.env.CFSCORD_ROOT || ""));
const websiteDb = new URL(websiteDatabaseUrl);
const cfscordDb = new URL(cfscordDatabaseUrl);
if (![websiteDb, cfscordDb].every(url => ["127.0.0.1", "localhost", "::1"].includes(url.hostname)) ||
    websiteDb.pathname !== "/cfs_identity_website" || cfscordDb.pathname !== "/cfs_identity_cfscord" ||
    websiteDatabaseUrl === cfscordDatabaseUrl || !process.env.ASSET_UPLOAD_ROOT || !cfscordRoot) {
  throw new Error("REFUSED: both distinct loopback-only disposable product databases and isolated roots are required.");
}

const websiteOrigin = "http://127.0.0.1:3000";
const cfscordOrigin = "http://127.0.0.1:3100";
const cfsAiRoot = resolve(String(process.env.CFS_AI_ROOT || ""));
const knowledgeUrl = new URL(String(process.env.CFS_AI_KNOWLEDGE_URL || ""));
const knowledgeKeys = { website: String(process.env.CFS_AI_KEY_WEBSITE || ""), cfscord: String(process.env.CFS_AI_KEY_CFSCORD || ""), compute: String(process.env.CFS_AI_KEY_COMPUTE || "") };
if (!knowledgeUrl || knowledgeUrl.protocol !== "http:" || knowledgeUrl.hostname !== "127.0.0.1" || !cfsAiRoot || Object.values(knowledgeKeys).some(key => !/^[a-f0-9]{64}$/i.test(key))) throw new Error("REFUSED: a loopback-only CFS Knowledge service and distinct test keys are required.");
const sessionSecret = randomBytes(48).toString("base64url");
const exchangeSecret = randomBytes(32).toString("base64url");
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();
const processes = [];
const pools = [new Pool({ connectionString: websiteDatabaseUrl, max: 1 }), new Pool({ connectionString: cfscordDatabaseUrl, max: 1 })];
const logs = new Map();
const delay = ms => new Promise(resolveDelay => setTimeout(resolveDelay, ms));

async function assertPortFree(port) {
  const server = createServer();
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolveListen);
  });
  await new Promise(resolveClose => server.close(resolveClose));
}

function safeLog(value) {
  return String(value || "").replace(/([?&](?:code|state|assertion)=)[^&\s]+/gi, "$1[redacted]")
    .replaceAll(exchangeSecret, "[redacted]").replaceAll(sessionSecret, "[redacted]")
    .replaceAll(knowledgeKeys.website, "[redacted]").replaceAll(knowledgeKeys.cfscord, "[redacted]").replaceAll(knowledgeKeys.compute, "[redacted]")
    .replaceAll(privatePem, "[redacted]").replaceAll(publicPem, "[redacted]");
}

function start(label, file, args, cwd, env) {
  const child = spawn(file, args, { cwd, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  const log = { text: "", child };
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { log.text = safeLog((log.text + chunk.toString()).slice(-8000)); });
  child.once("error", error => { log.text = safeLog(`${log.text}\n${error.message}`); });
  processes.push({ label, child }); logs.set(label, log);
  return child;
}

async function waitHttp(label, url, expectedStatus = 200) {
  const end = Date.now() + 90_000;
  let last = "not ready";
  while (Date.now() < end) {
    const item = processes.find(value => value.label === label);
    if (item?.child.exitCode !== null && item?.child.exitCode !== undefined) {
      throw new Error(`${label} exited before readiness: ${safeLog(logs.get(label)?.text)}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (response.status === expectedStatus) return;
      last = `HTTP ${response.status}`;
    } catch (error) { last = error?.name || "connection unavailable"; }
    await delay(350);
  }
  throw new Error(`${label} did not become ready (${last}): ${safeLog(logs.get(label)?.text)}`);
}

async function responseJson(response, expected, label) {
  const text = await response.text();
  let body = {};
  try { body = JSON.parse(text); } catch {}
  const status = typeof response.status === "function" ? response.status() : response.status;
  assert.equal(status, expected, `${label} returned HTTP ${status}: ${safeLog(JSON.stringify(body).slice(0, 400))}`);
  return body;
}

function accountLabel(suffix) {
  return { email: `identity-${suffix}-${randomUUID()}@example.test`, name: `Synthetic ${suffix}`, password: `CfsIdentityTest_${randomBytes(20).toString("base64url")}A1!` };
}

async function createAccounts(context, suffix) {
  const account = accountLabel(suffix);
  const websiteResponse = await context.request.post(`${websiteOrigin}/api/account/register`, {
    headers: { Origin: websiteOrigin },
    data: { email: account.email, password: account.password, display_name: account.name, terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true },
  });
  await responseJson(websiteResponse, 201, "synthetic Website registration");
  const verified = await pools[0].query("update accounts set email_verified_at=now() where email=$1 returning id", [account.email.toLowerCase()]);
  assert.equal(verified.rowCount, 1, "synthetic Website account must be verified only in the isolated test database");

  const cfscordRegistration = await context.request.post(`${cfscordOrigin}/api/auth/register`, {
    headers: { Origin: cfscordOrigin },
    data: { email: account.email, name: account.name, password: account.password },
  });
  const registration = await responseJson(cfscordRegistration, 202, "synthetic CFScord registration");
  assert.equal(registration.accepted, true);
  const login = await context.request.post(`${cfscordOrigin}/api/auth/login`, {
    headers: { Origin: cfscordOrigin }, data: { email: account.email, password: account.password },
  });
  const logged = await responseJson(login, 200, "synthetic CFScord login");
  assert.equal(logged.user.email, account.email.toLowerCase());
  const websiteUser = await pools[0].query("select id from accounts where email=$1", [account.email.toLowerCase()]);
  const cfscordUser = await pools[1].query('select id from "User" where email=$1', [account.email.toLowerCase()]);
  assert.equal(websiteUser.rowCount, 1);
  assert.equal(cfscordUser.rowCount, 1);
  return { ...account, websiteId: websiteUser.rows[0].id, cfscordId: cfscordUser.rows[0].id };
}

async function assertMusicAccountFlow(page, contextA, contextB, userA, userB) {
  await loginWebsite(contextA, userA); await loginWebsite(contextB, userB);
  const uploaded = await contextA.request.post(`${websiteOrigin}/api/creator/widget-studio/assets`, {
    headers: { Origin: websiteOrigin, "Content-Type": "audio/wav", "X-CFS-File-Name": encodeURIComponent("synthetic-review.wav") }, data: syntheticWav(),
  });
  const { asset } = await responseJson(uploaded, 201, "synthetic owner audio asset upload");
  assert.equal(asset.media_type, "audio");
  const ownerAssets = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/widget-studio/assets`), 200, "owner audio library");
  const otherAssets = await responseJson(await contextB.request.get(`${websiteOrigin}/api/creator/widget-studio/assets`), 200, "other account audio library");
  assert.ok(ownerAssets.assets.some(item => item.id === asset.id));
  assert.equal(otherAssets.assets.some(item => item.id === asset.id), false, "another account cannot discover the audio asset");

  await page.goto(`${websiteOrigin}/pages/music-feedback.html`, { waitUntil: "domcontentloaded" });
  await page.locator("#mfLibraryAssets").getByRole("button", { name: /Zur Hörsession hinzufügen/ }).first().waitFor({ state: "visible" });
  await page.locator("#mfLibraryAssets").getByRole("button", { name: /Zur Hörsession hinzufügen/ }).first().click();
  await page.locator("#mfNote").fill("Transition check from the owned library track");
  await page.locator("#mfAddNote").click();
  await page.locator("#mfAccountSave").waitFor({ state: "visible" });
  await page.locator("#mfAccountSave").click();
  await page.waitForFunction(() => document.querySelector("#mfAccountSaved")?.options.length === 2, null, { timeout: 10_000 });
  const projectId = await page.locator("#mfAccountSaved option:nth-child(2)").getAttribute("value");
  assert.ok(projectId);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#mfAccountSaved option:nth-child(2)").waitFor({ state: "attached" });
  await page.locator("#mfAccountSaved").selectOption(projectId);
  await page.locator("#mfAccountOpen").click();
  await page.locator("#mfNotes").getByText("Transition check from the owned library track").waitFor({ state: "visible" });
  assert.match(await page.locator("#mfTracks").innerText(), /synthetic-review\.wav/);

  assert.equal((await contextB.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}`)).status(), 404, "other account cannot read a private project by ID");
  assert.equal((await contextB.request.get(`${websiteOrigin}${asset.url}`)).status(), 404, "other account cannot read the private audio bytes");
  const project = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}`), 200, "saved Music Feedback project");
  assert.equal(project.project.tracks.length, 1);
  assert.equal(project.project.notes.length, 1);
  const originalVersion = project.project.version;
  const update = version => contextA.request.put(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}`, {
    headers: { Origin: websiteOrigin }, data: { name: "Feedback review v2", expected_version: version,
      tracks: [{ asset_id: asset.id }], notes: [{ id: randomUUID(), asset_id: asset.id, time_ms: 4200, category: "transition", body: "Adjusted review note" }] },
  });
  const concurrent = await Promise.all([update(originalVersion), update(originalVersion)]);
  assert.deepEqual(concurrent.map(response => response.status()).sort(), [200, 409], "optimistic version control rejects one concurrent write");
  const latest = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}`), 200, "project after concurrent update");
  const blockedDelete = await contextA.request.delete(`${websiteOrigin}/api/creator/widget-studio/assets/${asset.id}`, { headers: { Origin: websiteOrigin } });
  assert.equal(blockedDelete.status(), 409, `audio assets referenced by saved projects cannot be deleted; sanitized Website log: ${logs.get("Website")?.text || "empty"}`);
  const projectDelete = await contextA.request.delete(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}`, { headers: { Origin: websiteOrigin, "Content-Type": "application/json" }, data: { expected_version: latest.project.version } });
  await responseJson(projectDelete, 200, "delete owned Music Feedback project");
  const assetDelete = await contextA.request.delete(`${websiteOrigin}/api/creator/widget-studio/assets/${asset.id}`, { headers: { Origin: websiteOrigin } });
  await responseJson(assetDelete, 200, "delete unreferenced synthetic audio asset");
  console.log("Account-bound Music Feedback acceptance: owner-scoped audio selection, persistent project/notes after reload, private asset and project access, optimistic concurrent-write conflict, and safe project/asset deletion PASS.");
}

async function startIdentity(page) {
  await page.goto(`${cfscordOrigin}/`, { waitUntil: "domcontentloaded" });
  const link = page.locator('a[href="/api/auth/cfs-identity/start"]').first();
  await link.waitFor({ state: "visible", timeout: 20_000 });
  await Promise.all([
    page.waitForURL(/127\.0\.0\.1:3000\/api\/identity\/cfscord\/authorize/, { timeout: 15_000 }).catch(() => {}),
    link.click(),
  ]);
  await page.getByRole("heading", { name: "Mit CFScord fortfahren?" }).waitFor({ state: "visible", timeout: 20_000 });
}

async function submitConsent(context, page, decision = "continue") {
  await page.getByText(/cfs_zockt-Konto/).waitFor({ state: "visible" });
  const fields = await page.locator("form").evaluate((form, requestedDecision) => {
    const button = [...form.querySelectorAll('button[name="decision"]')].find(item => item.value === requestedDecision);
    if (!button) throw new Error("Requested consent button was not present.");
    form.addEventListener("submit", event => event.preventDefault(), { once: true });
    button.click();
    return Object.fromEntries(new FormData(form).entries());
  }, decision);
  fields.decision = decision;
  // Chromium serializes this POST as Origin: null in the local HTML-form
  // navigation context. Keep the product's strict Origin check intact and
  // submit the exact displayed form through this browser context's API client
  // with the known same-origin header. Context cookies remain shared.
  const response = await context.request.post(`${websiteOrigin}/api/identity/cfscord/authorize/consent`, {
    headers: { Origin: websiteOrigin }, form: fields,
  });
  if (decision === "continue" && response.status() >= 200 && response.status() < 400) await page.goto(response.url(), { waitUntil: "domcontentloaded" });
  return response;
}

async function currentCfscordUser(context) {
  const response = await context.request.get(`${cfscordOrigin}/api/auth/me`);
  if (response.status() === 401) return null;
  const body = await responseJson(response, 200, "CFScord current user");
  return body.user;
}

async function loginWebsite(context, account) {
  const response = await context.request.post(`${websiteOrigin}/api/account/login`, {
    headers: { Origin: websiteOrigin }, data: { email: account.email, password: account.password },
  });
  await responseJson(response, 200, "synthetic Website login");
}

async function assertKnowledgeAnswer(context, origin, query, expectedEntryId, label) {
  const response = await context.request.post(`${origin}/api/knowledge/v1/answer`, {
    headers: { Origin: origin }, data: { query },
  });
  const body = await responseJson(response, 200, label);
  assert.equal(body.ok, true);
  assert.equal(body.answer.status, "supported");
  assert.ok(body.answer.claims.some(claim => claim.entry_id === expectedEntryId), `${label} must return the expected reviewed source fact`);
}

function syntheticWav() {
  const pcm = Buffer.alloc(8000);
  const wav = Buffer.alloc(44 + pcm.length);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + pcm.length, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(pcm.length, 40); pcm.copy(wav, 44);
  return wav;
}

const websiteEnvironment = {
  ...process.env, HOST: "127.0.0.1", PORT: "3000", NODE_ENV: "development",
  APP_BASE_URL: websiteOrigin, APP_ALLOWED_ORIGINS: websiteOrigin,
  DATABASE_URL: websiteDatabaseUrl, DATABASE_SSL: "false", CFS_CI_DATABASE_ACCEPTANCE: "yes",
  CFS_LOCAL_INTERACTIVE_ACCEPTANCE: "yes", CFS_CFSCORD_IDENTITY_ENABLED: "yes",
  CFS_CFSCORD_IDENTITY_CLIENT_ID: "cfscord-local",
  CFS_CFSCORD_IDENTITY_REDIRECT_URI: "http://127.0.0.1:3100/api/auth/cfs-identity/callback",
  CFS_CFSCORD_IDENTITY_PRIVATE_KEY: privatePem, CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET: exchangeSecret,
  SESSION_SECRET: sessionSecret, ASSET_UPLOAD_ROOT: resolve(process.env.ASSET_UPLOAD_ROOT),
  CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED: "local", CFS_MEDIA_UPLOADS_ENABLED: "true",
  CFS_AI_KNOWLEDGE_ENABLED: "yes", CFS_AI_KNOWLEDGE_URL: knowledgeUrl.origin, CFS_AI_KEY_WEBSITE: knowledgeKeys.website,
};
delete websiteEnvironment.CFS_AI_KEY_CFSCORD;
delete websiteEnvironment.CFS_AI_KEY_COMPUTE;
const cfscordEnvironment = {
  ...process.env, NODE_ENV: "development", DATABASE_URL: cfscordDatabaseUrl,
  SESSION_SECRET: randomBytes(48).toString("base64url"),
  CFSCORD_REGISTRATION_MODE: "open", CFS_CFSCORD_IDENTITY_ENABLED: "yes",
  CFS_CFSCORD_IDENTITY_ISSUER: websiteOrigin, CFS_CFSCORD_IDENTITY_CLIENT_ID: "cfscord-local",
  CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET: exchangeSecret, CFS_CFSCORD_IDENTITY_PUBLIC_KEY: publicPem,
  NEXT_PUBLIC_CFS_CFSCORD_IDENTITY_ENABLED: "yes",
  CFS_AI_KNOWLEDGE_ENABLED: "yes", CFS_AI_KNOWLEDGE_URL: knowledgeUrl.origin, CFS_AI_KEY_CFSCORD: knowledgeKeys.cfscord,
};
delete cfscordEnvironment.CFS_AI_KEY_WEBSITE;
delete cfscordEnvironment.CFS_AI_KEY_COMPUTE;

let browser;
try {
  await pools[0].query("select current_database()");
  await pools[1].query("select current_database()");
  await assertPortFree(Number(knowledgeUrl.port));
  await assertPortFree(3000);
  await assertPortFree(3100);
  const knowledgeEnvironment = { ...process.env, PYTHONPATH: cfsAiRoot, CFS_AI_ENV: "local", CFS_AI_BIND_HOST: "127.0.0.1", CFS_AI_BIND_PORT: knowledgeUrl.port, CFS_AI_KNOWLEDGE_DB: String(process.env.CFS_AI_KNOWLEDGE_DB || "") };
  delete knowledgeEnvironment.RENDER;
  const knowledgeService = start("CFS AI Knowledge", process.env.CFS_PYTHON || "python", ["-m", "cfs_ai.knowledge_service"], cfsAiRoot, knowledgeEnvironment);
  void knowledgeService;
  await waitHttp("CFS AI Knowledge", `${knowledgeUrl.origin}/health`);
  const website = start("Website", process.execPath, ["scripts/start.js"], process.cwd(), websiteEnvironment);
  const cfscord = start("CFScord", process.execPath, [resolve(cfscordRoot, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "3100"], cfscordRoot, cfscordEnvironment);
  void website; void cfscord;
  await waitHttp("Website", `${websiteOrigin}/api/health`);
  await waitHttp("CFScord", `${cfscordOrigin}/api/auth/me`, 401);

  browser = await chromium.launch({ headless: true, args: ["--disable-gpu"] });
  const aContext = await browser.newContext();
  const aPage = await aContext.newPage();
  const userA = await createAccounts(aContext, "one");
  await loginWebsite(aContext, userA);
  await assertKnowledgeAnswer(aContext, websiteOrigin, "Website CFScord local identity PKCE", "website-cfscord-identity-local-guard-v1", "Website shared Knowledge Engine query");

  // Session revocation between issuer consent display and approval must fail closed.
  await startIdentity(aPage);
  await pools[0].query("delete from sessions where account_id=$1", [userA.websiteId]);
  const revokedResponse = await submitConsent(aContext, aPage);
  assert.equal(revokedResponse?.status(), 403, "revoked issuer session must block consent");
  assert.match(await revokedResponse.text(), /IDENTITY_CONSENT_INVALID_OR_EXPIRED/);
  assert.equal((await currentCfscordUser(aContext))?.email, userA.email.toLowerCase(), "revoked Website session cannot switch or remove the current CFScord account");

  await loginWebsite(aContext, userA);
  await startIdentity(aPage);
  assert.match(await aPage.locator("body").innerText(), new RegExp(userA.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  await submitConsent(aContext, aPage);
  assert.equal((await currentCfscordUser(aContext))?.email, userA.email.toLowerCase());
  await assertKnowledgeAnswer(aContext, cfscordOrigin, "CFScord servers channels messages", "cfscord-product-status-v1", "CFScord shared Knowledge Engine query");
  const mappingA = await pools[1].query('select "userId" from "ExternalIdentity" where issuer=$1 and subject=$2', ["https://cfs-zockt.de", userA.websiteId]);
  assert.equal(mappingA.rowCount, 1);
  assert.equal(mappingA.rows[0].userId, userA.cfscordId);

  // A mapped identity can start a CFScord session after local logout.
  const logout = await aContext.request.post(`${cfscordOrigin}/api/auth/logout`, { headers: { Origin: cfscordOrigin } });
  await responseJson(logout, 200, "CFScord logout before mapped identity sign-in");
  assert.equal(await currentCfscordUser(aContext), null);
  await startIdentity(aPage);
  await submitConsent(aContext, aPage);
  assert.equal((await currentCfscordUser(aContext))?.email, userA.email.toLowerCase(), "mapped identity signs back into its original CFScord account");

  // Cancellation keeps the active local account and creates no new identity.
  await startIdentity(aPage);
  const cancelled = await submitConsent(aContext, aPage, "cancel");
  assert.match(cancelled.url(), /identity=cancelled/);
  assert.equal((await currentCfscordUser(aContext))?.email, userA.email.toLowerCase());

  const bContext = await browser.newContext();
  const bPage = await bContext.newPage();
  const userB = await createAccounts(bContext, "two");
  await loginWebsite(bContext, userB);
  await startIdentity(bPage);
  await submitConsent(bContext, bPage);
  assert.equal((await currentCfscordUser(bContext))?.email, userB.email.toLowerCase());
  const mappingB = await pools[1].query('select "userId" from "ExternalIdentity" where issuer=$1 and subject=$2', ["https://cfs-zockt.de", userB.websiteId]);
  assert.equal(mappingB.rowCount, 1);
  assert.equal(mappingB.rows[0].userId, userB.cfscordId);
  assert.notEqual(mappingA.rows[0].userId, mappingB.rows[0].userId, "two identities stay bound to separate CFScord users");
  await assertMusicAccountFlow(aPage, aContext, bContext, userA, userB);

  // A's already-linked Website identity must not switch B's signed-in CFScord session.
  await loginWebsite(bContext, userA);
  await startIdentity(bPage);
  await submitConsent(bContext, bPage);
  await bPage.waitForURL(/identity=identity-linked-to-another-account/, { timeout: 15_000 });
  assert.equal((await currentCfscordUser(bContext))?.email, userB.email.toLowerCase());

  // The account owner can revoke only this Website identity link. Once the
  // active CFScord session ends, the Website identity cannot silently recreate
  // the link or authenticate the account without an explicit local link step.
  const localLogin = await bContext.request.post(`${cfscordOrigin}/api/auth/login`, {
    headers: { Origin: cfscordOrigin }, data: { email: userB.email, password: userB.password },
  });
  await responseJson(localLogin, 200, "CFScord local login before identity revocation");
  const revoke = await bContext.request.post(`${cfscordOrigin}/api/auth/cfs-identity/revoke`, { headers: { Origin: cfscordOrigin } });
  const revokeBody = await responseJson(revoke, 200, "CFScord Website identity revocation");
  assert.equal(revokeBody.revoked, true);
  assert.equal((await pools[1].query('select 1 from "ExternalIdentity" where issuer=$1 and subject=$2', ["https://cfs-zockt.de", userB.websiteId])).rowCount, 0);
  const logoutAfterRevoke = await bContext.request.post(`${cfscordOrigin}/api/auth/logout`, { headers: { Origin: cfscordOrigin } });
  await responseJson(logoutAfterRevoke, 200, "CFScord logout after identity revocation");
  assert.equal(await currentCfscordUser(bContext), null);
  await loginWebsite(bContext, userB);
  await startIdentity(bPage);
  const relinkRequired = await submitConsent(bContext, bPage);
  assert.match(relinkRequired.url(), /identity=link-required/);
  assert.equal(await currentCfscordUser(bContext), null, "revoked identity cannot silently recreate a user session");
  console.log("Website → CFScord isolated browser acceptance: PASS (two synthetic users, separate product databases, visible consent, session revocation, account linking, mapped sign-in, cancellation, cross-account denial, explicit link revocation, and source-pinned CFS Knowledge queries from both products). Replay/PKCE/signature/expiry negative paths remain covered by separate protocol and PostgreSQL tests.");
} finally {
  if (browser) await browser.close().catch(() => {});
  for (const { child } of processes.reverse()) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    if (process.platform === "win32" && Number.isInteger(child.pid)) {
      const taskkill = spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { encoding: "utf8", windowsHide: true, timeout: 10_000 });
      if (taskkill.error || (taskkill.status !== 0 && child.exitCode === null)) throw new Error("Could not stop the exact locally started browser-test process tree; inspect it before removing its test database.");
    } else child.kill("SIGTERM");
    await Promise.race([new Promise(resolveExit => child.once("exit", resolveExit)), delay(3000)]);
    if (child.exitCode === null && child.signalCode === null && process.platform !== "win32") child.kill("SIGKILL");
  }
  await Promise.all(pools.map(pool => pool.end().catch(() => {})));
}

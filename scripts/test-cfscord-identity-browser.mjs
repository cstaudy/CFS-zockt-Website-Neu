import assert from "node:assert/strict";
import { randomBytes, randomUUID, generateKeyPairSync } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdir } from "node:fs/promises";
import { Pool } from "pg";
import { chromium } from "@playwright/test";
import { join, resolve } from "node:path";
import { signEcosystemProductRequest } from "../src/ecosystem-media.js";
import { processWebsiteEventBatch } from "../src/ecosystem-event-outbox.js";
import { websiteLinkEventObjectId } from "../src/ecosystem-event-outbox.js";
import { fetchCFScordRestoreFences } from "../src/ecosystem-restore-fence-client.js";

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
const { privateKey: restoreWebsitePrivate, publicKey: restoreWebsitePublic } = generateKeyPairSync("ed25519");
const { privateKey: restoreCFScordPrivate, publicKey: restoreCFScordPublic } = generateKeyPairSync("ed25519");
const restoreWebsitePrivatePem = restoreWebsitePrivate.export({ type: "pkcs8", format: "pem" }).toString();
const restoreWebsitePublicPem = restoreWebsitePublic.export({ type: "spki", format: "pem" }).toString();
const restoreCFScordPrivatePem = restoreCFScordPrivate.export({ type: "pkcs8", format: "pem" }).toString();
const restoreCFScordPublicPem = restoreCFScordPublic.export({ type: "spki", format: "pem" }).toString();
const websiteEventKey = randomBytes(32).toString("hex");
const processes = [];
const pools = [new Pool({ connectionString: websiteDatabaseUrl, max: 1 }), new Pool({ connectionString: cfscordDatabaseUrl, max: 1 })];
const logs = new Map();
const delay = ms => new Promise(resolveDelay => setTimeout(resolveDelay, ms));
const pgBin = process.env.CFS_PG18_BIN || "C:\\Program Files\\PostgreSQL\\18\\bin";
const pgTool = name => join(pgBin, `${name}.exe`);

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
    .replaceAll(String(process.env.CFS_ECOSYSTEM_CFSCORD_SHARED_KEY || ""), "[redacted]")
  .replaceAll(privatePem, "[redacted]").replaceAll(publicPem, "[redacted]")
  .replaceAll(restoreWebsitePrivatePem, "[redacted]").replaceAll(restoreWebsitePublicPem, "[redacted]")
  .replaceAll(restoreCFScordPrivatePem, "[redacted]").replaceAll(restoreCFScordPublicPem, "[redacted]")
  .replaceAll(websiteEventKey, "[redacted]");
}

function start(label, file, args, cwd, env) {
  const child = spawn(file, args, { cwd, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  const log = { text: "", diagnostic: "", child };
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { const raw=chunk.toString(); const diagnostic=raw.split(/\r?\n/).filter(line=>line.includes("ecosystem.media.link_failed")||line.includes("ecosystem.media.bridge_gate")).at(-1); if(diagnostic)log.diagnostic=safeLog(diagnostic); log.text = safeLog((log.text + raw).slice(-8000)); });
  child.once("error", error => { log.text = safeLog(`${log.text}\n${error.message}`); });
  processes.push({ label, child }); logs.set(label, log);
  return child;
}

async function stop(label) {
  const index = processes.findIndex(value => value.label === label);
  if (index < 0) return;
  const [{ child }] = processes.splice(index, 1);
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === "win32" && Number.isInteger(child.pid)) {
    const stopped = spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { encoding: "utf8", windowsHide: true, timeout: 10_000 });
    if (stopped.error || (stopped.status !== 0 && child.exitCode === null)) throw new Error(`Could not stop the exact local ${label} test process tree.`);
  } else child.kill("SIGTERM");
  await Promise.race([new Promise(resolveExit => child.once("exit", resolveExit)), delay(3000)]);
  if (child.exitCode === null && child.signalCode === null && process.platform !== "win32") child.kill("SIGKILL");
}

function runPg(name, args, password) {
  const result = spawnSync(pgTool(name), args, { env: { ...process.env, PGPASSWORD: password }, encoding: "utf8", windowsHide: true, timeout: 120_000, maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`Split-restore ${name} failed: ${safeLog(`${result.stdout || ""}\n${result.stderr || ""}\n${result.error?.message || ""}`).slice(-1500)}`);
  return result.stdout.trim();
}

function databaseUrlFor(sourceValue, database) {
  const url = new URL(sourceValue);
  url.pathname = `/${database}`;
  return url.toString();
}

async function drainWebsiteEvents(eventKey) {
  const config = { origin: cfscordOrigin, key: Buffer.from(eventKey, "hex") };
  let delivered = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    const result = await processWebsiteEventBatch(pools[0], { config, workerId: `split-restore-${randomUUID()}`, limit: 25, maxAttempts: 4, leaseSeconds: 30 });
    delivered += result.delivered;
    if (!result.claimed) break;
  }
  return delivered;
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
  if (status !== expected) throw new Error(`${label} returned HTTP ${status}: ${safeLog(JSON.stringify(body).slice(0, 400))}`);
  return body;
}

async function sameOriginJsonRequest(page, method, path, body) {
  const result = await page.evaluate(async ({ method, path, body }) => {
    const response = await fetch(path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, text: await response.text() };
  }, { method, path, body });
  return { status: () => result.status, text: async () => result.text };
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

async function assertMusicAccountFlow(page, contextA, contextB, userA, userB, browser) {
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
  const cContext = await browser.newContext(), cPage = await cContext.newPage();
  const userC = await createAccounts(cContext, "three");
  await loginWebsite(cContext, userC); await startIdentity(cPage); await submitConsent(cContext, cPage);
  assert.equal((await currentCfscordUser(cContext))?.email, userC.email.toLowerCase(), "third synthetic account links to its own CFScord account");
  const dContext = await browser.newContext(), dPage = await dContext.newPage();
  const userD = await createAccounts(dContext, "four");
  await loginWebsite(dContext, userD); await startIdentity(dPage); await submitConsent(dContext, dPage);
  const eContext = await browser.newContext(), ePage = await eContext.newPage();
  const userE = await createAccounts(eContext, "moderator");
  await loginWebsite(eContext, userE); await startIdentity(ePage); await submitConsent(eContext, ePage);
  await pools[1].query('insert into "PlatformOperator"(id,"userId",role,"createdAt") values($1,$2,\'SUPPORT\',now())', [`synthetic-mod-${randomUUID()}`,userE.cfscordId]);
  assert.equal((await currentCfscordUser(eContext))?.email, userE.email.toLowerCase(), "fifth synthetic account is separately linked for operator acceptance");
  const shared = await responseJson(await contextA.request.post(`${websiteOrigin}/api/creator/music-feedback/shares`, {
    headers: { Origin: websiteOrigin }, data: { cfscord_account_id: userB.cfscordId, project_id: projectId, expires_at: new Date(Date.now()+3600_000).toISOString() },
  }), 201, "owner grants one explicit expiring music share to account B");
  assert.equal(shared.share.status, "active");
  const libraryB = await responseJson(await contextB.request.get(`${cfscordOrigin}/api/music-world`), 200, "Music World for explicitly authorized account B");
  assert.equal(libraryB.linked, true); assert.ok(libraryB.shares.some(item => item.share_id === shared.share.id));
  const libraryC = await responseJson(await cContext.request.get(`${cfscordOrigin}/api/music-world`), 200, "Music World for unshared account C");
  assert.equal(libraryC.shares.length, 0, "account C sees no private share");
  const sharedC = await responseJson(await contextA.request.post(`${websiteOrigin}/api/creator/music-feedback/shares`, {
    headers: { Origin: websiteOrigin }, data: { cfscord_account_id: userC.cfscordId, project_id: projectId, expires_at: new Date(Date.now()+3600_000).toISOString() },
  }), 201, "owner grants an independent explicit music share to account C");
  await cPage.goto(`${cfscordOrigin}/music-world`,{waitUntil:"domcontentloaded"});
  const cReview = await responseJson(await sameOriginJsonRequest(cPage,"POST","/api/music-world",{share_id:sharedC.share.id,expected_version:null,ratings:{overall:2,mastering:2},comments:[{id:randomUUID(),time_ms:8000,body:"Synthetic moderation fixture"}]}),201,"account C creates a separate visible review");
  const communityForB = await responseJson(await contextB.request.get(`${cfscordOrigin}/api/music-world`),200,"account B can see only visible community feedback on its explicit share");
  const cReviewForB = communityForB.community_reviews.find(item=>item.id===cReview.review_id);
  assert.ok(cReviewForB,"visible review is present in the authorized community view across separately scoped grants");
  const streamB = await contextB.request.get(`${cfscordOrigin}/api/music-world/shares/${shared.share.id}/assets/${asset.id}`, { headers: { Range: "bytes=0-99" } });
  assert.equal(streamB.status(), 206, "authorized range request is proxied through CFScord with a fresh signed Website request");
  assert.equal((await streamB.body()).length, 100);
  const streamC = await cContext.request.get(`${cfscordOrigin}/api/music-world/shares/${shared.share.id}/assets/${asset.id}`, { headers: { Range: "bytes=0-99" } });
  assert.equal(streamC.status(), 503, "unshared direct media request fails closed at the product boundary");
  const anonymousMusic = await browser.newContext(), anonymousMusicPage = await anonymousMusic.newPage();
  await anonymousMusicPage.goto(`${cfscordOrigin}/music-world`, { waitUntil: "domcontentloaded" });
  await anonymousMusicPage.waitForURL(/login=required/);
  await anonymousMusic.close();
  const reviewerPage = await contextB.newPage();
  await reviewerPage.goto(`${cfscordOrigin}/music-world`, { waitUntil: "domcontentloaded" });
  await reviewerPage.getByRole('heading', { name: 'Music World' }).waitFor({ state: 'visible' });
  await reviewerPage.locator('.music-world-list button').first().waitFor({ state: 'visible' });
  await reviewerPage.getByRole('combobox', { name: 'Overall' }).selectOption('4');
  await reviewerPage.getByRole('combobox', { name: 'Mixing' }).selectOption('5');
  await reviewerPage.getByRole('spinbutton', { name: 'Time in seconds' }).fill('4.2');
  await reviewerPage.getByRole('textbox', { name: 'Comment' }).fill('Synthetic timestamped review');
  await reviewerPage.getByRole('button', { name: 'Add timestamped comment' }).click();
  const firstReview = { share_id: shared.share.id, expected_version: null, ratings: { overall: 4, mixing: 5 }, comments: [{ id: randomUUID(), time_ms: 4200, body: "Synthetic timestamped review" }] };
  assert.equal((await contextB.request.post(`${cfscordOrigin}/api/music-world`, { data: firstReview })).status(), 403, "direct cross-origin review writes without browser Origin are denied");
  assert.equal((await contextB.request.post(`${cfscordOrigin}/api/music-world`, { headers: { Origin: 'https://attacker.example' }, data: firstReview })).status(), 403, "forged Origin cannot authorize a review write");
  const saveReview = reviewerPage.waitForResponse(response => response.url().endsWith('/api/music-world') && response.request().method() === 'POST');
  await reviewerPage.getByRole('button', { name: 'Save feedback' }).click();
  const review = await responseJson(await saveReview, 201, "account B persists a review of its explicitly shared project through Music World UI");
  const forged = await sameOriginJsonRequest(reviewerPage, "POST", "/api/music-world", { share_id: shared.share.id, expected_version: review.version, ratings: { overall: 4 }, comments: [{ id: randomUUID(), time_ms: 4200, body: "Synthetic", status: "hidden" }] });
  assert.equal(forged.status(), 400, "reviewers cannot forge moderation state on comments");
  const reported = await responseJson(await sameOriginJsonRequest(reviewerPage,"POST","/api/music-world/reports",{share_id:shared.share.id,review_id:cReview.review_id,comment_id:cReviewForB.comments[0].id,reason:"harassment",details:"Synthetic report for moderation regression acceptance"}),201,"account B creates one bounded report for another visible review");
  const exportB = await responseJson(await contextB.request.get(`${cfscordOrigin}/api/music-world/export`),200,"account B exports only its own Music World data");
  assert.equal(exportB.data.reviews.length,1); assert.equal(exportB.data.reviews[0].id,review.review_id); assert.equal(exportB.data.reports.length,1); assert.equal(exportB.data.reports[0].id,reported.report_id);
  assert.equal((await contextB.request.get(`${cfscordOrigin}/api/ops/music-world-reports?status=open`)).status(),403,"ordinary reviewers cannot inspect moderation reports");
  assert.equal((await contextB.request.patch(`${cfscordOrigin}/api/ops/music-world-reports/${reported.report_id}`,{headers:{Origin:cfscordOrigin,"Content-Type":"application/json"},data:{action:"hide_review",expected_version:1,reason:"A moderator reason with sufficient context"}})).status(),403,"ordinary reviewers cannot decide moderation cases");
  const queue = await responseJson(await eContext.request.get(`${cfscordOrigin}/api/ops/music-world-reports?status=open`),200,"authorized synthetic moderator opens the report queue");
  assert.equal(queue.reports.length,1); assert.equal(queue.reports[0].id,reported.report_id);
  const hidden = await responseJson(await eContext.request.patch(`${cfscordOrigin}/api/ops/music-world-reports/${reported.report_id}`,{headers:{Origin:cfscordOrigin,"Content-Type":"application/json"},data:{action:"hide_review",expected_version:queue.reports[0].version,reason:"The reported item violates the synthetic test rule."}}),200,"authorized moderator hides only the reported review with an audited reason");
  assert.equal(hidden.review_status,"hidden");
  const hiddenC = await responseJson(await cContext.request.get(`${cfscordOrigin}/api/music-world`),200,"reviewer sees moderation status without hidden review text");
  const ownHidden = hiddenC.shares.find(item=>item.share_id===sharedC.share.id).review;
  assert.equal(ownHidden.status,"hidden"); assert.deepEqual(ownHidden.ratings,{}); assert.deepEqual(ownHidden.comments,[]);
  const blockedEdit = await sameOriginJsonRequest(cPage,"POST","/api/music-world",{share_id:sharedC.share.id,expected_version:ownHidden.version,ratings:{overall:5},comments:[]});
  assert.equal(blockedEdit.status(),409,"review owner cannot restore a moderator-hidden review through the normal edit route");
  const hiddenOwnerReviews = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/reviews`),200,"Website receives the hidden review state");
  assert.equal(hiddenOwnerReviews.reviews.find(item=>item.id===cReview.review_id).status,"hidden");
  const hiddenAnalysis = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/analysis`),200,"Website feedback statistics exclude the hidden review after the signed moderation event is delivered");
  assert.equal(hiddenAnalysis.analysis.basis.valid_visible_review_count,1);
  assert.equal(hiddenAnalysis.analysis.overall.average,4);
  const restored = await responseJson(await eContext.request.patch(`${cfscordOrigin}/api/ops/music-world-reports/${reported.report_id}`,{headers:{Origin:cfscordOrigin,"Content-Type":"application/json"},data:{action:"restore_review",expected_version:hidden.report.version,reason:"Moderator review found insufficient evidence to keep it hidden."}}),200,"authorized moderator restores a hidden review with an audited reason");
  assert.equal(restored.review_status,"visible");
  const modDetail = await responseJson(await eContext.request.get(`${cfscordOrigin}/api/ops/music-world-reports/${reported.report_id}`),200,"moderator can inspect the complete audit trail");
  assert.equal(modDetail.report.audit.length,3,"report creation, hide, and restore each leave an audit event");
  await assert.rejects(pools[1].query('update ecosystem_music_moderation_audit set reason_code=\'tampered\' where report_id=$1',[reported.report_id]),/append-only/i,"moderation audit rows cannot be changed after insertion");
  const health = await responseJson(await eContext.request.get(`${cfscordOrigin}/api/ops/ecosystem-health`),200,"operator-only local Ecosystem diagnostic");
  assert.equal(health.scope,"local-development-diagnostics");
  assert.ok(health.components.some(item=>item.name==="CFScord PostgreSQL"&&item.state==="operational"));
  assert.equal(JSON.stringify(health).includes(userE.password),false,"health response does not expose credentials");
  const deniedReport = await dContext.request.post(`${cfscordOrigin}/api/music-world/reports`,{headers:{Origin:cfscordOrigin,"Content-Type":"application/json"},data:{share_id:sharedC.share.id,review_id:cReview.review_id,reason:"spam",details:"unshared account attempt"}});
  assert.equal(deniedReport.status(),403,"unshared account cannot report or enumerate a private review");
  // Moderation writes its review version and outbox event atomically. The local
  // opt-in request worker drains it on the next Music World read.
  await responseJson(await contextB.request.get(`${cfscordOrigin}/api/music-world`),200,"local outbox delivers the moderator-restored review version");
  let ownerReviews = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/reviews`), 200, "Website owner receives the authorized review projection");
  assert.equal(ownerReviews.reviews.length, 2); assert.equal(ownerReviews.reviews.find(item=>item.id===review.review_id).ratings.overall, 4); assert.equal(ownerReviews.reviews.find(item=>item.id===review.review_id).comments[0].time_ms, 4200);
  let analysis = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/analysis`), 200, "CFS AI deterministic analysis of only authorized visible reviews");
  assert.equal(analysis.analysis.method, "deterministic_rule_based"); assert.equal(analysis.analysis.basis.valid_visible_review_count, 2); assert.equal(analysis.analysis.overall.average, 3);
  const updates = await Promise.all([0,1].map(() => sameOriginJsonRequest(reviewerPage, "POST", "/api/music-world", { share_id: shared.share.id, expected_version: review.version, ratings: { overall: 5 }, comments: [] })));
  assert.deepEqual(updates.map(response => response.status()).sort(), [201,409], "optimistic review version rejects a parallel stale write");
  const editedResponse = updates.find(response => response.status() === 201);
  const edited = await responseJson(editedResponse, 201, "reviewer edits their own rating with an increasing source version");
  assert.equal(edited.review_id, review.review_id); assert.equal(edited.version, review.version + 1);
  ownerReviews = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/reviews`), 200, "updated review projection is visible to owner");
  assert.equal(ownerReviews.reviews.find(item=>item.id===review.review_id).ratings.overall, 5);
  analysis = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/analysis`), 200, "CFS AI analysis updates after a changed review version");
  assert.equal(analysis.analysis.overall.average, 3.5);
  const removed = await responseJson(await sameOriginJsonRequest(reviewerPage, "DELETE", "/api/music-world", { share_id: shared.share.id, expected_version: edited.version }), 200, "reviewer deletes only their own review");
  assert.equal(removed.deleted, true);
  ownerReviews = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/reviews`), 200, "review tombstone reaches Website owner");
  assert.equal(ownerReviews.reviews.find(item=>item.id===review.review_id).status, "deleted"); assert.deepEqual(ownerReviews.reviews.find(item=>item.id===review.review_id).ratings, {});
  analysis = await responseJson(await contextA.request.get(`${websiteOrigin}/api/creator/music-feedback/projects/${projectId}/analysis`), 200, "CFS AI excludes deleted review data");
  assert.equal(analysis.analysis.basis.valid_visible_review_count, 1); assert.equal(analysis.analysis.overall.average, 2);
  const revokeShare = await contextA.request.delete(`${websiteOrigin}/api/creator/music-feedback/shares/${shared.share.id}`, { headers: { Origin: websiteOrigin, "Content-Type": "application/json" }, data: { expected_version: shared.share.version } });
  await responseJson(revokeShare, 200, "owner revokes one active share");
  const afterRevocation = await contextB.request.get(`${cfscordOrigin}/api/music-world/shares/${shared.share.id}/assets/${asset.id}`, { headers: { Range: "bytes=0-99" } });
  assert.equal(afterRevocation.status(), 503, "new range reads fail after grant revocation");
  await Promise.all([cContext.close(),dContext.close(),eContext.close(),reviewerPage.close()]);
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

async function assertSplitRestoreAcceptance(browser) {
  console.log("split-restore: create two synthetic linked accounts");
  const ownerContext = await browser.newContext();
  const reviewerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  const reviewerPage = await reviewerContext.newPage();
  const owner = await createAccounts(ownerContext, "restore-owner");
  const reviewer = await createAccounts(reviewerContext, "restore-reviewer");
  await loginWebsite(ownerContext, owner);
  await loginWebsite(reviewerContext, reviewer);
  await startIdentity(reviewerPage);
  await submitConsent(reviewerContext, reviewerPage);
  assert.equal((await currentCfscordUser(reviewerContext))?.email, reviewer.email.toLowerCase());
  console.log("split-restore: linked identities are active");

  const uploaded = await ownerContext.request.post(`${websiteOrigin}/api/creator/widget-studio/assets`, {
    headers: { Origin: websiteOrigin, "Content-Type": "audio/wav", "X-CFS-File-Name": encodeURIComponent("split-restore-synthetic.wav") }, data: syntheticWav(),
  });
  const { asset } = await responseJson(uploaded, 201, "split-restore synthetic audio upload");
  const grant = await responseJson(await ownerContext.request.post(`${websiteOrigin}/api/creator/music-feedback/shares`, {
    headers: { Origin: websiteOrigin }, data: { cfscord_account_id: reviewer.cfscordId, asset_id: asset.id, expires_at: new Date(Date.now() + 3600_000).toISOString() },
  }), 201, "split-restore explicit share grant");
  const readable = await responseJson(await reviewerContext.request.get(`${cfscordOrigin}/api/music-world`), 200, "pre-restore authorized Music World read");
  assert.ok(readable.shares.some(item => item.share_id === grant.share.id));
  const range = await reviewerContext.request.get(`${cfscordOrigin}/api/music-world/shares/${grant.share.id}/assets/${asset.id}`, { headers: { Range: "bytes=0-63" } });
  assert.equal(range.status(), 206, "pre-restore authorized range read succeeds");
  console.log("split-restore: explicit share and authorized media read passed");

  const websiteLink = (await pools[0].query("select version from cfscord_account_links where website_account_id=$1 and cfscord_account_id=$2 and status='active' and revoked_at is null", [reviewer.websiteId, reviewer.cfscordId])).rows[0];
  assert.ok(websiteLink);
  const generationId = websiteLinkEventObjectId(reviewer.websiteId, reviewer.cfscordId, Number(websiteLink.version));
  await drainWebsiteEvents(websiteEventKey);
  const fenceCFScord = {
    ...cfscordEnvironment, CFS_ECOSYSTEM_RESTORE_SAFE_MODE: "true", CFS_ECOSYSTEM_RESTORE_FENCE_ENABLED: "local",
    CFS_ECOSYSTEM_WEBSITE_RESTORE_FENCE_PUBLIC_KEY: restoreWebsitePublicPem,
    CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_PRIVATE_KEY: restoreCFScordPrivatePem,
  };
  const startFenceCFScord = async () => {
    await stop("CFScord");
    start("CFScord", process.execPath, [resolve(cfscordRoot, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "3100"], cfscordRoot, fenceCFScord);
    await waitHttp("CFScord", `${cfscordOrigin}/api/auth/me`, 401);
    // Next dev compiles route modules on first request. Warm this read-only
    // endpoint and assert its unsigned denial before the Website client's
    // deliberately short signed-query deadline begins.
    const probe = await fetch(`${cfscordOrigin}/api/ecosystem/restore-fences/v1/query`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(90_000),
    });
    assert.equal(probe.status, 401, "restore-fence endpoint rejects an unsigned request after route readiness");
  };
  const startNormalCFScord = async () => {
    await stop("CFScord");
    start("CFScord", process.execPath, [resolve(cfscordRoot, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "3100"], cfscordRoot, cfscordEnvironment);
    await waitHttp("CFScord", `${cfscordOrigin}/api/auth/me`, 401);
  };
  // Capture the pre-revocation state while both real apps remain in their
  // normal test configuration. The signed fence route is intentionally gated
  // to restore safe mode, so starting that mode here would require an extra
  // app restart before the snapshots and another one for the post-revoke read.
  const snapshotRoot = join(resolve(process.env.ASSET_UPLOAD_ROOT), "..", "split-restore-synthetic");
  await mkdir(snapshotRoot, { recursive: false });
  const websiteBefore = join(snapshotRoot, "website-before.dump");
  const cfscordBefore = join(snapshotRoot, "cfscord-before.dump");
  const websiteAfter = join(snapshotRoot, "website-after.dump");
  const cfscordAfter = join(snapshotRoot, "cfscord-after.dump");
  const adminUrl = new URL(websiteDatabaseUrl);
  const pgHost = adminUrl.hostname;
  const pgPort = adminUrl.port || "5432";
  const pgUser = decodeURIComponent(adminUrl.username);
  const pgPassword = decodeURIComponent(adminUrl.password);
  const dump = (database, path) => runPg("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--host", pgHost, "--port", pgPort, "--username", pgUser, "--dbname", database, "--file", path], pgPassword);
  const restore = (database, path) => {
    runPg("createdb", ["--host", pgHost, "--port", pgPort, "--username", pgUser, "--owner", pgUser, database], pgPassword);
    runPg("pg_restore", ["--exit-on-error", "--no-owner", "--no-acl", "--host", pgHost, "--port", pgPort, "--username", pgUser, "--dbname", database, path], pgPassword);
  };
  dump("cfs_identity_website", websiteBefore);
  dump("cfs_identity_cfscord", cfscordBefore);
  console.log("split-restore: pre-revocation Website and CFScord dumps saved");

  const unlink = await reviewerContext.request.post(`${cfscordOrigin}/api/auth/cfs-identity/revoke`, { headers: { Origin: cfscordOrigin } });
  assert.equal((await responseJson(unlink, 200, "split-restore unlink request")).revoked, true);
  const delivered = await drainWebsiteEvents(websiteEventKey);
  assert.ok(delivered >= 1, "signed Website→CFScord HTTP delivery records the newer unlink fence");
  await startFenceCFScord();
  const newFence = await fetchCFScordRestoreFences([generationId], { env: {
    ...websiteEnvironment, CFS_ECOSYSTEM_RESTORE_SAFE_MODE: "true", CFS_ECOSYSTEM_RESTORE_RECONCILIATION: "local",
    CFS_ECOSYSTEM_WEBSITE_RESTORE_FENCE_PRIVATE_KEY: restoreWebsitePrivatePem,
    CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_PUBLIC_KEY: restoreCFScordPublicPem,
    CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL: `${cfscordOrigin}/api/ecosystem/restore-fences/v1/query`,
  } });
  assert.equal(newFence[0]?.status, "unlinked", "newer CFScord state persists the terminal unlink fence");
  console.log("split-restore: current CFScord unlinked fence read over signed HTTP");
  dump("cfs_identity_website", websiteAfter);
  dump("cfs_identity_cfscord", cfscordAfter);
  console.log("split-restore: post-revocation Website and CFScord dumps saved");

  const { privateKey: websiteFencePrivate, publicKey: websiteFencePublic } = generateKeyPairSync("ed25519");
  const { privateKey: cfscordFencePrivate, publicKey: cfscordFencePublic } = generateKeyPairSync("ed25519");
  const websiteFencePrivatePem = websiteFencePrivate.export({ type: "pkcs8", format: "pem" }).toString();
  const websiteFencePublicPem = websiteFencePublic.export({ type: "spki", format: "pem" }).toString();
  const cfscordFencePrivatePem = cfscordFencePrivate.export({ type: "pkcs8", format: "pem" }).toString();
  const cfscordFencePublicPem = cfscordFencePublic.export({ type: "spki", format: "pem" }).toString();
  const runScenario = async (label, websiteDump, cfscordDump, expectedFenceStatus) => {
    const suffix = randomUUID().replaceAll("-", "").slice(0, 10);
    const websiteDatabase = `cfs_restore_${suffix}_website`;
    const cfscordDatabase = `cfs_restore_${suffix}_cfscord`;
    restore(websiteDatabase, websiteDump);
    restore(cfscordDatabase, cfscordDump);
    console.log(`split-restore: restored ${label} database pair`);
    const restoredWebsiteUrl = databaseUrlFor(websiteDatabaseUrl, websiteDatabase);
    const restoredCFScordUrl = databaseUrlFor(cfscordDatabaseUrl, cfscordDatabase);
    const safeWebsite = {
      ...websiteEnvironment, DATABASE_URL: restoredWebsiteUrl, CFS_ECOSYSTEM_RESTORE_SAFE_MODE: "true",
      CFS_ECOSYSTEM_RESTORE_RECONCILIATION: "local", CFS_ECOSYSTEM_WEBSITE_RESTORE_FENCE_PRIVATE_KEY: websiteFencePrivatePem,
      CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_PUBLIC_KEY: cfscordFencePublicPem,
      CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL: `${cfscordOrigin}/api/ecosystem/restore-fences/v1/query`,
    };
    const safeCFScord = {
      ...cfscordEnvironment, DATABASE_URL: restoredCFScordUrl, CFS_ECOSYSTEM_RESTORE_SAFE_MODE: "true",
      CFS_ECOSYSTEM_RESTORE_FENCE_ENABLED: "local", CFS_ECOSYSTEM_WEBSITE_RESTORE_FENCE_PUBLIC_KEY: websiteFencePublicPem,
      CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_PRIVATE_KEY: cfscordFencePrivatePem,
    };
    console.log(`split-restore: starting Website and CFScord on restored ${label} databases`);
    await stop("Website"); await stop("CFScord");
    start("Website", process.execPath, ["scripts/start.js"], process.cwd(), safeWebsite);
    start("CFScord", process.execPath, [resolve(cfscordRoot, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "3100"], cfscordRoot, safeCFScord);
    await waitHttp("Website", `${websiteOrigin}/api/health`);
    console.log(`split-restore: Website ready for ${label}`);
    await waitHttp("CFScord", `${cfscordOrigin}/api/auth/me`, 401);
    console.log(`split-restore: CFScord ready for ${label}`);
    console.log(`split-restore: both applications restarted in safe mode for ${label}`);
    const signedFence = await fetchCFScordRestoreFences([generationId], { env: safeWebsite });
    assert.equal(signedFence[0]?.status, expectedFenceStatus, `${label}: authenticated signed HTTP query returns expected durable fence`);
    console.log(`split-restore: signed fence query passed for ${label}`);
    const cli = spawnSync(process.execPath, [join(process.cwd(), "scripts/reconcile-restored-ecosystem-links.mjs")], {
      cwd: process.cwd(), env: { ...safeWebsite, CFS_ECOSYSTEM_RESTORE_RECONCILE_CONFIRM: "local" },
      encoding: "utf8", windowsHide: true, timeout: 30_000, maxBuffer: 1024 * 1024,
    });
    if (cli.error || cli.status !== 0) throw new Error(`${label}: signed HTTP reconciliation CLI failed: ${safeLog(`${cli.stdout || ""}\n${cli.stderr || ""}\n${cli.error?.message || ""}`).slice(-1500)}`);
    const result = JSON.parse(cli.stdout.trim());
    assert.equal(result.ok, true, `${label}: reconciliation CLI succeeds`);
    assert.equal(result.safe_mode_remains_enabled, true, `${label}: safe mode remains enabled`);
    console.log(`split-restore: reconciliation CLI passed for ${label}`);
    const verifyPool = new Pool({ connectionString: restoredWebsiteUrl, max: 1 });
    try {
      const state = await verifyPool.query("select status,revoked_at from cfscord_account_links where website_account_id=$1 and cfscord_account_id=$2 order by version desc limit 1", [reviewer.websiteId, reviewer.cfscordId]);
      assert.equal(state.rows[0]?.status, "revoked", `${label}: Website link remains revoked after restore reconciliation`);
      assert.ok(state.rows[0]?.revoked_at, `${label}: persisted revocation timestamp remains present`);
      const grantState = await verifyPool.query("select status from creator_music_share_grants where id=$1", [grant.share.id]);
      assert.equal(grantState.rows[0]?.status, "revoked", `${label}: explicit media grant remains revoked`);
    } finally { await verifyPool.end(); }
    const attempted = await reviewerContext.request.get(`${cfscordOrigin}/api/music-world/shares/${grant.share.id}/assets/${asset.id}`, { headers: { Range: "bytes=0-63" } });
    assert.notEqual(attempted.status(), 206, `${label}: safe mode prevents a post-restore media byte read`);
    await stop("Website"); await stop("CFScord");
  };

  await runScenario("older Website / newer CFScord", websiteBefore, cfscordAfter, "unlinked");
  await runScenario("newer Website / older CFScord", websiteAfter, cfscordBefore, "active");
  await ownerContext.close(); await reviewerContext.close();
  console.log("Split-time PostgreSQL 18 restore acceptance: PASS. Both snapshot orderings used custom-format pg_dump/pg_restore, restarted both real loopback apps under restore safe mode, verified signed Ed25519 HTTP fences and ran the reconciliation CLI. Website link and media grant remained revoked; safe mode stayed enabled.");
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
  CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED: "local", CFS_ECOSYSTEM_MEDIA_ENABLED: "local",
  CFS_ECOSYSTEM_WEBSITE_ORIGIN: websiteOrigin, CFS_ECOSYSTEM_RUNTIME: "local", CFS_ECOSYSTEM_EVENTS_ENABLED: "local",
  CFS_ECOSYSTEM_CFSCORD_ORIGIN: cfscordOrigin, CFS_ECOSYSTEM_WEBSITE_EVENT_KEY: websiteEventKey,
  CFS_ECOSYSTEM_CFSCORD_SHARED_KEY: process.env.CFS_ECOSYSTEM_CFSCORD_SHARED_KEY,
  CFS_MEDIA_UPLOADS_ENABLED: "true",
  CFS_AI_KNOWLEDGE_ENABLED: "yes", CFS_AI_KNOWLEDGE_URL: knowledgeUrl.origin, CFS_AI_KEY_WEBSITE: knowledgeKeys.website,
};
delete websiteEnvironment.CFS_AI_KEY_CFSCORD;
delete websiteEnvironment.CFS_AI_KEY_COMPUTE;
delete websiteEnvironment.CFS_ECOSYSTEM_RESTORE_SAFE_MODE;
// Some hosted dev shells export RENDER globally. The application intentionally
// disables its local-only ecosystem bridge whenever that marker exists. Remove
// it only from these two disposable loopback child processes; never mutate the
// parent or a hosted service environment.
delete websiteEnvironment.RENDER;
const cfscordEnvironment = {
  ...process.env, NODE_ENV: "development", DATABASE_URL: cfscordDatabaseUrl,
  CFSCORD_PUBLIC_ORIGIN: cfscordOrigin,
  SESSION_SECRET: randomBytes(48).toString("base64url"),
  CFSCORD_REGISTRATION_MODE: "open", CFS_CFSCORD_IDENTITY_ENABLED: "yes",
  CFS_CFSCORD_IDENTITY_ISSUER: websiteOrigin, CFS_CFSCORD_IDENTITY_CLIENT_ID: "cfscord-local",
  CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET: exchangeSecret, CFS_CFSCORD_IDENTITY_PUBLIC_KEY: publicPem,
  CFS_ECOSYSTEM_MEDIA_ENABLED: "local", CFS_ECOSYSTEM_WEBSITE_ORIGIN: websiteOrigin,
  CFS_ECOSYSTEM_RUNTIME: "local", CFS_ECOSYSTEM_EVENTS_ENABLED: "local",
  CFS_ECOSYSTEM_CFSCORD_SHARED_KEY: process.env.CFS_ECOSYSTEM_CFSCORD_SHARED_KEY, CFS_ECOSYSTEM_WEBSITE_EVENT_KEY: websiteEventKey,
  NEXT_PUBLIC_CFS_CFSCORD_IDENTITY_ENABLED: "yes",
  CFS_AI_KNOWLEDGE_ENABLED: "yes", CFS_AI_KNOWLEDGE_URL: knowledgeUrl.origin, CFS_AI_KEY_CFSCORD: knowledgeKeys.cfscord,
};
delete cfscordEnvironment.CFS_AI_KEY_WEBSITE;
delete cfscordEnvironment.CFS_AI_KEY_COMPUTE;
delete cfscordEnvironment.CFS_ECOSYSTEM_RESTORE_SAFE_MODE;
delete cfscordEnvironment.RENDER;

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
  const receiverProbe = await fetch(`${cfscordOrigin}/api/ecosystem/events/v1`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(receiverProbe.status, 401, `CFScord signed event receiver is enabled but rejects an unsigned probe; safe flags=${JSON.stringify({ runtime: cfscordEnvironment.CFS_ECOSYSTEM_RUNTIME, events: cfscordEnvironment.CFS_ECOSYSTEM_EVENTS_ENABLED, restoreSafeMode: cfscordEnvironment.CFS_ECOSYSTEM_RESTORE_SAFE_MODE || null, nodeEnv: cfscordEnvironment.NODE_ENV, hosted: Boolean(cfscordEnvironment.RENDER), hasEventKey: Boolean(cfscordEnvironment.CFS_ECOSYSTEM_WEBSITE_EVENT_KEY) })}; server log: ${logs.get("CFScord")?.text.slice(-1600) || "none"}`);

  // Exercise the CFScord account-deletion route against the same disposable
  // PostgreSQL 18 database and running application used by this two-product
  // acceptance. This is a separate synthetic account and cannot affect the
  // identity-browser fixtures or any hosted service.
  const deletionTest = spawnSync(process.execPath, ["--test", "tests/integration/account-deletion.test.mjs"], {
    cwd: cfscordRoot, env: { ...cfscordEnvironment, CFSCORD_INTEGRATION_TEST: "1", CFSCORD_TEST_URL: cfscordOrigin },
    encoding: "utf8", windowsHide: true, timeout: 90_000, maxBuffer: 8 * 1024 * 1024,
  });
  if (deletionTest.error || deletionTest.status !== 0) {
    const detail = safeLog(`${deletionTest.stdout || ""}\n${deletionTest.stderr || ""}\n${deletionTest.error?.message || ""}`);
    throw new Error(`Synthetic CFScord account-deletion integration failed: ${detail.slice(-4000)}`);
  }
  console.log("CFScord synthetic account-deletion HTTP/PostgreSQL 18 integration passed.");

  console.log("acceptance: launching Chromium");
  browser = await chromium.launch({ headless: true, args: ["--disable-gpu"], timeout: 20_000 });
  console.log("acceptance: Chromium ready");
  if (process.env.CFS_ECOSYSTEM_SPLIT_RESTORE_ONLY === "local") {
    // Keep the expensive restore rehearsal independently runnable. It still
    // uses the real Website and CFScord apps and creates its own linked
    // synthetic accounts, media grant, custom-format dumps and restored DBs.
    await assertSplitRestoreAcceptance(browser);
    console.log("Focused signed HTTP split-restore acceptance passed.");
  } else {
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
  const mappedSignIn = await currentCfscordUser(aContext);
  assert.equal(mappedSignIn?.email, userA.email.toLowerCase(), `mapped identity signs back into its original CFScord account; callback=${aPage.url()}; CFScord diagnostic=${logs.get("CFScord")?.diagnostic || "none"}; Website diagnostic=${logs.get("Website")?.diagnostic || "none"}; Website log tail=${logs.get("Website")?.text.slice(-1200) || "none"}`);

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
  const mediaLinkB = await pools[0].query("select version,status from cfscord_account_links where website_account_id=$1 and cfscord_account_id=$2 and status='active'", [userB.websiteId,userB.cfscordId]);
  assert.equal(mediaLinkB.rowCount,1,`consented local CFScord sign-in must activate the separate Website media-link record; safe CFScord diagnostic: ${logs.get("CFScord")?.diagnostic || "none"}`);
  const replayBody = { cfscord_account_id: userB.cfscordId, website_subject: userB.websiteId };
  const replayNonce = randomBytes(24).toString("base64url");
  const replayTimestamp = String(Math.floor(Date.now() / 1000));
  const replayPath = "/api/ecosystem/media/v1/library";
  const replaySignature = signEcosystemProductRequest({ key: Buffer.from(process.env.CFS_ECOSYSTEM_CFSCORD_SHARED_KEY, "hex"), timestamp: replayTimestamp, nonce: replayNonce, method: "POST", path: replayPath, body: replayBody });
  const replayHeaders = { "Content-Type": "application/json", "X-CFS-Product": "cfscord", "X-CFS-Timestamp": replayTimestamp, "X-CFS-Nonce": replayNonce, "X-CFS-Signature": replaySignature };
  assert.equal((await aContext.request.post(`${websiteOrigin}${replayPath}`, { headers: replayHeaders, data: replayBody })).status(), 200, "a valid signed product request is accepted once");
  const replayed = await aContext.request.post(`${websiteOrigin}${replayPath}`, { headers: replayHeaders, data: replayBody });
  assert.equal(replayed.status(), 401, "the same signed product request cannot be replayed");
  assert.equal((await replayed.json()).error, "ECOSYSTEM_REQUEST_REPLAYED");
  assert.notEqual(mappingA.rows[0].userId, mappingB.rows[0].userId, "two identities stay bound to separate CFScord users");
  await assertMusicAccountFlow(aPage, aContext, bContext, userA, userB, browser);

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
  await assertSplitRestoreAcceptance(browser);
  console.log("Website → CFScord isolated browser acceptance: PASS (two synthetic users, separate product databases, visible consent, session revocation, account linking, mapped sign-in, cancellation, cross-account denial, explicit link revocation, and source-pinned CFS Knowledge queries from both products). Replay/PKCE/signature/expiry negative paths remain covered by separate protocol and PostgreSQL tests.");
  }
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

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import { chromium } from "@playwright/test";

const { Pool } = pg;
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const databaseUrl = String(process.env.DATABASE_URL || "");
if (!databaseUrl) {
  console.log("Website Studio Playwright acceptance: SKIPPED (no explicit local DATABASE_URL; no website or database was contacted).");
  process.exit(0);
}
let parsed;
try { parsed = new URL(databaseUrl); } catch { throw new Error("REFUSED: DATABASE_URL is not a valid PostgreSQL URL."); }
assert(["127.0.0.1", "localhost", "::1"].includes(parsed.hostname), "Only a local database is accepted.");
assert.equal(parsed.port, "64549", "Only the verified local PostgreSQL port is accepted.");
assert(/^\/cfs_ws_browser_[0-9a-f]{20}$/.test(parsed.pathname), "Only a disposable Website Studio browser database is accepted.");
const sessionSecret = `studio-playwright-${randomUUID()}-session-secret`;
const password = `StudioBrowser_${randomUUID()}_2026`;
const adminEmail = `studio-admin-${randomUUID()}@example.test`;
const secondPassword = `StudioBrowser_${randomUUID()}_2026`;
const secondAdminEmail = `studio-admin-second-${randomUUID()}@example.test`;
const slug = `studio-browser-${randomUUID().slice(0, 8)}`;
const studioTitle = `Studio Browser ${randomUUID().slice(0, 8)}`;
const textV1 = `Studio text ${randomUUID().slice(0, 8)}`;
const textV2 = `Studio revision ${randomUUID().slice(0, 8)}`;
const creatorProductKey = `browser-creator-${randomUUID().slice(0, 8)}`;
const merchProductKey = `browser-merch-${randomUUID().slice(0, 8)}`;
const creatorProductTitle = `Browser Creator Draft ${randomUUID().slice(0, 8)}`;
const merchProductTitle = `Browser Merch Draft ${randomUUID().slice(0, 8)}`;
const uploadRoot = resolve(tmpdir(), `cfs-zockt-studio-playwright-${randomUUID()}`);
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

async function freePort() {
  return await new Promise((resolvePort, reject) => {
    const listener = createServer();
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", () => {
      const port = listener.address().port;
      listener.close(error => error ? reject(error) : resolvePort(port));
    });
  });
}

async function api(base, method, pathname, { body, cookie = "" } = {}) {
  const headers = { origin: base };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { text: text.slice(0, 500) }; }
  const setCookies = response.headers.getSetCookie?.() || (response.headers.get("set-cookie") ? [response.headers.get("set-cookie")] : []);
  return { status: response.status, data, cookie: setCookies[0]?.split(";")[0] || "" };
}

async function waitReady(base, server) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Website Studio Playwright server exited during startup (exit=${server.exitCode}). See child process output.`);
    try { if ((await api(base, "GET", "/api/ready")).status === 200) return; } catch {}
    await delay(100);
  }
  throw new Error("Website Studio Playwright server did not become ready.");
}

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const serverEnvironment = {
  ...process.env,
  HOST: "127.0.0.1",
  PORT: String(port),
  DATABASE_URL: databaseUrl,
  DATABASE_SSL: "false",
  NODE_ENV: "test",
  SESSION_SECRET: sessionSecret,
  ASSET_UPLOAD_ROOT: uploadRoot,
  MIGRATION_BASELINE_ON_START: "no",
  CFS_CI_DATABASE_ACCEPTANCE: "yes",
  CFS_CI_ADMIN_EMAILS: [adminEmail, secondAdminEmail].join(",")
};
const launchServer = () => spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: serverEnvironment,
  stdio: ["ignore", "inherit", "inherit"]
});
let server = launchServer();
async function restartWebsite() {
  const previousServer = server;
  if (previousServer.exitCode === null) {
    previousServer.kill("SIGTERM");
    await new Promise(resolveExit => previousServer.once("exit", resolveExit));
  }
  server = launchServer();
  await waitReady(base, server);
}
const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 3 });
let browser = null;

try {
  await mkdir(uploadRoot, { recursive: true });
  await waitReady(base, server);
  const registration = await api(base, "POST", "/api/account/register", { body: { email: adminEmail, password, display_name: "Synthetic Studio Admin", terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true } });
  assert.equal(registration.status, 201, JSON.stringify(registration.data));
  const cookie = registration.cookie;
  const accountId = registration.data.account.id;
  await pool.query("update accounts set role='admin',email_verified_at=now() where id=$1", [accountId]);
  const elevation = await api(base, "POST", "/api/admin/creator-suite/elevation", { cookie, body: { password } });
  assert.equal(elevation.status, 200, JSON.stringify(elevation.data));
  const secondRegistration = await api(base, "POST", "/api/account/register", { body: { email: secondAdminEmail, password: secondPassword, display_name: "Synthetic Second Studio Admin", terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true } });
  assert.equal(secondRegistration.status, 201, JSON.stringify(secondRegistration.data));
  const secondCookie = secondRegistration.cookie;
  const secondAccountId = secondRegistration.data.account.id;
  await pool.query("update accounts set role='admin',email_verified_at=now() where id=$1", [secondAccountId]);
  const secondElevation = await api(base, "POST", "/api/admin/creator-suite/elevation", { cookie: secondCookie, body: { password: secondPassword } });
  assert.equal(secondElevation.status, 200, JSON.stringify(secondElevation.data));

  browser = await chromium.launch({ headless: true, args: ["--disable-gpu"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: "cfs_session", value: cookie.slice(cookie.indexOf("=") + 1), url: base, httpOnly: true, sameSite: "Lax" }]);
  let page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("dialog", async dialog => {
    const message = dialog.message();
    let answer = "";
    if (message.includes("Welche Revision")) answer = "2";
    else if (message.includes("Name der Vorlage")) answer = "Browser Vorlage";
    else if (message.includes("Technischer Vorlagen-Key")) answer = `browser-template-${randomUUID().slice(0, 8)}`;
    else if (message.includes("Name der Komponente")) answer = "Browser Komponente";
    else if (message.includes("Technischer Komponenten-Key")) answer = `browser-component-${randomUUID().slice(0, 8)}`;
    else if (message.includes("lokal veroeffentlichen") || message.includes("lokal veröffentlichen")) answer = true;
    else answer = true;
    await dialog.accept(String(answer));
  });
  const waitNotice = async (selector, fragment) => {
    try {
      await page.waitForFunction(({ selector: target, fragment: text }) => (document.querySelector(target)?.textContent || "").includes(text), { selector, fragment });
    } catch (error) {
      const visibleNotice = await page.locator(selector).textContent().catch(() => "");
      const navigationRows = await page.locator("#studioNavList .studio-nav-row").evaluateAll(rows => rows.map(row => ({ location: row.dataset.location, label: row.querySelector("[data-nav-label]")?.value, href: row.querySelector("[data-nav-href]")?.value }))).catch(() => []);
      throw new Error(`${error.message} Visible notice: ${visibleNotice} Navigation: ${JSON.stringify(navigationRows)}`);
    }
  };

  await page.goto(`${base}/pages/website-studio.html`);
  await page.waitForFunction(() => document.querySelector("main")?.dataset.studioAvailable === "true" && !document.querySelector("#studioNew")?.disabled);
  const existingPageButton = page.locator("#studioExistingPages button[data-import-page]").first();
  const existingPageSelected = await existingPageButton.count() > 0;
  if (existingPageSelected) {
    await existingPageButton.click();
    await waitNotice("#studioNotice", "Bestehende Seite übernommen:");
    await page.locator("#studioCanvas [data-node-path]").first().waitFor();
  }
  await page.locator("#studioNew").click();
  await page.locator("#studioDialog").waitFor({ state: "visible" });
  await page.locator("#studioNewForm input[name=slug]").fill(slug);
  await page.locator("#studioNewForm input[name=title]").fill(studioTitle);
  await page.locator("#studioNewForm button[type=submit]").click();
  await page.waitForFunction(({ title, slug }) => document.querySelector("#studioCanvasTitle")?.textContent === title && document.querySelector("#studioRevision")?.textContent.startsWith("Revision 1 ·") && document.querySelector("#studioPageList button.active")?.innerText.includes("/" + slug) && document.querySelector("#studioDialog")?.hidden === true, { title: studioTitle, slug });
  await page.locator("#studioCanvas [data-node-path]").first().click();
  await page.locator("#studioProperties textarea[data-prop=text]").fill(textV1);
  await Promise.all([
    page.waitForResponse(response => response.url().includes("/api/admin/website-studio/pages/") && response.request().method() === "PUT" && response.status() === 200),
    page.locator("#studioSave").click()
  ]);
  await page.waitForFunction(({ title, text }) => document.querySelector("#studioCanvasTitle")?.textContent === title && document.querySelector("#studioRevision")?.textContent.startsWith("Revision 2 ·") && document.querySelector("#studioNotice")?.textContent.includes("Entwurf gespeichert") && document.querySelector("#studioCanvas")?.innerText.includes(text), { title: studioTitle, text: textV1 });
  await page.locator("#studioCanvas [data-node-path]").first().click();
  await page.locator("#studioProperties textarea[data-prop=text]").fill(textV2);
  await Promise.all([
    page.waitForResponse(response => response.url().includes("/api/admin/website-studio/pages/") && response.request().method() === "PUT" && response.status() === 200),
    page.locator("#studioSave").click()
  ]);
  await page.waitForFunction(({ title, text }) => document.querySelector("#studioCanvasTitle")?.textContent === title && document.querySelector("#studioRevision")?.textContent.startsWith("Revision 3 ·") && document.querySelector("#studioNotice")?.textContent.includes("Entwurf gespeichert") && document.querySelector("#studioCanvas")?.innerText.includes(text), { title: studioTitle, text: textV2 });
  const activePageId = await page.locator("#studioPageList button.active").getAttribute("data-page-id");
  assert(activePageId, "The newly created Website Studio page must remain selected after saving.");
  const savedVersions = await api(base, "GET", `/api/admin/website-studio/pages/${encodeURIComponent(activePageId)}/versions`, { cookie });
  const revisionOneDraft = (savedVersions.data.versions || []).find(item => Number(item.revision) === 2);
  assert.equal(revisionOneDraft?.document?.children?.[0]?.text, textV1, "Revision 2 must contain the first saved text before restore.");
  await Promise.all([
    page.waitForResponse(response => response.url().includes("/versions") && response.request().method() === "POST" && response.status() === 200),
    page.locator("#studioVersions").click()
  ]);
  await waitNotice("#studioNotice", "Revision 2 als neuer Entwurf wiederhergestellt.");
  const restoredCanvasText = await page.locator("#studioCanvas").innerText();
  assert(restoredCanvasText.includes(textV1), `Website Studio version restore did not restore the earlier text. Expected=${textV1}; actual=${restoredCanvasText}`);
  await page.locator("#studioCanvas [data-node-path]").first().click();

  await page.locator("#studioPreviewMode").selectOption("mobile");
  await page.locator("#studioCanvas .studio-canvas-preview.mobile").waitFor();
  await page.locator("#studioPreviewMode").selectOption("desktop");
  await page.locator("#studioCanvas .studio-canvas-preview.desktop").waitFor();
  await page.locator("#studioPageBackground").fill("/assets/img/brand/cfs-site-background-r110.webp");
  await page.locator("#studioPageBackground").dispatchEvent("change");
  await page.locator('#studioComponents button[data-component-type="section"]').click();
  const sectionNode = page.locator("#studioCanvas [data-node-path]").last();
  await sectionNode.click();
  await page.locator("#studioProperties [data-move-up]").click();
  await Promise.all([
    page.waitForResponse(response => response.url().includes("/api/admin/website-studio/pages/") && response.request().method() === "PUT" && response.status() === 200),
    page.locator("#studioSave").click()
  ]);
  await waitNotice("#studioNotice", "Entwurf gespeichert");
  console.log("Website Studio: page edit, version restore, preview and component reorder passed.");

  await page.locator("#studioDesignBackground").fill("/assets/img/brand/cfs-site-background-r110.webp");
  await page.locator("#studioDesignFont").fill("Arial, sans-serif");
  await page.locator("#studioDesignAccent").fill("#00ffcc");
  await page.locator("#studioHeaderTitle").fill("Studio Header Test");
  await page.locator("#studioFooterText").fill("Studio Footer Test");
  await page.locator("#studioDesignSave").click();
  await waitNotice("#studioNotice", "Globaler Designentwurf gespeichert");
  assert.equal(await page.locator("#studioDesignFont").inputValue(), "Arial, sans-serif");
  assert.equal(await page.locator("#studioDesignAccent").inputValue(), "#00ffcc");
  await page.locator("#studioDesignRestore").click();
  await waitNotice("#studioNotice", "Ursprüngliches CFS-Design als neuer lokaler Entwurf gespeichert.");
  await page.waitForFunction(() => document.querySelector("#studioDesignFont")?.value === "Inter, system-ui, sans-serif" && document.querySelector("#studioDesignAccent")?.value === "#18d7f0");

  const addNavigation = async (location, label, href) => {
    await page.locator("#studioNavLocation").selectOption(location);
    await page.locator("#studioNavAdd").click();
    const row = page.locator(`#studioNavList .studio-nav-row[data-location="${location}"]`).last();
    await row.locator("[data-nav-label]").fill(label);
    await row.locator("[data-nav-href]").fill(href);
  };
  await addNavigation("primary", "Studio Start", "/");
  await addNavigation("footer", "Studio Footer", "/pages/about.html");
  await addNavigation("mobile", "Studio Mobile", "/pages/dashboard.html");
  await page.locator("#studioNavSave").click();
  await waitNotice("#studioNotice", "Navigation gespeichert");
  assert(await page.locator('#studioNavList .studio-nav-row[data-location="footer"]').count() >= 1);
  assert(await page.locator('#studioNavList .studio-nav-row[data-location="mobile"]').count() >= 1);

  await page.locator("#studioSaveTemplate").click();
  await waitNotice("#studioNotice", "Vorlage als Entwurf gespeichert");
  await page.locator("#studioSaveComponent").click();
  await waitNotice("#studioNotice", "Komponente als Entwurf gespeichert");

  await page.locator("#studioMediaFile").setInputFiles({ name: "studio-browser.png", mimeType: "image/png", buffer: png });
  await page.locator("#studioMediaAlt").fill("Synthetisches Studio-Testbild");
  await page.locator("#studioMediaUpload").click();
  await waitNotice("#studioNotice", "Bild sicher als Website-Medium registriert");
  const uploadedMediaUrl = await page.locator("#studioMediaList button[data-use-page-background]").first().getAttribute("data-use-page-background");
  await page.locator("#studioMediaList button[data-use-page-background]").first().click();
  assert.equal(await page.locator("#studioPageBackground").inputValue(), uploadedMediaUrl);
  await page.locator("#studioMediaList button[data-use-global-background]").first().click();
  assert.equal(await page.locator("#studioDesignBackground").inputValue(), uploadedMediaUrl);
  await page.locator("#studioDesignSave").click();
  await waitNotice("#studioNotice", "Globaler Designentwurf gespeichert");
  await page.locator('#studioComponents button[data-component-type="image"]').click();
  await page.locator("#studioMediaList button[data-use-media]").first().click();
  await page.locator("#studioMediaFile").setInputFiles({ name: "studio-browser-replacement.png", mimeType: "image/png", buffer: png });
  await page.locator("#studioMediaAlt").fill("Synthetisches Ersatzbild");
  await page.locator("#studioMediaUpload").click();
  await waitNotice("#studioNotice", "Bild sicher als Website-Medium registriert");
  assert.equal(await page.locator("#studioMediaList button[data-use-media]").count(), 2);
  const replacementMedia = page.locator("#studioMediaList .studio-media-row").filter({ hasText: "Synthetisches Ersatzbild" }).locator("button[data-use-media]");
  const replacementMediaUrl = await replacementMedia.getAttribute("data-use-media");
  assert(replacementMediaUrl && replacementMediaUrl !== uploadedMediaUrl, "The replacement must be a distinct uploaded asset.");
  await replacementMedia.click();
  await Promise.all([
    page.waitForResponse(response => response.url().includes("/api/admin/website-studio/pages/") && response.request().method() === "PUT" && response.status() === 200),
    page.locator("#studioSave").click()
  ]);
  await waitNotice("#studioNotice", "Entwurf gespeichert");
  console.log("Website Studio: design, navigation, templates and media editing passed.");
  assert.equal(await page.locator("#studioPublish").isEnabled(), true, "A confirmed page save must enable publication when no newer edits remain.");
  await page.locator("#studioPublish").click();
  await waitNotice("#studioNotice", "Entwurf veröffentlicht");
  const publicContent = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
  assert.equal(publicContent.status, 200, JSON.stringify(publicContent.data));
  assert.equal(publicContent.data.available, true, "Locally published Website Studio page must be publicly readable in the isolated database.");
  const publishedSnapshot = (await pool.query("select p.published_revision,v.document from website_studio_pages p join website_studio_page_versions v on v.page_id=p.id and v.account_id=p.account_id and v.revision=p.published_revision and v.state='published' where p.id=$1 and p.account_id=$2", [activePageId, accountId])).rows[0];
  assert(publishedSnapshot?.published_revision, "A published page must have a stable published revision.");
  const draftDocument = { ...publishedSnapshot.document, children: [{ type: "text", text: `Private draft ${randomUUID().slice(0, 8)}` }] };
  const pageBeforeDraft = (await pool.query("select revision,published_revision from website_studio_pages where id=$1 and account_id=$2", [activePageId, accountId])).rows[0];
  const draftSave = await api(base, "PUT", `/api/admin/website-studio/pages/${encodeURIComponent(activePageId)}`, { cookie, body: { expected_revision: Number(pageBeforeDraft.revision), document: draftDocument } });
  assert.equal(draftSave.status, 200, JSON.stringify(draftSave.data));
  assert.equal(draftSave.data.page.status, "published", "Saving a new draft must keep the existing page publication status.");
  assert.equal(Number(draftSave.data.page.published_revision), Number(pageBeforeDraft.published_revision));
  const publicAfterDraft = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
  assert.deepEqual(publicAfterDraft.data.content, publicContent.data.content, "A private page draft must not change the public page.");
  const restoredDraft = await api(base, "POST", `/api/admin/website-studio/pages/${encodeURIComponent(activePageId)}/versions`, { cookie, body: { expected_revision: Number(draftSave.data.page.revision), target_revision: Number(publishedSnapshot.published_revision) } });
  assert.equal(restoredDraft.status, 200, JSON.stringify(restoredDraft.data));
  const republished = await api(base, "POST", `/api/admin/website-studio/pages/${encodeURIComponent(activePageId)}/publish`, { cookie, body: { expected_revision: Number(restoredDraft.data.page.revision) } });
  assert.equal(republished.status, 200, JSON.stringify(republished.data));
  const publicAfterRestore = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
  assert.deepEqual(publicAfterRestore.data.content, publicContent.data.content, "Explicitly republishing the restored version must restore the earlier public output.");

  // A distinct asset used only in the global workspace must not be public
  // until explicit publication; no page revision references this file.
  await page.locator("#studioMediaFile").setInputFiles({ name: "workspace-only.png", mimeType: "image/png", buffer: png });
  await page.locator("#studioMediaAlt").fill("Workspace only image");
  await page.locator("#studioMediaUpload").click();
  await waitNotice("#studioNotice", "Bild sicher als Website-Medium registriert");
  const workspaceMediaUrl = await page.locator("#studioMediaList .studio-media-row").filter({ hasText: "Workspace only image" }).locator("button[data-use-media]").getAttribute("data-use-media");
  assert(workspaceMediaUrl && ![uploadedMediaUrl, replacementMediaUrl].includes(workspaceMediaUrl));
  assert.equal((await fetch(base + workspaceMediaUrl)).status, 401, "Unpublished workspace-only asset must remain private.");
  const workspaceBeforeDraft = (await api(base, "GET", "/api/admin/website-studio/workspace", { cookie })).data;
  const privateDesignTitle = `Private design draft ${randomUUID().slice(0, 8)}`;
  const privateNavigationLabel = `Private navigation draft ${randomUUID().slice(0, 8)}`;
  const privateNavigation = ["primary", "footer", "mobile"].map(location => ({
    location,
    expected_revision: Number(workspaceBeforeDraft.navigation.find(item => item.location === location)?.revision || 0),
    document: [{ label: privateNavigationLabel, href: workspaceMediaUrl, visible: true }]
  }));
  const workspaceDraft = await api(base, "PUT", "/api/admin/website-studio/workspace", { cookie, body: {
    design: { expected_revision: Number(workspaceBeforeDraft.design.revision || 0), document: { ...workspaceBeforeDraft.design.document, logo: workspaceMediaUrl, header: { ...(workspaceBeforeDraft.design.document.header || {}), title: privateDesignTitle } } },
    navigation: privateNavigation
  } });
  assert.equal(workspaceDraft.status, 200, JSON.stringify(workspaceDraft.data));
  const publicBeforeWorkspacePublish = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
  assert.notEqual(publicBeforeWorkspacePublish.data.design?.header?.title, privateDesignTitle, "A design draft must remain private before explicit workspace publication.");
  assert(!JSON.stringify(publicBeforeWorkspacePublish.data.navigation || []).includes(privateNavigationLabel), "A navigation draft must remain private before explicit workspace publication.");
  assert.equal((await fetch(base + workspaceMediaUrl)).status, 401, "Saving the workspace draft must not publish the image.");
  const workspacePublish = await api(base, "POST", "/api/admin/website-studio/workspace/publish", { cookie, body: {
    design: { expected_revision: Number(workspaceDraft.data.design.revision) },
    navigation: workspaceDraft.data.navigation.map(item => ({ location: item.location, expected_revision: Number(item.revision) }))
  } });
  assert.equal(workspacePublish.status, 200, JSON.stringify(workspacePublish.data));
  const publicAfterWorkspacePublish = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
  assert.equal(publicAfterWorkspacePublish.data.design?.header?.title, privateDesignTitle);
  assert(JSON.stringify(publicAfterWorkspacePublish.data.navigation || []).includes(privateNavigationLabel));
  assert.equal(publicAfterWorkspacePublish.data.design.logo, workspaceMediaUrl);
  assert.equal((await fetch(base + workspaceMediaUrl)).status, 200, "Explicitly published workspace-only media must be served anonymously.");
  const workspaceDraftForConflict = await api(base, "PUT", "/api/admin/website-studio/workspace", { cookie, body: {
    design: { expected_revision: Number(workspacePublish.data.workspace.design.revision), document: { ...workspacePublish.data.workspace.design.document, header: { ...(workspacePublish.data.workspace.design.document.header || {}), title: `Conflict design ${randomUUID().slice(0, 8)}` } } },
    navigation: workspacePublish.data.workspace.navigation.map(item => ({ location: item.location, expected_revision: Number(item.revision), document: [{ label: `Conflict ${item.location}`, href: "/", visible: true }] }))
  } });
  assert.equal(workspaceDraftForConflict.status, 200, JSON.stringify(workspaceDraftForConflict.data));
  const conflictLocation = workspaceDraftForConflict.data.navigation[0];
  const workspaceConflict = await api(base, "POST", "/api/admin/website-studio/workspace/publish", { cookie, body: {
    design: { expected_revision: Number(workspaceDraftForConflict.data.design.revision) },
    navigation: workspaceDraftForConflict.data.navigation.map(item => ({ location: item.location, expected_revision: item.location === conflictLocation.location ? Number(item.revision) + 1 : Number(item.revision) }))
  } });
  assert.equal(workspaceConflict.status, 409, JSON.stringify(workspaceConflict.data));
  const workspaceAfterConflict = (await api(base, "GET", "/api/admin/website-studio/workspace", { cookie })).data;
  assert.equal(Number(workspaceAfterConflict.design.published_revision), Number(workspacePublish.data.workspace.design.published_revision));
  assert.equal(workspaceAfterConflict.design.published_document.header.title, privateDesignTitle, "A workspace revision conflict must roll back the design publication atomically.");

  const foreignStoragePath = `foreign-${randomUUID().slice(0, 8)}.png`;
  await pool.query("insert into website_studio_media(account_id,asset_key,storage_path,mime_type,alt_text,metadata,visibility) values($1,$2,$3,'image/png','foreign', '{}'::jsonb, 'private')", [secondAccountId, `foreign-${randomUUID()}`, foreignStoragePath]);
  const foreignPage = await api(base, "POST", "/api/admin/website-studio/pages", { cookie, body: { slug: `foreign-${randomUUID().slice(0, 8)}`, title: "Foreign media rejection", document: { version: 1, children: [{ type: "image", src: `/assets/uploads/${foreignStoragePath}`, alt: "foreign" }] } } });
  assert.equal(foreignPage.status, 201, JSON.stringify(foreignPage.data));
  const foreignPublish = await api(base, "POST", `/api/admin/website-studio/pages/${encodeURIComponent(foreignPage.data.page.id)}/publish`, { cookie, body: { expected_revision: 1 } });
  assert.equal(foreignPublish.status, 409, JSON.stringify(foreignPublish.data));
  assert.equal(foreignPublish.data.error, "WEBSITE_MEDIA_REFERENCE_NOT_OWNED");

  const getWorkspace = async () => (await api(base, "GET", "/api/admin/website-studio/workspace", { cookie })).data;
  const publishWorkspace = async workspace => api(base, "POST", "/api/admin/website-studio/workspace/publish", { cookie, body: {
    design: { expected_revision: Number(workspace.design.revision) },
    navigation: workspace.navigation.map(item => ({ location: item.location, expected_revision: Number(item.revision) }))
  } });
  const cleanWorkspace = await getWorkspace();
  const foreignDesignDraft = await api(base, "PUT", "/api/admin/website-studio/workspace", { cookie, body: {
    design: { expected_revision: Number(cleanWorkspace.design.revision), document: { ...cleanWorkspace.design.document, logo: `/assets/uploads/${foreignStoragePath}` } }, navigation: []
  } });
  assert.equal(foreignDesignDraft.status, 200);
  const foreignDesignPublish = await publishWorkspace(foreignDesignDraft.data);
  assert.equal(foreignDesignPublish.status, 409);
  assert.equal(foreignDesignPublish.data.error, "WEBSITE_MEDIA_REFERENCE_NOT_OWNED");
  const beforeForeignNav = await getWorkspace();
  const foreignNavDraft = await api(base, "PUT", "/api/admin/website-studio/workspace", { cookie, body: {
    design: { expected_revision: Number(beforeForeignNav.design.revision), document: cleanWorkspace.design.document },
    navigation: beforeForeignNav.navigation.map(item => ({ location: item.location, expected_revision: Number(item.revision), document: [{ label: "Foreign asset", href: `/assets/uploads/${foreignStoragePath}`, visible: true }] }))
  } });
  assert.equal(foreignNavDraft.status, 200);
  const foreignNavPublish = await publishWorkspace(foreignNavDraft.data);
  assert.equal(foreignNavPublish.status, 409);
  assert.equal(foreignNavPublish.data.error, "WEBSITE_MEDIA_REFERENCE_NOT_OWNED");
  const afterForeignNav = await getWorkspace();
  assert.deepEqual(afterForeignNav.design.published_document, cleanWorkspace.design.published_document, "Foreign navigation must roll back design publication.");
  assert.deepEqual(afterForeignNav.navigation.map(item => item.published_document), cleanWorkspace.navigation.map(item => item.published_document));
  const recoveredWorkspace = await api(base, "PUT", "/api/admin/website-studio/workspace", { cookie, body: {
    navigation: afterForeignNav.navigation.map(item => ({ location: item.location, expected_revision: Number(item.revision), document: cleanWorkspace.navigation.find(previous => previous.location === item.location).document }))
  } });
  assert.equal(recoveredWorkspace.status, 200);

  const privateStoragePath = `private-${randomUUID().slice(0, 8)}.png`;
  await pool.query("insert into website_studio_media(account_id,asset_key,storage_path,mime_type,alt_text,metadata,visibility) values($1,$2,$3,'image/png','private', '{}'::jsonb, 'private')", [accountId, `private-${randomUUID()}`, privateStoragePath]);
  const privatePage = await api(base, "POST", "/api/admin/website-studio/pages", { cookie, body: { slug: `private-media-${randomUUID().slice(0, 8)}`, title: "Private media guard", document: { version: 1, children: [{ type: "image", src: `/assets/uploads/${privateStoragePath}`, alt: "private" }] } } });
  assert.equal(privatePage.status, 201, JSON.stringify(privatePage.data));
  await pool.query("update website_studio_pages set status='published',published_revision=1 where id=$1 and account_id=$2", [privatePage.data.page.id, accountId]);
  await pool.query("update website_studio_page_versions set state='published' where page_id=$1 and account_id=$2 and revision=1", [privatePage.data.page.id, accountId]);
  const privatePublic = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(privatePage.data.page.slug)}`);
  assert.equal(privatePublic.data.available, false, "Public output must reject an unpublished media reference.");
  // Simulate an inconsistent legacy published design snapshot in this isolated DB.
  const priorPublishedDesign = (await getWorkspace()).design.published_document;
  await pool.query("update website_studio_designs set published_document=$2::jsonb where account_id=$1", [accountId, JSON.stringify({ ...priorPublishedDesign, logo: `/assets/uploads/${privateStoragePath}` })]);
  try {
    const invalidWorkspacePublic = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
    assert.equal(invalidWorkspacePublic.data.available, false, "Public output must fail closed for an unpublished workspace media reference.");
  } finally {
    await pool.query("update website_studio_designs set published_document=$2::jsonb where account_id=$1", [accountId, JSON.stringify(priorPublishedDesign)]);
  }

  const duplicatePage = await api(base, "POST", "/api/admin/website-studio/pages", { cookie: secondCookie, body: { slug, title: "Second administrator same slug", document: { version: 1, children: [{ type: "text", text: "second admin" }] } } });
  assert.equal(duplicatePage.status, 201, JSON.stringify(duplicatePage.data));
  const duplicatePublish = await api(base, "POST", `/api/admin/website-studio/pages/${encodeURIComponent(duplicatePage.data.page.id)}/publish`, { cookie: secondCookie, body: { expected_revision: 1 } });
  assert.equal(duplicatePublish.status, 200, JSON.stringify(duplicatePublish.data));
  const ambiguousPublic = await api(base, "GET", `/api/public/site-content?slug=${encodeURIComponent(slug)}`);
  assert.equal(ambiguousPublic.data.available, false, "An ambiguous public slug must fail closed instead of selecting an arbitrary administrator website.");
  console.log("Website Studio: publication, draft privacy, rollback, account and media isolation passed.");
  const persistedPage = (await pool.query("select v.document from website_studio_pages p join website_studio_page_versions v on v.page_id=p.id and v.revision=p.revision where p.id=$1 and p.account_id=$2", [activePageId, accountId])).rows[0]?.document || {};
  const persistedDesign = (await pool.query("select document from website_studio_designs where account_id=$1", [accountId])).rows[0]?.document || {};
  assert.equal(persistedPage.background, uploadedMediaUrl, "Website Studio page background must be persisted before a server restart.");
  assert.equal(persistedDesign.background, uploadedMediaUrl, "Website Studio global background must be persisted before a server restart.");
  await restartWebsite();
  const workspaceAfterRestart = await api(base, "GET", "/api/admin/website-studio/workspace", { cookie });
  assert.equal(workspaceAfterRestart.status, 200, JSON.stringify(workspaceAfterRestart.data));
  assert.equal(workspaceAfterRestart.data.design?.document?.background, uploadedMediaUrl, "Website Studio global background must be returned after a server restart.");
  await page.reload();
  const reloadedPage = page.locator("#studioPageList button[data-page-id]").filter({ hasText: studioTitle }).first();
  await reloadedPage.waitFor();
  await reloadedPage.click();
  await page.locator("#studioCanvas [data-node-path]").first().waitFor();
  assert.equal(await page.locator("#studioPreviewMode").inputValue(), "desktop");
  assert.equal(await page.locator("#studioPageBackground").inputValue(), uploadedMediaUrl);
  assert.equal(await page.locator("#studioDesignBackground").inputValue(), uploadedMediaUrl);
  assert.equal(await page.locator("#studioMediaList button[data-use-media]").count(), 4, "Three uploaded assets and the private-media security fixture must survive restart.");
  for (const mediaUrl of [uploadedMediaUrl, replacementMediaUrl, workspaceMediaUrl, `/assets/uploads/${privateStoragePath}`]) {
    assert.equal(await page.locator(`#studioMediaList button[data-use-media="${mediaUrl}"]`).count(), 1, `Missing media after restart: ${mediaUrl}`);
  }
  assert(await page.locator('#studioNavList .studio-nav-row[data-location="footer"]').count() >= 1);
  assert(await page.locator('#studioNavList .studio-nav-row[data-location="mobile"]').count() >= 1);

  await page.close();
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("dialog", async dialog => {
    const message = dialog.message();
    await dialog.accept(message.includes("lokal veroeffentlichen") || message.includes("lokal verÃ¶ffentlichen") ? "true" : "true");
  });
  const rawShopResponse = await fetch(`${base}/pages/shop-admin.html`);
  const rawShop = await rawShopResponse.text();
  const shopResponse = await page.goto(`${base}/pages/shop-admin.html`);
  try {
    await page.locator("#shopProductForm").waitFor();
  } catch (error) {
    const shopBody = (await page.locator("body").innerText().catch(() => "")).slice(0, 1200);
    const cfsType = await page.evaluate(() => typeof window.CFS).catch(() => "evaluate_failed");
    const shopHtml = await page.content().catch(() => "");
    throw new Error(`${error.message} Shop status: ${shopResponse?.status() ?? "none"} Raw status: ${rawShopResponse.status} URL: ${page.url()} CFS: ${cfsType} Raw JSON: ${JSON.stringify(rawShop.slice(0, 1000))} HTML: ${shopHtml.slice(0, 1200)} Body: ${shopBody}`);
  }
  await page.locator("#shopProductImageFile").waitFor();
  const saveShopProduct = async (shop, key, title, category) => {
    await page.locator("[name=shop]").selectOption(shop);
    await page.locator("[name=product_key_input]").fill(key);
    await page.locator("[name=title]").fill(title);
    await page.locator("[name=description]").fill("Isolierter Browser-Testentwurf.");
    await page.locator("[name=categories]").fill(category);
    await page.locator("#shopVariantAdd").click();
    await page.locator("[data-variant-key]").last().fill("standard");
    await page.locator("[data-variant-label]").last().fill("Standard");
    await page.locator("#shopProductImageFile").setInputFiles({ name: `${shop}-browser.png`, mimeType: "image/png", buffer: png });
    await page.locator("#shopProductImageUpload").click();
    await page.waitForFunction(() => (document.querySelector("[name=images]")?.value || "").startsWith("/assets/uploads/"));
    await page.locator("#shopProductForm button[type=submit]").click();
    await page.locator("#shopProductList").getByText(title, { exact: false }).waitFor();
  };
  await saveShopProduct("creator", creatorProductKey, creatorProductTitle, "Browser-Test, Creator");
  await page.locator("#shopProductReset").click();
  await saveShopProduct("merch", merchProductKey, merchProductTitle, "Browser-Test, Merch");
  await page.locator(`[data-edit-product="${creatorProductKey}"]`).click();
  await page.locator("[name=description]").fill("Bearbeiteter isolierter Creator-Entwurf.");
  await page.locator("[name=categories]").fill("Browser-Test, Creator, Bearbeitet");
  await page.locator("[data-variant-label]").first().fill("Aktualisierte Standardvariante");
  await page.locator("#shopProductImageFile").setInputFiles({ name: "creator-browser-replacement.png", mimeType: "image/png", buffer: png });
  await page.locator("#shopProductImageUpload").click();
  await page.waitForFunction(() => (document.querySelector("[name=images]")?.value || "").split(",").filter(Boolean).length >= 2);
  await page.locator("#shopProductForm button[type=submit]").click();
  await page.locator("#shopProductList").getByText("Bearbeiteter isolierter Creator-Entwurf.", { exact: false }).waitFor();
  await page.reload();
  await page.locator("#shopProductList").getByText(creatorProductTitle, { exact: false }).waitFor();
  await page.locator("#shopProductList").getByText(merchProductTitle, { exact: false }).waitFor();
  await page.locator(`[data-edit-product="${creatorProductKey}"]`).click();
  await page.locator("#shopProductForm").waitFor();
  await page.locator("[name=categories]").waitFor();
  assert.equal(await page.locator("[name=description]").inputValue(), "Bearbeiteter isolierter Creator-Entwurf.");
  const editedCategories = await page.locator("[name=categories]").inputValue();
  assert(editedCategories.includes("Bearbeitet"));
  assert.equal(await page.locator("[data-variant-label]").first().inputValue(), "Aktualisierte Standardvariante");
  assert((await page.locator("[name=images]").inputValue()).split(",").filter(Boolean).length >= 2);

  const studioState = (await pool.query("select p.status,p.published_revision,(select count(*) from website_studio_page_versions v where v.page_id=p.id) as versions from website_studio_pages p where p.account_id=$1 and p.slug=$2", [accountId, slug])).rows[0];
  const mediaCount = Number((await pool.query("select count(*)::int as count from website_studio_media where account_id=$1", [accountId])).rows[0].count);
  const templateCount = Number((await pool.query("select count(*)::int as count from website_studio_templates where account_id=$1", [accountId])).rows[0].count);
  const componentCount = Number((await pool.query("select count(*)::int as count from website_studio_components where account_id=$1", [accountId])).rows[0].count);
  const products = (await pool.query("select product_key,payload->>'shop' as shop,status,description,payload from shop_products where product_key = any($1::text[])", [[creatorProductKey, merchProductKey]])).rows;
  assert.equal(studioState.status, "published");
  assert(Number(studioState.versions) >= 3);
  assert.equal(mediaCount, 4, "Three uploaded assets plus one deliberately private guard fixture belong to the first administrator.");
  assert.equal(templateCount, 1);
  assert.equal(componentCount, 1);
  assert.deepEqual(products.map(row => row.shop).sort(), ["creator", "merch"]);
  const editedProduct = products.find(row => row.product_key === creatorProductKey);
  assert.equal(editedProduct?.description, "Bearbeiteter isolierter Creator-Entwurf.");
  assert((editedProduct?.payload?.categories || []).includes("Bearbeitet"));
  assert.equal(editedProduct?.payload?.variants?.[0]?.label, "Aktualisierte Standardvariante");
  assert((editedProduct?.payload?.images || []).length >= 2);
  console.log(JSON.stringify({ status: "PASS", studio: { existing_page_selection: existingPageSelected, created: true, text_revision: true, preview_desktop_mobile: true, page_background: true, sections_reordered: true, global_design_saved_restored: true, navigation_header_footer_mobile: true, media_upload_replace: true, template: true, component: true, published_and_publicly_readable: true, draft_keeps_publication: true, restore_and_republish: true, workspace_drafts_private: true, atomic_revision_conflict: true, ambiguous_slug_rejected: true, foreign_media_rejected: true, private_media_rejected: true, workspace_only_media_delivery: true, foreign_workspace_design_rejected: true, foreign_workspace_navigation_rollback: true, invalid_published_workspace_rejected: true, reload: true, server_restart_reopen: true, versions: Number(studioState.versions) }, shops: { shared_catalog: true, creator_draft: true, merch_draft: true, images: true, image_replace: true, description_edit: true, categories: true, variants: true, commerce: false, billing: false } }));
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server.exitCode === null) server.kill("SIGTERM");
  if (server.exitCode === null) await new Promise(resolveExit => server.once("exit", resolveExit)).catch(() => {});
  await pool.query("delete from accounts where email = any($1::text[])", [[adminEmail, secondAdminEmail]]).catch(() => {});
  await pool.end().catch(() => {});
  await rm(uploadRoot, { recursive: true, force: true }).catch(() => {});
}


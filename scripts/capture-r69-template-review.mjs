import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("../", import.meta.url));
const evidence = process.env.CFS_TEMPLATE_EVIDENCE_DIR;
if (!evidence) throw new Error("Set CFS_TEMPLATE_EVIDENCE_DIR to a local review folder.");
await mkdir(evidence, { recursive: true });
const probe = net.createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
const base = `http://127.0.0.1:${port}`;
const child = spawn("node", ["scripts/start.js"], {
  cwd: root,
  env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", APP_BASE_URL: base, DATABASE_URL: "", DATABASE_SSL: "false", SESSION_SECRET: "isolated-template-review-only", NODE_ENV: "test", MIGRATION_BASELINE_ON_START: "no", RENDER: "", RENDER_SERVICE_ID: "" },
  stdio: "ignore",
  windowsHide: true
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error(`Local preview server exited with ${child.exitCode}`);
    try { ready = (await fetch(`${base}/api/health`)).ok; } catch {}
    if (ready) break;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert(ready, "Local no-database preview server did not start.");
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  let apiRouteHit = false;
  let syntheticBundleNumber = 0;
  let syntheticTemplateNumber = 0;
  const syntheticTemplates = [];
  const uploadedFixture = path.join(root, "assets/img/cfs-design-library/backgrounds/abendstudio/kupfer.webp");
  const syntheticAsset = { id: "a".repeat(48), name: "Synthetic creator upload.webp", original_name: "Synthetic creator upload.webp", media_type: "image", url: `/widget-assets/${"a".repeat(48)}`, size_bytes: 4096 };
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.route("**/api/creator/universal-builder", route => { apiRouteHit = true; return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true,
    access: { plan: "FREE" },
    designs: [{ key: "blitze", label: "Blitze", accent: "#28b7ff", second: "#f4f8ff", surface: "#071827" }],
    platforms: [{ key: "obs", short_label: "OBS", label: "OBS Studio", kind: "static" }],
    registry: [], assets: [], bundles: [], templates: syntheticTemplates
  }) }); });
  await page.route("**/api/creator/universal-builder/bundles", route => {
    if (route.request().method() !== "POST") return route.continue();
    const body = route.request().postDataJSON();
    const config = body?.config || {};
    const bundle = { id: `synthetic-template-${++syntheticBundleNumber}`, name: body?.name || "Template review", version: 1, design_key: config.design_key, platforms: config.platforms, elements: config.elements, widget_refs: [], settings: config.settings };
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, bundle }) });
  });
  await page.route("**/api/creator/universal-builder/templates", route => {
    if (route.request().method() !== "POST") return route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ error: "METHOD_NOT_ALLOWED" }) });
    const body = route.request().postDataJSON();
    const template = { id: `synthetic-personal-template-${++syntheticTemplateNumber}`, name: body?.name || "Meine Vorlage", category: body?.category || "custom", type: "universal_template", version: 1, design_key: body?.config?.design_key, platforms: body?.config?.platforms, elements: body?.config?.elements, widget_refs: body?.config?.widget_refs || [], settings: body?.config?.settings || {} };
    syntheticTemplates.unshift(template);
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, template }) });
  });
  await page.route("**/api/creator/universal-builder/templates/*", route => {
    const method = route.request().method();
    const id = route.request().url().split("/").at(-1);
    const index = syntheticTemplates.findIndex(row => row.id === id);
    if (method === "PATCH" && index >= 0) {
      const body = route.request().postDataJSON();
      if (body?.version !== syntheticTemplates[index].version) return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "BUNDLE_VERSION_CONFLICT" }) });
      syntheticTemplates[index] = { ...syntheticTemplates[index], name: body?.name || syntheticTemplates[index].name, category: body?.category || syntheticTemplates[index].category, version: syntheticTemplates[index].version + 1 };
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, template: syntheticTemplates[index] }) });
    }
    if (method !== "DELETE") return route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ error: "METHOD_NOT_ALLOWED" }) });
    if (index >= 0) syntheticTemplates.splice(index, 1);
    return route.fulfill({ status: index >= 0 ? 200 : 404, contentType: "application/json", body: JSON.stringify(index >= 0 ? { ok: true, deleted: true } : { error: "BUNDLE_NOT_FOUND" }) });
  });
  await page.route("**/api/creator/widget-studio/assets", route => route.request().method() === "POST"
    ? route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, asset: syntheticAsset }) })
    : route.continue());
  await page.route("**/widget-assets/**", route => route.fulfill({ path: uploadedFixture, contentType: "image/webp" }));
  const response = await page.goto(`${base}/pages/universal-builder.html`, { waitUntil: "domcontentloaded" });
  try { await page.waitForFunction(() => window.CFSUniversalBuilder?.snapshot?.().ready === true, null, { timeout: 10000 }); }
  catch { throw new Error(JSON.stringify({ page_status: response?.status(), page_url: page.url(), apiRouteHit, ready: await page.evaluate(() => window.CFSUniversalBuilder?.snapshot?.().ready || false), templates: await page.evaluate(() => window.CFSR69Templates?.length || 0), errors: pageErrors, text: (await page.locator("body").innerText().catch(() => "")).slice(0, 500) })); }
  const templates = await page.evaluate(() => JSON.parse(JSON.stringify(window.CFSR69Templates || [])));
  assert.equal(templates.length, 26);
  await page.locator('[data-ub65-tab="library"]').click();
  for (const style of [...new Set(templates.map(template => template.style))]) {
    await page.locator("#ub69StyleFilter").selectOption(style);
    const visible = await page.locator("#ub65LibraryGrid .ub69-card").count();
    assert(visible > 0, `Style filter ${style} returned no templates.`);
  }
  await page.locator("#ub69StyleFilter").selectOption("");
  const exportsDir = path.join(evidence, "exports");
  await mkdir(exportsDir, { recursive: true });
  await page.addStyleTag({ content: `#ub65Stage .ub94-resize-handle{display:none!important}#ub65Stage .ub93-selected{outline:0!important}#ub65Stage[data-canvas="overlay"]{background:repeating-conic-gradient(#31414f 0% 25%,#182532 0% 50%) 0/24px 24px!important}` });
  const captures = [];
  for (const template of templates) {
    const result = await page.evaluate(id => window.CFSUniversalBuilder.template(id, { replace: true }), template.id);
    assert.equal(result?.id, template.id, `Template ${template.id} did not apply through the real Universal Builder.`);
    await page.locator('[data-ub65-tab="editor"]').click();
    const roundTrip = await page.evaluate(async name => {
      const saved = await window.CFSUniversalBuilder.save(name);
      if (!saved || !window.CFSUniversalBuilder.open(saved.id)) return { saved: false };
      const state = window.CFSUniversalBuilder.snapshot();
      return { saved: true, id: saved.id, version: saved.version, settings: state.settings, elements: state.elements };
    }, template.name);
    assert.equal(roundTrip.saved, true, `${template.id} synthetic API save/reopen round-trip failed.`);
    assert.equal(roundTrip.settings.cfs_design_id, template.design_family, `${template.id} lost its CFS family on reopen.`);
    assert.equal(roundTrip.settings.cfs_design_color, template.color_variant, `${template.id} lost its CFS color variant on reopen.`);
    assert.equal(roundTrip.elements.length, template.elements.length, `${template.id} lost elements on reopen.`);
    const stage = page.locator("#ub65Stage.cfs-r69-layout, #ubStage.cfs-r69-layout").first();
    await stage.waitFor({ state: "visible" });
    const stageId = await stage.getAttribute("id");
    await stage.evaluate(el => el.querySelectorAll(".ub94-resize-handle").forEach(handle => handle.remove()));
    const safeId = /^[a-z0-9-]+$/.test(template.id) ? template.id : "template";
    const screenshot = path.join(evidence, `${safeId}.png`);
    await stage.screenshot({ path: screenshot, animations: "disabled" });
    const metrics = await stage.evaluate(el => {
      const box = el.getBoundingClientRect();
      const items = [...el.querySelectorAll(".ub-stage-item")].map(item => {
        const r = item.getBoundingClientRect();
        return { left: Math.round(r.left - box.left), top: Math.round(r.top - box.top), right: Math.round(r.right - box.left), bottom: Math.round(r.bottom - box.top), text: item.innerText };
      });
      const style = getComputedStyle(el);
      return { canvas: el.dataset.canvas, backgroundImage: style.backgroundImage, backgroundColor: style.backgroundColor, width: Math.round(box.width), height: Math.round(box.height), items, brandText: [...el.querySelectorAll(".ub-stage-channel,.ub-stage-title")].map(x => x.innerText) };
    });
    if (template.transparency === 1) assert.equal(metrics.canvas, "overlay", `${template.id} lost transparent canvas.`);
    else assert(metrics.backgroundImage.includes(`/backgrounds/${template.design_family}/${template.color_variant}.webp`), `${template.id} did not render its selected CFS variant.`);
    const downloadPromise = page.waitForEvent("download", { timeout: 20000 });
    const exported = await page.evaluate(() => window.CFSUniversalBuilder.exportZip());
    assert.equal(exported, true, `${template.id} export failed in browser.`);
    const download = await downloadPromise;
    const zip = path.join(exportsDir, `${safeId}.zip`);
    await download.saveAs(zip);
    captures.push({ id: template.id, name: template.name, screenshot: path.basename(screenshot), export: `exports/${safeId}.zip`, stageId, metrics });
  }
  await page.locator('[data-ub65-tab="saved"]').click();
  await page.locator("#ub2TemplateName").fill("Synthetic personal template");
  await page.locator("#ub2TemplateCategory").selectOption("stream");
  await page.locator("#ub2SavePersonalTemplate").click();
  await page.waitForFunction(() => window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.name === "Synthetic personal template"));
  let personalState = await page.evaluate(() => JSON.parse(JSON.stringify(window.CFSUniversalBuilder.snapshot().personalTemplates)));
  const savedTemplate = personalState.find(row => row.name === "Synthetic personal template");
  assert(savedTemplate && savedTemplate.elements.length > 0, "Personal template save from the visible UI failed.");
  await page.locator(`.ub2-personal-template-card:has-text("Synthetic personal template") button:has-text("Bearbeiten")`).click();
  assert.equal(await page.evaluate(id => window.CFSUniversalBuilder.snapshot().elements.length > 0 && window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.id === id), savedTemplate.id), true, "Saved personal template could not be reopened.");
  await page.locator('[data-ub65-tab="saved"]').click();
  page.once("dialog", dialog => dialog.accept("Synthetic personal template renamed"));
  await page.locator(`.ub2-personal-template-card:has-text("Synthetic personal template") button:has-text("Umbenennen")`).click();
  await page.waitForFunction(() => window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.name === "Synthetic personal template renamed"));
  page.once("dialog", dialog => dialog.accept("Synthetic personal template copy"));
  await page.locator(`.ub2-personal-template-card:has-text("Synthetic personal template renamed") button:has-text("Duplizieren")`).click();
  await page.waitForFunction(() => window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.name === "Synthetic personal template copy"));
  await page.locator("#ub65Refresh").click();
  await page.waitForFunction(() => window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.name === "Synthetic personal template renamed"));
  page.once("dialog", dialog => dialog.accept());
  await page.locator(`.ub2-personal-template-card:has-text("Synthetic personal template copy") button:has-text("Löschen")`).click();
  await page.waitForFunction(() => !window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.name === "Synthetic personal template copy"));
  const personalFlow = await page.evaluate(() => ({ count: window.CFSUniversalBuilder.snapshot().personalTemplates.length, remaining: window.CFSUniversalBuilder.snapshot().personalTemplates.map(row => row.name) }));
  await page.locator("#ub65File").setInputFiles(uploadedFixture);
  await page.waitForFunction(() => window.CFSUniversalBuilder.snapshot().assets.some(asset => asset.name === "Synthetic creator upload.webp") && window.CFSUniversalBuilder.snapshot().elements.some(element => element.type === "image"));
  const uploadedState = await page.evaluate(() => ({ assets: window.CFSUniversalBuilder.snapshot().assets.map(asset => asset.name), imageElements: window.CFSUniversalBuilder.snapshot().elements.filter(element => element.type === "image").length }));
  assert(uploadedState.assets.includes("Synthetic creator upload.webp") && uploadedState.imageElements > 0, "Synthetic image upload did not reach the private asset library and canvas.");
  await page.evaluate(() => { const asset = window.CFSUniversalBuilder.snapshot().assets.find(row => row.name === "Synthetic creator upload.webp"); window.CFSUniversalBuilder.clear(); return window.CFSUniversalBuilder.useAsset(asset, "active_element"); });
  const uploadedBundle = await page.evaluate(() => window.CFSUniversalBuilder.save("Synthetic uploaded image project"));
  assert(uploadedBundle && await page.evaluate(id => window.CFSUniversalBuilder.open(id) && window.CFSUniversalBuilder.snapshot().elements.some(element => element.type === "image"), uploadedBundle.id), "Uploaded-image project did not reopen.");
  const secondContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const secondPage = await secondContext.newPage(), accountBTemplates = [], accountBBundles = [];
  secondPage.route("**/api/creator/universal-builder", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, access: { plan: "FREE" }, designs: [{ key: "blitze", label: "Blitze", accent: "#28b7ff", second: "#f4f8ff", surface: "#071827" }], platforms: [{ key: "obs", short_label: "OBS", label: "OBS Studio", kind: "static" }], registry: [], assets: [], widgets: [], bundles: accountBBundles, templates: accountBTemplates }) }));
  secondPage.route("**/api/creator/universal-builder/templates", route => {
    if (route.request().method() !== "POST") return route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ error: "METHOD_NOT_ALLOWED" }) });
    const body = route.request().postDataJSON(), template = { id: "synthetic-account-b-template", name: body.name, category: body.category, type: "universal_template", version: 1, design_key: body.config.design_key, platforms: body.config.platforms, elements: body.config.elements, widget_refs: [], settings: body.config.settings };
    accountBTemplates.push(template);return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, template }) });
  });
  await secondPage.goto(`${base}/pages/universal-builder.html`, { waitUntil: "domcontentloaded" });
  await secondPage.waitForFunction(() => window.CFSUniversalBuilder?.snapshot?.().ready === true);
  await secondPage.evaluate(id => window.CFSUniversalBuilder.template(id, { replace: true }), templates[0].id);
  await secondPage.evaluate(() => window.CFSUniversalBuilder.saveTemplate("Account B private template", "stream"));
  const isolation = await page.evaluate(() => !window.CFSUniversalBuilder.snapshot().personalTemplates.some(row => row.name === "Account B private template"));
  assert.equal(isolation, true, "Synthetic account B template leaked into account A's isolated browser context.");
  await secondContext.close();
  await writeFile(path.join(evidence, "manifest.json"), JSON.stringify({ source: "Universal Builder with two isolated synthetic browser contexts and in-memory API state; no provider data, registered users or production database access", synthetic_account_isolation: isolation, personal_template_flow: personalFlow, uploaded_image_flow: uploadedState, templates: captures }, null, 2));
  const cards = captures.map(row => `<article><img src="${row.screenshot}" alt=""><strong>${row.name.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</strong><small>${row.id}</small></article>`).join("");
  const sheet = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>26 Builder-Vorlagen · Sichtprüfung</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#07101b;color:#eff8ff;font:15px/1.4 system-ui}h1{margin:0 0 8px}p{margin:0 0 20px;color:#a8b8ca}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}article{padding:10px;border:1px solid #21445d;border-radius:12px;background:#0a1926;break-inside:avoid}img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#111;border-radius:7px}strong,small{display:block;margin-top:8px}small{color:#8eabc0}@media(min-width:1450px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}</style><h1>26 Vorlagen · Sichtprüfung</h1><p>Screenshots stammen aus dem Universal Builder mit synthetischen Template-Eingaben. Keine Providerdaten oder Live-Konten. Schachbrettbereiche kennzeichnen transparente Overlay-Flächen.</p><main class="grid">${cards}</main></html>`;
  const sheetPath = path.join(evidence, "contact-sheet.html");
  await writeFile(sheetPath, sheet);
  const contact = await browser.newPage({ viewport: { width: 1800, height: 2400 }, deviceScaleFactor: 1 });
  await contact.goto(pathToFileURL(sheetPath).href, { waitUntil: "load" });
  const contactPng = path.join(evidence, "contact-sheet.png");
  await contact.screenshot({ path: contactPng, fullPage: true });
  await contact.close();
  console.log(JSON.stringify({ status: "CAPTURED", synthetic_template_data: true, personal_template_ui_flow: personalFlow, count: captures.length, evidence, contact_sheet: contactPng }, null, 2));
} finally {
  await browser?.close().catch(() => {});
  if (child.exitCode === null) {
    child.kill();
    await Promise.race([once(child, "exit"), new Promise(resolve => setTimeout(resolve, 2000))]);
  }
}

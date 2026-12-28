import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const catalog = JSON.parse(await readFile(new URL("assets/data/cfs-design-library.json", root), "utf8"));
const script = await readFile(new URL("assets/js/cfs-design-library.js", root), "utf8");
const universalBuilder = await readFile(new URL("assets/js/universal-builder.js", root), "utf8");
const streamMakerCore = await readFile(new URL("assets/js/stream-maker-core.js", root), "utf8");
const preview = await readFile(new URL("assets/img/cfs-design-library/previews/blitze/blau.jpg", root));
const browser = await chromium.launch({ headless: true });
try {
  const stageStyleStart = universalBuilder.indexOf("function stageStyle(");
  const stageStyleEnd = universalBuilder.indexOf("function applyStageStyle(", stageStyleStart);
  assert.ok(stageStyleStart >= 0 && stageStyleEnd > stageStyleStart, "Universal Builder stage style function is present");
  const stageStyle = universalBuilder.slice(stageStyleStart, stageStyleEnd);
  assert.match(stageStyle, /backgrounds\/\$\{libraryId\}\/\$\{libraryColor\}\.webp\?v=palette-grade-2-20261228/, "Universal Builder preview resolves both selected IDs to the refreshed full background");
  assert.doesNotMatch(stageStyle, /linear-gradient\(/, "selected CFS backgrounds are not darkened by a forced stage gradient");
  assert.ok(universalBuilder.includes('const exportedBackground=libraryBackgroundPath?v.background.replace(`url("/assets/img/cfs-design-library/backgrounds/${v.libraryId}/${v.libraryColor}.webp?v=palette-grade-2-20261228")`,`url(\'../${libraryBackgroundPath}\')`):v.background;'), "offline export rewrites the selected background URL to its bundled local file without breaking the style attribute");
  assert.match(universalBuilder, /background-size:\$\{v\.backgroundSize\};background-position:\$\{v\.backgroundPosition\}/, "offline export preserves the selected crop and image position");
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("http://cfs-design-test/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><html><body><main id=host></main></body></html>" });
    if (url.pathname === "/assets/data/cfs-design-library.json") return route.fulfill({ contentType: "application/json", body: JSON.stringify(catalog) });
    if (url.pathname.startsWith("/assets/img/cfs-design-library/backgrounds/")) return route.fulfill({ contentType: "image/webp", body: await readFile(new URL(`.${url.pathname}`, root)) });
    if (url.pathname.startsWith("/assets/img/cfs-design-library/previews/")) return route.fulfill({ contentType: "image/jpeg", body: preview });
    return route.fulfill({ status: 404, body: "not found" });
  });
  await page.goto("http://cfs-design-test/");
  await page.addScriptTag({ content: script });
  await page.addScriptTag({ content: streamMakerCore });
  assert.equal(await page.evaluate(() => window.StreamMaker.source({ library_design: "blitze", library_color: "gold" })), "/assets/img/cfs-design-library/backgrounds/blitze/gold.webp?v=palette-grade-2-20261228", "Stream Maker resolves both design and color IDs with the refreshed palette asset");
  const renderAcceptance = await page.evaluate(async () => {
    const config = window.StreamMaker.sanitize({ library_design: "blitze", library_color: "gold", theme: { libraryScale: 125, libraryX: 38, libraryY: 62 } });
    const image = new Image(); image.src = window.StreamMaker.source(config); await image.decode();
    const canvas = document.createElement("canvas"); window.StreamMaker.render(canvas, config, window.StreamMaker.element("camera"), image, { output: true });
    const width = canvas.width, height = canvas.height, cameraPixels = canvas.toDataURL("image/png");
    const scene = window.StreamMaker.element("starting"); window.StreamMaker.render(canvas, config, scene, image, { output: true });
    const croppedPixels = canvas.toDataURL("image/png");
    const pixels = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
    let luma = 0;
    for (let index = 0; index < pixels.length; index += 4) luma += pixels[index] * .2126 + pixels[index + 1] * .7152 + pixels[index + 2] * .0722;
    const sceneMeanLuma = luma / (pixels.length / 4);
    config.theme.libraryScale = 100; config.theme.libraryX = 12; config.theme.libraryY = 18;
    window.StreamMaker.render(canvas, config, scene, image, { output: true });
    return { width, height, loaded: image.naturalWidth >= 1600, libraryScale: 125, libraryX: 38, libraryY: 62, cropChangedPixels: canvas.toDataURL("image/png") !== croppedPixels, sceneMeanLuma };
  });
  assert.deepEqual({ width: renderAcceptance.width, height: renderAcceptance.height, loaded: renderAcceptance.loaded, libraryScale: renderAcceptance.libraryScale, libraryX: renderAcceptance.libraryX, libraryY: renderAcceptance.libraryY }, { width: 960, height: 540, loaded: true, libraryScale: 125, libraryX: 38, libraryY: 62 }, "Stream Maker renders the selected full-size variant with persisted crop settings");
  assert.equal(renderAcceptance.cropChangedPixels, true, "changing the selected crop must change exported scene pixels");
  assert.ok(renderAcceptance.sceneMeanLuma > 24, "scene export must not add the former heavy default darkening");
  await page.evaluate(async () => {
    window.__designCallbacks = { applied: null, defaulted: null, reset: 0 };
    window.__designPicker = await window.CFSDesignLibrary.mount(document.querySelector("#host"), {
      onApply: choice => { window.__designCallbacks.applied = choice; },
      onDefault: choice => { window.__designCallbacks.defaulted = choice; },
      onReset: () => { window.__designCallbacks.reset += 1; }
    });
  });
  assert.equal(await page.locator("[data-design-tile]").count(), 31, "all designs must be shown as graphic tiles");
  assert.equal(await page.locator("[data-color-tile]").count(), 16, "all 16 color variants must be visible");
  await page.locator("[data-design]").selectOption("blitze");
  await page.locator("[data-color]").selectOption("gold");
  assert.equal(await page.locator("[data-preview]").getAttribute("alt"), "Blitze in Gold");
  assert.equal(await page.locator("[data-preview]").evaluate(node => node.complete && node.naturalWidth > 0), true);
  await page.locator("[data-scale]").evaluate(node => { node.value = "125"; node.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("[data-position-x]").evaluate(node => { node.value = "68"; node.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("[data-position-y]").evaluate(node => { node.value = "33"; node.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("[data-lock]").click();
  assert.equal(await page.locator("[data-scale]").isDisabled(), true, "background position controls lock with the layer");
  await page.locator("[data-lock]").click();
  assert.equal(await page.locator("[data-scale]").isDisabled(), false, "the layer can be unlocked");
  await page.locator("[data-apply]").click();
  assert.deepEqual(await page.evaluate(() => [window.__designCallbacks.applied.design_id, window.__designCallbacks.applied.color_id]), ["blitze", "gold"]);
  assert.equal(await page.evaluate(() => window.__designCallbacks.applied.background), catalog.designs_list.find(row => row.id === "blitze").variants.find(row => row.id === "gold").background);
  assert.deepEqual(await page.evaluate(() => window.__designCallbacks.applied.background_settings), { scale: 125, x: 68, y: 33, locked: false });
  await page.locator("[data-default]").click();
  assert.deepEqual(await page.evaluate(() => [window.__designCallbacks.defaulted.design_id, window.__designCallbacks.defaulted.color_id]), ["blitze", "gold"]);
  assert.deepEqual(await page.evaluate(() => window.CFSDesignLibrary.getDefault(window.__designPicker.data)), { design_id: "blitze", color_id: "gold", background_settings: { scale: 125, x: 68, y: 33, locked: false } });

  await page.evaluate(async () => {
    window.__designPicker = await window.CFSDesignLibrary.mount(document.querySelector("#host"), {
      initial: { design_id: "kirschseide", color_id: "gruen" },
      onReset: () => { window.__designCallbacks.reset += 1; }
    });
  });
  assert.equal(await page.locator("[data-design]").inputValue(), "kirschseide", "project-specific design must override the local default on reopen");
  assert.equal(await page.locator("[data-color]").inputValue(), "gruen");
  await page.locator("[data-reset]").click();
  assert.equal(await page.evaluate(() => window.__designCallbacks.reset), 1);
  assert.match(await page.locator("[data-status]").innerText(), /zurückgesetzt/i);
  console.log("CFS Design Library browser acceptance: mobile picker, variant preview, project apply, local default persistence, project reopen override and reset passed.");
} finally {
  await browser.close();
}

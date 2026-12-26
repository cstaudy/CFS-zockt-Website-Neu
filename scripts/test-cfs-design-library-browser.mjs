import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const catalog = JSON.parse(await readFile(new URL("assets/data/cfs-design-library.json", root), "utf8"));
const script = await readFile(new URL("assets/js/cfs-design-library.js", root), "utf8");
const preview = await readFile(new URL("assets/img/cfs-design-library/previews/blitze/blau.jpg", root));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("http://cfs-design-test/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><html><body><main id=host></main></body></html>" });
    if (url.pathname === "/assets/data/cfs-design-library.json") return route.fulfill({ contentType: "application/json", body: JSON.stringify(catalog) });
    if (url.pathname.startsWith("/assets/img/cfs-design-library/previews/")) return route.fulfill({ contentType: "image/jpeg", body: preview });
    return route.fulfill({ status: 404, body: "not found" });
  });
  await page.goto("http://cfs-design-test/");
  await page.addScriptTag({ content: script });
  await page.evaluate(async () => {
    window.__designCallbacks = { applied: null, defaulted: null, reset: 0 };
    window.__designPicker = await window.CFSDesignLibrary.mount(document.querySelector("#host"), {
      onApply: choice => { window.__designCallbacks.applied = choice; },
      onDefault: choice => { window.__designCallbacks.defaulted = choice; },
      onReset: () => { window.__designCallbacks.reset += 1; }
    });
  });
  await page.locator("[data-design]").selectOption("blitze");
  await page.locator("[data-color]").selectOption("gold");
  assert.equal(await page.locator("[data-preview]").getAttribute("alt"), "Blitze in Gold");
  assert.equal(await page.locator("[data-preview]").evaluate(node => node.complete && node.naturalWidth > 0), true);
  await page.locator("[data-apply]").click();
  assert.deepEqual(await page.evaluate(() => [window.__designCallbacks.applied.design_id, window.__designCallbacks.applied.color_id]), ["blitze", "gold"]);
  await page.locator("[data-default]").click();
  assert.deepEqual(await page.evaluate(() => [window.__designCallbacks.defaulted.design_id, window.__designCallbacks.defaulted.color_id]), ["blitze", "gold"]);
  assert.deepEqual(await page.evaluate(() => window.CFSDesignLibrary.getDefault(window.__designPicker.data)), { design_id: "blitze", color_id: "gold" });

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

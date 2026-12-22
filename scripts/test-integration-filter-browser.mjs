import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const script = await readFile(new URL("../assets/js/cfs-integration-filter.js", import.meta.url), "utf8");
const integrationPage = await readFile(new URL("../pages/integrations.html", import.meta.url), "utf8");
assert.match(integrationPage, /id="integrationProviderSearch"/);
assert.match(integrationPage, /cfs-integration-filter\.js/);
assert.equal((integrationPage.match(/data-provider-filter-card/g) || []).length, 5);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="de"><body>
    <label for="integrationProviderSearch">Plattform oder Verbindung suchen</label>
    <input id="integrationProviderSearch" type="search">
    <p id="integrationProviderSearchStatus" role="status" aria-live="polite"></p>
    <section data-provider-filter-group><article data-provider-filter-card>Twitch Verbindung</article><article data-provider-filter-card>YouTube Profil</article></section>
    <section data-provider-filter-group><div id="platformCapabilitiesGrid"><article>TikTok Videozugriff</article></div></section>
  </body></html>`);
  await page.addScriptTag({ content: script });
  assert.equal(await page.locator("#integrationProviderSearchStatus").textContent(), "3 Verbindungen und Plattformhinweise werden angezeigt.");

  await page.locator("#integrationProviderSearch").fill("tiktok");
  await page.waitForFunction(() => document.querySelector("#integrationProviderSearchStatus").textContent.startsWith("1 von 3"));
  assert.equal(await page.locator("[data-provider-filter-card]:visible").count(), 0);
  assert.equal(await page.locator("#platformCapabilitiesGrid article:visible").count(), 1);

  await page.locator("#platformCapabilitiesGrid").evaluate(node => {
    const card = document.createElement("article");
    card.textContent = "Launcher Geräteverbindung";
    node.append(card);
  });
  await page.locator("#integrationProviderSearch").fill("launcher");
  await page.waitForFunction(() => document.querySelector("#integrationProviderSearchStatus").textContent.startsWith("1 von 4"));
  assert.equal((await page.locator("#platformCapabilitiesGrid article:visible").allTextContents()).join("|"), "Launcher Geräteverbindung");

  await page.locator("#integrationProviderSearch").fill("");
  await page.waitForFunction(() => document.querySelector("#integrationProviderSearchStatus").textContent.startsWith("4 Verbindungen"));
  assert.equal(await page.locator("[data-provider-filter-card]:visible").count(), 2);
  assert.equal(await page.locator("#platformCapabilitiesGrid article:visible").count(), 2);
  console.log("Integration provider filter browser test PASS: provider cards, live result count, dynamically loaded capabilities and reset.");
} finally {
  await browser.close();
}

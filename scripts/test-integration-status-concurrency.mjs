import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const script = await readFile(new URL("../assets/js/page-integrations.js", import.meta.url), "utf8");
const filterScript = await readFile(new URL("../assets/js/cfs-integration-filter.js", import.meta.url), "utf8");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="de"><body>
    <label for="integrationProviderSearch">Plattform oder Verbindung suchen</label><input id="integrationProviderSearch" type="search">
    <p id="integrationProviderSearchStatus" role="status" aria-live="polite"></p>
    <span id="ttStatus">WAITING</span><p id="ttText"></p>
    <span id="twitchIntegrationBadge">WAITING</span><p id="twitchIntegrationStatus">WAITING</p>
    <div id="twitchContentPanel" hidden></div>
    <span id="youtubeIntegrationBadge">WAITING</span><p id="youtubeIntegrationStatus">WAITING</p>
    <span id="instagramIntegrationBadge">WAITING</span><p id="instagramIntegrationStatus">WAITING</p>
    <span id="facebookIntegrationBadge">WAITING</span><p id="facebookIntegrationStatus">WAITING</p>
    <section data-provider-filter-group><p id="platformCapabilitiesStatus">WAITING</p><div id="platformCapabilitiesGrid"></div></section>
  </body></html>`);

  await page.evaluate(() => {
    const calls = [];
    window.__integrationStatusCalls = calls;
    window.CFS = {
      requireAuth: async () => ({ id: "synthetic-test-account" }),
      json: async url => {
        calls.push(url);
        if (url === "/api/creator/tiktok/status") {
          await new Promise(resolve => setTimeout(resolve, 900));
          return { connected: false, configured: false };
        }
        if (url === "/api/creator/integration-capabilities") return { integrations: { platforms_status: "ok", platforms: [
          {
            provider: "twitch",
            connection: "record_present",
            connection_type: "oauth_user",
            token_status: "not_expired_unverified",
            sync: { state: "sync_success", last_success_at: "2026-12-13T10:00:00.000Z", available_functions: ["channel_read", "live_read"] },
            read: { scope_recorded: true, verified: false },
            live: { status: "runtime_acceptance_required", ready: false },
            publishing: { status: "not_supported", ready: false }
          },
          {
            provider: "youtube",
            connection: "record_present",
            connection_type: "oauth_user",
            token_status: "expired",
            sync: { state: "authorization_required", last_success_at: null, available_functions: ["channel_read"] },
            read: { scope_recorded: false, verified: false },
            live: { status: "public_read_only", ready: false },
            publishing: { status: "not_supported", ready: false }
          }
        ], oauth: [] } };
        if (url === "/api/creator/twitch/status") return { connected: false, configured: false };
        if (url === "/api/creator/youtube/status") return { connected: false, configured: false };
        if (url === "/api/creator/instagram/status") return { connected: false, configured: false };
        if (url === "/api/creator/facebook/status") return { connected: false, configured: false };
        throw new Error(`Unexpected request: ${url}`);
      }
    };
  });
  await page.addScriptTag({ content: script });
  await page.addScriptTag({ content: filterScript });
  await page.evaluate(() => document.dispatchEvent(new Event("DOMContentLoaded")));

  await page.waitForFunction(() => ["/api/creator/tiktok/status", "/api/creator/integration-capabilities", "/api/creator/twitch/status", "/api/creator/youtube/status", "/api/creator/instagram/status", "/api/creator/facebook/status"].every(path => window.__integrationStatusCalls.includes(path)));
  await page.waitForFunction(() => document.querySelector("#twitchIntegrationBadge").textContent === "KONFIG FEHLT");
  assert.equal(await page.locator("#ttStatus").textContent(), "WAITING", "Delayed TikTok status must not hold or be replaced by another provider result.");
  assert.equal(await page.locator("#youtubeIntegrationBadge").textContent(), "KONFIG FEHLT");
  assert.equal(await page.locator("#instagramIntegrationBadge").textContent(), "KONFIG FEHLT");
  assert.equal(await page.locator("#facebookIntegrationBadge").textContent(), "KONFIG FEHLT");
  assert.match(await page.locator("#platformCapabilitiesStatus").textContent(), /Status aus gespeicherten Kontodaten/);
  const capability = page.locator('.provider-capability-card[data-provider="twitch"]');
  await capability.waitFor();
  const capabilityText = await capability.textContent();
  assert.match(capabilityText, /Abruf erfolgreich/);
  assert.match(capabilityText, /Letzter Abruf erfolgreich/);
  assert.match(capabilityText, /Lese-Berechtigungen sind gespeichert/);
  assert.match(capabilityText, /Praktische Geräteabnahme offen/);
  assert.match(capabilityText, /Kanal lesen/);
  assert.doesNotMatch(capabilityText, /sync_success|runtime_acceptance_required|oauth_user/);
  const authorizationCapability = page.locator('.provider-capability-card[data-provider="youtube"]');
  assert.match(await authorizationCapability.locator(".provider-state-chip").textContent(), /Erneute Autorisierung nötig/);
  assert.match(await authorizationCapability.textContent(), /Token abgelaufen/);
  await page.locator("#integrationProviderSearch").fill("twitch");
  await page.waitForFunction(() => document.querySelector("#integrationProviderSearchStatus").textContent.startsWith("1 von 2"));
  assert.equal(await capability.count(), 1);
  assert.equal(await capability.isVisible(), true, "The live provider filter should keep matching dynamic capability cards visible.");
  await page.waitForTimeout(1200);
  assert.equal(await page.locator("#ttStatus").textContent(), "OFFLINE");
  console.log("Integration provider concurrency browser test PASS: fast provider cards render while TikTok status is delayed.");
} finally {
  await browser.close();
}

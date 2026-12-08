import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const baseUrl = String(process.env.CFS_BROWSER_BASE_URL || "http://127.0.0.1:10001").replace(/\/$/, "");
const reportPath = resolve(root, "docs/operations/AUFTRAG_15_BROWSER_QUALITAET.json");

function localUrl(value) {
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}

function writeReport(report) {
  return mkdir(resolve(root, "docs/operations"), { recursive: true })
    .then(() => writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8"));
}

async function waitForVisible(locator) {
  for (let attempt = 0; attempt < 20; attempt++) {
    if (await locator.isVisible()) return;
    await new Promise(resolveDelay => setTimeout(resolveDelay, 50));
  }
  assert.fail("Erwartetes Element wurde nicht sichtbar.");
}

if (!localUrl(baseUrl)) {
  const report = { status: "BLOCKED", reason: "Nur eine lokale Loopback-URL ist zulässig.", base_url: "[redacted]", generated_at: new Date().toISOString() };
  await writeReport(report);
  console.log(JSON.stringify(report));
  process.exitCode = 2;
} else {
  let ready;
  try {
    const response = await fetch(`${baseUrl}/api/ready`, { signal: AbortSignal.timeout(3000) });
    ready = response.ok ? await response.json() : null;
  } catch { ready = null; }

  if (!ready?.ok || ready?.checks?.database?.connected !== true) {
    const report = { status: "BLOCKED", reason: "Lokale Website oder Datenbank-Readiness ist nicht verfügbar.", base_url: baseUrl, generated_at: new Date().toISOString(), readiness: ready || null };
    await writeReport(report);
    console.log(JSON.stringify(report));
    process.exitCode = 2;
  } else {
    // The registration form is intentionally part of login.html; there is no
    // separate register route. Use an existing public recovery page as the
    // third smoke-test target instead of treating the expected 404 as a page.
    const paths = ["/", "/pages/login.html", "/pages/forgot-password.html"];
    const viewports = [
      { name: "desktop", width: 1280, height: 900, isMobile: false },
      { name: "mobile", width: 390, height: 844, isMobile: true }
    ];
    const results = [];
    const violations = [];
    const browser = await chromium.launch({ headless: true });
    try {
      for (const viewport of viewports) {
        const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile });
        const page = await context.newPage();
        for (const path of paths) {
          const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded", timeout: 15000 });
          assert(response, `Keine Antwort für ${path}`);
          const status = response.status();
          const observedPath = new URL(page.url()).pathname;
          const bodyText = await page.locator("body").innerText();
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          const axe = await new AxeBuilder({ page }).analyze();
          const record = { path, viewport: viewport.name, http_status: status, observed_path: observedPath, body_text_length: bodyText.length, horizontal_overflow: overflow, axe_violation_count: axe.violations.length };
          results.push(record);
          for (const violation of axe.violations) violations.push({ path, viewport: viewport.name, id: violation.id, impact: violation.impact, nodes: violation.nodes.length });
          assert(status < 500, `${path} returned HTTP ${status}`);
          assert(bodyText.length > 20, `${path} returned an unexpectedly empty document`);
          if (path === "/pages/login.html") {
            const registerTab = page.locator("#cfsRegisterTab");
            const loginTab = page.locator("#cfsLoginTab");
            if (await registerTab.count() && await loginTab.count()) {
              await registerTab.click();
              await waitForVisible(page.locator("#registerPanel"));
              await loginTab.click();
              await waitForVisible(page.locator("#loginPanel"));
            }
          }
          if (path === "/" && viewport.isMobile) {
            const toggle = page.locator(".r104-toggle");
            if (await toggle.count()) {
              await toggle.click();
              await waitForVisible(page.locator("#r104MainNav"));
            }
          }
        }
        await context.close();
      }
    } finally { await browser.close(); }
    const report = { status: violations.length || results.some(item => item.horizontal_overflow) ? "FAIL" : "PASS", generated_at: new Date().toISOString(), base_url: baseUrl, tool: "Playwright + axe-core", results, axe_violations: violations, scope: "lokale öffentliche Seiten; keine persönliche Anmeldung und keine produktiven Schreibaktionen" };
    await writeReport(report);
    console.log(JSON.stringify(report));
    if (report.status !== "PASS") process.exitCode = 1;
  }
}

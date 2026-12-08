import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { launch as launchChrome } from "chrome-launcher";
import lighthouse from "lighthouse";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const baseUrl = String(process.env.CFS_BROWSER_BASE_URL || "http://127.0.0.1:10001").replace(/\/$/, "");
const reportPath = resolve(root, "docs/operations/AUFTRAG_15_LIGHTHOUSE.json");

function isLocal(value) {
  try { const url = new URL(value); return url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname); } catch { return false; }
}

async function save(report) {
  await mkdir(resolve(root, "docs/operations"), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

if (!isLocal(baseUrl)) {
  const report = { status: "BLOCKED", reason: "Lighthouse akzeptiert ausschließlich eine lokale Loopback-URL.", generated_at: new Date().toISOString() };
  await save(report); console.log(JSON.stringify(report)); process.exitCode = 2;
} else {
  let readiness = null;
  try { const response = await fetch(`${baseUrl}/api/ready`, { signal: AbortSignal.timeout(3000) }); readiness = response.ok ? await response.json() : null; } catch {}
  if (!readiness?.ok || readiness?.checks?.database?.connected !== true) {
    const report = { status: "BLOCKED", reason: "Lokale Website oder Datenbank-Readiness ist nicht verfügbar.", generated_at: new Date().toISOString(), base_url: baseUrl, readiness };
    await save(report); console.log(JSON.stringify(report)); process.exitCode = 2;
  } else {
    let chrome = null;
    const results = [];
    try {
      chrome = await launchChrome({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--disable-gpu"] });
      for (const formFactor of ["desktop", "mobile"]) {
        const result = await lighthouse(baseUrl, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance", "accessibility", "best-practices", "seo"], formFactor, screenEmulation: formFactor === "mobile" ? { mobile: true, width: 390, height: 844, deviceScaleFactor: 1, disabled: false } : { mobile: false, width: 1280, height: 900, deviceScaleFactor: 1, disabled: false } });
        const categories = Object.fromEntries(Object.entries(result.lhr.categories).map(([key, value]) => [key, value.score === null ? null : Math.round(value.score * 100)]));
        results.push({ form_factor: formFactor, categories, lcp_ms: result.lhr.audits["largest-contentful-paint"]?.numericValue ?? null, cls: result.lhr.audits["cumulative-layout-shift"]?.numericValue ?? null, tbt_ms: result.lhr.audits["total-blocking-time"]?.numericValue ?? null });
      }
      const report = { status: "PASS", generated_at: new Date().toISOString(), base_url: baseUrl, tool: "Lighthouse", results, thresholds: { performance: 90, accessibility: 95, best_practices: 95, seo: 95 }, note: "Messwerte sind der lokale Lauf; Zielwerte werden nicht als erreicht behauptet, wenn sie unterschritten werden." };
      const thresholds = { performance: 90, accessibility: 95, "best-practices": 95, seo: 95 };
      report.status = results.some(item => Object.entries(item.categories).some(([key, score]) => score !== null && score < thresholds[key])) ? "WARN" : "PASS";
      await save(report); console.log(JSON.stringify(report));
    } catch (error) {
      const report = { status: "BLOCKED", generated_at: new Date().toISOString(), base_url: baseUrl, tool: "Lighthouse", reason: "Chromium/Lighthouse konnte unter der aktuellen Restricted-Token-Umgebung nicht gestartet oder erreicht werden; es wurden keine Sandbox- oder ACL-Umgehungsflags verwendet.", technical_error: String(error?.message || error).slice(0, 240) };
      await save(report); console.log(JSON.stringify(report)); process.exitCode = 2;
    } finally {
      if (chrome) {
        try { await chrome.kill(); } catch { }
      }
    }
  }
}

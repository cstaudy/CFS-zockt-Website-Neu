import { mkdir, writeFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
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

// CI uses the same Playwright-managed Chromium lifecycle as the authenticated
// browser matrix. Keep the existing desktop launcher for ordinary local runs.
async function launchCiChromium() {
  const profile = await mkdtemp(resolve(tmpdir(), "cfs-lighthouse-ci-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      headless: true,
      args: ["--disable-gpu", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0"]
    });
    if (context.pages().length === 0) await context.newPage();
    let port;
    for (let attempt = 0; attempt < 100; attempt++) {
      const file = await readFile(resolve(profile, "DevToolsActivePort"), "utf8").catch(() => "");
      const candidate = Number(file.split(/\r?\n/)[0]);
      if (Number.isInteger(candidate) && candidate > 0 && candidate <= 65535) {
        const response = await fetch(`http://127.0.0.1:${candidate}/json/version`, { signal: AbortSignal.timeout(1000) }).catch(() => null);
        if (response?.ok) {
          const info = await response.json();
          if (info.webSocketDebuggerUrl) { port = candidate; break; }
        }
      }
      await delay(100);
    }
    if (!port) throw new Error("Playwright Chromium did not expose a verified loopback debugging port");
    return { port, kill: async () => {
      try { await context.close(); }
      finally { await rm(profile, { recursive: true, force: true }); }
    } };
  } catch (error) {
    try { await context?.close(); }
    finally { await rm(profile, { recursive: true, force: true }); }
    throw error;
  }
}

async function captureObservedLcp(port, formFactor) {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  let page = null;
  try {
    const context = browser.contexts()[0];
    page = await context.newPage();
    await page.setViewportSize(formFactor === "mobile" ? { width: 390, height: 844 } : { width: 1280, height: 900 });
    await page.addInitScript(() => {
      globalThis.__cfsObservedLcp = null;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const element = entry.element;
          globalThis.__cfsObservedLcp = {
            start_time_ms: Number(entry.startTime.toFixed(1)),
            tag: element?.tagName || null,
            id: element?.id || null,
            class_name: typeof element?.className === "string" ? element.className.slice(0, 160) : null,
            text: typeof element?.textContent === "string" ? element.textContent.replace(/\s+/g, " ").trim().slice(0, 160) : null,
            src: element?.currentSrc || element?.src || null
          };
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    await page.goto(baseUrl, { waitUntil: "load", timeout: 10000 });
    await page.waitForTimeout(4000);
    return await page.evaluate(() => {
      const value = globalThis.__cfsObservedLcp;
      if (!value) return null;
      try {
        const url = value.src ? new URL(value.src) : null;
        value.src = url && url.origin === location.origin && /^\/assets\/(css|js|img)\//.test(url.pathname) ? url.pathname : null;
      } catch {
        value.src = null;
      }
      return value;
    });
  } finally {
    await page?.close().catch(() => {});
    // The launcher owns the browser process; chrome.kill() closes the CDP session.
  }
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
      chrome = process.env.GITHUB_ACTIONS === "true"
        ? await launchCiChromium()
        : await launchChrome({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--disable-gpu"] });
      for (const formFactor of ["desktop", "mobile"]) {
        const result = await lighthouse(baseUrl, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance", "accessibility", "best-practices", "seo"], formFactor, screenEmulation: formFactor === "mobile" ? { mobile: true, width: 390, height: 844, deviceScaleFactor: 1, disabled: false } : { mobile: false, width: 1280, height: 900, deviceScaleFactor: 1, disabled: false } });
        const categories = Object.fromEntries(Object.entries(result.lhr.categories).map(([key, value]) => [key, value.score === null ? null : Math.round(value.score * 100)]));
        // Keep only numeric audit evidence and local static asset paths. No
        // response bodies, headers, cookies, external URLs or query strings.
        const audits = result.lhr.audits;
        const localAsset = value => {
          try {
            const url = new URL(value);
            return url.origin === new URL(baseUrl).origin && /^\/assets\/(css|js|img)\//.test(url.pathname) ? url.pathname : null;
          } catch { return null; }
        };
        const assetRequests = (audits["network-requests"]?.details?.items || [])
          .map(item => ({ path: localAsset(item.url), transfer_bytes: item.transferSize ?? null, resource_bytes: item.resourceSize ?? null }))
          .filter(item => item.path)
          .sort((a, b) => (b.transfer_bytes || 0) - (a.transfer_bytes || 0)).slice(0, 15);
        const opportunities = Object.entries(audits)
          .filter(([, audit]) => audit.details?.type === "opportunity" && Number(audit.details.overallSavingsMs) > 0)
          .map(([id, audit]) => ({ id, savings_ms: Math.round(audit.details.overallSavingsMs) }))
          .sort((a, b) => b.savings_ms - a.savings_ms).slice(0, 12);
        const lcpElementItem = audits["largest-contentful-paint-element"]?.details?.items?.[0] || {};
        const lcpNode = lcpElementItem.node || {};
        const lcpAuditItem = audits["largest-contentful-paint"]?.details?.items?.[0] || {};
        const observedLcp = await captureObservedLcp(chrome.port, formFactor);
        const lcpElement = {
          selector: typeof lcpNode.selector === "string" ? lcpNode.selector.slice(0, 240) : null,
          snippet: typeof lcpNode.snippet === "string" ? lcpNode.snippet.replace(/\s+/g, " ").slice(0, 240) : null,
          element: typeof lcpElementItem.element === "string" ? lcpElementItem.element.slice(0, 240) : null,
          candidate_type: typeof lcpAuditItem.type === "string" ? lcpAuditItem.type.slice(0, 80) : null,
          candidate_url: typeof lcpAuditItem.url === "string" && isLocal(lcpAuditItem.url) ? new URL(lcpAuditItem.url).pathname : null,
          candidate_size: Number.isFinite(lcpAuditItem.size) ? lcpAuditItem.size : null
        };
        const lcpBreakdown = (audits["lcp-breakdown-insight"]?.details?.items || [])
          .flatMap(item => Array.isArray(item.items) ? item.items : [])
          .filter(item => typeof item.subpart === "string" && Number.isFinite(item.duration))
          .map(item => ({ phase: item.subpart, duration_ms: Math.round(item.duration) }));
        results.push({ form_factor: formFactor, categories, lcp_ms: audits["largest-contentful-paint"]?.numericValue ?? null, cls: audits["cumulative-layout-shift"]?.numericValue ?? null, tbt_ms: audits["total-blocking-time"]?.numericValue ?? null, fcp_ms: audits["first-contentful-paint"]?.numericValue ?? null, speed_index_ms: audits["speed-index"]?.numericValue ?? null, throttling: result.lhr.configSettings.throttling, lcp_breakdown: lcpBreakdown, lcp_element: lcpElement, observed_lcp: observedLcp, opportunities, largest_local_assets: assetRequests });
      }
      const report = { status: "PASS", generated_at: new Date().toISOString(), base_url: baseUrl, tool: "Lighthouse", results, thresholds: { performance: 90, accessibility: 95, best_practices: 95, seo: 95 }, note: "Messwerte sind der lokale Lauf; Zielwerte werden nicht als erreicht behauptet, wenn sie unterschritten werden." };
      const thresholds = { performance: 90, accessibility: 95, "best-practices": 95, seo: 95 };
      report.status = results.some(item => Object.entries(item.categories).some(([key, score]) => score !== null && score < thresholds[key])) ? "WARN" : "PASS";
      await save(report); console.log(JSON.stringify(report));
    } catch (error) {
      const report = { status: "BLOCKED", generated_at: new Date().toISOString(), base_url: baseUrl, tool: "Lighthouse", reason: "Chromium/Lighthouse konnte nicht gestartet oder erreicht werden; keine zusätzlichen Sandbox- oder ACL-Umgehungsflags wurden gesetzt.", technical_error: String(error?.message || error).slice(0, 240) };
      await save(report); console.log(JSON.stringify(report)); process.exitCode = 2;
    } finally {
      if (chrome) {
        try { await chrome.kill(); } catch { }
      }
    }
  }
}

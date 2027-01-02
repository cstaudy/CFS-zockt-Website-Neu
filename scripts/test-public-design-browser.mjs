import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const outputDir = join(tmpdir(), `cfs-public-design-${randomUUID()}`);
const publicPaths = ["/", "/pages/login.html", "/pages/creator-suite.html", "/pages/support.html", "/pages/youtube.html"];
const allPagePaths = ["/", ...(await readdir(join(root, "pages"))).filter(name => name.endsWith(".html")).map(name => `/pages/${name}`)];
const viewportWidths = [390, 768, 1440];

function freePort() {
  return new Promise((resolvePort, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(error => error ? reject(error) : resolvePort(port));
    });
  });
}

function minimalEnvironment(port) {
  const keys = ["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "USERPROFILE", "APPDATA", "LOCALAPPDATA"];
  const safe = Object.fromEntries(keys.map(key => [key, process.env[key]]).filter(([, value]) => value));
  const reviewKeys = ["CFS_TIKTOK_REVIEW_MODE", "CFS_REVIEW_HOST_COOKIE_PREFIX"];
  const review = Object.fromEntries(reviewKeys.map(key => [key, process.env[key]]).filter(([, value]) => value));
  return { ...safe, ...review, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", DATABASE_SSL: "false", SESSION_SECRET: "", MIGRATION_BASELINE_ON_START: "no", NODE_ENV: "test" };
}

const port = await freePort();
const baseUrl = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: minimalEnvironment(port),
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"]
});
let serverOutput = "";
for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverOutput = (serverOutput + chunk.toString()).slice(-4000); });
let browser;
const records = [];
const axeViolations = [];
const authGuardCache = new Map();

async function pageUsesAuthGuard(path) {
  if (authGuardCache.has(path)) return authGuardCache.get(path);
  const htmlPath = path === "/" ? join(root, "index.html") : join(root, decodeURIComponent(path.slice(1)));
  const html = await readFile(htmlPath, "utf8");
  const sources = [html];
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    let url;
    try { url = new URL(match[1], "http://127.0.0.1"); } catch { continue; }
    if (url.origin !== "http://127.0.0.1" || !url.pathname.startsWith("/")) continue;
    try { sources.push(await readFile(join(root, decodeURIComponent(url.pathname.slice(1))), "utf8")); } catch {}
  }
  const guarded = sources.some(source => /\bCFS\.requireAuth\s*\(/.test(source));
  authGuardCache.set(path, guarded);
  return guarded;
}

try {
  await mkdir(outputDir, { recursive: true });
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Local web process exited early: ${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) {
        const csp = response.headers.get("content-security-policy");
        const reviewMode = String(process.env.CFS_TIKTOK_REVIEW_MODE || "").toLowerCase() === "yes";
        assert.equal(Boolean(csp), reviewMode, "The local server CSP header must match the explicit review-mode flag.");
        if (reviewMode) assert.match(csp, /object-src 'none';/);
        ready = true;
        break;
      }
    } catch {}
    await new Promise(resolveDelay => setTimeout(resolveDelay, 100));
  }
  assert(ready, `Local web process did not become available: ${serverOutput}`);
  browser = await chromium.launch({ headless: true });

  for (const path of allPagePaths) {
    for (const width of viewportWidths) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", error => pageErrors.push(String(error.message)));
      const accountProbe = await pageUsesAuthGuard(path)
        ? page.waitForResponse(response => new URL(response.url()).pathname === "/api/account/me", { timeout: 5000 }).catch(() => null)
        : null;
      const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForLoadState("load", { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(120);
      assert(response, `${path} produced no HTTP response`);
      if (accountProbe) {
        const accountResponse = await accountProbe;
        assert(accountResponse, `${path} did not complete its account authorization check`);
        if (accountResponse?.status() === 200) {
          const accountState = await accountResponse.json().catch(() => null);
          if (accountState?.authenticated === false) {
            await page.waitForURL(url => url.pathname === "/pages/login.html", { timeout: 5000 });
          }
        }
      }
      const menuToggle = page.locator(".cfs-r23-menu > summary");
      let openedMobileMenu = false;
      if (width <= 760 && await menuToggle.count() && await menuToggle.isVisible()) {
        await menuToggle.click();
        openedMobileMenu = true;
      }
      const navTargetHeights = await page.locator(".cfs-r23-top .cfs-r14-links a:visible").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
      if (navTargetHeights.length) {
        assert(navTargetHeights.every(height => height >= 44), `${path} has a public navigation target shorter than 44 CSS pixels at ${width}px: ${navTargetHeights.join(",")}`);
      }
      if (openedMobileMenu) await menuToggle.click();
      const metrics = await page.evaluate(() => ({
        title: document.title,
        width: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        h1Count: document.querySelectorAll("main h1").length,
        mainCount: document.querySelectorAll("main").length,
        headerCount: document.querySelectorAll("body > header").length,
        footerCount: document.querySelectorAll("body > footer").length,
        skipLinkTargetExists: !document.querySelector("#cfsR19Skip") || Boolean(document.querySelector(document.querySelector("#cfsR19Skip").getAttribute("href"))),
        mobileCreatorDockCount: document.querySelectorAll("#cfsMobileDock").length,
        mobileCreatorDockActiveCount: document.querySelectorAll("#cfsMobileDock a[aria-current='page']").length,
        authenticatedCreatorPage: document.body.classList.contains("creator-workspace") && !document.body.classList.contains("public-suite-page"),
        publicMarketingPage: document.body.classList.contains("public-marketing"),
        publicWordmarkVisible: (() => { const node = document.querySelector(".cfs-r14-top .r14-wordmark"); return Boolean(node && node.textContent.trim() === "cfs_zockt" && getComputedStyle(node).display !== "none" && node.getBoundingClientRect().width > 0); })(),
        guideRootVisible: (() => { const node = document.querySelector("#cfsGuideRoot"); return Boolean(node && getComputedStyle(node).display !== "none" && node.getBoundingClientRect().width > 0); })(),
        sharedDesignLoaded: [...document.styleSheets].some(sheet => sheet.href?.includes("cfs-reference-system.css")),
        bodyClass: document.body.className
      }));
      const overflow = metrics.documentWidth > width + 1;
      records.push({ path, viewport: width, status: response.status(), ...metrics, horizontalOverflow: overflow, pageErrors });
      assert(response.status() < 500, `${path} returned HTTP ${response.status()}`);
      assert.equal(metrics.width, width, `${path} used the wrong CSS viewport`);
      assert(metrics.sharedDesignLoaded, `${path} did not load the shared design stylesheet`);
      assert.equal(metrics.skipLinkTargetExists, true, `${path} has a skip link without a target`);
      if ((metrics.authenticatedCreatorPage && !metrics.publicMarketingPage) && width <= 760) {
        assert.equal(metrics.mobileCreatorDockCount, 1, `${path} is missing the shared mobile navigation`);
        assert.equal(metrics.mobileCreatorDockActiveCount, 1, `${path} has no unique active destination in the shared mobile navigation`);
      }
      if (metrics.publicMarketingPage && width <= 760) assert.equal(metrics.mobileCreatorDockCount, 0, `${path} must use public navigation, not the authenticated Creator dock`);
      if (path === "/pages/creator-suite.html") {
        assert.equal(metrics.mobileCreatorDockCount, 0, "Public Creator Suite must not show the authenticated mobile navigation dock");
        assert.equal(metrics.publicWordmarkVisible, true, "Public Creator Suite navigation must show the canonical cfs_zockt wordmark");
        if (width <= 760) assert.equal(metrics.guideRootVisible, false, "Floating guide must not overlap the public Creator Suite on mobile");
        assert.equal(await page.locator("main h1").textContent(), "cfs_zockt Creator Suite", "Public product page must use the visible brand spelling");
        assert.match(await page.locator("main").innerText(), /geschlossenen Beta; Zugang gibt es nach Freischaltung/i, "Public page must describe the actual restricted beta status");
      }
      if (path === "/" && await page.locator(".ref-video-empty").count()) {
        const emptyStyle = await page.locator(".ref-video-empty").evaluate(node => ({
          padding: parseFloat(getComputedStyle(node).paddingLeft),
          paragraphMargin: getComputedStyle(node.querySelector("p")).marginLeft,
          paragraphLeft: node.querySelector("p").getBoundingClientRect().left,
          contentLeft: node.getBoundingClientRect().left + parseFloat(getComputedStyle(node).borderLeftWidth)
        }));
        assert(emptyStyle.padding >= 16, "TikTok empty state must have comfortable horizontal padding");
        assert.equal(emptyStyle.paragraphMargin, "0px", "TikTok empty-state copy must not retain browser default margins");
        assert(emptyStyle.paragraphLeft >= emptyStyle.contentLeft + 15, "TikTok empty-state copy must stay inside the card padding");
      }
      assert.equal(overflow, false, `${path} overflows at ${width}px`);
      assert.deepEqual(pageErrors, [], `${path} raised browser errors at ${width}px`);

      if (publicPaths.includes(path) && (width === 390 || width === 1440)) {
        const axe = await new AxeBuilder({ page }).analyze();
        for (const violation of axe.violations) axeViolations.push({ path, viewport: width, id: violation.id, impact: violation.impact, nodes: violation.nodes.map(node => ({ target: node.target, html: node.html, failureSummary: node.failureSummary })) });
        const screenshotName = `${path === "/" ? "home" : path.split("/").at(-1).replace(".html", "")}-${width}.png`;
        await page.screenshot({ path: join(outputDir, screenshotName), fullPage: true });
      }
      await context.close();
    }
    console.log(`layout checked: ${path}`);
  }

  const report = {
    status: axeViolations.some(item => item.impact === "critical" || item.impact === "serious") ? "FAIL" : axeViolations.length ? "PASS_WITH_REVIEWED_A11Y_FINDINGS" : "PASS",
    generated_at: new Date().toISOString(),
    scope: "database-free local browser layout smoke for every HTML page at phone, tablet and desktop widths; axe checks on public entry pages; authenticated backend actions intentionally excluded",
    records,
    axeViolations,
    screenshots: outputDir
  };
  await writeFile(join(outputDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ status: report.status, websiteViews: records.length, htmlPages: allPagePaths.length, axeViolationCount: axeViolations.length, seriousOrCritical: axeViolations.filter(item => item.impact === "critical" || item.impact === "serious").length, screenshots: outputDir }, null, 2));
  if (report.status === "FAIL") process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  if (server.exitCode === null) server.kill();
  await new Promise(resolveExit => {
    if (server.exitCode !== null) return resolveExit();
    server.once("exit", resolveExit);
    setTimeout(resolveExit, 2000).unref();
  });
}

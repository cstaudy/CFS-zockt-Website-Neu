import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { terminateOwnedProcessTree } from "./lib/owned-process.mjs";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const paths = ["/pages/login.html", "/pages/support.html", "/pages/account.html"];
const widths = [320, 360, 390, 430, 768, 1024, 1440];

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

const port = await freePort();
const baseUrl = `http://127.0.0.1:${port}`;
const envKeys = ["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "USERPROFILE", "APPDATA", "LOCALAPPDATA"];
const safeEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]).filter(([, value]) => value));
const server = spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: { ...safeEnv, HOST: "127.0.0.1", PORT: String(port), DATABASE_URL: "", DATABASE_SSL: "false", SESSION_SECRET: "", MIGRATION_BASELINE_ON_START: "no", NODE_ENV: "test" },
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"]
});
let serverOutput = "";
for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverOutput = (serverOutput + chunk.toString()).slice(-4000); });
let browser;
let cases = 0;

try {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Local web process exited early: ${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) { ready = true; break; }
    } catch {}
    await new Promise(resolveDelay => setTimeout(resolveDelay, 100));
  }
  assert(ready, `Local web process did not become available: ${serverOutput}`);
  browser = await chromium.launch({ headless: true });

  for (const path of paths) {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 760 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      assert.equal(response?.status(), 200, `${path} should load at ${width}px`);
      await page.waitForSelector("#cfsGuideLauncher", { timeout: 5000 });
      const launcher = page.locator("#cfsGuideLauncher");
      if (path === "/pages/account.html" && width <= 700) {
        const passwordToggles = page.locator(".cfs-password-toggle");
        await passwordToggles.first().waitFor({ state: "visible", timeout: 5000 });
        const toggleCount = await passwordToggles.count();
        assert(toggleCount > 0, "Account page must render its password visibility controls");
        let visibleToggleCount = 0;
        for (let index = 0; index < toggleCount; index += 1) {
          const toggle = passwordToggles.nth(index);
          if (!await toggle.isVisible()) continue;
          visibleToggleCount += 1;
          await toggle.scrollIntoViewIfNeeded();
          const intersection = await page.evaluate(toggleNode => {
            const toggleRect = toggleNode.getBoundingClientRect();
            const launcher = document.querySelector("#cfsGuideLauncher");
            const launcherVisible = launcher && getComputedStyle(launcher).display !== "none";
            const dockGuide = document.querySelector("#cfsMobileDock button:last-child");
            const access = launcherVisible ? launcher : dockGuide;
            if (!access || getComputedStyle(access).display === "none") return { accessAvailable: false };
            const accessRect = access.getBoundingClientRect();
            return { accessAvailable: true, overlaps: toggleRect.left < accessRect.right && toggleRect.right > accessRect.left && toggleRect.top < accessRect.bottom && toggleRect.bottom > accessRect.top };
          }, await toggle.elementHandle());
          assert.equal(intersection.accessAvailable, true, "Account page must keep a usable Guide entry point");
          assert.equal(intersection.overlaps, false, `Password visibility control ${index + 1} overlaps the Guide entry point at ${width}px`);
        }
        assert(visibleToggleCount > 0, "Account page must expose at least one visible password control in the tested view");
      }
      await launcher.scrollIntoViewIfNeeded();

      const launcherState = await page.evaluate(() => {
        const guide = document.querySelector("#cfsGuideLauncher");
        const root = document.querySelector("#cfsGuideRoot");
        const rect = guide.getBoundingClientRect();
        const visibleControls = [...document.querySelectorAll("a,button,input,select,textarea,[tabindex]:not([tabindex='-1'])")]
          .filter(node => !root.contains(node) && getComputedStyle(node).visibility !== "hidden" && getComputedStyle(node).display !== "none")
          .filter(node => { const r = node.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
          .filter(node => { const r = node.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
          .filter(node => { const r = node.getBoundingClientRect(); return rect.left < r.right && rect.right > r.left && rect.top < r.bottom && rect.bottom > r.top; })
          .map(node => ({ tag: node.tagName, id: node.id, label: node.getAttribute("aria-label") || node.textContent.trim().slice(0, 60) }));
        return { position: getComputedStyle(guide).position, viewport: innerWidth, mobileRule: matchMedia("(max-width:700px)").matches, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, overlap: visibleControls, docWidth: document.documentElement.scrollWidth };
      });
      assert.equal(launcherState.position, "static", `${path} guide must stay in document flow on ${width}px`);
      assert.deepEqual(launcherState.overlap, [], `${path} guide overlaps visible controls at ${width}px`);
      assert(launcherState.docWidth <= width + 1, `${path} horizontally overflows at ${width}px`);

      if (path === "/pages/account.html" && await page.locator("#cfsMobileDock button:last-child").isVisible()) {
        await page.locator("#cfsMobileDock button:last-child").click();
      } else {
        await launcher.click();
      }
      const panel = page.locator("#cfsGuidePanel");
      await panel.waitFor({ state: "visible", timeout: 5000 });
      const messageLayout = await page.evaluate(() => {
        const messages = document.querySelector("#cfsGuideMessages");
        const probe = document.createElement("div");
        const longText = "CFSGuideUnbrokenText".repeat(28);
        probe.className = "cfs-guide-message guide";
        probe.textContent = `${longText}\nhttps://cfs-zockt.example/review/${"unbroken-segment".repeat(12)}`;
        messages.appendChild(probe);
        const rect = probe.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(probe);
        const textRects = [...range.getClientRects()];
        const last = textRects.at(-1);
        return {
          clientWidth: probe.clientWidth,
          scrollWidth: probe.scrollWidth,
          clientHeight: probe.clientHeight,
          scrollHeight: probe.scrollHeight,
          textLength: probe.textContent.length,
          lastTextRect: last ? { right:last.right, bottom:last.bottom } : null,
          boxRect: { right:rect.right, bottom:rect.bottom }
        };
      });
      assert(messageLayout.clientWidth > 0, `Guide message must have a layout box at ${width}px`);
      assert(messageLayout.scrollWidth <= messageLayout.clientWidth + 1, `Long Guide text is clipped horizontally at ${width}px: ${JSON.stringify(messageLayout)}`);
      assert(messageLayout.scrollHeight <= messageLayout.clientHeight + 1, `Long Guide text is clipped vertically at ${width}px: ${JSON.stringify(messageLayout)}`);
      assert(messageLayout.lastTextRect && messageLayout.lastTextRect.right <= messageLayout.boxRect.right + 1 && messageLayout.lastTextRect.bottom <= messageLayout.boxRect.bottom + 1,
        `Last Guide text line is outside its box at ${width}px: ${JSON.stringify(messageLayout)}`);
      const fullViewportPanel = await panel.evaluate(node => {
        const r = node.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, viewportHeight: innerHeight, viewportWidth: innerWidth };
      });
      assert(fullViewportPanel.top >= 0 && fullViewportPanel.bottom <= fullViewportPanel.viewportHeight + 1, `${path} guide panel exceeds full viewport at ${width}px: ${JSON.stringify(fullViewportPanel)}`);
      assert(fullViewportPanel.left >= 0 && fullViewportPanel.right <= fullViewportPanel.viewportWidth + 1, `${path} guide panel exceeds horizontal viewport at ${width}px`);

      await page.locator("#cfsGuideInput").focus();
      await page.setViewportSize({ width, height: 340 });
      await page.waitForTimeout(100);
      const keyboardPanel = await panel.evaluate(node => {
        const r = node.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, maxHeight: getComputedStyle(node).maxHeight, viewportHeight: innerHeight, viewportWidth: innerWidth };
      });
      assert(keyboardPanel.top >= 0 && keyboardPanel.bottom <= keyboardPanel.viewportHeight + 1, `${path} guide panel exceeds reduced keyboard viewport at ${width}px: ${JSON.stringify(keyboardPanel)}`);
      assert(keyboardPanel.left >= 0 && keyboardPanel.right <= keyboardPanel.viewportWidth + 1, `${path} guide panel exceeds horizontal keyboard viewport at ${width}px`);
      await page.locator("#cfsGuideClose").click();
      assert.deepEqual(errors, [], `${path} raised browser errors at ${width}px`);
      cases += 1;
      await context.close();
    }
  }
  const guideContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const guidePage = await guideContext.newPage();
  await guidePage.goto(`${baseUrl}/pages/support.html`, { waitUntil: "domcontentloaded", timeout: 20000 });
  await guidePage.waitForSelector("#cfsGuideLauncher", { timeout: 5000 });
  await guidePage.locator("#cfsGuideLauncher").click();
  const guidePanel = guidePage.locator("#cfsGuidePanel");
  await guidePanel.waitFor({ state: "visible", timeout: 5000 });
  const beforeKeyboardMove = await guidePanel.boundingBox();
  await guidePage.locator("#cfsGuideHead").focus();
  await guidePage.keyboard.press("ArrowLeft");
  const afterKeyboardMove = await guidePanel.boundingBox();
  assert(afterKeyboardMove.x < beforeKeyboardMove.x, "Guide should move with the keyboard while its header is focused");
  const dragStart = await guidePage.locator("#cfsGuideHead").boundingBox();
  await guidePage.mouse.move(dragStart.x + 120, dragStart.y + 20);
  await guidePage.mouse.down();
  await guidePage.mouse.move(dragStart.x + 185, dragStart.y + 58, { steps: 4 });
  await guidePage.mouse.up();
  const afterDrag = await guidePanel.boundingBox();
  assert(afterDrag.y > afterKeyboardMove.y + 20, "Guide header drag should move the panel and keep it within the viewport");
  const persistedPosition = await guidePage.evaluate(() => JSON.parse(localStorage.getItem("cfs_guide_preferences_v1") || "{}").position);
  assert.equal(Math.round(persistedPosition.x), Math.round(afterDrag.x), "Guide drag position should be stored for navigation");
  await guidePage.locator("#cfsGuideMinimize").click();
  assert(await guidePanel.evaluate(node => node.classList.contains("is-minimized")), "Guide should minimize to its header controls");
  await guidePage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const minimizedX = (await guidePanel.boundingBox()).x;
  await guidePage.goto(`${baseUrl}/pages/account.html`, { waitUntil: "domcontentloaded", timeout: 20000 });
  await guidePage.waitForSelector("#cfsGuidePanel.is-minimized", { timeout: 5000 });
  await guidePage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const restoredGuideRect = await guidePage.locator("#cfsGuidePanel").boundingBox();
  assert.equal(Math.round(restoredGuideRect.x), Math.round(minimizedX), `Guide position and minimized state should survive page navigation (stored=${JSON.stringify(await guidePage.evaluate(() => JSON.parse(localStorage.getItem("cfs_guide_preferences_v1") || "{}")))}; rect=${JSON.stringify(restoredGuideRect)})`);
  await guidePage.locator("#cfsGuideMinimize").click();
  assert.equal(await guidePage.locator("#cfsGuidePanel").evaluate(node => node.classList.contains("is-minimized")), false, "Guide should reopen from its minimized state");
  await guidePage.locator("#cfsGuideClose").click();
  assert.equal(await guidePage.locator("#cfsGuidePanel").isVisible(), false, "Guide close should hide the panel without removing its reopen control");
  await guidePage.locator("#cfsGuideLauncher").click();
  assert.equal(await guidePage.locator("#cfsGuidePanel").isVisible(), true, "Guide launcher should reopen a closed panel");
  await guidePage.locator("#cfsGuideResetPosition").click();
  const resetPrefs = await guidePage.evaluate(() => JSON.parse(localStorage.getItem("cfs_guide_preferences_v1") || "{}"));
  assert.equal(resetPrefs.position, null, "Guide position reset should clear only the stored coordinates");
  await guidePage.setViewportSize({ width: 320, height: 620 });
  const clampedGuide = await guidePage.locator("#cfsGuidePanel").evaluate(node => { const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: innerWidth, height: innerHeight }; });
  assert(clampedGuide.left >= 0 && clampedGuide.right <= clampedGuide.width + 1 && clampedGuide.top >= 0 && clampedGuide.bottom <= clampedGuide.height + 1, `Guide must clamp to a narrow viewport after resize: ${JSON.stringify(clampedGuide)}`);
  await guideContext.close();
  cases += 7;
  const onboardingPage = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await onboardingPage.setContent(`<!doctype html><html><head>
    <link rel="stylesheet" href="${baseUrl}/assets/css/styles.css">
    <link rel="stylesheet" href="${baseUrl}/assets/css/cfs-dashboard-neon-v128.css">
    <link rel="stylesheet" href="${baseUrl}/assets/css/cfs-onboarding-v4.css">
    <link rel="stylesheet" href="${baseUrl}/assets/css/r86-dashboard-tail.css">
    </head><body class="creator-workspace cfs-r22-dashboard"><main class="container creator-dashboard-v166 cfs-r106-dashboard">
    <details class="creator-dashboard-diagnostics-v166" open><div class="creator-dashboard-diagnostics-body-v166">
    <section class="cfs-onboarding-v4" aria-label="Erste Schritte">
      <div class="cfs-onboarding-head"><div><span class="cfs-onboarding-kicker">ERSTE SCHRITTE</span><h2>In vier Schritten startklar.</h2><p>Nur das Wesentliche für einen sicheren und funktionierenden Start. TikTok und Launcher bleiben optional und können später dazukommen.</p></div><div class="cfs-onboarding-progress"><strong>0/4</strong><span>Status wird geprüft</span><div class="cfs-onboarding-progressbar"><i style="width:0%"></i></div></div></div>
      <div class="cfs-onboarding-steps">${[
        ["E-Mail bestätigen", "Bestätigt, dass du Zugriff auf deine Account-Adresse hast."],
        ["Account absichern", "Richte einen Passkey oder eine Authenticator-App ein."],
        ["Grundsetup speichern", "Theme, Ziel und deinen bevorzugten Workflow festlegen."],
        ["Erstes Widget", "Ein Widget anlegen – TikTok ist dafür nicht erforderlich."]
      ].map(([title, copy], index) => `<article class="cfs-onboarding-step"><div><div class="cfs-onboarding-step-top"><span class="cfs-onboarding-step-number">0${index + 1}</span><strong>${title}</strong></div><p>${copy}</p></div><div class="cfs-onboarding-step-status">WIRD GEPRÜFT</div></article>`).join("")}</div>
      <div class="cfs-onboarding-next"><div class="cfs-onboarding-next-copy"><span>DEIN NÄCHSTER SCHRITT</span><strong>E-Mail bestätigen</strong><p>Bestätige zunächst deine Adresse.</p></div><a class="btn primary" href="#">E-MAIL BESTÄTIGEN</a></div>
    </section></div></details></main></body></html>`, { waitUntil: "load" });
  await onboardingPage.evaluate(() => document.fonts?.ready);
  const onboardingWidths = [320, 360, 390, 430, 768, 1024, 1440];
  for (const width of onboardingWidths) {
    await onboardingPage.setViewportSize({ width, height: 900 });
    const layout = await onboardingPage.evaluate(() => {
      const shell = document.querySelector(".cfs-onboarding-v4");
      const parts = [".cfs-onboarding-head", ".cfs-onboarding-steps", ".cfs-onboarding-step", ".cfs-onboarding-next"]
        .flatMap(selector => [...shell.querySelectorAll(selector)]);
      return {
        viewport: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        shellClientWidth: shell.clientWidth,
        shellScrollWidth: shell.scrollWidth,
        overflowingParts: parts.map((node, index) => ({ index, name: node.className, client: node.clientWidth, scroll: node.scrollWidth })).filter(item => item.scroll > item.client + 1)
      };
    });
    assert(layout.documentWidth <= width + 1, `Dashboard onboarding expands the document at ${width}px: ${JSON.stringify(layout)}`);
    assert(layout.shellScrollWidth <= layout.shellClientWidth + 1, `Dashboard onboarding has internal horizontal overflow at ${width}px: ${JSON.stringify(layout)}`);
    assert.deepEqual(layout.overflowingParts, [], `Dashboard onboarding sub-layout overflows at ${width}px: ${JSON.stringify(layout)}`);
    cases += 1;
  }
  await onboardingPage.close();
  console.log(JSON.stringify({ status: "PASS", cases, pages: paths, widths, onboardingWidths, checks: ["Guide text wrapping and clipping with long unbroken text", "guide launcher flow layout", "visible control overlap at mobile widths", "account password-toggle/Guide overlap", "mobile dock Guide access", "horizontal overflow", "open panel viewport bounds", "reduced keyboard viewport bounds", "dashboard onboarding internal overflow", "drag and keyboard move", "minimize, navigation persistence and reopen", "close and launcher reopen", "viewport clamping", "browser errors"] }, null, 2));
} finally {
  await browser?.close().catch(() => {});
  await terminateOwnedProcessTree(server).catch(() => {});
}

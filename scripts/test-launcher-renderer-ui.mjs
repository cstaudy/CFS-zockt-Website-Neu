import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = path.join(root, "launcher", "renderer", "index.html");
const screenshotDir = path.join(os.tmpdir(), "cfs-launcher-renderer-phase13");
await mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const failures = [];

try {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    page.on("pageerror", error => failures.push(error.message));
    await page.addInitScript(() => {
      window.cfsLauncher = {
        onRenderProgress() {},
        async getState() {
          return { ok: true, state: {
            website: { status: "ready", origin: "https://example.invalid", deviceId: "device-test" },
            obs: { status: "disconnected", sources: [] },
            storage: { available: true },
            job: { id: "job-test-1", kind: "cut_export", status: "processing", payload: { manifest: {
              project_id: "project-test-1", project_title: "<img src=x onerror=alert(1)> Testprojekt"
            } } }
          } };
        }
      };
    });
    await page.goto(`file://${html.replaceAll("\\", "/")}`);
    assert.equal(await page.locator("#jobProject").textContent(), "<img src=x onerror=alert(1)> Testprojekt");
    assert.equal(await page.locator("#jobProjectId").textContent(), "Projekt-ID: project-test-1");
    assert.equal(await page.locator("#jobProjectId").isVisible(), true);
    assert.equal(await page.locator("#jobProject img").count(), 0, "Projekt-Titel wird nur als Text dargestellt");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "kein horizontaler Fensterüberlauf");
    await page.screenshot({ path: path.join(screenshotDir, `${viewport.width}x${viewport.height}.png`), fullPage: true });
    await page.close();
  }
  assert.deepEqual(failures, []);
  console.log(`Launcher Renderer UI PASS: synthetic project metadata, text-only rendering and desktop/mobile layout; screenshots: ${screenshotDir}`);
} finally {
  await browser.close();
}

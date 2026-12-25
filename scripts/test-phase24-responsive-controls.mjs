import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [uiCss, builderCss, websiteCss, dockScript] = await Promise.all([
  read("assets/css/cfs-ui-v18.css"),
  read("assets/css/cfs-r65-collection.css"),
  read("assets/css/website-studio.css"),
  read("assets/js/cfs-ui-v18.js")
]);
assert.match(dockScript, /Mobile Hauptnavigation/);
assert.match(dockScript, /"Konto"/);
assert.match(dockScript, /dockLink\("\/pages\/dashboard\.html","Start"/);

const browser = await chromium.launch({ headless: true });
let cases = 0;
try {
  for (const width of [320, 360, 390, 414, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.setContent(`<body class="creator-workspace cfs-ui-v3 cfs-os-v24 cfs-mobile-dock-ready">
      <main style="min-height:1100px"><h1>Dashboard</h1></main>
      <nav class="cfs-mobile-dock cfs-mobile-only" aria-label="Mobile Hauptnavigation">
        <a href="#dashboard"><span class="cfs-mobile-dock-icon" aria-hidden="true">⌂</span><span>Start</span></a>
        <a href="#tools"><span class="cfs-mobile-dock-icon" aria-hidden="true">▦</span><span>Tools</span></a>
        <a href="#plan"><span class="cfs-mobile-dock-icon" aria-hidden="true">▤</span><span>Plan</span></a>
        <a href="#live"><span class="cfs-mobile-dock-icon" aria-hidden="true">◉</span><span>Live</span></a>
        <a href="#apps"><span class="cfs-mobile-dock-icon" aria-hidden="true">◇</span><span>Apps</span></a>
        <a href="#account"><span class="cfs-mobile-dock-icon" aria-hidden="true">◎</span><span>Konto</span></a>
      </nav></body>`);
    await page.addStyleTag({ content: uiCss });
    if (width <= 760) {
      const measurements = await page.locator(".cfs-mobile-dock > *").evaluateAll(items => items.map(item => {
        const r = item.getBoundingClientRect();
        const icon = item.querySelector(".cfs-mobile-dock-icon").getBoundingClientRect();
        const label = item.querySelector(":scope > span:last-child").getBoundingClientRect();
        const labelNode = item.querySelector(":scope > span:last-child");
        return { left: r.left, right: r.right, width: r.width, height: r.height,
          iconCenter: icon.left + icon.width / 2, labelCenter: label.left + label.width / 2,
          labelOverflow: labelNode.scrollWidth > labelNode.clientWidth };
      }));
      assert.equal(measurements.length, 6);
      for (const item of measurements) {
        assert(item.left >= -0.5 && item.right <= width + 0.5, `Dock target exceeds ${width}px viewport`);
        assert(item.width >= 44 && item.height >= 44, `Dock target misses touch size at ${width}px: ${JSON.stringify(item)}`);
        assert(Math.abs(item.iconCenter - item.labelCenter) <= 2, `Dock icon and label are misaligned at ${width}px`);
        assert.equal(item.labelOverflow, false, `Dock label is clipped at ${width}px`);
      }
    } else {
      assert.equal(await page.locator(".cfs-mobile-dock").evaluate(node => getComputedStyle(node).display), "none",
        "The mobile dock must yield to desktop navigation at 768px");
    }
    cases += 1;
    await page.close();
  }

  {
    const page = await browser.newPage({ viewport: { width: 320, height: 820 } });
    await page.setContent(`<body class="creator-workspace cfs-website-studio"><main class="website-studio-shell">
      <section class="studio-layout"><aside class="studio-pages-panel"><h2>Bestehende Seiten</h2><div class="studio-existing-page-list">
      ${["Startseite", "Creator Suite", "Kontaktseite"].map(name => `<button class="studio-existing-page"><strong>${name}</strong><small>/seiten/${name.toLowerCase().replaceAll(" ", "-")}</small><span>ÜBERNEHMEN</span></button>`).join("")}
      </div></aside><main class="studio-canvas-panel">Vorschau</main><aside class="studio-properties-panel">Eigenschaften</aside></section>
      </main></body>`);
    await page.addStyleTag({ content: `${uiCss}\n${websiteCss}` });
    const items = await page.locator(".studio-existing-page").evaluateAll(nodes => nodes.map(node => {
      const r = node.getBoundingClientRect();
      const action = node.querySelector("span").getBoundingClientRect();
      return { left: r.left, right: r.right, actionRight: action.right,
        actionVisible: action.width > 0 && action.height > 0 };
    }));
    assert.equal(items.length, 3);
    for (const item of items) {
      assert(item.left >= -0.5 && item.right <= 320.5, "Website Studio page row exceeds mobile viewport");
      assert(item.actionVisible && item.actionRight <= 320.5, "Website Studio action label is clipped");
    }
    cases += 1;
    await page.close();
  }

  for (const width of [768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 760 } });
    await page.setContent(`<body class="creator-workspace cfs-r6-ui cfs-r7-ui cfs-guide-open" data-cfs-r108-view="universal-builder">
      <div id="builderApp"><section id="ub65Mount" class="ub65-app"><h1>Universal Builder</h1>
      <div class="ub65-main"><aside class="ub65-settings"><label>Element<select id="ub65Mode"><option>Text</option></select></label>
      <button id="ub65Add" type="button">Element hinzufuegen</button></aside><section class="ub65-work-area">
      <div style="height:260px">Vorschau</div><div class="ub94-edit-bar"><span>Bearbeitungsverlauf</span><button id="ub94Undo" type="button">Rueckgaengig</button></div>
      <div style="height:800px"></div></section></div></section></div>
      <div id="cfsGuideRoot"><section id="cfsGuidePanel" class="cfs-guide-panel" role="dialog" style="height:300px;display:grid"><div>Guide</div></section></div>
      </body>`);
    await page.addStyleTag({ content: `${uiCss}\n${builderCss}` });
    for (const id of ["ub65Mode", "ub65Add", "ub94Undo"]) {
      const target = page.locator(`#${id}`);
      await target.scrollIntoViewIfNeeded();
      const result = await target.evaluate(node => {
        const r = node.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { left: r.left, right: r.right, centerY: r.top + r.height / 2,
          hitTarget: hit === node || node.contains(hit), focused: (() => { node.focus(); return document.activeElement === node; })() };
      });
      assert(result.left >= -0.5 && result.right <= width - 420 + 0.5,
        `${id} must remain in the reserved editor column at ${width}px`);
      assert(result.hitTarget, `${id} is visually covered by the guide at ${width}px`);
      assert(result.focused, `${id} is not keyboard focusable at ${width}px`);
      cases += 1;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`Phase 24 responsive controls: PASS (${cases} viewport/control cases; dock, Website Studio actions, and Universal Builder guide hit-testing).`);

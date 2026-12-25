import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [dockCss, inspectorCss, widgetCss, integrationCss, integrationJs, widgetJs, builderJs] = await Promise.all([
  read("assets/css/cfs-ui-v18.css"),
  read("assets/css/cfs-suite-v203.css"),
  read("assets/css/widget-studio.css"),
  read("assets/css/cfs-design-studio-integration.css"),
  read("assets/js/cfs-design-studio-integration.js"),
  read("assets/js/widget-studio.js"),
  read("assets/js/universal-builder.js")
]);

assert.match(dockCss, /white-space:normal;overflow-wrap:anywhere;word-break:normal/);
assert.ok(inspectorCss.includes("grid-template-columns:repeat(2,minmax(0,1fr))!important"));
assert.match(inspectorCss, /container-type:inline-size/);
assert.match(widgetCss, /body\.cfs-design-studio-embed \.site-header/);
assert.match(integrationCss, /\.cfs-design-editor iframe\{display:block;width:100%/);
assert.match(integrationJs, /event\.origin !== location\.origin \|\| event\.source !== editorFrame\.contentWindow/);
assert.match(widgetJs, /type:"cfs:widget-saved",widgetId\},location\.origin/);
assert.match(builderJs, /cfs:builder-save-started/);
assert.match(builderJs, /cfs:builder-save-failed/);
assert.match(builderJs, /cfs:builder-saved"\)\);window\.dispatchEvent\(new CustomEvent\("cfs:builder-save-succeeded",\{detail:\{id:confirmed\.id,version:confirmed\.version\}\}\)\)/);

const browser = await chromium.launch({ headless: true });
let cases = 0;
try {
  for (const width of [320, 360, 390, 414, 768, 1440]) {
    for (const zoom of width === 320 ? [1, 1.25, 2] : [1]) {
      const cssWidth=Math.floor(width/zoom);
      const page = await browser.newPage({ viewport: { width:cssWidth, height: 900 }, hasTouch: width <= 414, isMobile: width <= 414 });
      await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0" class="creator-workspace cfs-os-v24 cfs-mobile-dock-ready" data-cfs-suite-v203="1">
        <main style="min-height:1100px"><h1>Workspace</h1></main>
        <nav class="cfs-mobile-dock cfs-mobile-only" aria-label="Mobile Hauptnavigation">
          ${[["Start","⌂"],["Tools","▦"],["Plan","▤"],["Live","◉"],["Apps","◇"],["Konto","◎"]].map(([label,icon])=>`<a href="#"><span class="cfs-mobile-dock-icon" aria-hidden="true">${icon}</span><span>${label}</span></a>`).join("")}
        </nav>
        <aside class="ws-editor-right-v2" style="width:300px!important;max-width:100vw!important;box-sizing:border-box;position:relative;right:auto;top:auto;margin-left:auto;background:#06111f;color:white">
          <nav class="ws-simple-editor-nav" aria-label="Gestaltungsschritte">
            ${[["Vorlage","Layout & Themen"],["Inhalt","Text, Wert oder Datei"],["Design","Farben & Rahmen"],["Position","Platz & Größe"],["Effekte","Bewegung & Glow"],["Testen","Vorschau & Live-Check"]].map(([title,sub],i)=>`<button type="button"><b>${i+1}</b><span><strong>${title}</strong><small>${sub}</small></span></button>`).join("")}
          </nav>
          <div class="ws-simple-step-controls"><button type="button">← ZURÜCK</button><div><span>SCHRITT 1 VON 6</span><strong>Vorlage wählen</strong></div><button type="button">WEITER →</button></div>
          <button class="ws-brand-apply-launch"><span>◆</span><div><strong>MEINE MARKE</strong><small>Creator-Farben, Schrift und Logo einmal speichern und auf Widgets anwenden.</small></div><b>ÖFFNEN</b></button>
        </aside>
      </body></html>`);
      await page.addStyleTag({ content: `${dockCss}\n${widgetCss}\n${inspectorCss}` });
      if (width <= 760) {
        const dock = await page.locator(".cfs-mobile-dock > *").evaluateAll(items => items.map(item => {
          const r = item.getBoundingClientRect();
          const label = item.querySelector(":scope > span:last-child");
          const lr = label.getBoundingClientRect();
          return { left:r.left,right:r.right,width:r.width,height:r.height,labelOverflow:label.scrollWidth>label.clientWidth,labelLeft:lr.left,labelRight:lr.right };
        }));
        for (const item of dock) {
          assert(item.width * zoom >= 44 && item.height * zoom >= 44, `Dock target below 44 physical pixels at ${width}px and ${zoom}x: ${JSON.stringify(item)}`);
          assert.equal(item.labelOverflow, false, `Dock label clipped at ${width}px and ${zoom}x`);
          assert(item.left >= -1 && item.right <= cssWidth + 1, `Dock target outside viewport at ${width}px and ${zoom}x`);
          assert(item.labelLeft >= item.left - 1 && item.labelRight <= item.right + 1, `Dock label outside its own cell at ${width}px and ${zoom}x`);
        }
      } else {
        assert.equal(await page.locator(".cfs-mobile-dock").evaluate(el => getComputedStyle(el).display), "none");
      }
      const inspector = await page.locator(".ws-editor-right-v2").evaluate(el => {
        const panel=el.getBoundingClientRect();
        const nav = el.querySelector(".ws-simple-editor-nav").getBoundingClientRect();
        const controls = [...el.querySelectorAll(".ws-simple-editor-nav button")].map(button => {
          const b=button.getBoundingClientRect(), labels=[...button.querySelectorAll("strong,small")].map(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth}});
          return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,labels};
        });
        const step=[...el.querySelector(".ws-simple-step-controls").children].map(node=>{const r=node.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom}});
        const brand=el.querySelector(".ws-brand-apply-launch").getBoundingClientRect();
        return {left:panel.left,right:panel.right,navLeft:nav.left,navRight:nav.right,controls,step,brand:{left:brand.left,right:brand.right}};
      });
      for (const control of inspector.controls) {
        assert(control.left >= inspector.navLeft - 1 && control.right <= inspector.navRight + 1, `Inspector step escapes its grid at ${width}px`);
        for (const label of control.labels) {
          assert(label.left >= control.left - 1 && label.right <= control.right + 1, `Inspector label escapes its button at ${width}px: ${JSON.stringify({control,label})}`);
          assert(label.clientWidth >= 1 && label.scrollWidth <= label.clientWidth + 1, `Inspector label is clipped at ${width}px: ${JSON.stringify({label,inspector})}`);
        }
      }
      assert(inspector.left >= -1 && inspector.right <= cssWidth + 1, `Inspector panel escapes viewport at ${width}px and ${zoom}x: ${JSON.stringify(inspector)}`);
      assert(inspector.brand.left >= inspector.left - 1 && inspector.brand.right <= inspector.right + 1, `Brand action escapes inspector at ${width}px and ${zoom}x: ${JSON.stringify(inspector)}`);
      cases += 1;
      await page.close();
    }
  }

  const runtimePage=await browser.newPage({viewport:{width:1280,height:900}});
  await runtimePage.route("http://cfs.test/**", route => route.fulfill({status:200,contentType:"text/html",body:"<!doctype html><html><head><meta name=viewport content='width=device-width,initial-scale=1'></head><body></body></html>"}));
  await runtimePage.goto("http://cfs.test/");
  await runtimePage.setContent(`<section id="ub65Mount"><div class="ub65-work-area"></div></section>`);
  await runtimePage.evaluate(() => {
    const data={ready:true,widgets:[{id:"widget-1",name:"Test Widget",status:"draft",version:2}],widget_refs:[{widget_id:"widget-1",name:"Test Widget",version:2}]};
    window.__refreshCount=0;
    window.__refreshPromise=new Promise((_resolve,reject)=>{window.__rejectRefresh=reject});
    window.CFSUniversalBuilder={snapshot:()=>data,refreshWidgets:()=>{window.__refreshCount++;return window.__refreshPromise},attachWidget:id=>{if(!data.widget_refs.some(ref=>ref.widget_id===id))data.widget_refs.push({widget_id:id,name:"Neues Widget",version:1})},detachWidget:id=>{data.widget_refs=data.widget_refs.filter(ref=>ref.widget_id!==id)},createWidget:async name=>{const widget={id:"widget-2",name,status:"draft",version:1};data.widgets.push(widget);return widget}};
  });
  await runtimePage.addScriptTag({content:integrationJs});
  await runtimePage.locator('[data-cfs-widget-edit="widget-1"]').click();
  const frame=runtimePage.locator("[data-cfs-widget-editor-frame]");
  assert.match(await frame.getAttribute("src"),/widget=widget-1.*embed=design-studio/);
  assert.equal(await runtimePage.locator("[data-cfs-design-editor]").evaluate(node=>node.hidden),false);
  await runtimePage.evaluate(() => {
    const frame=document.querySelector("[data-cfs-widget-editor-frame]");
    window.dispatchEvent(new MessageEvent("message",{origin:"http://evil.test",source:frame.contentWindow,data:{type:"cfs:widget-saved",widgetId:"widget-1"}}));
  });
  await runtimePage.waitForTimeout(25);
  assert.equal(await runtimePage.evaluate(()=>window.__refreshCount),0,"foreign-origin save messages must be ignored");
  await runtimePage.evaluate(() => {
    const frame=document.querySelector("[data-cfs-widget-editor-frame]");
    window.dispatchEvent(new MessageEvent("message",{origin:location.origin,source:frame.contentWindow,data:{type:"cfs:widget-saved",widgetId:"widget-1"}}));
  });
  await runtimePage.waitForFunction(()=>window.__refreshCount===1);
  await runtimePage.evaluate(() => window.dispatchEvent(new CustomEvent("cfs:builder-save-started")));
  assert.equal(await runtimePage.locator("[data-cfs-widget-status]").textContent(), "Bundle wird gespeichert …");
  await runtimePage.evaluate(() => window.dispatchEvent(new CustomEvent("cfs:builder-save-failed")));
  assert.equal(await runtimePage.locator("[data-cfs-widget-status]").textContent(), "Bundle nicht gespeichert. Prüfe die Builder-Fehlermeldung und versuche es erneut.");
  await runtimePage.evaluate(() => window.dispatchEvent(new CustomEvent("cfs:builder-saved")));
  assert.equal(await runtimePage.locator("[data-cfs-widget-status]").textContent(), "Bundle nicht gespeichert. Prüfe die Builder-Fehlermeldung und versuche es erneut.", "legacy state-change events must not be reported as a successful bundle save");
  await runtimePage.evaluate(() => window.__rejectRefresh(new Error("synthetic widget refresh failure")));
  await runtimePage.waitForTimeout(25);
  assert.equal(await runtimePage.locator("[data-cfs-widget-status]").textContent(), "Bundle nicht gespeichert. Prüfe die Builder-Fehlermeldung und versuche es erneut.", "a late widget-list refresh failure must not overwrite the current bundle save failure");
  await runtimePage.evaluate(() => window.dispatchEvent(new CustomEvent("cfs:builder-save-succeeded", { detail: { id: "bundle-1", version: 2 } })));
  assert.equal(await runtimePage.locator("[data-cfs-widget-status]").textContent(), "Bundle wurde erfolgreich gespeichert.");
  await runtimePage.locator("[data-cfs-widget-editor-close]").click();
  await runtimePage.locator("[data-cfs-widget-create]").click();
  assert.match(await frame.getAttribute("src"),/widget=widget-2.*embed=design-studio/);
  assert.equal(await runtimePage.locator("[data-cfs-design-editor]").evaluate(node=>node.hidden),false);
  await runtimePage.close();
  cases += 3;
} finally {
  await browser.close();
}
console.log(`Phase 35 design workspace: PASS (${cases} Chromium viewport/zoom cases; dock labels and touch targets, inspector steps, brand action).`);

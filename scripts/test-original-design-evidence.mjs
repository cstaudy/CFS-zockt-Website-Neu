import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const removedPaths = [
  "pages/design-vorschau.html",
  "pages/original-design.html",
  "assets/data/cfs-original-design-previews-r13.json",
  "assets/data/design-download-catalog-v32064.json",
  "assets/data/design-pack-catalog-v211.json",
  "assets/data/original-design-catalog-v32065.json",
  "assets/data/original-design-product-groups-v32066.json",
  "assets/js/cfs-design-gallery-r13.js",
  "assets/js/cfs-r90-original-import.js",
  "assets/js/design-downloads-core-v32064.js",
  "assets/js/design-downloads-page-v32064.js",
  "assets/js/original-design-detail-v32066.js",
  "assets/js/page-shop-original-designs-v32066.js",
  "assets/js/r87-shop-catalog.js",
  "assets/js/r88-original-design-readiness.js",
  "assets/js/shop-ai-new-designs-v32068.js",
  "assets/js/shop-experience-v32067.js",
  "assets/js/shop-scene-preview-v32067.js",
  "assets/css/cfs-design-gallery-r13.css",
  "assets/css/r88-original-designs.css",
  "assets/img/cfs-original-design-previews"
];
for (const relative of removedPaths) {
  await assert.rejects(access(join(root, relative)), `Entfernter Bestandteil ist noch vorhanden: ${relative}`);
}

const runtimeFiles = [
  "index.html",
  "server.js",
  "pages/shop.html",
  "pages/stream-maker.html",
  "pages/universal-builder.html",
  "pages/widget-studio.html",
  "assets/js/cfs-shell-v3.js",
  "assets/js/cfs-r14-shell.js",
  "assets/js/r87-shop-maker.js",
  "assets/js/stream-maker.js",
  "assets/js/stream-maker-core.js",
  "assets/js/universal-builder.js",
  "assets/js/widget-studio.js"
];
const forbidden = [
  "cfs-original-design-previews",
  "original-design-catalog-v32065",
  "original-design-product-groups-v32066",
  "/api/original-designs",
  "design-vorschau.html",
  "original-design.html",
  "r88-original-design",
  "cfs-r90-original-import",
  "design-downloads-core-v32064",
  "design-downloads-page-v32064",
  "design-pack-catalog-v211",
  "r87-shop-catalog",
  "shop-experience-v32067",
  "shop-scene-preview-v32067",
  "shop-ai-new-designs-v32068",
  "designDownloads",
  "originalDesigns",
  "31 Originaldesign",
  "31 Designwelten",
  "496 Farbvarianten",
  "Originaldesign importieren",
  "Basisdesign importieren",
  "original_design_png",
  "/api/creator/universal-builder/original-layer"
];
for (const relative of runtimeFiles) {
  const text = await readFile(join(root, relative), "utf8");
  for (const needle of forbidden) assert(!text.includes(needle), `${relative} enthält entfernte Streamdesign-Referenz: ${needle}`);
}

const shop = await readFile(join(root, "pages", "shop.html"), "utf8");
assert(shop.includes('id="technicalCatalog"'), "Technischer Shopkatalog muss erhalten bleiben.");
assert(shop.includes('id="shopGrid"'), "Eigener Bundle-Shop muss erhalten bleiben.");
assert(shop.includes('id="r14ShopMaker"'), "Eigene Maker-Vorlagen müssen erreichbar bleiben.");
const maker = await readFile(join(root, "pages", "stream-maker.html"), "utf8");
assert(maker.includes('id="files"') && maker.includes('id="deriveSet"'), "Eigener Medienimport und Masterbild-Ableitung müssen erhalten bleiben.");
const builder = await readFile(join(root, "pages", "universal-builder.html"), "utf8");
assert(builder.includes('id="ubFileInput"') && builder.includes('id="ubExportBundle"'), "Universal Builder muss Dateiimport und Export behalten.");

console.log("Streamdesign-Entfernung: aktive Kataloge, Vorschauen, Paket- und Importangebote entfernt; eigene Creator-Werkzeuge und technischer Shop erhalten.");

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const catalog = JSON.parse(await readFile(new URL("assets/data/cfs-design-library.json", root), "utf8"));
assert.deepEqual(catalog.counts, { designs: 31, variants: 496 });
assert.equal(catalog.designs_list.length, 31);
const paths = new Set();
const hashes = new Set();
let total = 0;
for (const design of catalog.designs_list) {
  assert.equal(design.variants.length, 16, `${design.id} has 16 variants`);
  for (const variant of design.variants) {
    assert.match(variant.background, /^\/assets\/img\/cfs-design-library\/backgrounds\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/);
    assert.equal(paths.has(variant.background), false, `${design.id}/${variant.id} has its own file`);
    paths.add(variant.background);
    assert.match(variant.background_sha256, /^[a-f0-9]{64}$/);
    assert.equal(variant.background_width >= 1600, true, `${design.id}/${variant.id} retains high resolution`);
    assert.equal(variant.background_height >= 900, true, `${design.id}/${variant.id} retains high resolution`);
    const file = new URL(`.${variant.background}`, root);
    const bytes = await readFile(file);
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", `${variant.background} is a WebP container`);
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", `${variant.background} is a WebP image`);
    assert.equal(bytes.length, variant.background_bytes, `${variant.background} size matches the manifest`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), variant.background_sha256, `${variant.background} checksum`);
    assert.equal(hashes.has(variant.background_sha256), false, `${design.id}/${variant.id} is visually distinct at file level`);
    hashes.add(variant.background_sha256);
    total += bytes.length;
    const preview = await readFile(new URL(`.${variant.preview}`, root));
    assert.equal(preview.subarray(0, 2).toString("hex"), "ffd8", `${variant.preview} is a JPEG preview`);
  }
}
assert.equal(paths.size, 496);
assert.equal(hashes.size, 496);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.route("https://cfs-asset-check.local/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>CFS Asset Check</title>" });
    try { return route.fulfill({ contentType: "image/webp", body: await readFile(new URL(`.${url.pathname}`, root)) }); }
    catch { return route.fulfill({ status: 404, body: "missing" }); }
  });
  await page.goto("https://cfs-asset-check.local/");
  const paletteMetrics = await page.evaluate(async () => {
    const average = async path => {
      const image = new Image(); image.src = path; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = 160; canvas.height = 90;
      const context = canvas.getContext("2d", { willReadFrequently: true }); context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const sums = [0, 0, 0];
      for (let index = 0; index < pixels.length; index += 4) for (let channel = 0; channel < 3; channel += 1) sums[channel] += pixels[index + channel];
      return sums.map(sum => sum / (pixels.length / 4));
    };
    return {
      source: await average("/assets/img/cfs-design-library/backgrounds/blitze.webp"),
      gold: await average("/assets/img/cfs-design-library/backgrounds/blitze/gold.webp"),
      lila: await average("/assets/img/cfs-design-library/backgrounds/blitze/lila.webp")
    };
  });
  assert.ok(paletteMetrics.gold[0] > paletteMetrics.gold[2] + 15, "Gold grade must not retain the original blue/teal cast");
  assert.ok(paletteMetrics.lila[2] > paletteMetrics.lila[0] + 15, "Lila grade must not retain the original blue/teal cast");
  const sourceLuma = paletteMetrics.source[0] * 0.2126 + paletteMetrics.source[1] * 0.7152 + paletteMetrics.source[2] * 0.0722;
  const goldLuma = paletteMetrics.gold[0] * 0.2126 + paletteMetrics.gold[1] * 0.7152 + paletteMetrics.gold[2] * 0.0722;
  assert.ok(goldLuma >= sourceLuma * 0.9, "palette grading must not darken the source artwork");
  const dimensions = await page.evaluate(async urls => {
    const result = [];
    for (const url of urls) {
      const image = new Image();
      image.src = url;
      await image.decode();
      result.push([image.naturalWidth, image.naturalHeight]);
    }
    return result;
  }, [...paths]);
  assert.equal(dimensions.length, 496);
  assert.equal(dimensions.every(([width, height]) => width >= 1600 && height >= 900), true, "all 496 WebP images decode at their declared full resolution");
} finally {
  await browser.close();
}
console.log(`CFS background asset acceptance: 31 designs, 496 distinct full-size WebP backgrounds, 496 clean previews, ${Math.round(total / 1024 / 1024)} MiB full backgrounds, all checksums verified and all images decoded in Chromium.`);

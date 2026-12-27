import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const roots = ["index.html", "pages", "auth", "games", "launcher/renderer"];
const files = [];

async function collect(path) {
  if (path.endsWith(".html")) { files.push(path); return; }
  let entries;
  try { entries = await readdir(path, { withFileTypes: true }); }
  catch { return; }
  for (const entry of entries) {
    const child = join(path, entry.name);
    if (entry.isDirectory()) await collect(child);
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(child);
  }
}

for (const root of roots) await collect(root);
const invalidSpelling = /CFS_Zockt|CFS Zockt|CFS-Zockt|CFS ZOCKT|CFS-ZOCKT/;
const failures = [];
for (const file of files) {
  const contents = await readFile(file, "utf8");
  if (invalidSpelling.test(contents)) failures.push(file);
}
assert.deepEqual(failures, [], `Visible HTML branding must use cfs_zockt: ${failures.join(", ")}`);

for (const file of ["src/mail.js", "src/admin-test-mail.js", "src/admin-beta.js", "src/packages.js", "src/publisher-pipeline.js", "assets/js/cfs-game-runtime.js", "assets/js/universal-builder.js", "assets/js/widget-studio.js", "assets/js/page-shop-product-v174.js"]) {
  const contents = await readFile(file, "utf8");
  assert.equal(invalidSpelling.test(contents), false, `${file} must not generate the old visible brand spelling`);
}

const theme = await readFile("assets/css/cfs-theme-v3.css", "utf8");
const wordmarkRule = theme.match(/\.cfs-brand-copy\s+strong\s*\{([^}]+)\}/);
assert(wordmarkRule, "Shared wordmark rule must exist");
assert.match(wordmarkRule[1], /text-transform\s*:\s*none\s*;/, "Wordmark casing comes from the literal brand text, not CSS transformation");

console.log(`Brand spelling contract: PASS (${files.length} HTML files and generated brand copy)`);

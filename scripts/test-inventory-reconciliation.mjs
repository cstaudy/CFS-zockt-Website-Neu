import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (["node_modules", ".git", "_codex_sources", "work"].includes(entry.name)) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(relative(root, full).replaceAll("\\", "/"));
  }
  return files.sort();
}

const all = await htmlFiles(root);
const regular = all.filter(path => path === "index.html" || /^pages\/[^/]+\.html$/.test(path));
const technical = all.filter(path => !regular.includes(path));
const expectedTechnical = new Set([
  "auth/tiktok/callback.html", "games/runtime.html", "launcher/renderer/index.html",
  "assets/cfson/obs-probequelle.html", "docs/design/ORIGINALDESIGN_FONT_PROBEN.html",
  "widgets/follower-goal.html", "widgets/output.html", "widgets/scene.html",
  "widgets/stream-maker.html", "widgets/studio.html"
]);
// Current Website 3 master inventory: 57 regular pages plus 10 explicitly
// classified technical endpoints. Keep this explicit so an unreviewed page
// addition still fails the reconciliation instead of silently changing scope.
assert.equal(all.length, 67, "the complete repository HTML inventory must remain 67 files");
assert.equal(regular.length, 57, "the regular website inventory must remain 57 files");
assert.deepEqual(new Set(technical), expectedTechnical, "technical endpoints must be explicitly classified");
const inventory = (await readFile(new URL("../docs/WEBSITE_FUNKTIONSINVENTAR.csv", import.meta.url), "utf8"))
  .trim().split(/\r?\n/).slice(1).map(line => line.split(";"));
const inventoriedPages = new Set(inventory.filter(row => row[0] === "PAGE").map(row => row[1]));
assert.deepEqual(inventoriedPages, new Set(all), "the function inventory must cover regular and technical HTML files");
console.log(JSON.stringify({ status: "PASS", total_html: all.length, regular_pages: regular.length, technical_endpoints: technical.length, technical }, null, 2));

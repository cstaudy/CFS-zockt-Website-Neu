import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "_codex_sources") continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

const inventoryPath = new URL("../docs/WEBSITE_FUNKTIONSINVENTAR.csv", import.meta.url);
const lines = (await readFile(inventoryPath, "utf8")).trim().split(/\r?\n/);
const header = lines.shift().split(";");
assert.deepEqual(header, [
  "record_type", "page_or_flow", "category", "user_action", "javascript_handler", "api",
  "permission", "persistenz", "result", "status", "test_evidence", "external_acceptance"
]);

const records = lines.map((line, index) => {
  const fields = line.split(";");
  assert.equal(fields.length, header.length, `inventory row ${index + 2} must have ${header.length} fields`);
  return Object.fromEntries(header.map((key, fieldIndex) => [key, fields[fieldIndex]]));
});
const pages = records.filter(record => record.record_type === "PAGE");
const flows = records.filter(record => record.record_type === "FLOW");
const expectedPages = new Set((await htmlFiles(root)).map(file => relative(root, file).replaceAll("\\", "/")));
// TECHNISCH IMPLEMENTIERT means that implementation/contracts exist while
// explicitly listed browser, provider, device, mail, production, or other
// acceptance evidence remains open. It is not production-ready.
const statuses = new Set(["IMPLEMENTIERT", "LOKAL GETESTET", "DEFEKT", "UNVOLLSTÄNDIG", "FEHLEND", "EXTERNE ABNAHME OFFEN", "BEWUSST PAUSIERT"]);
statuses.add("TECHNISCH IMPLEMENTIERT");
statuses.add("LOKAL IMPLEMENTIERT");
statuses.add("ENTFERNT");
assert.equal(new Set(pages.map(record => record.page_or_flow)).size, pages.length, "page inventory must not duplicate paths");
assert.equal(pages.length, expectedPages.size, "all current HTML pages must be inventoried");
assert(flows.length >= 20, "core user flows must be inventoried");
assert(records.every(record => statuses.has(record.status)), "inventory uses only documented status values");
assert(records.every(record => record.user_action && record.javascript_handler && record.api && record.permission && record.persistenz && record.result && record.test_evidence), "inventory rows must contain the complete mapping fields");

const inventoriedPages = new Set(pages.map(record => record.page_or_flow));
assert.deepEqual([...expectedPages].sort(), [...inventoriedPages].sort(), "inventory must cover every HTML file exactly");
const roadmap = await readFile(new URL("../pages/roadmap.html", import.meta.url), "utf8");
assert.doesNotMatch(roadmap, /Backend 3\.20\.39|Schema 79|Launcher 0\.47\.30/, "roadmap must not publish stale hardcoded versions");

console.log(`Website function inventory: ${pages.length} HTML pages and ${flows.length} core flows mapped.`);

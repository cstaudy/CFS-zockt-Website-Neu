import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const draft = await readFile(new URL("../docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql", import.meta.url), "utf8");
assert.match(draft, /DRAFT ONLY/);
for (const table of ["creator_planner_items", "creator_analytics_snapshots", "creator_stream_preflight_runs", "shop_product_visuals"]) assert.match(draft, new RegExp(`create table if not exists ${table}`));
assert.match(draft, /on delete cascade/);
assert.match(draft, /Rollback plan/);
assert.doesNotMatch(draft, /insert into|update |delete from/i);
const schemaRelease = await readFile(new URL("../docs/operations/AUFTRAG_14_17_SCHEMAFREIGABE.md", import.meta.url), "utf8");
const draftFiles = [
  "FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql",
  "CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql",
  "WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql"
];
for (const name of draftFiles) {
  const contents = await readFile(new URL(`../docs/operations/${name}`, import.meta.url));
  // Git may check these text files out with CRLF on Windows. The reviewed
  // schema hashes identify the repository's canonical LF content, so normalize
  // line endings before hashing without changing any SQL draft on disk.
  const canonicalContents = contents.toString("utf8").replace(/\r\n/g, "\n");
  const hash = createHash("sha256").update(canonicalContents, "utf8").digest("hex").toUpperCase();
  assert.match(schemaRelease, new RegExp(hash), `Schemafreigabe muss den aktuellen Hash fuer ${name} enthalten`);
}
for (const path of ["migrations/037.sql", "migrations/038.sql", "migrations/039.sql"]) {
  await assert.rejects(readFile(new URL(`../${path}`, import.meta.url)), /ENOENT/);
}
console.log("Auftrag 14.14 draft package: all three additive drafts, checksums and unregistered 037-039 guard passed.");

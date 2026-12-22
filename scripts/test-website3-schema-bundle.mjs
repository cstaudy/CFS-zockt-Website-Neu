import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const root = new URL("../docs/operations/", import.meta.url);
const files = [
  "FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql",
  "CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql",
  "WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql"
];
const texts = new Map();
for (const file of files) texts.set(file, await readFile(new URL(file, root), "utf8"));
const bundle = await readFile(new URL("WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql", root), "utf8");
const hash = text => createHash("sha256").update(text).digest("hex").toUpperCase();

for (const file of files) {
  assert.ok(bundle.includes(`\\ir ${file}`));
  assert.match(texts.get(file), /create table if not exists/i);
  assert.doesNotMatch(texts.get(file), /insert\s+into\s+schema_migrations/i);
}
assert.match(bundle, /begin;/i);
assert.match(bundle, /commit;/i);
assert.deepEqual([...bundle.matchAll(/\\ir\s+([^\r\n]+)/g)].map(match => match[1]), files);
for (const table of ["website_studio_pages", "website_studio_page_versions", "website_studio_designs", "website_studio_navigation", "website_studio_templates", "website_studio_components", "website_studio_media", "website_studio_audit"]) assert.match(texts.get("WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql"), new RegExp(`create table if not exists ${table}`));
assert.match(texts.get("WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql"), /foreign key \(page_id, account_id\)/i);
assert.match(texts.get("WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql"), /unique\(account_id, source_path\)/i);
console.log(JSON.stringify({ ok: true, files: files.map(file => ({ file, sha256: hash(texts.get(file)) })), bundle_sha256: hash(bundle), production_ledger_changes: false }));

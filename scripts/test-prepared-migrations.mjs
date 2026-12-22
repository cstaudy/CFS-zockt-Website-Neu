import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json", import.meta.url), "utf8"));
assert.equal(manifest.status, "PREPARED_UNREGISTERED");
assert.equal(manifest.registered_in_repository_migrations, false);
assert.equal(manifest.applied_to_any_database, false);
assert.equal(manifest.ledger_changes_performed, false);
assert.equal(manifest.explicit_approval_required, true);
assert.equal(manifest.migrations.length, 3);

const migrationNumbers = manifest.migrations.map((item) => item.number);
assert.deepEqual(migrationNumbers, ["038", "039", "040"]);
assert.deepEqual(manifest.migrations.map((item) => item.sequence), [1, 2, 3]);

function stripComments(sql) {
  return sql.replace(/--[^\r\n]*/g, "");
}

function canonicalText(text) {
  // The documented checksums identify LF-normalized repository content,
  // independent of core.autocrlf on the Windows machine running this test.
  return text.replace(/\r\n/g, "\n");
}

function summary(sql) {
  const source = stripComments(sql);
  const matches = (pattern) => [...source.matchAll(pattern)].length;
  return {
    tables: [...source.matchAll(/create table if not exists\s+([a-z0-9_]+)/gi)].map((match) => match[1]),
    indexes: [...source.matchAll(/create index if not exists\s+([a-z0-9_]+)/gi)].map((match) => match[1]),
    constraint_counts: {
      primary_key: matches(/\bprimary\s+key\b/gi),
      foreign_key: matches(/\bforeign\s+key\b/gi),
      unique: matches(/\bunique\s*\(/gi),
      check: matches(/\bcheck\s*\(/gi)
    },
    foreign_key_targets: [...source.matchAll(/\breferences\s+([a-z0-9_]+)/gi)].map((match) => match[1]),
    delete_rules: [...source.matchAll(/\bon\s+delete\s+(cascade|restrict|set null|set default|no action)/gi)].map((match) => match[1].toUpperCase()),
    permissions: { grant: matches(/\bgrant\b/gi), revoke: matches(/\brevoke\b/gi) },
    data_writes: {
      insert: matches(/\binsert\s+into\b/gi),
      update: matches(/\bupdate\s+[a-z_]/gi),
      delete: matches(/\bdelete\s+from\b/gi),
      truncate: matches(/\btruncate\b/gi)
    }
  };
}

for (const item of manifest.migrations) {
  const source = canonicalText(await readFile(new URL(`../${item.source_draft}`, import.meta.url), "utf8"));
  const digest = createHash("sha256").update(source, "utf8").digest("hex").toUpperCase();
  assert.equal(digest, item.sha256, `Pruefsumme stimmt nicht fuer ${item.source_draft}`);
  const actual = summary(source);
  for (const key of ["tables", "indexes", "constraint_counts", "foreign_key_targets", "delete_rules", "permissions", "data_writes"]) {
    assert.deepEqual(actual[key], item[key], `${key} stimmt nicht fuer ${item.source_draft}`);
  }
  assert.equal((await readFile(new URL(`../migrations/${item.intended_filename}`, import.meta.url)).catch(() => null)) === null, true, `${item.intended_filename} darf noch nicht registriert sein`);
}

const draftBundle = await readFile(new URL("../docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql", import.meta.url), "utf8");
assert.equal(createHash("sha256").update(canonicalText(draftBundle), "utf8").digest("hex").toUpperCase(), manifest.combined_draft.sha256);
console.log("Prepared migrations 038-040: checksums, order, schema objects, constraints, indexes, delete rules, permissions and unregistered guard passed.");

import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";
const packageDoc = await readFile(new URL("../docs/operations/ADDITIVE_MIGRATIONS_FREIGABEPAKET.md", import.meta.url), "utf8");
const psDraft = await readFile(new URL("../docs/operations/PLAYSTATION_ADDITIVE_MIGRATION_DRAFT.sql", import.meta.url), "utf8");
const manifest = await readFile(new URL("../docs/operations/ARBEITSBAUM_SICHERUNG_99d1431.md", import.meta.url), "utf8");

for (const marker of ["Paket A", "Paket B", "Paket C", "Paket D", "Paket E", "Paket F", "PG18-Testplan", "Rollback und Übergabe"]) {
  assert.match(packageDoc, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `Missing migration package section: ${marker}`);
}
assert.match(psDraft, /ENTWURF/);
assert.match(psDraft, /nicht angewendet/);
assert.match(packageDoc, /youtube_connections/);
assert.match(packageDoc, /twitch_eventsub_events/);
assert.match(packageDoc, /twitch_chat_messages/);
assert.match(packageDoc, /creator_public_visibility/);
assert.match(manifest, /Staged Änderungen: keine/);

const migrationFiles = await readdir(new URL("../migrations/", import.meta.url));
const activeAdditiveMigrations = migrationFiles.filter(name => Number(name.slice(0, 3)) >= 28 && name !== "041_shared_rate_limit_store.sql");
assert.deepEqual(activeAdditiveMigrations, [
  "028_provider_sync_schema.sql",
  "029_twitch_eventsub_playstation_metrics.sql",
  "030_creator_public_visibility.sql",
  "031_beta_cohorts.sql",
  "032_shop_catalog.sql",
  "033_youtube_channel_projection.sql",
  "034_twitch_eventsub_ingestion.sql",
  "035_admin_elevation.sql",
  "036_instagram_read_model.sql",
  "037_resumable_upload_sessions.sql",
  "042_upload_object_lifecycle.sql",
  "043_beta_test_sessions.sql",
  "044_youtube_oauth_transactions.sql",
  "045_tiktok_review_connections.sql",
  "046_creator_invitations.sql",
  "047_creator_invitation_management.sql"
], "Only reviewed additive migration files may be active");
const uploadSessionsMigration = await readFile(new URL("../migrations/037_resumable_upload_sessions.sql", import.meta.url), "utf8");
assert.match(uploadSessionsMigration, /create table if not exists creator_upload_sessions/);
assert.match(uploadSessionsMigration, /create table if not exists creator_upload_session_parts/);
assert.match(uploadSessionsMigration, /references accounts\(id\) on delete cascade/);
assert.doesNotMatch(uploadSessionsMigration, /\b(insert into|update\s+[a-z_]|delete from|grant|revoke)\b/i,
  "resumable upload migration must be additive DDL only");
const sharedRateLimitDraft = await readFile(new URL("../migrations/041_shared_rate_limit_store.sql", import.meta.url), "utf8");
assert.match(sharedRateLimitDraft, /^-- Draft only\./);
assert.match(sharedRateLimitDraft, /never store raw IPs, emails, tokens/i);
assert.doesNotMatch(sharedRateLimitDraft, /access_token\s+text\s+not null|refresh_token\s+text\s+not null/i);
const registeredMigrations = await readFile(new URL("../src/migrations.js", import.meta.url), "utf8");
assert.doesNotMatch(registeredMigrations, /041_shared_rate_limit_store\.sql/,
  "shared rate-limit migration must remain unregistered until separately approved");
assert.equal(migrationFiles.some(name => /household|haushalt|family|budget/i.test(name)), false,
  "Household migration topics must not appear as active filenames");
for (const name of migrationFiles.filter(name => Number(name.slice(0, 3)) >= 28)) {
  const sql = await readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8");
  assert.doesNotMatch(sql, /access_token\s+text\s+not null|refresh_token\s+text\s+not null/i,
    `${name} must not introduce raw token columns`);
}
await access(new URL("../docs/operations/ADDITIVE_MIGRATIONS_FREIGABEPAKET.md", import.meta.url));
console.log("Additive migration package: reviewed migrations 028-037 and sparse 042-043 registration; drafts 038-041 remain excluded; token boundary and project boundary passed.");

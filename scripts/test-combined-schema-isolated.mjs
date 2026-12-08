import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";
import { applyMigrations } from "../src/migration-runner.js";

const connectionString = String(process.env.DATABASE_URL || "");
if (!connectionString) throw new Error("DATABASE_URL is required for the isolated combined schema test.");
const parsed = new URL(connectionString);
if (!["127.0.0.1", "localhost", "::1"].includes(parsed.hostname)) {
  throw new Error("REFUSED: combined schema test requires a loopback PostgreSQL target.");
}
const maintenanceUrl = new URL(parsed.toString());
maintenanceUrl.pathname = "/postgres";
const databaseName = `cfs_all_drafts_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, "_");
const draftFiles = [
  "docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql",
  "docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql",
  "docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql"
];
const expectedTables = [
  "facebook_connections", "facebook_profiles", "facebook_posts", "facebook_insights",
  "creator_planner_items", "creator_analytics_snapshots", "creator_stream_preflight_runs", "shop_product_visuals",
  "website_studio_pages", "website_studio_page_versions", "website_studio_designs", "website_studio_navigation",
  "website_studio_templates", "website_studio_components", "website_studio_media", "website_studio_audit"
];
const expectedIndexes = [
  "facebook_connections_expiry_idx", "facebook_posts_recent_idx", "creator_planner_items_account_schedule_idx",
  "creator_analytics_snapshots_account_provider_idx", "creator_stream_preflight_runs_account_idx", "shop_product_visuals_product_idx"
];
const ssl = process.env.DATABASE_SSL === "false" ? false : undefined;
const quoteIdentifier = value => `"${String(value).replaceAll('"', '""')}"`;
let target;
try {
  const maintenance = new pg.Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await maintenance.connect();
  await maintenance.query(`create database ${quoteIdentifier(databaseName)}`);
  await maintenance.end();

  const targetUrl = new URL(parsed.toString());
  targetUrl.pathname = `/${databaseName}`;
  target = new pg.Client({ connectionString: targetUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  await target.connect();
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  for (const file of draftFiles) await target.query(await readFile(file, "utf8"));

  const tables = (await target.query(
    "select table_name from information_schema.tables where table_schema='public' and table_name = any($1)",
    [expectedTables]
  )).rows.map(row => row.table_name);
  assert.equal(new Set(tables).size, expectedTables.length, "all three drafts must create the expected additive tables");
  const ledgerCount = Number((await target.query("select count(*) from public.schema_migrations")).rows[0].count);
  assert.equal(ledgerCount, migrationFiles.length, "the regular migration ledger must remain exactly 001-036");
  const indexCount = Number((await target.query(
    "select count(*) from pg_indexes where schemaname='public' and indexname = any($1)", [expectedIndexes]
  )).rows[0].count);
  assert.equal(indexCount, expectedIndexes.length, "all additive indexes must exist");

  const account = (await target.query(
    "insert into accounts(email, display_name) values($1, $2) returning id",
    [`combined-schema-${process.pid}-${Date.now()}@invalid.local`, "Combined Schema Test"]
  )).rows[0].id;
  await target.query("insert into facebook_profiles(account_id, facebook_page_id) values($1, $2)", [account, "combined-page"]);
  await target.query("insert into creator_planner_items(account_id, title, kind) values($1, $2, $3)", [account, "Combined test item", "content"]);
  await target.query("insert into website_studio_pages(account_id, slug, title) values($1, $2, $3)", [account, "combined", "Combined"]);
  await target.query("delete from accounts where id=$1", [account]);
  const remaining = await target.query(
    "select (select count(*) from facebook_profiles where account_id=$1) + (select count(*) from creator_planner_items where account_id=$1) + (select count(*) from website_studio_pages where account_id=$1) as count",
    [account]
  );
  assert.equal(Number(remaining.rows[0].count), 0, "account deletion must cascade through all tested draft families");
  console.log(`Combined isolated schema test: loopback PostgreSQL 18; migrations=${ledgerCount}; drafts=${draftFiles.length}; additive_tables=${tables.length}; indexes=${indexCount}; cascade=PASS.`);
} finally {
  await target?.end().catch(() => {});
  const cleanup = new pg.Client({ connectionString: maintenanceUrl.toString(), ssl, connectionTimeoutMillis: 5000 });
  try {
    await cleanup.connect();
    await cleanup.query(`drop database if exists ${quoteIdentifier(databaseName)}`);
  } finally {
    await cleanup.end().catch(() => {});
  }
}

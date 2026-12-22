import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { applyMigrations } from "../src/migration-runner.js";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";

const { Client } = pg;
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) throw new Error("DATABASE_URL is required for the isolated schema test.");

const parsed = new URL(baseUrl);
const dbName = `cfs_1414_schema_test_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, "_");
const maintenanceUrl = new URL(parsed.toString());
maintenanceUrl.pathname = "/postgres";
const targetUrl = new URL(parsed.toString());
targetUrl.pathname = `/${dbName}`;

const facebookDraft = await readFile(new URL("../docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql", import.meta.url), "utf8");
const creatorDraft = await readFile(new URL("../docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql", import.meta.url), "utf8");

const maintenance = new Client({ connectionString: maintenanceUrl.toString(), ssl: parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" ? false : undefined });
const target = new Client({ connectionString: targetUrl.toString(), ssl: parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" ? false : undefined });

try {
  await maintenance.connect();
  await maintenance.query(`create database "${dbName}"`);
  await maintenance.end();

  await target.connect();
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  await target.query("begin");
  await target.query(facebookDraft);
  await target.query(creatorDraft);
  await target.query("commit");

  const expectedTables = [
    "facebook_connections", "facebook_profiles", "facebook_posts", "facebook_insights",
    "creator_planner_items", "creator_analytics_snapshots", "creator_stream_preflight_runs", "shop_product_visuals"
  ];
  const tableRows = (await target.query(
    "select table_name from information_schema.tables where table_schema='public' and table_name = any($1)",
    [expectedTables]
  )).rows.map(row => row.table_name);
  assert.deepEqual(new Set(tableRows), new Set(expectedTables), "all additive tables must exist");

  const indexes = (await target.query(
    "select indexname from pg_indexes where schemaname='public' and indexname = any($1)",
    [[
      "facebook_connections_expiry_idx", "facebook_posts_recent_idx", "creator_planner_items_account_schedule_idx",
      "creator_analytics_snapshots_account_provider_idx", "creator_stream_preflight_runs_account_idx", "shop_product_visuals_product_idx"
    ]]
  )).rows;
  assert.equal(indexes.length, 6, "all requested additive indexes must exist");

  const account = (await target.query(
    "insert into accounts(email, display_name) values($1, $2) returning id",
    [`schema-test-${process.pid}-${Date.now()}@invalid.local`, "Schema Test"]
  )).rows[0];
  await target.query("insert into facebook_profiles(account_id, facebook_page_id) values($1, $2)", [account.id, "page-test"]);
  await target.query("insert into creator_planner_items(account_id, title, kind) values($1, $2, $3)", [account.id, "Schema test item", "content"]);
  await target.query("insert into creator_stream_preflight_runs(account_id, result) values($1, $2::jsonb)", [account.id, JSON.stringify({ source: "isolated-test" })]);
  await target.query("delete from accounts where id=$1", [account.id]);
  const remaining = await target.query(
    "select (select count(*) from facebook_profiles where account_id=$1) + (select count(*) from creator_planner_items where account_id=$1) + (select count(*) from creator_stream_preflight_runs where account_id=$1) as count",
    [account.id]
  );
  assert.equal(Number(remaining.rows[0].count), 0, "account deletion must cascade through additive tables");

  const providerConstraint = await target.query(
    "select pg_get_constraintdef(oid) as definition from pg_constraint where conname='provider_sync_states_provider_check'"
  );
  assert.match(providerConstraint.rows[0]?.definition || "", /facebook/);
  console.log(`Isolated Auftrag-14.14 schema test: migrations ${migrationFiles.length}, both drafts applied, indexes/constraints/account cascade passed in ${dbName}.`);
} finally {
  await target.end().catch(() => {});
  const cleanup = new Client({ connectionString: maintenanceUrl.toString(), ssl: parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" ? false : undefined });
  try {
    await cleanup.connect();
    await cleanup.query(`drop database if exists "${dbName}"`);
  } finally {
    await cleanup.end().catch(() => {});
  }
}

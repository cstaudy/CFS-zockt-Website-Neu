import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { applyMigrations } from "../src/migration-runner.js";
import { loadMigrationSql, migrationFiles } from "../src/migrations.js";
import { runOwnedProcess } from "./lib/owned-process.mjs";

const { Client } = pg;
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const sourceUrl = process.env.WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL || process.env.DATABASE_URL || "";
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes") throw new Error("REFUSED: set CFS_CI_DATABASE_ACCEPTANCE=yes for the disposable local Website Studio database.");
if (process.env.CFS_BROWSER_ACCEPTANCE !== "yes") throw new Error("REFUSED: set CFS_BROWSER_ACCEPTANCE=yes for the disposable authenticated browser run.");
if (!sourceUrl) throw new Error("REFUSED: an explicit local DATABASE_URL is required.");

let source;
try { source = new URL(sourceUrl); } catch { throw new Error("REFUSED: DATABASE_URL is not a valid PostgreSQL URL."); }
assert.equal(source.protocol, "postgresql:", "Only PostgreSQL URLs are accepted.");
assert(["127.0.0.1", "localhost", "::1"].includes(source.hostname), "Only a loopback PostgreSQL source is accepted.");
assert.equal(source.port, "64549", "The source must be the verified local PostgreSQL 18.6 port.");
assert.equal(source.pathname, "/postgres", "The source must be the verified local postgres database.");

const dbName = `cfs_ws_browser_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
const identifier = value => `"${String(value).replaceAll('"', '""')}"`;
const isolatedUrl = new URL(sourceUrl);
isolatedUrl.pathname = `/${dbName}`;
isolatedUrl.search = "";
const browserTestScript = process.env.CFS_BROWSER_TEST_SCRIPT || "scripts/test-website-studio-playwright.mjs";
if (!["scripts/test-website-studio-playwright.mjs", "scripts/test-authenticated-browser.mjs", "scripts/test-release-layout.mjs"].includes(browserTestScript)) throw new Error("REFUSED: unsupported disposable browser test script.");
const captureRoot = resolve(process.env.CFS_BROWSER_CAPTURE_ROOT || join(root, "docs", "operations", "browser-captures", "20261203-isolated"));
const uploadRoot = resolve(tmpdir(), `cfs-zockt-studio-browser-${randomUUID()}`);
const sourceClient = new Client({ connectionString: sourceUrl, ssl: false, connectionTimeoutMillis: 5000, query_timeout: 60_000, statement_timeout: 60_000 });
let databaseCreated = false;
let databaseDropped = false;

let testError = null;
let cleanupError = null;
try {
  await sourceClient.connect();
  await sourceClient.query(`create database ${identifier(dbName)}`);
  databaseCreated = true;
  const isolated = new Client({ connectionString: isolatedUrl.toString(), ssl: false, connectionTimeoutMillis: 5000, query_timeout: 60_000, statement_timeout: 60_000 });
  try {
    await isolated.connect();
    await applyMigrations(isolated, migrationFiles, loadMigrationSql);
    for (const draft of [
      "FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql",
      "CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql",
      "WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql",
      "BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql"
    ]) await isolated.query(await readFile(join(root, "docs", "operations", draft), "utf8"));
    const ledger = Number((await isolated.query("select count(*)::int as count from public.schema_migrations")).rows[0].count);
    assert.equal(ledger, migrationFiles.length, "Isolated browser database must contain registered migrations 001-037 and 042 only.");
    const studioTables = Number((await isolated.query("select count(*)::int as count from information_schema.tables where table_schema='public' and table_name = any(array['website_studio_pages','website_studio_page_versions','website_studio_designs','website_studio_navigation','website_studio_templates','website_studio_components','website_studio_media','website_studio_audit'])")).rows[0].count);
    assert.equal(studioTables, 8, "The isolated browser database must contain all eight Website Studio tables.");
  } finally {
    await isolated.end();
  }

  const result = await runOwnedProcess(process.execPath, [browserTestScript], {
    cwd: root,
    env: {
      ...process.env,
      DATABASE_URL: isolatedUrl.toString(),
      DATABASE_SSL: "false",
      NODE_ENV: "test",
      CFS_CI_DATABASE_ACCEPTANCE: "yes",
      CFS_BROWSER_ACCEPTANCE: "yes",
      CFS_BROWSER_CAPTURE_ROOT: captureRoot,
      ASSET_UPLOAD_ROOT: uploadRoot,
      MIGRATION_BASELINE_ON_START: "no"
    },
    timeoutMs: 30 * 60_000
  });
  if (result.timedOut) throw new Error(`${browserTestScript} exceeded 30 minutes and its owned child process tree was stopped.`);
  if (result.code !== 0) throw new Error(`${browserTestScript} failed: exit=${result.code ?? "null"}, signal=${result.signal || "none"}`);
} catch (error) {
  testError = error;
} finally {
  if (databaseCreated) {
    try {
      await sourceClient.query(`drop database if exists ${identifier(dbName)} with (force)`);
      const remaining = await sourceClient.query("select 1 from pg_database where datname=$1", [dbName]);
      if (remaining.rowCount !== 0) throw new Error(`REFUSED: isolated database ${dbName} still exists after cleanup.`);
      databaseDropped = true;
    } catch (error) {
      cleanupError = error;
    }
  }
  await sourceClient.end().catch(error => { cleanupError ||= error; });
  await rm(uploadRoot, { recursive: true, force: true }).catch(error => { cleanupError ||= error; });
}

if (testError) {
  if (cleanupError) testError.message += `; cleanup failed: ${cleanupError.message}`;
  throw testError;
}
if (cleanupError) throw cleanupError;
if (!databaseDropped) throw new Error("REFUSED: isolated database removal was not verified.");
console.log(JSON.stringify({ status: "PASS", isolated_database: "created_and_dropped_verified", ledger: migrationFiles.length, website_studio_tables: 8, browser: process.env.CFS_BROWSER_TEST_SCRIPT === "scripts/test-authenticated-browser.mjs" ? "native authenticated browser flow passed" : "authenticated Studio and Shop flow passed", capture_root: captureRoot }));

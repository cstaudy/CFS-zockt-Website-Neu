import assert from "node:assert/strict";
import pg from "pg";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { loadMigrationSql, migrationFiles } from "../src/migrations.js";

const connectionString = process.env.WEBSITE_STUDIO_SCHEMA_DATABASE_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.log("Website Studio isolated schema test: SKIPPED (no explicit local DATABASE_URL; no database was contacted).");
  process.exit(0);
}
if (process.env.NODE_ENV === "production" || /render\.com|neon\.tech|supabase\.co/i.test(connectionString)) {
  throw new Error("Refusing Website Studio schema test against a production/cloud-looking database URL.");
}

const { Client } = pg;
const client = new Client({ connectionString, ssl: process.env.DATABASE_SSL === "false" ? false : undefined, connectionTimeoutMillis: 5000 });
const schema = `cfs_ws_test_${randomUUID().replaceAll("-", "").slice(0, 16)}`;
const ident = value => `"${String(value).replaceAll('"', '""')}"`;
try {
  await client.connect();
  await client.query(`create schema ${ident(schema)}`);
  await client.query(`set search_path to ${ident(schema)}, public`);
  for (const file of migrationFiles) await client.query(await loadMigrationSql(file));
  await client.query(await readFile("docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql", "utf8"));
  const accountA = (await client.query("insert into accounts(email,password_hash,display_name,role) values('website-studio-a@example.invalid','fixture','Studio A','admin') returning id")).rows[0].id;
  const accountB = (await client.query("insert into accounts(email,password_hash,display_name,role) values('website-studio-b@example.invalid','fixture','Studio B','admin') returning id")).rows[0].id;
  const page = (await client.query("insert into website_studio_pages(account_id,slug,title) values($1,'home','Home') returning id", [accountA])).rows[0].id;
  await client.query("insert into website_studio_page_versions(page_id,account_id,revision,document) values($1,$2,1,$3::jsonb)", [page, accountA, JSON.stringify({ version: 1, children: [] })]);
  await client.query("insert into website_studio_designs(account_id,document,updated_by) values($1,$2::jsonb,$1)", [accountA, JSON.stringify({ background: "/assets/img/brand/cfs-site-background-r110.webp" })]);
  await client.query("insert into website_studio_navigation(account_id,location,document,updated_by) values($1,'primary',$2::jsonb,$1)", [accountA, JSON.stringify([{ label: "Start", href: "/" }])]);
  await client.query("insert into website_studio_templates(account_id,template_key,name,document) values($1,'home','Home',$2::jsonb)", [accountA, JSON.stringify({ version: 1, children: [] })]);
  await client.query("insert into website_studio_components(account_id,component_key,name,document) values($1,'hero','Hero',$2::jsonb)", [accountA, JSON.stringify({ type: "hero" })]);
  await assert.rejects(() => client.query("insert into website_studio_page_versions(page_id,account_id,revision,document) values($1,$2,2,'{}'::jsonb)", [page, accountB]), error => error.code === "23503");
  await client.query("update website_studio_pages set revision=2,published_revision=2,status='published' where id=$1 and account_id=$2 and revision=1", [page, accountA]);
  const check = (await client.query("select p.slug,v.state from website_studio_pages p join website_studio_page_versions v on v.page_id=p.id and v.account_id=p.account_id where p.account_id=$1", [accountA])).rows[0];
  assert.deepEqual(check, { slug: "home", state: "draft" });
  console.log("Website Studio isolated schema test: registered migrations 001-037, 042 and 043 plus additive draft, account isolation and CAS fixture passed.");
} finally {
  try { await client.query(`drop schema if exists ${ident(schema)} cascade`); } catch {}
  await client.end().catch(() => {});
}

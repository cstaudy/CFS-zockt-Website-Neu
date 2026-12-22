// Synthetic CI rehearsal only. No live migration registration or shared database writes.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { migrationFiles as registeredMigrationFiles, loadMigrationSql } from "../src/migrations.js";
// Historical rehearsal through 043; 044 has separate acceptance coverage.
const migrationFiles = registeredMigrationFiles.filter(name => Number(name.slice(0, 3)) <= 43);
import { applyMigrations } from "../src/migration-runner.js";

const expectedUrl = "postgresql://cfs_ci:ci_test_only_password@127.0.0.1:5432/cfs_ci";
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.env.GITHUB_REPOSITORY, "cstaudy/CFS-zockt-Website-Neu");
assert.equal(process.env.GITHUB_JOB, "check");
assert.equal(process.env.CFS_CI_DATABASE_ACCEPTANCE, "yes");
assert.equal(process.env.DATABASE_URL, expectedUrl);
assert.equal(migrationFiles.length, 39, "Migration 043 is registered; drafts 038-041 remain unregistered");
assert.equal(migrationFiles.at(-2), "042_upload_object_lifecycle.sql");
assert.equal(migrationFiles.at(-1), "043_beta_test_sessions.sql", "The candidate adds only registered migration 043 after 042");
const manifest = JSON.parse(await readFile(new URL("../docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json", import.meta.url), "utf8"));
assert.equal(manifest.status, "PREPARED_UNREGISTERED");
assert.deepEqual(manifest.migrations.map(m => m.number), ["038","039","040"]);
const sha = value => createHash("sha256").update(value).digest("hex");
const draftSql = new Map();
for (const item of manifest.migrations) {
  const sql = await readFile(new URL("../" + item.source_draft, import.meta.url), "utf8");
  assert.equal(sha(sql).toUpperCase(), item.sha256);
  draftSql.set(item.intended_filename, sql);
}
const files = [...migrationFiles.slice(0, -2), ...draftSql.keys(), ...migrationFiles.slice(-2)];
const load = name => draftSql.has(name) ? draftSql.get(name) : loadMigrationSql(name);
const expectedLedger = await Promise.all(files.map(async name => ({name, checksum: sha(await load(name))})));
const nonce = randomUUID().replaceAll("-", "").slice(0, 20);
const sourceName = "cfs_rehearsal_source_" + nonce;
const targetName = "cfs_rehearsal_restore_" + nonce;
const ident = s => '"' + s.replaceAll('"', '""') + '"';
const clientFor = name => {
  const url = new URL(expectedUrl); url.pathname = "/" + name;
  return new pg.Client({connectionString:url.toString(), ssl:false, connectionTimeoutMillis:5000});
};
const admin = clientFor("postgres");
let source, target;
const created = [];
function docker(args, input) {
  const result = spawnSync("docker", args, {input, maxBuffer:32*1024*1024, timeout:120000});
  if (result.error || result.status !== 0) throw new Error("Synthetic docker backup/restore command failed: " + args[0]);
  return result.stdout;
}
const containers = docker(["ps","--filter","ancestor=postgres:18","--format","{{.ID}}"]).toString().trim().split(/\s+/).filter(Boolean);
assert.equal(containers.length,1);
const container = containers[0];
const serviceEnv = docker(["inspect","--format","{{range .Config.Env}}{{println .}}{{end}}",container]).toString().split(/\r?\n/);
assert(serviceEnv.includes("POSTGRES_DB=cfs_ci") && serviceEnv.includes("POSTGRES_USER=cfs_ci"));
const ledger = async client => (await client.query("select name,checksum from public.schema_migrations order by name")).rows;
const tables = async client => (await client.query("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name")).rows.map(r=>r.table_name);
const originalColumns = async client => (await client.query("select table_name,column_name from information_schema.columns where table_schema='public' order by table_name,ordinal_position")).rows;
async function fingerprints(client, columns) {
  const map = new Map();
  for (const {table_name,column_name} of columns) {
    if (table_name === "schema_migrations") continue;
    if (!map.has(table_name)) map.set(table_name, []);
    map.get(table_name).push(ident(column_name));
  }
  const out = {};
  for (const [table, cols] of map) {
    const row = (await client.query("select count(*)::int as count, md5(coalesce(string_agg(row_to_json(t)::text, chr(10) order by row_to_json(t)::text), '')) as digest from (select "+cols.join(",")+" from public."+ident(table)+") t")).rows[0];
    out[table] = row;
  }
  return out;
}
let evidence;
try {
  await admin.connect();
  const version = Number((await admin.query("show server_version_num")).rows[0].server_version_num);
  assert(version >= 180000 && version < 190000, "PostgreSQL 18 required");
  for (const name of [sourceName,targetName]) {
    await admin.query("create database "+ident(name)); created.push(name);
  }
  source = clientFor(sourceName); await source.connect();
  await applyMigrations(source,migrationFiles.slice(0, -2),loadMigrationSql);
  assert.deepEqual(await ledger(source),expectedLedger.slice(0,37));
  const account = (await source.query("insert into accounts(email,display_name,role) values('schema-rehearsal@example.invalid','Synthetic rehearsal','admin') returning id")).rows[0].id;
  await source.query("insert into provider_sync_states(account_id,provider,state,source) values($1,'twitch','not_connected','synthetic-ci')",[account]);
  await source.query("insert into creator_projects(account_id,kind,name) values($1,'widget','Synthetic retained project')",[account]);
  const oldTables = await tables(source);
  const oldColumns = await originalColumns(source);
  const before = await fingerprints(source,oldColumns);
  const archive = docker(["exec",container,"pg_dump","-U","cfs_ci","-d",sourceName,"-Fc","--no-owner","--no-acl"]);
  assert(archive.length > 0);
  docker(["exec","-i",container,"pg_restore","--list"],archive);
  docker(["exec","-i",container,"pg_restore","-U","cfs_ci","-d",targetName,"--no-owner","--no-acl","--exit-on-error"],archive);
  target = clientFor(targetName); await target.connect();
  assert.deepEqual(await ledger(target),expectedLedger.slice(0,37));
  assert.deepEqual(await tables(target),oldTables);
  assert.deepEqual(await fingerprints(target,oldColumns),before);
  await applyMigrations(target,files,load);
  assert.deepEqual(await ledger(target),expectedLedger);
  const newTables = await tables(target);
  const added = newTables.filter(n=>!oldTables.includes(n)).sort();
  assert.deepEqual(added,[...manifest.migrations.flatMap(m=>m.tables),"beta_test_sessions","beta_test_session_steps","creator_upload_object_writes"].sort());
  assert.equal(newTables.length,oldTables.length+19);
  assert.deepEqual(await fingerprints(target,oldColumns),before);
  const fbDefault = (await target.query("select column_default from information_schema.columns where table_schema='public' and table_name='creator_public_visibility' and column_name='facebook_enabled'")).rows[0];
  assert.equal(fbDefault?.column_default,"false");
  await target.query("insert into provider_sync_states(account_id,provider,state,source) values($1,'facebook','not_connected','synthetic-ci')",[account]);
  const allColumns = await originalColumns(target);
  const upgraded = await fingerprints(target,allColumns);
  const ledgerBeforeRepeat = (await target.query("select * from schema_migrations order by name")).rows;
  await applyMigrations(target,files,load);
  assert.deepEqual((await target.query("select * from schema_migrations order by name")).rows,ledgerBeforeRepeat);
  assert.deepEqual(await fingerprints(target,allColumns),upgraded);
  assert.deepEqual(await ledger(source),expectedLedger.slice(0,37));
  assert.deepEqual(await fingerprints(source,oldColumns),before);
  evidence = {status:"PASS",postgres_version:version,source_ledger:37,restored_upgraded_ledger:42,checksums_verified:42,added_tables:added.length,application_tables:newTables.length-1,synthetic_dump_bytes:archive.length,synthetic_dump_sha256:sha(archive),restore_verified:true,existing_rows_preserved:true,repeat_noop:true,source_unchanged:true,runtime_manifest_registered_for_upload_sessions:true,feature_drafts_still_unregistered:true};
} finally {
  await source?.end();
  await target?.end();
  try {
    for (const name of created.reverse()) {
      await admin.query("drop database "+ident(name)+" with (force)");
      assert.equal((await admin.query("select 1 from pg_database where datname=$1",[name])).rowCount,0);
    }
  } finally { await admin.end(); }
}
console.log(JSON.stringify({...evidence,disposable_databases_removed_verified:true}));

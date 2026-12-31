import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import pg from "pg";
import { processAccountDeletionBatch, requestAccountDeletion } from "../src/account-deletion-workflow.js";
import { reconcileRestoredWebsiteLinks } from "../src/ecosystem-restore-reconciliation.js";
import { ecosystemMediaLocalEnabled } from "../src/ecosystem-media.js";

if (process.platform !== "win32") throw new Error("This isolated runner currently requires the local Windows PostgreSQL 18 tools.");
if (process.env.CFS_ACCOUNT_DELETION_PG18_ACCEPTANCE !== "yes") throw new Error("REFUSED: set CFS_ACCOUNT_DELETION_PG18_ACCEPTANCE=yes for this disposable synthetic-account test.");
const pgBin = process.env.CFS_PG18_BIN || "C:\\Program Files\\PostgreSQL\\18\\bin";
const binary = name => join(pgBin, `${name}.exe`);
const root = await mkdtemp(join(tmpdir(), "cfs-account-deletion-pg18-"));
const data = join(root, "data"), log = join(root, "postgres.log");
const password = `CfsDelete_${randomBytes(24).toString("base64url")}`;
const user = "cfs_delete_test";
let portServer, pgStarted = false, pool;
let runFailure = null, auxiliaryPools = [];
function run(name, args, timeout = 60_000) {
  const result = spawnSync(binary(name), args, { encoding: "utf8", windowsHide: true, timeout, env: { ...process.env, PGPASSWORD: password } });
  if (result.error || result.status !== 0) throw new Error(`${name} failed: ${(result.stderr || result.stdout || result.error?.message || "unknown").slice(-1800)}`);
  return result.stdout.trim();
}
async function port() {
  portServer = createServer();
  await new Promise((ok, no) => { portServer.once("error", no); portServer.listen(0, "127.0.0.1", ok); });
  const value = portServer.address().port;
  await new Promise(ok => portServer.close(ok)); portServer = null;
  return value;
}
try {
  const selectedPort = await port();
  const pwFile = join(root, "pw");
  await writeFile(pwFile, password, { encoding: "ascii", flag: "wx" });
  run("initdb", ["-D", data, "-U", user, `--pwfile=${pwFile}`, "--auth-host=scram-sha-256", "--auth-local=scram-sha-256", "--encoding=UTF8", "--no-locale"]);
  await rm(pwFile, { force: true });
  const start = spawnSync(binary("pg_ctl"), ["-D", data, "-o", `-h 127.0.0.1 -p ${selectedPort}`, "-l", log, "-w", "start"], { encoding: "utf8", windowsHide: true, timeout: 20_000, env: process.env });
  if ((!start.error && start.status === 0) || start.error?.code === "ETIMEDOUT") {
    for (let attempt = 0; attempt < 80; attempt++) {
      const probe = spawnSync(binary("pg_isready"), ["-h", "127.0.0.1", "-p", String(selectedPort), "-U", user, "-d", "postgres"], { windowsHide: true, timeout: 2000, env: { ...process.env, PGPASSWORD: password } });
      if (probe.status === 0) { pgStarted = true; break; }
      await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
    }
  }
  assert.equal(pgStarted, true, "ephemeral PostgreSQL 18 is ready on loopback");
  const connectionString = `postgresql://${user}:${encodeURIComponent(password)}@127.0.0.1:${selectedPort}/postgres`;
  pool = new pg.Pool({ connectionString, ssl: false, max: 3 });
  await pool.query(`create table accounts(id uuid primary key default gen_random_uuid(),email text not null unique);
    create table sessions(id uuid primary key default gen_random_uuid(),account_id uuid not null,token_hash text not null,expires_at timestamptz not null);
    create table mfa_login_challenges(id uuid primary key default gen_random_uuid(),account_id uuid not null);
    create table creator_assets(id uuid primary key default gen_random_uuid(),account_id uuid not null,storage_path text);
    create table user_media(id uuid primary key default gen_random_uuid(),account_id uuid not null,storage_path text);
    create table cfscord_account_links(website_account_id uuid not null,cfscord_account_id text not null,version int not null,status text not null,revoked_at timestamptz,primary key(website_account_id,cfscord_account_id,version));
    create table creator_music_share_grants(id uuid primary key default gen_random_uuid(),owner_account_id uuid not null,recipient_website_account_id uuid not null,recipient_cfscord_account_id text not null,link_version int not null,status text not null,revoked_at timestamptz,version int not null default 1);
    create table creator_music_review_projection(share_id uuid not null);
    create table creator_music_share_audit(id bigint generated always as identity primary key,share_id uuid,owner_account_id uuid,actor_account_id uuid,action text not null,safe_detail jsonb not null default '{}'::jsonb);
    create table ecosystem_product_event_outbox(event_id uuid primary key,event_type text not null,recipient_product text not null,object_id text not null,object_version int not null,idempotency_key text not null,envelope jsonb not null,delivered_at timestamptz,dead_lettered_at timestamptz,available_at timestamptz not null default now(),created_at timestamptz not null default now(),attempt_count int not null default 0,lease_owner text,lease_token uuid,lease_until timestamptz,last_error_code text);
    create table account_deletion_jobs(deletion_id uuid primary key default gen_random_uuid(),account_id uuid,subject_hash text not null,state text not null,version int not null,attempt_count int not null default 0,lease_owner text,lease_token uuid,lease_until timestamptz,cleanup_paths jsonb not null default '[]'::jsonb,last_error_code text,requested_at timestamptz not null default now(),updated_at timestamptz not null default now(),completed_at timestamptz);
    create unique index account_deletion_jobs_one_active_account_uq on account_deletion_jobs(account_id) where account_id is not null and state <> 'completed';`);
  const env = { ...process.env, CFS_ECOSYSTEM_RUNTIME: "local", CFS_ECOSYSTEM_EVENTS_ENABLED: "local", CFS_ACCOUNT_DELETION_ENABLED: "local", NODE_ENV: "test" };
  const ownerId = (await pool.query("insert into accounts(email) values('owner@example.invalid') returning id")).rows[0].id;
  await pool.query("insert into sessions(account_id,token_hash,expires_at) values($1,'session-hash',now()+interval '1 day')", [ownerId]);
  const recipientId = randomBytes(16).toString("hex");
  await pool.query("insert into cfscord_account_links(website_account_id,cfscord_account_id,version,status) values($1,$2,1,'active')", [ownerId, recipientId]);
  const shareId = (await pool.query(`insert into creator_music_share_grants(owner_account_id,recipient_website_account_id,recipient_cfscord_account_id,link_version,status)
    values($1,$1,$2,1,'active') returning id`, [ownerId, recipientId])).rows[0].id;
  const requested = await requestAccountDeletion(pool, ownerId, env);
  assert.equal(requested.state, "requested");
  assert.equal((await pool.query("select count(*)::int as n from sessions where account_id=$1", [ownerId])).rows[0].n, 0, "sessions are revoked at request time");
  const duplicate = await requestAccountDeletion(pool, ownerId, env);
  assert.equal(duplicate.duplicate, true);
  const blocked = await pool.query("select not exists(select 1 from account_deletion_jobs d where d.account_id=a.id and d.state <> 'completed') as allowed from accounts a where a.id=$1", [ownerId]);
  assert.equal(blocked.rows[0].allowed, false, "pending account cannot pass the authenticated access fence");
  const held = await processAccountDeletionBatch(pool, { env });
  assert.equal(held.results[0].state, "retention_review_required", "non-synthetic/legal-retention branch remains blocked");
  assert.equal((await pool.query("select status from cfscord_account_links where website_account_id=$1", [ownerId])).rows[0].status, "revoked");
  assert.equal((await pool.query("select status from creator_music_share_grants where id=$1", [shareId])).rows[0].status, "revoked");
  assert.equal((await pool.query("select count(*)::int as n from ecosystem_product_event_outbox where event_type in ('account.deletion.started','account.link.unlinked','media_share.revoked')")).rows[0].n >= 2, true);

  const syntheticId = (await pool.query("insert into accounts(email) values('synthetic@example.invalid') returning id")).rows[0].id;
  const synthetic = await requestAccountDeletion(pool, syntheticId, env);
  const purged = await processAccountDeletionBatch(pool, { env: { ...env, CFS_ACCOUNT_DELETION_SYNTHETIC_PURGE: "local" } });
  assert.equal(purged.results.some(result => result.state === "completed"), true, "local synthetic account reaches terminal completion");
  assert.equal((await pool.query("select count(*)::int as n from accounts where id=$1", [syntheticId])).rows[0].n, 0);
  assert.equal((await pool.query("select state,account_id,cleanup_paths from account_deletion_jobs where deletion_id=$1", [synthetic.deletion_id])).rows[0].state, "completed");
  const syntheticSubject = (await pool.query("select subject_hash from account_deletion_jobs where deletion_id=$1", [synthetic.deletion_id])).rows[0].subject_hash;
  const versions = (await pool.query("select event_type,object_version from ecosystem_product_event_outbox where object_id=$1 order by object_version", [syntheticSubject])).rows;
  assert.deepEqual(versions.map(row => [row.event_type, Number(row.object_version)]), [["account.deletion.started", 1], ["account.deletion.completed", 3]]);

  // Rehearse real different-time PostgreSQL backups for the two product databases.
  // Website old + CFScord new contains a lost Website-side revoke unless the
  // restored state is reconciled while the independent safe-mode gate is active.
  await pool.query("create database cfs_delete_website_source");
  const cfscordSourceUrl = connectionString.replace(/\/postgres$/, "/cfs_delete_cfscord_source");
  await pool.query("create database cfs_delete_cfscord_source");
  const websiteSource = new pg.Pool({ connectionString: connectionString.replace(/\/postgres$/, "/cfs_delete_website_source"), ssl: false, max: 2 });
  const cfscordSource = new pg.Pool({ connectionString: cfscordSourceUrl, ssl: false, max: 2 });
  auxiliaryPools.push(websiteSource, cfscordSource);
  await websiteSource.query(`create table accounts(id uuid primary key default gen_random_uuid(),email text not null);
    create table cfscord_account_links(website_account_id uuid not null,cfscord_account_id text not null,version int not null,status text not null,revoked_at timestamptz,primary key(website_account_id,cfscord_account_id,version));
    create table creator_music_share_grants(id uuid primary key,owner_account_id uuid not null,recipient_website_account_id uuid not null,recipient_cfscord_account_id text not null,link_version int not null,status text not null,revoked_at timestamptz,version int not null default 1);
    create table creator_music_review_projection(share_id uuid not null);
    create table creator_music_share_audit(id bigint generated always as identity primary key,share_id uuid,owner_account_id uuid,actor_account_id uuid,action text not null,safe_detail jsonb not null default '{}'::jsonb);
    create table ecosystem_product_event_outbox(event_id uuid primary key,event_type text not null,recipient_product text not null,object_id text not null,object_version int not null,idempotency_key text not null,envelope jsonb not null,delivered_at timestamptz,dead_lettered_at timestamptz,available_at timestamptz not null default now(),created_at timestamptz not null default now(),attempt_count int not null default 0,lease_owner text,lease_token uuid,lease_until timestamptz,last_error_code text);`);
  await cfscordSource.query("create table ecosystem_account_link_state(link_generation_id text primary key,object_version int not null,status text not null,last_event_id uuid,updated_at timestamptz not null default now())");
  const splitOwner = (await websiteSource.query("insert into accounts(email) values('restore-owner@example.invalid') returning id")).rows[0].id;
  const splitLink = randomBytes(16).toString("hex");
  const splitShare = randomBytes(16).toString("hex");
  await websiteSource.query("insert into cfscord_account_links values($1,$2,1,'active',null)", [splitOwner, splitLink]);
  await websiteSource.query("insert into creator_music_share_grants(id,owner_account_id,recipient_website_account_id,recipient_cfscord_account_id,link_version,status) values($1,$2,$2,$3,1,'active')", [splitShare, splitOwner, splitLink]);
  await websiteSource.query("insert into creator_music_review_projection(share_id) values($1)", [splitShare]);
  const { websiteLinkEventObjectId } = await import("../src/ecosystem-event-outbox.js");
  const generationId = websiteLinkEventObjectId(splitOwner, splitLink, 1);
  await cfscordSource.query("insert into ecosystem_account_link_state(link_generation_id,object_version,status,last_event_id) values($1,2,'active',gen_random_uuid())", [generationId]);
  const websiteOldDump = join(root, "website-old.dump"), websiteNewDump = join(root, "website-new.dump"), cfscordOldDump = join(root, "cfscord-old.dump"), cfscordNewDump = join(root, "cfscord-new.dump");
  const portArg = new URL(connectionString).port;
  run("pg_dump", ["-h","127.0.0.1","-p",portArg,"-U",user,"-d","cfs_delete_website_source","--format=custom","--no-owner","--no-acl","--file",websiteOldDump]);
  run("pg_dump", ["-h","127.0.0.1","-p",portArg,"-U",user,"-d","cfs_delete_cfscord_source","--format=custom","--no-owner","--no-acl","--file",cfscordOldDump]);
  // The actual Website state then revokes; the independent CFScord database receives its fence later.
  await websiteSource.query("update cfscord_account_links set status='revoked',revoked_at=now() where website_account_id=$1", [splitOwner]);
  await websiteSource.query("update creator_music_share_grants set status='revoked',revoked_at=now(),version=version+1 where id=$1", [splitShare]);
  await websiteSource.query("delete from creator_music_review_projection where share_id=$1", [splitShare]);
  await cfscordSource.query("update ecosystem_account_link_state set status='unlinked',object_version=3,updated_at=now() where link_generation_id=$1", [generationId]);
  run("pg_dump", ["-h","127.0.0.1","-p",portArg,"-U",user,"-d","cfs_delete_website_source","--format=custom","--no-owner","--no-acl","--file",websiteNewDump]);
  run("pg_dump", ["-h","127.0.0.1","-p",portArg,"-U",user,"-d","cfs_delete_cfscord_source","--format=custom","--no-owner","--no-acl","--file",cfscordNewDump]);
  for (const name of ["cfs_delete_website_old", "cfs_delete_website_new", "cfs_delete_cfscord_old", "cfs_delete_cfscord_new"]) await pool.query(`create database ${name}`);
  for (const [name,dump] of [["cfs_delete_website_old",websiteOldDump],["cfs_delete_website_new",websiteNewDump],["cfs_delete_cfscord_old",cfscordOldDump],["cfs_delete_cfscord_new",cfscordNewDump]]) {
    run("pg_restore", ["-h","127.0.0.1","-p",portArg,"-U",user,"-d",name,"--exit-on-error","--no-owner","--no-acl",dump]);
  }
  const poolFor = name => new pg.Pool({ connectionString: connectionString.replace(/\/postgres$/, `/${name}`), ssl: false, max: 2 });
  const wOld = poolFor("cfs_delete_website_old"), wNew = poolFor("cfs_delete_website_new");
  const cOld = poolFor("cfs_delete_cfscord_old"), cNew = poolFor("cfs_delete_cfscord_new");
  auxiliaryPools.push(wOld,wNew,cOld,cNew);
  const safeEnv = { ...env, CFS_ECOSYSTEM_RESTORE_SAFE_MODE:"true", CFS_ECOSYSTEM_RESTORE_RECONCILIATION:"local", CFS_ECOSYSTEM_MEDIA_ENABLED:"local", CFS_ECOSYSTEM_CFSCORD_SHARED_KEY:"42".repeat(32) };
  const loopbackReq = { headers:{host:"127.0.0.1:3100"}, socket:{remoteAddress:"127.0.0.1"} };
  assert.equal(ecosystemMediaLocalEnabled(loopbackReq, safeEnv), false, "restored old grants are denied before reconciliation by independent safe-mode env");
  const currentFences = (await cNew.query("select link_generation_id,object_version,status from ecosystem_account_link_state")).rows.map(row => ({...row,object_version:Number(row.object_version)}));
  const reconcileClient = await wOld.connect();
  let reconcileResult;
  try { await reconcileClient.query("begin"); reconcileResult=await reconcileRestoredWebsiteLinks(reconcileClient,{cfscordFences:currentFences,env:safeEnv}); await reconcileClient.query("commit"); }
  catch(error) { await reconcileClient.query("rollback").catch(()=>{}); throw error; }
  finally { reconcileClient.release(); }
  assert.deepEqual(reconcileResult,{ok:true,checked:1,preserved:0,revoked:1,safe_mode_remains_enabled:true});
  assert.equal((await wOld.query("select status from cfscord_account_links where website_account_id=$1",[splitOwner])).rows[0].status,"revoked");
  assert.equal((await wOld.query("select status from creator_music_share_grants where id=$1",[splitShare])).rows[0].status,"revoked");
  assert.equal((await wOld.query("select count(*)::int as n from creator_music_review_projection where share_id=$1",[splitShare])).rows[0].n,0);
  assert.equal(safeEnv.CFS_ECOSYSTEM_RESTORE_SAFE_MODE,"true","reconciliation never clears the independent restore safe mode");
  // Reverse temporal order: newer Website is revoked while older CFScord still
  // says active. Website authority plus safe mode means stale active data cannot restore a grant.
  const olderFences = (await cOld.query("select link_generation_id,object_version,status from ecosystem_account_link_state")).rows.map(row => ({...row,object_version:Number(row.object_version)}));
  const reverseClient = await wNew.connect();
  try { await reverseClient.query("begin"); const reverse=await reconcileRestoredWebsiteLinks(reverseClient,{cfscordFences:olderFences,env:safeEnv}); assert.deepEqual(reverse,{ok:true,checked:0,preserved:0,revoked:0,safe_mode_remains_enabled:true}); await reverseClient.query("commit"); }
  catch(error) { await reverseClient.query("rollback").catch(()=>{}); throw error; }
  finally { reverseClient.release(); }
  assert.equal((await wNew.query("select count(*)::int as n from creator_music_share_grants where status='active'")).rows[0].n,0,"older active CFScord backup cannot resurrect a Website-revoked grant");
  console.log("PASS: PG18 split-time pg_dump/pg_restore both product databases, safe-mode denial, Website-old/CFScord-new revocation reconciliation, reverse-time no-resurrection, account-deletion states and outbox fences.");
} catch (error) {
  runFailure = error;
  console.error(`ACCOUNT_DELETION_PG18_FAILURE: ${error?.stack || error}`);
}
finally {
  for (const auxiliaryPool of auxiliaryPools) await auxiliaryPool.end().catch(()=>{});
  await pool?.end();
  if (portServer?.listening) await new Promise(ok => portServer.close(ok));
  if (pgStarted) {
    const stop = spawnSync(binary("pg_ctl"), ["-D", data, "-m", "fast", "-w", "-t", "20", "stop"], { encoding: "utf8", windowsHide: true, timeout: 25_000 });
    if (stop.error || stop.status !== 0) throw new Error(`Could not confirm stop of generated test-only PostgreSQL cluster; retained at ${resolve(root)}.`);
  }
  let removed = false;
  for (let attempt = 0; attempt < 20; attempt++) {
    try { await rm(resolve(root), { recursive: true, force: true, maxRetries: 2, retryDelay: 250 }); removed = true; break; }
    catch (error) {
      if (!new Set(["EBUSY", "EPERM", "ENOTEMPTY"]).has(error?.code)) throw error;
      await new Promise(resolveDelay => setTimeout(resolveDelay, 500));
    }
  }
  if (!removed) console.error(`ACCOUNT_DELETION_PG18_CLEANUP_BLOCKED: generated PostgreSQL cluster stopped, but Windows still holds its generated folder at ${resolve(root)}.`);
}
if (runFailure) throw runFailure;

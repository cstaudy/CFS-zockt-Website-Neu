import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { migrationFiles as registeredMigrationFiles, loadMigrationSql } from "../src/migrations.js";
// Historical rehearsal through 043; 044 has separate acceptance coverage.
const migrationFiles = registeredMigrationFiles.filter(name => Number(name.slice(0, 3)) <= 43);
import { applyMigrations } from "../src/migration-runner.js";
const raw=String(process.env.DATABASE_URL||"");
if(process.env.CFS_COMBINED_SCHEMA_ACCEPTANCE!=="yes")throw Error("Explicit disposable schema test opt-in required.");
const u=new URL(raw);
if(!["127.0.0.1","localhost","::1"].includes(u.hostname)||/render\.com|neon\.tech|supabase\.co/i.test(raw))throw Error("Loopback PostgreSQL only.");
assert.equal(migrationFiles.length,39);assert.equal(migrationFiles.at(-2),"042_upload_object_lifecycle.sql");assert.equal(migrationFiles.at(-1),"043_beta_test_sessions.sql");
const manifest=JSON.parse(await readFile(new URL("../docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json",import.meta.url),"utf8"));
assert.equal(manifest.status,"PREPARED_UNREGISTERED");
const drafts=manifest.migrations.map(x=>({n:x.number,f:x.intended_filename,p:x.source_draft,sha:x.sha256}));
assert.deepEqual(drafts.map(x=>x.n),["038","039","040"]);
const hash=s=>createHash("sha256").update(s).digest("hex");
const canonicalHash=s=>hash(s.replace(/\r\n/g,"\n")).toUpperCase();
const sqls=new Map();
for(const d of drafts){const s=await readFile(new URL("../"+d.p,import.meta.url),"utf8");if(d.sha)assert.equal(canonicalHash(s),d.sha);sqls.set(d.f,s);}
const files=[...migrationFiles.slice(0,-2),...drafts.map(x=>x.f),...migrationFiles.slice(-2)],load=f=>sqls.get(f)??loadMigrationSql(f);
const candidateChecksums=drafts.map(x=>({file:x.f,sha256:canonicalHash(sqls.get(x.f))}));
const nonce=randomUUID().replaceAll("-","").slice(0,20),sourceName="cfs_schema043_src_"+nonce,restoreName="cfs_schema043_restore_"+nonce;
const qi=s=>'"'+String(s).replaceAll('"','""')+'"',adminUrl=new URL(u.toString());adminUrl.pathname="/postgres";
const ssl=process.env.DATABASE_SSL==="false"?false:undefined;
const clientFor=n=>{const x=new URL(u.toString());x.pathname="/"+n;return new pg.Client({connectionString:x.toString(),ssl,connectionTimeoutMillis:5000});};
const env={...process.env,PGSSLMODE:process.env.DATABASE_SSL==="false"?"disable":"prefer"};if(u.password)env.PGPASSWORD=decodeURIComponent(u.password);delete env.DATABASE_URL;
function pgtool(name,args,input){
 if(process.env.GITHUB_ACTIONS==="true"){
  const ids=spawnSync("docker",["ps","--filter","ancestor=postgres:18","--format","{{.ID}}"],{encoding:"utf8"});
  if(ids.status!==0)throw Error("PostgreSQL 18 CI container lookup failed");
  const found=ids.stdout.trim().split(/\\s+/).filter(Boolean);assert.equal(found.length,1);
  const id=found[0],inspect=spawnSync("docker",["inspect","--format","{{range .Config.Env}}{{println .}}{{end}}",id],{encoding:"utf8"});
  assert.equal(inspect.status,0);assert(inspect.stdout.includes("POSTGRES_DB=cfs_ci")&&inspect.stdout.includes("POSTGRES_USER=cfs_ci"));
  if(args[0]==="--version"){
   const v=spawnSync("docker",["exec",id,"pg_dump","--version"],{encoding:"utf8"});if(v.status!==0)throw Error("PostgreSQL container pg_dump version unavailable");return Buffer.from(v.stdout);
  }
  const command=name==="pg_dump"?["exec",id,"pg_dump","-U","cfs_ci","-d",sourceName,"-Fc","--no-owner","--no-acl"]:["exec","-i",id,"pg_restore","-U","cfs_ci","-d",restoreName,"--no-owner","--no-acl","--exit-on-error"];
  const r=spawnSync("docker",command,{input,maxBuffer:64*1024*1024,timeout:120000});if(r.error||r.status!==0)throw Error(name+" in PostgreSQL 18 CI container failed");return r.stdout;
 }
 const execs=[process.env[name==="pg_dump"?"PG_DUMP_PATH":"PG_RESTORE_PATH"],"C:\\Program Files\\PostgreSQL\\18\\bin\\"+name+".exe",name].filter(Boolean);let r;
 for(const e of execs){r=spawnSync(e,args,{input,env,maxBuffer:64*1024*1024,timeout:120000});if(!r.error)break;}
 if(!r||r.error||r.status!==0)throw Error(name+" failed: "+(r?.stderr?.toString().slice(-1500)||r?.error?.message||"unknown"));return r.stdout;
}
async function fp(c){const rows=(await c.query("select table_name,column_name from information_schema.columns where table_schema='public' and table_name<>'schema_migrations' order by table_name,ordinal_position")).rows,g=new Map();for(const r of rows){if(!g.has(r.table_name))g.set(r.table_name,[]);g.get(r.table_name).push(qi(r.column_name));}const o={};for(const[t,cols]of g)o[t]=(await c.query("select count(*)::int as n,md5(coalesce(string_agg(row_to_json(x)::text,chr(10) order by row_to_json(x)::text),'')) as d from (select "+cols.join(",")+" from public."+qi(t)+") x")).rows[0];return o;}
async function assertBaselineRowsPreserved(c,before){const current=await fp(c);for(const[t,v]of Object.entries(before))assert.deepEqual(current[t],v,"baseline fingerprint "+t);}
const names=async c=>(await c.query("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name")).rows.map(x=>x.table_name);
const ledger=async c=>(await c.query("select name,checksum from schema_migrations order by name")).rows;
const m=new pg.Client({connectionString:adminUrl.toString(),ssl,connectionTimeoutMillis:5000});let src,dst;const made=[];let result;
try{
 await m.connect();const ver=Number((await m.query("show server_version_num")).rows[0].server_version_num);assert(ver>=180000&&ver<190000);
 for(const n of[sourceName,restoreName]){await m.query("create database "+qi(n));made.push(n);}
 src=clientFor(sourceName);await src.connect();await applyMigrations(src,migrationFiles.slice(0,-2),loadMigrationSql);
 const email="cfs040-"+nonce+"@invalid.local",account=(await src.query("insert into accounts(email,display_name,role) values($1,'Synthetic baseline','creator') returning id",[email])).rows[0].id;
 await src.query("insert into provider_sync_states(account_id,provider,state,source) values($1,'twitch','not_connected','schema-040-fixture')",[account]);
 const project=(await src.query("insert into creator_projects(account_id,kind,name) values($1,'widget','Retained creator project') returning id",[account])).rows[0].id,before=await fp(src);
 assert.match(pgtool("pg_dump",["--version"]).toString(),/^pg_dump \(PostgreSQL\) 18\./);
 const toolArgs=["--host",u.hostname,"--port",u.port||"5432","--username",decodeURIComponent(u.username)];
 const dump=pgtool("pg_dump",[...toolArgs,"--dbname",sourceName,"--format=custom","--no-owner","--no-acl","--no-password"]);assert(dump.length);
 pgtool("pg_restore",[...toolArgs,"--dbname",restoreName,"--no-owner","--no-acl","--exit-on-error","--no-password"],dump);
 dst=clientFor(restoreName);await dst.connect();assert.deepEqual(await ledger(dst),await ledger(src));assert.deepEqual(await names(dst),await names(src));assert.deepEqual(await fp(dst),before);
 await applyMigrations(dst,files,load);let led=await ledger(dst);assert.equal(led.length,42);
 for(let i=0;i<files.length;i++){assert.equal(led[i].name,files[i]);assert.equal(led[i].checksum,hash(await load(files[i])));}
 const sourceNames=await names(src);const added=(await names(dst)).filter(x=>!sourceNames.includes(x)).sort(),expected=[...manifest.migrations.flatMap(x=>x.tables),"beta_test_sessions","beta_test_session_steps","creator_upload_object_writes"].sort();
 assert.deepEqual(added,expected);assert.equal(added.length,19);await assertBaselineRowsPreserved(dst,before);
 await applyMigrations(dst,files,load);assert.deepEqual(await ledger(dst),led);await assertBaselineRowsPreserved(dst,before);
 const acct=(await dst.query("select id from accounts where email=$1",[email])).rows[0].id,outsider=(await dst.query("insert into accounts(email,display_name,role) values($1,'Outsider','creator') returning id",["out-"+nonce+"@invalid.local"])).rows[0].id;
 const cohort=(await dst.query("insert into beta_cohorts(name,status,feature_key) values('Combined isolated','active','combined:test') returning id")).rows[0].id;
 await dst.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')",[cohort,acct]);
 await dst.query("insert into shop_products(product_key,kind,title) values($1,'asset','Synthetic')",["p-"+nonce]);
 const media=(await dst.query("insert into user_media(account_id,folder,name,mime_type,size_bytes,storage_path) values($1,'videos','fixture.png','image/png',3,'/synthetic/fixture') returning id",[acct])).rows[0].id;
 await dst.query("insert into facebook_profiles(account_id,facebook_page_id,page_name) values($1,$2,'Synthetic')",[acct,"fb-"+nonce]);
 await dst.query("insert into facebook_posts(account_id,post_id,message) values($1,$2,'Synthetic')",[acct,"post-"+nonce]);
 const planner=(await dst.query("insert into creator_planner_items(account_id,title,kind,project_id,media_id) values($1,'Shared handoff','content',$2,$3) returning id",[acct,project,media])).rows[0].id;
 await dst.query("insert into creator_analytics_snapshots(account_id,provider,metric,value,source) values($1,'twitch','viewers',12,'fixture')",[acct]);
 await dst.query("insert into creator_stream_preflight_runs(account_id,ready,result) values($1,true,'{}')",[acct]);
 await dst.query("insert into shop_product_visuals(product_key,asset_path) values($1,'/synthetic/product')",["p-"+nonce]);
 const page=(await dst.query("insert into website_studio_pages(account_id,slug,title) values($1,'combined-proof','Combined proof') returning id",[acct])).rows[0].id;
 await dst.query("insert into website_studio_page_versions(page_id,account_id,revision,state,document) values($1,$2,1,'draft','{}')",[page,acct]);
 const session=(await dst.query("insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment,catalog_snapshot) values($1,$2,'14.17.4','m1','isolated-postgres-18','{}'::jsonb) returning id",[cohort,acct])).rows[0].id;
 await dst.query("insert into beta_test_session_steps(session_id,item_id,group_id,title,requirement,status,evidence_ref) values($1,'combined','schema','Combined','required','pass','local://evidence')",[session]);
 await assert.rejects(()=>dst.query("insert into beta_test_sessions(cohort_id,account_id,app_version,matrix_version,environment) values($1,$2,'v','m','invalid')",[cohort,outsider]),e=>e.code==="23503");
 assert.deepEqual((await dst.query("select p.title,pr.name,m.name as media_name from creator_planner_items p join creator_projects pr on pr.id=p.project_id join user_media m on m.id=p.media_id where p.id=$1",[planner])).rows[0],{title:"Shared handoff",name:"Retained creator project",media_name:"fixture.png"});
 assert.equal(Number((await dst.query("select count(*) from website_studio_page_versions where page_id=$1",[page])).rows[0].count),1);
 await dst.query("update beta_cohort_members set status='revoked' where cohort_id=$1 and account_id=$2",[cohort,acct]);
 await dst.query("delete from beta_cohort_members where cohort_id=$1 and account_id=$2",[cohort,acct]);
 assert.equal(Number((await dst.query("select count(*) from beta_test_session_steps where session_id=$1",[session])).rows[0].count),1);
 await assert.rejects(()=>dst.query("delete from beta_cohorts where id=$1",[cohort]),e=>["23001","23503"].includes(e.code));
 await dst.query("delete from accounts where id=$1",[acct]);
 assert.equal(Number((await dst.query("select count(*) from beta_test_sessions where id=$1",[session])).rows[0].count),0);
 assert.equal(Number((await dst.query("select count(*) from beta_test_session_steps where session_id=$1",[session])).rows[0].count),0);
 const old=await ledger(dst),bad="create table cfs_should_rollback(id integer); select * from missing_cfs_table;";
 await assert.rejects(()=>applyMigrations(dst,[...files,"044_intentional_failure.sql"],async f=>f==="044_intentional_failure.sql"?bad:load(f)));
 assert.deepEqual(await ledger(dst),old);assert.equal((await dst.query("select to_regclass('public.cfs_should_rollback') as n")).rows[0].n,null);
 assert.deepEqual(await fp(src),before);
 result={result:"PASS",postgres_major:18,baseline_ledger:37,candidate_ledger:42,candidate_checksums:candidateChecksums,added_tables:added.length,added_table_names:added,dump_restore:"PASS",baseline_data_preserved:true,repeat_noop:true,failure_rollback:true,evidence_survives_member_removal:true,cohort_delete_restricted:true,account_delete_cascade:true,creator_website_beta_interaction:"PASS",runtime_manifest_includes_043:true,drafts_038_041_excluded:true};
}finally{
 await src?.end().catch(()=>{});await dst?.end().catch(()=>{});
 const dropped=[];try{for(const n of [...made].reverse()){await m.query("drop database "+qi(n)+" with (force)");assert.equal((await m.query("select 1 from pg_database where datname=$1",[n])).rowCount,0);dropped.push(n);}}finally{await m.end().catch(()=>{});}
 if(made.length!==dropped.length)throw Error("Disposable database cleanup not verified.");
}
console.log(JSON.stringify({...result,disposable_databases_removed_verified:true}));

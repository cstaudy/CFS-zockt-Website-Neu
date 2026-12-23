import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { testReviewerHttp } from "./test-tiktok-reviewer-http.mjs";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";
import { applyMigrations } from "../src/migration-runner.js";

if (process.env.CFS_TIKTOK_REVIEW_PG_TEST !== "yes") throw Error("Disposable PostgreSQL opt-in required");
const base = new URL(process.env.TIKTOK_REVIEW_TEST_DATABASE_URL || "");
if (!["127.0.0.1","localhost","[::1]"].includes(base.hostname) || base.pathname !== "/postgres" || base.search) throw Error("Loopback maintenance database required");
const name = "cfs_tiktok_review_test_" + randomUUID().replaceAll("-","");
const admin = new pg.Client({connectionString:base.href,ssl:false});
const originalFetch = globalThis.fetch;
let db, created = false, closeDatabase;
const random = () => randomBytes(32).toString("base64url");
const digest = value => createHash("sha256").update(value).digest("hex");
try {
  await admin.connect();
  await admin.query('create database "' + name + '"'); created = true;
  const url = new URL(base.href); url.pathname = "/" + name;
  db = new pg.Client({connectionString:url.href,ssl:false}); await db.connect();
  await applyMigrations(db,migrationFiles,loadMigrationSql);
  const accounts = [];
  for (const label of ["owner","other","reviewer"]) accounts.push((await db.query(
    "insert into accounts(email,display_name,role,email_verified_at) values($1,$2,'creator',now()) returning id",
    [label + "@invalid.local",label])).rows[0].id);
  const sessions = [random(),random(),random(),random(),random()];
  for (const [i,id] of [accounts[0],accounts[0],accounts[1],accounts[2],accounts[2]].entries()) await db.query(
    "insert into sessions(account_id,token_hash,expires_at) values($1,$2,now()+interval '1 hour')",[id,digest(sessions[i])]);
  Object.assign(process.env,{DATABASE_URL:url.href,DATABASE_SSL:"false",NODE_ENV:"test",
    SESSION_SECRET:random(),PROVIDER_TOKEN_KEY:random(),TIKTOK_CLIENT_KEY:random(),
    TIKTOK_REVIEW_CLIENT_KEY:random(),TIKTOK_REVIEW_CLIENT_SECRET:random(),
    TIKTOK_REVIEW_OWNER_ACCOUNT_ID:accounts[0],TIKTOK_REVIEW_ENABLED:"yes",
    TIKTOK_REVIEWER_ACCOUNT_ID:accounts[2],TIKTOK_REVIEWER_EXPIRES_AT:new Date(Date.now()+3600000).toISOString(),
    TIKTOK_REVIEW_REDIRECT_URI:"https://cfs-zockt.de/api/auth/tiktok/callback"});
  await testReviewerHttp({ databaseUrl:url.href, ownerId:accounts[0], reviewerId:accounts[2],
    sessions:[sessions[0],sessions[2],sessions[4]], tokenKey:process.env.PROVIDER_TOKEN_KEY });
  const database = await import("../src/db.js"); closeDatabase=database.closeDatabase;
  const review = await import("../src/tiktok-review.js");
  const req = (session,extra="") => ({headers:{host:"cfs-zockt.de","x-forwarded-proto":"https",cookie:"cfs_session=" + session + (extra ? "; " + extra : "")}});
  const response = () => ({headers:{},status:0,setHeader(k,v){this.headers[k.toLowerCase()]=v;},writeHead(s,h){this.status=s;Object.assign(this.headers,h);},end(){}});
  const start = async session => {
    const res=response(), result=await review.startTikTokReview(req(session),res);
    if(result) return {result};
    const auth=new URL(res.headers.location);
    assert.equal(res.headers["set-cookie"],undefined,"review does not require a temporary cookie");
    assert.equal(auth.searchParams.get("client_key"),process.env.TIKTOK_REVIEW_CLIENT_KEY);
    assert.equal(auth.searchParams.get("scope"),"user.info.basic,user.info.profile,user.info.stats,video.list");
    return {state:auth.searchParams.get("state")};
  };
  const finish = async (session,flow) => {
    const url=new URL(process.env.TIKTOK_REVIEW_REDIRECT_URI);
    url.searchParams.set("state",flow.state); url.searchParams.set("code","synthetic-code");
    return review.finishTikTokReview(req(session),response(),url);
  };
  let refreshes=0, exchanges=0;
  globalThis.fetch=async (input,opts={}) => {
    const u=new URL(input); let data;
    if(u.pathname==="/v2/oauth/token/") {
      assert.equal(opts.body.get("client_key"),process.env.TIKTOK_REVIEW_CLIENT_KEY);
      if(opts.body.get("grant_type")==="refresh_token") refreshes++; else exchanges++;
      data={access_token:random(),refresh_token:random(),expires_in:3600,refresh_expires_in:86400,
        open_id:"synthetic-open",scope:"user.info.basic,user.info.profile,user.info.stats,video.list"};
    } else if(u.pathname==="/v2/user/info/") data={data:{user:{open_id:"synthetic-open",display_name:"Synthetic",follower_count:12}},error:{code:"ok"}};
    else if(u.pathname==="/v2/video/list/") data={data:{videos:[{id:"123",title:"Synthetic video"}],has_more:false},error:{code:"ok"}};
    else throw Error("Unexpected endpoint");
    return new Response(JSON.stringify(data),{status:200,headers:{"content-type":"application/json"}});
  };
  assert.equal(await review.tiktokReviewAvailable(req(sessions[2])),false);
  assert.equal((await start(sessions[2])).result.status,403);
  const flow=await start(sessions[0]);
  const callbackUrl=new URL(process.env.TIKTOK_REVIEW_REDIRECT_URI+"?state="+flow.state);
  assert.equal(await review.reviewCallbackSelected(req(sessions[0]),callbackUrl),true);
  assert.equal(await review.reviewCallbackSelected(req(sessions[1]),callbackUrl),false);
  assert.equal(await review.reviewCallbackSelected(req(sessions[2]),callbackUrl),false);
  const parallel=await start(sessions[0]);
  const parallelUrl=new URL(process.env.TIKTOK_REVIEW_REDIRECT_URI+"?state="+parallel.state);
  assert.equal(await review.reviewCallbackSelected(req(sessions[0]),parallelUrl),true,"parallel transaction remains independent");
  await db.query("update oauth_states set expires_at=now()-interval '1 second' where state=$1",[createHash("sha256").update(parallel.state).digest("base64url")]);
  assert.equal(await review.reviewCallbackSelected(req(sessions[0]),parallelUrl),false,"expired transaction rejected");
  assert.equal((await finish(sessions[0],parallel)).status,400,"expired transaction cannot be consumed");
  assert.equal((await finish(sessions[1],flow)).status,400,"same account different session rejected");
  assert.equal((await finish(sessions[2],flow)).status,400,"foreign account rejected");
  assert.equal(await finish(sessions[0],flow),undefined);
  assert.equal((await finish(sessions[0],flow)).status,400,"replay rejected");
  assert.equal(exchanges,1);
  const content=await review.readTikTokReview(req(sessions[0]));
  assert.equal(content.stats.follower_count,12); assert.equal(content.videos[0].id,"123");
  assert.equal((await review.readTikTokReview(req(sessions[2]))).status,403);
  await db.query("update tiktok_review_connections set expires_at=now()-interval '1 second'");
  assert.equal((await review.readTikTokReview(req(sessions[0]))).connected,true); assert.equal(refreshes,1);
  assert.equal((await db.query("select count(*)::int as n from tiktok_connections")).rows[0].n,0);
  assert.equal((await review.disconnectTikTokReview(req(sessions[0]))).disconnected,true);
  assert.equal((await db.query("select count(*)::int as n from tiktok_review_connections")).rows[0].n,0);
  assert.equal(await review.tiktokReviewAvailable(req(sessions[3])),true,"verified dedicated reviewer");
  const reviewerFlow=await start(sessions[3]);
  assert.equal((await finish(sessions[0],reviewerFlow)).status,400,"reviewer state cannot be used by owner");
  assert.equal(await finish(sessions[3],reviewerFlow),undefined);
  assert.equal((await review.readTikTokReview(req(sessions[3]))).connected,true);
  assert.equal((await review.readTikTokReview(req(sessions[0]))).status,409,"no cross-account connection");
  process.env.TIKTOK_REVIEWER_EXPIRES_AT=new Date(Date.now()-1000).toISOString();
  assert.equal(await review.tiktokReviewAvailable(req(sessions[3])),false,"expired reviewer denied");
  assert.equal((await review.disconnectTikTokReview(req(sessions[3]))).status,403);
  process.env.TIKTOK_REVIEWER_EXPIRES_AT=new Date(Date.now()+3600000).toISOString();
  assert.equal((await review.disconnectTikTokReview(req(sessions[3]))).disconnected,true);
  process.env.TIKTOK_REVIEW_ENABLED="no";
  assert.equal((await start(sessions[0])).result.status,403);
  console.log("TikTok review isolated PostgreSQL + synthetic provider PASS: owner/session binding, replay, refresh, separate storage and disconnect.");
} finally {
  globalThis.fetch=originalFetch;
  if(closeDatabase) await closeDatabase();
  if(db) await db.end().catch(()=>{});
  if(created) await admin.query('drop database "' + name + '" with (force)').catch(()=>{process.exitCode=1; console.error("Disposable database cleanup failed");});
  await admin.end().catch(()=>{});
}

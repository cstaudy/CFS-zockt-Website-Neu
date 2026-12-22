import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { migrationFiles, loadMigrationSql } from "../src/migrations.js";
import { applyMigrations } from "../src/migration-runner.js";

if (process.env.CFS_YOUTUBE_OAUTH_PG_TEST !== "yes") throw Error("Explicit disposable PostgreSQL opt-in required");
const base = new URL(process.env.YOUTUBE_OAUTH_TEST_DATABASE_URL || "");
if (!["127.0.0.1", "localhost", "[::1]"].includes(base.hostname) || base.pathname !== "/postgres" || base.search) {
  throw Error("Loopback maintenance database required");
}
const name = "cfs_youtube_oauth_test_" + randomUUID().replaceAll("-", "");
const admin = new pg.Client({ connectionString: base.href, ssl: false });
let target, created = false, closeDatabase;
const originalFetch = globalThis.fetch;
const digest = value => createHash("sha256").update(value).digest("hex");
const randomSession = () => randomBytes(32).toString("base64url");
try {
  await admin.connect();
  await admin.query(`create database "${name}"`);
  created = true;
  const url = new URL(base.href); url.pathname = "/" + name;
  target = new pg.Client({ connectionString: url.href, ssl: false });
  await target.connect();
  await applyMigrations(target, migrationFiles, loadMigrationSql);
  Object.assign(process.env, {
    DATABASE_URL: url.href, DATABASE_SSL: "false", NODE_ENV: "test",
    SESSION_SECRET: "synthetic-session-test-only",
    PROVIDER_TOKEN_KEY: "synthetic-provider-test-only",
    YOUTUBE_CLIENT_ID: "synthetic-client", YOUTUBE_CLIENT_SECRET: "synthetic-client-secret",
    YOUTUBE_REDIRECT_URI: "https://staging.example.test/auth/youtube/callback"
  });
  const db = await import("../src/db.js"); closeDatabase = db.closeDatabase;
  const yt = await import("../src/youtube.js");
  const tx = await import("../src/youtube-oauth-transactions.js");
  const account = async label => (await target.query(
    "insert into accounts(email,display_name,role) values($1,$2,'creator') returning id",
    [label + "@invalid.local", label]
  )).rows[0].id;
  const a = await account("synthetic-a"), b = await account("synthetic-b");
  const sessionA = randomSession(), sessionA2 = randomSession(), sessionB = randomSession();
  for (const [id, token] of [[a,sessionA],[a,sessionA2],[b,sessionB]]) {
    await target.query("insert into sessions(account_id,token_hash,expires_at) values($1,$2,now()+interval '1 hour')", [id,digest(token)]);
  }
  const req = token => ({ headers: { host: "staging.example.test", "x-forwarded-proto": "https", ...(token ? {cookie: "cfs_session=" + token} : {}) } });
  const response = () => ({
    headers: {}, status: 0,
    setHeader(k,v) { this.headers[k.toLowerCase()] = v; },
    writeHead(status, headers) { this.status=status; Object.assign(this.headers,headers); },
    end() {}
  });
  const start = async token => {
    const res=response(); const result=await yt.startYouTube(req(token),res);
    if (result) return {result};
    assert.equal(res.status,302);
    assert.equal(res.headers["set-cookie"], undefined, "no temporary OAuth cookies required");
    const redirect=new URL(res.headers.location);
    assert.equal(redirect.searchParams.get("code_challenge_method"),"S256");
    return {state:redirect.searchParams.get("state"), challenge:redirect.searchParams.get("code_challenge")};
  };
  const callback = async (token, state, code="synthetic-code", path=null) => {
    const res=response(), u=new URL(process.env.YOUTUBE_REDIRECT_URI);
    if (path) u.pathname=path;
    if (state !== null) u.searchParams.set("state",state);
    if (code) u.searchParams.set("code",code);
    const result=await yt.finishYouTube(req(token),res,u);
    return {result, status:res.status};
  };
  const challenges=new Map(); let exchanges=0, refreshes=0;
  globalThis.fetch=async (input, options={}) => {
    const u=new URL(input);
    let payload;
    if (u.origin==="https://oauth2.googleapis.com" && u.pathname==="/token") {
      const body=options.body;
      if (body.get("grant_type")==="authorization_code") {
        const code=body.get("code"), verifier=body.get("code_verifier");
        assert.equal(createHash("sha256").update(verifier).digest("base64url"), challenges.get(code), "PKCE matches original challenge");
        exchanges++;
        payload={access_token:"synthetic-access",refresh_token:"synthetic-refresh",expires_in:3600,scope:"https://www.googleapis.com/auth/youtube.readonly"};
      } else {
        assert.equal(body.get("grant_type"),"refresh_token");
        assert.equal(body.get("refresh_token"),"synthetic-refresh"); refreshes++;
        payload={access_token:"synthetic-access-refreshed",expires_in:3600,scope:"https://www.googleapis.com/auth/youtube.readonly"};
      }
    } else {
      assert.equal(u.origin,"https://www.googleapis.com");
      if (u.pathname.endsWith("/channels")) payload={items:[{id:"channel123",snippet:{title:"Synthetic channel"},statistics:{subscriberCount:"12",viewCount:"34",videoCount:"1"},contentDetails:{relatedPlaylists:{uploads:"uploads123"}}}]};
      else if (u.pathname.endsWith("/playlistItems")) payload={items:[{contentDetails:{videoId:"video123"}}],pageInfo:{totalResults:1}};
      else if (u.pathname.endsWith("/videos")) payload={items:[{id:"video123",snippet:{title:"Synthetic video"},contentDetails:{duration:"PT1M"},statistics:{viewCount:"34"}}]};
      else if (u.pathname.endsWith("/playlists")) payload={items:[]};
      else throw Error("Unexpected synthetic endpoint");
    }
    return new Response(JSON.stringify(payload),{status:200,headers:{"content-type":"application/json"}});
  };
  assert.equal((await start(null)).result.status,401);
  const first=await start(sessionA), parallel=await start(sessionA);
  assert.notEqual(first.state,parallel.state);
  const stored=(await target.query("select * from youtube_oauth_transactions order by created_at")).rows;
  assert.equal(stored.length,2);
  assert.equal(stored.some(r=>r.state_hash===first.state || r.session_hash===sessionA),false);
  assert.equal(stored.every(r=>r.verifier_ciphertext.startsWith("v2.")),true);
  assert.equal((await callback(null,first.state)).result.status,401);
  assert.equal((await callback(sessionA,first.state,"code","/api/auth/youtube/callback")).result.status,409);
  for (const token of [sessionA2,sessionB]) assert.equal((await callback(token,first.state)).result.error,"YOUTUBE_OAUTH_STATE_INVALID");
  assert.equal((await callback(sessionA,"invalid")).result.error,"YOUTUBE_OAUTH_STATE_INVALID");
  challenges.set("code-first",first.challenge);
  assert.equal((await callback(sessionA,first.state,"code-first")).status,302);
  assert.equal((await callback(sessionA,first.state,"code-first")).result.error,"YOUTUBE_OAUTH_STATE_INVALID");
  challenges.set("code-parallel",parallel.challenge);
  const racing=await Promise.all([callback(sessionA,parallel.state,"code-parallel"),callback(sessionA,parallel.state,"code-parallel")]);
  assert.equal(racing.filter(x=>x.status===302).length,1,"only one concurrent callback succeeds");
  assert.equal(exchanges,2);
  const expired=await start(sessionA);
  await target.query("update youtube_oauth_transactions set expires_at=now()-interval '1 second' where state_hash=$1",[createHash("sha256").update(expired.state).digest("base64url")]);
  assert.equal((await callback(sessionA,expired.state)).result.error,"YOUTUBE_OAUTH_STATE_INVALID");
  const denied=await start(sessionA);
  assert.equal((await callback(sessionA,denied.state,"")).result.error,"YOUTUBE_OAUTH_DENIED");
  assert.equal((await yt.getYouTubeStatus(req(sessionA))).connected,true);
  assert.equal((await yt.getYouTubeStatus(req(sessionB))).connected,false);
  await target.query("update youtube_connections set expires_at=now()-interval '1 second' where account_id=$1",[a]);
  const content=await yt.getYouTubeContent(req(sessionA));
  assert.equal(content.channel.id,"channel123");
  assert.equal(content.videos[0].id,"video123");
  assert.equal(refreshes,1,"expired access token refreshed through synthetic provider");
  assert.equal((await yt.getYouTubeStatus(req(sessionA))).connected,true);
  assert.equal(tx.youtubeSessionBinding("bad"),null);
  console.log("YouTube OAuth PostgreSQL + synthetic provider PASS: initial/reconnect, no temporary cookies, session/account isolation, expiry, replay, parallel callbacks, PKCE, refresh and preserved connection.");
} finally {
  globalThis.fetch=originalFetch;
  if (closeDatabase) await closeDatabase();
  if (target) await target.end().catch(()=>{});
  if (created) await admin.query(`drop database "${name}" with (force)`).catch(()=>{process.exitCode=1; console.error("Disposable database cleanup failed");});
  await admin.end().catch(()=>{});
}

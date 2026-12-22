import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createYouTubeTransaction, consumeYouTubeTransaction, youtubeSessionBinding } from "../src/youtube-oauth-transactions.js";
import { youtubeOAuthOriginMatches, youtubeOAuthDiagnostic } from "../src/youtube.js";
import { openProviderToken } from "../src/provider-token-crypto.js";

const env={PROVIDER_TOKEN_KEY:"synthetic-encryption-test-only"};
const session=()=>randomBytes(32).toString("base64url");
const a=session(), b=session(), rows=new Map();
const pool={async query(sql,args){
  if(sql.includes("with expired"))return {rowCount:0};
  if(sql.includes("insert into youtube_oauth_transactions")){
    const [state,account,sessionHash,verifier,ttl]=args;
    assert.equal(Number(ttl),600);
    rows.set(state,{account,sessionHash,verifier,expired:false});return {rowCount:1};
  }
  assert.match(sql,/delete from youtube_oauth_transactions/);
  const [state,account,sessionHash]=args, row=rows.get(state);
  if(!row||row.account!==account||row.sessionHash!==sessionHash||row.expired)return {rows:[]};
  rows.delete(state);return {rows:[{verifier_ciphertext:row.verifier}]};
}};
const first=await createYouTubeTransaction(pool,{accountId:"account-a",sessionToken:a,env});
const second=await createYouTubeTransaction(pool,{accountId:"account-a",sessionToken:a,env});
assert.notEqual(first.raw,second.raw);
assert.notEqual(first.challenge,second.challenge);
const row=rows.get(createHash("sha256").update(first.raw).digest("base64url"));
assert.equal(row.verifier.startsWith("v2."),true);
assert.equal(row.sessionHash===a,false);
const verifier=openProviderToken(row.verifier,{env});
assert.equal(createHash("sha256").update(verifier).digest("base64url"),first.challenge);
assert.equal(openProviderToken(row.verifier,{env:{PROVIDER_TOKEN_KEY:"different-test-key"}}),null);
const consume=(state,token=a,accountId="account-a")=>consumeYouTubeTransaction(pool,{accountId,sessionToken:token,state,env});
assert.equal(await consume(first.raw,b),null,"another session rejected");
assert.equal(await consume(first.raw,a,"account-b"),null,"another account rejected");
assert.equal(await consume(null),null);
assert.equal(await consume(first.raw),verifier);
assert.equal(await consume(first.raw),null,"replay rejected");
const race=await Promise.all([consume(second.raw),consume(second.raw)]);
assert.equal(race.filter(Boolean).length,1,"only one callback can consume the transaction");
const expired=await createYouTubeTransaction(pool,{accountId:"account-a",sessionToken:a,env});
rows.get(createHash("sha256").update(expired.raw).digest("base64url")).expired=true;
assert.equal(await consume(expired.raw),null);
assert.equal(youtubeSessionBinding("invalid"),null);
await assert.rejects(createYouTubeTransaction(pool,{accountId:"account-a",sessionToken:a,env:{}}));
const expected="https://staging.example.test/auth/youtube/callback";
const req={headers:{host:"staging.example.test","x-forwarded-proto":"https"}};
assert.equal(youtubeOAuthOriginMatches(req,expected),true);
assert.equal(youtubeOAuthOriginMatches({headers:{host:"other.example.test","x-forwarded-proto":"https"}},expected),false);
const diagnostic=youtubeOAuthDiagnostic(req,new URL(expected),expected,{});
assert.equal(diagnostic.callback_origin_match,true);
assert.equal(JSON.stringify(diagnostic).includes(first.raw),false);
const source=await readFile("src/youtube.js","utf8");
if (source.includes("export const YOUTUBE_AUTHORIZATION_PAUSED = true")) {
  const { startYouTube, finishYouTube } = await import("../src/youtube.js");
  assert.equal((await startYouTube()).status, 503);
  assert.equal((await finishYouTube()).status, 503);
} else {
  assert.match(source,/createYouTubeTransaction/);
  assert.match(source,/consumeYouTubeTransaction/);
}
assert.doesNotMatch(source,/youtubeOAuthSetCookies/);
console.log("YouTube server-side OAuth transaction contract PASS: PKCE, encryption, session/account binding, expiry, replay and parallel attempts.");

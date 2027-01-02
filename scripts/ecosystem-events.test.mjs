import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes,randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { enqueueWebsiteEvent, enqueueWebsiteLinkEvent, makeWebsiteEvent, processWebsiteEventBatch, websiteEventOutboxEnabled, websiteEventWorkerConfig, websiteLinkEventObjectId } from '../src/ecosystem-event-outbox.js';
import { changeMusicShareInTransaction, ecosystemMediaLocalEnabled, expireMusicSharesInBatch, revokeCFScordLinksInTransaction, revokeMusicShareInTransaction } from '../src/ecosystem-media.js';
import { deleteMusicFeedbackProjectInTransaction } from '../src/music-feedback-projects.js';
import { receiveCFScordAccountDeletionEvent,signCFScordEventRequest } from '../src/cfscord-account-deletion-receiver.js';
import './test-restore-reconcile-cli.mjs';

const local = { CFS_ECOSYSTEM_RUNTIME:'local', CFS_ECOSYSTEM_EVENTS_ENABLED:'local', NODE_ENV:'development' };

test('CFScord deletion receiver authenticates canonical UUID requests before database work', async()=>{
  const key=randomBytes(32),timestamp=String(Math.floor(Date.now()/1000)),nonce=randomBytes(24).toString('base64url'),requestId=randomUUID();
  const event={contract_version:1,event_id:randomUUID(),event_type:'account.deletion.started',producer_product:'cfscord',recipient_product:'website',object_id:'a'.repeat(64),object_version:1,idempotency_key:`account.deletion.started:${'a'.repeat(64)}:1`,occurred_at:new Date().toISOString(),payload:{}};
  const body=JSON.stringify(event),signature=signCFScordEventRequest({key,timestamp,nonce,requestId,body});
  const req=Readable.from([Buffer.from(body)]);Object.assign(req,{method:'POST',url:'/api/ecosystem/events/v1',socket:{remoteAddress:'127.0.0.1'},headers:{host:'127.0.0.1:3100','x-cfs-producer':'cfscord','x-cfs-timestamp':timestamp,'x-cfs-nonce':nonce,'x-cfs-request-id':requestId,'x-cfs-signature':signature}});
  const result=await receiveCFScordAccountDeletionEvent(req,{connect:async()=>{throw Error('test database unavailable');}},{...local,CFS_ECOSYSTEM_EVENTS_ENABLED:'local',CFS_ECOSYSTEM_RESTORE_SAFE_MODE:'false',CFS_ECOSYSTEM_CFSCORD_EVENT_KEY:key.toString('hex')});
  assert.equal(result.status,503,JSON.stringify(result));assert.equal(result.body.error,'EVENT_RECEIVER_UNAVAILABLE');
});

test('independent restore safety control disables cross-product media authorization', () => {
  const req = { headers:{ host:'127.0.0.1:3100' }, socket:{ remoteAddress:'127.0.0.1' } };
  const env = { ...local, CFS_ECOSYSTEM_MEDIA_ENABLED:'local', CFS_ECOSYSTEM_CFSCORD_SHARED_KEY:'42'.repeat(32) };
  assert.equal(ecosystemMediaLocalEnabled(req, env), true);
  assert.equal(ecosystemMediaLocalEnabled(req, { ...env, CFS_ECOSYSTEM_RESTORE_SAFE_MODE:'true' }), false);
});

test('website producer builds minimal versioned revocation envelope', () => {
  const event = makeWebsiteEvent({ eventType:'media_share.revoked', objectId:'share-opaque-1', objectVersion:2, occurredAt:'2026-12-31T12:00:00.000Z' });
  assert.equal(event.producer_product, 'website');
  assert.equal(event.recipient_product, 'cfscord');
  assert.deepEqual(event.payload, {});
  assert.match(event.idempotency_key, /media_share\.revoked:share-opaque-1:2/);
  assert.throws(() => makeWebsiteEvent({ eventType:'review.private', objectId:'x', objectVersion:1 }));
});

test('account deletion notices are local-only identifier/version envelopes', async () => {
  const started = makeWebsiteEvent({ eventType:'account.deletion.started', objectId:'a'.repeat(64), objectVersion:1 });
  const completed = makeWebsiteEvent({ eventType:'account.deletion.completed', objectId:'a'.repeat(64), objectVersion:2 });
  assert.equal(started.recipient_product, 'cfscord');
  assert.deepEqual(started.payload, {});
  assert.equal(completed.object_version, 2);
  assert.equal(websiteEventOutboxEnabled({ ...local, NODE_ENV:'production' }), false);
});

test('producer is opt-in and inserts through the business transaction client only', async () => {
  assert.equal(websiteEventOutboxEnabled({ ...local, NODE_ENV:'production' }), false);
  assert.equal(websiteEventOutboxEnabled({ ...local, RENDER:'true' }), false);
  let calls = [];
  const client = { query: async (...args) => { calls.push(args); return { rowCount:1 }; } };
  const disabled = await enqueueWebsiteEvent(client, { eventType:'media_share.revoked', objectId:'s-1', objectVersion:3 }, {});
  assert.equal(disabled.disabled, true);
  assert.equal(calls.length, 0);
  const result = await enqueueWebsiteEvent(client, { eventType:'media_share.revoked', objectId:'s-1', objectVersion:3 }, local);
  assert.equal(result.enqueued, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1][4], 3);
  assert.equal(JSON.parse(calls[0][1][6]).payload && Object.keys(JSON.parse(calls[0][1][6]).payload).length, 0);
});

test('worker configuration only accepts opt-in loopback and a 32-byte key', () => {
  const key = 'a'.repeat(64);
  assert.equal(websiteEventWorkerConfig({ ...local, CFS_ECOSYSTEM_CFSCORD_ORIGIN:'https://example.test', CFS_ECOSYSTEM_WEBSITE_EVENT_KEY:key }), null);
  const config = websiteEventWorkerConfig({ ...local, CFS_ECOSYSTEM_CFSCORD_ORIGIN:'http://127.0.0.1:3100', CFS_ECOSYSTEM_WEBSITE_EVENT_KEY:key });
  assert.equal(config.origin, 'http://127.0.0.1:3100');
  assert.equal(config.key.length, 32);
});

test('worker sends a signed minimal event and only acknowledges its current lease', async () => {
  const event = makeWebsiteEvent({ eventType:'media_share.revoked', objectId:'share-2', objectVersion:4 });
  const config = { origin:'http://127.0.0.1:3100', key:Buffer.alloc(32, 7) };
  let sent;
  const pool = {
    connect: async () => ({ query: async (sql) => {
      if (sql === 'begin' || sql === 'commit' || sql === 'rollback') return { rowCount:0, rows:[] };
      return { rows:[{ event_id:event.event_id, envelope:event, attempt_count:1, lease_token:'lease' }] };
    }, release(){} }),
    query: async (sql, params) => { assert.match(sql, /lease_until>now\(\)/); assert.equal(params[0], event.event_id); return { rowCount:1 }; },
  };
  const result = await processWebsiteEventBatch(pool, { config, fetchImpl: async (url, init) => {
    sent = { url, init };
    return new Response(JSON.stringify({ ok:true, status:'applied', duplicate:false, outcome_code:'APPLIED' }), { status:200, headers:{'content-type':'application/json'} });
  } });
  assert.deepEqual(result, { claimed:1, delivered:1, failed:0, disabled:false });
  assert.equal(sent.url, 'http://127.0.0.1:3100/api/ecosystem/events/v1');
  assert.equal(sent.init.headers['x-cfs-producer'], 'website');
  assert.equal(JSON.parse(sent.init.body).event_id, event.event_id);
  assert.ok(sent.init.headers['x-cfs-signature']);
});

test('share revocation enqueues its event through the caller transaction client', async () => {
  const statements=[];
  const client={query:async(sql,params=[])=>{
    statements.push({sql,params});
    if (/update creator_music_share_grants/.test(sql)) return { rows:[{id:'00000000-0000-4000-8000-000000000001',version:2}],rowCount:1 };
    return { rows:[],rowCount:1 };
  }};
  const result=await revokeMusicShareInTransaction(client,{shareId:'00000000-0000-4000-8000-000000000001',ownerAccountId:'00000000-0000-4000-8000-000000000002',expectedVersion:1},local);
  assert.equal(result.revoked,true);
  assert.match(statements.at(-1).sql,/insert into ecosystem_product_event_outbox/);
  assert.equal(statements.at(-1).params[4],2);
});

test('share expiry change is owner-scoped, versioned, and emits atomically through the transaction client', async()=>{
  const statements=[]; const shareId='00000000-0000-4000-8000-000000000021',ownerId='00000000-0000-4000-8000-000000000022';
  const client={query:async(sql,params=[])=>{statements.push({sql,params});if(/update creator_music_share_grants/.test(sql))return{rows:[{id:shareId,version:3,expires_at:new Date(Date.now()+60_000)}],rowCount:1};return{rows:[],rowCount:1};}};
  const changed=await changeMusicShareInTransaction(client,{shareId,ownerAccountId:ownerId,expectedVersion:2,expiresAt:new Date(Date.now()+60_000)},local);
  assert.equal(changed.changed,true);assert.equal(changed.share.version,3);
  assert.match(statements[0].sql,/owner_account_id=\$2/);assert.match(statements[0].sql,/version=\$3/);
  assert.match(statements[0].sql,/status='active'/);assert.match(statements[0].sql,/expires_at is null or expires_at>now\(\)/);
  const eventWrite=statements.at(-1);assert.match(eventWrite.sql,/insert into ecosystem_product_event_outbox/);
  assert.equal(JSON.parse(eventWrite.params[6]).event_type,'media_share.changed');
  assert.equal(JSON.parse(eventWrite.params[6]).object_version,3);
});

test('expiry worker uses database time, SKIP LOCKED, terminal version and atomic expiry events', async()=>{
  const statements=[];const id='00000000-0000-4000-8000-000000000031';const owner='00000000-0000-4000-8000-000000000032';
  const client={query:async(sql,params=[])=>{statements.push({sql,params});if(/with due as/.test(sql))return{rows:[{id,owner_account_id:owner,version:5}],rowCount:1};return{rows:[],rowCount:1};},release(){}};
  const pool={connect:async()=>client};
  const result=await expireMusicSharesInBatch(pool,{limit:8,env:local});
  assert.deepEqual(result,{expired:1,disabled:false});
  assert.match(statements.find(x=>/with due as/.test(x.sql)).sql,/expires_at<=now\(\)[\s\S]*for update skip locked/);
  assert.ok(statements.some(x=>/delete from creator_music_review_projection/.test(x.sql)));
  const eventWrite=statements.at(-2);assert.match(eventWrite.sql,/insert into ecosystem_product_event_outbox/);
  const event=JSON.parse(eventWrite.params[6]);assert.equal(event.event_type,'media_share.expired');assert.equal(event.object_version,5);
  assert.deepEqual(statements.slice(-1)[0].sql,'commit');
});

test('project deletion atomically revokes active shares and creates a terminal project event', async()=>{
  const statements=[];
  const projectId='00000000-0000-4000-8000-000000000011';
  const ownerId='00000000-0000-4000-8000-000000000012';
  const shareId='00000000-0000-4000-8000-000000000013';
  const client={query:async(sql,params=[])=>{
    statements.push({sql,params});
    if (/select version from creator_music_feedback_projects/.test(sql)) return {rows:[{version:4}],rowCount:1};
    if (/select id,version from creator_music_share_grants/.test(sql)) return {rows:[{id:shareId,version:2}],rowCount:1};
    if (/update creator_music_share_grants/.test(sql)) return {rows:[{id:shareId,version:3}],rowCount:1};
    if (/delete from creator_music_feedback_projects/.test(sql)) return {rows:[{id:projectId}],rowCount:1};
    return {rows:[],rowCount:1};
  }};
  const result=await deleteMusicFeedbackProjectInTransaction(client,{projectId,accountId:ownerId,expectedVersion:4},local);
  assert.deepEqual(result,{ok:true,deleted:true,version:5,revoked_share_count:1});
  const eventWrites=statements.filter(row=>/insert into ecosystem_product_event_outbox/.test(row.sql));
  assert.equal(eventWrites.length,2);
  const events=eventWrites.map(row=>JSON.parse(row.params[6]));
  assert.deepEqual(events.map(event=>event.event_type),['media_share.revoked','listening_project.deleted']);
  assert.equal(events[0].object_id,shareId);
  assert.equal(events[0].object_version,3);
  assert.equal(events[1].object_id,projectId);
  assert.equal(events[1].object_version,5);
  assert.ok(statements.findIndex(row=>/update creator_music_share_grants/.test(row.sql)) < statements.findIndex(row=>/delete from creator_music_feedback_projects/.test(row.sql)));
});

test('link generations use hashed opaque identities and increasing active/unlinked event versions', async()=>{
  const statements=[]; const client={query:async(sql,params=[])=>{statements.push({sql,params});return {rows:[],rowCount:1};}};
  const websiteAccountId='website-synthetic-account', cfscordAccountId='cfscord-synthetic-account';
  const first=await enqueueWebsiteLinkEvent(client,{eventType:'account.link.version_changed',websiteAccountId,cfscordAccountId,linkVersion:7},local);
  const second=await enqueueWebsiteLinkEvent(client,{eventType:'account.link.unlinked',websiteAccountId,cfscordAccountId,linkVersion:7},local);
  const active=JSON.parse(statements[0].params[6]), revoked=JSON.parse(statements[1].params[6]);
  assert.equal(first.enqueued,true); assert.equal(second.enqueued,true);
  assert.equal(active.object_version,14); assert.equal(revoked.object_version,15);
  assert.equal(active.object_id,revoked.object_id);
  assert.equal(active.object_id,websiteLinkEventObjectId(websiteAccountId,cfscordAccountId,7));
  assert.ok(!JSON.stringify(active).includes(websiteAccountId));
  assert.ok(!JSON.stringify(active).includes(cfscordAccountId));
});

test('actual Website link revocation atomically creates an unlink event after grant invalidation',async()=>{
  const statements=[];
  const websiteAccountId='00000000-0000-4000-8000-000000000003', cfscordAccountId='synthetic-cfscord-account-0001';
  const client={query:async(sql,params=[])=>{
    statements.push({sql,params});
    if (/update cfscord_account_links/.test(sql)) return {rows:[{website_account_id:websiteAccountId,cfscord_account_id:cfscordAccountId,version:1}],rowCount:1};
    if (/update creator_music_share_grants/.test(sql)) return {rows:[{id:'00000000-0000-4000-8000-000000000004'}],rowCount:1};
    return {rows:[],rowCount:1};
  }};
  const result=await revokeCFScordLinksInTransaction(client,{websiteAccountId,cfscordAccountId},local);
  assert.deepEqual(result,{ok:true,revoked:true,revoked_links:1});
  const eventInsert=statements.at(-1);
  assert.match(eventInsert.sql,/insert into ecosystem_product_event_outbox/);
  const event=JSON.parse(eventInsert.params[6]);
  assert.equal(event.event_type,'account.link.unlinked');
  assert.equal(event.object_version,3);
  assert.ok(!JSON.stringify(event).includes(websiteAccountId));
  assert.ok(!JSON.stringify(event).includes(cfscordAccountId));
});
import './test-restore-fence-client.mjs';

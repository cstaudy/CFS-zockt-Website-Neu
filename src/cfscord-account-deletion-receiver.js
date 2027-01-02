import { createHash,createHmac,randomUUID,timingSafeEqual } from 'node:crypto';
import { revokeCFScordLinksInTransaction } from './ecosystem-media.js';

const PATH='/api/ecosystem/events/v1',MAX_BYTES=16_384,NONCE=/^[A-Za-z0-9_-]{22,64}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const buckets=new Map();
const fail=(code,status)=>({status,body:{error:code}});
const hash=value=>createHash('sha256').update(value,'utf8').digest('hex');
const stable=value=>Array.isArray(value)?`[${value.map(stable).join(',')}]`:value&&typeof value==='object'?`{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`:JSON.stringify(value);
const isLoopback=value=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(String(value||'').toLowerCase());
const validateDeletionEvent=event=>{
  const keys=['contract_version','event_id','event_type','producer_product','recipient_product','object_id','object_version','idempotency_key','occurred_at','payload'].sort();
  if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).sort().join('\0')!==keys.join('\0'))return'EVENT_ENVELOPE_FIELDS_INVALID';
  if(event.contract_version!==1||!UUID.test(String(event.event_id||'')))return'EVENT_VERSION_OR_ID_INVALID';
  if(!['account.deletion.started','account.deletion.completed'].includes(event.event_type))return'EVENT_TYPE_UNSUPPORTED';
  if(event.producer_product!=='cfscord'||event.recipient_product!=='website')return'EVENT_PRODUCT_PAIR_INVALID';
  if(!/^[a-f0-9]{64}$/.test(String(event.object_id||''))||!Number.isSafeInteger(event.object_version)||event.object_version<1)return'EVENT_OBJECT_VERSION_INVALID';
  if(event.idempotency_key!==`${event.event_type}:${event.object_id}:${event.object_version}`)return'EVENT_IDEMPOTENCY_KEY_INVALID';
  if(typeof event.occurred_at!=='string'||Number.isNaN(Date.parse(event.occurred_at))||new Date(event.occurred_at).toISOString()!==event.occurred_at)return'EVENT_TIMESTAMP_INVALID';
  if(!event.payload||typeof event.payload!=='object'||Array.isArray(event.payload)||Object.keys(event.payload).length)return'EVENT_PAYLOAD_NOT_MINIMAL';
  return null;
};

export function cfscordDeletionReceiverEnabled(env=process.env){
  return env.CFS_ECOSYSTEM_RUNTIME==='local'&&env.CFS_ECOSYSTEM_EVENTS_ENABLED==='local'
    &&env.CFS_ECOSYSTEM_RESTORE_SAFE_MODE!=='true'&&env.NODE_ENV!=='production'&&!env.RENDER;
}
function safeEqualHex(a,b){if(!/^[a-f0-9]{64}$/i.test(String(a||''))||!/^[a-f0-9]{64}$/i.test(String(b||'')))return false;const left=Buffer.from(a,'hex'),right=Buffer.from(b,'hex');return left.length===right.length&&timingSafeEqual(left,right);}
export function signCFScordEventRequest({key,timestamp,nonce,requestId,body}){
  const digest=hash(body);const canonical=['cfs-ecosystem-event-v1','cfscord',timestamp,nonce,requestId,'POST',PATH,digest].join('\n');
  return createHmac('sha256',key).update(canonical).digest('hex');
}
async function boundedBody(req){
  const declared=Number(req.headers['content-length']);if(Number.isFinite(declared)&&declared>MAX_BYTES)throw Object.assign(Error('EVENT_BODY_TOO_LARGE'),{status:413});
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>MAX_BYTES)throw Object.assign(Error('EVENT_BODY_TOO_LARGE'),{status:413});chunks.push(chunk);}return Buffer.concat(chunks).toString('utf8');
}
function allowRate(now=Date.now()){const prior=buckets.get('cfscord');if(!prior||now-prior.start>=60_000){buckets.set('cfscord',{start:now,count:1});return true;}if(prior.count>=120)return false;prior.count++;return true;}

export async function applyCFScordAccountDeletionEvent(pool,event,{env=process.env}={}){
  const validation=validateDeletionEvent(event);if(validation)throw Object.assign(Error(validation),{code:validation});
  const digest=hash(stable(event)),client=await pool.connect();
  try{
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`cfscord-account-deletion:${event.object_id}`]);
    const inserted=await client.query(`insert into ecosystem_event_inbox(event_id,contract_version,event_type,producer_product,recipient_product,object_id,object_version,idempotency_key,envelope_digest)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing returning event_id`,[event.event_id,event.contract_version,event.event_type,event.producer_product,event.recipient_product,event.object_id,event.object_version,event.idempotency_key,digest]);
    if(!inserted.rowCount){
      const prior=(await client.query(`select event_id,envelope_digest,status,outcome_code from ecosystem_event_inbox where event_id=$1 or (producer_product=$2 and idempotency_key=$3) limit 1 for update`,[event.event_id,event.producer_product,event.idempotency_key])).rows[0];
      if(!prior||prior.event_id!==event.event_id)throw Object.assign(Error('EVENT_IDEMPOTENCY_KEY_REPLAY'),{code:'EVENT_IDEMPOTENCY_KEY_REPLAY'});
      if(prior.envelope_digest!==digest)throw Object.assign(Error('EVENT_ID_REPLAY_MISMATCH'),{code:'EVENT_ID_REPLAY_MISMATCH'});
      if(!['applied','stale'].includes(prior.status))throw Object.assign(Error('EVENT_INBOX_STATE_INVALID'),{code:'EVENT_INBOX_STATE_INVALID'});
      await client.query('commit');return{status:prior.status,outcome_code:prior.outcome_code,duplicate:true};
    }
    const aggregateType='account';
    const current=(await client.query(`select object_version,terminal from ecosystem_event_object_versions where producer_product=$1 and aggregate_type=$2 and object_id=$3 for update`,[event.producer_product,aggregateType,event.object_id])).rows[0];
    if(current&&(current.terminal||Number(current.object_version)>=event.object_version)){
      const outcome=current.terminal?'OBJECT_TERMINAL':'OBJECT_VERSION_STALE';
      await client.query(`update ecosystem_event_inbox set status='stale',outcome_code=$2,processed_at=now() where event_id=$1`,[event.event_id,outcome]);
      await client.query('commit');return{status:'stale',outcome_code:outcome,duplicate:false};
    }
    const fence=(await client.query(`insert into ecosystem_account_deletion_fences(subject_hash,object_version,status,last_event_id,updated_at)
      values($1,$2,$3,$4,now()) on conflict(subject_hash) do update set object_version=excluded.object_version,status=excluded.status,
        last_event_id=excluded.last_event_id,updated_at=now() where ecosystem_account_deletion_fences.object_version<excluded.object_version returning subject_hash`,
    [event.object_id,event.object_version,event.event_type,event.event_id])).rowCount;
    if(fence){
      // Resolve only the product-local CFScord id from Website-owned link rows;
      // the event itself contains no account id, email or review data.
      const linked=(await client.query('select distinct cfscord_account_id from cfscord_account_links')).rows;
      const targets=linked.filter(row=>hash(`cfscord-account-deletion\0${row.cfscord_account_id}`)===event.object_id).map(row=>row.cfscord_account_id);
      for(const cfscordAccountId of targets){
        const owners=(await client.query(`select distinct website_account_id from cfscord_account_links where cfscord_account_id=$1 and status='active' and revoked_at is null`,[cfscordAccountId])).rows;
        for(const owner of owners){
          const result=await revokeCFScordLinksInTransaction(client,{websiteAccountId:owner.website_account_id,cfscordAccountId},env);
          if(result?.error)throw Object.assign(Error(result.error),{code:result.error});
        }
      }
    }
    const terminal=event.event_type==='account.deletion.completed';
    await client.query(`insert into ecosystem_event_object_versions(producer_product,aggregate_type,object_id,object_version,terminal,last_event_id)
      values($1,$2,$3,$4,$5,$6) on conflict(producer_product,aggregate_type,object_id) do update set object_version=excluded.object_version,
      terminal=ecosystem_event_object_versions.terminal or excluded.terminal,last_event_id=excluded.last_event_id,updated_at=now()`,
    [event.producer_product,aggregateType,event.object_id,event.object_version,terminal,event.event_id]);
    await client.query(`update ecosystem_event_inbox set status='applied',outcome_code='ACCOUNT_LINKS_REVOKED',processed_at=now() where event_id=$1`,[event.event_id]);
    await client.query('commit');return{status:'applied',outcome_code:'ACCOUNT_LINKS_REVOKED',duplicate:false};
  }catch(error){await client.query('rollback').catch(()=>{});throw error;}finally{client.release();}
}

export async function receiveCFScordAccountDeletionEvent(req,pool,env=process.env,nowMs=Date.now()){
  if(!cfscordDeletionReceiverEnabled(env))return fail('NOT_FOUND',404);
  if(req.method!=='POST'||req.url!==PATH||!isLoopback(req.socket?.remoteAddress)||! /^(127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(String(req.headers.host||'')))return fail('NOT_FOUND',404);
  const keyHex=String(env.CFS_ECOSYSTEM_CFSCORD_EVENT_KEY||'');if(!/^[a-f0-9]{64}$/i.test(keyHex))return fail('NOT_FOUND',404);
  const timestamp=String(req.headers['x-cfs-timestamp']||''),nonce=String(req.headers['x-cfs-nonce']||''),requestId=String(req.headers['x-cfs-request-id']||''),supplied=String(req.headers['x-cfs-signature']||'');
  if(req.headers['x-cfs-producer']!=='cfscord')return fail('EVENT_PRODUCER_INVALID',401);
  if(!/^\d{10}$/.test(timestamp)||Math.abs(nowMs-Number(timestamp)*1000)>30_000)return fail('EVENT_TIMESTAMP_INVALID',401);
  if(!NONCE.test(nonce))return fail('EVENT_NONCE_INVALID',401);
  if(!UUID.test(requestId))return fail('EVENT_REQUEST_ID_INVALID',401);
  if(!allowRate())return fail('EVENT_RATE_LIMITED',429);
  let raw;try{raw=await boundedBody(req);}catch(error){return fail(error.status===413?'EVENT_BODY_TOO_LARGE':'EVENT_BODY_INVALID',error.status||400);}
  if(!safeEqualHex(supplied,signCFScordEventRequest({key:Buffer.from(keyHex,'hex'),timestamp,nonce,requestId,body:raw})))return fail('EVENT_SIGNATURE_INVALID',401);
  let event;try{event=JSON.parse(raw);}catch{return fail('EVENT_ENVELOPE_INVALID',400);}
  const validation=validateDeletionEvent(event);if(validation)return fail(validation,400);
  try{
    const result=await pool.connect().then(async client=>{try{
      await client.query('begin');
      const nonceHash=hash(`cfs-ecosystem-event-nonce-v1\0${nonce}`);
      await client.query('delete from ecosystem_product_request_nonces where expires_at<=now()');
      const seen=await client.query(`insert into ecosystem_product_request_nonces(product,nonce_hash,expires_at) values('cfscord',$1,now()+interval '5 minutes') on conflict do nothing returning nonce_hash`,[nonceHash]);
      if(!seen.rowCount)throw Object.assign(Error('EVENT_REPLAYED'),{code:'EVENT_REPLAYED'});
      await client.query('commit');
    }catch(error){await client.query('rollback').catch(()=>{});throw error;}finally{client.release();}
      return applyCFScordAccountDeletionEvent(pool,event,{env});
    });
    return{status:200,body:{ok:true,...result}};
  }catch(error){if(error?.code==='EVENT_REPLAYED')return fail('EVENT_REPLAYED',401);if(String(error?.code||'').startsWith('EVENT_'))return fail(error.code,400);return fail('EVENT_RECEIVER_UNAVAILABLE',503);}
}

import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';

const PATH = '/api/ecosystem/events/v1';
const ALLOWED = new Set(['media_share.created', 'media_share.changed', 'media_share.revoked', 'media_share.expired', 'account.link.version_changed', 'account.link.unlinked', 'listening_project.changed', 'listening_project.deleted', 'account.deletion.started', 'account.deletion.completed']);
const isLoopback = host => /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host);

export function websiteEventOutboxEnabled(env = process.env) {
  return env.CFS_ECOSYSTEM_RUNTIME === 'local' && env.CFS_ECOSYSTEM_EVENTS_ENABLED === 'local'
    && env.NODE_ENV !== 'production' && !env.RENDER;
}

export function makeWebsiteEvent({ eventType, objectId, objectVersion, occurredAt = new Date().toISOString(), eventId = randomUUID() }) {
  if (!ALLOWED.has(eventType) || typeof objectId !== 'string' || objectId.length < 1 || objectId.length > 128
      || !Number.isSafeInteger(objectVersion) || objectVersion < 1 || !Number.isFinite(Date.parse(occurredAt))) throw new Error('EVENT_ENVELOPE_INVALID');
  return { contract_version: 1, event_id: eventId, event_type: eventType, producer_product: 'website', recipient_product: 'cfscord',
    object_id: objectId, object_version: objectVersion, idempotency_key: `${eventType}:${objectId}:${objectVersion}`,
    occurred_at: new Date(occurredAt).toISOString(), payload: {} };
}

/** Hash link identity and generation so account identifiers never enter event envelopes. */
export function websiteLinkEventObjectId(websiteAccountId, cfscordAccountId, linkVersion) {
  if (typeof websiteAccountId !== 'string' || typeof cfscordAccountId !== 'string' || !Number.isSafeInteger(linkVersion) || linkVersion < 1) throw new Error('EVENT_LINK_ID_INVALID');
  return createHash('sha256').update(`${websiteAccountId}\0${cfscordAccountId}\0${linkVersion}`, 'utf8').digest('hex');
}

export async function enqueueWebsiteLinkEvent(client, { eventType, websiteAccountId, cfscordAccountId, linkVersion }, env = process.env) {
  if (!['account.link.version_changed', 'account.link.unlinked'].includes(eventType)) throw new Error('EVENT_TYPE_UNSUPPORTED');
  if (!Number.isSafeInteger(linkVersion) || linkVersion < 1 || linkVersion > Math.floor((Number.MAX_SAFE_INTEGER - 1) / 2)) throw new Error('EVENT_LINK_VERSION_INVALID');
  const objectVersion = linkVersion * 2 + (eventType === 'account.link.unlinked' ? 1 : 0);
  return enqueueWebsiteEvent(client, { eventType, objectId: websiteLinkEventObjectId(websiteAccountId, cfscordAccountId, linkVersion), objectVersion }, env);
}

/** Caller must invoke this with its business transaction's pg client. */
export async function enqueueWebsiteEvent(client, input, env = process.env) {
  if (!websiteEventOutboxEnabled(env)) return { enqueued: false, disabled: true };
  const event = makeWebsiteEvent(input);
  await client.query(`insert into ecosystem_product_event_outbox(event_id,event_type,recipient_product,object_id,object_version,idempotency_key,envelope)
    values($1,$2,$3,$4,$5,$6,$7::jsonb)`, [event.event_id,event.event_type,event.recipient_product,event.object_id,event.object_version,event.idempotency_key,JSON.stringify(event)]);
  return { enqueued: true, eventId: event.event_id };
}

export function websiteEventWorkerConfig(env = process.env) {
  if (!websiteEventOutboxEnabled(env) || !isLoopback(String(env.CFS_ECOSYSTEM_CFSCORD_ORIGIN || '').replace(/^https?:\/\//i, '').replace(/\/$/, ''))) return null;
  const key = String(env.CFS_ECOSYSTEM_WEBSITE_EVENT_KEY || '');
  if (!/^[a-f0-9]{64}$/i.test(key)) return null;
  return { origin: String(env.CFS_ECOSYSTEM_CFSCORD_ORIGIN).replace(/\/$/, ''), key: Buffer.from(key, 'hex') };
}

function signedHeaders({ event, path = PATH, key, timestamp, nonce, requestId }) {
  const body = JSON.stringify(event);
  const digest = createHash('sha256').update(Buffer.from(body, 'utf8')).digest('hex');
  const canonical = ['cfs-ecosystem-event-v1','website',timestamp,nonce,requestId,'POST',path,digest].join('\n');
  return { body, headers: { 'content-type': 'application/json', 'x-cfs-producer': 'website', 'x-cfs-timestamp': timestamp,
    'x-cfs-nonce': nonce, 'x-cfs-request-id': requestId, 'x-cfs-signature': createHmac('sha256', key).update(canonical).digest('hex') } };
}

export async function deliverWebsiteEvent(event, config, fetchImpl = fetch) {
  const timestamp = String(Math.floor(Date.now() / 1000)), nonce = randomBytes(24).toString('base64url'), requestId = randomUUID();
  const { body, headers } = signedHeaders({ event, key: config.key, timestamp, nonce, requestId });
  const response = await fetchImpl(`${config.origin}${PATH}`, { method: 'POST', redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(5_000), headers, body });
  if (!response.ok) throw Object.assign(new Error('EVENT_DELIVERY_FAILED'), { code: `HTTP_${response.status}` });
  const result = await response.json().catch(() => null);
  if (!result?.ok || !['applied','stale'].includes(result.status)) throw Object.assign(new Error('EVENT_ACK_INVALID'), { code: 'EVENT_ACK_INVALID' });
  return result;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function processWebsiteEventBatch(pool, { config = websiteEventWorkerConfig(), fetchImpl = fetch, limit = 5, maxAttempts = 6, leaseSeconds = 30, workerId = `local-${randomUUID()}` } = {}) {
  if (!config || !Number.isInteger(limit) || limit < 1 || limit > 25 || !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 12 || !Number.isInteger(leaseSeconds) || leaseSeconds < 10 || leaseSeconds > 300) return { claimed: 0, delivered: 0, failed: 0, disabled: true };
  const client = await pool.connect(); let rows = [];
  try {
    await client.query('begin');
    const claimed = await client.query(`with candidate as (
      select event_id from ecosystem_product_event_outbox where delivered_at is null and dead_lettered_at is null
        and available_at<=now() and (lease_until is null or lease_until<=now())
      order by created_at,event_id for update skip locked limit $1
    ) update ecosystem_product_event_outbox o set lease_owner=$2,lease_token=gen_random_uuid(),lease_until=now()+make_interval(secs=>$3),attempt_count=o.attempt_count+1
      from candidate c where o.event_id=c.event_id returning o.event_id,o.envelope,o.attempt_count,o.lease_token`, [limit,workerId,leaseSeconds]);
    rows = claimed.rows; await client.query('commit');
  } catch (error) { await client.query('rollback').catch(()=>{}); throw error; }
  finally { client.release(); }
  let delivered = 0, failed = 0;
  for (const row of rows) {
    try {
      await deliverWebsiteEvent(row.envelope, config, fetchImpl);
      const ack = await pool.query(`update ecosystem_product_event_outbox set delivered_at=now(),lease_owner=null,lease_token=null,lease_until=null,last_error_code=null
        where event_id=$1 and lease_token=$2 and lease_until>now() and delivered_at is null returning event_id`, [row.event_id,row.lease_token]);
      if (ack.rowCount) delivered += 1;
    } catch (error) {
      failed += 1;
      const dead = Number(row.attempt_count) >= maxAttempts;
      const delay = Math.min(3600, 2 ** Math.min(10, Number(row.attempt_count))) + Math.floor(Math.random() * 4);
      await pool.query(`update ecosystem_product_event_outbox set dead_lettered_at=case when $3 then now() else null end,
        available_at=case when $3 then available_at else now()+make_interval(secs=>$4) end,
        lease_owner=null,lease_token=null,lease_until=null,last_error_code=$5
        where event_id=$1 and lease_token=$2 and lease_until>now() and delivered_at is null`,
      [row.event_id,row.lease_token,dead,delay,String(error?.code || 'EVENT_DELIVERY_FAILED').slice(0,64)]).catch(()=>{});
    }
    await wait(0);
  }
  return { claimed: rows.length, delivered, failed, disabled: false };
}

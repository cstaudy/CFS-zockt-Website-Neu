import { createHash, createPrivateKey, createPublicKey, randomBytes, randomUUID, sign, verify } from 'node:crypto';
import { websiteLinkEventObjectId } from './ecosystem-event-outbox.js';
import { reconcileRestoredWebsiteLinks } from './ecosystem-restore-reconciliation.js';

const PATH = '/api/ecosystem/restore-fences/v1/query';
const MAX_IDS = 200;
const MAX_RESPONSE_BYTES = 256 * 1024;
const ID = /^[a-f0-9]{64}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const loopback = host => /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host);
const canonical = (direction, timestamp, requestId, body) => [
  `cfs-restore-fence-v1-${direction}`, 'website', 'cfscord', timestamp, requestId, 'POST', PATH,
  createHash('sha256').update(body, 'utf8').digest('hex'),
].join('\n');

const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;
const readKey = value => String(value || '').replace(/\\n/g, '\n');

async function boundedResponse(response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('RESTORE_FENCE_RESPONSE_INVALID');
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) { await reader.cancel(); throw new Error('RESTORE_FENCE_RESPONSE_TOO_LARGE'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const all = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: true }).decode(all);
}

export function restoreFenceClientEnabled(env = process.env) {
  return env.CFS_ECOSYSTEM_RUNTIME === 'local'
    && env.CFS_ECOSYSTEM_RESTORE_RECONCILIATION === 'local'
    && env.CFS_ECOSYSTEM_RESTORE_SAFE_MODE === 'true'
    && env.NODE_ENV !== 'production' && !env.RENDER;
}

/** Makes one authenticated, bounded, loopback-only read request. No fallback is trusted. */
export async function fetchCFScordRestoreFences(objectIds, { env = process.env, fetchImpl = globalThis.fetch, nowMs = Date.now(), timeoutMs = 2_000 } = {}) {
  if (!restoreFenceClientEnabled(env)) throw new Error('RESTORE_RECONCILIATION_DISABLED');
  if (!Array.isArray(objectIds) || objectIds.length > MAX_IDS || objectIds.some(id => typeof id !== 'string' || !ID.test(id))
      || new Set(objectIds.map(id => id.toLowerCase())).size !== objectIds.length) throw new Error('RESTORE_FENCE_REQUEST_INVALID');
  if (!objectIds.length) return [];
  const endpoint = String(env.CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL || '');
  let url;
  try { url = new URL(endpoint); } catch { throw new Error('RESTORE_FENCE_ENDPOINT_INVALID'); }
  if (url.protocol !== 'http:' || !loopback(url.host) || url.pathname !== PATH || url.search || url.hash) throw new Error('RESTORE_FENCE_ENDPOINT_NOT_LOCAL');
  let websitePrivateKey, cfscordPublicKey;
  try {
    websitePrivateKey = createPrivateKey(readKey(env.CFS_ECOSYSTEM_WEBSITE_RESTORE_FENCE_PRIVATE_KEY));
    cfscordPublicKey = createPublicKey(readKey(env.CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_PUBLIC_KEY));
    if (websitePrivateKey.asymmetricKeyType !== 'ed25519' || cfscordPublicKey.asymmetricKeyType !== 'ed25519') throw new Error('bad key type');
  } catch { throw new Error('RESTORE_FENCE_NOT_CONFIGURED'); }
  if (typeof fetchImpl !== 'function' || !Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 5_000) throw new Error('RESTORE_FENCE_CLIENT_INVALID');
  const requestId = randomUUID();
  const timestamp = String(Math.floor(nowMs / 1000));
  const nonce = randomBytes(18).toString('base64url');
  const body = JSON.stringify({ contract_version: 1, request_id: requestId, object_ids: objectIds.map(id => id.toLowerCase()) });
  const signature = sign(null, Buffer.from(canonical('request', timestamp, requestId, body)), websitePrivateKey).toString('base64url');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { method: 'POST', redirect: 'error', cache: 'no-store', credentials: 'omit', signal: controller.signal,
      headers: { 'content-type': 'application/json', 'x-cfs-producer': 'website', 'x-cfs-recipient': 'cfscord', 'x-cfs-timestamp': timestamp,
        'x-cfs-request-id': requestId, 'x-cfs-nonce': nonce, 'x-cfs-signature': signature }, body });
    if (!response?.ok || response.status !== 200) throw new Error('RESTORE_FENCE_REMOTE_UNAVAILABLE');
    const responseText = await boundedResponse(response);
    const responseTimestamp = response.headers.get('x-cfs-response-timestamp') || '';
    const responseId = response.headers.get('x-cfs-request-id') || '';
    const responseSignature = response.headers.get('x-cfs-response-signature') || '';
    if (!/^\d{10}$/.test(responseTimestamp) || Math.abs(nowMs - Number(responseTimestamp) * 1000) > 30_000 || responseId !== requestId
        || !SIGNATURE.test(responseSignature)
        || !verify(null, Buffer.from(canonical('response', responseTimestamp, requestId, responseText)), cfscordPublicKey, Buffer.from(responseSignature, 'base64url'))) {
      throw new Error('RESTORE_FENCE_RESPONSE_AUTH_INVALID');
    }
    let data;
    try { data = JSON.parse(responseText); } catch { throw new Error('RESTORE_FENCE_RESPONSE_INVALID'); }
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.contract_version !== 1 || data.request_id !== requestId
        || !Array.isArray(data.fences) || data.fences.length > MAX_IDS) throw new Error('RESTORE_FENCE_RESPONSE_INVALID');
    const seen = new Set();
    for (const fence of data.fences) {
      if (!fence || !ID.test(String(fence.object_id || '')) || !objectIds.some(id => id.toLowerCase() === fence.object_id.toLowerCase())
          || fence.aggregate_type !== 'account' || !Number.isSafeInteger(fence.object_version) || fence.object_version < 1
          || typeof fence.terminal !== 'boolean' || !['active', 'unlinked', 'terminal'].includes(fence.status) || seen.has(fence.object_id)) {
        throw new Error('RESTORE_FENCE_RESPONSE_INVALID');
      }
      seen.add(fence.object_id);
    }
    return data.fences.map(fence => ({ link_generation_id: fence.object_id, object_version: fence.object_version,
      status: fence.terminal ? 'unlinked' : fence.status }));
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('RESTORE_FENCE_TIMEOUT');
    throw error;
  } finally { clearTimeout(timer); }
}

/** Runs only in the independently enabled local safe-mode. Any remote failure revokes all active restored links. */
export async function reconcileRestoredWebsiteLinksFromCFScord(client, options = {}) {
  const env = options.env || process.env;
  if (!restoreFenceClientEnabled(env)) return { error: 'RESTORE_RECONCILIATION_DISABLED', status: 503 };
  const active = (await client.query("select website_account_id,cfscord_account_id,version from cfscord_account_links where status='active' and revoked_at is null order by website_account_id,cfscord_account_id")).rows;
  const ids = active.map(link => websiteLinkEventObjectId(link.website_account_id, link.cfscord_account_id, Number(link.version)));
  let fences = [];
  try {
    for (let offset = 0; offset < ids.length; offset += MAX_IDS) {
      fences.push(...await fetchCFScordRestoreFences(ids.slice(offset, offset + MAX_IDS), options));
    }
  }
  catch (error) {
    const failClosed = await reconcileRestoredWebsiteLinks(client, { cfscordFences: [], env });
    return { ...failClosed, remote_error: String(error?.message || 'RESTORE_FENCE_REMOTE_UNAVAILABLE') };
  }
  return reconcileRestoredWebsiteLinks(client, { cfscordFences: fences, env });
}

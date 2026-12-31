import assert from 'node:assert/strict';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from 'node:crypto';
import test from 'node:test';
import { fetchCFScordRestoreFences, restoreFenceClientEnabled } from '../src/ecosystem-restore-fence-client.js';

const websiteKeys = generateKeyPairSync('ed25519'), cfscordKeys = generateKeyPairSync('ed25519');
const websitePrivateKey = websiteKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const cfscordPublicKey = cfscordKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const cfscordPrivateKey = cfscordKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const now = 1_800_000_000_000;
const env = { CFS_ECOSYSTEM_RUNTIME: 'local', CFS_ECOSYSTEM_RESTORE_RECONCILIATION: 'local', CFS_ECOSYSTEM_RESTORE_SAFE_MODE: 'true', NODE_ENV: 'test',
  CFS_ECOSYSTEM_WEBSITE_RESTORE_FENCE_PRIVATE_KEY: websitePrivateKey, CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_PUBLIC_KEY: cfscordPublicKey,
  CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL: 'http://127.0.0.1:3101/api/ecosystem/restore-fences/v1/query' };
const objectId = 'c'.repeat(64);
const canonical = (direction, timestamp, requestId, raw) => ['cfs-restore-fence-v1-' + direction, 'website', 'cfscord', timestamp, requestId, 'POST', '/api/ecosystem/restore-fences/v1/query', createHash('sha256').update(raw).digest('hex')].join('\n');

function fetchResponse({ status = 200, fences = [{ object_id: objectId, aggregate_type: 'account', object_version: 6, terminal: false, status: 'active' }], badSignature = false } = {}) {
  return async (_url, init) => {
    const requestId = init.headers['x-cfs-request-id'];
    const body = { contract_version: 1, request_id: requestId, fences };
    const raw = JSON.stringify(body);
    const timestamp = String(Math.floor(now / 1000));
    const signature = sign(null, Buffer.from(canonical('response', timestamp, requestId, raw)), createPrivateKey(cfscordPrivateKey)).toString('base64url');
    return new Response(status === 200 ? raw : '{"error":"unavailable"}', { status, headers: {
      'x-cfs-response-timestamp': timestamp, 'x-cfs-request-id': requestId,
      'x-cfs-response-signature': badSignature ? 'a'.repeat(86) : signature,
    } });
  };
}

test('only local restore mode enables the fence client', () => {
  assert.equal(restoreFenceClientEnabled(env), true);
  assert.equal(restoreFenceClientEnabled({ ...env, CFS_ECOSYSTEM_RESTORE_SAFE_MODE: 'false' }), false);
  assert.equal(restoreFenceClientEnabled({ ...env, NODE_ENV: 'production' }), false);
  assert.equal(restoreFenceClientEnabled({ ...env, RENDER: 'true' }), false);
});

test('validates request environment and endpoint before fetch', async () => {
  await assert.rejects(fetchCFScordRestoreFences([objectId], { env: { ...env, CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL: 'https://remote.example/api/ecosystem/restore-fences/v1/query' }, fetchImpl: fetchResponse(), nowMs: now }), /ENDPOINT_NOT_LOCAL/);
  await assert.rejects(fetchCFScordRestoreFences(['bad-id'], { env, fetchImpl: fetchResponse(), nowMs: now }), /REQUEST_INVALID/);
});

test('sends a bounded signed query and verifies the response signature and version fence', async () => {
  let observed;
  const fetchImpl = async (url, init) => { observed = { url: String(url), init }; return fetchResponse() (url, init); };
  const fences = await fetchCFScordRestoreFences([objectId], { env, fetchImpl, nowMs: now });
  assert.deepEqual(fences, [{ link_generation_id: objectId, object_version: 6, status: 'active' }]);
  assert.equal(observed.url, env.CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL);
  assert.equal(observed.init.method, 'POST');
  assert.equal(observed.init.redirect, 'error');
  assert.equal(observed.init.credentials, 'omit');
  assert.equal(observed.init.headers['x-cfs-recipient'], 'cfscord');
  assert.equal(JSON.parse(observed.init.body).object_ids[0], objectId);
  assert.equal(verify(null, Buffer.from(canonical('request', observed.init.headers['x-cfs-timestamp'], observed.init.headers['x-cfs-request-id'], observed.init.body)), createPublicKey(websiteKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString()), Buffer.from(observed.init.headers['x-cfs-signature'], 'base64url')), true);
});

test('rejects invalid signatures, mismatched IDs, unsupported states, and unexpected responses', async () => {
  await assert.rejects(fetchCFScordRestoreFences([objectId], { env, fetchImpl: fetchResponse({ badSignature: true }), nowMs: now }), /RESPONSE_AUTH_INVALID/);
  await assert.rejects(fetchCFScordRestoreFences([objectId], { env, fetchImpl: fetchResponse({ fences: [{ object_id: 'd'.repeat(64), aggregate_type: 'account', object_version: 6, terminal: false, status: 'active' }] }), nowMs: now }), /RESPONSE_INVALID/);
  await assert.rejects(fetchCFScordRestoreFences([objectId], { env, fetchImpl: fetchResponse({ status: 503 }), nowMs: now }), /REMOTE_UNAVAILABLE/);
  const hanging = async (_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
  await assert.rejects(fetchCFScordRestoreFences([objectId], { env, fetchImpl: hanging, nowMs: now, timeoutMs: 100 }), /TIMEOUT/);
});

test('empty reconcile input performs no remote request', async () => {
  let called = false;
  assert.deepEqual(await fetchCFScordRestoreFences([], { env, nowMs: now, fetchImpl: async () => { called = true; } }), []);
  assert.equal(called, false);
  assert.match(randomUUID(), /^[0-9a-f-]{36}$/i);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const schemaPath = new URL('./identity-grant-v0.1.schema.json', import.meta.url);
const schema = JSON.parse(await readFile(schemaPath, 'utf8'));
const allowedProducts = new Set(schema.properties.product_id.enum);
const required = new Set(schema.required);
const allowed = new Set(Object.keys(schema.properties));
const maxLifetimeMs = 5 * 60 * 1000;
const subjectPattern = /^[A-Za-z0-9_-]{16,128}$/;
const permissionPattern = /^[a-z][a-z0-9_-]{0,31}:[a-z][a-z0-9:_-]{0,63}$/;
const opaqueIdPattern = /^[A-Za-z0-9_-]{16,128}$/;
const grantIdPattern = /^[A-Za-z0-9_-]{22,128}$/;

function validateGrant(value, expectedProduct, now = Date.now()) {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['grant must be an object'];
  for (const key of required) if (!Object.hasOwn(value, key)) errors.push(`missing:${key}`);
  for (const key of Object.keys(value)) if (!allowed.has(key)) errors.push(`unknown:${key}`);
  if (value.contract_version !== '0.1') errors.push('contract_version');
  if (typeof value.issuer !== 'string' || value.issuer.length > 255 || !/^https:\/\//.test(value.issuer)) errors.push('issuer');
  if (typeof value.subject_id !== 'string' || !subjectPattern.test(value.subject_id)) errors.push('subject_id');
  if (!allowedProducts.has(value.product_id) || value.product_id !== expectedProduct) errors.push('product_id');
  if (!Array.isArray(value.permissions) || value.permissions.length < 1 || value.permissions.length > 32 || new Set(value.permissions).size !== value.permissions.length || value.permissions.some(scope => typeof scope !== 'string' || !permissionPattern.test(scope))) errors.push('permissions');
  if (typeof value.grant_id !== 'string' || !grantIdPattern.test(value.grant_id)) errors.push('grant_id');
  if (typeof value.request_id !== 'string' || !opaqueIdPattern.test(value.request_id)) errors.push('request_id');
  const issued = typeof value.issued_at === 'string' ? Date.parse(value.issued_at) : NaN;
  const expires = typeof value.expires_at === 'string' ? Date.parse(value.expires_at) : NaN;
  if (!Number.isFinite(issued)) errors.push('issued_at');
  if (!Number.isFinite(expires)) errors.push('expires_at');
  if (Number.isFinite(issued) && Number.isFinite(expires)) {
    if (issued > now + 30_000) errors.push('issued_at_in_future');
    if (expires <= now || expires <= issued) errors.push('expired_or_nonpositive_lifetime');
    if (expires - issued > maxLifetimeMs) errors.push('lifetime_exceeds_5_minutes');
  }
  return errors;
}

const fixedNow = Date.parse('2026-12-29T12:00:00.000Z');
const validGrant = {
  contract_version: '0.1',
  issuer: 'https://identity.example.invalid',
  subject_id: 'synthetic_subject_00001',
  product_id: 'cfscord',
  permissions: ['profile:read', 'media:read'],
  issued_at: '2026-12-29T12:00:00.000Z',
  expires_at: '2026-12-29T12:04:00.000Z',
  grant_id: 'synthetic_grant_000000000001',
  request_id: 'synthetic_request_00000001'
};

test('identity grant accepts only a short-lived, product-bound synthetic shape', () => {
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(validateGrant(validGrant, 'cfscord', fixedNow), []);
});

test('identity grant rejects wrong product, expired grants, long lifetime and unknown fields', () => {
  assert.ok(validateGrant(validGrant, 'website', fixedNow).includes('product_id'));
  assert.ok(validateGrant({ ...validGrant, expires_at: '2026-12-29T11:59:59.000Z' }, 'cfscord', fixedNow).includes('expired_or_nonpositive_lifetime'));
  assert.ok(validateGrant({ ...validGrant, expires_at: '2026-12-29T12:05:01.000Z' }, 'cfscord', fixedNow).includes('lifetime_exceeds_5_minutes'));
  assert.ok(validateGrant({ ...validGrant, email: 'creator@example.test' }, 'cfscord', fixedNow).includes('unknown:email'));
  assert.ok(validateGrant({ ...validGrant, session_secret: 'synthetic-only' }, 'cfscord', fixedNow).includes('unknown:session_secret'));
});

test('identity grant rejects empty, duplicate or unscoped permissions', () => {
  assert.ok(validateGrant({ ...validGrant, permissions: [] }, 'cfscord', fixedNow).includes('permissions'));
  assert.ok(validateGrant({ ...validGrant, permissions: ['profile:read', 'profile:read'] }, 'cfscord', fixedNow).includes('permissions'));
  assert.ok(validateGrant({ ...validGrant, permissions: ['admin'] }, 'cfscord', fixedNow).includes('permissions'));
});

test('fixture remains synthetic and does not embed deployable issuer configuration', async () => {
  const serialized = JSON.stringify(validGrant);
  assert.match(serialized, /example\.invalid/);
  assert.equal(validGrant.product_id, 'cfscord');
  assert.equal(fileURLToPath(schemaPath).endsWith('identity-grant-v0.1.schema.json'), true);
});

console.log(`identity grant contract v${schema.properties.contract_version.const}: ${required.size} required fields, ${allowedProducts.size} allowed products, max lifetime ${maxLifetimeMs / 1000}s`);

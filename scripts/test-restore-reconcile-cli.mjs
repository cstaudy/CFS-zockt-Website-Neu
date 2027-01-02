import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const script = fileURLToPath(new URL('./reconcile-restored-ecosystem-links.mjs', import.meta.url));
const base = { ...process.env, CFS_ECOSYSTEM_RUNTIME: 'local', CFS_ECOSYSTEM_RESTORE_RECONCILIATION: 'local',
  CFS_ECOSYSTEM_RESTORE_SAFE_MODE: 'true', CFS_ECOSYSTEM_RESTORE_RECONCILE_CONFIRM: 'local',
  CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL: 'http://127.0.0.1:3219/api/ecosystem/restore-fences/v1/query',
  CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_KEY: 'a'.repeat(64), DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/restore_test' };

test('local reconciliation rejects production and external database targets before connecting', () => {
  for (const override of [
    { NODE_ENV: 'production' },
    { RENDER: 'true' },
    { DATABASE_URL: 'postgresql://secret@remote.example/production' },
    { CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL: 'https://remote.example/api/ecosystem/restore-fences/v1/query' },
    { CFS_ECOSYSTEM_RESTORE_SAFE_MODE: 'false' },
    { CFS_ECOSYSTEM_RESTORE_RECONCILE_CONFIRM: '' },
  ]) {
    const result = spawnSync(process.execPath, [script], { env: { ...base, ...override }, encoding: 'utf8', timeout: 5000 });
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stderr, /secret|remote\.example|production/i);
    assert.match(result.stderr, /"ok":false/);
  }
});

import { getPool, closeDatabase } from '../src/db.js';
import { reconcileRestoredWebsiteLinksFromCFScord, restoreFenceClientEnabled } from '../src/ecosystem-restore-fence-client.js';

const isLoopback = host => ['localhost', '127.0.0.1', '[::1]'].includes(String(host).toLowerCase());

function assertLocalRestoreTarget(env) {
  if (!restoreFenceClientEnabled(env) || env.CFS_ECOSYSTEM_RESTORE_RECONCILE_CONFIRM !== 'local') {
    throw new Error('RESTORE_RECONCILIATION_REQUIRES_LOCAL_CONFIRMATION');
  }
  if (env.RENDER || env.NODE_ENV === 'production' || !env.DATABASE_URL) throw new Error('RESTORE_RECONCILIATION_TARGET_NOT_LOCAL');
  const database = new URL(env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(database.protocol) || !isLoopback(database.hostname)) {
    throw new Error('RESTORE_RECONCILIATION_DATABASE_MUST_BE_LOOPBACK');
  }
  const endpoint = new URL(env.CFS_ECOSYSTEM_CFSCORD_RESTORE_FENCE_URL || '');
  if (endpoint.protocol !== 'http:' || !isLoopback(endpoint.hostname) || endpoint.pathname !== '/api/ecosystem/restore-fences/v1/query') {
    throw new Error('RESTORE_RECONCILIATION_CFSCORD_MUST_BE_LOOPBACK');
  }
}

async function main() {
  assertLocalRestoreTarget(process.env);
  const pool = getPool();
  if (!pool) throw new Error('RESTORE_RECONCILIATION_DATABASE_NOT_CONFIGURED');
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query("select pg_advisory_xact_lock(hashtext('cfs_restore_fence_reconciliation_v1'))");
    const result = await reconcileRestoredWebsiteLinksFromCFScord(client);
    if (!result.ok) {
      await client.query('rollback');
      throw new Error(result.error || result.remote_error || 'RESTORE_RECONCILIATION_FAILED');
    }
    await client.query('commit');
    // Deliberately omit account IDs, object IDs, payloads, and endpoint credentials.
    console.log(JSON.stringify({ ok: true, checked: result.checked, preserved: result.preserved, revoked: result.revoked, safe_mode_remains_enabled: result.safe_mode_remains_enabled }));
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
    await closeDatabase();
  }
}

main().catch(error => {
  console.error(JSON.stringify({ ok: false, code: /^[A-Z0-9_]{1,80}$/.test(String(error?.message || '')) ? error.message : 'RESTORE_RECONCILIATION_FAILED' }));
  process.exitCode = 1;
});

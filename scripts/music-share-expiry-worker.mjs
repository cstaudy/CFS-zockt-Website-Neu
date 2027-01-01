import { getPool } from '../src/db.js';
import { expireMusicSharesInBatch } from '../src/ecosystem-media.js';

const env = process.env;
if (env.CFS_ECOSYSTEM_RUNTIME !== 'local' || env.CFS_ECOSYSTEM_EVENTS_ENABLED !== 'local'
    || env.CFS_ECOSYSTEM_MEDIA_ENABLED !== 'local' || env.NODE_ENV === 'production' || env.RENDER) {
  throw new Error('Local music-share expiry worker is disabled or not configured.');
}
const pool = getPool();
if (!pool) throw new Error('Local music-share expiry worker requires a configured database.');
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopping = true; });
while (!stopping) {
  try { await expireMusicSharesInBatch(pool, { limit: 50, env }); }
  catch { /* Leave grants fail-closed by expires_at; retry on the next bounded pass. */ }
  if (!stopping) await new Promise(resolve => setTimeout(resolve, 30_000));
}
await pool.end();

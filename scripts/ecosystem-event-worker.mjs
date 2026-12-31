import { getPool } from '../src/db.js';
import { processWebsiteEventBatch, websiteEventWorkerConfig } from '../src/ecosystem-event-outbox.js';

const config = websiteEventWorkerConfig();
if (!config) throw new Error('Local ecosystem event worker is disabled or not configured.');
const pool = getPool();
let stopping = false;
let active = false;
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => { stopping = true; });

while (!stopping) {
  active = true;
  try { await processWebsiteEventBatch(pool, { config, workerId: `website-event-${process.pid}`, limit: 10, maxAttempts: 6, leaseSeconds: 30 }); }
  catch { /* do not print event payloads or DB details; unacknowledged rows remain retryable */ }
  active = false;
  if (!stopping) await new Promise(resolve => setTimeout(resolve, 500));
}
const stopAt = Date.now() + 5_000;
while (active && Date.now() < stopAt) await new Promise(resolve => setTimeout(resolve, 50));
await pool.end();

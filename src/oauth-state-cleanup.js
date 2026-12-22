import { cleanupYouTubeTransactions } from "./youtube-oauth-transactions.js";

const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;
const MAX_ROWS_PER_RUN = 500;

export function oauthStateCleanupEnabled(env = process.env) {
  return Boolean(env?.DATABASE_URL) && env?.OAUTH_STATE_CLEANUP_ENABLED === "true";
}

const CLEANUP_SQL = `
  with expired as (
    select id
    from oauth_states
    where expires_at <= now()
    order by expires_at
    limit $1
  )
  delete from oauth_states as state
  using expired
  where state.id = expired.id
`;

export async function cleanupExpiredOAuthStates(pool, { batchSize = MAX_ROWS_PER_RUN } = {}) {
  if (!pool || typeof pool.query !== "function") return { deleted: 0, skipped: true };
  const limit = Math.max(1, Math.min(MAX_ROWS_PER_RUN, Math.floor(Number(batchSize) || MAX_ROWS_PER_RUN)));
  const result = await pool.query(CLEANUP_SQL, [limit]);
  return { deleted: Number(result.rowCount) || 0, skipped: false };
}

export function startOAuthStateCleanup({
  poolProvider,
  intervalMs = DEFAULT_INTERVAL_MS,
  setIntervalFn = setInterval,
  logger = console
} = {}) {
  if (typeof poolProvider !== "function") throw new Error("OAUTH_STATE_CLEANUP_POOL_PROVIDER_REQUIRED");
  const interval = Math.max(60_000, Math.floor(Number(intervalMs) || DEFAULT_INTERVAL_MS));
  const timer = setIntervalFn(async () => {
    try {
      const pool = poolProvider();
      if (!pool) return;
      await cleanupExpiredOAuthStates(pool);
      await cleanupYouTubeTransactions(pool);
    } catch (error) {
      logger.warn?.("oauth_state_cleanup_failed", { code: error?.code || "CLEANUP_FAILED" });
    }
  }, interval);
  timer?.unref?.();
  return timer;
}

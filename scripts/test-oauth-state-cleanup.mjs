import assert from "node:assert/strict";
import { cleanupExpiredOAuthStates, oauthStateCleanupEnabled, startOAuthStateCleanup } from "../src/oauth-state-cleanup.js";

assert.equal(oauthStateCleanupEnabled({ DATABASE_URL: "postgres://staging", OAUTH_STATE_CLEANUP_ENABLED: "true" }), true);
assert.equal(oauthStateCleanupEnabled({ DATABASE_URL: "postgres://staging" }), false, "cleanup must stay disabled until explicitly enabled");
assert.equal(oauthStateCleanupEnabled({ OAUTH_STATE_CLEANUP_ENABLED: "true" }), false, "cleanup requires a database URL");
assert.equal(oauthStateCleanupEnabled({ DATABASE_URL: "postgres://staging", OAUTH_STATE_CLEANUP_ENABLED: "TRUE" }), false, "cleanup requires an exact opt-in");

const calls = [];
const pool = { async query(sql, params) { calls.push({ sql, params }); return { rowCount: 7 }; } };
assert.deepEqual(await cleanupExpiredOAuthStates(pool), { deleted: 7, skipped: false });
assert.deepEqual(calls[0].params, [500]);
assert.match(calls[0].sql, /expires_at\s*<=\s*now\(\)/i);
assert.match(calls[0].sql, /order by expires_at/i);
assert.match(calls[0].sql, /limit \$1/i);
assert.doesNotMatch(calls[0].sql, /truncate|drop table|delete from oauth_states\s*;/i);

await cleanupExpiredOAuthStates(pool, { batchSize: 10_000 });
assert.deepEqual(calls[1].params, [500], "batch size must remain capped");
assert.deepEqual(await cleanupExpiredOAuthStates(null), { deleted: 0, skipped: true });

let tick;
let timerOptions;
let unrefCalled = false;
const errors = [];
startOAuthStateCleanup({
  poolProvider: () => pool,
  intervalMs: 1,
  setIntervalFn(fn, ms) { tick = fn; timerOptions = ms; return { unref() { unrefCalled = true; } }; },
  logger: { warn(...args) { errors.push(args); } }
});
assert.equal(timerOptions, 60_000, "cleanup interval must have a safe lower bound");
assert.equal(unrefCalled, true, "timer must not keep the process alive");
const beforeTick = calls.length;
await tick();
assert.equal(calls.length, beforeTick + 2, "timer tick cleans both bounded state stores");
assert.match(calls[beforeTick + 1].sql, /delete from youtube_oauth_transactions/);
assert.deepEqual(calls[beforeTick + 1].params, [500]);

let failureLogged = false;
let failureTick;
startOAuthStateCleanup({
  poolProvider: () => ({ async query() { const error = new Error("database failure"); error.code = "TEST_DB_ERROR"; throw error; } }),
  setIntervalFn(fn) { failureTick = fn; return { unref() {} }; },
  logger: { warn(name, details) { failureLogged = name === "oauth_state_cleanup_failed" && details.code === "TEST_DB_ERROR"; } }
});
await failureTick();
assert.equal(failureLogged, true, "failure logs only a fixed event name and error code");
assert.deepEqual(errors, []);
console.log("OAuth state cleanup tests passed (mock pool; no database connection).");

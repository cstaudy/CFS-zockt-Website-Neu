import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/tool-jobs.js", import.meta.url), "utf8");
const launcher = await readFile(new URL("../src/launcher.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/027_launcher_job_claims.sql", import.meta.url), "utf8");
assert.match(source, /claimed_by_device=\$2/);
assert.match(source, /claimed_by_device=\$6/);
assert.match(source, /claimed_by_device,created_at/);
assert.match(migration, /add column if not exists claimed_by_device uuid references launcher_devices/);
assert.match(migration, /tool_jobs_claimed_device_idx/);
assert.match(launcher, /from "\.\/launcher-auth\.js"/);
assert.doesNotMatch(launcher, /String\(req\.headers\["x-cfs-launcher-secret"\].*===/,
  "Launcher routes must use the shared constant-time bridge verifier");
assert.match(launcher, /status='active' and account_id is not null/);
assert.match(launcher, /status='pending' and expires_at>now\(\)/);
assert.match(launcher, /device_code=null,expires_at=null/);
assert.match(launcher, /claimed_by_device=null/);
assert.match(launcher, /await client\.query\("begin"\)/i);
assert.match(launcher, /await client\.query\("commit"\)/i);
assert.match(server, /\/api\/creator\/launcher\/devices/);
assert.match(server, /\/api\/launcher\/devices\/register/);
assert.match(server, /\/api\/launcher\/heartbeat/);
console.log("Launcher claim contract: migration 027, exact claiming-device predicates, transactional revoke and current Website-3 routes passed.");

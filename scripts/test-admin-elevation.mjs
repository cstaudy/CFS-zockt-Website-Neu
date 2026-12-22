import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { activeElevation, requireAdminMutation, sameOriginMutation } from "../src/admin-elevation.js";

const now = Date.parse("2026-11-30T12:00:00.000Z");
const request = headers => ({ headers: { host: "cfs.example.test", cookie: "cfs_session=test-session", ...headers }, socket: { encrypted: false } });
const admin = { id: "admin-1", admin: true, role: "admin" };

assert.equal(sameOriginMutation(request({ origin: "http://cfs.example.test" })), true);
assert.equal(sameOriginMutation(request({ origin: "https://evil.example" })), false);
assert.equal(sameOriginMutation(request({})), false, "Origin-less admin mutations must fail closed");
assert.equal(sameOriginMutation(request({ referer: "http://cfs.example.test/pages/admin-creators.html" })), true);

assert.equal(activeElevation({ expires_at: "2026-11-30T12:01:00.000Z" }, now), true);
assert.equal(activeElevation({ expires_at: "2026-11-30T11:59:00.000Z" }, now), false);
assert.equal(activeElevation({ expires_at: "2026-11-30T12:01:00.000Z", revoked_at: now }, now), false);

const expiredPool = { async query(sql) { return sql.startsWith("select") ? { rows: [{ expires_at: "2026-11-30T11:59:00.000Z", revoked_at: null }] } : { rows: [] }; } };
const expired = await requireAdminMutation(request({ origin: "http://cfs.example.test" }), { admin, pool: expiredPool, now });
assert.equal(expired.error, "ADMIN_REAUTH_REQUIRED");
assert.equal(expired.code, "admin_reauth_required");

const foreignOrigin = await requireAdminMutation(request({ origin: "https://evil.example" }), { admin, pool: expiredPool, now });
assert.equal(foreignOrigin.error, "CSRF_ORIGIN_REQUIRED");

const activePool = { calls: [], async query(sql) { this.calls.push(sql); return sql.startsWith("select") ? { rows: [{ expires_at: "2026-11-30T12:01:00.000Z", revoked_at: null }] } : { rows: [] }; } };
const active = await requireAdminMutation(request({ origin: "http://cfs.example.test" }), { admin, pool: activePool, now });
assert.equal(active.id, "admin-1");
assert.equal(active.pool, activePool);
assert.equal(activePool.calls.length, 2, "Active elevation must refresh last-used metadata");

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const beta = await readFile(new URL("../src/admin-beta.js", import.meta.url), "utf8");
const catalog = await readFile(new URL("../src/admin-catalog.js", import.meta.url), "utf8");
const support = await readFile(new URL("../src/support.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/035_admin_elevation.sql", import.meta.url), "utf8");
assert.match(server, /grantAdminElevation/);
assert.match(server, /admin_reauth_required/);
assert.match(beta, /requireAdminMutation/);
assert.match(catalog, /requireAdminMutation/);
assert.match(support, /requireAdminMutation/);
assert.match(migration, /admin_elevations/);
console.log("Admin elevation: same-origin CSRF boundary, session binding, expiry, revocation and protected write contracts passed.");

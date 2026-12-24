import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { migrationFiles } from "../src/migrations.js";

assert(migrationFiles.includes("046_creator_invitations.sql"));
const sql = await readFile(new URL("../migrations/046_creator_invitations.sql", import.meta.url), "utf8");
assert.match(sql, /token_hash text not null unique/);
assert.match(sql, /creator_invite_only boolean not null default false/);
const adminHtml = await readFile(new URL("../pages/admin.html", import.meta.url), "utf8");
const adminUi = await readFile(new URL("../assets/js/creator-invitation-admin.js", import.meta.url), "utf8");
assert(adminHtml.indexOf('id="creator-invite-panel"') >= 0);
assert(adminHtml.indexOf('id="creator-invite-panel"') < adminHtml.indexOf('id="r15-owner-console"'),
  "invitation controls must not depend on the unrelated desktop availability panel");
assert.match(adminUi, /\/api\/admin\/creator-suite\/elevation/);
assert.match(adminUi, /\/api\/admin\/owner-beta\/invitation-gate/);
const target = process.env.CFS_INVITATION_TEST_DATABASE_URL;
if (!target) {
  console.log("Creator invitation schema contract passed; PostgreSQL test requires an isolated opt-in database.");
  process.exit(0);
}
const url = new URL(target);
assert(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
assert(/^\/cfs_invite_test_[a-z0-9_]+$/.test(url.pathname));
process.env.DATABASE_URL = target;
process.env.DATABASE_SSL = "false";
process.env.NODE_ENV = "test";
process.env.CFS_CI_DATABASE_ACCEPTANCE = "yes";
process.env.CFS_CI_ADMIN_EMAILS = "synthetic-admin@example.test";
process.env.APP_BASE_URL = "http://127.0.0.1:12345";
process.env.RESEND_API_KEY = "synthetic-test-only";
process.env.MAIL_FROM = "synthetic@example.test";
const { getPool, closeDatabase } = await import("../src/db.js");
const { applyMigrations } = await import("../src/migration-runner.js");
const { loadMigrationSql } = await import("../src/migrations.js");
const { acceptCreatorInvitation, issueCreatorInvitation } = await import("../src/creator-invitations.js");
const { login, currentAccount, sessionCookieName, register } = await import("../src/auth.js");
const { grantAdminElevation } = await import("../src/admin-elevation.js");
const pool = getPool();
try {
  assert.equal((await pool.query("select count(*)::int as n from information_schema.tables where table_schema='public'")).rows[0].n, 0,
    "Use a completely empty disposable database");
  const migration = await pool.connect();
  try { await applyMigrations(migration, migrationFiles, loadMigrationSql); }
  finally { migration.release(); }
  const cohort = (await pool.query("insert into beta_cohorts(name,status,feature_key) values('Synthetic','active','website3:pilot:5') returning id")).rows[0].id;
  const adminPassword = "synthetic-admin-password-2026";
  const admin = await register({ email: "synthetic-admin@example.test", password: adminPassword, display_name: "Synthetic Admin" });
  await pool.query("update accounts set role='admin',email_verified_at=now() where id=$1", [admin.account.id]);
  const adminSession = await login({ email: "synthetic-admin@example.test", password: adminPassword });
  const adminReq = { headers: { origin: process.env.APP_BASE_URL, cookie: `${sessionCookieName()}=${adminSession.token}` } };
  assert.equal((await grantAdminElevation(adminReq, { password: adminPassword })).active, true);
  const invitation = { email: "synthetic@example.test", cohort_id: cohort };
  assert.equal((await issueCreatorInvitation(adminReq, invitation)).error, "BETA_INVITATIONS_DISABLED");
  await pool.query("insert into audit_events(event_name,metadata) values('beta_invitation_gate','{\"approved\":true}')");
  let token = "";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    const payload = JSON.parse(options.body);
    assert.deepEqual(payload.to, [invitation.email]);
    token = /token=([A-Za-z0-9_-]{43})/.exec(payload.html)?.[1] || "";
    return new Response("{}", { status: 200 });
  };
  try { assert.equal((await issueCreatorInvitation(adminReq, invitation)).sent, true); }
  finally { globalThis.fetch = originalFetch; }
  assert.equal(token.length, 43);
  const stored = (await pool.query("select token_hash from creator_invitations where email=$1", [invitation.email])).rows[0];
  assert.equal(stored.token_hash, createHash("sha256").update(token).digest("hex"));
  const body = { token, display_name: "Synthetic Creator", password: "synthetic-test-password-2026",
    terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true };
  assert.equal((await acceptCreatorInvitation({ ...body, terms_accepted: false }, pool)).error, "LEGAL_ACCEPTANCE_REQUIRED");
  assert.equal((await acceptCreatorInvitation({ ...body, token: "invalid" }, pool)).error, "INVITATION_INVALID_OR_EXPIRED");
  assert.equal((await acceptCreatorInvitation(body, pool)).ok, true);
  assert.equal((await acceptCreatorInvitation(body, pool)).error, "INVITATION_INVALID_OR_EXPIRED");
  const session = await login({ email: "synthetic@example.test", password: body.password });
  assert(session.token);
  const req = { headers: { cookie: `${sessionCookieName()}=${session.token}` } };
  assert(await currentAccount(req));
  await pool.query("update beta_cohort_members set status='revoked' where cohort_id=$1", [cohort]);
  assert.equal(await currentAccount(req), null);
  assert.equal((await login({ email: "synthetic@example.test", password: body.password })).error, "INVALID_CREDENTIALS");
  console.log("Creator invitation PostgreSQL acceptance passed: legal checks, single use, account verification and revocation.");
} finally { await closeDatabase(); }

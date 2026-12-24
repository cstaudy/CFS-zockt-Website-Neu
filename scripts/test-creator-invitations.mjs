import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { migrationFiles } from "../src/migrations.js";

assert(migrationFiles.includes("046_creator_invitations.sql"));
assert(migrationFiles.includes("047_creator_invitation_management.sql"));
const sql = await readFile(new URL("../migrations/046_creator_invitations.sql", import.meta.url), "utf8");
assert.match(sql, /token_hash text not null unique/);
assert.match(sql, /creator_invite_only boolean not null default false/);
const managementSql = await readFile(new URL("../migrations/047_creator_invitation_management.sql", import.meta.url), "utf8");
assert.match(managementSql, /alter column cohort_id drop not null/);
assert.match(managementSql, /create table if not exists creator_access_grants/);
const adminHtml = await readFile(new URL("../pages/admin.html", import.meta.url), "utf8");
const adminCreatorsHtml = await readFile(new URL("../pages/admin-creators.html", import.meta.url), "utf8");
const adminUi = await readFile(new URL("../assets/js/creator-invitation-admin.js", import.meta.url), "utf8");
const adminCss = await readFile(new URL("../assets/css/creator-invitation-admin.css", import.meta.url), "utf8");
assert(adminHtml.indexOf('id="creator-invite-panel"') >= 0);
assert(adminHtml.indexOf('id="creator-invite-panel"') < adminHtml.indexOf('id="r15-owner-console"'),
  "invitation controls must not depend on the unrelated desktop availability panel");
assert.match(adminHtml, /id="creator-invite-bulk-form"/);
assert.match(adminHtml, /id="creator-invite-overview-title"/);
assert.match(adminHtml, /id="creator-invite-filter"/);
assert.match(adminHtml, /id="creator-invite-confirm"/);
assert.match(adminHtml, /<th>Zugang<\/th>/);
assert.match(adminCreatorsHtml, /href="\/pages\/admin\.html#creator-invite-panel"/,
  "invitation management must be a first-screen admin shortcut");
assert.doesNotMatch(adminCreatorsHtml, /id="adminControlCenterPanel" open|id="adminCreatorsPanel" open/,
  "large admin workspaces must stay collapsed until requested");
assert.match(adminCreatorsHtml, /<details class="admin-more-areas">[\s\S]*Weitere Admin-Bereiche/);
assert.match(adminUi, /location\.hash === "#creator-invite-panel"/,
  "invitation deep link scrolls after its admin-only panel is loaded");
assert.match(adminCss, /\.cfs-invitation-admin\{[^}]*grid-column:1\/\-/);
assert.match(adminCss, /\.cfs-invitation-admin\{[^}]*width:100%/);
assert.match(adminCss, /\.cfs-invitation-admin \.cfs-form-required/);
assert.match(adminCss, /@media\(max-width:540px\)/);
assert.match(adminUi, /\/api\/admin\/creator-suite\/elevation/);
assert.match(adminUi, /\/api\/admin\/owner-beta\/invitation-gate/);
assert.match(adminUi, /\/api\/admin\/creator-invitations\/bulk/);
assert.match(adminUi, /data-invitation-action="resend"/);
assert.match(adminUi, /Noch nicht freigegeben/);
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
const { acceptCreatorInvitation, issueCreatorInvitation, issueCreatorInvitationsBulk, listCreatorInvitationAdmin, resendCreatorInvitation, revokeCreatorInvitation, updateCreatorAccess } = await import("../src/creator-invitations.js");
const { updateReleaseCohort } = await import("../src/admin-beta.js");
const { login, currentAccount, sessionCookieName, register } = await import("../src/auth.js");
const { grantAdminElevation } = await import("../src/admin-elevation.js");
const pool = getPool();
let originalFetch;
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
  const tokens = new Map();
  originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    const payload = JSON.parse(options.body);
    const recipient = payload.to[0];
    const token = /token=([A-Za-z0-9_-]{43})/.exec(payload.html)?.[1] || "";
    tokens.set(recipient, token);
    return new Response("{}", { status: 200 });
  };
  assert.equal((await issueCreatorInvitation(adminReq, invitation)).sent, true);
  let token = tokens.get(invitation.email);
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
  const groupPause = await updateReleaseCohort(adminReq, cohort, { status: "paused" });
  assert.equal(groupPause.cohort.status, "paused");
  assert.equal((await issueCreatorInvitation(adminReq, { email: "paused-group@example.test", cohort_id: cohort })).error, "BETA_COHORT_INACTIVE");
  assert.equal((await updateReleaseCohort(adminReq, cohort, { status: "active" })).cohort.status, "active");

  const noGroupEmail = "synthetic-individual@example.test";
  assert.equal((await issueCreatorInvitation(adminReq, { email: noGroupEmail })).sent, true);
  const firstNoGroupToken = tokens.get(noGroupEmail);
  let noGroupInvite = (await pool.query("select id,cohort_id from creator_invitations where email=$1 and revoked_at is null order by created_at desc limit 1", [noGroupEmail])).rows[0];
  assert.equal(noGroupInvite.cohort_id, null);
  const resent = await resendCreatorInvitation(adminReq, noGroupInvite.id);
  assert.equal(resent.sent, true);
  const noGroupToken = tokens.get(noGroupEmail);
  assert.notEqual(firstNoGroupToken, noGroupToken, "resending issues a fresh one-use link");
  assert.equal((await acceptCreatorInvitation({ token: firstNoGroupToken, terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true,
    display_name: "Synthetic Individual", password: "synthetic-test-password-2026" }, pool)).error, "INVITATION_INVALID_OR_EXPIRED", "resending revokes the previous link");
  noGroupInvite = (await pool.query("select id,cohort_id,revoked_at from creator_invitations where email=$1 order by created_at desc limit 1", [noGroupEmail])).rows[0];
  assert.equal(noGroupInvite.cohort_id, null);
  assert.equal(noGroupInvite.revoked_at, null);
  const noGroupAccepted = await acceptCreatorInvitation({ token: noGroupToken, display_name: "Synthetic Individual", password: "synthetic-test-password-2026",
    terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true }, pool);
  assert.equal(noGroupAccepted.ok, true);
  const individualLogin = await login({ email: noGroupEmail, password: "synthetic-test-password-2026" });
  const individualReq = { headers: { cookie: `${sessionCookieName()}=${individualLogin.token}` } };
  assert(await currentAccount(individualReq), "an invitation without cohort grants bounded direct access");
  await updateCreatorAccess(adminReq, individualLogin.account.id, { status: "suspended" });
  assert.equal(await currentAccount(individualReq), null, "individual suspension blocks existing sessions");
  assert.equal((await listCreatorInvitationAdmin(adminReq)).invitations.find(row => row.email === noGroupEmail && row.status === "accepted")?.access_status, "suspended");
  await updateCreatorAccess(adminReq, individualLogin.account.id, { status: "active", days: 1 });
  assert(await currentAccount(individualReq), "admin can restore a bounded individual grant");
  await pool.query("update creator_access_grants set expires_at=now()-interval '1 second' where account_id=$1", [individualLogin.account.id]);
  assert.equal(await currentAccount(individualReq), null, "expired individual access is blocked");

  const batch = await issueCreatorInvitationsBulk(adminReq, { emails: ["synthetic-batch1@example.test", "synthetic-batch2@example.test", "synthetic-batch1@example.test"] });
  assert.equal(batch.sent, 2, "bulk invitation deduplicates addresses and issues individual messages");
  const batchRows = (await pool.query("select id,email,cohort_id from creator_invitations where email like 'synthetic-batch%' and revoked_at is null")).rows;
  assert.equal(batchRows.length, 2);
  assert(batchRows.every(row => row.cohort_id === null));
  const list = await listCreatorInvitationAdmin(adminReq);
  assert(list.invitations.some(row => row.email === noGroupEmail && row.status === "accepted" && row.access_status === "inactive"));
  assert(list.access_grants.some(row => row.email === noGroupEmail && row.status === "active"));
  assert.equal(list.invitation_gate.approved, true);
  assert.equal((await revokeCreatorInvitation(adminReq, batchRows[0].id)).revoked, true);
  assert.equal((await pool.query("select revoked_at from creator_invitations where id=$1", [batchRows[0].id])).rows[0].revoked_at === null, false);
  assert.equal((await acceptCreatorInvitation({ token: tokens.get(batchRows[0].email), terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true,
    display_name: "Synthetic Revoked", password: "synthetic-test-password-2026" }, pool)).error, "INVITATION_INVALID_OR_EXPIRED", "revoked invitation tokens cannot be used");
  console.log("Creator invitations PostgreSQL acceptance passed: optional cohort, bulk deduplication, resend, one-use links, group state, expiry, suspension and access restore.");
} finally { if (originalFetch) globalThis.fetch = originalFetch; await closeDatabase(); }

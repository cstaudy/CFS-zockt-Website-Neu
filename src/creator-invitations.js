import { createHash, randomBytes } from "node:crypto";
import { getPool } from "./db.js";
import { register } from "./auth.js";
import { requireAdminMutation } from "./admin-elevation.js";
import { requireAdmin } from "./projects.js";
import { mailStatus, sendCreatorInvitation } from "./mail.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hash = token => createHash("sha256").update(token).digest("hex");
const emailOf = value => String(value || "").trim().toLowerCase();
const validEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const failure = (error, status) => ({ error, status });
const rollback = async client => { try { await client.query("rollback"); } catch {} };

// An administrator can issue a single invitation with an optional cohort.
export async function issueCreatorInvitation(req, body) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const email = emailOf(body?.email), cohort = String(body?.cohort_id || "").trim() || null;
  if (!validEmail(email) || (cohort && !uuid.test(cohort))) return failure("INVALID_INVITATION", 400);
  if (!mailStatus().email_verification_available) return failure("MAIL_NOT_CONFIGURED", 503);
  const pool = admin.pool || getPool(), client = await pool.connect();
  const token = randomBytes(32).toString("base64url");
  let id;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`creator-invite:${email}`]);
    const gate = (await client.query("select metadata from audit_events where event_name='beta_invitation_gate' order by created_at desc,id desc limit 1")).rows[0];
    if (gate?.metadata?.approved !== true) { await rollback(client); return failure("BETA_INVITATIONS_DISABLED", 403); }
    if (cohort) {
      const active = await client.query("select id from beta_cohorts where id=$1 and status='active' and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) for share", [cohort]);
      if (!active.rowCount) { await rollback(client); return failure("BETA_COHORT_INACTIVE", 409); }
    }
    const recent = await client.query("select count(*)::int as n from creator_invitations where email=$1 and created_at>now()-interval '1 hour'", [email]);
    if (recent.rows[0].n >= 3) { await rollback(client); return failure("INVITATION_RATE_LIMITED", 429); }
    const existing = await client.query("select 1 from accounts where lower(email)=$1", [email]);
    if (existing.rowCount) { await rollback(client); return failure("USE_EXISTING_ACCOUNT_APPROVAL", 409); }
    await client.query("update creator_invitations set revoked_at=now() where email=$1 and used_at is null and revoked_at is null", [email]);
    id = (await client.query("insert into creator_invitations(email,cohort_id,token_hash,created_by,expires_at) values($1,$2,$3,$4,now()+interval '24 hours') returning id", [email, cohort, hash(token), admin.id])).rows[0].id;
    await client.query("insert into audit_events(account_id,event_name,metadata) values($1,'creator_invitation_issued',$2::jsonb)", [admin.id, JSON.stringify({ invitation_id: id, cohort_id: cohort })]);
    await client.query("commit");
  } catch (error) { await rollback(client); throw error; }
  finally { client.release(); }
  const sent = await sendCreatorInvitation({ to: email, token });
  if (!sent.ok) {
    await pool.query("update creator_invitations set revoked_at=now() where id=$1 and used_at is null", [id]);
    return failure(sent.error, sent.status);
  }
  return { ok: true, sent: true };
}

// Possession of the emailed, single-use token verifies the invited address.
export async function acceptCreatorInvitation(body, pool = getPool()) {
  if (!pool) return failure("DATABASE_UNAVAILABLE", 503);
  const token = String(body?.token || "");
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return failure("INVITATION_INVALID_OR_EXPIRED", 400);
  if (!["terms_accepted", "privacy_acknowledged", "beta_acknowledged", "age_18_confirmed"].every(k => body?.[k] === true))
    return failure("LEGAL_ACCEPTANCE_REQUIRED", 400);
  if (typeof body.password !== "string" || body.password.length > 128) return failure("INVALID_PASSWORD", 400);
  const client = await pool.connect();
  try {
    await client.query("begin");
    const gate = (await client.query("select metadata from audit_events where event_name='beta_invitation_gate' order by created_at desc,id desc limit 1")).rows[0];
    if (gate?.metadata?.approved !== true) { await rollback(client); return failure("BETA_INVITATIONS_DISABLED", 403); }
    const invite = (await client.query(`select i.id,i.email,i.cohort_id from creator_invitations i
      left join beta_cohorts c on c.id=i.cohort_id where i.token_hash=$1 and i.used_at is null
      and i.revoked_at is null and i.expires_at>now()
      and (i.cohort_id is null or (c.status='active' and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now())))
      for update of i`, [hash(token)])).rows[0];
    if (!invite) { await rollback(client); return failure("INVITATION_INVALID_OR_EXPIRED", 400); }
    const result = await register({ email: invite.email, password: body.password, display_name: body.display_name }, client);
    if (result.error) { await rollback(client); return result; }
    const accountId = result.account.id;
    await client.query("update accounts set email_verified_at=now(),creator_invite_only=true,updated_at=now() where id=$1", [accountId]);
    if (invite.cohort_id) {
      await client.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')", [invite.cohort_id, accountId]);
    } else {
      await client.query("insert into creator_access_grants(account_id,expires_at) values($1,now()+interval '90 days') on conflict(account_id) do update set granted_by=null,expires_at=excluded.expires_at,revoked_at=null,updated_at=now()", [accountId]);
    }
    await client.query("update creator_invitations set used_at=now() where id=$1", [invite.id]);
    await client.query("insert into audit_events(account_id,event_name,metadata) values($1,'creator_invitation_accepted',$2::jsonb)", [accountId, JSON.stringify({ invitation_id: invite.id, cohort_id: invite.cohort_id })]);
    await client.query("commit");
    return { ok: true, message: "Konto erstellt. Du kannst dich jetzt anmelden." };
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
}

export async function cleanupCreatorInvitations(pool = getPool()) {
  if (!pool) return;
  // Keep the 90-day operational history. Expired bearer hashes cannot be used.
  await pool.query("delete from creator_invitations where coalesce(used_at,revoked_at,expires_at)<now()-interval '90 days'");
}

export async function listCreatorInvitationAdmin(req, query = "") {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  const pool = getPool(), q = String(query || "").trim().toLowerCase();
  try {
    const invitations = (await pool.query(`select i.id,i.email,a.display_name,c.name as cohort_name,i.created_at,i.expires_at,i.used_at,i.revoked_at,
      case when i.used_at is not null then 'accepted' when i.revoked_at is not null then 'revoked'
        when i.expires_at<=now() then 'expired' else 'pending' end as status,
      case when i.used_at is null then 'not_accepted'
        when exists(select 1 from creator_access_grants suspended where suspended.account_id=a.id and suspended.status='suspended') then 'suspended'
        when exists(select 1 from beta_cohort_members m join beta_cohorts active_cohort on active_cohort.id=m.cohort_id
          where m.account_id=a.id and m.status='active' and active_cohort.status='active'
            and (active_cohort.starts_at is null or active_cohort.starts_at<=now()) and (active_cohort.ends_at is null or active_cohort.ends_at>now())) then 'active'
        when exists(select 1 from creator_access_grants g where g.account_id=a.id and g.status='active' and g.revoked_at is null
          and (g.expires_at is null or g.expires_at>now())) then 'active'
        else 'inactive' end as access_status
      from creator_invitations i left join accounts a on lower(a.email)=lower(i.email)
      left join beta_cohorts c on c.id=i.cohort_id
      where ($1='' or lower(i.email) like $2 or lower(coalesce(a.display_name,'')) like $2 or lower(coalesce(c.name,'')) like $2)
      order by i.created_at desc limit 200`, [q, `%${q}%`])).rows;
    const grants = (await pool.query(`select g.account_id,a.display_name,a.email,g.status,g.expires_at,g.updated_at,
      coalesce((select c.name from beta_cohort_members m join beta_cohorts c on c.id=m.cohort_id
        where m.account_id=a.id and m.status='active' and c.status='active' order by c.created_at desc limit 1),'') as cohort_name
      from creator_access_grants g join accounts a on a.id=g.account_id
      where ($1='' or lower(a.email) like $2 or lower(coalesce(a.display_name,'')) like $2)
      order by g.updated_at desc limit 200`, [q, `%${q}%`])).rows;
    const cohorts = (await pool.query("select id,name,status,created_at from beta_cohorts where status<>'closed' order by created_at desc limit 100")).rows;
    const gate = (await pool.query("select metadata from audit_events where event_name='beta_invitation_gate' order by created_at desc,id desc limit 1")).rows[0];
    return { ok: true, invitations, access_grants: grants, cohorts, invitation_gate: { approved: gate?.metadata?.approved === true } };
  } catch (error) { return error?.code === "42P01" ? failure("CREATOR_INVITATION_SCHEMA_REQUIRED", 503) : failure("CREATOR_INVITATION_LIST_FAILED", 503); }
}

export async function issueCreatorInvitationsBulk(req, body = {}) {
  const entries = Array.isArray(body?.emails) ? body.emails : [];
  if (!entries.length || entries.length > 50) return failure("INVALID_INVITATION_BATCH", 400);
  const emails = [...new Set(entries.map(emailOf).filter(Boolean))];
  if (!emails.length) return failure("INVALID_INVITATION_BATCH", 400);
  const results = [];
  for (const email of emails) {
    const result = await issueCreatorInvitation(req, { email, cohort_id: body?.cohort_id || null });
    results.push({ email, ok: result.ok === true, error: result.error || null });
  }
  return { ok: results.every(item => item.ok), results, sent: results.filter(item => item.ok).length, failed: results.filter(item => !item.ok).length };
}

export async function resendCreatorInvitation(req, id) {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  if (!uuid.test(String(id || ""))) return failure("INVALID_INVITATION", 400);
  const pool = getPool();
  try {
    const row = (await pool.query("select email,cohort_id,used_at,revoked_at from creator_invitations where id=$1", [id])).rows[0];
    if (!row || row.used_at || row.revoked_at) return failure("INVITATION_NOT_RESENDABLE", 409);
    return issueCreatorInvitation(req, { email: row.email, cohort_id: row.cohort_id });
  } catch (error) { return error?.code === "42P01" ? failure("CREATOR_INVITATION_SCHEMA_REQUIRED", 503) : failure("INVITATION_RESEND_FAILED", 503); }
}

export async function revokeCreatorInvitation(req, id) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  if (!uuid.test(String(id || ""))) return failure("INVALID_INVITATION", 400);
  try {
    const row = (await (admin.pool || getPool()).query(`update creator_invitations set revoked_at=now()
      where id=$1 and used_at is null and revoked_at is null returning id,email,cohort_id`, [id])).rows[0];
    if (!row) return failure("INVITATION_NOT_OPEN", 409);
    await (admin.pool || getPool()).query("insert into audit_events(account_id,event_name,metadata) values($1,'creator_invitation_revoked',$2::jsonb)", [admin.id, JSON.stringify({ invitation_id: row.id, cohort_id: row.cohort_id })]);
    return { ok: true, revoked: true };
  } catch (error) { return error?.code === "42P01" ? failure("CREATOR_INVITATION_SCHEMA_REQUIRED", 503) : failure("INVITATION_REVOKE_FAILED", 503); }
}

export async function searchCreatorAccessAccounts(req, query = "") {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  const q = String(query || "").trim().toLowerCase();
  if (q.length < 3) return { ok: true, accounts: [] };
  try {
    const rows = (await getPool().query(`select a.id,a.email,a.display_name,a.email_verified_at,a.creator_invite_only,
      g.status as grant_status,g.expires_at
      from accounts a left join creator_access_grants g on g.account_id=a.id
      where a.role<>'admin' and a.email_verified_at is not null and (lower(a.email) like $1 or lower(coalesce(a.display_name,'')) like $1)
      order by a.created_at desc limit 25`, [`%${q}%`])).rows;
    return { ok: true, accounts: rows };
  } catch (error) { return error?.code === "42P01" ? failure("CREATOR_INVITATION_SCHEMA_REQUIRED", 503) : failure("CREATOR_ACCESS_SEARCH_FAILED", 503); }
}

export async function updateCreatorAccess(req, accountId, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  if (!uuid.test(String(accountId || ""))) return failure("INVALID_ACCOUNT", 400);
  const status = String(body?.status || "");
  if (!["active", "suspended"].includes(status)) return failure("INVALID_ACCESS_STATUS", 400);
  const days = body?.days === null || body?.days === undefined ? 90 : Number(body.days);
  if (status === "active" && (!Number.isInteger(days) || days < 1 || days > 365)) return failure("INVALID_ACCESS_DURATION", 400);
  const pool = admin.pool || getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const account = (await client.query("select id,role,email_verified_at from accounts where id=$1 for update", [accountId])).rows[0];
    if (!account || account.role === "admin" || !account.email_verified_at) { await rollback(client); return failure("CREATOR_ACCESS_ACCOUNT_NOT_ELIGIBLE", 409); }
    const expiry = status === "active" ? days : null;
    await client.query(`update accounts set creator_invite_only=true,updated_at=now() where id=$1`, [accountId]);
    await client.query(`insert into creator_access_grants(account_id,granted_by,status,expires_at,revoked_at)
      values($1,$2,$3,case when $3='active' then now()+($4::text||' days')::interval else null end,case when $3='suspended' then now() else null end)
      on conflict(account_id) do update set granted_by=excluded.granted_by,status=excluded.status,expires_at=excluded.expires_at,
      revoked_at=excluded.revoked_at,updated_at=now()`, [accountId, admin.id, status, expiry]);
    await client.query("insert into audit_events(account_id,event_name,metadata) values($1,'creator_access_changed',$2::jsonb)", [admin.id, JSON.stringify({ account_id: accountId, status, duration_days: status === "active" ? expiry : null })]);
    await client.query("commit");
    return { ok: true, account_id: accountId, status, days: status === "active" ? expiry : null };
  } catch (error) { await rollback(client); return error?.code === "42P01" ? failure("CREATOR_INVITATION_SCHEMA_REQUIRED", 503) : failure("CREATOR_ACCESS_UPDATE_FAILED", 503); }
  finally { client.release(); }
}

import { createHash, randomBytes } from "node:crypto";
import { getPool } from "./db.js";
import { register } from "./auth.js";
import { requireAdminMutation } from "./admin-elevation.js";
import { mailStatus, sendCreatorInvitation } from "./mail.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hash = token => createHash("sha256").update(token).digest("hex");
const emailOf = value => String(value || "").trim().toLowerCase();
const validEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const failure = (error, status) => ({ error, status });
const rollback = async client => { try { await client.query("rollback"); } catch {} };

// An administrator must deliberately select an active cohort and recipient.
export async function issueCreatorInvitation(req, body) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const email = emailOf(body?.email), cohort = String(body?.cohort_id || "");
  if (!validEmail(email) || !uuid.test(cohort)) return failure("INVALID_INVITATION", 400);
  if (!mailStatus().email_verification_available) return failure("MAIL_NOT_CONFIGURED", 503);
  const pool = admin.pool || getPool(), client = await pool.connect();
  const token = randomBytes(32).toString("base64url");
  let id;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`creator-invite:${email}`]);
    const gate = (await client.query("select metadata from audit_events where event_name='beta_invitation_gate' order by created_at desc,id desc limit 1")).rows[0];
    if (gate?.metadata?.approved !== true) { await rollback(client); return failure("BETA_INVITATIONS_DISABLED", 403); }
    const active = await client.query("select id from beta_cohorts where id=$1 and status='active' and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) for share", [cohort]);
    if (!active.rowCount) { await rollback(client); return failure("BETA_COHORT_INACTIVE", 409); }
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
      join beta_cohorts c on c.id=i.cohort_id where i.token_hash=$1 and i.used_at is null
      and i.revoked_at is null and i.expires_at>now() and c.status='active'
      and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now())
      for update of i for share of c`, [hash(token)])).rows[0];
    if (!invite) { await rollback(client); return failure("INVITATION_INVALID_OR_EXPIRED", 400); }
    const result = await register({ email: invite.email, password: body.password, display_name: body.display_name }, client);
    if (result.error) { await rollback(client); return result; }
    const accountId = result.account.id;
    await client.query("update accounts set email_verified_at=now(),creator_invite_only=true,updated_at=now() where id=$1", [accountId]);
    await client.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'active')", [invite.cohort_id, accountId]);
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
  await pool.query("delete from creator_invitations where expires_at<=now() or used_at is not null or revoked_at is not null");
}

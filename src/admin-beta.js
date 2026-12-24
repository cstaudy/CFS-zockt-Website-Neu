import { randomUUID } from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount, requireAdmin } from "./projects.js";
import { requireAdminMutation } from "./admin-elevation.js";
import { adminBetaTestSessions } from "./beta-test-sessions.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const stages = new Set(["pilot", "expanded"]);
const cohortStatuses = new Set(["draft", "active", "paused", "closed"]);
const memberStatuses = new Set(["invited", "active", "revoked"]);
const feedbackStatuses = new Set(["new", "reviewing", "resolved", "rejected"]);

const inboxStatusFromReport = Object.freeze({ new: "new", reviewing: "reviewing", resolved: "fixed", rejected: "closed" });
const reportStatusFromInbox = Object.freeze({ new: "new", reviewing: "reviewing", fixed: "resolved", closed: "rejected" });

export function normalizeAdminBetaFeedback(reports) {
  const feedback = (Array.isArray(reports) ? reports : []).map(report => ({
    id: String(report.id || ""),
    title: String(report.subject || "Beta-Feedback"),
    creator: { display_name: String(report.contact_email || "Creator") },
    contact_email: report.contact_email || null,
    severity: ["critical", "high"].includes(String(report.priority)) ? String(report.priority) : "normal",
    kind: "feedback",
    category: "beta",
    launcher_version: null,
    status: inboxStatusFromReport[String(report.status)] || "new",
    description: String(report.message || ""),
    repro_steps: null,
    admin_notes: String(report.admin_note || ""),
    created_at: report.created_at || null
  }));
  const open = feedback.filter(item => ["new", "reviewing"].includes(item.status));
  return {
    feedback,
    summary: {
      open_feedback: open.length,
      open_critical: open.filter(item => item.severity === "critical").length,
      open_high: open.filter(item => item.severity === "high").length,
      completed_sessions: null,
      tested_creators: null
    }
  };
}

export function adminBetaFeedbackStatusForStorage(status) {
  return reportStatusFromInbox[String(status)] || "new";
}

function schemaError(error, fallback = "BETA_SCHEMA_REQUIRED") {
  return error?.code === "42P01" ? { error: fallback, status: 503 } : null;
}

function stageFromKey(value) {
  const match = /^website3:(pilot|expanded):([0-9]{1,3})$/.exec(String(value || ""));
  return match ? { stage: match[1], target_testers: Number(match[2]) } : { stage: "pilot", target_testers: 5 };
}

function cohortView(row, members = []) {
  const meta = stageFromKey(row.feature_key);
  const active = members.filter(member => member.status === "active").length;
  const target = meta.target_testers;
  return {
    id: row.id,
    name: row.name,
    stage: meta.stage,
    target_testers: target,
    feature_key: row.feature_key,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    members,
    evaluation: {
      active_members: active,
      completed_sessions: null,
      target_testers: target,
      score: target ? Math.min(100, Math.round(active / target * 100)) : 0,
      ready: false,
      reason: "BETA_SESSION_EVIDENCE_REQUIRED"
    }
  };
}

async function admin(req) {
  const account = await requireAdmin(req);
  return account.error ? { account } : { account, pool: getPool() };
}

async function adminWrite(req) {
  const account = await requireAdminMutation(req);
  return account.error ? { account } : { account, pool: account.pool || getPool() };
}

async function cohortRows(pool) {
  const rows = (await pool.query("select id,name,feature_key,status,created_at,updated_at from beta_cohorts order by created_at desc limit 100")).rows;
  const members = (await pool.query(`select m.cohort_id,m.account_id,m.status,m.added_at,a.display_name,a.email
    from beta_cohort_members m join accounts a on a.id=m.account_id
    where m.cohort_id = any($1::uuid[]) order by m.added_at desc`, [rows.map(row => row.id)])).rows;
  return rows.map(row => cohortView(row, members.filter(member => member.cohort_id === row.id).map(member => ({
    account_id: member.account_id,
    status: member.status,
    added_at: member.added_at,
    creator: { display_name: member.display_name, email: member.email }
  }))));
}

function protocols() {
  return {
    website3: {
      key: "website3",
      label: "Website 3 · technische Beta-Abnahme",
      steps: [
        { id: "account", label: "Account und Berechtigungen", required: true },
        { id: "creator", label: "Creator-Workflows", required: true },
        { id: "providers", label: "Provider-Status und Datenschutz", required: true },
        { id: "rollback", label: "Rollback und Fehlerzustände", required: true }
      ]
    }
  };
}

async function auditRows(pool, eventName) {
  return (await pool.query("select metadata,created_at from audit_events where event_name=$1 order by created_at desc limit 50", [eventName])).rows
    .map(row => ({ ...(row.metadata || {}), created_at: row.created_at }));
}

export async function releaseOperations(req) {
  const auth = await admin(req);
  if (auth.account?.error) return auth.account;
  try {
    const cohorts = await cohortRows(auth.pool);
    const acceptances = await auditRows(auth.pool, "release_acceptance_saved");
    const decisions = await auditRows(auth.pool, "release_decision_saved");
    const sessions = await adminBetaTestSessions(req);
    const sessionCohorts = sessions.error ? new Map() : new Map((sessions.cohorts || []).map(item => [String(item.cohort_id), item]));
    const cohortItems = cohorts.map(cohort => {
      const results = sessionCohorts.get(String(cohort.id));
      return results ? { ...cohort, evaluation: { ...cohort.evaluation,
        completed_sessions: results.completed, tested_creators: results.testers,
        passed_steps: results.passed_steps, failed_or_blocked_steps: results.failed_or_blocked_steps,
        reason: "PERSISTED_BETA_SESSION_RESULTS" } } : cohort;
    });
    const latest = {};
    for (const item of acceptances) if (item.protocol && !latest[item.protocol]) latest[item.protocol] = item;
    return {
      ok: true,
      release_version: process.env.APP_VERSION || process.env.RENDER_GIT_COMMIT || "local",
      protocols: protocols(),
      acceptances: { latest },
      cohorts: { items: cohortItems },
      session_summary: sessions.error ? null : sessions.summary,
      decisions,
      go_no_go: { recommendation: "hold", score: 0, passed: 0, total: 1, checks: [{ label: "Externe und PG18-Abnahmen", ok: false, value: "offen", target: "bestätigt" }] },
      limitations: { sessions: sessions.error ? "schema_not_applied" : "persisted", invitation_delivery: "disabled", production_release: "disabled" }
    };
  } catch (error) {
    return schemaError(error) || { error: "BETA_READ_FAILED", status: 503 };
  }
}

export async function adminBetaCenter(req) {
  const release = await releaseOperations(req);
  if (release.error) return release;
  const inbox = await adminBetaFeedback(req);
  if (inbox.error) return inbox;
  const inboxView = normalizeAdminBetaFeedback(inbox.reports);
  const sessionData = await adminBetaTestSessions(req);
  const persistedSessions = sessionData.error ? null : sessionData;
  if (persistedSessions) {
    inboxView.summary.completed_sessions = persistedSessions.summary.completed;
    inboxView.summary.tested_creators = persistedSessions.summary.testers;
    const cohortResults = new Map((persistedSessions.cohorts || []).map(item => [String(item.cohort_id), item]));
    if (release.cohorts?.items) release.cohorts.items = release.cohorts.items.map(cohort => {
      const results = cohortResults.get(String(cohort.id));
      return { ...cohort, evaluation: { ...cohort.evaluation,
        completed_sessions: results?.completed ?? 0, tested_creators: results?.testers ?? 0,
        passed_steps: results?.passed_steps ?? 0, failed_or_blocked_steps: results?.failed_or_blocked_steps ?? 0,
        reason: results ? "PERSISTED_BETA_SESSION_RESULTS" : cohort.evaluation?.reason } };
    });
  }
  return {
    ...release,
    ...inboxView,
    sessions: persistedSessions?.sessions || [],
    session_summary: persistedSessions?.summary || null,
    release_candidate: {
      score: release.go_no_go?.score ?? null,
      ready: release.go_no_go?.recommendation === "go",
      checks: release.go_no_go?.checks || []
    },
    beta_center: true
  };
}

export async function createReleaseCohort(req, body) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  const stage = String(body?.stage || "pilot");
  const name = String(body?.name || "").trim();
  const target = Number(body?.target_testers);
  const status = cohortStatuses.has(String(body?.status)) ? String(body.status) : "draft";
  if (!stages.has(stage) || !name || name.length > 120 || !Number.isSafeInteger(target) || target < 1 || target > 100)
    return { error: "INVALID_BETA_COHORT", status: 400 };
  try {
    const row = (await auth.pool.query(`insert into beta_cohorts(name,status,feature_key,created_by)
      values($1,$2,$3,$4) returning id,name,feature_key,status,created_at,updated_at`, [name, status, `website3:${stage}:${target}`, auth.account.id])).rows[0];
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'beta_cohort_created',$2::jsonb)", [auth.account.id, JSON.stringify({ cohort_id: row.id, stage, target_testers: target })]);
    return { ok: true, cohort: cohortView(row, []) };
  } catch (error) {
    return schemaError(error) || { error: "BETA_COHORT_CREATE_FAILED", status: 503 };
  }
}

export async function updateReleaseCohort(req, cohortId, body = {}) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  if (!UUID.test(String(cohortId || ""))) return { error: "INVALID_BETA_COHORT", status: 400 };
  const status = String(body.status || "");
  const name = body.name === undefined ? null : String(body.name || "").trim();
  if (!cohortStatuses.has(status) || (name !== null && (!name || name.length > 120))) return { error: "INVALID_BETA_COHORT", status: 400 };
  try {
    const row = (await auth.pool.query(`update beta_cohorts set status=$2,name=coalesce($3,name),updated_at=now()
      where id=$1 returning id,name,status,created_at,updated_at`, [cohortId, status, name])).rows[0];
    if (!row) return { error: "BETA_COHORT_NOT_FOUND", status: 404 };
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'beta_cohort_updated',$2::jsonb)", [auth.account.id, JSON.stringify({ cohort_id: row.id, status: row.status })]);
    return { ok: true, cohort: row };
  } catch (error) { return schemaError(error) || { error: "BETA_COHORT_UPDATE_FAILED", status: 503 }; }
}

export async function saveCohortMember(req, cohortId, accountId, body) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  if (!UUID.test(String(cohortId)) || !UUID.test(String(accountId))) return { error: "INVALID_BETA_MEMBER", status: 400 };
  const requested = String(body?.status || "invited");
  const status = requested === "completed" ? "active" : requested === "removed" ? "revoked" : requested;
  if (!memberStatuses.has(status)) return { error: "INVALID_BETA_MEMBER_STATUS", status: 400 };
  try {
    const result = await auth.pool.query(`insert into beta_cohort_members(cohort_id,account_id,status)
      values($1,$2,$3) on conflict(cohort_id,account_id) do update set status=excluded.status`, [cohortId, accountId, status]);
    if (!result) return { error: "BETA_MEMBER_SAVE_FAILED", status: 503 };
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'beta_member_changed',$2::jsonb)", [auth.account.id, JSON.stringify({ cohort_id: cohortId, account_id: accountId, status })]);
    return { ok: true, cohort_id: cohortId, account_id: accountId, status };
  } catch (error) {
    return schemaError(error) || { error: "BETA_MEMBER_SAVE_FAILED", status: 503 };
  }
}

export async function saveReleaseAcceptance(req, body) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  const protocol = String(body?.protocol || "");
  const stepResults = Array.isArray(body?.step_results) ? body.step_results.slice(0, 30) : [];
  if (!protocol || !stepResults.length) return { error: "INVALID_RELEASE_ACCEPTANCE", status: 400 };
  try {
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'release_acceptance_saved',$2::jsonb)", [auth.account.id, JSON.stringify({ protocol, step_results: stepResults.map(step => ({ id: String(step.id || "").slice(0, 80), status: String(step.status || "pending").slice(0, 20) })), target: String(body.target || "").slice(0, 160), reference: String(body.reference || "").slice(0, 240), notes: String(body.notes || "").slice(0, 2000), release_version: String(body.release_version || "").slice(0, 120) })]);
    return { ok: true, stored: true };
  } catch (error) {
    return schemaError(error) || { error: "RELEASE_ACCEPTANCE_SAVE_FAILED", status: 503 };
  }
}

export async function saveReleaseDecision(req, body) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  const decision = ["hold", "no_go", "go"].includes(String(body?.decision)) ? String(body.decision) : null;
  if (!decision || !String(body?.rationale || "").trim()) return { error: "INVALID_RELEASE_DECISION", status: 400 };
  try {
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'release_decision_saved',$2::jsonb)", [auth.account.id, JSON.stringify({ decision, rationale: String(body.rationale).slice(0, 2000), recommendation: "hold" })]);
    return { ok: true, stored: true, production_release_approved: false };
  } catch (error) {
    return schemaError(error) || { error: "RELEASE_DECISION_SAVE_FAILED", status: 503 };
  }
}

export async function creatorBetaFeedback(req, body = null) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  try {
    // The closed-beta page is available only to an active member of an active
    // cohort within its optional access window. Recheck on every read/write.
    const membership = (await pool.query(`select exists(
      select 1 from beta_cohort_members m join beta_cohorts c on c.id=m.cohort_id
      where m.account_id=$1 and m.status='active' and c.status='active'
        and (c.starts_at is null or c.starts_at<=now())
        and (c.ends_at is null or c.ends_at>now())
    ) as allowed`, [account.id])).rows[0];
    if (membership?.allowed !== true) return { error: "BETA_ACCESS_REQUIRED", status: 403 };
    if (body) {
      const subject = String(body.subject || "Beta-Feedback").trim().slice(0, 180);
      const message = String(body.message || body.feedback || "").trim().slice(0, 5000);
      if (message.length < 10) return { error: "INVALID_BETA_FEEDBACK", status: 400 };
      const row = (await pool.query(`insert into support_reports(submission_id,category,priority,contact_email,subject,message,source_path)
        values($1,'beta',$2,$3,$4,$5,'/pages/beta-feedback.html') returning id,subject,message,status,priority,created_at`, [randomUUID(), ["critical", "high", "normal"].includes(String(body.priority)) ? String(body.priority) : "normal", account.email, subject, message])).rows[0];
      return { ok: true, feedback: row };
    }
    const rows = (await pool.query("select id,subject,message,status,priority,created_at,updated_at from support_reports where category='beta' and contact_email=$1 order by created_at desc limit 50", [account.email])).rows;
    return { ok: true, feedback: rows };
  } catch (error) {
    return schemaError(error, "BETA_FEEDBACK_SCHEMA_REQUIRED") || { error: "BETA_FEEDBACK_FAILED", status: 503 };
  }
}

export async function adminBetaFeedback(req, body = null, id = null) {
  const auth = body && id ? await adminWrite(req) : await admin(req);
  if (auth.account?.error) return auth.account;
  try {
    if (id && body) {
      if (!UUID.test(String(id))) return { error: "INVALID_BETA_FEEDBACK_ID", status: 400 };
      const status = String(body.status || "");
      if (!feedbackStatuses.has(status)) return { error: "INVALID_BETA_FEEDBACK_STATUS", status: 400 };
      const row = (await auth.pool.query("update support_reports set status=$2,admin_note=$3,updated_at=now() where id=$1 and category='beta' returning id,status,admin_note,updated_at", [id, status, String(body.admin_notes || body.admin_note || "").slice(0, 2000)])).rows[0];
      return row ? { ok: true, report: row } : { error: "BETA_FEEDBACK_NOT_FOUND", status: 404 };
    }
    const rows = (await auth.pool.query("select id,subject,message,status,priority,admin_note,contact_email,created_at,updated_at from support_reports where category='beta' order by created_at desc limit 200")).rows;
    return { ok: true, reports: rows };
  } catch (error) {
    return schemaError(error) || { error: "BETA_FEEDBACK_FAILED", status: 503 };
  }
}

async function latestInvitationGate(pool) {
  const row = (await pool.query("select metadata from audit_events where event_name='beta_invitation_gate' order by created_at desc limit 1")).rows[0];
  return { approved: row?.metadata?.approved === true, mail_configured: false };
}

export async function ownerBetaTesters(req, body = null) {
  const auth = body ? await adminWrite(req) : await admin(req);
  if (auth.account?.error) return auth.account;
  try {
    let cohort = (await auth.pool.query("select id from beta_cohorts where status in ('draft','active','paused') order by created_at desc limit 1")).rows[0];
    if (body) {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "INVALID_BETA_EMAIL", status: 400 };
      if (!cohort) return { error: "BETA_COHORT_REQUIRED", status: 409 };
      const account = (await auth.pool.query("select id,email,display_name from accounts where lower(email)=$1", [email])).rows[0];
      if (!account) return { error: "BETA_ACCOUNT_NOT_FOUND", status: 404 };
      await auth.pool.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,'invited') on conflict(cohort_id,account_id) do update set status='invited'", [cohort.id, account.id]);
      await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'beta_tester_planned',$2::jsonb)", [auth.account.id, JSON.stringify({ cohort_id: cohort.id, account_id: account.id })]);
      return { ok: true, planned: true, sent: false, message: "Tester vorgemerkt; es wurde keine E-Mail versandt." };
    }
    const rows = cohort ? (await auth.pool.query(`select a.id,a.email,a.display_name,m.status,m.added_at
      from beta_cohort_members m join accounts a on a.id=m.account_id where m.cohort_id=$1 order by m.added_at desc`, [cohort.id])).rows : [];
    return { ok: true, testers: rows.map(row => ({ id: row.id, email: row.email, label: row.display_name, status: row.status === "invited" ? "planned" : row.status, invitation_delivery_status: "not_sent", invitation_cancelled: row.status === "revoked", added_at: row.added_at })), invitation_gate: await latestInvitationGate(auth.pool) };
  } catch (error) { return schemaError(error) || { error: "BETA_TESTERS_FAILED", status: 503 }; }
}

export async function ownerBetaCandidates(req, query) {
  const auth = await admin(req);
  if (auth.account?.error) return auth.account;
  const q = String(query || "").trim().toLowerCase();
  if (q.length < 3) return { creators: [] };
  try {
    const rows = (await auth.pool.query(`select a.id,a.email,a.display_name,a.email_verified_at
      from accounts a where (lower(a.email) like $1 or lower(a.display_name) like $1)
      and not exists (select 1 from beta_cohort_members m where m.account_id=a.id and m.status <> 'revoked')
      order by a.created_at desc limit 20`, [`%${q}%`])).rows;
    return { ok: true, creators: rows.map(row => ({ id: row.id, email: row.email, label: row.display_name, verified: Boolean(row.email_verified_at) })) };
  } catch (error) { return schemaError(error) || { error: "BETA_CANDIDATES_FAILED", status: 503 }; }
}

export async function ownerBetaGate(req, body) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  const approved = body?.approved === true;
  const phrase = approved ? "BETA STARTEN" : "BETA STOPPEN";
  if (String(body?.confirmation || "") !== phrase) return { error: "BETA_CONFIRMATION_REQUIRED", status: 400 };
  try {
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'beta_invitation_gate',$2::jsonb)", [auth.account.id, JSON.stringify({ approved, mail_configured: false })]);
    return { ok: true, approved, mail_configured: false, sent: false, cancelled_pending: 0 };
  } catch (error) { return schemaError(error) || { error: "BETA_GATE_FAILED", status: 503 }; }
}

export async function ownerBetaPreview(req, email) {
  const auth = await admin(req);
  if (auth.account?.error) return auth.account;
  const normalized = String(email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(normalized)) return { error: "INVALID_BETA_EMAIL", status: 400 };
  return { ok: true, to: normalized, subject: "CFS Zockt Beta – technische Einladung (Vorschau)", text: "Dies ist ausschließlich eine lokale Vorschau. Es wurde keine Nachricht versandt und keine produktive Freigabe aktiviert." };
}

export async function ownerBetaInvitations(req, body) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  if (String(body?.confirmation || "") !== "EINLADUNGEN SENDEN") return { error: "BETA_CONFIRMATION_REQUIRED", status: 400 };
  return { error: "BETA_MAIL_NOT_CONFIGURED", status: 503 };
}

export async function ownerBetaCancel(req, email) {
  const auth = await adminWrite(req);
  if (auth.account?.error) return auth.account;
  const normalized = String(email || "").trim().toLowerCase();
  try {
    const result = await auth.pool.query(`update beta_cohort_members m set status='revoked'
      from accounts a where a.id=m.account_id and lower(a.email)=$1 and m.status='invited'`, [normalized]);
    return { ok: true, cancelled: result.rowCount };
  } catch (error) { return schemaError(error) || { error: "BETA_CANCEL_FAILED", status: 503 }; }
}

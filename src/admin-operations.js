import { getPool } from "./db.js";
import { requireAdmin } from "./projects.js";
import { requireAdminMutation } from "./admin-elevation.js";

const reviewStatuses = new Set(["pending", "approved", "rejected"]);
const incidentModes = new Set(["normal", "maintenance", "degraded", "security_lockdown"]);
const evidenceKinds = new Set(["database", "backup_restore", "browser", "provider", "launcher", "security"]);
const evidenceStatuses = new Set(["pass", "blocked", "pending", "fail"]);

function schemaError(error, fallback) {
  return error?.code === "42P01" ? { error: fallback, status: 503 } : null;
}

async function readAdmin(req) {
  const account = await requireAdmin(req);
  return account.error ? { account } : { account, pool: getPool() };
}

async function writeAdmin(req) {
  const account = await requireAdminMutation(req);
  return account.error ? { account } : { account, pool: account.pool || getPool() };
}

export async function exportAdminAudit(req) {
  const auth = await writeAdmin(req);
  if (auth.account?.error) return auth.account;
  try {
    const rows = (await auth.pool.query(`select id,event_name,account_id,request_id,metadata,created_at
      from audit_events order by created_at desc limit 1000`)).rows;
    return { ok: true, export: { generated_at: new Date().toISOString(), event_count: rows.length, events: rows } };
  } catch (error) { return schemaError(error, "AUDIT_SCHEMA_REQUIRED") || { error: "AUDIT_EXPORT_FAILED", status: 503 }; }
}

export async function adminIncidentState(req, body = null) {
  const auth = body === null ? await readAdmin(req) : await writeAdmin(req);
  if (auth.account?.error) return auth.account;
  try {
    if (body !== null) {
      const mode = String(body?.mode || "normal");
      const publicMessage = String(body?.public_message || "").trim().slice(0, 500);
      if (!incidentModes.has(mode)) return { error: "INVALID_INCIDENT_MODE", status: 400 };
      if (mode === "security_lockdown" && !publicMessage) return { error: "INCIDENT_MESSAGE_REQUIRED", status: 400 };
      if (body?.revoke_other_sessions === true) return { error: "INCIDENT_SESSION_REVOKE_DISABLED", status: 409 };
      const metadata = { mode, public_message: publicMessage, started_at: mode === "normal" ? null : new Date().toISOString() };
      await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'admin_incident_state',$2::jsonb)", [auth.account.id, JSON.stringify(metadata)]);
      return { ok: true, incident: { ...metadata, updated_at: new Date().toISOString() } };
    }
    const row = (await auth.pool.query("select metadata,created_at from audit_events where event_name='admin_incident_state' order by created_at desc limit 1")).rows[0];
    const metadata = row?.metadata && typeof row.metadata === "object" ? row.metadata : { mode: "normal", public_message: "", started_at: null };
    return { ok: true, incident: { mode: incidentModes.has(String(metadata.mode)) ? metadata.mode : "normal", public_message: String(metadata.public_message || "").slice(0, 500), started_at: metadata.started_at || null, updated_at: row?.created_at || null } };
  } catch (error) { return schemaError(error, "INCIDENT_SCHEMA_REQUIRED") || { error: "INCIDENT_STATE_FAILED", status: 503 }; }
}

export async function listAdminReviews(req, url) {
  const auth = await readAdmin(req);
  if (auth.account?.error) return auth.account;
  const status = String(url.searchParams.get("status") || "pending");
  const query = String(url.searchParams.get("q") || "").trim();
  const values = [], where = [];
  if (status !== "all" && reviewStatuses.has(status)) { values.push(status); where.push(`status=$${values.length}`); }
  if (query) { values.push(`%${query}%`); where.push(`(display_name ilike $${values.length} or coalesce(comment,'') ilike $${values.length})`); }
  const clause = where.length ? `where ${where.join(" and ")}` : "";
  try {
    const rows = (await auth.pool.query(`select id,display_name,contact_email,rating,appeal,variant,comment,status,created_at,updated_at
      from merch_reviews ${clause} order by updated_at desc limit 200`, values)).rows;
    const counts = (await auth.pool.query("select status,count(*)::int as count from merch_reviews group by status")).rows;
    const notes = (await auth.pool.query("select metadata from audit_events where event_name='admin_review_moderated' order by created_at desc limit 500")).rows;
    const notesById = new Map(notes.map(row => [String(row.metadata?.review_id || ""), row.metadata?.admin_note || ""]));
    const count = key => Number(counts.find(row => row.status === key)?.count || 0);
    return { ok: true, reviews: rows.map(row => ({ ...row, admin_note: notesById.get(String(row.id)) || "" })), moderation: { total: counts.reduce((sum, row) => sum + Number(row.count || 0), 0), pending: count("pending"), approved: count("approved"), rejected: count("rejected"), with_comment: rows.filter(row => String(row.comment || "").trim()).length } };
  } catch (error) { return schemaError(error, "REVIEWS_SCHEMA_REQUIRED") || { error: "ADMIN_REVIEWS_READ_FAILED", status: 503 }; }
}

export async function moderateAdminReview(req, id, body) {
  const auth = await writeAdmin(req);
  if (auth.account?.error) return auth.account;
  const status = String(body?.status || "pending");
  if (!reviewStatuses.has(status)) return { error: "INVALID_REVIEW_STATUS", status: 400 };
  const adminNote = String(body?.admin_note || "").trim().slice(0, 1000);
  try {
    const row = (await auth.pool.query("update merch_reviews set status=$2,updated_at=now() where id=$1 returning id,status,updated_at", [id, status])).rows[0];
    if (!row) return { error: "REVIEW_NOT_FOUND", status: 404 };
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'admin_review_moderated',$2::jsonb)", [auth.account.id, JSON.stringify({ review_id: row.id, status, admin_note: adminNote })]);
    return { ok: true, review: { ...row, admin_note: adminNote } };
  } catch (error) { return schemaError(error, "REVIEWS_SCHEMA_REQUIRED") || { error: "ADMIN_REVIEW_UPDATE_FAILED", status: 503 }; }
}

export async function adminCspReports(req) {
  const auth = await readAdmin(req);
  if (auth.account?.error) return auth.account;
  return { ok: true, available: false, reports: [], summary: { occurrences: 0, unique_patterns: 0, active_patterns_24h: 0, external_occurrences: 0 }, message: "Keine CSP-Telemetriequelle ist in dieser Installation aktiviert." };
}

function configChecks() {
  const checks = [
    ["APP_BASE_URL", Boolean(process.env.APP_BASE_URL)],
    ["DATABASE_URL", Boolean(process.env.DATABASE_URL)],
    ["SESSION_SECRET", Boolean(process.env.SESSION_SECRET)],
    ["PROVIDER_TOKEN_KEY", Boolean(process.env.PROVIDER_TOKEN_KEY)],
    ["RESEND_API_KEY", Boolean(process.env.RESEND_API_KEY)],
    ["MAIL_FROM", Boolean(process.env.MAIL_FROM)],
    ["PAYPAL_CLIENT_ID", Boolean(process.env.PAYPAL_CLIENT_ID)],
    ["LAUNCHER_DEVICE_SIGNING_SECRET", Boolean(process.env.LAUNCHER_DEVICE_SIGNING_SECRET)]
  ].map(([name, configured]) => ({ name, status: configured ? "configured" : "missing" }));
  return { checks, passed: checks.filter(check => check.status === "configured").length, total: checks.length, ready: checks.every(check => check.status === "configured") };
}

export async function adminConfigDoctor(req) {
  const auth = await readAdmin(req);
  if (auth.account?.error) return auth.account;
  return { ok: true, runtime: configChecks(), secrets_exposed: false };
}

export async function adminBillingCenter(req) {
  const auth = await readAdmin(req);
  if (auth.account?.error) return auth.account;
  try {
    const rows = (await auth.pool.query("select id,email,display_name,plan,created_at from accounts order by created_at desc limit 500")).rows;
    return { ok: true, billing_enabled: false, subscriptions: rows.map(row => ({ creator: { id: row.id, email: row.email, display_name: row.display_name }, plan: row.plan, configured_plan: row.plan, status: row.plan === "free" ? "free" : "plan_configured", access_active: false, source: "accounts.plan" })), message: "Keine Billing-Subscription wird als bezahlt oder aktiv bestätigt." };
  } catch (error) { return schemaError(error, "BILLING_SCHEMA_REQUIRED") || { error: "ADMIN_BILLING_READ_FAILED", status: 503 }; }
}

export async function adminProductionEvidence(req, body = null) {
  const auth = body === null ? await readAdmin(req) : await writeAdmin(req);
  if (auth.account?.error) return auth.account;
  try {
    if (body !== null) {
      const kind = String(body.kind || "");
      const status = String(body.status || "pending");
      if (!evidenceKinds.has(kind) || !evidenceStatuses.has(status)) return { error: "INVALID_PRODUCTION_EVIDENCE", status: 400 };
      await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'production_evidence_saved',$2::jsonb)", [auth.account.id, JSON.stringify({ kind, status, source: String(body.source || "manual").slice(0, 160), reference: String(body.reference || "").slice(0, 500), artifact_sha256: String(body.artifact_sha256 || "").slice(0, 128), notes: String(body.notes || "").slice(0, 2000), release_version: String(body.release_version || "").slice(0, 120), observed_at: new Date().toISOString() })]);
      return { ok: true, stored: true, production_release_approved: false };
    }
    const rows = (await auth.pool.query("select metadata,created_at from audit_events where event_name='production_evidence_saved' order by created_at desc limit 100")).rows;
    return { ok: true, evidence: { history: rows.map(row => ({ ...(row.metadata || {}), observed_at: row.metadata?.observed_at || row.created_at })), kinds: [...evidenceKinds] } };
  } catch (error) { return schemaError(error, "EVIDENCE_SCHEMA_REQUIRED") || { error: "PRODUCTION_EVIDENCE_FAILED", status: 503 }; }
}

export async function adminProductionReadiness(req) {
  const auth = await readAdmin(req);
  if (auth.account?.error) return auth.account;
  const config = configChecks();
  let evidence = { history: [], kinds: [...evidenceKinds] };
  try { evidence = (await adminProductionEvidence(req)).evidence || evidence; } catch {}
  const checks = [
    { label: "Konfiguration vollständig", ok: config.ready, value: `${config.passed}/${config.total}`, target: "vollständig" },
    { label: "Production Evidence", ok: false, value: "manuelle Prüfung", target: "bestätigt" },
    { label: "Migration 026 / PG18 / Restore", ok: false, value: "offen", target: "separat bestätigt" }
  ];
  return { ok: true, release_version: process.env.APP_VERSION || process.env.RENDER_GIT_COMMIT || "local", readiness: { ready: false, score: Math.round(checks.filter(check => check.ok).length / checks.length * 100), checks }, stripe_testmode: { verified: false, passed: 0, total: 1, checks: [{ type: "deaktiviert", ok: false }] }, evidence };
}

export async function updateCreatorBeta(req, creatorId, body) {
  const auth = await writeAdmin(req);
  if (auth.account?.error) return auth.account;
  if (!/^[0-9a-f-]{36}$/i.test(String(creatorId))) return { error: "CREATOR_NOT_FOUND", status: 404 };
  const requested = String(body?.status || "invited");
  const status = requested === "completed" ? "active" : requested === "removed" ? "revoked" : requested;
  if (!["invited", "active", "revoked"].includes(status)) return { error: "INVALID_BETA_STATUS", status: 400 };
  try {
    const cohort = (await auth.pool.query("select id from beta_cohorts where status in ('draft','active','paused') order by created_at desc limit 1")).rows[0];
    if (!cohort) return { error: "BETA_COHORT_REQUIRED", status: 409 };
    const account = (await auth.pool.query("select id from accounts where id=$1", [creatorId])).rows[0];
    if (!account) return { error: "CREATOR_NOT_FOUND", status: 404 };
    await auth.pool.query("insert into beta_cohort_members(cohort_id,account_id,status) values($1,$2,$3) on conflict(cohort_id,account_id) do update set status=excluded.status", [cohort.id, creatorId, status]);
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'admin_creator_beta_changed',$2::jsonb)", [auth.account.id, JSON.stringify({ cohort_id: cohort.id, creator_id: creatorId, status, notes: String(body?.notes || "").slice(0, 1200) })]);
    return { ok: true, creator_id: creatorId, cohort_id: cohort.id, status };
  } catch (error) { return schemaError(error, "BETA_SCHEMA_REQUIRED") || { error: "CREATOR_BETA_UPDATE_FAILED", status: 503 }; }
}

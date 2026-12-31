import { getPool } from "./db.js";
import { requireAccount, requireAdmin } from "./projects.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = new Set(["pending", "pass", "fail", "blocked", "skip"]);
const clip = (value, max) => String(value ?? "").trim().slice(0, max);

function schemaError(error) {
  return error?.code === "42P01" ? { error: "BETA_SESSION_SCHEMA_NOT_APPLIED", status: 503 } : null;
}

export function normalizeBetaSessionRecords(records) {
  if (!Array.isArray(records) || records.length < 1 || records.length > 500) return null;
  const seen = new Set();
  const normalized = [];
  for (const record of records) {
    const itemId = clip(record?.id, 120), groupId = clip(record?.group, 120);
    const title = clip(record?.title, 300), requirement = String(record?.requirement || "");
    const status = statuses.has(String(record?.status)) ? String(record.status) : "pending";
    const evidence = clip(record?.reference, 500), comment = clip(record?.notes, 3000);
    if (!itemId || !groupId || !title || !["required", "conditional"].includes(requirement) || seen.has(itemId)) return null;
    if (status === "skip" && requirement !== "conditional") return null;
    if (status === "pass" && !evidence) return null;
    if (["fail", "blocked"].includes(status) && comment.length < 8 && !evidence) return null;
    if (status === "skip" && comment.length < 8 && !evidence) return null;
    seen.add(itemId);
    normalized.push({ itemId, groupId, title, requirement, status, evidence, comment,
      testedAt: status === "pending" ? null : (record?.tested_at && Number.isFinite(Date.parse(record.tested_at)) ? new Date(record.tested_at).toISOString() : new Date().toISOString()) });
  }
  return normalized;
}

function sessionView(row, steps = []) {
  return { id: row.id, cohort_id: row.cohort_id, account_id: row.account_id, status: row.status,
    app_version: row.app_version, matrix_version: row.matrix_version, environment: row.environment,
    target: row.target, tester_label: row.tester_label, overall_comment: row.overall_comment,
    catalog_snapshot: row.catalog_snapshot, revision: row.revision, started_at: row.started_at,
    completed_at: row.completed_at, last_completed_at: row.last_completed_at, reopen_count: Number(row.reopen_count || 0), updated_at: row.updated_at, steps };
}

async function readSession(pool, id) {
  const row = (await pool.query("select * from beta_test_sessions where id=$1", [id])).rows[0];
  if (!row) return null;
  const steps = (await pool.query(`select item_id as id,group_id as group,title,requirement,status,
    evidence_ref as reference,comment as notes,tested_at from beta_test_session_steps
    where session_id=$1 order by group_id,item_id`, [id])).rows;
  return sessionView(row, steps);
}

async function writeSessionSteps(client, sessionId, records, { upsert = false } = {}) {
  const rows = records.map(step => ({
    item_id: step.itemId,
    group_id: step.groupId,
    title: step.title,
    requirement: step.requirement,
    status: step.status,
    evidence_ref: step.evidence,
    comment: step.comment,
    tested_at: step.testedAt,
  }));
  const conflict = upsert
    ? `on conflict(session_id,item_id) do update set
         group_id=excluded.group_id,title=excluded.title,requirement=excluded.requirement,status=excluded.status,
         evidence_ref=excluded.evidence_ref,comment=excluded.comment,tested_at=excluded.tested_at,updated_at=now()`
    : "";
  await client.query(`insert into beta_test_session_steps
    (session_id,item_id,group_id,title,requirement,status,evidence_ref,comment,tested_at)
    select $1,step.item_id,step.group_id,step.title,step.requirement,step.status,step.evidence_ref,step.comment,step.tested_at
      from jsonb_to_recordset($2::jsonb) as step(
        item_id text,group_id text,title text,requirement text,status text,
        evidence_ref text,comment text,tested_at timestamptz
      )
    ${conflict}`, [sessionId, JSON.stringify(rows)]);
}

export function encodeBetaSessionCursor(row) {
  return Buffer.from(JSON.stringify({ updated_at: row.updated_at, id: row.id }), "utf8").toString("base64url");
}

export function decodeBetaSessionCursor(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (!UUID.test(String(parsed?.id || "")) || !Number.isFinite(Date.parse(parsed?.updated_at))) return null;
    return { id: String(parsed.id), updated_at: new Date(parsed.updated_at).toISOString() };
  } catch { return null; }
}

export async function listBetaTestSessions(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const requestUrl = new URL(req.url || "/", "http://cfs.local");
  const rawLimit = requestUrl.searchParams.get("limit");
  const limit = rawLimit === null ? 50 : (/^\d{1,2}$/.test(rawLimit) ? Number(rawLimit) : 0);
  const cursorValue = requestUrl.searchParams.get("cursor");
  const cursor = cursorValue === null ? null : decodeBetaSessionCursor(cursorValue);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50 || (cursorValue !== null && !cursor))
    return { error: "INVALID_BETA_SESSION_PAGE", status: 400 };
  const pool = getPool();
  try {
    const cohorts = await pool.query(`select c.id,c.name,c.feature_key from beta_cohort_members m join beta_cohorts c on c.id=m.cohort_id
      where m.account_id=$1 and m.status='active' and c.status='active'
        and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now()) order by c.created_at desc`, [account.id]);
    const values = [account.id];
    let seek = "";
    if (cursor) { values.push(cursor.updated_at, cursor.id); seek = `and (updated_at,id)<($2::timestamptz,$3::uuid)`; }
    values.push(limit + 1);
    const sessions = await pool.query(`select id,cohort_id,status,app_version,matrix_version,environment,target,tester_label,
        revision,reopen_count,started_at,completed_at,updated_at from beta_test_sessions where account_id=$1 ${seek}
        order by updated_at desc,id desc limit $${values.length}`, values);
    const hasMore = sessions.rows.length > limit;
    const rows = sessions.rows.slice(0, limit);
    return { ok: true, cohorts: cohorts.rows, sessions: rows,
      pagination: { limit, has_more: hasMore, next_cursor: hasMore ? encodeBetaSessionCursor(rows.at(-1)) : null } };
  } catch (error) { return schemaError(error) || { error: "BETA_SESSION_LIST_FAILED", status: 503 }; }
}
export async function startBetaTestSession(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const cohortId = String(body?.cohort_id || "");
  const records = normalizeBetaSessionRecords(body?.records);
  if (!UUID.test(cohortId) || !records) return { error: "INVALID_BETA_SESSION", status: 400 };
  const appVersion = clip(body.app_version, 120), matrixVersion = clip(body.matrix_version, 120);
  const environment = clip(body.environment, 120), target = clip(body.target, 160), tester = clip(body.tester_label, 100);
  if (!appVersion || !matrixVersion || !environment) return { error: "INVALID_BETA_SESSION_METADATA", status: 400 };
  const snapshot = body.catalog_snapshot && typeof body.catalog_snapshot === "object" && !Array.isArray(body.catalog_snapshot) ? body.catalog_snapshot : {};
  if (Buffer.byteLength(JSON.stringify(snapshot), "utf8") > 300_000) return { error: "BETA_CATALOG_TOO_LARGE", status: 413 };
  const pool = getPool();
  try {
    const client = await pool.connect();
    let id;
    try {
      await client.query("begin");
      const membership = await client.query(`select 1 from beta_cohort_members m join beta_cohorts c on c.id=m.cohort_id
        where m.cohort_id=$1 and m.account_id=$2 and m.status='active' and c.status='active'
          and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now()) for share of m,c`, [cohortId, account.id]);
      if (!membership.rowCount) { await client.query("rollback"); return { error: "BETA_ACCESS_REQUIRED", status: 403 }; }
      const session = (await client.query(`insert into beta_test_sessions
        (cohort_id,account_id,app_version,matrix_version,environment,target,tester_label,catalog_snapshot)
        values($1,$2,$3,$4,$5,$6,$7,$8::jsonb) returning id`,
      [cohortId, account.id, appVersion, matrixVersion, environment, target, tester, JSON.stringify(snapshot)])).rows[0];
      id = session.id;
      await writeSessionSteps(client, id, records);
      await client.query("commit");
    } catch (error) { await client.query("rollback"); throw error; }
    finally { client.release(); }
    return { ok: true, session: await readSession(pool, id) };
  } catch (error) { return schemaError(error) || { error: "BETA_SESSION_START_FAILED", status: 503 }; }
}

export async function getBetaTestSession(req, id) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!UUID.test(String(id))) return { error: "INVALID_BETA_SESSION_ID", status: 400 };
  try {
    const pool = getPool();
    const owned = (await pool.query("select id from beta_test_sessions where id=$1 and account_id=$2", [id, account.id])).rowCount;
    if (!owned) return { error: "BETA_SESSION_NOT_FOUND", status: 404 };
    return { ok: true, session: await readSession(pool, id) };
  } catch (error) { return schemaError(error) || { error: "BETA_SESSION_READ_FAILED", status: 503 }; }
}

export async function updateBetaTestSession(req, id, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!UUID.test(String(id)) || !Number.isSafeInteger(body?.expected_revision) || body.expected_revision < 1)
    return { error: "INVALID_BETA_SESSION_UPDATE", status: 400 };
  const records = normalizeBetaSessionRecords(body?.records);
  if (!records) return { error: "INVALID_BETA_SESSION_RECORDS", status: 400 };
  const comment = clip(body.overall_comment, 5000);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const row = (await client.query("select * from beta_test_sessions where id=$1 and account_id=$2 for update", [id, account.id])).rows[0];
    if (!row) { await client.query("rollback"); return { error: "BETA_SESSION_NOT_FOUND", status: 404 }; }
    if (row.status === "completed" && body.reopen !== true) { await client.query("rollback"); return { error: "BETA_SESSION_CLOSED", status: 409 }; }
    if (body.reopen === true && row.status !== "completed") { await client.query("rollback"); return { error: "BETA_SESSION_NOT_COMPLETED", status: 409 }; }
    if (Number(row.revision) !== body.expected_revision) { await client.query("rollback"); return { error: "BETA_SESSION_REVISION_CONFLICT", status: 409, current_revision: Number(row.revision) }; }
    const membership = await client.query(`select 1 from beta_cohort_members m join beta_cohorts c on c.id=m.cohort_id
      where m.cohort_id=$1 and m.account_id=$2 and m.status='active' and c.status='active'
        and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now()) for share of m,c`, [row.cohort_id, account.id]);
    if (!membership.rowCount) { await client.query("rollback"); return { error: "BETA_ACCESS_REQUIRED", status: 403 }; }
    await writeSessionSteps(client, id, records, { upsert: true });
    const completed = body.complete === true;
    await client.query(`update beta_test_sessions set overall_comment=$3,status=$4,
      completed_at=case when $4='completed' then now() else null end,
      last_completed_at=case when $4='completed' then now() else last_completed_at end,
      reopen_count=reopen_count+case when $5 then 1 else 0 end,revision=revision+1,updated_at=now()
      where id=$1 and account_id=$2`, [id, account.id, comment, completed ? "completed" : "in_progress", body.reopen === true]);
    await client.query("commit");
    return { ok: true, session: await readSession(pool, id) };
  } catch (error) { await client.query("rollback").catch(() => {}); return schemaError(error) || { error: "BETA_SESSION_SAVE_FAILED", status: 503 }; }
  finally { client.release(); }
}

export async function adminBetaTestSessions(req) {
  const auth = await requireAdmin(req);
  if (auth?.error) return auth;
  const requestUrl = new URL(req.url || "/", "http://cfs.local");
  const rawLimit = requestUrl.searchParams.get("limit");
  const limit = rawLimit === null ? 50 : (/^\d{1,2}$/.test(rawLimit) ? Number(rawLimit) : 0);
  const cursorValue = requestUrl.searchParams.get("cursor");
  const cursor = cursorValue === null ? null : decodeBetaSessionCursor(cursorValue);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50 || (cursorValue !== null && !cursor))
    return { error: "INVALID_BETA_SESSION_PAGE", status: 400 };
  const pool = getPool();
  try {
    const summary = (await pool.query(`select count(distinct s.id)::int as total,
      count(distinct s.id) filter(where s.status='in_progress')::int as in_progress,
      count(distinct s.id) filter(where s.status='completed')::int as completed,
      count(distinct s.account_id)::int as testers,
      count(st.item_id) filter(where st.status='pass')::int as passed_steps,
      count(st.item_id) filter(where st.status in ('fail','blocked'))::int as failed_or_blocked_steps
      from beta_test_sessions s left join beta_test_session_steps st on st.session_id=s.id`)).rows[0];
    const values = [];
    let seek = "";
    if (cursor) { values.push(cursor.updated_at, cursor.id); seek = `where (s.updated_at,s.id)<($1::timestamptz,$2::uuid)`; }
    values.push(limit + 1);
    const sessionRows = (await pool.query(`select s.id,s.cohort_id,c.name as cohort_name,s.account_id,a.display_name,a.email,
      s.status,s.app_version,s.matrix_version,s.environment,s.target,s.revision,s.reopen_count,s.started_at,s.completed_at,s.updated_at,
      count(st.item_id)::int as step_count,count(st.item_id) filter(where st.status='pass')::int as passed,
      count(st.item_id) filter(where st.status in ('fail','blocked'))::int as issues,
      count(st.item_id) filter(where st.status='pending')::int as pending
      from beta_test_sessions s join beta_cohorts c on c.id=s.cohort_id join accounts a on a.id=s.account_id
      left join beta_test_session_steps st on st.session_id=s.id ${seek} group by s.id,c.name,a.display_name,a.email
      order by s.updated_at desc,s.id desc limit $${values.length}`, values)).rows;
    const hasMore = sessionRows.length > limit;
    const sessions = sessionRows.slice(0, limit);
    const cohorts = (await pool.query(`select s.cohort_id,count(distinct s.id)::int as total,
      count(distinct s.id) filter(where s.status='completed')::int as completed,
      count(distinct s.account_id)::int as testers,
      count(st.item_id) filter(where st.status='pass')::int as passed_steps,
      count(st.item_id) filter(where st.status in ('fail','blocked'))::int as failed_or_blocked_steps
      from beta_test_sessions s left join beta_test_session_steps st on st.session_id=s.id group by s.cohort_id`)).rows;
    return { ok: true, summary, cohorts, sessions,
      pagination: { limit, has_more: hasMore, next_cursor: hasMore ? encodeBetaSessionCursor(sessions.at(-1)) : null } };
  } catch (error) { return schemaError(error) || { error: "ADMIN_BETA_SESSIONS_FAILED", status: 503 }; }
}

export async function adminBetaTestSessionDetail(req, id) {
  const auth = await requireAdmin(req);
  if (auth?.error) return auth;
  if (!UUID.test(String(id))) return { error: "INVALID_BETA_SESSION_ID", status: 400 };
  try {
    const pool = getPool();
    const session = await readSession(pool, id);
    if (!session) return { error: "BETA_SESSION_NOT_FOUND", status: 404 };
    const owner = (await pool.query("select display_name,email from accounts where id=$1", [session.account_id])).rows[0];
    const adminSession = { ...session, steps: [
      { id: "overall-comment", group: "SESSION", title: "Allgemeiner Kommentar", requirement: "required", status: "note", reference: "", notes: session.overall_comment || "Kein allgemeiner Kommentar." },
      ...session.steps
    ] };
    return { ok: true, session: adminSession, tester: owner || null };
  } catch (error) { return schemaError(error) || { error: "ADMIN_BETA_SESSION_READ_FAILED", status: 503 }; }
}

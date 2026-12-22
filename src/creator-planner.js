import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { PUBLISHER_PROFILES } from "./publisher-preview.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PLANNER_STATUSES = new Set(["planned", "in_progress", "ready", "done", "canceled"]);
const PLANNER_KINDS = new Set(["content", "stream", "recording", "review", "publish"]);
const TARGETS = new Set(["twitch", "tiktok", "youtube_video", "youtube_shorts", "instagram_reels", "facebook_reels"]);
const MAX_TITLE = 160;
const MAX_DESCRIPTION = 2_000;
const MAX_NOTES = 4_000;

const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value, max) => typeof value === "string" && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const fail = (error, status = 400) => ({ error, status });

function schemaError(error) { return error?.code === "42P01" || error?.code === "42703"; }

export function normalizePlannerItem(body, now = Date.now()) {
  if (!object(body)) return fail("INVALID_PLANNER_ITEM");
  const allowed = new Set(["title", "description", "kind", "status", "scheduled_at", "timezone", "project_id", "media_id", "targets", "notes"]);
  if (Object.keys(body).some(key => !allowed.has(key))) return fail("INVALID_PLANNER_ITEM");
  const title = body.title;
  const kind = body.kind ?? "content";
  const status = body.status ?? "planned";
  if (!text(title, MAX_TITLE) || !title.trim() || !PLANNER_KINDS.has(kind) || !PLANNER_STATUSES.has(status)) return fail("INVALID_PLANNER_ITEM");
  const description = body.description ?? "";
  const notes = body.notes ?? "";
  if (!text(description, MAX_DESCRIPTION) || !text(notes, MAX_NOTES)) return fail("INVALID_PLANNER_ITEM");
  let scheduledAt = null;
  if (body.scheduled_at !== undefined && body.scheduled_at !== null && body.scheduled_at !== "") {
    if (typeof body.scheduled_at !== "string" || !Number.isFinite(Date.parse(body.scheduled_at))) return fail("INVALID_PLANNER_DATE");
    const parsed = Date.parse(body.scheduled_at);
    if (parsed < now - 24 * 60 * 60 * 1000 || parsed > now + 366 * 24 * 60 * 60 * 1000) return fail("INVALID_PLANNER_DATE");
    scheduledAt = new Date(parsed).toISOString();
  }
  const timezone = body.timezone === undefined ? "Europe/Berlin" : body.timezone;
  if (!text(timezone, 80) || !timezone.trim()) return fail("INVALID_PLANNER_TIMEZONE");
  const projectId = body.project_id == null || body.project_id === "" ? null : String(body.project_id);
  const mediaId = body.media_id == null || body.media_id === "" ? null : String(body.media_id);
  if ((projectId && !UUID.test(projectId)) || (mediaId && !UUID.test(mediaId))) return fail("INVALID_PLANNER_REFERENCE");
  const targets = body.targets === undefined ? [] : body.targets;
  if (!Array.isArray(targets) || targets.length > 6 || new Set(targets).size !== targets.length || targets.some(target => typeof target !== "string" || !TARGETS.has(target))) return fail("INVALID_PLANNER_TARGETS");
  return { title: title.trim(), description: description.trim(), kind, status, scheduled_at: scheduledAt, timezone: timezone.trim(), project_id: projectId, media_id: mediaId, targets: [...targets], notes: notes.trim() };
}

function view(row) {
  return {
    id: row.id, title: row.title, description: row.description || "", kind: row.kind, status: row.status,
    scheduled_at: row.scheduled_at, timezone: row.timezone || "Europe/Berlin", project_id: row.project_id, media_id: row.media_id,
    targets: Array.isArray(row.targets) ? row.targets : [], notes: row.notes || "", version: row.version || 1,
    created_at: row.created_at, updated_at: row.updated_at
  };
}

const SELECT = "select id,title,description,kind,status,scheduled_at,timezone,project_id,media_id,targets,notes,version,created_at,updated_at from creator_planner_items";

export async function listPlannerItems(req, url) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  const limit = Math.min(100, Math.max(1, Number(url?.searchParams?.get("limit") || 50) || 50));
  const offset = Math.max(0, Number(url?.searchParams?.get("offset") || 0) || 0);
  try {
    const result = await getPool().query(`${SELECT} where account_id=$1 and status <> 'canceled' order by scheduled_at nulls last, updated_at desc limit $2 offset $3`, [account.id, limit, offset]);
    return { ok: true, items: result.rows.map(view), pagination: { limit, offset, has_more: result.rows.length === limit } };
  } catch (error) { if (schemaError(error)) return fail("PLANNER_SCHEMA_REQUIRED", 503); throw error; }
}

export async function createPlannerItem(req, body) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  const item = normalizePlannerItem(body);
  if (item.error) return item;
  try {
    const result = await getPool().query(
      "insert into creator_planner_items(account_id,title,description,kind,status,scheduled_at,timezone,project_id,media_id,targets,notes) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11) returning id,title,description,kind,status,scheduled_at,timezone,project_id,media_id,targets,notes,version,created_at,updated_at",
      [account.id, item.title, item.description, item.kind, item.status, item.scheduled_at, item.timezone, item.project_id, item.media_id, JSON.stringify(item.targets), item.notes]
    );
    return { ok: true, item: view(result.rows[0]) };
  } catch (error) { if (schemaError(error)) return fail("PLANNER_SCHEMA_REQUIRED", 503); throw error; }
}

export async function updatePlannerItem(req, id, body) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  if (!UUID.test(String(id)) || !Number.isSafeInteger(body?.expected_version) || body.expected_version < 1) return fail("INVALID_PLANNER_VERSION");
  const item = normalizePlannerItem(body);
  if (item.error) return item;
  try {
    const result = await getPool().query(
      "update creator_planner_items set title=$3,description=$4,kind=$5,status=$6,scheduled_at=$7,timezone=$8,project_id=$9,media_id=$10,targets=$11::jsonb,notes=$12,version=version+1,updated_at=now() where id=$1 and account_id=$2 and version=$13 returning id,title,description,kind,status,scheduled_at,timezone,project_id,media_id,targets,notes,version,created_at,updated_at",
      [id, account.id, item.title, item.description, item.kind, item.status, item.scheduled_at, item.timezone, item.project_id, item.media_id, JSON.stringify(item.targets), item.notes, body.expected_version]
    );
    if (result.rows[0]) return { ok: true, item: view(result.rows[0]) };
    const found = await getPool().query("select 1 from creator_planner_items where id=$1 and account_id=$2", [id, account.id]);
    return found.rows[0] ? fail("PLANNER_VERSION_CONFLICT", 409) : fail("PLANNER_ITEM_NOT_FOUND", 404);
  } catch (error) { if (schemaError(error)) return fail("PLANNER_SCHEMA_REQUIRED", 503); throw error; }
}

export async function cancelPlannerItem(req, id, body) {
  const account = await requireAccount(req);
  if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  if (!UUID.test(String(id)) || !Number.isSafeInteger(body?.expected_version) || body.expected_version < 1) return fail("INVALID_PLANNER_VERSION");
  try {
    const result = await getPool().query("update creator_planner_items set status='canceled',version=version+1,updated_at=now() where id=$1 and account_id=$2 and version=$3 returning id,version", [id, account.id, body.expected_version]);
    if (result.rows[0]) return { ok: true, canceled: true, id, version: result.rows[0].version };
    return fail("PLANNER_VERSION_CONFLICT", 409);
  } catch (error) { if (schemaError(error)) return fail("PLANNER_SCHEMA_REQUIRED", 503); throw error; }
}

export { PUBLISHER_PROFILES };

import { getPool } from "./db.js";
import { currentAccount } from "./auth.js";
import { accountAccessView } from "./admin-access.js";
import { pageResult, parsePagination, paginationLimits } from "./pagination.js";

const kinds = new Set(["widget", "scene", "stream", "cut", "audio", "design"]);
const statuses = new Set(["draft", "private", "published", "archived"]);
const validVersion = value => Number.isSafeInteger(value) && value >= 1;
const MAX_PROJECT_BYTES = 512 * 1024;

function accountView(account) {
  return accountAccessView(account);
}

export async function requireAccount(req) {
  const account = accountView(await currentAccount(req));
  return account;
}

export async function requireAdmin(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!account.admin) return { error: "ADMIN_ACCESS_REQUIRED", status: 403 };
  return account;
}

export async function listProjects(req, url) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  const page = parsePagination(url);
  const kind = url.searchParams.get("kind");
  const values = [account.id];
  let filter = "";
  if (kind && kinds.has(kind)) { values.push(kind); filter = ` and kind = $${values.length}`; }
  values.push(page.limit + 1, page.offset);
  const result = await pool.query(`select id, kind, name, data, status, version, created_at, updated_at from creator_projects where account_id = $1${filter} and status <> 'archived' order by updated_at desc limit $${values.length - 1} offset $${values.length}`, values);
  const resultPage = pageResult(result.rows, page);
  return { projects: resultPage.rows, pagination: resultPage.pagination, pagination_limits: paginationLimits };
}

function isStudioWidgetData(data) {
  return !!data && typeof data === "object" && (Object.hasOwn(data, "widget_type") ||
    ["config", "draft_config", "published_config"].some(key => data[key] && Object.hasOwn(data[key], "widgetType")));
}

export async function createProject(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "INVALID_PROJECT_REQUEST", status: 400 };
  const kind = String(body.kind || "");
  const name = String(body.name || "").trim();
  if (!kinds.has(kind)) return { error: "INVALID_PROJECT_KIND", status: 400 };
  if (kind === "cut") return { error: "USE_CUT_STUDIO_API", status: 409 };
  if (kind === "widget" && isStudioWidgetData(body.data)) return { error: "USE_WIDGET_STUDIO_API", status: 409 };
  if (kind === "stream" && body?.data?.type === "stream_maker") return { error: "USE_STREAM_MAKER_API", status: 409 };
  if (kind === "stream" && body?.data?.type === "stream_studio") return { error: "USE_STREAM_STUDIO_API", status: 409 };
  if (!name || name.length > 160) return { error: "INVALID_PROJECT_NAME", status: 400 };
  const serialized = JSON.stringify(body.data || {});
  if (Buffer.byteLength(serialized, "utf8") > MAX_PROJECT_BYTES) return { error: "PROJECT_DATA_TOO_LARGE", status: 413 };
  const result = await getPool().query("insert into creator_projects (account_id, kind, name, data) values ($1, $2, $3, $4::jsonb) returning id, kind, name, data, status, version, created_at, updated_at", [account.id, kind, name, serialized]);
  return { project: result.rows[0] };
}

export async function updateProject(req, id, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "INVALID_PROJECT_REQUEST", status: 400 };
  if (!validVersion(body.expected_version)) return { error: "INVALID_PROJECT_VERSION", status: 400 };
  if (body?.data?.type === "stream_maker") return { error: "USE_STREAM_MAKER_API", status: 409 };
  if (body?.data?.type === "stream_studio") return { error: "USE_STREAM_STUDIO_API", status: 409 };
  if (isStudioWidgetData(body.data)) return { error: "USE_WIDGET_STUDIO_API", status: 409 };
  const fields = [];
  const values = [id, account.id];
  if (body.name !== undefined) { const name = String(body.name).trim(); if (!name || name.length > 160) return { error: "INVALID_PROJECT_NAME", status: 400 }; values.push(name); fields.push(`name = $${values.length}`); }
  if (body.data !== undefined) {
    const serialized = JSON.stringify(body.data || {});
    if (Buffer.byteLength(serialized, "utf8") > MAX_PROJECT_BYTES) return { error: "PROJECT_DATA_TOO_LARGE", status: 413 };
    values.push(serialized); fields.push(`data = $${values.length}::jsonb`);
  }
  if (body.status !== undefined) { if (!statuses.has(String(body.status))) return { error: "INVALID_PROJECT_STATUS", status: 400 }; values.push(String(body.status)); fields.push(`status = $${values.length}`); }
  if (!fields.length) return { error: "NO_CHANGES", status: 400 };
  fields.push("version = version + 1", "updated_at = now()");
  values.push(body.expected_version);
  const result = await getPool().query(`update creator_projects set ${fields.join(", ")} where id = $1 and account_id = $2 and kind <> 'cut' and kind <> 'scene' and not (kind='widget' and (data ? 'widget_type' or coalesce((data->'config') ? 'widgetType',false) or coalesce((data->'draft_config') ? 'widgetType',false) or coalesce((data->'published_config') ? 'widgetType',false))) and not (kind='stream' and data->>'type'='stream_maker') and not (kind='stream' and data->>'type'='stream_studio') and status <> 'archived' and version = $${values.length} returning id, kind, name, data, status, version, created_at, updated_at`, values);
  if (result.rows[0]) return { project: result.rows[0] };
  const owned = await getPool().query("select kind, status, data, data->>'type' as project_type from creator_projects where id=$1 and account_id=$2", [id, account.id]);
  if (owned.rows[0]?.kind === "widget" && isStudioWidgetData(owned.rows[0].data)) return { error: "USE_WIDGET_STUDIO_API", status: 409 };
  if (owned.rows[0]?.kind === "scene") return { error: "USE_SCENE_STUDIO_API", status: 409 };
  if (owned.rows[0]?.status !== "archived" && owned.rows[0]?.kind !== "cut" && owned.rows[0]?.project_type !== "stream_maker" && owned.rows[0]?.project_type !== "stream_studio") {
    return { error: "PROJECT_VERSION_CONFLICT", status: 409 };
  }
  return owned.rows[0]?.kind === "cut"
    ? { error: "USE_CUT_STUDIO_API", status: 409 }
    : owned.rows[0]?.kind === "stream" && owned.rows[0]?.project_type === "stream_maker"
      ? { error: "USE_STREAM_MAKER_API", status: 409 }
      : owned.rows[0]?.kind === "stream" && owned.rows[0]?.project_type === "stream_studio"
        ? { error: "USE_STREAM_STUDIO_API", status: 409 }
        : { error: "PROJECT_NOT_FOUND", status: 404 };
}

export async function deleteProject(req, id, body = {}) {
  return updateProject(req, id, { expected_version: body?.expected_version, status: "archived" });
}

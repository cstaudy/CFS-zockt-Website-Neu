import { buildPublishingDraft, comparePublishingIntent } from "./publisher-job-contract.js";
import { normalizePublisherPreview } from "./publisher-preview.js";
import { requireAccount } from "./projects.js";

export const MAX_PUBLISHER_DRAFTS = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail = (error, status) => ({ error, status });
const view = row => ({ id: row.id, name: row.name, version: row.version || 1, status: row.status,
  request_id: row.data?.request_id, media_id: row.data?.draft?.media_id, draft: row.data?.draft || {},
  targets: Array.isArray(row.data?.targets) ? row.data.targets.map(target => ({ target: target.target, state: target.state })) : [],
  created_at: row.created_at, updated_at: row.updated_at });

export async function persistPublisherDraft(pool, accountId, requestId, body) {
  const proposed = buildPublishingDraft(accountId, requestId, body);
  if (proposed.error) return fail(proposed.error, 400);
  const draft = normalizePublisherPreview(body);
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select id from accounts where id=$1 for update", [accountId]);
    const media = await client.query("select id,mime_type,size_bytes from user_media where id=$1 and account_id=$2 and folder in ('videos','clips')", [draft.media_id, accountId]);
    const row = media.rows?.[0];
    if (!row) { await client.query("rollback"); return fail("MEDIA_NOT_FOUND", 404); }
    if (!/^video\/(mp4|webm|quicktime|x-matroska)$/.test(row.mime_type) || !Number.isSafeInteger(Number(row.size_bytes)) || Number(row.size_bytes) <= 0) {
      await client.query("rollback"); return fail("INVALID_PUBLISHER_MEDIA", 422);
    }
    const existing = (await client.query("select id,data,version,created_at,updated_at,status,name from creator_projects where account_id=$1 and kind='stream' and status <> 'archived' and data->>'type'='publisher_draft' and data->>'request_id'=$2 for update", [accountId, requestId.toLowerCase()])).rows[0];
    if (existing) {
      const intent = comparePublishingIntent(existing.data, proposed);
      if (intent !== "same_intent") { await client.query("rollback"); return fail("PUBLISHER_REQUEST_CONFLICT", 409); }
      await client.query("commit");
      return { ok: true, mode: "draft_only", can_publish: false, created: false, draft: view(existing) };
    }
    const count = Number((await client.query("select count(*)::int as count from creator_projects where account_id=$1 and kind='stream' and status <> 'archived' and data->>'type'='publisher_draft'", [accountId])).rows[0]?.count);
    if (!Number.isSafeInteger(count) || count >= MAX_PUBLISHER_DRAFTS) { await client.query("rollback"); return fail("PUBLISHER_DRAFT_LIMIT", 429); }
    const payload = { type: "publisher_draft", request_id: requestId.toLowerCase(), request_key: proposed.request_key,
      request_fingerprint: proposed.request_fingerprint, draft, targets: proposed.targets };
    const inserted = (await client.query("insert into creator_projects(account_id,kind,name,data) values($1,'stream',$2,$3::jsonb) returning id,name,data,version,status,created_at,updated_at", [accountId, `Multi-Publisher · ${draft.title}`.slice(0, 160), JSON.stringify(payload)])).rows[0];
    await client.query("commit");
    return { ok: true, mode: "draft_only", can_publish: false, created: true, draft: view(inserted) };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    if (error?.code === "22P02") return fail("INVALID_PUBLISHING_IDENTITY", 400);
    throw error;
  } finally { client.release(); }
}

export async function listPublisherDrafts(req) {
  const account = await requireAccount(req); if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  const result = await import("./db.js").then(({ getPool }) => getPool().query("select id,name,data,version,status,created_at,updated_at from creator_projects where account_id=$1 and kind='stream' and status <> 'archived' and data->>'type'='publisher_draft' order by updated_at desc limit 50", [account.id]));
  return { ok: true, drafts: result.rows.map(view), limits: { max_drafts: MAX_PUBLISHER_DRAFTS } };
}

export async function cancelPublisherDraft(req, id, expectedVersion) {
  const account = await requireAccount(req); if (!account) return fail("AUTHENTICATION_REQUIRED", 401);
  if (!UUID.test(String(id)) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return fail("INVALID_PUBLISHER_DRAFT", 400);
  const { getPool } = await import("./db.js");
  const result = await getPool().query("update creator_projects set status='archived',version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='stream' and status <> 'archived' and data->>'type'='publisher_draft' and version=$3 returning id", [id, account.id, expectedVersion]);
  return result.rowCount ? { ok: true, canceled: true } : fail("PUBLISHER_DRAFT_VERSION_CONFLICT", 409);
}

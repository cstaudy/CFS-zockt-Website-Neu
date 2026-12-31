import { randomUUID } from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { enqueueWebsiteEvent } from "./ecosystem-event-outbox.js";
import { revokeMusicShareInTransaction } from "./ecosystem-media.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = new Set(["general", "arrangement", "mix", "vocal", "instrument", "transition", "strength"]);
const isLoopback = address => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(String(address || "").toLowerCase());

export function musicFeedbackLocalEnabled(req, env = process.env) {
  const host = String(req?.headers?.host || "").toLowerCase();
  return env.CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED === "local" && env.NODE_ENV !== "production" && !env.RENDER &&
    isLoopback(req?.socket?.remoteAddress) && /^(127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host);
}

function bad(error, status = 400) { return { error, status }; }
function validName(value) { const name = typeof value === "string" ? value.trim() : ""; return name && name.length <= 120 && !/[\u0000-\u001f\u007f]/.test(name) ? name : null; }
function normalizeTracks(value) {
  if (!Array.isArray(value) || value.length > 10) return null;
  const seen = new Set();
  const rows = [];
  for (let position = 0; position < value.length; position += 1) {
    const item = value[position];
    if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).some(key => key !== "asset_id") || !UUID.test(String(item.asset_id || ""))) return null;
    const assetId = String(item.asset_id).toLowerCase();
    if (seen.has(assetId)) return null;
    seen.add(assetId); rows.push({ assetId, position });
  }
  return rows;
}
function normalizeNotes(value, trackIds) {
  if (!Array.isArray(value) || value.length > 500) return null;
  const ids = new Set();
  const rows = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).some(key => !["id", "asset_id", "time_ms", "category", "body"].includes(key))) return null;
    const id = item.id === undefined ? randomUUID() : String(item.id).toLowerCase();
    const assetId = String(item.asset_id || "").toLowerCase();
    const category = item.category === undefined ? "general" : String(item.category);
    const body = typeof item.body === "string" ? item.body.trim() : "";
    if (!UUID.test(id) || ids.has(id) || !trackIds.has(assetId) || !Number.isSafeInteger(item.time_ms) || item.time_ms < 0 || item.time_ms > 86400000 ||
        !CATEGORIES.has(category) || !body || body.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body)) return null;
    ids.add(id); rows.push({ id, assetId, timeMs: item.time_ms, category, body });
  }
  return rows;
}

async function ownedAccount(req) {
  const account = await requireAccount(req);
  return account || null;
}

async function readProject(client, accountId, projectId) {
  const project = (await client.query(
    "select id,name,version,created_at,updated_at from creator_music_feedback_projects where id=$1 and account_id=$2",
    [projectId, accountId]
  )).rows[0];
  if (!project) return null;
  const tracks = (await client.query(
    `select t.id,t.asset_id,t.position,a.name,a.mime_type,a.size_bytes
       from creator_music_feedback_tracks t join creator_assets a on a.id=t.asset_id and a.account_id=t.account_id
      where t.project_id=$1 and t.account_id=$2 order by t.position`, [projectId, accountId]
  )).rows;
  const notes = (await client.query(
    `select n.id,n.track_id,t.asset_id,n.time_ms,n.category,n.body,n.created_at,n.updated_at
       from creator_music_feedback_notes n join creator_music_feedback_tracks t
         on t.id=n.track_id and t.project_id=n.project_id and t.account_id=n.account_id
      where n.project_id=$1 and n.account_id=$2 order by n.time_ms,n.created_at`, [projectId, accountId]
  )).rows;
  return { ...project, tracks, notes };
}

export async function listMusicFeedbackProjects(req) {
  const account = await ownedAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  const rows = (await getPool().query(
    `select p.id,p.name,p.version,p.created_at,p.updated_at,
            (select count(*)::int from creator_music_feedback_tracks t where t.project_id=p.id and t.account_id=p.account_id) as track_count,
            (select count(*)::int from creator_music_feedback_notes n where n.project_id=p.id and n.account_id=p.account_id) as note_count
       from creator_music_feedback_projects p where p.account_id=$1 order by p.updated_at desc limit 100`, [account.id]
  )).rows;
  return { projects: rows };
}

export async function getMusicFeedbackProject(req, projectId) {
  const account = await ownedAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!UUID.test(String(projectId))) return bad("MUSIC_PROJECT_NOT_FOUND", 404);
  const client = await getPool().connect();
  try { const project = await readProject(client, account.id, projectId); return project ? { project } : bad("MUSIC_PROJECT_NOT_FOUND", 404); }
  finally { client.release(); }
}

export async function saveMusicFeedbackProject(req, projectId, body) {
  const account = await ownedAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["name", "expected_version", "tracks", "notes"].includes(key))) return bad("INVALID_MUSIC_PROJECT");
  const name = validName(body.name);
  const tracks = normalizeTracks(body.tracks);
  if (!name || !tracks) return bad("INVALID_MUSIC_PROJECT");
  const notes = normalizeNotes(body.notes, new Set(tracks.map(track => track.assetId)));
  if (!notes) return bad("INVALID_MUSIC_PROJECT_NOTES");
  const create = projectId === null;
  if (create ? body.expected_version !== null : (!UUID.test(String(projectId)) || !Number.isSafeInteger(body.expected_version) || body.expected_version < 1)) return bad("INVALID_MUSIC_PROJECT_VERSION");
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    let id = projectId;
    let nextVersion = 1;
    if (create) {
      id = randomUUID();
      await client.query("insert into creator_music_feedback_projects(id,account_id,name) values($1,$2,$3)", [id, account.id, name]);
    } else {
      const current = (await client.query("select version from creator_music_feedback_projects where id=$1 and account_id=$2 for update", [id, account.id])).rows[0];
      if (!current) { await client.query("rollback"); return bad("MUSIC_PROJECT_NOT_FOUND", 404); }
      if (current.version !== body.expected_version) { await client.query("rollback"); return bad("MUSIC_PROJECT_VERSION_CONFLICT", 409); }
      nextVersion = current.version + 1;
      const updated = await client.query("update creator_music_feedback_projects set name=$3,version=$4,updated_at=now() where id=$1 and account_id=$2 and version=$5 returning id", [id, account.id, name, nextVersion, current.version]);
      if (!updated.rows[0]) { await client.query("rollback"); return bad("MUSIC_PROJECT_VERSION_CONFLICT", 409); }
    }
    if (tracks.length) {
      const owned = await client.query(
        "select id from creator_assets where account_id=$1 and media_type='audio' and id=any($2::uuid[]) for key share",
        [account.id, tracks.map(track => track.assetId)]
      );
      if (owned.rows.length !== tracks.length) { await client.query("rollback"); return bad("MUSIC_AUDIO_ASSET_NOT_FOUND", 404); }
    }
    await client.query("delete from creator_music_feedback_notes where project_id=$1 and account_id=$2", [id, account.id]);
    await client.query("delete from creator_music_feedback_tracks where project_id=$1 and account_id=$2", [id, account.id]);
    const trackByAsset = new Map();
    for (const track of tracks) {
      const trackId = randomUUID(); trackByAsset.set(track.assetId, trackId);
      await client.query("insert into creator_music_feedback_tracks(id,project_id,account_id,asset_id,position) values($1,$2,$3,$4,$5)", [trackId, id, account.id, track.assetId, track.position]);
    }
    for (const note of notes) {
      await client.query("insert into creator_music_feedback_notes(id,project_id,account_id,track_id,time_ms,category,body) values($1,$2,$3,$4,$5,$6,$7)", [note.id, id, account.id, trackByAsset.get(note.assetId), note.timeMs, note.category, note.body]);
    }
    const project = await readProject(client, account.id, id);
    await client.query("commit");
    return { project };
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

export async function deleteMusicFeedbackProject(req, projectId, expectedVersion) {
  const account = await ownedAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!UUID.test(String(projectId)) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return bad("INVALID_MUSIC_PROJECT_VERSION");
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await deleteMusicFeedbackProjectInTransaction(client, { projectId, accountId: account.id, expectedVersion });
    if (result.error) { await client.query("rollback"); return result; }
    await client.query("commit");
    return result;
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

/** Delete a project, revoke its active grants, and enqueue terminal notices atomically. */
export async function deleteMusicFeedbackProjectInTransaction(client, { projectId, accountId, expectedVersion }, env = process.env) {
  if (!UUID.test(String(projectId)) || !UUID.test(String(accountId)) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return bad("INVALID_MUSIC_PROJECT_VERSION");
  const current = (await client.query("select version from creator_music_feedback_projects where id=$1 and account_id=$2 for update", [projectId, accountId])).rows[0];
  if (!current) return bad("MUSIC_PROJECT_NOT_FOUND", 404);
  if (Number(current.version) !== expectedVersion) return bad("MUSIC_PROJECT_VERSION_CONFLICT", 409);
  if (!Number.isSafeInteger(Number(current.version) + 1)) return bad("MUSIC_PROJECT_VERSION_CONFLICT", 409);
  const grants = (await client.query("select id,version from creator_music_share_grants where project_id=$1 and owner_account_id=$2 and status='active' order by id for update", [projectId, accountId])).rows;
  for (const grant of grants) {
    const revoked = await revokeMusicShareInTransaction(client, { shareId: grant.id, ownerAccountId: accountId, expectedVersion: Number(grant.version) }, env);
    if (revoked.error) throw Object.assign(new Error("MUSIC_PROJECT_GRANT_REVOCATION_FAILED"), { code: revoked.error });
  }
  const deleted = await client.query("delete from creator_music_feedback_projects where id=$1 and account_id=$2 and version=$3 returning id", [projectId, accountId, expectedVersion]);
  if (!deleted.rowCount) return bad("MUSIC_PROJECT_VERSION_CONFLICT", 409);
  await enqueueWebsiteEvent(client, { eventType: "listening_project.deleted", objectId: projectId, objectVersion: expectedVersion + 1 }, env);
  return { ok: true, deleted: true, version: expectedVersion + 1, revoked_share_count: grants.length };
}

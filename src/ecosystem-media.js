import { createHash, createHmac, createPublicKey, randomUUID, timingSafeEqual } from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { localIdentityConfig } from "./cfscord-identity-transactions.js";
import { verifyIdentityAssertion } from "./cfscord-identity-code.js";
import { enqueueWebsiteEvent, enqueueWebsiteLinkEvent } from "./ecosystem-event-outbox.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NONCE = /^[A-Za-z0-9_-]{22,64}$/;
const CATEGORIES = new Set(["overall", "sound_quality", "mixing", "mastering", "vocals", "instrumentation", "song_structure", "creativity", "emotion_atmosphere"]);
const MAX_RANGE_BYTES = 8 * 1024 * 1024;
const isLoopback = address => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(String(address || "").toLowerCase());
const sha256 = value => createHash("sha256").update(value).digest("hex");

function bad(error, status = 400) { return { error, status }; }
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}
function validId(value) { return typeof value === "string" && UUID.test(value); }
function validCFScordId(value) { return typeof value === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(value); }
function keyFrom(env = process.env) {
  if (env.CFS_ECOSYSTEM_RESTORE_SAFE_MODE === "true" || env.CFS_ECOSYSTEM_MEDIA_ENABLED !== "local" || env.NODE_ENV === "production" || env.RENDER) return null;
  const raw = String(env.CFS_ECOSYSTEM_CFSCORD_SHARED_KEY || "");
  if (!/^[a-f0-9]{64}$/i.test(raw)) return null;
  return Buffer.from(raw, "hex");
}
export function ecosystemMediaLocalEnabled(req, env = process.env) {
  const host = String(req?.headers?.host || "").toLowerCase();
  return Boolean(keyFrom(env) && isLoopback(req?.socket?.remoteAddress) && /^(127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host));
}
function constantHexEqual(left, right) {
  if (!/^[a-f0-9]{64}$/i.test(String(left || "")) || !/^[a-f0-9]{64}$/i.test(String(right || ""))) return false;
  const a = Buffer.from(left, "hex"), b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
export function signEcosystemProductRequest({ key, product = "cfscord", timestamp, nonce, method, path, range = "", body = {} }) {
  if (!Buffer.isBuffer(key) || key.length !== 32 || product !== "cfscord" || !/^\d{10}$/.test(String(timestamp)) || !NONCE.test(String(nonce)) || !/^\/(?:[A-Za-z0-9._~!$&'()*+,;=:@%-]+\/?)*$/.test(path) || !/^[A-Z]+$/.test(String(method).toUpperCase()) || (range && String(range).length > 100)) throw new Error("ECOSYSTEM_REQUEST_INVALID");
  const bodyHash = sha256(Buffer.from(stable(body), "utf8"));
  const canonical = ["cfs-ecosystem-media-v1", product, timestamp, nonce, String(method).toUpperCase(), path, String(range), bodyHash].join("\n");
  return createHmac("sha256", key).update(canonical).digest("hex");
}
async function verifyProductRequest(req, { body = {}, method, path, range = "" }) {
  const key = keyFrom();
  if (!key || !req || req.method !== method || req.url !== path) return bad("ECOSYSTEM_REQUEST_INVALID", 400);
  const product = String(req.headers["x-cfs-product"] || ""), timestamp = String(req.headers["x-cfs-timestamp"] || ""), nonce = String(req.headers["x-cfs-nonce"] || ""), supplied = String(req.headers["x-cfs-signature"] || "");
  const rangeHeader = String(req.headers.range || "");
  if (product !== "cfscord" || !/^\d{10}$/.test(timestamp) || !NONCE.test(nonce) || rangeHeader !== String(range) || Math.abs(Date.now() - Number(timestamp) * 1000) > 30_000) return bad("ECOSYSTEM_REQUEST_INVALID", 401);
  let expected;
  try { expected = signEcosystemProductRequest({ key, product, timestamp, nonce, method, path, range, body }); } catch { return bad("ECOSYSTEM_REQUEST_INVALID", 401); }
  if (!constantHexEqual(supplied, expected)) return bad("ECOSYSTEM_REQUEST_INVALID", 401);
  const pool = getPool();
  if (process.env.CFS_ECOSYSTEM_RUNTIME === "local" && process.env.CFS_ACCOUNT_DELETION_ENABLED === "local"
      && process.env.NODE_ENV !== "production" && !process.env.RENDER && typeof body.website_subject === "string") {
    try {
      const pending = await pool.query("select 1 from account_deletion_jobs where account_id=$1 and state <> 'completed' limit 1", [body.website_subject]);
      if (pending.rowCount) return bad("ACCOUNT_DELETION_IN_PROGRESS", 403);
    } catch { return bad("ECOSYSTEM_AUTHORIZATION_UNAVAILABLE", 503); }
  }
  const nonceHash = sha256(`cfs-ecosystem-media-nonce-v1\0${nonce}`);
  try {
    await pool.query("delete from ecosystem_product_request_nonces where expires_at <= now()");
    const inserted = await pool.query("insert into ecosystem_product_request_nonces(product,nonce_hash,expires_at) values('cfscord',$1,now()+interval '5 minutes') on conflict do nothing returning nonce_hash", [nonceHash]);
    if (!inserted.rowCount) return bad("ECOSYSTEM_REQUEST_REPLAYED", 401);
  } catch { return bad("ECOSYSTEM_AUTHORIZATION_UNAVAILABLE", 503); }
  return { ok: true };
}
function normalizeRatings(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some(key => !CATEGORIES.has(key))) return null;
  const out = {};
  for (const [key, rating] of Object.entries(value)) {
    if (rating === null || rating === "") continue;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
    out[key] = rating;
  }
  return out;
}
function normalizeComments(value) {
  if (!Array.isArray(value) || value.length > 500) return null;
  const seen = new Set(), out = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).some(key => !["id", "time_ms", "body", "status"].includes(key)) || !validId(item.id) || seen.has(item.id) || !Number.isSafeInteger(item.time_ms) || item.time_ms < 0 || item.time_ms > 86_400_000 || typeof item.body !== "string" || !item.body.trim() || item.body.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(item.body) || !["visible", "reported", "hidden", "deleted"].includes(item.status)) return null;
    seen.add(item.id); out.push({ id: item.id, time_ms: item.time_ms, body: item.body.trim(), status: item.status });
  }
  return out;
}
async function activeLink(pool, websiteSubject, cfscordAccountId) {
  return (await pool.query(`select version from cfscord_account_links
    where website_account_id=$1 and cfscord_account_id=$2 and status='active' and revoked_at is null`, [websiteSubject, cfscordAccountId])).rows[0] || null;
}

export async function activateCFScordLink(req, body, requestPath) {
  if (!ecosystemMediaLocalEnabled(req) || !body || typeof body !== "object" || !validCFScordId(body.cfscord_account_id) || typeof body.identity_assertion !== "string" || body.identity_assertion.length > 4096) return bad("ECOSYSTEM_LINK_INVALID", 400);
  const auth = await verifyProductRequest(req, { body, method: "POST", path: requestPath });
  if (auth.error) return auth;
  const config = localIdentityConfig();
  if (!config) return bad("ECOSYSTEM_AUTHORIZATION_UNAVAILABLE", 503);
  let identity;
  try {
    const publicKey = createPublicKey(config.privateKey).export({ format: "pem", type: "spki" });
    identity = verifyIdentityAssertion(body.identity_assertion, { publicKey, clientId: config.clientId });
  } catch { return bad("ECOSYSTEM_IDENTITY_PROOF_INVALID", 401); }
  const pool = getPool(), proofHash = sha256(`cfs-ecosystem-link-proof-v1\0${identity.jti}`), client = await pool.connect();
  try {
    await client.query("begin");
    const deletionFence = await client.query("select 1 from ecosystem_account_deletion_fences where subject_hash=$1 limit 1", [sha256(`cfscord-account-deletion\0${identity.sub}`)]);
    if (deletionFence.rowCount) { await client.query("rollback"); return bad("CFSCORD_ACCOUNT_DELETION_FENCED", 403); }
    if (process.env.CFS_ECOSYSTEM_RUNTIME === "local" && process.env.CFS_ACCOUNT_DELETION_ENABLED === "local"
        && process.env.NODE_ENV !== "production" && !process.env.RENDER) {
      const deleting = await client.query("select 1 from account_deletion_jobs where account_id=$1 and state <> 'completed' limit 1", [identity.sub]);
      if (deleting.rowCount) { await client.query("rollback"); return bad("ACCOUNT_DELETION_IN_PROGRESS", 403); }
    }
    const account = (await client.query("select id from accounts where id=$1 and email_verified_at is not null for key share", [identity.sub])).rows[0];
    if (!account) { await client.query("rollback"); return bad("VERIFIED_ACCOUNT_REQUIRED", 403); }
    const active = await client.query(`select website_account_id,cfscord_account_id,version,proof_jti_hash from cfscord_account_links
      where status='active' and (website_account_id=$1 or cfscord_account_id=$2) for update`, [identity.sub, body.cfscord_account_id]);
    if (active.rows.some(row => row.website_account_id !== identity.sub || row.cfscord_account_id !== body.cfscord_account_id)) { await client.query("rollback"); return bad("ECOSYSTEM_LINK_CONFLICT", 409); }
    const existing = active.rows[0];
    if (existing) { await client.query("commit"); return { ok: true, linked: true, version: Number(existing.version), idempotent: true }; }
    const proofUsed = await client.query("select 1 from cfscord_account_links where proof_jti_hash=$1", [proofHash]);
    if (proofUsed.rowCount) { await client.query("rollback"); return bad("ECOSYSTEM_IDENTITY_PROOF_REPLAYED", 401); }
    const versionRow = await client.query("select coalesce(max(version),0)+1 as next_version from cfscord_account_links where website_account_id=$1 and cfscord_account_id=$2", [identity.sub, body.cfscord_account_id]);
    const version = Number(versionRow.rows[0].next_version);
    await client.query(`insert into cfscord_account_links(website_account_id,cfscord_account_id,version,status,proof_jti_hash)
      values($1,$2,$3,'active',$4)`, [identity.sub, body.cfscord_account_id, version, proofHash]);
    await enqueueWebsiteLinkEvent(client, { eventType: "account.link.version_changed", websiteAccountId: identity.sub,
      cfscordAccountId: body.cfscord_account_id, linkVersion: version });
    await client.query("commit");
    return { ok: true, linked: true, version };
  } catch (error) { await client.query("rollback").catch(() => {}); if (error?.code === "23505") return bad("ECOSYSTEM_LINK_CONFLICT", 409); throw error; }
  finally { client.release(); }
}

export async function listCFScordMusic(req, body, requestPath) {
  if (!ecosystemMediaLocalEnabled(req) || !body || !validCFScordId(body.cfscord_account_id) || !validId(body.website_subject)) return bad("ECOSYSTEM_REQUEST_INVALID", 400);
  const auth = await verifyProductRequest(req, { body, method: "POST", path: requestPath });
  if (auth.error) return auth;
  const pool = getPool(), link = await activeLink(pool, body.website_subject, body.cfscord_account_id);
  if (!link) return bad("ECOSYSTEM_LINK_REQUIRED", 403);
  const rows = (await pool.query(`select g.id as share_id,g.version as share_version,g.expires_at,g.project_id,g.asset_id,
      case when g.project_id is null then a.name else p.name end as title,
      case when g.project_id is null then jsonb_build_array(jsonb_build_object('asset_id',a.id,'name',a.name,'mime_type',a.mime_type,'size_bytes',a.size_bytes,'position',0))
           else coalesce((select jsonb_agg(jsonb_build_object('asset_id',track.asset_id,'name',asset.name,'mime_type',asset.mime_type,'size_bytes',asset.size_bytes,'position',track.position) order by track.position)
             from creator_music_feedback_tracks track join creator_assets asset on asset.id=track.asset_id and asset.account_id=track.account_id
             where track.project_id=p.id and track.account_id=p.account_id), '[]'::jsonb) end as tracks
    from creator_music_share_grants g
    join cfscord_account_links l on l.website_account_id=g.recipient_website_account_id and l.cfscord_account_id=g.recipient_cfscord_account_id and l.version=g.link_version and l.status='active' and l.revoked_at is null
    left join creator_music_feedback_projects p on p.id=g.project_id and p.account_id=g.owner_account_id
    left join creator_assets a on a.id=g.asset_id and a.account_id=g.owner_account_id
    where g.recipient_cfscord_account_id=$1 and g.recipient_website_account_id=$2 and g.status='active'
      and (g.expires_at is null or g.expires_at>now()) and ((g.project_id is not null and p.id is not null) or (g.asset_id is not null and a.id is not null))
    order by g.created_at desc limit 200`, [body.cfscord_account_id, body.website_subject])).rows;
  const community = (await pool.query(`select viewer.id as viewer_share_id,review.source_review_id as id,review.share_id as source_share_id,
      review.source_version as version,review.moderation_status as status,review.ratings,
      review.comments,review.source_updated_at as updated_at
    from creator_music_share_grants viewer
    join cfscord_account_links viewer_link on viewer_link.website_account_id=viewer.recipient_website_account_id and viewer_link.cfscord_account_id=viewer.recipient_cfscord_account_id and viewer_link.version=viewer.link_version and viewer_link.status='active' and viewer_link.revoked_at is null
    join creator_music_review_projection review on (viewer.project_id is not null and review.project_id=viewer.project_id) or (viewer.asset_id is not null and review.asset_id=viewer.asset_id)
    join creator_music_share_grants source_grant on source_grant.id=review.share_id and source_grant.status='active' and (source_grant.expires_at is null or source_grant.expires_at>now())
    join cfscord_account_links source_link on source_link.website_account_id=source_grant.recipient_website_account_id and source_link.cfscord_account_id=source_grant.recipient_cfscord_account_id and source_link.version=source_grant.link_version and source_link.status='active' and source_link.revoked_at is null
    where viewer.recipient_cfscord_account_id=$1 and viewer.recipient_website_account_id=$2 and viewer.status='active' and (viewer.expires_at is null or viewer.expires_at>now())
      and review.reviewer_website_account_id<>$2 and review.moderation_status='visible'
    order by review.source_updated_at desc,review.source_review_id limit 500`, [body.cfscord_account_id, body.website_subject])).rows;
  const byShare = new Map();
  for (const review of community) {
    const list = byShare.get(review.viewer_share_id) || [];
    list.push({ id: review.id, source_share_id: review.source_share_id, version: Number(review.version), ratings: review.ratings || {},
      comments: Array.isArray(review.comments) ? review.comments.filter(comment => comment && comment.status === "visible").map(({ id, time_ms, body: text }) => ({ id, time_ms: Number(time_ms), body: text })) : [], updated_at: review.updated_at });
    byShare.set(review.viewer_share_id,list);
  }
  return { ok: true, shares: rows.map(row => ({ ...row, tracks: row.tracks || [], community_reviews: byShare.get(row.share_id) || [] })) };
}

export async function authorizeCFScordMedia(req, body, shareId, requestPath, range) {
  if (!ecosystemMediaLocalEnabled(req) || !validId(shareId) || !body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["cfscord_account_id", "website_subject", "asset_id"].includes(key)) || !validCFScordId(body.cfscord_account_id) || !validId(body.website_subject) || (body.asset_id !== undefined && !validId(body.asset_id))) return bad("ECOSYSTEM_REQUEST_INVALID", 400);
  const auth = await verifyProductRequest(req, { body, method: "POST", path: requestPath, range });
  if (auth.error) return auth;
  const result = await getPool().query(`select asset.id,asset.storage_path,asset.mime_type,asset.size_bytes
    from creator_music_share_grants g
    join cfscord_account_links l on l.website_account_id=g.recipient_website_account_id and l.cfscord_account_id=g.recipient_cfscord_account_id and l.version=g.link_version and l.status='active' and l.revoked_at is null
    join creator_assets asset on asset.account_id=g.owner_account_id and asset.media_type='audio'
      and (asset.id=g.asset_id or exists(select 1 from creator_music_feedback_tracks t where t.project_id=g.project_id and t.account_id=g.owner_account_id and t.asset_id=asset.id))
    where g.id=$1 and g.recipient_cfscord_account_id=$2 and g.recipient_website_account_id=$3 and g.status='active'
      and (g.expires_at is null or g.expires_at>now()) and ($4::uuid is null or asset.id=$4)`, [shareId, body.cfscord_account_id, body.website_subject, body.asset_id || null]);
  if (!result.rows.length) return bad("SHARED_MEDIA_NOT_AVAILABLE", 404);
  if (result.rows.length !== 1) return bad("SHARED_MEDIA_AMBIGUOUS", 409);
  return { ok: true, asset: result.rows[0], max_range_bytes: MAX_RANGE_BYTES };
}

export async function createMusicShare(req, body) {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["cfscord_account_id", "project_id", "asset_id", "expires_at"].includes(key)) || !validCFScordId(body.cfscord_account_id) || Boolean(body.project_id) === Boolean(body.asset_id) || (body.project_id && !validId(body.project_id)) || (body.asset_id && !validId(body.asset_id))) return bad("INVALID_MUSIC_SHARE", 400);
  let expiresAt = null;
  if (body.expires_at !== undefined && body.expires_at !== null) {
    const date = new Date(body.expires_at);
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now() || date.getTime() > Date.now() + 365 * 86400_000) return bad("INVALID_MUSIC_SHARE_EXPIRY", 400);
    expiresAt = date;
  }
  const pool = getPool(), client = await pool.connect();
  try {
    await client.query("begin");
    const link = (await client.query(`select website_account_id,cfscord_account_id,version from cfscord_account_links
      where cfscord_account_id=$1 and status='active' and revoked_at is null for key share`, [body.cfscord_account_id])).rows[0];
    if (!link || link.website_account_id === account.id) { await client.query("rollback"); return bad("ACTIVE_RECIPIENT_LINK_REQUIRED", 403); }
    const owned = body.project_id
      ? await client.query("select id from creator_music_feedback_projects where id=$1 and account_id=$2 for key share", [body.project_id, account.id])
      : await client.query("select id from creator_assets where id=$1 and account_id=$2 and media_type='audio' for key share", [body.asset_id, account.id]);
    if (!owned.rowCount) { await client.query("rollback"); return bad("MUSIC_RESOURCE_NOT_FOUND", 404); }
    const row = (await client.query(`insert into creator_music_share_grants(owner_account_id,recipient_website_account_id,recipient_cfscord_account_id,link_version,project_id,asset_id,expires_at)
      values($1,$2,$3,$4,$5,$6,$7) returning id,version,status,expires_at,created_at`, [account.id, link.website_account_id, link.cfscord_account_id, link.version, body.project_id || null, body.asset_id || null, expiresAt])).rows[0];
    await client.query("insert into creator_music_share_audit(share_id,owner_account_id,actor_account_id,action,safe_detail) values($1,$2,$2,'grant_created',$3::jsonb)", [row.id, account.id, JSON.stringify({ resource_kind: body.project_id ? "project" : "audio_asset", recipient_link_version: Number(link.version) })]);
    await enqueueWebsiteEvent(client, { eventType: "media_share.created", objectId: row.id, objectVersion: Number(row.version) });
    await client.query("commit");
    return { ok: true, share: { ...row, project_id: body.project_id || null, asset_id: body.asset_id || null } };
  } catch (error) { await client.query("rollback").catch(() => {}); if (error?.code === "23505") return bad("MUSIC_SHARE_ALREADY_ACTIVE", 409); throw error; }
  finally { client.release(); }
}

export async function listOwnerMusicShares(req) {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  const rows = (await getPool().query(`select g.id,g.project_id,g.asset_id,g.status,g.created_at,g.expires_at,g.revoked_at,g.version,
      coalesce(p.name,a.name) as resource_name,l.cfscord_account_id,l.version as link_version
    from creator_music_share_grants g
    join cfscord_account_links l on l.website_account_id=g.recipient_website_account_id and l.cfscord_account_id=g.recipient_cfscord_account_id and l.version=g.link_version
    left join creator_music_feedback_projects p on p.id=g.project_id and p.account_id=g.owner_account_id
    left join creator_assets a on a.id=g.asset_id and a.account_id=g.owner_account_id
    where g.owner_account_id=$1 order by g.created_at desc limit 200`, [account.id])).rows;
  return { ok: true, shares: rows };
}

export async function listOwnerCFScordLinks(req) {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  const rows = (await getPool().query("select cfscord_account_id,version,linked_at from cfscord_account_links where website_account_id=$1 and status='active' and revoked_at is null order by linked_at desc", [account.id])).rows;
  return { ok: true, links: rows };
}

export async function revokeMusicShare(req, shareId, expectedVersion) {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!validId(shareId) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return bad("INVALID_MUSIC_SHARE", 400);
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await revokeMusicShareInTransaction(client, { shareId, ownerAccountId: account.id, expectedVersion });
    if (result.error) { await client.query("rollback"); return result; }
    await client.query("commit");
    return result;
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

/** Change only the expiry of a still-active share; identity and resource binding are immutable. */
export async function changeMusicShare(req, shareId, expectedVersion, body) {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!validId(shareId) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1
      || !body || typeof body !== "object" || Array.isArray(body)
      || Object.keys(body).length !== 1 || !Object.hasOwn(body, "expires_at")) return bad("INVALID_MUSIC_SHARE", 400);
  let expiresAt = null;
  if (body.expires_at !== null) {
    const date = new Date(body.expires_at);
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now() || date.getTime() > Date.now() + 365 * 86400_000) return bad("INVALID_MUSIC_SHARE_EXPIRY", 400);
    expiresAt = date;
  }
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await changeMusicShareInTransaction(client, { shareId, ownerAccountId: account.id, expectedVersion, expiresAt });
    if (result.error) { await client.query("rollback"); return result; }
    await client.query("commit");
    return result;
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

/** Caller must invoke this with the owner's Website transaction client. */
export async function changeMusicShareInTransaction(client, { shareId, ownerAccountId, expectedVersion, expiresAt }, env = process.env) {
  if (!validId(shareId) || !validId(ownerAccountId) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1
      || (expiresAt !== null && (!(expiresAt instanceof Date) || !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now() || expiresAt.getTime() > Date.now() + 365 * 86400_000))) return bad("INVALID_MUSIC_SHARE", 400);
  const row = (await client.query(`update creator_music_share_grants set expires_at=$4,version=version+1
    where id=$1 and owner_account_id=$2 and status='active' and version=$3
      and (expires_at is null or expires_at>now()) and expires_at is distinct from $4
    returning id,version,expires_at`, [shareId, ownerAccountId, expectedVersion, expiresAt])).rows[0];
  if (!row) {
    const current = (await client.query("select status,version,expires_at from creator_music_share_grants where id=$1 and owner_account_id=$2", [shareId, ownerAccountId])).rows[0];
    if (!current) return bad("MUSIC_SHARE_NOT_FOUND", 404);
    if (current.status !== "active" || (current.expires_at && new Date(current.expires_at).getTime() <= Date.now())) return bad("MUSIC_SHARE_TERMINAL", 409);
    return bad("MUSIC_SHARE_VERSION_CONFLICT", 409);
  }
  await client.query("insert into creator_music_share_audit(share_id,owner_account_id,actor_account_id,action,safe_detail) values($1,$2,$2,'grant_changed',$3::jsonb)", [shareId, ownerAccountId, JSON.stringify({ version: Number(row.version), expires_at: row.expires_at ? new Date(row.expires_at).toISOString() : null })]);
  await enqueueWebsiteEvent(client, { eventType: "media_share.changed", objectId: row.id, objectVersion: Number(row.version) }, env);
  return { ok: true, changed: true, share: { id: row.id, version: Number(row.version), expires_at: row.expires_at } };
}

/**
 * Atomically terminalize due grants and persist their minimal expiry events.
 * The grant authorization query also checks expires_at synchronously, so a
 * delayed worker can never extend the permission window.
 */
export async function expireMusicSharesInBatch(pool, { limit = 50, env = process.env } = {}) {
  if (!pool || typeof pool.connect !== "function" || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error("MUSIC_SHARE_EXPIRY_OPTIONS_INVALID");
  if (env.CFS_ECOSYSTEM_RUNTIME !== "local" || env.CFS_ECOSYSTEM_EVENTS_ENABLED !== "local" || env.NODE_ENV === "production" || env.RENDER) return { expired: 0, disabled: true };
  const client = await pool.connect();
  try {
    await client.query("begin");
    const rows = (await client.query(`with due as (
      select id from creator_music_share_grants where status='active' and expires_at is not null and expires_at<=now()
      order by expires_at,id for update skip locked limit $1
    ) update creator_music_share_grants g set status='expired',revoked_at=now(),version=g.version+1
      from due where g.id=due.id and g.status='active' and g.expires_at<=now()
      returning g.id,g.owner_account_id,g.version`, [limit])).rows;
    for (const row of rows) {
      await client.query("delete from creator_music_review_projection where share_id=$1", [row.id]);
      await client.query("insert into creator_music_share_audit(share_id,owner_account_id,action,safe_detail) values($1,$2,'grant_expired',$3::jsonb)", [row.id, row.owner_account_id, JSON.stringify({ version: Number(row.version) })]);
      await enqueueWebsiteEvent(client, { eventType: "media_share.expired", objectId: row.id, objectVersion: Number(row.version) }, env);
    }
    await client.query("commit");
    return { expired: rows.length, disabled: false };
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

/** Use only inside the caller's Website transaction; business state and revoke event commit together. */
export async function revokeMusicShareInTransaction(client, { shareId, ownerAccountId, expectedVersion }, env = process.env) {
  if (!validId(shareId) || !validId(ownerAccountId) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return bad("INVALID_MUSIC_SHARE", 400);
  const row = (await client.query("update creator_music_share_grants set status='revoked',revoked_at=now(),version=version+1 where id=$1 and owner_account_id=$2 and status='active' and version=$3 returning id,version", [shareId, ownerAccountId, expectedVersion])).rows[0];
  if (!row) { const current = await client.query("select status,version from creator_music_share_grants where id=$1 and owner_account_id=$2", [shareId, ownerAccountId]); return current.rows[0] ? bad("MUSIC_SHARE_VERSION_CONFLICT", 409) : bad("MUSIC_SHARE_NOT_FOUND", 404); }
  await client.query("delete from creator_music_review_projection where share_id=$1", [shareId]);
  await client.query("insert into creator_music_share_audit(share_id,owner_account_id,actor_account_id,action) values($1,$2,$2,'grant_revoked')", [shareId, ownerAccountId]);
  await enqueueWebsiteEvent(client, { eventType: "media_share.revoked", objectId: row.id, objectVersion: Number(row.version) }, env);
  return { ok: true, revoked: true, version: Number(row.version) };
}

export async function revokeCFScordLink(req) {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await revokeCFScordLinksInTransaction(client, { websiteAccountId: account.id });
    await client.query("commit");
    return result;
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

/** Atomically revoke matching links, their grants/projections, audit rows and recipient notices. */
export async function revokeCFScordLinksInTransaction(client, { websiteAccountId, cfscordAccountId = null }, env = process.env) {
  if (!validId(websiteAccountId) || (cfscordAccountId !== null && !validCFScordId(cfscordAccountId))) return bad("ECOSYSTEM_REQUEST_INVALID", 400);
  const links = (await client.query(`update cfscord_account_links set status='revoked',revoked_at=now()
    where website_account_id=$1 and status='active' and ($2::text is null or cfscord_account_id=$2)
    returning website_account_id,cfscord_account_id,version`, [websiteAccountId, cfscordAccountId])).rows;
  for (const link of links) {
    const version = Number(link.version);
    const shares = (await client.query("update creator_music_share_grants set status='revoked',revoked_at=now(),version=version+1 where recipient_website_account_id=$1 and recipient_cfscord_account_id=$2 and link_version=$3 and status='active' returning id", [websiteAccountId, link.cfscord_account_id, version])).rows;
    await client.query("delete from creator_music_review_projection where share_id=any($1::uuid[])", [shares.map(row => row.id)]);
    await client.query("insert into creator_music_share_audit(owner_account_id,actor_account_id,action,safe_detail) values($1,$1,'link_revoked',$2::jsonb)", [websiteAccountId, JSON.stringify({ revoked_share_count: shares.length })]);
    await enqueueWebsiteLinkEvent(client, { eventType: "account.link.unlinked", websiteAccountId,
      cfscordAccountId: link.cfscord_account_id, linkVersion: version }, env);
  }
  return { ok: true, revoked: links.length > 0, revoked_links: links.length };
}

export async function revokeCFScordLinkFromProduct(req, body, requestPath) {
  if (!ecosystemMediaLocalEnabled(req) || !body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["cfscord_account_id", "website_subject"].includes(key)) || !validCFScordId(body.cfscord_account_id) || !validId(body.website_subject)) return bad("ECOSYSTEM_REQUEST_INVALID", 400);
  const auth = await verifyProductRequest(req, { body, method: "POST", path: requestPath });
  if (auth.error) return auth;
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await revokeCFScordLinksInTransaction(client, { websiteAccountId: body.website_subject,
      cfscordAccountId: body.cfscord_account_id });
    if (result.error) { await client.query("rollback"); return result; }
    await client.query("commit");
    return result;
  } catch { await client.query("rollback").catch(() => {}); return bad("ECOSYSTEM_AUTHORIZATION_UNAVAILABLE", 503); }
  finally { client.release(); }
}

export async function syncCFScordReview(req, body, requestPath) {
  if (!ecosystemMediaLocalEnabled(req) || !body || typeof body !== "object" || Object.keys(body).some(key => !["cfscord_account_id", "website_subject", "share_id", "review_id", "version", "status", "ratings", "comments"].includes(key)) || !validCFScordId(body.cfscord_account_id) || !validId(body.website_subject) || !validId(body.share_id) || !validId(body.review_id) || !Number.isSafeInteger(body.version) || body.version < 1 || !["visible", "reported", "hidden", "deleted"].includes(body.status)) return bad("INVALID_MUSIC_REVIEW_SYNC", 400);
  const auth = await verifyProductRequest(req, { body, method: "POST", path: requestPath });
  if (auth.error) return auth;
  const ratings = body.status === "deleted" ? {} : normalizeRatings(body.ratings);
  const comments = body.status === "deleted" ? [] : normalizeComments(body.comments);
  if (!ratings || !comments) return bad("INVALID_MUSIC_REVIEW_SYNC", 400);
  const contentHash = sha256(stable({ share_id: body.share_id, review_id: body.review_id, version: body.version, status: body.status, ratings, comments }));
  const pool = getPool(), client = await pool.connect();
  try {
    await client.query("begin");
    const authorized = (await client.query(`select g.id,g.project_id,g.asset_id,g.owner_account_id
      from creator_music_share_grants g
      join cfscord_account_links l on l.website_account_id=g.recipient_website_account_id and l.cfscord_account_id=g.recipient_cfscord_account_id and l.version=g.link_version and l.status='active' and l.revoked_at is null
      where g.id=$1 and g.recipient_cfscord_account_id=$2 and g.recipient_website_account_id=$3 and g.status='active' and (g.expires_at is null or g.expires_at>now()) for key share of g,l`, [body.share_id, body.cfscord_account_id, body.website_subject])).rows[0];
    if (!authorized) { await client.query("rollback"); return bad("ACTIVE_MUSIC_SHARE_REQUIRED", 403); }
    const prior = (await client.query("select source_version,payload_sha256 from creator_music_review_projection where share_id=$1 and source_review_id=$2 for update", [body.share_id, body.review_id])).rows[0];
    if (prior && Number(prior.source_version) > body.version) { await client.query("rollback"); return bad("MUSIC_REVIEW_VERSION_CONFLICT", 409); }
    if (prior && Number(prior.source_version) === body.version) {
      if (prior.payload_sha256 !== contentHash) { await client.query("rollback"); return bad("MUSIC_REVIEW_VERSION_CONFLICT", 409); }
      await client.query("commit"); return { ok: true, idempotent: true, version: body.version };
    }
    await client.query(`insert into creator_music_review_projection
      (share_id,project_id,asset_id,owner_account_id,reviewer_website_account_id,source_review_id,source_version,payload_sha256,moderation_status,ratings,comments,source_updated_at)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,now())
      on conflict(share_id,source_review_id) do update set source_version=excluded.source_version,payload_sha256=excluded.payload_sha256,
        moderation_status=excluded.moderation_status,ratings=excluded.ratings,comments=excluded.comments,source_updated_at=now(),synced_at=now()
      where creator_music_review_projection.source_version < excluded.source_version`,
    [authorized.id, authorized.project_id, authorized.asset_id, authorized.owner_account_id, body.website_subject, body.review_id, body.version, contentHash, body.status, JSON.stringify(ratings), JSON.stringify(comments)]);
    await client.query("insert into creator_music_share_audit(share_id,owner_account_id,action,safe_detail) values($1,$2,'review_projection_upserted',$3::jsonb)", [authorized.id, authorized.owner_account_id, JSON.stringify({ source_version: body.version, moderation_status: body.status })]);
    await client.query("commit");
    return { ok: true, version: body.version };
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

export async function listOwnerMusicReviews(req, resourceId, resourceKind = "project") {
  const account = await requireAccount(req);
  if (!account) return bad("AUTHENTICATION_REQUIRED", 401);
  if (!validId(resourceId) || !["project", "asset"].includes(resourceKind)) return bad("MUSIC_RESOURCE_NOT_FOUND", 404);
  const result = await getPool().query(`select r.source_review_id as id,r.source_version as version,r.moderation_status as status,
      case when r.moderation_status='visible' then r.ratings else '{}'::jsonb end as ratings,
      case when r.moderation_status='visible' then r.comments else '[]'::jsonb end as comments,
      r.source_updated_at,r.synced_at,g.id as share_id,
      coalesce(p.name,a.name) as title,
      case when g.project_id is null then jsonb_build_array(jsonb_build_object('asset_id',a.id,'name',a.name,'mime_type',a.mime_type))
        else coalesce((select jsonb_agg(jsonb_build_object('asset_id',track.asset_id,'name',asset.name,'position',track.position) order by track.position)
          from creator_music_feedback_tracks track join creator_assets asset on asset.id=track.asset_id and asset.account_id=track.account_id
          where track.project_id=p.id and track.account_id=p.account_id),'[]'::jsonb) end as tracks
    from creator_music_review_projection r join creator_music_share_grants g on g.id=r.share_id
    left join creator_music_feedback_projects p on p.id=g.project_id and p.account_id=g.owner_account_id
    left join creator_assets a on a.id=g.asset_id and a.account_id=g.owner_account_id
    where r.owner_account_id=$1 and ${resourceKind === "project" ? "r.project_id" : "r.asset_id"}=$2 order by r.source_updated_at desc limit 500`, [account.id, resourceId]);
  return { ok: true, reviews: result.rows };
}

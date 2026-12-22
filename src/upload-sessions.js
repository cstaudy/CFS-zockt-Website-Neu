import { createHash, randomUUID } from "node:crypto";

export const uploadSessionPolicy = Object.freeze({
  maxFileBytes: 16 * 1024 * 1024,
  partBytes: 256 * 1024,
  maxParts: 64,
  maxOpenSessionsPerAccount: 4,
  maxReservedBytesPerAccount: 64 * 1024 * 1024,
  lifetimeHours: 24,
  finalizeLeaseMs: 10 * 60 * 1000,
  accountStorageBytes: 512 * 1024 * 1024,
  maxAssetCount: 120,
  maxAssetBytes: 128 * 1024 * 1024,
  maxMediaCountPerFolder: 500
});

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sha256Pattern = /^[0-9a-f]{64}$/;
const assetCategories = new Set(["image", "overlay", "frame_overlay", "background", "audio", "video"]);
const assetMimes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/mp4", "video/mp4", "video/webm", "video/quicktime", "video/x-matroska"]);
const mediaMimes = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska"]);

function fail(code, status = 400) { return Object.assign(new Error(code), { code, status }); }
function input(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw fail("INVALID_UPLOAD_SESSION");
  const targetKind = body.target_kind;
  const mimeType = String(body.mime_type || "").toLowerCase();
  const name = String(body.name || "").normalize("NFC").trim();
  const size = body.expected_bytes;
  const digest = String(body.expected_sha256 || "").toLowerCase();
  if (!new Set(["asset", "media"]).has(targetKind) || !Number.isSafeInteger(size) || size < 1 || size > uploadSessionPolicy.maxFileBytes ||
      !sha256Pattern.test(digest) || name.length < 1 || name.length > 120 || /[\u0000-\u001f\u007f]/.test(name)) throw fail("INVALID_UPLOAD_SESSION");
  const partCount = Math.ceil(size / uploadSessionPolicy.partBytes);
  if (partCount < 1 || partCount > uploadSessionPolicy.maxParts) throw fail("INVALID_UPLOAD_SESSION");
  if (targetKind === "asset") {
    const categoryMatches = mimeType.startsWith("image/") ? new Set(["image", "overlay", "frame_overlay", "background"]).has(body.category)
      : mimeType.startsWith("audio/") ? body.category === "audio" : body.category === "video";
    if (!assetMimes.has(mimeType) || !assetCategories.has(body.category) || !categoryMatches) throw fail("INVALID_UPLOAD_SESSION");
    return { id: randomUUID(), targetKind, folder: null, category: body.category, name, mimeType, durationMs: null, size, digest, partCount };
  }
  if (!mediaMimes.has(mimeType) || !["videos", "clips"].includes(body.folder) ||
      (body.duration_ms !== undefined && (!Number.isSafeInteger(body.duration_ms) || body.duration_ms < 0 || body.duration_ms > 2147483647))) throw fail("INVALID_UPLOAD_SESSION");
  return { id: randomUUID(), targetKind, folder: body.folder, category: null, name, mimeType, durationMs: body.duration_ms ?? null, size, digest, partCount };
}

async function transaction(pool, fn) {
  const client = await pool.connect();
  try { await client.query("BEGIN"); const result = await fn(client); await client.query("COMMIT"); return result; }
  catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  finally { client.release(); }
}

export async function createUploadSession(pool, accountId, body) {
  const normalized = input(body);
  return transaction(pool, async client => {
    const owner = await client.query("select id from accounts where id=$1 for update", [accountId]);
    if (owner.rowCount !== 1) throw fail("AUTHENTICATION_REQUIRED", 401);
    const active = await client.query(`select count(*)::text as count, coalesce(sum(reserved_bytes),0)::text as bytes,
        count(*) filter(where target_kind=$2)::text as target_count,
        coalesce(sum(reserved_bytes) filter(where target_kind=$2),0)::text as target_bytes
      from creator_upload_sessions where account_id=$1 and status in ('open','finalizing')`, [accountId, normalized.targetKind]);
    const reservations = active.rows[0];
    if (BigInt(reservations.count) >= BigInt(uploadSessionPolicy.maxOpenSessionsPerAccount) ||
        BigInt(reservations.bytes) + BigInt(normalized.size) > BigInt(uploadSessionPolicy.maxReservedBytesPerAccount)) throw fail("UPLOAD_RESERVATION_LIMIT", 429);

    const total = await client.query(`select
        (coalesce((select sum(greatest(size_bytes,0)) from creator_assets where account_id=$1),0) +
         coalesce((select sum(greatest(size_bytes,0)) from user_media where account_id=$1),0))::text as stored_bytes`, [accountId]);
    const allReserved = BigInt(reservations.bytes) + BigInt(normalized.size);
    if (BigInt(total.rows[0].stored_bytes || "0") + allReserved > BigInt(uploadSessionPolicy.accountStorageBytes)) throw fail("ACCOUNT_STORAGE_LIMIT_REACHED", 402);

    if (normalized.targetKind === "asset") {
      const usage = await client.query(`select count(*)::text as count, coalesce(sum(greatest(size_bytes,0)),0)::text as bytes
        from creator_assets where account_id=$1`, [accountId]);
      if (BigInt(usage.rows[0].count) + BigInt(reservations.target_count) >= BigInt(uploadSessionPolicy.maxAssetCount) ||
          BigInt(usage.rows[0].bytes) + BigInt(reservations.target_bytes) + BigInt(normalized.size) > BigInt(uploadSessionPolicy.maxAssetBytes)) throw fail("ASSET_RESERVATION_LIMIT", 402);
    } else {
      const usage = await client.query(`select count(*)::text as count from user_media where account_id=$1 and folder=$2`, [accountId, normalized.folder]);
      const folderReservations = await client.query(`select count(*)::text as count from creator_upload_sessions
        where account_id=$1 and target_kind='media' and folder=$2 and status in ('open','finalizing')`, [accountId, normalized.folder]);
      if (BigInt(usage.rows[0].count) + BigInt(folderReservations.rows[0].count) >= BigInt(uploadSessionPolicy.maxMediaCountPerFolder)) throw fail("MEDIA_RESERVATION_LIMIT", 402);
    }

    const row = (await client.query(`insert into creator_upload_sessions
      (id,account_id,target_kind,folder,category,original_name,mime_type,duration_ms,expected_bytes,expected_sha256,part_size,part_count,reserved_bytes,expires_at)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$9,now()+interval '${uploadSessionPolicy.lifetimeHours} hours')
      returning id,target_kind,folder,category,original_name,mime_type,duration_ms,expected_bytes,expected_sha256,part_size,part_count,status,created_at,expires_at`,
    [normalized.id, accountId, normalized.targetKind, normalized.folder, normalized.category, normalized.name, normalized.mimeType,
      normalized.durationMs, normalized.size, normalized.digest, uploadSessionPolicy.partBytes, normalized.partCount])).rows[0];
    return { ...publicSession(row), missing_parts: Array.from({ length: row.part_count }, (_, index) => index) };
  });
}

function publicSession(row, received = []) {
  if (row.status === "completed") received = Array.from({ length: Number(row.part_count) }, (_, index) => index);
  const receivedSet = new Set(received.map(Number));
  return {
    id: row.id, target_kind: row.target_kind, folder: row.folder, category: row.category,
    name: row.original_name, mime_type: row.mime_type, expected_bytes: Number(row.expected_bytes),
    expected_sha256: row.expected_sha256, part_size: Number(row.part_size), part_count: Number(row.part_count),
    received_parts: received.map(Number), missing_parts: Array.from({ length: Number(row.part_count) }, (_, index) => index).filter(index => !receivedSet.has(index)),
    received_bytes: row.status === "completed" ? Number(row.expected_bytes) : Number(row.received_bytes || 0), status: row.status, expires_at: row.expires_at
  };
}

export async function getUploadSession(pool, accountId, id) {
  if (!uuid.test(String(id))) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
  const row = (await pool.query(`select s.*, coalesce(sum(p.size_bytes),0)::text as received_bytes,
      coalesce(array_agg(p.part_number order by p.part_number) filter(where p.part_number is not null),'{}') as received_parts
    from creator_upload_sessions s left join creator_upload_session_parts p on p.session_id=s.id and p.account_id=s.account_id
    where s.id=$1 and s.account_id=$2 group by s.id`, [id, accountId])).rows[0];
  if (!row) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
  if (row.status !== "completed" && new Date(row.expires_at).getTime() <= Date.now()) throw fail("UPLOAD_SESSION_EXPIRED", 410);
  return publicSession(row, row.received_parts || []);
}

export async function putUploadSessionPart(pool, accountId, id, partNumber, bytes) {
  if (!uuid.test(String(id)) || !Number.isSafeInteger(partNumber) || !Buffer.isBuffer(bytes) || bytes.length < 1 || bytes.length > uploadSessionPolicy.partBytes) throw fail("INVALID_UPLOAD_PART");
  const digest = createHash("sha256").update(bytes).digest("hex");
  return transaction(pool, async client => {
    const row = (await client.query("select * from creator_upload_sessions where id=$1 and account_id=$2 for update", [id, accountId])).rows[0];
    if (!row) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
    if (new Date(row.expires_at).getTime() <= Date.now()) throw fail("UPLOAD_SESSION_EXPIRED", 410);
    if (row.status !== "open") throw fail("UPLOAD_SESSION_NOT_OPEN", 409);
    if (partNumber >= row.part_count) throw fail("INVALID_UPLOAD_PART");
    const expectedSize = partNumber === row.part_count - 1 ? row.expected_bytes - partNumber * row.part_size : row.part_size;
    if (bytes.length !== expectedSize) throw fail("INVALID_UPLOAD_PART_SIZE");
    await client.query(`insert into creator_upload_session_parts(session_id,account_id,part_number,size_bytes,sha256,content)
      values($1,$2,$3,$4,$5,$6) on conflict(session_id,part_number) do nothing`, [id, accountId, partNumber, bytes.length, digest, bytes]);
    const existing = (await client.query("select size_bytes,sha256 from creator_upload_session_parts where session_id=$1 and account_id=$2 and part_number=$3", [id, accountId, partNumber])).rows[0];
    if (Number(existing.size_bytes) !== bytes.length || existing.sha256 !== digest) throw fail("UPLOAD_PART_CONFLICT", 409);
    return getUploadSession(client, accountId, id);
  });
}

export async function claimUploadSessionFinalize(pool, accountId, id) {
  if (!uuid.test(String(id))) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
  return transaction(pool, async client => {
    const session = (await client.query("select * from creator_upload_sessions where id=$1 and account_id=$2 for update", [id, accountId])).rows[0];
    if (!session) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
    if (session.status === "completed") return { completed: true, record: { kind: session.final_record_kind, id: session.final_record_id } };
    if (new Date(session.expires_at).getTime() <= Date.now()) throw fail("UPLOAD_SESSION_EXPIRED", 410);
    if (session.status === "finalizing" && Date.now() - new Date(session.finalize_started_at).getTime() < uploadSessionPolicy.finalizeLeaseMs) throw fail("UPLOAD_SESSION_FINALIZING", 409);
    const parts = (await client.query("select part_number,size_bytes,sha256,content from creator_upload_session_parts where session_id=$1 and account_id=$2 order by part_number", [id, accountId])).rows;
    if (parts.length !== session.part_count) throw Object.assign(fail("UPLOAD_PARTS_MISSING", 409), { missing_parts: Array.from({ length: session.part_count }, (_, i) => i).filter(i => !parts.some(part => Number(part.part_number) === i)) });
    let total = 0;
    const buffers = [];
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      const expectedBytes = index === session.part_count - 1 ? session.expected_bytes - index * session.part_size : session.part_size;
      const content = Buffer.from(part.content);
      if (Number(part.part_number) !== index || Number(part.size_bytes) !== expectedBytes || content.length !== expectedBytes || createHash("sha256").update(content).digest("hex") !== part.sha256) throw fail("UPLOAD_PART_INTEGRITY_FAILED", 409);
      total += content.length;
      buffers.push(content);
    }
    if (total !== session.expected_bytes) throw fail("UPLOAD_SIZE_MISMATCH", 409);
    const content = Buffer.concat(buffers, total);
    if (createHash("sha256").update(content).digest("hex") !== session.expected_sha256) throw fail("UPLOAD_CHECKSUM_MISMATCH", 422);
    await client.query("update creator_upload_sessions set status='finalizing',finalize_started_at=now() where id=$1 and account_id=$2", [id, accountId]);
    return { completed: false, session: publicSession(session, parts.map(part => Number(part.part_number))), content };
  });
}

export async function releaseUploadSessionFinalize(pool, accountId, id) {
  await pool.query(`update creator_upload_sessions set status='open',finalize_started_at=null
    where id=$1 and account_id=$2 and status='finalizing'`, [id, accountId]);
}

export async function abortUploadSession(pool, accountId, id) {
  if (!uuid.test(String(id))) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
  const result = await pool.query("delete from creator_upload_sessions where id=$1 and account_id=$2 and status in ('open','finalizing') returning id", [id, accountId]);
  if (!result.rowCount) {
    const exists = await pool.query("select status from creator_upload_sessions where id=$1 and account_id=$2", [id, accountId]);
    if (!exists.rowCount) throw fail("UPLOAD_SESSION_NOT_FOUND", 404);
    throw fail("UPLOAD_SESSION_ALREADY_COMPLETED", 409);
  }
  return { ok: true, aborted: true };
}

export async function expireUploadSessions(pool) {
  if (!pool) return 0;
  const available = (await pool.query("select to_regclass('public.creator_upload_sessions') as table_name")).rows[0]?.table_name;
  if (!available) return 0;
  const result = await pool.query("delete from creator_upload_sessions where expires_at <= now() and status in ('open','finalizing')");
  return result.rowCount || 0;
}

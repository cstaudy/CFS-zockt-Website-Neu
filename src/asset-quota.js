// These values are already advertised by GET /api/creator/widget-studio/assets.
// Enforce them on INSERT, not just in the frontend or the listing response.
export const assetQuota = Object.freeze({
  max_assets: 120,
  max_total_bytes: 128 * 1024 * 1024,
  max_account_bytes: 512 * 1024 * 1024
});

export function assetQuotaViolation(count, usedBytes, incomingBytes) {
  // The incoming byte count comes from an upload buffer, never from client metadata.
  // Reject malformed values before BigInt conversion or quota arithmetic.
  if (!Number.isSafeInteger(incomingBytes) || incomingBytes < 0) {
    return "INVALID_ASSET_SIZE";
  }
  if (BigInt(count) >= BigInt(assetQuota.max_assets)) return "ASSET_LIMIT_REACHED";
  if (BigInt(usedBytes) + BigInt(incomingBytes) > BigInt(assetQuota.max_total_bytes)) {
    return "ASSET_STORAGE_LIMIT_REACHED";
  }
  return null;
}

function quotaError(code, status) {
  return Object.assign(new Error(code), { code, status });
}

/**
 * Serialize uploads for ONE account using the existing accounts row as the
 * lock. The count, total size and INSERT run in the same DB transaction.
 * A journal-aware caller can provide its transaction client and reservation
 * id so the asset row and object lifecycle state commit atomically.
 */
export async function registerAssetWithinQuota(pool, accountId, fields) {
  if (!Number.isSafeInteger(fields?.size) || fields.size < 0) {
    throw quotaError("INVALID_ASSET_SIZE", 400);
  }
  const ownsClient = !fields.client;
  const client = fields.client || await pool.connect();
  try {
    if (ownsClient) await client.query("BEGIN");
    const account = await client.query(
      "select id from accounts where id=$1 for update", [accountId]
    );
    if (account.rowCount !== 1) {
      throw quotaError("AUTHENTICATION_REQUIRED", 401);
    }
    const usage = await client.query(
      "select count(*)::int as count, " +
      "coalesce(sum(greatest(size_bytes,0)),0)::text as used_bytes " +
      "from creator_assets where account_id=$1",
      [accountId]
    );
    let reserved = { count: "0", bytes: "0" };
    const uploadSessionsTable = (await client.query("select to_regclass('public.creator_upload_sessions') as table_name")).rows[0]?.table_name;
    if (uploadSessionsTable) {
      reserved = (await client.query(`select count(*)::text as count,coalesce(sum(reserved_bytes),0)::text as bytes
        from creator_upload_sessions where account_id=$1 and target_kind='asset' and status in ('open','finalizing')
        and ($2::uuid is null or id<>$2)`, [accountId, fields.uploadSessionId || null])).rows[0];
    }
    const journalTable = Boolean(fields.uploadObjectWriteId);
    if (journalTable) {
      const objectReservations = (await client.query(`select count(*)::text as count,coalesce(sum(expected_bytes),0)::text as bytes
        from creator_upload_object_writes where account_id=$1 and target_kind='asset'
          and state in ('reserved','uploading','cleanup_pending','unknown') and ($2::uuid is null or id<>$2)`,
      [accountId, fields.uploadObjectWriteId || null])).rows[0];
      reserved.count = (BigInt(reserved.count) + BigInt(objectReservations.count)).toString();
      reserved.bytes = (BigInt(reserved.bytes) + BigInt(objectReservations.bytes)).toString();
    }
    const { count, used_bytes: usedBytes } = usage.rows[0];
    const violation = assetQuotaViolation(BigInt(count) + BigInt(reserved.count), BigInt(usedBytes) + BigInt(reserved.bytes), fields.size);
    if (violation) throw quotaError(violation, 402);
    const accountUsage = await client.query(
      "select (coalesce((select sum(greatest(size_bytes,0)) from creator_assets where account_id=$1),0) + " +
      "coalesce((select sum(greatest(size_bytes,0)) from user_media where account_id=$1),0))::text as total_bytes",
      [accountId]
    );
    const accountReserved = uploadSessionsTable ? BigInt((await client.query(`select coalesce(sum(reserved_bytes),0)::text as bytes
      from creator_upload_sessions where account_id=$1 and status in ('open','finalizing') and ($2::uuid is null or id<>$2)`,
      [accountId, fields.uploadSessionId || null])).rows[0].bytes) : 0n;
    const objectReserved = journalTable ? BigInt((await client.query(`select coalesce(sum(expected_bytes),0)::text as bytes
      from creator_upload_object_writes where account_id=$1 and state in ('reserved','uploading','cleanup_pending','unknown')
        and ($2::uuid is null or id<>$2)`, [accountId, fields.uploadObjectWriteId || null])).rows[0].bytes) : 0n;
    if (BigInt(accountUsage.rows?.[0]?.total_bytes || "0") + accountReserved + objectReserved + BigInt(fields.size) > BigInt(assetQuota.max_account_bytes)) {
      throw quotaError("ACCOUNT_STORAGE_LIMIT_REACHED", 402);
    }

    if (fields.uploadSessionId) {
      const session = (await client.query("select target_kind,expected_bytes,status from creator_upload_sessions where id=$1 and account_id=$2 for update", [fields.uploadSessionId, accountId])).rows[0];
      if (!session || session.target_kind !== "asset" || Number(session.expected_bytes) !== fields.size || session.status !== "finalizing") throw quotaError("UPLOAD_SESSION_STATE_CONFLICT", 409);
    }

    const inserted = await client.query(
      "insert into creator_assets (account_id, name, media_type, mime_type, size_bytes, storage_path, category) " +
      "values ($1, $2, $3, $4, $5, $6, $7) returning id, name, media_type, mime_type, " +
      "size_bytes, storage_path, category, created_at",
      [accountId, fields.name, fields.mediaType || "image", fields.mime, fields.size, fields.stored, fields.category || "image"]
    );
    if (fields.uploadSessionId) {
      await client.query(`update creator_upload_sessions set status='completed',reserved_bytes=0,final_record_kind='asset',
        final_record_id=$3,completed_at=now(),finalize_started_at=null where id=$1 and account_id=$2`,
      [fields.uploadSessionId, accountId, inserted.rows[0].id]);
      await client.query("delete from creator_upload_session_parts where session_id=$1 and account_id=$2", [fields.uploadSessionId, accountId]);
    }
    if (ownsClient) await client.query("COMMIT");
    return inserted;
  } catch (error) {
    if (ownsClient) try { await client.query("ROLLBACK"); } catch {}
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

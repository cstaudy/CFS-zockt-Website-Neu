// GET /api/creator/media/{videos,clips} already advertises 500 items.
// Enforce the limit on each folder's INSERT, including concurrent requests.
export const mediaQuota = Object.freeze({ max_items: 500, max_account_bytes: 512 * 1024 * 1024 });

export function mediaQuotaViolation(count) {
  // PostgreSQL COUNT may arrive as a string; malformed/unsafe values must
  // never be interpreted as an available quota slot.
  if (!["number", "string", "bigint"].includes(typeof count) ||
      (typeof count === "number" && !Number.isSafeInteger(count)) ||
      !/^(0|[1-9][0-9]*)$/.test(String(count))) {
    return "MEDIA_QUOTA_UNAVAILABLE";
  }
  return BigInt(count) >= BigInt(mediaQuota.max_items)
    ? "MEDIA_LIMIT_REACHED" : null;
}

function quotaError(code, status) {
  return Object.assign(new Error(code), { code, status });
}

/**
 * Serialize a creator's uploads through the existing accounts row lock.
 * The folder-specific count and INSERT happen in one transaction.
 * A journal-aware caller provides the transaction client and reservation id;
 * otherwise this helper owns its transaction for existing isolated callers.
 */
export async function registerMediaWithinQuota(pool, accountId, fields) {
  if (!Number.isSafeInteger(fields?.size) || fields.size <= 0) {
    throw quotaError("INVALID_MEDIA_SIZE", 413);
  }
  if (!["videos", "clips"].includes(fields?.folder)) {
    throw quotaError("INVALID_MEDIA_FOLDER", 400);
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
      "select count(*)::text as count from user_media where account_id=$1 and folder=$2",
      [accountId, fields.folder]
    );
    const uploadSessionsTable = (await client.query("select to_regclass('public.creator_upload_sessions') as table_name")).rows[0]?.table_name;
    let reservedFolderCount = 0n;
    let reservedAccountBytes = 0n;
    if (uploadSessionsTable) {
      const reservations = (await client.query(`select count(*)::text as count,coalesce(sum(reserved_bytes),0)::text as bytes
        from creator_upload_sessions where account_id=$1 and target_kind='media' and folder=$2 and status in ('open','finalizing')
        and ($3::uuid is null or id<>$3)`, [accountId, fields.folder, fields.uploadSessionId || null])).rows[0];
      reservedFolderCount = BigInt(reservations.count);
      reservedAccountBytes = BigInt((await client.query(`select coalesce(sum(reserved_bytes),0)::text as bytes from creator_upload_sessions
        where account_id=$1 and status in ('open','finalizing') and ($2::uuid is null or id<>$2)`,
      [accountId, fields.uploadSessionId || null])).rows[0].bytes);
    }
    const journalTable = Boolean(fields.uploadObjectWriteId);
    if (journalTable) {
      const journalReservations = (await client.query(`select count(*)::text as count,coalesce(sum(expected_bytes),0)::text as bytes
        from creator_upload_object_writes where account_id=$1 and target_kind='media' and target_folder=$2
          and state in ('reserved','uploading','cleanup_pending','unknown') and ($3::uuid is null or id<>$3)`,
      [accountId, fields.folder, fields.uploadObjectWriteId || null])).rows[0];
      reservedFolderCount += BigInt(journalReservations.count);
      reservedAccountBytes += BigInt((await client.query(`select coalesce(sum(expected_bytes),0)::text as bytes
        from creator_upload_object_writes where account_id=$1 and state in ('reserved','uploading','cleanup_pending','unknown')
          and ($2::uuid is null or id<>$2)`, [accountId, fields.uploadObjectWriteId || null])).rows[0].bytes);
    }
    const storedCountViolation = mediaQuotaViolation(usage.rows?.[0]?.count);
    if (storedCountViolation) {
      throw quotaError(storedCountViolation, storedCountViolation === "MEDIA_LIMIT_REACHED" ? 402 : 503);
    }
    const violation = mediaQuotaViolation(BigInt(usage.rows[0].count) + reservedFolderCount);
    if (violation) {
      throw quotaError(violation, violation === "MEDIA_LIMIT_REACHED" ? 402 : 503);
    }
    const accountUsage = await client.query(
      "select (coalesce((select sum(greatest(size_bytes,0)) from creator_assets where account_id=$1),0) + " +
      "coalesce((select sum(greatest(size_bytes,0)) from user_media where account_id=$1),0))::text as total_bytes",
      [accountId]
    );
    if (BigInt(accountUsage.rows?.[0]?.total_bytes || "0") + reservedAccountBytes + BigInt(fields.size) > BigInt(mediaQuota.max_account_bytes)) {
      throw quotaError("ACCOUNT_STORAGE_LIMIT_REACHED", 402);
    }

    if (fields.uploadSessionId) {
      const session = (await client.query("select target_kind,folder,expected_bytes,status from creator_upload_sessions where id=$1 and account_id=$2 for update", [fields.uploadSessionId, accountId])).rows[0];
      if (!session || session.target_kind !== "media" || session.folder !== fields.folder || Number(session.expected_bytes) !== fields.size || session.status !== "finalizing") throw quotaError("UPLOAD_SESSION_STATE_CONFLICT", 409);
    }

    const inserted = await client.query(
      "insert into user_media(account_id,folder,name,mime_type,size_bytes," +
      "storage_path,duration_ms,metadata) " +
      "values($1,$2,$3,$4,$5,$6,$7,$8::jsonb) " +
      "returning id,folder,name,mime_type,size_bytes,storage_path,duration_ms," +
      "metadata,created_at,updated_at",
      [accountId, fields.folder, fields.name, fields.mime, fields.size,
        fields.stored, fields.durationMs, fields.metadata]
    );
    if (fields.uploadSessionId) {
      await client.query(`update creator_upload_sessions set status='completed',reserved_bytes=0,final_record_kind='media',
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

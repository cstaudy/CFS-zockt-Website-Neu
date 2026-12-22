import { createHash, randomUUID } from "node:crypto";
import { assetQuota } from "./asset-quota.js";
import { mediaQuota } from "./media-quota.js";

export const uploadObjectLifecyclePolicy = Object.freeze({
  safetyDelayMs: 24 * 60 * 60 * 1000,
  uploadLeaseMs: 10 * 60 * 1000,
  heartbeatMs: 60 * 1000,
  settleRecheckMs: 24 * 60 * 60 * 1000,
  registrationLeaseMs: 2 * 60 * 1000,
  cleanupLeaseMs: 5 * 60 * 1000,
  maxBatchSize: 20,
  maxAttempts: 6,
  maxBackoffMs: 24 * 60 * 60 * 1000
});

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sha256 = /^[0-9a-f]{64}$/;
const safeError = error => /^[A-Z0-9_]{1,64}$/.test(String(error?.code || ""))
  ? String(error.code) : "UPLOAD_STORAGE_OPERATION_FAILED";
const fail = (code, status = 503) => Object.assign(new Error(code), { code, status });
const clampBatch = value => Math.max(1, Math.min(uploadObjectLifecyclePolicy.maxBatchSize, Number(value) || 10));

async function begin(pool) {
  const client = await pool.connect();
  try { await client.query("BEGIN"); return client; }
  catch (error) { client.release(); throw error; }
}

async function rollback(client) {
  try { await client.query("ROLLBACK"); } catch {}
}

/**
 * Persist the object identity and quota reservation before contacting storage.
 * The existing account row serializes this reservation against uploads from
 * other application processes.
 */
export async function reserveUploadObjectWrite(pool, {
  accountId, objectKey, targetKind, folder = null, size, digest, contentType, uploadSessionId = null
}) {
  if (!uuid.test(String(accountId)) || typeof objectKey !== "string" || objectKey.length < 1 || objectKey.length > 512 ||
      objectKey.startsWith("/") || objectKey.includes("\\") || objectKey.split("/").some(part => !part || part === "." || part === "..") ||
      !["asset", "media"].includes(targetKind) || (targetKind === "asset" && folder !== null) ||
      (targetKind === "media" && !["videos", "clips"].includes(folder)) ||
      !Number.isSafeInteger(size) || size < 1 || size > 268435456 || !sha256.test(String(digest)) ||
      (uploadSessionId !== null && !uuid.test(String(uploadSessionId))) ||
      typeof contentType !== "string" || contentType.length < 1 || contentType.length > 127) {
    throw fail("INVALID_UPLOAD_OBJECT_RESERVATION", 400);
  }

  const client = await begin(pool);
  try {
    const account = await client.query("select id from accounts where id=$1 for update", [accountId]);
    if (account.rowCount !== 1) throw fail("AUTHENTICATION_REQUIRED", 401);

    const totals = (await client.query(`select
      (select count(*)::text from creator_assets where account_id=$1) as asset_count,
      (select coalesce(sum(greatest(size_bytes,0)),0)::text from creator_assets where account_id=$1) as asset_bytes,
      (select count(*)::text from user_media where account_id=$1 and folder=$2) as media_count,
      ((select coalesce(sum(greatest(size_bytes,0)),0) from creator_assets where account_id=$1) +
      (select coalesce(sum(greatest(size_bytes,0)),0) from user_media where account_id=$1))::text as account_bytes,
      (select count(*)::text from creator_upload_sessions where account_id=$1 and status in ('open','finalizing') and ($3::uuid is null or id<>$3)) as session_count,
      (select coalesce(sum(reserved_bytes),0)::text from creator_upload_sessions where account_id=$1 and status in ('open','finalizing') and ($3::uuid is null or id<>$3)) as session_bytes,
      (select count(*)::text from creator_upload_object_writes where account_id=$1 and state in ('reserved','uploading','cleanup_pending','unknown')) as write_count,
      (select coalesce(sum(expected_bytes),0)::text from creator_upload_object_writes where account_id=$1 and state in ('reserved','uploading','cleanup_pending','unknown')) as write_bytes,
      (select count(*)::text from creator_upload_object_writes where account_id=$1 and target_kind='asset' and state in ('reserved','uploading','cleanup_pending','unknown')) as asset_write_count,
      (select coalesce(sum(expected_bytes),0)::text from creator_upload_object_writes where account_id=$1 and target_kind='asset' and state in ('reserved','uploading','cleanup_pending','unknown')) as asset_write_bytes,
      (select count(*)::text from creator_upload_sessions where account_id=$1 and target_kind='asset' and status in ('open','finalizing') and ($3::uuid is null or id<>$3)) as asset_session_count,
      (select coalesce(sum(reserved_bytes),0)::text from creator_upload_sessions where account_id=$1 and target_kind='asset' and status in ('open','finalizing') and ($3::uuid is null or id<>$3)) as asset_session_bytes,
      (select count(*)::text from creator_upload_sessions where account_id=$1 and target_kind='media' and folder=$2 and status in ('open','finalizing') and ($3::uuid is null or id<>$3)) as folder_session_count,
      (select count(*)::text from creator_upload_object_writes where account_id=$1 and target_kind='media' and target_folder=$2 and state in ('reserved','uploading','cleanup_pending','unknown')) as folder_write_count`, [accountId, folder, uploadSessionId]));
    const t = totals.rows[0];
    const count = key => BigInt(t[key] || "0");
    const assetCount = count("asset_count") + count("asset_session_count") + count("asset_write_count");
    const assetBytes = count("asset_bytes") + count("asset_session_bytes") + count("asset_write_bytes");
    const accountBytes = count("account_bytes") + count("session_bytes") + count("write_bytes");
    if (targetKind === "asset" && assetCount >= BigInt(assetQuota.max_assets)) throw fail("ASSET_LIMIT_REACHED", 402);
    if (targetKind === "asset" && assetBytes + BigInt(size) > BigInt(assetQuota.max_total_bytes)) throw fail("ASSET_STORAGE_LIMIT_REACHED", 402);
    if (targetKind === "media" && count("media_count") + count("folder_session_count") + count("folder_write_count") >= BigInt(mediaQuota.max_items)) throw fail("MEDIA_LIMIT_REACHED", 402);
    if (accountBytes + BigInt(size) > BigInt(assetQuota.max_account_bytes)) throw fail("ACCOUNT_STORAGE_LIMIT_REACHED", 402);

    const id = randomUUID();
    const leaseId = randomUUID();
    await client.query(`insert into creator_upload_object_writes
      (id,account_id,owner_id,object_key,target_kind,target_folder,expected_bytes,expected_sha256,content_type,state,cleanup_after,put_deadline_at,lease_token,lease_until)
      values($1,$2,$2,$3,$4,$5,$6,$7,$8,'reserved',now()+interval '10 minutes',now()+($10::bigint * interval '1 millisecond'),$9,now()+interval '10 minutes')`,
    [id, accountId, objectKey, targetKind, folder, size, digest, contentType, leaseId, uploadObjectLifecyclePolicy.safetyDelayMs]);
    await client.query("COMMIT");
    return { id, leaseToken: leaseId, objectKey };
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
}

/** Persist the uploading state before the object-store request starts. */
export async function beginUploadObjectWrite(pool, reservation) {
  const client = await begin(pool);
  try {
    const row = (await client.query(`select * from creator_upload_object_writes
      where id=$1 and lease_token=$2 for update`, [reservation.id, reservation.leaseToken])).rows[0];
    if (!row || row.state !== "reserved" || new Date(row.cleanup_after).getTime() <= Date.now()) {
      throw fail("UPLOAD_OBJECT_RESERVATION_EXPIRED", 409);
    }
    const updated = await client.query(`update creator_upload_object_writes set state='uploading',updated_at=now(),
      lease_until=now()+($3::bigint * interval '1 millisecond')
      where id=$1 and state='reserved' and lease_token=$2 returning id`,
    [reservation.id, reservation.leaseToken, uploadObjectLifecyclePolicy.uploadLeaseMs]);
    if (updated.rowCount !== 1) throw fail("UPLOAD_OBJECT_STATE_CONFLICT", 409);
    await client.query("COMMIT");
    return { id: reservation.id, leaseToken: reservation.leaseToken };
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
}

/**
 * Record a successful provider PUT before attempting the media-row transaction.
 * If cleanup already claimed or verified this reservation, reopen its durable
 * tombstone for another bounded cleanup pass and forbid media registration.
 */
export async function markUploadObjectPutCompleted(pool, reservation) {
  const client = await begin(pool);
  try {
    const row = (await client.query(`select state,lease_token,lease_until from creator_upload_object_writes
      where id=$1 for update`, [reservation.id])).rows[0];
    if (!row) throw fail("UPLOAD_OBJECT_RESERVATION_NOT_FOUND", 409);
    if (row.state === "uploading" && row.lease_token === reservation.leaseToken && new Date(row.lease_until).getTime() > Date.now()) {
      const completed = await client.query(`update creator_upload_object_writes set state='put_complete',updated_at=now(),
        lease_until=now()+($3::bigint * interval '1 millisecond'),cleanup_after=now()+($3::bigint * interval '1 millisecond')
        where id=$1 and state='uploading' and lease_token=$2 and lease_until>now() returning id`,
      [reservation.id, reservation.leaseToken, uploadObjectLifecyclePolicy.registrationLeaseMs]);
      await client.query("COMMIT");
      return completed.rowCount === 1;
    }
    if (["cleanup_pending", "settling", "deleted"].includes(row.state)) {
      await client.query(`update creator_upload_object_writes set state='cleanup_pending',cleanup_after=now(),next_attempt_at=now(),
        attempt_count=0,last_error_code='LATE_PUT_COMPLETED',deleted_at=null,updated_at=now(),lease_token=null,lease_until=null
        where id=$1 and state in ('cleanup_pending','settling','deleted')`, [reservation.id]);
      await client.query("COMMIT");
      return false;
    }
    await client.query("COMMIT");
    return row.state === "put_complete" && row.lease_token === reservation.leaseToken;
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
}

export async function heartbeatUploadObjectWrite(pool, reservation) {
  const result = await pool.query(`update creator_upload_object_writes set lease_until=now()+($3::bigint * interval '1 millisecond'),updated_at=now()
    where id=$1 and state='uploading' and lease_token=$2 returning id`,
  [reservation.id, reservation.leaseToken, uploadObjectLifecyclePolicy.uploadLeaseMs]);
  return result.rowCount === 1;
}

export async function completeUploadObjectWrite(client, id, leaseToken, recordKind, recordId) {
  if (!uuid.test(String(recordId)) || !["asset", "media"].includes(recordKind)) throw fail("UPLOAD_OBJECT_RECORD_INVALID");
  const result = await client.query(`update creator_upload_object_writes set state='registered',registered_record_kind=$2,
    registered_record_id=$3,cleanup_after=now()+interval '24 hours',updated_at=now(),lease_token=null,lease_until=null,last_error_code=null
    where id=$1 and state='put_complete' and lease_token=$4 and lease_until>now() returning id`, [id, recordKind, recordId, leaseToken]);
  if (result.rowCount !== 1) throw fail("UPLOAD_OBJECT_STATE_CONFLICT", 409);
}

export async function finalizeUploadObjectWrite(pool, reservation, recordKind, register) {
  const client = await begin(pool);
  try {
    const row = (await client.query(`select state,lease_until from creator_upload_object_writes
      where id=$1 and lease_token=$2 for update`, [reservation.id, reservation.leaseToken])).rows[0];
    if (!row || row.state !== "put_complete" || new Date(row.lease_until).getTime() <= Date.now()) {
      throw fail("UPLOAD_OBJECT_LEASE_LOST", 409);
    }
    const result = await register(client);
    const record = result?.rows?.[0];
    if (!record?.id) throw fail("UPLOAD_OBJECT_RECORD_INVALID");
    await completeUploadObjectWrite(client, reservation.id, reservation.leaseToken, recordKind, record.id);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
}

export async function failUploadObjectWrite(pool, id, error) {
  const code = safeError(error);
  await pool.query(`update creator_upload_object_writes set state='cleanup_pending',registered_record_kind=null,registered_record_id=null,
    cleanup_after=greatest(cleanup_after,now()+interval '1 hour'),next_attempt_at=now()+interval '1 hour',
    attempt_count=least(attempt_count+1,1000),last_error_code=$2,updated_at=now(),lease_token=null,lease_until=null
    where id=$1 and state in ('reserved','uploading','put_complete')`, [id, code]);
}

const referenceQuery = `select
  exists(select 1 from creator_assets where storage_path=$1) or
  exists(select 1 from user_media where storage_path=$1) or
  exists(select 1 from creator_projects where status <> 'archived' and
    jsonb_path_exists(data,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text))) as referenced`;

const cleanupEligiblePredicate = `((w.state in ('reserved','uploading','put_complete','cleanup_pending') and w.cleanup_after<=now() and w.next_attempt_at<=now()
      and (w.lease_until is null or w.lease_until<=now())) or
    (w.state='settling' and w.cleanup_after<=now() and w.next_attempt_at<=now()
      and (w.lease_until is null or w.lease_until<=now())) or
    (w.state='registered' and w.cleanup_after<=now() and (w.lease_until is null or w.lease_until<=now())
      and not exists(select 1 from creator_assets a where a.storage_path=w.object_key)
      and not exists(select 1 from user_media m where m.storage_path=w.object_key)))`;
const cleanupDueAtExpression = `case when w.state='registered'
  then greatest(w.cleanup_after,coalesce(w.lease_until,'-infinity'::timestamptz))
  else greatest(w.cleanup_after,w.next_attempt_at,coalesce(w.lease_until,'-infinity'::timestamptz)) end`;

async function referencedObject(client, row) {
  const result = await client.query(referenceQuery, [row.object_key, `/assets/uploads/${row.object_key}`]);
  if (result.rows?.[0]?.referenced !== false) return true;
  if (row.registered_record_kind === "asset" && row.registered_record_id) {
    const table = (await client.query("select to_regclass('public.website_studio_media') as table_name")).rows?.[0]?.table_name;
    if (table) {
      const websiteRef = await client.query("select exists(select 1 from website_studio_media where account_id=$1 and asset_key=$2) as referenced",
        [row.owner_id, row.registered_record_id]);
      if (websiteRef.rows?.[0]?.referenced !== false) return true;
    }
  }
  return false;
}

async function cleanupCandidates(pool, batchSize, dryRun) {
  if (dryRun) {
    const result = await pool.query(`select count(*)::int as count from (select w.id from creator_upload_object_writes w
      where ${cleanupEligiblePredicate}
      order by ${cleanupDueAtExpression},w.created_at limit $1) candidates`, [batchSize]);
    return { dryRun: true, candidates: Number(result.rows?.[0]?.count || 0), removed: 0, retried: 0, unknown: 0 };
  }

  const client = await begin(pool);
  try {
    const claimed = (await client.query(`with candidates as materialized (
        select w.id from creator_upload_object_writes w
        where ${cleanupEligiblePredicate}
        order by ${cleanupDueAtExpression},w.created_at
        limit $1 for update of w skip locked
      )
      update creator_upload_object_writes w set
        state=case when w.state='registered' then 'registered' else 'cleanup_pending' end,
        lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',
        attempt_count=least(w.attempt_count+1,1000),updated_at=now()
      from candidates c where w.id=c.id
      returning w.id,w.object_key,w.expected_bytes,w.expected_sha256,w.owner_id,w.state,w.lease_token,w.attempt_count`, [batchSize])).rows;
    await client.query("COMMIT");
    return claimed;
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
}

async function markUnknown(pool, row, code) {
  await pool.query(`update creator_upload_object_writes set state='unknown',registered_record_kind=null,registered_record_id=null,
    last_error_code=$3,updated_at=now(),lease_token=null,lease_until=null
    where id=$1 and state in ('registered','cleanup_pending','settling') and lease_token=$2`, [row.id, row.lease_token, code]);
  return true;
}

async function retryLater(pool, row, error) {
  const attempts = Number(row.attempt_count) || 1;
  if (attempts >= uploadObjectLifecyclePolicy.maxAttempts) {
    await markUnknown(pool, row, "CLEANUP_RETRY_LIMIT_REACHED");
    return "unknown";
  }
  const delayMs = Math.min(uploadObjectLifecyclePolicy.maxBackoffMs, 60_000 * (2 ** Math.min(attempts, 10)));
  const client = await pool.connect();
  try {
    await client.query(`update creator_upload_object_writes set state='cleanup_pending',registered_record_kind=null,registered_record_id=null,
      next_attempt_at=now()+($3::bigint * interval '1 millisecond'),last_error_code=$4,updated_at=now(),lease_token=null,lease_until=null
      where id=$1 and state in ('registered','cleanup_pending','settling') and lease_token=$2`, [row.id, row.lease_token, delayMs, safeError(error)]);
    return "retried";
  } finally { client.release(); }
}

async function verifyObjectBytes(storage, key, expectedSize, expectedDigest) {
  if (typeof storage.openRead !== "function") return false;
  const opened = await storage.openRead(key);
  if (!opened?.stream) return false;
  const hash = createHash("sha256");
  let size = 0;
  for await (const chunk of opened.stream) {
    size += chunk.length;
    hash.update(chunk);
  }
  return size === expectedSize && hash.digest("hex") === expectedDigest;
}

async function cleanupOne(pool, storage, row, { verifyOnly = false } = {}) {
  const client = await begin(pool);
  try {
    const locked = (await client.query(`select * from creator_upload_object_writes where id=$1 and state in ('registered','cleanup_pending')
      and lease_token=$2 for update`, [row.id, row.lease_token])).rows[0];
    if (!locked) { await client.query("COMMIT"); return "skipped"; }
    if (await referencedObject(client, locked)) {
      // A late or unrelated row reference always wins over cleanup.
      if (locked.state === "registered") {
        await client.query(`update creator_upload_object_writes set cleanup_after=now()+interval '24 hours',
          last_error_code=null,updated_at=now(),lease_token=null,lease_until=null where id=$1`, [locked.id]);
      } else {
        await client.query(`update creator_upload_object_writes set state='unknown',last_error_code='LATE_REFERENCE_FOUND',
          updated_at=now(),lease_token=null,lease_until=null where id=$1`, [locked.id]);
      }
      await client.query("COMMIT");
      return "protected";
    }

    let head;
    try { head = await storage.head(locked.object_key); }
    catch (error) {
      if (error?.status === 404 || error?.code === "ENOENT" || error?.message === "UPLOAD_OBJECT_NOT_FOUND") {
        await scheduleReconciliation(client, locked);
        await client.query("COMMIT");
        return "absent";
      }
      throw error;
    }
    if (!head || head.writeId !== locked.id || Number(head.size) !== Number(locked.expected_bytes) || head.sha256 !== locked.expected_sha256) {
      await client.query(`update creator_upload_object_writes set state='unknown',registered_record_kind=null,registered_record_id=null,
        last_error_code='OBJECT_OWNERSHIP_UNVERIFIED',
        updated_at=now(),lease_token=null,lease_until=null where id=$1`, [locked.id]);
      await client.query("COMMIT");
      return "unknown";
    }
    if (!await verifyObjectBytes(storage, locked.object_key, Number(locked.expected_bytes), locked.expected_sha256)) {
      await client.query(`update creator_upload_object_writes set state='unknown',registered_record_kind=null,registered_record_id=null,
        last_error_code='OBJECT_CONTENT_UNVERIFIED',updated_at=now(),lease_token=null,lease_until=null where id=$1`, [locked.id]);
      await client.query("COMMIT");
      return "unknown";
    }

    if (verifyOnly) {
      await client.query(`update creator_upload_object_writes set state='cleanup_pending',cleanup_after=now(),next_attempt_at=now(),
        last_error_code='OPERATOR_RECHECK_VERIFIED',updated_at=now(),lease_token=null,lease_until=null where id=$1 and lease_token=$2`,
      [locked.id, locked.lease_token]);
      await client.query("COMMIT");
      return "verified_pending_cleanup";
    }

    // Keep the journal row locked from the final reference check through the
    // provider DELETE. Writers require state=reserved and this same lock.
    const removed = await storage.delete(locked.object_key);
    await scheduleReconciliation(client, locked);
    await client.query("COMMIT");
    return removed ? "removed" : "absent";
  } catch (error) {
    await rollback(client);
    return await retryLater(pool, row, error);
  } finally { client.release(); }
}

/**
 * A provider delete is not proof that a PUT already in flight cannot finish
 * afterward. Keep an unregistered tombstone permanently and probe it daily.
 * There is no finite provider-independent deadline after which a delayed PUT
 * can be ruled out. A successful late callback also reopens this row at once.
 */
async function scheduleReconciliation(client, row) {
  await client.query(`update creator_upload_object_writes set
    state='settling',
    registered_record_kind=null,registered_record_id=null,
    deleted_at=null,
    cleanup_after=now()+($2::bigint * interval '1 millisecond'),
    next_attempt_at=now()+($2::bigint * interval '1 millisecond'),
    attempt_count=0,
    updated_at=now(),lease_token=null,lease_until=null,last_error_code=null
    where id=$1 and state in ('registered','cleanup_pending')`, [row.id, uploadObjectLifecyclePolicy.settleRecheckMs]);
}

/** One bounded maintenance pass. Dry-run is the default and has no DB writes. */
export async function cleanupOrphanUploadObjects(pool, storage, { dryRun = true, batchSize = 10 } = {}) {
  const limit = clampBatch(batchSize);
  const claimed = await cleanupCandidates(pool, limit, dryRun);
  if (dryRun) return claimed;
  const result = { dryRun: false, candidates: claimed.length, removed: 0, absent: 0, protected: 0, retried: 0, unknown: 0, skipped: 0 };
  for (const row of claimed) {
    const outcome = await cleanupOne(pool, storage, row);
    result[outcome] = (result[outcome] || 0) + 1;
  }
  return result;
}

/** Read-only operational counters; no storage key, owner ID, or credentials are returned. */
export async function getUploadObjectCleanupMetrics(pool) {
  const result = await pool.query(`select
    (select coalesce(jsonb_object_agg(state,item_count),'{}'::jsonb) from
      (select state,count(*)::int item_count from creator_upload_object_writes group by state) counts) as state_counts,
    (select count(*)::int from creator_upload_object_writes w where ${cleanupEligiblePredicate}) as due_count,
    (select coalesce(max(extract(epoch from (now()-(${cleanupDueAtExpression})))),0)::bigint
      from creator_upload_object_writes w where ${cleanupEligiblePredicate}) as oldest_due_backlog_age_seconds,
    (select count(*)::int from creator_upload_object_writes where state='unknown') as unknown_count,
    (select coalesce(max(extract(epoch from (now()-updated_at))),0)::bigint from creator_upload_object_writes where state='unknown') as oldest_unknown_state_age_seconds,
    (select coalesce(max(extract(epoch from (now()-created_at))),0)::bigint from creator_upload_object_writes where state='unknown') as oldest_unknown_journal_age_seconds,
    (select coalesce(jsonb_object_agg(error_code,item_count),'{}'::jsonb) from (
      select case when last_error_code ~ '^[A-Z0-9_]{1,64}$' then last_error_code else 'OTHER' end error_code,
        count(*)::int item_count from creator_upload_object_writes where state='unknown' group by 1) errors) as unknown_error_categories,
    (select count(*)::int from creator_upload_object_writes where state='settling' and updated_at>=now()-interval '24 hours') as settling_recently_updated`);
  const row = result.rows?.[0] || {};
  return {
    stateCounts: row.state_counts || {},
    dueCount: Number(row.due_count || 0),
    oldestDueBacklogAgeSeconds: Number(row.oldest_due_backlog_age_seconds || 0),
    unknownCount: Number(row.unknown_count || 0),
    oldestUnknownStateAgeSeconds: Number(row.oldest_unknown_state_age_seconds || 0),
    oldestUnknownJournalAgeSeconds: Number(row.oldest_unknown_journal_age_seconds || 0),
    unknownErrorCategories: row.unknown_error_categories || {},
    settlingRecentlyUpdated: Number(row.settling_recently_updated || 0),
    theoreticalDailyCandidateLimit: 960,
    recommendedBetaTombstoneLimit: 400,
    recommendedBetaWarningThreshold: 200,
    recommendedBetaDueBacklogLimit: 100
  };
}

/** Recheck one exact unknown journal row. Dry-run is read-only and the default. */
export async function recheckUnknownUploadObject(pool, storage, id, { dryRun = true } = {}) {
  if (!uuid.test(String(id || ""))) throw fail("INVALID_UPLOAD_OBJECT_ID", 400);
  const client = await begin(pool);
  let claimed = null;
  try {
    const row = (await client.query(`select id,state,last_error_code,created_at from creator_upload_object_writes
      where id=$1 and state='unknown' for update skip locked`, [id])).rows[0];
    if (!row) {
      await client.query("COMMIT");
      return { dryRun, status: "unknown_not_found_or_locked", id };
    }
    if (dryRun) {
      await client.query("COMMIT");
      return { dryRun: true, status: "would_recheck", id, errorCategory: row.last_error_code || "NO_ERROR_CODE" };
    }
    const token = randomUUID();
    claimed = (await client.query(`update creator_upload_object_writes set state='cleanup_pending',cleanup_after=now(),next_attempt_at=now(),
      attempt_count=0,last_error_code='OPERATOR_RECHECK_REQUESTED',lease_token=$2,lease_until=now()+interval '5 minutes',updated_at=now()
      where id=$1 and state='unknown' returning id,object_key,expected_bytes,expected_sha256,owner_id,state,lease_token,attempt_count`,
    [id, token])).rows[0];
    if (!claimed) {
      await client.query("COMMIT");
      return { dryRun: false, status: "unknown_not_found_or_locked", id };
    }
    await client.query("COMMIT");
  } catch (error) {
    await rollback(client);
    throw error;
  } finally { client.release(); }
  const outcome = await cleanupOne(pool, storage, claimed, { verifyOnly: true });
  return { dryRun: false, status: outcome, id };
}

export function uploadObjectDigest(bytes) {
  if (Buffer.isBuffer(bytes)) return createHash("sha256").update(bytes).digest("hex");
  if (bytes && Number.isSafeInteger(bytes.size) && /^[0-9a-f]{64}$/.test(bytes.sha256 || "")) return bytes.sha256;
  throw fail("UPLOAD_DIGEST_REQUIRED", 400);
}

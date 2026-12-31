import { createHash, randomBytes } from "node:crypto";
import { removeDeletedMediaFile } from "./media-file-cleanup.js";
import { uploadRoot } from "./upload-storage.js";
import { enqueueWebsiteEvent } from "./ecosystem-event-outbox.js";
import { revokeCFScordLinksInTransaction, revokeMusicShareInTransaction } from "./ecosystem-media.js";

const fail = (error, status = 400) => ({ error, status });
const accountSubject = accountId => createHash("sha256").update(`website-account-deletion\0${accountId}`, "utf8").digest("hex");

export function accountDeletionWorkflowEnabled(env = process.env) {
  return env.CFS_ECOSYSTEM_RUNTIME === "local" && env.CFS_ACCOUNT_DELETION_ENABLED === "local"
    && env.NODE_ENV !== "production" && !env.RENDER;
}

/** Starts a resumable local workflow. It never directly deletes a production account. */
export async function requestAccountDeletion(pool, accountId, env = process.env) {
  if (!accountDeletionWorkflowEnabled(env)) return fail("ACCOUNT_DELETION_WORKFLOW_DISABLED", 503);
  if (!pool || typeof accountId !== "string") return fail("DATABASE_UNAVAILABLE", 503);
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`account-delete:${accountId}`]);
    const account = (await client.query("select id from accounts where id=$1 for update", [accountId])).rows[0];
    if (!account) { await client.query("rollback"); return fail("ACCOUNT_NOT_FOUND", 404); }
    const existing = (await client.query("select deletion_id,state,version from account_deletion_jobs where account_id=$1 and state <> 'completed' order by requested_at desc limit 1 for update", [accountId])).rows[0];
    if (existing) { await client.query("commit"); return { ok: true, accepted: true, duplicate: true, deletion_id: existing.deletion_id, state: existing.state, version: Number(existing.version) }; }
    const job = (await client.query(`insert into account_deletion_jobs(account_id,subject_hash,state,version)
      values($1,$2,'requested',1) returning deletion_id,state,version`, [accountId, accountSubject(accountId)])).rows[0];
    // This local product's new sessions stop immediately, before any asynchronous cleanup.
    await client.query("delete from sessions where account_id=$1", [accountId]);
    await client.query("delete from mfa_login_challenges where account_id=$1", [accountId]);
    await enqueueWebsiteEvent(client, { eventType: "account.deletion.started", objectId: accountSubject(accountId), objectVersion: 1 }, env);
    await client.query("commit");
    return { ok: true, accepted: true, duplicate: false, deletion_id: job.deletion_id, state: job.state, version: Number(job.version) };
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

async function finishStorageCleanup(pool, job, root, env) {
  let failed = false;
  for (const storagePath of Array.isArray(job.cleanup_paths) ? job.cleanup_paths : []) {
    try {
      await removeDeletedMediaFile(storagePath, job.account_id, async path => {
        const result = await pool.query(`select (exists(select 1 from creator_assets where storage_path=$1)
          or exists(select 1 from user_media where storage_path=$1)) as referenced`, [path]);
        return result.rows[0]?.referenced !== false;
      }, root);
    } catch { failed = true; }
  }
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (failed) {
      await client.query("update account_deletion_jobs set state='cleanup_pending',attempt_count=attempt_count+1,last_error_code='MEDIA_CLEANUP_UNAVAILABLE',lease_owner=null,lease_token=null,lease_until=null,updated_at=now() where deletion_id=$1 and lease_token=$2", [job.deletion_id, job.lease_token]);
      await client.query("commit");
      return { completed: false, state: "cleanup_pending" };
    }
    await enqueueWebsiteEvent(client, { eventType: "account.deletion.completed", objectId: job.subject_hash, objectVersion: Math.max(2, Number(job.version) + 1) }, env);
    const update = await client.query(`update account_deletion_jobs set state='completed',version=version+1,account_id=null,
      cleanup_paths='[]'::jsonb,completed_at=now(),updated_at=now(),lease_owner=null,lease_token=null,lease_until=null,last_error_code=null
      where deletion_id=$1 and lease_token=$2 and state='cleanup_pending' returning deletion_id`, [job.deletion_id, job.lease_token]);
    await client.query("commit");
    return { completed: update.rowCount === 1, state: update.rowCount ? "completed" : "stale_lease" };
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }
}

/** One local worker batch. Real account purge is deliberately blocked pending retention/legal policy. */
export async function processAccountDeletionBatch(pool, { env = process.env, limit = 1, workerId = `local-${randomBytes(8).toString("hex")}`, root = uploadRoot } = {}) {
  if (!accountDeletionWorkflowEnabled(env) || !pool || !Number.isInteger(limit) || limit < 1 || limit > 5) return { disabled: true, claimed: 0, completed: 0 };
  const client = await pool.connect();
  let jobs;
  try {
    await client.query("begin");
    const claimed = await client.query(`with candidates as (
      select deletion_id from account_deletion_jobs where state in ('requested','failed','cleanup_pending')
        and (lease_until is null or lease_until<=now()) order by requested_at,deletion_id
        for update skip locked limit $1
    ) update account_deletion_jobs j set lease_owner=$2,lease_token=gen_random_uuid(),lease_until=now()+interval '60 seconds',attempt_count=attempt_count+1,updated_at=now()
      from candidates c where j.deletion_id=c.deletion_id returning j.*`, [limit, workerId]);
    jobs = claimed.rows;
    await client.query("commit");
  } catch (error) { await client.query("rollback").catch(() => {}); throw error; }
  finally { client.release(); }

  const results = [];
  for (const job of jobs) {
    if (job.state === "cleanup_pending") {
      results.push(await finishStorageCleanup(pool, job, root, env));
      continue;
    }
    const worker = await pool.connect();
    try {
      await worker.query("begin");
      const current = (await worker.query("select * from account_deletion_jobs where deletion_id=$1 and lease_token=$2 and lease_until>now() for update", [job.deletion_id, job.lease_token])).rows[0];
      if (!current) { await worker.query("rollback"); results.push({ completed: false, state: "stale_lease" }); continue; }
      const account = (await worker.query("select id,email from accounts where id=$1 for update", [current.account_id])).rows[0];
      if (!account) {
        await worker.query("update account_deletion_jobs set state='cleanup_pending',cleanup_paths='[]'::jsonb,updated_at=now() where deletion_id=$1 and lease_token=$2", [job.deletion_id, job.lease_token]);
        await worker.query("commit");
        results.push({ completed: false, state: "cleanup_pending" });
        continue;
      }
      await worker.query("update account_deletion_jobs set state='processing',version=version+1,updated_at=now() where deletion_id=$1 and lease_token=$2", [job.deletion_id, job.lease_token]);
      await revokeCFScordLinksInTransaction(worker, { websiteAccountId: account.id }, env);
      const shares = (await worker.query("select id,version from creator_music_share_grants where owner_account_id=$1 and status='active' for update", [account.id])).rows;
      for (const share of shares) await revokeMusicShareInTransaction(worker, { shareId: share.id, ownerAccountId: account.id, expectedVersion: Number(share.version) }, env);
      const media = (await worker.query("select storage_path from creator_assets where account_id=$1 union select storage_path from user_media where account_id=$1", [account.id])).rows;
      const cleanupPaths = [...new Set(media.map(row => row.storage_path).filter(Boolean))];
      const allowSyntheticPurge = env.CFS_ACCOUNT_DELETION_SYNTHETIC_PURGE === "local" && String(account.email).toLowerCase().endsWith("@example.invalid");
      if (!allowSyntheticPurge) {
        await worker.query(`update account_deletion_jobs set state='retention_review_required',version=version+1,cleanup_paths='[]'::jsonb,
          last_error_code='RETENTION_POLICY_REVIEW_REQUIRED',lease_owner=null,lease_token=null,lease_until=null,updated_at=now()
          where deletion_id=$1 and lease_token=$2`, [job.deletion_id, job.lease_token]);
        await worker.query("commit");
        results.push({ completed: false, state: "retention_review_required" });
        continue;
      }
      await worker.query("delete from accounts where id=$1", [account.id]);
      await worker.query(`update account_deletion_jobs set state='cleanup_pending',version=version+1,cleanup_paths=$3::jsonb,
        last_error_code=null,updated_at=now() where deletion_id=$1 and lease_token=$2`, [job.deletion_id, job.lease_token, JSON.stringify(cleanupPaths)]);
      await worker.query("commit");
      const updatedJob = { ...job, cleanup_paths: cleanupPaths, version: Number(job.version) + 1 };
      results.push(await finishStorageCleanup(pool, updatedJob, root, env));
    } catch (error) {
      await worker.query("rollback").catch(() => {});
      const code = String(error?.code || "ACCOUNT_DELETION_STEP_FAILED").slice(0, 64);
      await pool.query(`update account_deletion_jobs set state='failed',last_error_code=$3,lease_owner=null,lease_token=null,lease_until=null,updated_at=now()
        where deletion_id=$1 and lease_token=$2 and state not in ('completed','retention_review_required')`, [job.deletion_id, job.lease_token, code]).catch(() => {});
      results.push({ completed: false, state: "failed", error_code: code });
    } finally { worker.release(); }
  }
  return { disabled: false, claimed: jobs.length, completed: results.filter(result => result.state === "completed").length, results };
}

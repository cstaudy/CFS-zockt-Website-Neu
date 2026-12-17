import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import timelineContract from "../launcher/src/native-timeline.cjs";
import { launcherAuthorized, UUID as LAUNCHER_UUID } from "./launcher-auth.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
import { MAX_PENDING_EXPORT_JOBS as MAX_PENDING } from "./creator-module-catalog.js";
const MAX_PAYLOAD_BYTES = 64 * 1024;
const JOB_LEASE_SECONDS = 90;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const stableJson = value => value === null || typeof value !== "object"
  ? JSON.stringify(value)
  : Array.isArray(value) ? `[${value.map(stableJson).join(",")}]`
    : `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;

function view(row) {
  return { id: row.id, project_id: row.project_id, kind: row.kind, status: row.status,
    payload: row.payload || {}, result: row.result || null, error: row.error || null,
    claimed_by_device: row.claimed_by_device || null,
    created_at: row.created_at, updated_at: row.updated_at };
}
export async function listJobs(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const result = await getPool().query(
    "select id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at from tool_jobs where account_id=$1 and kind like 'cut_%' order by created_at desc limit 50",
    [account.id]
  );
  return { ok: true, jobs: result.rows.map(view), limits: { max_pending_jobs: MAX_PENDING } };
}

export async function createJob(req, projectId, kind, payload = {}) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!UUID.test(String(projectId))) return { error: "PROJECT_NOT_FOUND", status: 404 };
  if (kind !== "cut_export" || !isObject(payload)) return { error: "INVALID_EXPORT_JOB", status: 400 };
  if (Buffer.byteLength(JSON.stringify(payload), "utf8") > MAX_PAYLOAD_BYTES)
    return { error: "EXPORT_JOB_TOO_LARGE", status: 413 };

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Serialize concurrent requests for an account before counting pending jobs.
    const locked = await client.query("select id from accounts where id=$1 for update", [account.id]);
    if (!locked.rows[0]) {
      await client.query("ROLLBACK");
      return { error: "AUTHENTICATION_REQUIRED", status: 401 };
    }
    const project = await client.query(
      "select id,name,data from creator_projects where id=$1 and account_id=$2 and kind='cut' and status <> 'archived'",
      [projectId, account.id]
    );
    if (!project.rows[0]) {
      await client.query("ROLLBACK");
      return { error: "PROJECT_NOT_FOUND", status: 404 };
    }
    const pending = await client.query(
      "select count(*)::int as count from tool_jobs where account_id=$1 and status in ('queued','claimed','processing')",
      [account.id]
    );
    if (Number(pending.rows[0]?.count || 0) >= MAX_PENDING) {
      await client.query("ROLLBACK");
      return { error: "JOB_LIMIT_REACHED", status: 429 };
    }
    const projectData = isObject(project.rows[0].data) ? project.rows[0].data : {};
    const clips = Array.isArray(projectData.clips) ? projectData.clips.filter(clip => clip?.selected !== false).slice(0, 100).map((clip, index) => ({
      index, label: String(clip?.label || `Clip ${index + 1}`).slice(0, 160),
      in_ms: Number(clip?.in_ms || 0), out_ms: Number(clip?.out_ms || 0),
      audio_gain_db: Number(clip?.audio_gain_db || 0),
      audio_fade_in_ms: Number(clip?.audio_fade_in_ms || 0),
      audio_fade_out_ms: Number(clip?.audio_fade_out_ms || 0)
    })) : [];
    const manifest = {
      project_id: project.rows[0].id, project_title: project.rows[0].name,
      format: String(projectData.format || "vertical").slice(0, 40),
      source_name: String(projectData.source_name || "").slice(0, 240),
      export_preset: isObject(projectData.export_preset) ? projectData.export_preset : {}, clips
    };
    if (projectData.render_timeline) {
      try { manifest.render_timeline = timelineContract.validateTimeline(projectData.render_timeline); }
      catch { await client.query("ROLLBACK"); return { error:"INVALID_RENDER_TIMELINE", status:400 }; }
    }
    const jobPayload = { ...payload, manifest };
    if (Buffer.byteLength(JSON.stringify(jobPayload), "utf8") > MAX_PAYLOAD_BYTES) {
      await client.query("ROLLBACK");
      return { error: "EXPORT_JOB_TOO_LARGE", status: 413 };
    }
    const result = await client.query(
      "insert into tool_jobs(account_id,project_id,kind,payload) values($1,$2,$3,$4::jsonb) returning id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at",
      [account.id, projectId, kind, JSON.stringify(jobPayload)]
    );
    await client.query("COMMIT");
    return { ok: true, job: view(result.rows[0]) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}

export async function cancelJob(req, id) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!UUID.test(String(id))) return { error: "JOB_NOT_FOUND_OR_RUNNING", status: 409 };
  const result = await getPool().query(
    "update tool_jobs set status='canceled',updated_at=now() where id=$1 and account_id=$2 and kind='cut_export' and status in ('queued','claimed') returning id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at",
    [id, account.id]
  );
  return result.rows[0] ? { ok: true, job: view(result.rows[0]) }
    : { error: "JOB_NOT_FOUND_OR_RUNNING", status: 409 };
}

export async function claimJobs(req) {
  if (!launcherAuthorized(req)) return { error: "LAUNCHER_UNAUTHORIZED", status: 401 };
  const deviceId = req?.headers?.["x-cfs-device-id"];
  if (typeof deviceId !== "string" || !LAUNCHER_UUID.test(deviceId))
    return { error: "DEVICE_ID_REQUIRED", status: 400 };
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Hold the device lock through the claim. Revocation cannot slip between
    // the active-device check and assignment of a queued job.
    const active = await client.query(
      "update launcher_devices set last_seen_at=now(),updated_at=now() where id=$1 and status='active' and account_id is not null returning id,account_id",
      [deviceId]
    );
    const device = active.rows[0];
    if (!device) {
      await client.query("ROLLBACK");
      return { error: "DEVICE_NOT_ACTIVE", status: 403 };
    }
    const resumeRequested = new URL(String(req.url || "/"), "http://localhost").searchParams.get("resume") === "1";
    if (resumeRequested) {
      const resumed = await client.query(
        `with candidate as (
           select id,status from tool_jobs
           where account_id=$1 and kind='cut_export' and claimed_by_device=$2
             and status in ('claimed','processing') and updated_at < now() - ($3 * interval '1 second')
           order by (status='processing') desc,updated_at desc,created_at desc
           limit 1 for update skip locked
         )
         update tool_jobs j set status='claimed',updated_at=date_trunc('milliseconds',clock_timestamp())
         from candidate c where j.id=c.id
           and j.status in ('claimed','processing') and j.updated_at < now() - ($3 * interval '1 second')
         returning j.id,j.project_id,j.kind,j.status,j.payload,j.result,j.error,j.claimed_by_device,j.created_at,j.updated_at`,
        [device.account_id, deviceId, JOB_LEASE_SECONDS]
      );
      await client.query("COMMIT");
      return { ok: true, jobs: resumed.rows.map(view), resumed: Boolean(resumed.rows[0]) };
    }
    const result = await client.query(
      "with next_job as (select id from tool_jobs where account_id=$1 and kind='cut_export' and status='queued' order by created_at for update skip locked limit 1) update tool_jobs set status='claimed',claimed_by_device=$2,updated_at=date_trunc('milliseconds',clock_timestamp()) where id in (select id from next_job) and account_id=$1 and kind='cut_export' and status='queued' returning id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at",
      [device.account_id, deviceId]
    );
    await client.query("COMMIT");
    return { ok: true, jobs: result.rows.map(view) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}

export async function heartbeatLauncherJob(req, id, body) {
  if (!launcherAuthorized(req)) return { error: "LAUNCHER_UNAUTHORIZED", status: 401 };
  const deviceId = req?.headers?.["x-cfs-device-id"];
  if (typeof deviceId !== "string" || !LAUNCHER_UUID.test(deviceId)) return { error: "DEVICE_ID_REQUIRED", status: 400 };
  if (!UUID.test(String(id))) return { error: "JOB_NOT_FOUND_OR_NOT_PROCESSING", status: 409 };
  if (!isObject(body) || typeof body.lease_updated_at !== "string" || !Number.isFinite(Date.parse(body.lease_updated_at)))
    return { error: "JOB_LEASE_REQUIRED", status: 400 };
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const active = await client.query(
      "update launcher_devices set last_seen_at=now(),updated_at=now() where id=$1 and status='active' and account_id is not null returning account_id",
      [deviceId]
    );
    if (!active.rows[0]) { await client.query("ROLLBACK"); return { error: "DEVICE_NOT_ACTIVE", status: 403 }; }
    const job = await client.query(
      "update tool_jobs set updated_at=date_trunc('milliseconds',clock_timestamp()) where id=$1 and account_id=$2 and claimed_by_device=$3 and kind='cut_export' and status='processing' and updated_at=$4::timestamptz returning id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at",
      [id, active.rows[0].account_id, deviceId, body.lease_updated_at]
    );
    if (!job.rows[0]) { await client.query("ROLLBACK"); return { error: "JOB_NOT_FOUND_OR_NOT_PROCESSING", status: 409 }; }
    await client.query("COMMIT");
    return { ok: true, job: view(job.rows[0]), lease_seconds: JOB_LEASE_SECONDS };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}

// The transaction holds the device row lock through the job update to
// serialize revocation. The claimed device predicate below is the final
// ownership check, even when two active devices share one account.
export async function updateLauncherJob(req, id, body) {
  if (!launcherAuthorized(req)) return { error: "LAUNCHER_UNAUTHORIZED", status: 401 };
  const deviceId = req?.headers?.["x-cfs-device-id"];
  if (typeof deviceId !== "string" || !LAUNCHER_UUID.test(deviceId))
    return { error: "DEVICE_ID_REQUIRED", status: 400 };
  if (!UUID.test(String(id))) return { error: "JOB_NOT_FOUND_OR_NOT_CLAIMED", status: 409 };
  if (!isObject(body) || !["processing", "completed", "failed", "canceled"].includes(body.status))
    return { error: "INVALID_JOB_UPDATE", status: 400 };
  if (body.result !== undefined && body.result !== null && !isObject(body.result))
    return { error: "INVALID_JOB_RESULT", status: 400 };
  const resultJson = JSON.stringify(body.result ?? null);
  if (Buffer.byteLength(resultJson, "utf8") > MAX_PAYLOAD_BYTES)
    return { error: "JOB_RESULT_TOO_LARGE", status: 413 };
  if (body.error !== undefined && body.error !== null && typeof body.error !== "string")
    return { error: "INVALID_JOB_ERROR", status: 400 };
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const active = await client.query(
      "update launcher_devices set last_seen_at=now(),updated_at=now() where id=$1 and status='active' and account_id is not null returning account_id",
      [deviceId]
    );
    if (!active.rows[0]) {
      await client.query("ROLLBACK");
      return { error: "DEVICE_NOT_ACTIVE", status: 403 };
    }
    const existing = await client.query(
      "select id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at from tool_jobs where id=$1 and account_id=$2 and claimed_by_device=$3 and kind='cut_export' for update",
      [id, active.rows[0].account_id, deviceId]
    );
    const previous = existing.rows[0];
    if (previous && ["completed", "failed", "canceled"].includes(previous.status)) {
      const sameResult = stableJson(previous.result ?? null) === stableJson(body.result ?? null);
      const sameError = (previous.error || null) === (body.error?.slice(0, 1000) || null);
      if (previous.status === body.status && sameResult && sameError) {
        await client.query("COMMIT");
        return { ok: true, job: view(previous), idempotent: true };
      }
      await client.query("ROLLBACK");
      return { error: "JOB_ALREADY_TERMINAL", status: 409 };
    }
    if (typeof body.lease_updated_at !== "string" || !Number.isFinite(Date.parse(body.lease_updated_at))) {
      await client.query("ROLLBACK");
      return { error: "JOB_LEASE_REQUIRED", status: 400 };
    }
    const result = await client.query(
      "update tool_jobs set status=$3,result=$4::jsonb,error=$5,updated_at=date_trunc('milliseconds',clock_timestamp()) where id=$1 and account_id=$2 and claimed_by_device=$6 and kind='cut_export' and updated_at=$7::timestamptz and (status='claimed' or (status='processing' and $3 <> 'processing')) returning id,project_id,kind,status,payload,result,error,claimed_by_device,created_at,updated_at",
      [id, active.rows[0].account_id, body.status, resultJson, body.error?.slice(0, 1000) || null, deviceId, body.lease_updated_at]
    );
    await client.query("COMMIT");
    return result.rows[0] ? { ok: true, job: view(result.rows[0]) }
      : { error: "JOB_NOT_FOUND_OR_NOT_CLAIMED", status: 409 };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}

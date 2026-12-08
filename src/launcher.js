import crypto from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { deviceCredentialForId, deviceCredentialStatus, launcherAuthorized, launcherSigningSecret, UUID as LAUNCHER_UUID } from "./launcher-auth.js";
import { launcherOnline } from "./creator-status-evidence.js";

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const REGISTER_WINDOW_MS = 10 * 60 * 1000;
const REGISTER_LIMIT = 20;
const REGISTER_MAX_KEYS = 10_000;
const CREDENTIAL_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const registerAttempts = new Map();

function requestAddress(req) {
  // Do not trust forwarding headers here. Render's socket address is the only
  // address available to this rate limiter without introducing a new schema.
  return req?.socket?.remoteAddress || "unknown";
}

function allowRegistration(req) {
  const now = Date.now();
  for (const [key, entry] of registerAttempts) {
    if (entry.resetAt <= now) registerAttempts.delete(key);
  }
  const key = requestAddress(req);
  const current = registerAttempts.get(key);
  if (!current || current.resetAt <= now) {
    if (!current && registerAttempts.size >= REGISTER_MAX_KEYS) return false;
    registerAttempts.set(key, { count: 1, resetAt: now + REGISTER_WINDOW_MS });
    return true;
  }
  if (current.count >= REGISTER_LIMIT) return false;
  current.count += 1;
  return true;
}

export function verificationUrl(code) {
  const configured = process.env.APP_BASE_URL;
  if (typeof configured !== "string" || configured.length === 0) return null;
  try {
    const base = new URL(configured);
    const localHttp = base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
    if ((base.protocol !== "https:" && !localHttp) || base.username || base.password || base.search || base.hash) return null;
    const path = `${base.pathname.replace(/\/$/, "")}/pages/launcher-connect.html`;
    const result = new URL(path, base.origin);
    result.searchParams.set("code", code);
    return result.toString();
  } catch {
    return null;
  }
}

function view(row) {
  return {
    id: row.id,
    machine_name: row.machine_name,
    client_version: row.client_version,
    status: row.status,
    online: launcherOnline(row),
    obs_connected: launcherOnline(row) && row.obs_connected === true,
    obs_version: row.obs_version || null,
    last_seen_at: row.last_seen_at,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

export async function registerDevice(req, body) {
  // Registration is a public, rate-limited pairing bootstrap. It creates only
  // a pending row and grants no account access until the signed-in user
  // confirms the one-time code in the website.
  if (!launcherSigningSecret()) return { error: "LAUNCHER_NOT_CONFIGURED", status: 503 };
  if (!allowRegistration(req)) return { error: "LAUNCHER_REGISTRATION_RATE_LIMITED", status: 429 };
  const input = isObject(body) ? body : {};
  const machine = String(input.machine_name || "Creator PC").trim().slice(0, 120) || "Creator PC";
  const version = String(input.client_version || "").trim().slice(0, 80) || null;
  const code = crypto.randomBytes(5).toString("hex").toUpperCase();
  const credentialExpiresAt = Date.now() + CREDENTIAL_LIFETIME_MS;
  const result = await getPool().query(
    "insert into launcher_devices(machine_name,client_version,device_code,status,expires_at) values($1,$2,$3,'pending',now()+interval '15 minutes') returning id,machine_name,client_version,status,device_code,expires_at",
    [machine, version, code]
  );
  const device = result.rows[0];
  const deviceToken = deviceCredentialForId(device.id, credentialExpiresAt);
  if (!deviceToken) return { error: "LAUNCHER_NOT_CONFIGURED", status: 503 };
  return {
    ok: true,
    device: { ...device, user_code: device.device_code },
    // This is returned only to the registering client. It is never part of a
    // device view, web UI response, log line or job payload.
    device_token: deviceToken,
    credential_expires_at: new Date(credentialExpiresAt).toISOString(),
    verification_url: verificationUrl(device.device_code),
    poll_after_seconds: 3
  };
}

export async function launcherHeartbeat(req, body = {}) {
  const credential = deviceCredentialStatus(req);
  if (credential.present && !credential.valid) return { error: "LAUNCHER_CREDENTIAL_INVALID_OR_EXPIRED", status: 401 };
  if (!launcherAuthorized(req)) return { error: "LAUNCHER_UNAUTHORIZED", status: 401 };
  const id = String(req?.headers?.["x-cfs-device-id"] || "");
  if (!LAUNCHER_UUID.test(id)) return { error: "DEVICE_ID_REQUIRED", status: 400 };

  const specified = body?.obs !== undefined;
  const obs = specified ? body.obs : null;
  if (specified && (!isObject(obs) ||
      (obs.connected !== undefined && typeof obs.connected !== "boolean") ||
      (obs.version !== undefined &&
       (typeof obs.version !== "string" || obs.version.length > 40)))) {
    return { error: "INVALID_OBS_STATUS", status: 400 };
  }

  const result = await getPool().query(
    `update launcher_devices
        set last_seen_at=now(),
            updated_at=now(),
            obs_connected=case when $2 then $3 else obs_connected end,
            obs_version=case when $2 then $4 else obs_version end
      where id=$1 and status='active' and account_id is not null
      returning id,machine_name,client_version,status,last_seen_at,obs_connected,obs_version,created_at,updated_at`,
    [id, specified, obs?.connected === true, typeof obs?.version === "string" ? obs.version.trim() : null]
  );
  return result.rows[0]
    ? { ok: true, device: view(result.rows[0]) }
    : await (async () => {
      const state = await getPool().query(
        "select status,account_id,(expires_at is not null and expires_at<=now()) as link_expired from launcher_devices where id=$1",
        [id]
      );
      const row = state.rows[0];
      if (!row) return { error: "DEVICE_NOT_FOUND", status: 404 };
      if (row.status === "revoked") return { error: "DEVICE_REVOKED", status: 403 };
      if (row.status === "pending" && row.link_expired) return { error: "DEVICE_LINK_EXPIRED", status: 410 };
      return { error: "DEVICE_NOT_ACTIVE", status: 403 };
    })();
}

export async function listDevices(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const result = await getPool().query(
    "select id,machine_name,client_version,status,obs_connected,obs_version,last_seen_at,created_at,updated_at from launcher_devices where account_id=$1 order by updated_at desc",
    [account.id]
  );
  return { ok: true, devices: result.rows.map(view) };
}

export async function getDeviceLink(req, code) {
  const result = await getPool().query(
    "select id,machine_name,client_version,status,expires_at from launcher_devices where device_code=$1 and status='pending' and expires_at>now()",
    [String(code || "").slice(0, 120)]
  );
  const row = result.rows[0];
  if (!row) return { error: "DEVICE_CODE_NOT_FOUND", status: 404 };
  return {
    ok: true,
    device_link: {
      id: row.id,
      machine_name: row.machine_name,
      client_version: row.client_version,
      status: row.status,
      expires_at: row.expires_at
    }
  };
}

export async function confirmDevice(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const input = isObject(body) ? body : {};
  const code = String(input.user_code || "").slice(0, 120);
  const result = await getPool().query(
    "update launcher_devices set account_id=$2,status='active',device_code=null,expires_at=null,updated_at=now() where device_code=$1 and status='pending' and expires_at>now() returning id,machine_name,client_version,status,last_seen_at,obs_connected,obs_version,created_at,updated_at",
    [code, account.id]
  );
  return result.rows[0]
    ? { ok: true, device: view(result.rows[0]) }
    : { error: "DEVICE_CODE_INVALID_OR_EXPIRED", status: 400 };
}

export async function revokeDevice(req, id) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const revoked = await client.query(
      "update launcher_devices set status='revoked',device_code=null,expires_at=null,obs_connected=false,obs_version=null,updated_at=now() where id=$1 and account_id=$2 and status='active' returning id",
      [id, account.id]
    );
    if (!revoked.rows[0]) {
      await client.query("rollback");
      return { error: "DEVICE_NOT_FOUND", status: 404 };
    }
    await client.query(
      "update tool_jobs set status='queued',claimed_by_device=null,updated_at=now() where account_id=$1 and claimed_by_device=$2 and status='claimed'",
      [account.id, id]
    );
    await client.query(
      "update tool_jobs set status='failed',claimed_by_device=null,error='Launcher device revoked during processing',updated_at=now() where account_id=$1 and claimed_by_device=$2 and status='processing'",
      [account.id, id]
    );
    await client.query("commit");
    return { ok: true, revoked: true };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

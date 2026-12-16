import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getPool } from "./db.js";
import { accountAccessView } from "./admin-access.js";
import { sendRecoveryMail } from "./mail.js";
import { isPasswordLongEnough } from "./password-policy.js";
import { publicRegistrationRequiresVerifiedEmail } from "./registration-policy.js";
import { deleteAccountAndOwnedMedia } from "./account-deletion.js";

const scrypt = promisify(scryptCallback);
const sessionDays = 30;

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function passwordHash(password) {
  const salt = randomBytes(16).toString("hex");
  return scrypt(String(password), salt, 64).then(key => `scrypt$${salt}$${Buffer.from(key).toString("hex")}`);
}

async function verifyPassword(password, stored) {
  const [scheme, salt, expectedHex] = String(stored || "").split("$");
  if (scheme !== "scrypt" || !salt || !expectedHex) return false;
  const actual = Buffer.from(await scrypt(String(password), salt, 64));
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function tokenHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

function cookie(name, value, maxAge) {
  return `${name}=${value}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function sessionFromRequest(req) {
  const raw = String(req.headers.cookie || "");
  const row = raw.split(";").map(x => x.trim()).find(x => x.startsWith("cfs_session="));
  return row ? row.slice("cfs_session=".length) : "";
}

export async function register({ email, password, display_name }) {
  const pool = getPool();
  if (!pool) return { error: "DATABASE_UNAVAILABLE", status: 503 };
  const normalized = normalizeEmail(email);
  const name = String(display_name || "").trim();
  if (!/^\S+@\S+\.\S+$/.test(normalized)) return { error: "INVALID_EMAIL", status: 400 };
  if (!isPasswordLongEnough(password)) return { error: "PASSWORD_TOO_SHORT", status: 400 };
  if (name.length < 2 || name.length > 80) return { error: "INVALID_DISPLAY_NAME", status: 400 };
  const hash = await passwordHash(password);
  try {
    const result = await pool.query("insert into accounts (email, password_hash, display_name) values ($1, $2, $3) returning id, email, display_name, role, plan, created_at", [normalized, hash, name]);
    return { account: accountAccessView(result.rows[0]) };
  } catch (error) {
    if (error.code === "23505") return { error: "EMAIL_ALREADY_REGISTERED", status: 409 };
    throw error;
  }
}

export async function login({ email, password }) {
  const pool = getPool();
  if (!pool) return { error: "DATABASE_UNAVAILABLE", status: 503 };
  const result = await pool.query("select id, email, display_name, role, plan, password_hash, email_verified_at, created_at from accounts where email = $1", [normalizeEmail(email)]);
  const account = result.rows[0];
  if (!account || !account.password_hash || !(await verifyPassword(password, account.password_hash))) return { error: "INVALID_CREDENTIALS", status: 401 };
  if (publicRegistrationRequiresVerifiedEmail() && !account.email_verified_at) {
    return { error: "EMAIL_VERIFICATION_REQUIRED", status: 403 };
  }
  const secondFactor = (await pool.query("select enabled, recovery_codes from account_mfa where account_id=$1", [account.id])).rows[0];
  if (secondFactor?.enabled === true) {
    // Each password login consumes one per-account allowance regardless of the
    // caller IP, and the quota is committed atomically in PostgreSQL.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const allowance = (await client.query(`
        update account_mfa set
          login_challenge_window_count = case
            when login_challenge_window_started_at is null
              or login_challenge_window_started_at <= now() - interval '15 minutes'
              then 1
            else login_challenge_window_count + 1 end,
          login_challenge_window_started_at = case
            when login_challenge_window_started_at is null
              or login_challenge_window_started_at <= now() - interval '15 minutes'
              then now()
            else login_challenge_window_started_at end
        where account_id=$1 and enabled=true and
          (login_challenge_window_started_at is null
           or login_challenge_window_started_at <= now() - interval '15 minutes'
           or login_challenge_window_count < 8)
        returning recovery_codes`, [account.id])).rows[0];
      if (!allowance) {
        await client.query("ROLLBACK");
        return { error: "MFA_CHALLENGE_RATE_LIMITED", status: 429 };
      }
      const pendingToken = randomBytes(32).toString("base64url");
      // Do not reset earlier challenges: invalidating them on each password
      // login would let another party disrupt an existing second-factor flow.
      await client.query(
        "insert into mfa_login_challenges(token_hash,account_id,expires_at) values($1,$2,now()+interval '10 minutes')",
        [tokenHash(pendingToken), account.id]
      );
      await client.query("COMMIT");
      return {
        mfa_required: true,
        mfa_methods: { totp: true, recovery: Array.isArray(allowance.recovery_codes) && allowance.recovery_codes.length > 0, passkey: false },
        pendingToken,
        pendingMaxAge: 600
      };
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      throw error;
    } finally {
      client.release();
    }
  }
  const token = randomBytes(32).toString("base64url");
  await pool.query("insert into sessions (account_id, token_hash, expires_at) values ($1, $2, now() + ($3 || ' days')::interval)", [account.id, tokenHash(token), String(sessionDays)]);
  return { account: accountAccessView(account), token, maxAge: sessionDays * 86400 };
}

export async function currentAccount(req) {
  const token = sessionFromRequest(req);
  const pool = getPool();
  if (!token || !pool) return null;
  const result = await pool.query("select a.id, a.email, a.display_name, a.role, a.plan, a.email_verified_at, a.created_at from sessions s join accounts a on a.id = s.account_id where s.token_hash = $1 and s.expires_at > now()", [tokenHash(token)]);
  if (!result.rows[0]) return null;
  await pool.query("update sessions set last_seen_at = now() where token_hash = $1", [tokenHash(token)]);
  return accountAccessView(result.rows[0]);
}

export async function logout(req) {
  const token = sessionFromRequest(req);
  const pool = getPool();
  if (token && pool) await pool.query("delete from sessions where token_hash = $1", [tokenHash(token)]);
  return cookie("cfs_session", "", 0);
}

function sourceAddressHash(sourceAddress) {
  const secret = String(process.env.SESSION_SECRET || "local-recovery-rate-limit");
  return createHash("sha256")
    .update(`${secret}\0${String(sourceAddress || "unknown").trim() || "unknown"}`)
    .digest("hex");
}

function isPool(value) {
  return Boolean(value && typeof value.connect === "function");
}

async function lockAccountMutation(client, accountId) {
  await client.query("select pg_advisory_xact_lock(hashtext($1))", [`account:${accountId}`]);
}

export async function requestPasswordReset(email, sourceAddress = "unknown", poolOverride = null) {
  // Preserve the small test/integration seam used by the existing callers:
  // requestPasswordReset(email, pool) remains valid.
  if (isPool(sourceAddress) && !poolOverride) {
    poolOverride = sourceAddress;
    sourceAddress = "unknown";
  }
  const pool = poolOverride || getPool();
  const normalized = normalizeEmail(email);
  const generic = { message: "Wenn ein passendes Konto existiert, kann eine E-Mail folgen. Die Antwort bleibt für alle Adressen gleich." };
  if (!pool) return { error: "DATABASE_UNAVAILABLE", status: 503 };
  const token = randomBytes(32).toString("base64url");
  const ipHash = sourceAddressHash(sourceAddress);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const accountHint = (await client.query("select id from accounts where email=$1", [normalized])).rows[0];
    const accountLockKey = accountHint?.id ? `account:${accountHint.id}` : `email:${normalized}`;
    // Always acquire the account and source-address locks in the same lexical
    // order. This prevents parallel requests for different accounts from
    // deadlocking when they share an address.
    for (const lockKey of [accountLockKey, `ip:${ipHash}`].sort()) {
      await client.query("select pg_advisory_xact_lock(hashtext($1))", [lockKey]);
    }
    const limits = (await client.query(`
      select
        (select count(*)::int from password_recovery_attempts
          where account_id=$1 and created_at>now()-interval '15 minutes') as account_count,
        (select count(*)::int from password_recovery_attempts
          where ip_hash=$2 and created_at>now()-interval '15 minutes') as ip_count
    `, [accountHint?.id || null, ipHash])).rows[0] || {};
    if (Number(limits.account_count || 0) >= 5 || Number(limits.ip_count || 0) >= 30) {
      // Keep the public response neutral. The request is deliberately not
      // reported as a delivery success and no token is created.
      await client.query("COMMIT");
      return generic;
    }
    const row = (await client.query("select id,email from accounts where email=$1 for update", [normalized])).rows[0];
    await client.query("insert into password_recovery_attempts(account_id,ip_hash) values($1,$2)", [row?.id || null, ipHash]);
    if (!row) { await client.query("COMMIT"); return generic; }
    await client.query("delete from password_recovery_tokens where account_id=$1 or expires_at<=now()", [row.id]);
    await client.query("insert into password_recovery_tokens(account_id,token_hash,expires_at) values($1,$2,now()+interval '30 minutes')", [row.id, tokenHash(token)]);
    const sent = await sen
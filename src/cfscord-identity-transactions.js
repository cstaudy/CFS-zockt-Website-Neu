import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createIdentityAssertion, createIdentityCode, identityCodeHash, verifyIdentityCode, verifyIdentityPkce } from "./cfscord-identity-code.js";

const CLIENT_ID = "cfscord-local";
const PRODUCT = "cfscord";
const CALLBACK = "http://127.0.0.1:3100/api/auth/cfs-identity/callback";
const MAX_VERIFIER_LENGTH = 128;

export function createLocalIdentityCallbackRedirect({ state, decision, code, redirectUri = CALLBACK }) {
  if (redirectUri !== CALLBACK || !/^[A-Za-z0-9_-]{43}$/.test(String(state || "")) || !["continue", "cancel"].includes(decision)) throw new Error("IDENTITY_CALLBACK_REDIRECT_INVALID");
  if (decision === "continue" && (typeof code !== "string" || !code || code.length > 4096)) throw new Error("IDENTITY_CALLBACK_CODE_INVALID");
  const callback = new URL(CALLBACK);
  callback.searchParams.set("state", state);
  if (decision === "continue") callback.searchParams.set("code", code);
  else callback.searchParams.set("error", "access_denied");
  return callback.href;
}

export function localIdentityConfig(env = process.env) {
  if (env.NODE_ENV === "production" || env.CFS_CFSCORD_IDENTITY_ENABLED !== "yes") return null;
  const clientId = String(env.CFS_CFSCORD_IDENTITY_CLIENT_ID || "").trim();
  const redirectUri = String(env.CFS_CFSCORD_IDENTITY_REDIRECT_URI || "").trim();
  const privateKey = String(env.CFS_CFSCORD_IDENTITY_PRIVATE_KEY || "");
  const exchangeSecret = String(env.CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET || "");
  const sessionSecret = String(env.SESSION_SECRET || "");
  if (clientId !== CLIENT_ID || redirectUri !== CALLBACK || !privateKey.includes("BEGIN PRIVATE KEY") || exchangeSecret.length < 32 || sessionSecret.length < 32) return null;
  return Object.freeze({ clientId, redirectUri, privateKey, exchangeSecret, sessionSecret, product: PRODUCT });
}

function clientSecretMatches(actual, expected) {
  const a = Buffer.from(String(actual || ""));
  const b = Buffer.from(String(expected || ""));
  return a.length >= 32 && a.length === b.length && timingSafeEqual(a, b);
}

function sessionHash(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

export function createLocalIdentityConsent({ code, state, accountId, sessionToken, sessionSecret, csrf = randomBytes(32).toString("base64url"), now = Date.now() }) {
  const boundSession = sessionHash(sessionToken);
  if (!code || !/^[A-Za-z0-9_-]{43}$/.test(String(state || "")) || !accountId || !boundSession || String(sessionSecret || "").length < 32 || !/^[A-Za-z0-9_-]{43}$/.test(csrf)) throw new Error("IDENTITY_CONSENT_INVALID");
  const payload = { v: 1, code_hash: createHash("sha256").update(code).digest("hex"), state, account_id: accountId, session_hash: boundSession, csrf_hash: createHash("sha256").update(csrf).digest("hex"), iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 120 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", sessionSecret).update("cfs-cfscord-consent-v1\0").update(encoded).digest("base64url");
  return Object.freeze({ csrf, cookie: `${encoded}.${signature}` });
}

export function verifyLocalIdentityConsent(cookieValue, { code, state, accountId, sessionToken, csrf, sessionSecret, now = Date.now() }) {
  const boundSession = sessionHash(sessionToken);
  if (typeof cookieValue !== "string" || cookieValue.length > 2048 || !boundSession || !code || !csrf || String(sessionSecret || "").length < 32) return false;
  const [encoded, supplied, extra] = cookieValue.split(".");
  if (!encoded || !supplied || extra !== undefined) return false;
  const expected = createHmac("sha256", sessionSecret).update("cfs-cfscord-consent-v1\0").update(encoded).digest("base64url");
  if (!clientSecretMatches(supplied, expected)) return false;
  let payload;
  try { payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")); } catch { return false; }
  const seconds = Math.floor(now / 1000);
  return payload.v === 1 && payload.code_hash === createHash("sha256").update(code).digest("hex") && payload.state === state && payload.account_id === accountId && payload.session_hash === boundSession && payload.csrf_hash === createHash("sha256").update(csrf).digest("hex") && Number.isInteger(payload.iat) && payload.iat <= seconds + 5 && payload.exp > seconds && payload.exp - payload.iat <= 120;
}

export function readLocalIdentityCookie(header, name) {
  const prefix = `${name}=`;
  const item = String(header || "").split(";").map(value => value.trim()).find(value => value.startsWith(prefix));
  return item ? item.slice(prefix.length) : "";
}

/** Format the local consent cookie for the actual transport. This identity
 * protocol is disabled in production and bound to loopback HTTP in dev tests;
 * setting Secure on that HTTP response makes browsers silently drop it. */
export function localIdentityConsentCookieHeader(value, { secure = false, maxAge = 120 } = {}) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_.-]*$/.test(value) || !Number.isInteger(maxAge) || maxAge < 0 || maxAge > 120) throw new Error("IDENTITY_CONSENT_COOKIE_INVALID");
  return `cfs_cfscord_consent=${value}; Max-Age=${maxAge}; Path=/api/identity/cfscord/authorize; HttpOnly${secure ? "; Secure" : ""}; SameSite=Strict`;
}

export async function issueLocalIdentityCode(pool, { accountId, sessionToken, challenge, env = process.env, now = Date.now() }) {
  const config = localIdentityConfig(env);
  const boundSession = sessionHash(sessionToken);
  if (!pool || !config || !accountId || !boundSession || !/^[A-Za-z0-9_-]{43}$/.test(String(challenge || ""))) return { error: "IDENTITY_UNAVAILABLE", status: 503 };
  const jti = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now + 120_000);
  await pool.query("delete from cfscord_identity_codes where expires_at <= now()");
  const inserted = await pool.query(
    `insert into cfscord_identity_codes (jti_hash,account_id,session_hash,client_id,product,redirect_uri,code_challenge,expires_at)
     select $1,a.id,$3,$4,$5,$6,$7,$8 from accounts a
     where a.id=$2 and exists (select 1 from sessions s where s.account_id=a.id and s.token_hash=$3 and s.expires_at>now())
     returning account_id`,
    [identityCodeHash(jti), accountId, boundSession, config.clientId, config.product, config.redirectUri, challenge, expiresAt]
  );
  if (!inserted.rows?.length) return { error: "SESSION_REVOKED", status: 401 };
  return { code: createIdentityCode({ jti, accountId, clientId: config.clientId, redirectUri: config.redirectUri, challenge, now, privateKey: config.privateKey }), state: null, expires_in: 120 };
}

export async function consumeLocalIdentityCode(pool, { code, verifier, clientId, clientSecret, redirectUri, env = process.env, now = Date.now() }) {
  const config = localIdentityConfig(env);
  if (!pool || !config || clientId !== config.clientId || redirectUri !== config.redirectUri || !clientSecretMatches(clientSecret, config.exchangeSecret) || typeof verifier !== "string" || verifier.length > MAX_VERIFIER_LENGTH) return { error: "IDENTITY_REQUEST_INVALID", status: 400 };
  let claims;
  try { claims = verifyIdentityCode(code, { publicKey: config.privateKey, clientId, redirectUri, now, expectedProduct: config.product }); }
  catch { return { error: "IDENTITY_CODE_INVALID_OR_EXPIRED", status: 400 }; }
  if (!verifyIdentityPkce(verifier, claims.code_challenge)) return { error: "IDENTITY_PKCE_FAILED", status: 400 };
  const consumed = await pool.query(
    `delete from cfscord_identity_codes c
     where c.jti_hash=$1 and c.account_id=$2 and c.client_id=$3 and c.product=$4 and c.redirect_uri=$5
       and c.code_challenge=$6 and c.expires_at>now()
       and exists (select 1 from sessions s where s.account_id=c.account_id and s.token_hash=c.session_hash and s.expires_at>now())
     returning c.account_id`,
    [identityCodeHash(claims.jti), claims.sub, clientId, config.product, redirectUri, claims.code_challenge]
  );
  if (!consumed.rows?.[0]) return { error: "IDENTITY_CODE_REPLAYED_OR_REVOKED", status: 401 };
  const account = (await pool.query("select id,email,display_name,email_verified_at from accounts where id=$1", [consumed.rows[0].account_id])).rows?.[0];
  if (!account || !account.email_verified_at) return { error: "VERIFIED_ACCOUNT_REQUIRED", status: 403 };
  return { assertion: createIdentityAssertion({ account, clientId, now, privateKey: config.privateKey }), authenticated: true };
}

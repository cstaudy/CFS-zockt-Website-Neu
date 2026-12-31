import { createHash, createPublicKey, createPrivateKey, randomBytes, sign, timingSafeEqual, verify } from "node:crypto";

export const CFSCORD_IDENTITY_ISSUER = "https://cfs-zockt.de";
export const CFSCORD_IDENTITY_PRODUCT = "cfscord";
export const CFSCORD_IDENTITY_CODE_TTL_SECONDS = 120;
const CODE_TYP = "cfs-identity-code+jwt";
const ASSERTION_TYP = "cfs-identity-assertion+jwt";

function b64(value) { return Buffer.from(value).toString("base64url"); }
function decodeJson(value) {
  try { return JSON.parse(Buffer.from(value, "base64url").toString("utf8")); }
  catch { throw new Error("IDENTITY_CODE_INVALID"); }
}
function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export function identityPkceChallenge(verifier) {
  if (typeof verifier !== "string" || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return null;
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

export function createIdentityCode({ jti = randomBytes(32).toString("base64url"), accountId, clientId, redirectUri, challenge, now = Date.now(), privateKey }) {
  if (!privateKey || !/^[A-Za-z0-9_-]{43}$/.test(jti) || typeof accountId !== "string" || !accountId || !clientId || !redirectUri || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) throw new Error("IDENTITY_CODE_CONFIGURATION_INVALID");
  const issuedAt = Math.floor(now / 1000);
  const header = { alg: "EdDSA", typ: CODE_TYP, kid: "cfs-identity-local-v1" };
  const payload = { iss: CFSCORD_IDENTITY_ISSUER, aud: clientId, product: CFSCORD_IDENTITY_PRODUCT, sub: accountId, jti, redirect_uri: redirectUri, code_challenge: challenge, iat: issuedAt, exp: issuedAt + CFSCORD_IDENTITY_CODE_TTL_SECONDS };
  const signingInput = `${b64(JSON.stringify(header))}.${b64(JSON.stringify(payload))}`;
  return `${signingInput}.${sign(null, Buffer.from(signingInput), createPrivateKey(privateKey)).toString("base64url")}`;
}

export function verifyIdentityCode(code, { publicKey, clientId, redirectUri, now = Date.now(), expectedProduct = CFSCORD_IDENTITY_PRODUCT }) {
  if (typeof code !== "string" || code.length > 4096 || !publicKey || !clientId || !redirectUri) throw new Error("IDENTITY_CODE_INVALID");
  const parts = code.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) throw new Error("IDENTITY_CODE_INVALID");
  const header = decodeJson(parts[0]);
  const claims = decodeJson(parts[1]);
  if (header.alg !== "EdDSA" || header.typ !== CODE_TYP || header.kid !== "cfs-identity-local-v1") throw new Error("IDENTITY_CODE_ALGORITHM_INVALID");
  let valid = false;
  try { valid = verify(null, Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey(publicKey), Buffer.from(parts[2], "base64url")); }
  catch { valid = false; }
  if (!valid) throw new Error("IDENTITY_CODE_SIGNATURE_INVALID");
  const seconds = Math.floor(now / 1000);
  if (claims.iss !== CFSCORD_IDENTITY_ISSUER || claims.aud !== clientId || claims.product !== expectedProduct || claims.redirect_uri !== redirectUri) throw new Error("IDENTITY_CODE_BINDING_INVALID");
  if (typeof claims.sub !== "string" || !claims.sub || typeof claims.jti !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(claims.jti) || !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp) || claims.iat > seconds + 5 || claims.exp <= seconds || claims.exp - claims.iat > CFSCORD_IDENTITY_CODE_TTL_SECONDS) throw new Error("IDENTITY_CODE_EXPIRED");
  if (typeof claims.code_challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(claims.code_challenge)) throw new Error("IDENTITY_CODE_BINDING_INVALID");
  return Object.freeze({ ...claims });
}

export function verifyIdentityPkce(verifier, expectedChallenge) {
  const actual = identityPkceChallenge(verifier);
  return Boolean(actual && safeEqual(actual, expectedChallenge));
}

export function createIdentityAssertion({ account, clientId, now = Date.now(), privateKey }) {
  if (!privateKey || !clientId || !account?.id || !account?.email || !account?.display_name || !account?.email_verified_at) throw new Error("IDENTITY_ASSERTION_ACCOUNT_INVALID");
  const iat = Math.floor(now / 1000);
  const header = { alg: "EdDSA", typ: ASSERTION_TYP, kid: "cfs-identity-local-v1" };
  const payload = { iss: CFSCORD_IDENTITY_ISSUER, aud: clientId, product: CFSCORD_IDENTITY_PRODUCT, sub: account.id, email: String(account.email).toLowerCase(), email_verified: true, name: String(account.display_name).slice(0, 80), jti: randomBytes(32).toString("base64url"), iat, exp: iat + 60 };
  const input = `${b64(JSON.stringify(header))}.${b64(JSON.stringify(payload))}`;
  return `${input}.${sign(null, Buffer.from(input), createPrivateKey(privateKey)).toString("base64url")}`;
}

export function verifyIdentityAssertion(assertion, { publicKey, clientId, now = Date.now() }) {
  if (typeof assertion !== "string" || assertion.length > 4096 || !publicKey || !clientId) throw new Error("IDENTITY_ASSERTION_INVALID");
  const parts = assertion.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) throw new Error("IDENTITY_ASSERTION_INVALID");
  const header = decodeJson(parts[0]), claims = decodeJson(parts[1]);
  if (header.alg !== "EdDSA" || header.typ !== ASSERTION_TYP || header.kid !== "cfs-identity-local-v1") throw new Error("IDENTITY_ASSERTION_ALGORITHM_INVALID");
  let valid = false;
  try { valid = verify(null, Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey(publicKey), Buffer.from(parts[2], "base64url")); } catch {}
  if (!valid) throw new Error("IDENTITY_ASSERTION_SIGNATURE_INVALID");
  const seconds = Math.floor(now / 1000);
  if (claims.iss !== CFSCORD_IDENTITY_ISSUER || claims.aud !== clientId || claims.product !== CFSCORD_IDENTITY_PRODUCT || claims.email_verified !== true || claims.exp <= seconds || claims.iat > seconds + 5 || claims.exp - claims.iat > 60) throw new Error("IDENTITY_ASSERTION_BINDING_INVALID");
  if (typeof claims.sub !== "string" || !claims.sub || typeof claims.jti !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(claims.jti) || typeof claims.email !== "string" || !/^\S+@\S+\.\S+$/.test(claims.email) || typeof claims.name !== "string" || !claims.name) throw new Error("IDENTITY_ASSERTION_CLAIMS_INVALID");
  return Object.freeze({ ...claims });
}

export function identityCodeHash(jti) {
  if (typeof jti !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(jti)) throw new Error("IDENTITY_CODE_INVALID");
  return createHash("sha256").update("cfs-identity-code-v1\0").update(jti, "ascii").digest("hex");
}

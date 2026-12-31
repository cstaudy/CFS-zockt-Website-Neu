import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, createHash } from "node:crypto";
import test from "node:test";
import { createIdentityCode, identityPkceChallenge, verifyIdentityAssertion, verifyIdentityCode } from "../src/cfscord-identity-code.js";
import { consumeLocalIdentityCode, createLocalIdentityCallbackRedirect, createLocalIdentityConsent, issueLocalIdentityCode, localIdentityConsentCookieHeader, verifyLocalIdentityConsent } from "../src/cfscord-identity-transactions.js";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();
const exchangeSecret = randomBytes(32).toString("base64url");
const env = { NODE_ENV: "development", CFS_CFSCORD_IDENTITY_ENABLED: "yes", CFS_CFSCORD_IDENTITY_CLIENT_ID: "cfscord-local", CFS_CFSCORD_IDENTITY_REDIRECT_URI: "http://127.0.0.1:3100/api/auth/cfs-identity/callback", CFS_CFSCORD_IDENTITY_PRIVATE_KEY: privatePem, CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET: exchangeSecret, SESSION_SECRET: randomBytes(32).toString("base64url") };
const accountId = "48ae8ce8-f2c8-4fe9-935b-e7fa34c82799";
function verifier() { return randomBytes(32).toString("base64url"); }
function sessionHash(token) { return createHash("sha256").update(token).digest("hex"); }
function fakePool({ accountVerified = true } = {}) {
  const rows = new Map();
  const sessions = new Map();
  const accounts = new Map([[accountId, { id: accountId, email: "synthetic@example.test", display_name: "Synthetic Creator", email_verified_at: accountVerified ? new Date() : null }]]);
  return {
    rows, sessions, accounts,
    async query(sql, values) {
      if (sql.includes("insert into cfscord_identity_codes")) {
        const [hash, id, boundSession, clientId, product, redirectUri, challenge, expiresAt] = values;
        if (id !== accountId || !sessions.get(boundSession)?.active) return { rows: [] };
        rows.set(hash, { hash, accountId: id, sessionHash: boundSession, clientId, product, redirectUri, challenge, expiresAt });
        return { rows: [{ account_id: id }] };
      }
      if (sql.includes("delete from cfscord_identity_codes where expires_at <= now()")) return { rows: [] };
      if (sql.includes("delete from cfscord_identity_codes")) {
        const [hash, id, clientId, product, redirectUri, challenge] = values;
        const row = rows.get(hash);
        if (!row || row.accountId !== id || row.clientId !== clientId || row.product !== product || row.redirectUri !== redirectUri || row.challenge !== challenge || Date.parse(row.expiresAt) <= Date.now() || !sessions.get(row.sessionHash)?.active) return { rows: [] };
        rows.delete(hash);
        return { rows: [{ account_id: id }] };
      }
      if (sql.includes("select id,email,display_name,email_verified_at from accounts")) return { rows: accounts.has(values[0]) ? [accounts.get(values[0])] : [] };
      throw new Error("IDENTITY_TEST_UNEXPECTED_QUERY");
    }
  };
}
function freshSession(pool) { const token = randomBytes(32).toString("base64url"); pool.sessions.set(sessionHash(token), { active: true }); return token; }
const redirectUri = env.CFS_CFSCORD_IDENTITY_REDIRECT_URI;

test("Ed25519 code signature, product, client and exact redirect bindings are enforced", () => {
  const v = verifier(), challenge = identityPkceChallenge(v);
  const code = createIdentityCode({ accountId, clientId: "cfscord-local", redirectUri, challenge, privateKey: privatePem });
  const claims = verifyIdentityCode(code, { publicKey: publicPem, clientId: "cfscord-local", redirectUri });
  assert.equal(claims.sub, accountId);
  assert.throws(() => verifyIdentityCode(code, { publicKey: publicPem, clientId: "other-client", redirectUri }), /BINDING/);
  assert.throws(() => verifyIdentityCode(code, { publicKey: publicPem, clientId: "cfscord-local", redirectUri: "http://localhost:3100/api/auth/cfs-identity/callback" }), /BINDING/);
  const parts = code.split(".");
  parts[1] = Buffer.from(JSON.stringify({ iss: claims.iss, aud: claims.aud, product: "other", sub: claims.sub, jti: claims.jti, redirect_uri: claims.redirect_uri, code_challenge: claims.code_challenge, iat: claims.iat, exp: claims.exp })).toString("base64url");
  assert.throws(() => verifyIdentityCode(`${parts[0]}.${parts[1]}.${code.split(".")[2]}`, { publicKey: publicPem, clientId: "cfscord-local", redirectUri }), /SIGNATURE/);
});

test("PKCE mismatch and expired code fail before redemption", async () => {
  const pool = fakePool(), token = freshSession(pool), v = verifier();
  const started = await issueLocalIdentityCode(pool, { accountId, sessionToken: token, challenge: identityPkceChallenge(v), env });
  assert.equal((await consumeLocalIdentityCode(pool, { code: started.code, verifier: verifier(), clientId: "cfscord-local", clientSecret: exchangeSecret, redirectUri, env })).error, "IDENTITY_PKCE_FAILED");
  const expiring = createIdentityCode({ accountId, clientId: "cfscord-local", redirectUri, challenge: identityPkceChallenge(v), now: Date.now() - 121_000, privateKey: privatePem });
  assert.equal((await consumeLocalIdentityCode(pool, { code: expiring, verifier: v, clientId: "cfscord-local", clientSecret: exchangeSecret, redirectUri, env })).error, "IDENTITY_CODE_INVALID_OR_EXPIRED");
});

test("a valid code is consumed once and account/session-bound", async () => {
  const pool = fakePool(), token = freshSession(pool), v = verifier();
  const started = await issueLocalIdentityCode(pool, { accountId, sessionToken: token, challenge: identityPkceChallenge(v), env });
  assert.equal(started.expires_in, 120);
  assert.equal((await consumeLocalIdentityCode(pool, { code: started.code, verifier: v, clientId: "cfscord-local", clientSecret: `${exchangeSecret}wrong`, redirectUri, env })).error, "IDENTITY_REQUEST_INVALID");
  const result = await consumeLocalIdentityCode(pool, { code: started.code, verifier: v, clientId: "cfscord-local", clientSecret: exchangeSecret, redirectUri, env });
  const identity = verifyIdentityAssertion(result.assertion, { publicKey: publicPem, clientId: "cfscord-local" });
  assert.equal(identity.sub, accountId);
  assert.equal(identity.email, "synthetic@example.test");
  assert.equal((await consumeLocalIdentityCode(pool, { code: started.code, verifier: v, clientId: "cfscord-local", clientSecret: exchangeSecret, redirectUri, env })).error, "IDENTITY_CODE_REPLAYED_OR_REVOKED");
  const otherPool = fakePool(), otherToken = freshSession(otherPool), otherVerifier = verifier();
  const another = await issueLocalIdentityCode(otherPool, { accountId, sessionToken: otherToken, challenge: identityPkceChallenge(otherVerifier), env });
  otherPool.sessions.get(sessionHash(otherToken)).active = false;
  assert.equal((await consumeLocalIdentityCode(otherPool, { code: another.code, verifier: otherVerifier, clientId: "cfscord-local", clientSecret: exchangeSecret, redirectUri, env })).error, "IDENTITY_CODE_REPLAYED_OR_REVOKED");
});

test("unverified identities and production configuration fail closed", async () => {
  const pool = fakePool({ accountVerified: false }), token = freshSession(pool), v = verifier();
  const started = await issueLocalIdentityCode(pool, { accountId, sessionToken: token, challenge: identityPkceChallenge(v), env });
  assert.equal((await consumeLocalIdentityCode(pool, { code: started.code, verifier: v, clientId: "cfscord-local", clientSecret: exchangeSecret, redirectUri, env })).error, "VERIFIED_ACCOUNT_REQUIRED");
  assert.equal((await issueLocalIdentityCode(pool, { accountId, sessionToken: token, challenge: identityPkceChallenge(v), env: { ...env, NODE_ENV: "production" } })).error, "IDENTITY_UNAVAILABLE");
});

test("consent proof is short-lived and bound to the exact code, state, account, session and CSRF value", () => {
  const token = randomBytes(32).toString("base64url"), code = "opaque-local-code", state = randomBytes(32).toString("base64url");
  const proof = createLocalIdentityConsent({ code, state, accountId, sessionToken: token, sessionSecret: env.SESSION_SECRET });
  const common = { code, state, accountId, sessionToken: token, csrf: proof.csrf, sessionSecret: env.SESSION_SECRET };
  assert.equal(verifyLocalIdentityConsent(proof.cookie, common), true);
  assert.equal(verifyLocalIdentityConsent(proof.cookie, { ...common, code: `${code}x` }), false);
  assert.equal(verifyLocalIdentityConsent(proof.cookie, { ...common, state: `${state}x` }), false);
  assert.equal(verifyLocalIdentityConsent(proof.cookie, { ...common, accountId: "another-account" }), false);
  assert.equal(verifyLocalIdentityConsent(proof.cookie, { ...common, sessionToken: randomBytes(32).toString("base64url") }), false);
  assert.equal(verifyLocalIdentityConsent(proof.cookie, { ...common, csrf: randomBytes(32).toString("base64url") }), false);
  assert.equal(verifyLocalIdentityConsent(`${proof.cookie}x`, common), false);
  assert.equal(verifyLocalIdentityConsent(proof.cookie, { ...common, now: Date.now() + 121_000 }), false);
});

test("consent continuation and cancellation use only the pinned local callback", () => {
  const state = randomBytes(32).toString("base64url");
  const success = new URL(createLocalIdentityCallbackRedirect({ state, decision: "continue", code: "signed-code" }));
  assert.equal(success.origin, "http://127.0.0.1:3100");
  assert.equal(success.pathname, "/api/auth/cfs-identity/callback");
  assert.equal(success.searchParams.get("state"), state);
  assert.equal(success.searchParams.get("code"), "signed-code");
  const cancel = new URL(createLocalIdentityCallbackRedirect({ state, decision: "cancel" }));
  assert.equal(cancel.searchParams.get("error"), "access_denied");
  assert.equal(cancel.searchParams.has("code"), false);
  assert.throws(() => createLocalIdentityCallbackRedirect({ state, decision: "continue", code: "x", redirectUri: "http://localhost:3100/callback" }), /REDIRECT/);
  assert.throws(() => createLocalIdentityCallbackRedirect({ state, decision: "unexpected", code: "signed-code" }), /REDIRECT/);
});

test("loopback HTTP consent cookie is browser-sendable and HTTPS keeps Secure", () => {
  const cookie = randomBytes(32).toString("base64url") + "." + randomBytes(32).toString("base64url");
  const local = localIdentityConsentCookieHeader(cookie, { secure: false });
  assert.match(local, /^cfs_cfscord_consent=[A-Za-z0-9_.-]+; Max-Age=120; Path=\/api\/identity\/cfscord\/authorize; HttpOnly; SameSite=Strict$/);
  assert.doesNotMatch(local, /(?:^|; )Secure(?:;|$)/, "Secure cookies would be rejected on the pinned local HTTP issuer.");
  const tls = localIdentityConsentCookieHeader(cookie, { secure: true });
  assert.match(tls, /; HttpOnly; Secure; SameSite=Strict$/);
  assert.equal(localIdentityConsentCookieHeader("", { secure: false, maxAge: 0 }).startsWith("cfs_cfscord_consent=; Max-Age=0;"), true);
  assert.throws(() => localIdentityConsentCookieHeader("bad; Path=/"), /COOKIE_INVALID/);
});

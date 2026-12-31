import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { consumeLocalIdentityCode, issueLocalIdentityCode } from "../src/cfscord-identity-transactions.js";
import { identityPkceChallenge, verifyIdentityAssertion } from "../src/cfscord-identity-code.js";

const databaseUrl = String(process.env.DATABASE_URL || "");
if (process.env.CFS_CFSCORD_IDENTITY_PG_ACCEPTANCE !== "yes") {
  console.log("CFScord identity PostgreSQL acceptance: SKIPPED (explicit isolated-database opt-in missing).");
  process.exit(0);
}
let parsed;
try { parsed = new URL(databaseUrl); } catch { throw new Error("REFUSED: explicit isolated test DATABASE_URL required."); }
if (!new Set(["127.0.0.1", "::1", "localhost"]).has(parsed.hostname) || parsed.pathname !== "/cfs_ci_14_2" || process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes") {
  throw new Error("REFUSED: identity PostgreSQL acceptance only runs against the guarded cfs_ci_14_2 loopback test database.");
}

const adminPool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 3000 });
const ids = [randomUUID(), randomUUID()];
const tokens = [randomBytes(32).toString("base64url"), randomBytes(32).toString("base64url")];
const hash = value => createHash("sha256").update(value).digest("hex");
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const env = {
  NODE_ENV: "test",
  CFS_CFSCORD_IDENTITY_ENABLED: "yes",
  CFS_CFSCORD_IDENTITY_CLIENT_ID: "cfscord-local",
  CFS_CFSCORD_IDENTITY_REDIRECT_URI: "http://127.0.0.1:3100/api/auth/cfs-identity/callback",
  CFS_CFSCORD_IDENTITY_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET: randomBytes(32).toString("base64url"),
  SESSION_SECRET: randomBytes(32).toString("base64url"),
};
const redirectUri = env.CFS_CFSCORD_IDENTITY_REDIRECT_URI;

const schema = `identity_test_${randomBytes(8).toString("hex")}`;
const isolatedUrl = new URL(databaseUrl);
isolatedUrl.searchParams.set("options", `-c search_path=${schema},public`);
const pool = new Pool({ connectionString: isolatedUrl.toString(), max: 2, connectionTimeoutMillis: 3000 });
try {
  await adminPool.query(`create schema ${schema}`);
  await pool.query(`create table accounts (id uuid primary key, email text not null unique, display_name text not null, role text not null default 'creator', email_verified_at timestamptz)`);
  await pool.query(`create table sessions (id uuid primary key default gen_random_uuid(), account_id uuid not null references accounts(id) on delete cascade, token_hash text not null unique, expires_at timestamptz not null)`);
  const marker = `identity-pg-${randomBytes(8).toString("hex")}`;
  const migration = await readFile(new URL("../docs/operations/CFSCORD_IDENTITY_CODES_DRAFT.sql", import.meta.url), "utf8");
  await pool.query(migration);
  await pool.query("insert into accounts(id,email,display_name,role,email_verified_at) values ($1,$2,$3,'creator',now()),($4,$5,$6,'creator',now())", [ids[0], `${marker}-one@example.test`, "Synthetic One", ids[1], `${marker}-two@example.test`, "Synthetic Two"]);
  await pool.query("insert into sessions(account_id,token_hash,expires_at) values ($1,$2,now()+interval '10 minutes'),($3,$4,now()+interval '10 minutes')", [ids[0], hash(tokens[0]), ids[1], hash(tokens[1])]);

  const verifier = randomBytes(32).toString("base64url");
  const started = await issueLocalIdentityCode(pool, { accountId: ids[0], sessionToken: tokens[0], challenge: identityPkceChallenge(verifier), env });
  assert.equal(started.expires_in, 120);
  const accepted = await consumeLocalIdentityCode(pool, { code: started.code, verifier, clientId: "cfscord-local", clientSecret: env.CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET, redirectUri, env });
  assert.equal(accepted.authenticated, true);
  assert.equal(verifyIdentityAssertion(accepted.assertion, { publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(), clientId: "cfscord-local" }).sub, ids[0]);
  assert.equal((await consumeLocalIdentityCode(pool, { code: started.code, verifier, clientId: "cfscord-local", clientSecret: env.CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET, redirectUri, env })).error, "IDENTITY_CODE_REPLAYED_OR_REVOKED");

  const otherVerifier = randomBytes(32).toString("base64url");
  const other = await issueLocalIdentityCode(pool, { accountId: ids[1], sessionToken: tokens[1], challenge: identityPkceChallenge(otherVerifier), env });
  assert.equal((await consumeLocalIdentityCode(pool, { code: other.code, verifier, clientId: "cfscord-local", clientSecret: env.CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET, redirectUri, env })).error, "IDENTITY_PKCE_FAILED");
  assert.equal((await consumeLocalIdentityCode(pool, { code: other.code, verifier: otherVerifier, clientId: "another-product-client", clientSecret: env.CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET, redirectUri, env })).error, "IDENTITY_REQUEST_INVALID");
  await pool.query("delete from sessions where account_id=$1", [ids[1]]);
  assert.equal((await consumeLocalIdentityCode(pool, { code: other.code, verifier: otherVerifier, clientId: "cfscord-local", clientSecret: env.CFS_CFSCORD_IDENTITY_EXCHANGE_SECRET, redirectUri, env })).error, "IDENTITY_CODE_REPLAYED_OR_REVOKED");
  assert.equal((await pool.query("select count(*)::int as n from cfscord_identity_codes where account_id=any($1::uuid[])", [ids])).rows[0].n, 1, "A session-revoked code may remain only until its short expiry, but must be unusable.");
  console.log("CFScord identity PostgreSQL acceptance: PASS (draft migration, two isolated synthetic users, PKCE, target binding, one-use redemption, and session revocation).");
} catch (error) {
  console.error(`CFScord identity PostgreSQL acceptance failed: ${String(error?.message || "unknown error")}`);
  throw error;
} finally {
  await pool.end();
  await adminPool.query(`drop schema if exists ${schema} cascade`).catch(() => {});
  await adminPool.end();
}

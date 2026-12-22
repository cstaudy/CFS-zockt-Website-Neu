import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { clientAddress } from "../src/client-address.js";
import { sharedRateLimitsEnabled, sharedRateLimitSecretStrength } from "../src/shared-rate-limit.js";

const local = clientAddress({ socket: { remoteAddress: "127.0.0.1" }, headers: {} }, { NODE_ENV: "test" });
assert.equal(local, "127.0.0.1");
assert.throws(() => clientAddress({ socket: { remoteAddress: "10.0.0.5" }, headers: { "x-forwarded-for": "203.0.113.1" } }, { NODE_ENV: "production" }),
  /CLIENT_ADDRESS_SOURCE_NOT_CONFIGURED/);
assert.throws(() => clientAddress({ socket: { remoteAddress: "10.0.0.5" }, headers: { "x-forwarded-for": "" } }, {
  NODE_ENV: "production", CFS_RATE_LIMIT_CLIENT_IP_SOURCE: "render-x-forwarded-for", CFS_TRUSTED_PROXY_HOPS: "1"
}), /CLIENT_ADDRESS_FORWARDED_CHAIN_INVALID/);
assert.equal(clientAddress({ socket: { remoteAddress: "10.0.0.5" }, headers: { "x-forwarded-for": "198.51.100.8, 203.0.113.2" } }, {
  NODE_ENV: "production", CFS_RATE_LIMIT_CLIENT_IP_SOURCE: "render-x-forwarded-for", CFS_TRUSTED_PROXY_HOPS: "1"
}), "203.0.113.2");

assert.equal(sharedRateLimitsEnabled({}), false);
assert.equal(sharedRateLimitsEnabled({ CFS_SHARED_RATE_LIMITS_ENABLED: "yes" }), true);
assert.throws(() => sharedRateLimitsEnabled({ CFS_SHARED_RATE_LIMITS_ENABLED: "true" }), /SHARED_RATE_LIMIT_CONFIGURATION_INVALID/);
assert.equal(sharedRateLimitSecretStrength({ CFS_RATE_LIMIT_HMAC_SECRET: "x".repeat(32) }), true);
assert.equal(sharedRateLimitSecretStrength({ SESSION_SECRET: "x".repeat(64) }), false,
  "shared key hashing must use its dedicated stable HMAC secret");

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
for (const token of ["registration-identity", "login-identity", "password-reset-identity", "email-verification-identity", "oauth-start", "upload"]) {
  assert.ok(server.includes(token), `shared limiter route ${token} must be wired`);
}
assert.match(server, /SHARED_RATE_LIMIT_UNAVAILABLE/);
assert.match(server, /cleanupExpiredSharedRateLimits\(\{ batchSize: 1000 \}\)/);
const policy = await readFile(new URL("../src/registration-policy.js", import.meta.url), "utf8");
assert.match(policy, /SHARED_RATE_LIMITS_REQUIRED/);
const migrationList = await readFile(new URL("../src/migrations.js", import.meta.url), "utf8");
assert.doesNotMatch(migrationList, /041_shared_rate_limit_store\.sql/,
  "draft migration 041 must not enter the regular migration runner");

console.log("Shared rate limiting: fail-closed proxy selection, route coverage, expiry cleanup, dedicated HMAC secret, closed registration gate and unregistered draft migration passed.");

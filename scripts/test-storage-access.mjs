import assert from "node:assert/strict";
import { createStorageAccessToken, verifyStorageAccessToken } from "../src/storage-access.js";

const secret = "synthetic-only-storage-access-secret-which-is-long-enough";
const accountId = "123e4567-e89b-42d3-a456-426614174000";
const storagePath = `${accountId}-123e4567-e89b-42d3-a456-426614174123.mp4`;
const now = Date.UTC(2026, 11, 17, 12, 0, 0);
const token = createStorageAccessToken({ accountId, storagePath, ttlSeconds: 120, secret, now });
assert.deepEqual(verifyStorageAccessToken(token, { storagePath, secret, now: now + 119_000 }), {
  accountId, expiresAt: now + 120_000
});
assert.equal(verifyStorageAccessToken(token, { storagePath, secret, now: now + 120_000 }), null,
  "Temporary access expires at its exact deadline");
assert.equal(verifyStorageAccessToken(token, { storagePath: `${accountId}-different.mp4`, secret, now }), null,
  "A token cannot be replayed against a different object path");
const [tokenPayload, tokenSignature] = token.split(".");
const alteredSignature = `${tokenPayload}.${tokenSignature[0] === "A" ? "B" : "A"}${tokenSignature.slice(1)}`;
assert.equal(verifyStorageAccessToken(alteredSignature, { storagePath, secret, now }), null,
  "Modified signatures must fail closed");
assert.throws(() => createStorageAccessToken({ accountId, storagePath, ttlSeconds: 301, secret, now }),
  { message: "STORAGE_ACCESS_TOKEN_REQUEST_INVALID" });
assert.throws(() => createStorageAccessToken({ accountId, storagePath: "../private.mp4", ttlSeconds: 60, secret, now }),
  { message: "STORAGE_ACCESS_TOKEN_REQUEST_INVALID" });

console.log("Temporary media access: owner binding, object binding, five-minute TTL ceiling, expiry and tamper rejection passed.");

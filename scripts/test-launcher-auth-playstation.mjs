import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { deviceCredentialForId, launcherAuthorized, launcherConfigured, verifyDeviceCredential, UUID } from "../src/launcher-auth.js";

const original = process.env.LAUNCHER_BRIDGE_SECRET;
const originalDeviceSigning = process.env.LAUNCHER_DEVICE_SIGNING_SECRET;
const originalLegacyEnabled = process.env.LAUNCHER_LEGACY_BRIDGE_ENABLED;
const deviceId = "123e4567-e89b-42d3-a456-426614174000";
try {
  delete process.env.LAUNCHER_BRIDGE_SECRET;
  delete process.env.LAUNCHER_DEVICE_SIGNING_SECRET;
  delete process.env.LAUNCHER_LEGACY_BRIDGE_ENABLED;
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "x" } }), false,
    "No configured secret must fail closed");
  process.env.LAUNCHER_BRIDGE_SECRET = "legacy-short-secret";
  assert.equal(launcherConfigured(), false, "Legacy credentials do not count as configured while rollout is disabled");
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "legacy-short-secret", "x-cfs-device-id": deviceId } }), false,
    "Legacy credentials must stay disabled unless the rollout flag is explicit");
  process.env.LAUNCHER_LEGACY_BRIDGE_ENABLED = "true";
  assert.equal(launcherConfigured(), true, "Explicitly enabled legacy credentials are reported as configured");
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "legacy-short-secret", "x-cfs-device-id": deviceId } }), true,
    "Explicitly enabled legacy credentials remain compatible during rollout");
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "legacy-short-secreT", "x-cfs-device-id": deviceId } }), false);
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "legacy-short-secret" } }), false);
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "legacy-short-secret", "x-cfs-device-id": deviceId, "x-cfs-device-token": "" } }), false,
    "Mixed authentication headers must fail closed");
  assert.equal(launcherAuthorized({ headers: {} }), false);
  assert.equal(launcherAuthorized({}), false);
  process.env.LAUNCHER_BRIDGE_SECRET = "";
  assert.equal(launcherConfigured(), false);
  assert.equal(launcherAuthorized({ headers: { "x-cfs-launcher-secret": "" } }), false);
  assert.equal(UUID.test("123e4567-e89b-42d3-a456-426614174000"), true);
  assert.equal(UUID.test("a' OR 1=1"), false);

  process.env.LAUNCHER_DEVICE_SIGNING_SECRET = "ci-only-device-signing-secret-with-sufficient-entropy";
  assert.equal(launcherConfigured(), true, "Dedicated signing credentials are reported as configured");
  const expiresAt = Date.now() + 60_000;
  const token = deviceCredentialForId(deviceId, expiresAt);
  assert.match(token, /^cfsd_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(verifyDeviceCredential(token), { deviceId, expiresAt });
  assert.equal(launcherAuthorized({ headers: { "x-cfs-device-id": deviceId, "x-cfs-device-token": token } }), true,
    "A valid per-device credential must authorize its own device");
  assert.equal(launcherAuthorized({ headers: { "x-cfs-device-id": "123e4567-e89b-42d3-a456-426614174001", "x-cfs-device-token": token } }), false,
    "A credential must not authorize another device");
  assert.equal(verifyDeviceCredential(`${token}tampered`), null);
  assert.equal(launcherAuthorized({ headers: { "x-cfs-device-id": deviceId, "x-cfs-device-token": token, "x-cfs-launcher-secret": "legacy-short-secret" } }), false,
    "A valid device token must not be combined with the legacy mode");

  const expiredPayload = Buffer.from(`${deviceId}|${Date.now() - 1}`).toString("base64url");
  const expiredToken = `cfsd_${expiredPayload}.${createHmac("sha256", process.env.LAUNCHER_DEVICE_SIGNING_SECRET).update(expiredPayload).digest("base64url")}`;
  assert.equal(verifyDeviceCredential(expiredToken), null, "Expired credentials must fail closed");
} finally {
  if (original === undefined) delete process.env.LAUNCHER_BRIDGE_SECRET;
  else process.env.LAUNCHER_BRIDGE_SECRET = original;
  if (originalDeviceSigning === undefined) delete process.env.LAUNCHER_DEVICE_SIGNING_SECRET;
  else process.env.LAUNCHER_DEVICE_SIGNING_SECRET = originalDeviceSigning;
  if (originalLegacyEnabled === undefined) delete process.env.LAUNCHER_LEGACY_BRIDGE_ENABLED;
  else process.env.LAUNCHER_LEGACY_BRIDGE_ENABLED = originalLegacyEnabled;
}
console.log("Launcher auth: explicit legacy rollout, signed per-device binding, expiry and mixed-header fail-closed checks passed.");

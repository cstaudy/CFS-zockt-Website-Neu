import assert from "node:assert/strict";
import { registrationPolicy, publicRegistrationRequiresVerifiedEmail } from "../src/registration-policy.js";

const mailReady = { email_verification_available: true };
const mailUnavailable = { email_verification_available: false };

assert.deepEqual(registrationPolicy({ NODE_ENV: "production" }, mailReady), {
  enabled: false,
  requires_email_verification: false,
  email_delivery_available: true,
  reason: "REGISTRATION_CLOSED"
});
assert.deepEqual(registrationPolicy({ NODE_ENV: "production", CFS_PUBLIC_REGISTRATION_ENABLED: "yes" }, mailUnavailable), {
  enabled: false,
  requires_email_verification: true,
  email_delivery_available: false,
  reason: "SHARED_RATE_LIMITS_REQUIRED"
});
assert.deepEqual(registrationPolicy({ NODE_ENV: "production", CFS_PUBLIC_REGISTRATION_ENABLED: "yes", CFS_SHARED_RATE_LIMITS_ENABLED: "yes" }, mailUnavailable), {
  enabled: false,
  requires_email_verification: true,
  email_delivery_available: false,
  reason: "EMAIL_VERIFICATION_UNAVAILABLE"
});
assert.deepEqual(registrationPolicy({ NODE_ENV: "production", CFS_PUBLIC_REGISTRATION_ENABLED: "yes", CFS_SHARED_RATE_LIMITS_ENABLED: "yes" }, mailReady), {
  enabled: true,
  requires_email_verification: true,
  email_delivery_available: true,
  reason: null
});
assert.equal(registrationPolicy({ NODE_ENV: "production", CFS_PUBLIC_REGISTRATION_ENABLED: "yes", CFS_SHARED_RATE_LIMITS_ENABLED: "true" }, mailReady).reason,
  "SHARED_RATE_LIMIT_CONFIGURATION_INVALID", "malformed shared-limit configuration must keep registration closed");
assert.equal(registrationPolicy({ NODE_ENV: "development" }, mailUnavailable).enabled, false,
  "Registration is closed by default even if NODE_ENV is omitted or non-production");
assert.equal(registrationPolicy({ NODE_ENV: "test", CFS_LOCAL_INTERACTIVE_ACCEPTANCE: "yes", DATABASE_URL: "postgresql://test@127.0.0.1:64549/test" }, mailUnavailable).enabled, true,
  "Only explicit local acceptance with a loopback database may bypass external email");
assert.equal(registrationPolicy({ NODE_ENV: "test", CFS_LOCAL_INTERACTIVE_ACCEPTANCE: "yes", DATABASE_URL: "postgresql://test@remote.example/test" }, mailUnavailable).enabled, false,
  "A local acceptance flag must not enable registration against a remote database");
assert.equal(publicRegistrationRequiresVerifiedEmail({ CFS_PUBLIC_REGISTRATION_ENABLED: "yes" }), true);
assert.equal(publicRegistrationRequiresVerifiedEmail({}), false);

console.log("Registration policy: closed by default, explicit public opt-in requires functioning email verification, and only explicit local acceptance with loopback database may bypass external mail.");

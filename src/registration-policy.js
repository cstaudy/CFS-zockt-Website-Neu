import { mailStatus } from "./mail.js";
import { sharedRateLimitsEnabled } from "./shared-rate-limit.js";

const affirmative = value => String(value || "").trim().toLowerCase() === "yes";

function localAcceptanceOptIn(env) {
  if (String(env.NODE_ENV || "").trim().toLowerCase() === "production" ||
      !(affirmative(env.CFS_LOCAL_INTERACTIVE_ACCEPTANCE) || affirmative(env.CFS_CI_DATABASE_ACCEPTANCE))) return false;
  try {
    return ["localhost", "127.0.0.1", "::1"].includes(new URL(String(env.DATABASE_URL || "")).hostname);
  } catch {
    return false;
  }
}

export function registrationPolicy(env = process.env, mail = mailStatus()) {
  const explicitlyEnabled = affirmative(env.CFS_PUBLIC_REGISTRATION_ENABLED);
  const requiresEmailVerification = explicitlyEnabled;
  const localAcceptance = localAcceptanceOptIn(env);
  let sharedLimitsReady = false;
  let sharedLimitsInvalid = false;
  try { sharedLimitsReady = sharedRateLimitsEnabled(env); }
  catch { sharedLimitsInvalid = true; }
  const enabled = localAcceptance || (explicitlyEnabled && sharedLimitsReady);
  const mailReady = Boolean(mail.email_verification_available);
  const available = enabled && (!requiresEmailVerification || mailReady);
  const reason = localAcceptance ? null : !explicitlyEnabled ? "REGISTRATION_CLOSED"
    : sharedLimitsInvalid ? "SHARED_RATE_LIMIT_CONFIGURATION_INVALID"
      : !sharedLimitsReady ? "SHARED_RATE_LIMITS_REQUIRED"
        : !mailReady ? "EMAIL_VERIFICATION_UNAVAILABLE" : null;
  return {
    enabled: available,
    requires_email_verification: requiresEmailVerification,
    email_delivery_available: mailReady,
    reason: available ? null : reason
  };
}

export function publicRegistrationRequiresVerifiedEmail(env = process.env) {
  return affirmative(env.CFS_PUBLIC_REGISTRATION_ENABLED);
}

import { mailStatus } from "./mail.js";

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
  const enabled = explicitlyEnabled || localAcceptanceOptIn(env);
  const mailReady = Boolean(mail.email_verification_available);
  const available = enabled && (!requiresEmailVerification || mailReady);
  return {
    enabled: available,
    requires_email_verification: requiresEmailVerification,
    email_delivery_available: mailReady,
    reason: !enabled ? "REGISTRATION_CLOSED" : !available ? "EMAIL_VERIFICATION_UNAVAILABLE" : null
  };
}

export function publicRegistrationRequiresVerifiedEmail(env = process.env) {
  return affirmative(env.CFS_PUBLIC_REGISTRATION_ENABLED);
}

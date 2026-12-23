const stages = new Set(["token", "validation", "profile", "persistence"]);
const codes = new Set([
  "PROVIDER_UNAUTHORIZED", "PROVIDER_HTTP_ERROR", "PROVIDER_TIMEOUT",
  "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE",
  "PROVIDER_INVALID_JSON", "PROVIDER_RATE_LIMITED", "PROVIDER_INVALID_PAYLOAD",
  "TWITCH_TOKEN_IDENTITY_MISMATCH", "TWITCH_TOKEN_VALIDATION_INVALID"
]);
const reasons = new Set([
  "invalid_client", "invalid_client_secret", "invalid_grant", "invalid_request", "invalid_token",
  "unauthorized", "access_token_invalid", "authorization_required", "scope_not_authorized"
]);

// Never include messages, URLs, request data, headers or provider response bodies.
export function twitchOAuthFailureDiagnostic(stage, error) {
  return {
    event: "twitch_oauth_failure",
    stage: stages.has(stage) ? stage : "unknown",
    code: codes.has(error?.code) ? error.code : "UNCLASSIFIED",
    status: Number.isInteger(error?.status) && error.status >= 100 && error.status <= 599 ? error.status : null,
    reason: reasons.has(error?.providerReason) ? error.providerReason : null
  };
}

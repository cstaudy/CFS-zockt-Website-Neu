// Shared, provider-neutral contracts. These values describe evidence only;
// they never turn a stored row into a verified provider connection.

export const PROVIDER_SYNC_STATES = Object.freeze({
  NOT_IMPLEMENTED: "not_implemented",
  NOT_CONFIGURED: "not_configured",
  NOT_CONNECTED: "not_connected",
  AUTH_REQUIRED: "authorization_required",
  CONNECTION_SAVED: "connection_saved",
  VERIFIED: "verified",
  SYNC_SUCCESS: "sync_success",
  STALE: "stale",
  TEMPORARILY_UNAVAILABLE: "temporarily_unavailable",
  RATE_LIMITED: "rate_limited",
  SYNC_ERROR: "sync_error"
});

export const PROVIDER_CONNECTION_TYPES = Object.freeze({
  OAUTH_USER: "oauth_user",
  PUBLIC_AUTHORIZED_READ: "public_authorized_read",
  SERVER_SERVICE: "server_service",
  LAUNCHER_DEVICE: "launcher_device",
  AUTHORIZED_IMPORT: "authorized_import",
  LOCAL_OBS: "local_obs"
});

const knownStates = new Set(Object.values(PROVIDER_SYNC_STATES));

export function scopeSet(value) {
  if (value instanceof Set) return new Set([...value].filter(item => typeof item === "string" && item));
  if (Array.isArray(value)) return new Set(value.filter(item => typeof item === "string" && item));
  return new Set(typeof value === "string" ? value.split(/[\s,]+/).filter(Boolean) : []);
}

export function scopeList(value) {
  return [...scopeSet(value)].sort();
}

function isoOrNull(value) {
  if (value == null || value === "") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function errorCode(value) {
  if (typeof value !== "string" || !value) return null;
  return value.replace(/[^A-Z0-9_:-]/gi, "_").slice(0, 80) || null;
}

function freshness(lastSuccessAt, freshnessAt, now) {
  const success = lastSuccessAt ? Date.parse(lastSuccessAt) : NaN;
  const limit = freshnessAt ? Date.parse(freshnessAt) : NaN;
  if (!Number.isFinite(success) || !Number.isFinite(limit) || !Number.isFinite(now)) return "unknown";
  return success >= limit ? "fresh" : "stale";
}

export function tokenStatusFor(row, now = Date.now()) {
  if (!row) return "not_connected";
  if (row.token_status && typeof row.token_status === "string") return row.token_status;
  if (row.expires_at == null) return "expiry_unknown";
  const expiry = Date.parse(row.expires_at);
  if (!Number.isFinite(expiry)) return "expiry_unknown";
  return expiry <= now ? "expired" : "not_expired_unverified";
}

export function buildProviderSyncMetadata({
  provider,
  source = "unknown",
  configured = false,
  connection = "not_connected",
  tokenStatus = "not_connected",
  verified = false,
  scopes = [],
  lastSuccessAt = null,
  lastAttemptAt = null,
  freshnessAt = null,
  state = null,
  error = null,
  authorizationRequired = false,
  availableFunctions = [],
  now = Date.now()
} = {}) {
  if (typeof provider !== "string" || !provider) throw new Error("INVALID_PROVIDER");
  const lastSuccess = isoOrNull(lastSuccessAt);
  const lastAttempt = isoOrNull(lastAttemptAt);
  let normalizedState = knownStates.has(state) ? state : null;
  if (!normalizedState) {
    if (configured !== true) normalizedState = PROVIDER_SYNC_STATES.NOT_CONFIGURED;
    else if (connection === "not_implemented") normalizedState = PROVIDER_SYNC_STATES.NOT_IMPLEMENTED;
    else if (connection === "not_connected") normalizedState = PROVIDER_SYNC_STATES.NOT_CONNECTED;
    else if (authorizationRequired || tokenStatus === "expired") normalizedState = PROVIDER_SYNC_STATES.AUTH_REQUIRED;
    else if (error && lastSuccess) normalizedState = PROVIDER_SYNC_STATES.STALE;
    else if (error) normalizedState = PROVIDER_SYNC_STATES.SYNC_ERROR;
    else if (verified === true) normalizedState = PROVIDER_SYNC_STATES.VERIFIED;
    else if (lastSuccess) normalizedState = PROVIDER_SYNC_STATES.SYNC_SUCCESS;
    else normalizedState = PROVIDER_SYNC_STATES.CONNECTION_SAVED;
  }
  return {
    provider,
    source: typeof source === "string" && source ? source : "unknown",
    state: normalizedState,
    configured: configured === true,
    connection,
    token_status: tokenStatus,
    verified: verified === true,
    scopes: scopeList(scopes),
    last_success_at: lastSuccess,
    last_attempt_at: lastAttempt,
    freshness: freshness(lastSuccess, freshnessAt, now),
    error_code: errorCode(error),
    authorization_required: authorizationRequired === true || normalizedState === PROVIDER_SYNC_STATES.AUTH_REQUIRED,
    available_functions: Array.isArray(availableFunctions) ? availableFunctions.filter(value => typeof value === "string").slice(0, 32) : []
  };
}

// Explicit public projection: no provider IDs, tokens, private profile data or
// raw provider response may cross this boundary.
export function publicProviderProjection(metadata) {
  if (!metadata || typeof metadata !== "object") return null;
  return {
    provider: metadata.provider,
    source: metadata.source,
    state: metadata.state,
    verified: metadata.verified === true,
    freshness: metadata.freshness || "unknown",
    last_success_at: metadata.last_success_at || null,
    authorization_required: metadata.authorization_required === true,
    available_functions: Array.isArray(metadata.available_functions) ? [...metadata.available_functions] : []
  };
}

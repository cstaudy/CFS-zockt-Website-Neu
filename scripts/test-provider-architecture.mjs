import assert from "node:assert/strict";
import { buildProviderCapabilities, readProviderCapabilities } from "../src/provider-capabilities.js";
import { buildProviderSyncMetadata, PROVIDER_CONNECTION_TYPES, PROVIDER_SYNC_STATES, publicProviderProjection } from "../src/provider-contracts.js";
import { providerEndpoint, providerRequest, ProviderHttpError } from "../src/provider-http.js";
import { consumeOAuthState, createOAuthState, hashOAuthState, redirectUri, sameSecretValue } from "../src/provider-oauth.js";
import { requestOriginAllowed, requestOriginFor } from "../src/request-origin.js";
import { withProviderAccess } from "../src/provider-refresh.js";
import { openProviderToken, providerTokenEncryptionStatus, providerTokenFormat, sealProviderToken } from "../src/provider-token-crypto.js";

// Token envelope compatibility: old rows use SESSION_SECRET-derived AES-GCM;
// new rows use an explicit provider key, with no plaintext fallback.
const legacyEnv = { SESSION_SECRET: "synthetic-session-secret" };
const dedicatedEnv = { ...legacyEnv, PROVIDER_TOKEN_KEY: "synthetic-provider-key" };
const legacy = sealProviderToken("legacy-token", { env: legacyEnv });
const versioned = sealProviderToken("versioned-token", { env: dedicatedEnv });
assert.equal(providerTokenFormat(legacy), "legacy-session-secret");
assert.equal(providerTokenFormat(versioned), "provider-key-v2");
assert.equal(openProviderToken(legacy, { env: dedicatedEnv }), "legacy-token");
assert.equal(openProviderToken(versioned, { env: dedicatedEnv }), "versioned-token");
assert.equal(openProviderToken(versioned, { env: legacyEnv }), null);
assert.equal(openProviderToken(`${versioned}x`, { env: dedicatedEnv }), null);
assert.throws(() => sealProviderToken("no-key", { env: {} }), /PROVIDER_TOKEN_KEY_UNAVAILABLE/);
assert.deepEqual(providerTokenEncryptionStatus({}), { configured: false, dedicated_key: false, legacy_compatibility: false });

// Existing rows stay readable during key rollout and are upgraded in-place.
const migrationEnv = { SESSION_SECRET: "synthetic-session-secret", PROVIDER_TOKEN_KEY: "synthetic-next-provider-key" };
const legacyConnection = {
  open_id: "synthetic-open-id",
  access_token: sealProviderToken("legacy-access", { env: legacyEnv }),
  refresh_token: sealProviderToken("legacy-refresh", { env: legacyEnv }),
  expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refresh_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  scope: "user.info.basic"
};
const migrationWrites = [];
const migrationPool = { async connect() { return {
  async query(sql) {
    if (/select open_id/i.test(sql)) return { rows: [{ ...legacyConnection }] };
    if (/update tiktok_connections/i.test(sql)) return { rowCount: 1, rows: [] };
    return { rowCount: 0, rows: [] };
  },
  release() {}
}; } };
const migrated = await withProviderAccess({
  pool: migrationPool,
  accountId: "account-a",
  provider: "tiktok",
  selectSql: "select open_id,access_token,refresh_token,expires_at,refresh_expires_at,scope from tiktok_connections where account_id=$1 for update",
  decrypt: value => openProviderToken(value, { env: migrationEnv }),
  encrypt: value => sealProviderToken(value, { env: migrationEnv }),
  shouldReencryptTokens: row => providerTokenEncryptionStatus(migrationEnv).dedicated_key && (providerTokenFormat(row.access_token) !== "provider-key-v2" || providerTokenFormat(row.refresh_token) !== "provider-key-v2"),
  persistReencryptedTokens: async (_client, details) => { migrationWrites.push(details); },
  refresh: async () => { throw new Error("valid access token must not refresh"); },
  persist: async () => { throw new Error("valid access token must not refresh"); }
});
assert.equal(migrated.state, "ready");
assert.equal(migrated.accessToken, "legacy-access");
assert.equal(migrationWrites.length, 1);
assert.equal(openProviderToken(migrationWrites[0].encryptedAccess, { env: migrationEnv }), "legacy-access");
assert.equal(openProviderToken(migrationWrites[0].encryptedRefresh, { env: migrationEnv }), "legacy-refresh");
assert.equal(providerTokenFormat(migrationWrites[0].encryptedAccess), "provider-key-v2");
assert.equal(providerTokenFormat(migrationWrites[0].encryptedRefresh), "provider-key-v2");

// State is random, hashed at rest, provider-bound and account-bound on consume.
const oauth = createOAuthState({ pkce: true });
assert.equal(hashOAuthState(oauth.raw), oauth.hash);
assert.ok(oauth.challenge && oauth.verifier);
assert.equal(sameSecretValue(oauth.raw, oauth.raw), true);
assert.equal(sameSecretValue(oauth.raw, `${oauth.raw}x`), false);
assert.equal(redirectUri("twitch", { APP_BASE_URL: "https://staging.example.test" }), "https://staging.example.test/auth/twitch/callback");
assert.equal(redirectUri("tiktok", { TIKTOK_REDIRECT_URI: "https://staging.example.test/api/auth/tiktok/callback" }), "https://staging.example.test/api/auth/tiktok/callback");
const twitchReviewRedirects = {
  TWITCH_REDIRECT_URI: "https://cfs-zockt-staging.onrender.com/auth/twitch/callback",
  TWITCH_REDIRECT_URIS: "https://review.cfs-zockt.de/auth/twitch/callback"
};
assert.equal(redirectUri("twitch", twitchReviewRedirects), "https://cfs-zockt-staging.onrender.com/auth/twitch/callback");
assert.equal(redirectUri("twitch", twitchReviewRedirects, "https://review.cfs-zockt.de"), "https://review.cfs-zockt.de/auth/twitch/callback");
assert.throws(() => redirectUri("twitch", twitchReviewRedirects, "https://evil.example"), /ORIGIN_NOT_ALLOWED/);
assert.throws(() => redirectUri("twitch", { ...twitchReviewRedirects, TWITCH_REDIRECT_URIS: "https://review.cfs-zockt.de/wrong" }), /INVALID/);
const reviewRedirects = {
  TIKTOK_REDIRECT_URI: "https://cfs-zockt-staging.onrender.com/api/auth/tiktok/callback",
  TIKTOK_REDIRECT_URIS: "https://review.cfs-zockt.de/api/auth/tiktok/callback"
};
assert.equal(redirectUri("tiktok", reviewRedirects), "https://cfs-zockt-staging.onrender.com/api/auth/tiktok/callback");
assert.equal(redirectUri("tiktok", reviewRedirects, "https://cfs-zockt-staging.onrender.com"), "https://cfs-zockt-staging.onrender.com/api/auth/tiktok/callback");
assert.equal(redirectUri("tiktok", reviewRedirects, "https://review.cfs-zockt.de"), "https://review.cfs-zockt.de/api/auth/tiktok/callback");
assert.throws(() => redirectUri("tiktok", reviewRedirects, "https://evil.example"), /ORIGIN_NOT_ALLOWED/);
assert.throws(() => redirectUri("tiktok", { TIKTOK_REDIRECT_URI: "http://remote.example/api/auth/tiktok/callback" }), /HTTPS/);
assert.throws(() => redirectUri("tiktok", { TIKTOK_REDIRECT_URI: "https://remote.example/api/auth/tiktok/callback?next=/" }), /INVALID/);
const originRequest = { headers: { origin: "https://review.cfs-zockt.de", host: "review.cfs-zockt.de", "x-forwarded-proto": "https" } };
assert.equal(requestOriginFor(originRequest), "https://review.cfs-zockt.de");
assert.equal(requestOriginAllowed(originRequest, { APP_BASE_URL: "https://cfs-zockt-staging.onrender.com", APP_ALLOWED_ORIGINS: "https://review.cfs-zockt.de" }), true);
assert.equal(requestOriginAllowed({ ...originRequest, headers: { ...originRequest.headers, origin: "https://evil.example" } }, { APP_BASE_URL: "https://cfs-zockt-staging.onrender.com", APP_ALLOWED_ORIGINS: "https://review.cfs-zockt.de" }), false);
assert.equal(requestOriginAllowed({ headers: {} }, { APP_BASE_URL: "https://cfs-zockt-staging.onrender.com" }), true);
const stateCalls = [];
const statePool = { async query(sql, values) { stateCalls.push({ sql, values }); return { rows: [{ account_id: "account-a" }] }; } };
assert.deepEqual(await consumeOAuthState(statePool, { provider: "twitch", accountId: "account-a", rawState: oauth.raw }), { account_id: "account-a" });
assert.equal(stateCalls[0].values[0], "twitch");
assert.equal(stateCalls[0].values[1], "account-a");
assert.equal(stateCalls[0].values[2], oauth.hash);
assert.equal(stateCalls[0].values[3], oauth.raw);
assert.match(stateCalls[0].sql, /expires_at > now\(\)/);

// Provider HTTP is allowlisted, HTTPS-only, bounded, non-following and does
// not retry token exchange/refresh requests.
assert.equal(providerEndpoint("twitch", "token").origin, "https://id.twitch.tv");
assert.equal(providerEndpoint("discord", "widget", { guild_id: "123456789012345678" }).href, "https://discord.com/api/guilds/123456789012345678/widget.json");
assert.throws(() => providerEndpoint("discord", "widget", { guild_id: "not-a-guild" }), error => error instanceof ProviderHttpError && error.code === "PROVIDER_QUERY_INVALID");
assert.throws(() => providerEndpoint("twitch", "missing"), error => error instanceof ProviderHttpError && error.code === "PROVIDER_ENDPOINT_NOT_ALLOWED");
const originalFetch = globalThis.fetch;
try {
  let lastRequest;
  globalThis.fetch = async (url, init) => {
    lastRequest = { url: String(url), init };
    return new Response(JSON.stringify({ data: [{ id: "synthetic" }] }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const response = await providerRequest({ provider: "twitch", endpoint: "users", search: { login: "synthetic" }, headers: { Authorization: "Bearer synthetic" } });
  assert.equal(response.data.data[0].id, "synthetic");
  assert.match(lastRequest.url, /^https:\/\/api\.twitch\.tv\/helix\/users\?login=synthetic$/);
  assert.equal(lastRequest.init.redirect, "manual");
  globalThis.fetch = async () => new Response("", { status: 302, headers: { location: "https://unknown.example/" } });
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "users" }), error => error.code === "PROVIDER_REDIRECT_REJECTED");
  globalThis.fetch = async () => new Response("not-json", { status: 200 });
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "users" }), error => error.code === "PROVIDER_INVALID_JSON");
  globalThis.fetch = async () => new Response(JSON.stringify([]), { status: 200, headers: { "content-type": "application/json" } });
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "users" }), error => error.code === "PROVIDER_INVALID_JSON");
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "users", headers: { Authorization: "Basic synthetic" } }), error => error.code === "PROVIDER_AUTH_HEADER_INVALID");
  globalThis.fetch = async () => new Response("x", { status: 429, headers: { "retry-after": "5" } });
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "users" }), error => error.code === "PROVIDER_RATE_LIMITED" && error.retryAfterSeconds === 5);
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400, headers: { "content-type": "application/json" } });
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "token", method: "POST" }), error => error.code === "PROVIDER_HTTP_ERROR" && error.providerReason === "invalid_grant");
  globalThis.fetch = async () => new Response("x", { status: 200, headers: { "content-length": "300000" } });
  await assert.rejects(providerRequest({ provider: "twitch", endpoint: "users", maxBytes: 1024 }), error => error.code === "PROVIDER_RESPONSE_TOO_LARGE");
} finally {
  globalThis.fetch = originalFetch;
}

// Shared capability and projection contracts remain neutral for missing or
// unverified data and never expose provider identifiers or tokens.
const capabilities = buildProviderCapabilities([], { tiktok: true, twitch: true, playstation: true, obs: true }, Date.parse("2026-11-29T12:00:00Z"));
assert.equal(capabilities.find(item => item.provider === "playstation").connection_type, PROVIDER_CONNECTION_TYPES.LAUNCHER_DEVICE);
assert.equal(capabilities.find(item => item.provider === "playstation").sync.state, PROVIDER_SYNC_STATES.NOT_CONNECTED);
assert.equal(capabilities.find(item => item.provider === "youtube").sync.state, PROVIDER_SYNC_STATES.NOT_CONFIGURED);
const sync = buildProviderSyncMetadata({ provider: "twitch", configured: true, connection: "record_present", tokenStatus: "not_expired_unverified", scopes: ["user:read:email"], now: Date.now() });
const publicView = publicProviderProjection(sync);
assert.equal(publicView.provider, "twitch");
assert.equal("scopes" in publicView, false);

// Optional provider tables are additive. A regular database without these provider-specific drafts must not
// emit PostgreSQL 42P01 errors merely because the Facebook draft is absent.
const capabilityQueries = [];
const capabilityDb = {
  async query(sql, values) {
    capabilityQueries.push({ sql, values });
    if (/information_schema\.tables/.test(sql)) return { rows: [
      { table_name: "tiktok_connections" },
      { table_name: "twitch_connections" },
      { table_name: "provider_sync_states" }
    ] };
    return { rows: [] };
  }
};
const additiveSafeCapabilities = await readProviderCapabilities(capabilityDb, "account-a", { tiktok: true, twitch: true });
assert.equal(additiveSafeCapabilities.length, capabilities.length);
assert.equal(capabilityQueries.length, 2);
assert.doesNotMatch(capabilityQueries[1].sql, /facebook_connections/);
assert.match(capabilityQueries[1].sql, /tiktok_connections/);
assert.match(capabilityQueries[1].sql, /provider_sync_states/);

// The advisory transaction lock plus SELECT FOR UPDATE prevents two server
// processes from rotating one refresh token concurrently. This fake database
// serializes the same way PostgreSQL does and proves only one refresh call.
let stored = { access_token: "old-access", refresh_token: "old-refresh", expires_at: "2020-01-01T00:00:00.000Z" };
let lockTail = Promise.resolve();
let refreshCalls = 0;
function fakeClient() {
  let release = null;
  return {
    async query(sql) {
      if (/pg_advisory_xact_lock/.test(sql)) {
        const wait = lockTail;
        lockTail = new Promise(resolve => { release = resolve; });
        await wait;
      }
      if (/select access_token/.test(sql)) return { rows: [{ ...stored }] };
      if (sql === "commit" || sql === "rollback") { release?.(); release = null; }
      return { rowCount: 1, rows: [] };
    },
    release() {}
  };
}
const fakePool = { async connect() { return fakeClient(); } };
const results = await Promise.all([1, 2].map(() => withProviderAccess({
  pool: fakePool,
  accountId: "account-a",
  provider: "twitch",
  selectSql: "select access_token,refresh_token,expires_at from twitch_connections where account_id=$1 for update",
  decrypt: value => value,
  encrypt: value => value,
  refresh: async () => { refreshCalls += 1; return { access_token: "new-access", refresh_token: "rotated-refresh", expires_in: 3600 }; },
  persist: async (_client, { encryptedAccess, encryptedRefresh }) => { stored = { access_token: encryptedAccess, refresh_token: encryptedRefresh, expires_at: new Date(Date.now() + 3600000).toISOString() }; }
})));
assert.equal(refreshCalls, 1);
assert(results.every(result => result.state === "ready"));
assert.equal(stored.refresh_token, "rotated-refresh");

stored.expires_at = "2020-01-01T00:00:00.000Z";
stored.refresh_expires_at = "2020-01-01T00:00:00.000Z";
const expiredRefresh = await withProviderAccess({
  pool: { async connect() { return fakeClient(); } },
  accountId: "account-a",
  provider: "twitch",
  selectSql: "select access_token,refresh_token,expires_at,refresh_expires_at from twitch_connections where account_id=$1 for update",
  decrypt: value => value,
  encrypt: value => value,
  refresh: async () => { throw new Error("must not call provider"); },
  persist: async () => { throw new Error("must not persist"); }
});
assert.deepEqual(expiredRefresh, { state: "authorization_required", error_code: "REFRESH_TOKEN_EXPIRED" });

let persisted = false;
stored.expires_at = "2020-01-01T00:00:00.000Z";
stored.refresh_expires_at = null;
const temporary = await withProviderAccess({
  pool: { async connect() { return fakeClient(); } },
  accountId: "account-a",
  provider: "twitch",
  selectSql: "select access_token,refresh_token,expires_at from twitch_connections where account_id=$1 for update",
  decrypt: value => value,
  encrypt: value => value,
  refresh: async () => { throw Object.assign(new Error("network"), { code: "PROVIDER_NETWORK_ERROR" }); },
  persist: async () => { persisted = true; }
});
assert.equal(temporary.state, "temporarily_unavailable");
assert.equal(persisted, false);

const twitchSource = await (await import("node:fs/promises")).readFile(new URL("../src/twitch.js", import.meta.url), "utf8");
assert.match(twitchSource, /TWITCH_OAUTH_PKCE_INVALID/);
assert.match(twitchSource, /body\.code_verifier = verifier/);

console.log("Provider architecture: OAuth binding, token compatibility, safe HTTP, projections and cross-process refresh contracts passed.");
await import("./test-youtube-integration.mjs");
await import("./test-discord-integration.mjs");

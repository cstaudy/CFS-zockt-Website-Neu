import { PROVIDER_CONNECTION_TYPES, PROVIDER_SYNC_STATES, buildProviderSyncMetadata, publicProviderProjection, scopeSet, tokenStatusFor } from "./provider-contracts.js";

// Read-only, account-scoped capabilities. No tokens, provider calls or
// publishing are performed here. A row proves storage only, never verification.
const definitions = Object.freeze([
  { provider: "tiktok", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, oauth: true, implementation_status: "implemented", source: "tiktok_display_api", live: "not_available", publish: "not_supported", readScopes: ["user.info.basic", "user.info.profile", "user.info.stats", "video.list"], followerScopes: ["user.info.stats"], uploadScopes: [], publishScopes: [], functions: ["profile_read", "stats_read", "video_read", "cover_refresh"] },
  { provider: "twitch", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, oauth: true, implementation_status: "implemented", source: "twitch_helix", live: "runtime_acceptance_required", publish: "not_supported", readScopes: [], liveScopes: [], followerScopes: ["moderator:read:followers"], functions: ["profile_read", "channel_read", "live_read", "follower_read", "video_read", "clip_read"] },
  { provider: "youtube", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, oauth: true, implementation_status: "implemented", source: "youtube_data_api", live: "public_read_only", publish: "not_supported", readScopes: ["https://www.googleapis.com/auth/youtube.readonly"], followerScopes: ["https://www.googleapis.com/auth/youtube.readonly"], liveScopes: ["https://www.googleapis.com/auth/youtube.readonly"], uploadScopes: [], publishScopes: [], functions: ["channel_read", "profile_read", "playlist_read", "video_read", "video_stats_read", "live_read"] },
  { provider: "playstation", connection_type: PROVIDER_CONNECTION_TYPES.LAUNCHER_DEVICE, oauth: false, implementation_status: "implemented", source: "launcher_playstation", live: "launcher_acceptance_required", publish: "not_supported", functions: ["authorized_import", "catalog_read"] },
  { provider: "discord", connection_type: PROVIDER_CONNECTION_TYPES.SERVER_SERVICE, oauth: false, implementation_status: "implemented", source: "discord_public_widget", live: "public_presence_read", publish: "not_supported", functions: ["public_server_read", "presence_count_read"] },
  { provider: "obs", connection_type: PROVIDER_CONNECTION_TYPES.LOCAL_OBS, oauth: false, implementation_status: "implemented", source: "launcher_obs_local", live: "read_only_local", publish: "not_supported", functions: ["version_read", "scenes_read", "sources_read"] },
  { provider: "instagram", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, oauth: true, implementation_status: "implemented", source: "instagram_business_login", live: "not_supported", publish: "not_supported", readScopes: ["instagram_business_basic"], followerScopes: ["instagram_business_basic"], uploadScopes: [], publishScopes: [], functions: ["profile_read", "media_read", "media_metrics_read"] },
  { provider: "facebook", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, oauth: true, implementation_status: "implemented", source: "facebook_graph_api", live: "official_access_required", publish: "prepare_only", readScopes: ["pages_show_list", "pages_read_engagement", "pages_read_user_content", "read_insights"], followerScopes: ["pages_read_engagement"], liveScopes: ["pages_read_engagement"], uploadScopes: ["pages_manage_posts"], publishScopes: ["pages_manage_posts"], functions: ["page_read", "feed_read", "analytics_read", "reels_publish_prepare", "live_read"] },
  { provider: "kick", connection_type: PROVIDER_CONNECTION_TYPES.OAUTH_USER, oauth: false, implementation_status: "planned", source: "not_implemented", live: "manual_setup", publish: "not_supported", functions: [] },
  { provider: "custom_rtmp", connection_type: PROVIDER_CONNECTION_TYPES.SERVER_SERVICE, oauth: false, implementation_status: "planned", source: "manual_setup", live: "manual_setup", publish: "not_supported", functions: [] }
]);

function metadataFor(row, now, availableFunctions = [], configured = true) {
  if (!row) return { connection: "not_connected", token_status: "not_connected", scopes: new Set(), verified: false, sync: null };
  const tokenStatus = tokenStatusFor(row, now);
  const scopes = scopeSet(row.scope);
  const connection = "record_present";
  const sync = buildProviderSyncMetadata({
    provider: row.provider,
    source: row.source || "oauth_connection",
    configured,
    connection,
    tokenStatus,
    verified: row.verified === true,
    scopes,
    // updated_at is deliberately not called last_success_at. Existing tables
    // do not persist a sync ledger, so the capability remains honest.
    lastSuccessAt: row.last_success_at,
    lastAttemptAt: row.last_attempt_at,
    freshnessAt: row.freshness_at,
    state: row.sync_state,
    error: row.last_error_code,
    authorizationRequired: row.authorization_required === true,
    availableFunctions,
    now
  });
  return { connection, token_status: tokenStatus, scopes, verified: row.verified === true, sync };
}

function scopeState(required, scopes) {
  return required?.length ? required.every(scope => scopes.has(scope)) : null;
}

function configuredFor(def, configured) {
  if (def.oauth) return configured[def.provider] === true;
  return def.implementation_status === "implemented" && configured[def.provider] === true;
}

export function buildProviderCapabilities(rows, configured = {}, now = Date.now()) {
  if (!Array.isArray(rows) || !Number.isFinite(now) || !configured || typeof configured !== "object") throw new Error("INVALID_PROVIDER_METADATA");
  const byProvider = new Map();
  const rowProviders = new Set(definitions.filter(def => def.oauth).map(def => def.provider));
  for (const row of rows) {
    if (!row || !rowProviders.has(row.provider) || byProvider.has(row.provider)) throw new Error("INVALID_PROVIDER_METADATA");
    byProvider.set(row.provider, row);
  }
  return definitions.map(def => {
    const configuredFlag = configuredFor(def, configured);
    const row = byProvider.get(def.provider);
    const metadata = metadataFor(row, now, def.functions, configuredFlag);
    const isOAuth = def.oauth === true;
    const connection = isOAuth
      ? metadata.connection
      : def.implementation_status === "implemented"
        ? configuredFlag ? "not_connected" : "not_configured"
        : "not_implemented";
    const tokenStatus = isOAuth ? metadata.token_status : "not_applicable";
    const sync = isOAuth
      ? (row ? metadata.sync : buildProviderSyncMetadata({ provider: def.provider, source: def.source, configured: configuredFlag, connection, tokenStatus, availableFunctions: def.functions, now }))
      : buildProviderSyncMetadata({ provider: def.provider, source: def.source, configured: configuredFlag, connection, tokenStatus, availableFunctions: def.functions, state: def.implementation_status === "implemented" ? null : PROVIDER_SYNC_STATES.NOT_IMPLEMENTED, now });
    return {
      provider: def.provider,
      connection_type: def.connection_type,
      implementation_status: def.implementation_status,
      oauth_implemented: def.oauth,
      server_configured: configuredFlag,
      configured: configuredFlag,
      connection,
      token_status: tokenStatus,
      sync: publicProviderProjection(sync),
      read: { scope_recorded: isOAuth ? scopeState(def.readScopes, metadata.scopes) : null, verified: isOAuth && metadata.verified },
      followers: { scope_recorded: isOAuth ? scopeState(def.followerScopes, metadata.scopes) : null, available: false },
      live: { status: def.live, scope_recorded: isOAuth ? scopeState(def.liveScopes, metadata.scopes) : null, ready: false },
      publishing: { status: def.publish, upload_scope_recorded: isOAuth ? scopeState(def.uploadScopes, metadata.scopes) : false, publish_scope_recorded: isOAuth ? scopeState(def.publishScopes, metadata.scopes) : false, ready: false },
      external_acceptance: "open"
    };
  });
}

// Reuse the existing connection tables and their account ownership.
// Select only expiry/scope/timing metadata; never read profile IDs or tokens.
export async function readProviderCapabilities(db, accountId, configured, now = Date.now()) {
  if (typeof accountId !== "string" || !accountId || !db || typeof db.query !== "function") throw new Error("PROVIDER_ACCOUNT_REQUIRED");
  const legacySql =
    "select 'tiktok' as provider, scope, expires_at, updated_at from tiktok_connections where account_id=$1 " +
    "union all select 'twitch' as provider, scope, expires_at, updated_at from twitch_connections where account_id=$1";
  let result;
  try {
    result = await db.query(
      "select 'tiktok' as provider, c.scope, c.expires_at, c.updated_at, s.source, s.state as sync_state, " +
      "s.last_success_at, s.last_attempt_at, s.freshness_at, s.last_error_code, case when s.state='authorization_required' then true else false end as authorization_required " +
      "from tiktok_connections c left join provider_sync_states s " +
      "on s.account_id=c.account_id and s.provider='tiktok' where c.account_id=$1 " +
      "union all select 'twitch' as provider, c.scope, c.expires_at, c.updated_at, s.source, s.state as sync_state, " +
      "s.last_success_at, s.last_attempt_at, s.freshness_at, s.last_error_code, case when s.state='authorization_required' then true else false end as authorization_required " +
      "from twitch_connections c left join provider_sync_states s " +
      "on s.account_id=c.account_id and s.provider='twitch' where c.account_id=$1 " +
      "union all select 'youtube' as provider, c.scope, c.expires_at, c.updated_at, s.source, s.state as sync_state, " +
      "s.last_success_at, s.last_attempt_at, s.freshness_at, s.last_error_code, case when s.state='authorization_required' then true else false end as authorization_required " +
      "from youtube_connections c left join provider_sync_states s " +
      "on s.account_id=c.account_id and s.provider='youtube' where c.account_id=$1 " +
      "union all select 'instagram' as provider, c.scope, c.expires_at, c.updated_at, s.source, s.state as sync_state, " +
      "s.last_success_at, s.last_attempt_at, s.freshness_at, s.last_error_code, case when s.state='authorization_required' then true else false end as authorization_required " +
      "from instagram_connections c left join provider_sync_states s " +
      "on s.account_id=c.account_id and s.provider='instagram' where c.account_id=$1 " +
      "union all select 'facebook' as provider, c.scope, c.expires_at, c.updated_at, s.source, s.state as sync_state, " +
      "s.last_success_at, s.last_attempt_at, s.freshness_at, s.last_error_code, case when s.state='authorization_required' then true else false end as authorization_required " +
      "from facebook_connections c left join provider_sync_states s " +
      "on s.account_id=c.account_id and s.provider='facebook' where c.account_id=$1",
      [accountId]
    );
  } catch (error) {
    // Deployments that have not applied additive migration 028 keep the old
    // read-only capability contract. Do not hide unrelated database outages.
    if (error?.code !== "42P01") throw error;
    result = await db.query(legacySql, [accountId]);
  }
  return buildProviderCapabilities(result?.rows, configured, now);
}

export { definitions as providerCapabilityDefinitions };

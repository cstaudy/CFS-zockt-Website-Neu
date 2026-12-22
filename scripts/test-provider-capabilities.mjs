import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildProviderCapabilities, readProviderCapabilities } from "../src/provider-capabilities.js";
const now = Date.parse("2026-11-28T12:00:00Z");
const configured = { tiktok: true, twitch: true, youtube: true };
const empty = buildProviderCapabilities([], configured, now);
assert.equal(empty.length, 10);
assert.equal(new Set(empty.map(p => p.provider)).size, 10);
assert.equal(empty.find(p => p.provider === "tiktok").connection, "not_connected");
assert.equal(empty.find(p => p.provider === "youtube").configured, true);
assert.equal(empty.find(p => p.provider === "youtube").connection_type, "oauth_user");
assert.equal(empty.find(p => p.provider === "playstation").connection_type, "launcher_device");
assert.equal(empty.find(p => p.provider === "obs").sync.state, "not_configured");
assert.equal(empty.find(p => p.provider === "discord").implementation_status, "implemented");
assert.equal(empty.find(p => p.provider === "discord").sync.state, "not_configured");
assert.equal(empty.find(p => p.provider === "instagram").implementation_status, "implemented");
assert.equal(empty.find(p => p.provider === "instagram").sync.state, "not_configured");
const rows = [
  { provider: "tiktok", scope: "user.info.basic,user.info.profile,user.info.stats,video.list", expires_at: "2026-11-29T12:00:00Z", access_token: "never-emit-token", open_id: "never-emit-id" },
  { provider: "twitch", scope: "moderator:read:followers", expires_at: "2026-11-28T12:00:00Z", email: "never-emit-email" }
];
const all = buildProviderCapabilities(rows, configured, now);
const tt = all.find(p => p.provider === "tiktok"), tw = all.find(p => p.provider === "twitch");
assert.equal(tt.connection, "record_present");
assert.equal(tt.token_status, "not_expired_unverified");
assert.equal(tt.read.scope_recorded, true);
assert.equal(tt.followers.scope_recorded, true);
assert.deepEqual(tt.sync.available_functions, ["profile_read", "stats_read", "video_read", "cover_refresh"]);
assert.equal(tt.publishing.upload_scope_recorded, null);
assert.equal(tt.publishing.publish_scope_recorded, null);
assert.equal(tt.publishing.status, "not_supported");
assert.equal(tt.sync.state, "connection_saved");
assert.equal(tw.token_status, "expired");
assert.equal(tw.live.scope_recorded, null);
assert.equal(tw.followers.scope_recorded, true);
assert.equal(tw.publishing.status, "not_supported");
assert(all.every(p => !p.live.ready && !p.publishing.ready && !p.read.verified));
assert.doesNotMatch(JSON.stringify(all), /never-emit|channel:read:stream_key|user:read:email|video\.publish/);
const partial = buildProviderCapabilities([{provider:"tiktok",scope:"video.publish.extra",expires_at:null}], {}, now)[0];
assert.equal(partial.token_status, "expiry_unknown");
assert.equal(partial.publishing.publish_scope_recorded, null);
assert.equal(partial.configured, false);
assert.equal(partial.sync.state, "not_configured");
assert.equal(empty.find(p => p.provider === "playstation").sync.state, "not_configured");
for (const invalid of [null, [null], [{provider:"kick"}], [rows[0], rows[0]]])
  assert.throws(() => buildProviderCapabilities(invalid, configured, now), /INVALID_PROVIDER_METADATA/);
const calls = [];
const db = { async query(sql, values) {
  calls.push({sql, values});
  if (/information_schema\.tables/.test(sql)) return { rows: [
    { table_name: "tiktok_connections" },
    { table_name: "twitch_connections" },
    { table_name: "youtube_connections" },
    { table_name: "instagram_connections" },
    { table_name: "facebook_connections" },
    { table_name: "provider_sync_states" }
  ] };
  return { rows: [] };
} };
await readProviderCapabilities(db, "account-a", configured, now);
assert.equal(calls.length, 2);
assert.match(calls[0].sql, /information_schema\.tables/);
assert.equal(calls[0].values.length, 1);
assert.deepEqual(calls[1].values, ["account-a"]);
assert.equal((calls[1].sql.match(/where c\.account_id=\$1/g)||[]).length, 5);
assert.match(calls[1].sql, /^select /i);
assert.doesNotMatch(calls[1].sql, /\b(access_token|refresh_token|open_id|email|insert|update|delete)\b/i);
assert.match(calls[1].sql, /provider_sync_states/);
assert.match(calls[1].sql, /last_success_at/);
await assert.rejects(readProviderCapabilities(db, "", configured, now), /PROVIDER_ACCOUNT_REQUIRED/);
assert.equal(calls.length, 2);

const regularCalls = [];
const regularDb = { async query(sql, values) {
  regularCalls.push({ sql, values });
  if (/information_schema\.tables/.test(sql)) return { rows: [
    { table_name: "tiktok_connections" },
    { table_name: "twitch_connections" },
    { table_name: "provider_sync_states" }
  ] };
  return { rows: [] };
} };
await readProviderCapabilities(regularDb, "account-legacy", configured, now);
assert.equal(regularCalls.length, 2);
assert.doesNotMatch(regularCalls[1].sql, /facebook_connections/);
assert.match(regularCalls[1].sql, /tiktok_connections/);
assert.deepEqual(regularCalls[1].values, ["account-legacy"]);
console.log("Provider capabilities: account-scoped metadata, exact scope checks, expiry, no secret projection and fail-closed publishing.");

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const route = server.slice(server.indexOf('if (url.pathname === "/api/creator/integration-capabilities"'), server.indexOf('if (url.pathname === "/api/integrations/tiktok/start"'));
assert(route.includes('method === "GET"'));
assert(route.indexOf('if(!account)return json(res,401') >= 0);
assert(route.indexOf('if(!account)return json(res,401') < route.indexOf('readProviderCapabilities(getPool(), account.id'));
assert(route.includes('platforms_status:platforms === null ? "unavailable" : "ok"'));
assert(route.includes('oauth:'));
assert(route.includes('playstation:launcherConfigured() || Boolean(process.env.PSN_PROVIDER&&process.env.PSN_CLIENT_ID)'));
const uploadStatusRoute = server.slice(server.indexOf('if (url.pathname === "/api/integrations/status"'), server.indexOf('if (url.pathname === "/api/creator/integration-capabilities"'));
assert(uploadStatusRoute.includes('const account = await currentAccount(req)'));
assert(uploadStatusRoute.includes('if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" })'));
assert(uploadStatusRoute.includes('mediaUploadStatusPayload(mediaUploadsEnabled)'));
assert.doesNotMatch(uploadStatusRoute, /tiktok:|twitch:|paypal:|session_secret|persistent_upload_path/);
const html = await readFile(new URL("../pages/integrations.html", import.meta.url), "utf8");
const ui = await readFile(new URL("../assets/js/page-integrations.js", import.meta.url), "utf8");
assert.equal((html.match(/id="platformCapabilitiesGrid"/g)||[]).length, 1);
assert(html.includes("hier werden keine Videos veröffentlicht"));
assert(ui.includes('renderPlatformCapabilities(null)'));
assert(ui.includes('description.textContent = value'));
assert(ui.includes('item.textContent = functionLabels[key]'));
assert.doesNotMatch(ui, /innerHTML\s*=/);
assert(ui.includes('const boundedStatus = url =>'));
assert(ui.includes('AbortController'));
for (const endpoint of ['tiktok/status', 'integration-capabilities', 'twitch/status', 'youtube/status', 'instagram/status', 'facebook/status']) {
  assert(ui.includes(`boundedStatus("/api/creator/${endpoint}")`), `independent bounded status request missing: ${endpoint}`);
}
assert(ui.includes('const ttStatus = document.getElementById("ttStatus")'));
assert(ui.includes('const obsIntegrationStatus = document.getElementById("obsIntegrationStatus")'));
assert.match(ui, /playstation:"PlayStation"/);
assert.match(ui, /discord:"Discord"/);
console.log("Existing authenticated route and integration hub contract checked.");

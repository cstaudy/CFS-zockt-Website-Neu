import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { integrationAccountSummary } from "../assets/js/integration-summary.js";
import { normalizeBrandProfiles, saveCreatorBrandProfiles } from "../src/creator-settings.js";
import { discordBotStatus } from "../src/discord-bot-status.js";
import { providerEndpoint } from "../src/provider-http.js";

const profile = { id: "123e4567-e89b-42d3-a456-426614174000", name: " CFS ", accent: "#11aaff", text_color: "#ffffff", background: "#001122", font_family: "Inter" };
assert.equal(normalizeBrandProfiles([profile])[0].name, "CFS");
assert.equal(normalizeBrandProfiles([]).length, 0);
for (const invalid of [[profile, profile], [{ ...profile, accent: "url(https://example.com)" }], [{ ...profile, font_family: "unknown" }], [{ ...profile, token: "forbidden" }], [{ ...profile, id: "foreign" }], Array(11).fill(profile)]) {
  assert.equal(normalizeBrandProfiles(invalid), null);
}
assert.equal(integrationAccountSummary("twitch", { ok: false }), null);
assert.deepEqual(integrationAccountSummary("twitch", { ok: true, account: { display_name: "Creator" }, scope: "moderator:read:followers secret-value", error: "TWITCH_STATUS_FAILED", access_token: "never returned" }), {
  identity: "Creator", scopes: ["moderator:read:followers"], lastSuccessAt: null, error: "TWITCH_STATUS_FAILED"
});
assert.equal(integrationAccountSummary("youtube", { ok: true, channel: { title: "Channel" }, scopes: ["https://www.googleapis.com/auth/youtube.readonly"], error: "https://example.com/?code=secret" }).error, null);
assert.deepEqual(integrationAccountSummary("tiktok", { ok: true, scopes: { granted: ["video.list", "user.info.basic", "video.list"] } }).scopes, ["user.info.basic", "video.list"]);
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(server, /brand-profiles[\s\S]{0,300}CSRF_ORIGIN_REQUIRED/);
const bridge = await readFile(new URL("../assets/js/cfs-builder-project-link.js", import.meta.url), "utf8");
assert.match(bridge, /CFSUniversalBuilder\?\.open\(id\)/);
const settings = new Map([["account-a", { creator_setup: { preserved: true } }], ["account-b", { other: true }]]);
const pool = { async connect() { return { release() {}, async query(sql, values = []) {
  if (["BEGIN", "COMMIT", "ROLLBACK", "SET LOCAL lock_timeout = '5s'"].includes(sql)) return { rows: [] };
  if (sql.startsWith("select id from accounts")) return { rowCount: settings.has(values[0]) ? 1 : 0 };
  if (sql.startsWith("select settings,updated_at")) return { rows: settings.has(values[0]) ? [{ settings: settings.get(values[0]) }] : [] };
  if (sql.startsWith("insert into creator_settings")) { const value = JSON.parse(values[1]); settings.set(values[0], value); return { rows: [{ settings: value }] }; }
  throw new Error("Unexpected query");
} }; } };
const saved = await saveCreatorBrandProfiles(pool, "account-a", { profiles: [profile], expected_version: null });
assert.equal(saved.ok, true);
assert.equal(settings.get("account-a").creator_setup.preserved, true);
assert.deepEqual(settings.get("account-b"), { other: true });
assert.equal((await saveCreatorBrandProfiles(pool, "account-a", { profiles: [], expected_version: null })).status, 409);
assert.equal((await saveCreatorBrandProfiles(pool, "account-a", { profiles: [], expected_version: saved.version })).ok, true);
assert.equal((await saveCreatorBrandProfiles(pool, "missing", { profiles: [], expected_version: null })).status, 401);
const discordEnv = { DISCORD_BOT_READ_ENABLED: "yes", DISCORD_GUILD_ID: "123456", DISCORD_BOT_TOKEN: "synthetic-test-only" };
assert.equal((await discordBotStatus({}, () => { throw Error("must not call"); })).state, "not_configured");
const discord = await discordBotStatus(discordEnv, async request => {
  assert.equal(request.endpoint, "guild");
  assert.equal(request.search.guild_id, "123456");
  return { data: { id: "123456", name: "Community", approximate_member_count: 7, approximate_presence_count: 2, private: "omitted" } };
});
assert.deepEqual(discord, { ok: true, state: "verified", guild: { name: "Community", approximate_members: 7, approximate_online: 2 } });
assert.equal((await discordBotStatus(discordEnv, async () => ({ data: { id: "999999", name: "Other" } }))).state, "unavailable");
assert.equal((await discordBotStatus(discordEnv, async () => { throw { status: 403 }; })).state, "authorization_required");
assert.equal(providerEndpoint("discord", "guild", { guild_id: "123456" }).search, "?with_counts=true");
assert.throws(() => providerEndpoint("discord", "guild", { guild_id: "../other" }));
console.log("Phase 3–5 account summaries, brand validation and project handoff contracts: PASS");

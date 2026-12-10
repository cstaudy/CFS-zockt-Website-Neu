import assert from "node:assert/strict";
import { normalizeDiscordWidget } from "../src/discord-contracts.js";
import { clearDiscordPublicCache, discordPublicConfigured, publicDiscordCommunity } from "../src/discord-public.js";

assert.deepEqual(normalizeDiscordWidget({ id: "123456789012345678", name: "CFS Zockt", presence_count: 7, instant_invite: "https://discord.gg/cfs-zockt", channels: [{ id: "1" }] }), {
  id: "123456789012345678", name: "CFS Zockt", invite_url: "https://discord.gg/cfs-zockt", online: 7, members: null, channel_count: 1, source: "discord_public_widget"
});
assert.equal(normalizeDiscordWidget({ id: "123456789012345678", name: "CFS Zockt", presence_count: "" }).online, null);
assert.equal(normalizeDiscordWidget({ id: "123456789012345678", name: "CFS Zockt", instant_invite: "https://evil.example/invite" }).invite_url, null);
assert.equal(normalizeDiscordWidget({ id: "bad", name: "CFS Zockt" }), null);

const env = { DISCORD_GUILD_ID: process.env.DISCORD_GUILD_ID, DISCORD_WIDGET_ENABLED: process.env.DISCORD_WIDGET_ENABLED, DISCORD_PUBLIC_INVITE_URL: process.env.DISCORD_PUBLIC_INVITE_URL };
const originalFetch = globalThis.fetch;
try {
  process.env.DISCORD_GUILD_ID = "123456789012345678";
  process.env.DISCORD_WIDGET_ENABLED = "true";
  delete process.env.DISCORD_PUBLIC_INVITE_URL;
  clearDiscordPublicCache();
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls += 1;
    assert.equal(String(url), "https://discord.com/api/guilds/123456789012345678/widget.json");
    assert.equal(init.redirect, "manual");
    return new Response(JSON.stringify({ id: "123456789012345678", name: "CFS Zockt", presence_count: 4, channels: [] }), { status: 200, headers: { "content-type": "application/json" } });
  };
  assert.equal(discordPublicConfigured(), true);
  const result = await publicDiscordCommunity();
  assert.equal(result.available, true);
  assert.equal(result.discord.online, 4);
  assert.equal(result.discord.members, null);
  assert.equal(calls, 1);
  assert.doesNotMatch(JSON.stringify(result), /token|authorization|secret/i);
  assert.equal((await publicDiscordCommunity()).discord.online, 4);
  assert.equal(calls, 1);
  process.env.DISCORD_WIDGET_ENABLED = "unexpected";
  clearDiscordPublicCache();
  assert.equal(discordPublicConfigured(), false);
  process.env.DISCORD_PUBLIC_INVITE_URL = "https://discord.gg/test-invite";
  assert.equal(discordPublicConfigured(), true);
  const fallback = await publicDiscordCommunity();
  assert.equal(fallback.available, false);
  assert.equal(fallback.discord.online, null);
  assert.equal(fallback.discord.members, null);
  assert.equal(fallback.discord.invite_url, "https://discord.gg/test-invite");
  assert.equal(fallback.discord.invite_source, "configured_public_invite");
  assert.equal(calls, 1, "invite-only mode must not contact Discord");
  process.env.DISCORD_PUBLIC_INVITE_URL = "https://discord.gg.evil.example/test-invite";
  assert.equal(discordPublicConfigured(), false);
  assert.equal((await publicDiscordCommunity()).discord.invite_url, null);
  process.env.DISCORD_PUBLIC_INVITE_URL = "https://discord.gg/test-invite";
  process.env.DISCORD_WIDGET_ENABLED = "true";
  clearDiscordPublicCache();
  globalThis.fetch = async () => new Response("{}", { status: 403 });
  const denied = await publicDiscordCommunity();
  assert.equal(denied.available, false);
  assert.equal(denied.discord.invite_url, "https://discord.gg/test-invite");
  assert.equal(denied.discord.online, null);
} finally {
  globalThis.fetch = originalFetch;
  if (env.DISCORD_GUILD_ID === undefined) delete process.env.DISCORD_GUILD_ID; else process.env.DISCORD_GUILD_ID = env.DISCORD_GUILD_ID;
  if (env.DISCORD_WIDGET_ENABLED === undefined) delete process.env.DISCORD_WIDGET_ENABLED; else process.env.DISCORD_WIDGET_ENABLED = env.DISCORD_WIDGET_ENABLED;
  if (env.DISCORD_PUBLIC_INVITE_URL === undefined) delete process.env.DISCORD_PUBLIC_INVITE_URL; else process.env.DISCORD_PUBLIC_INVITE_URL = env.DISCORD_PUBLIC_INVITE_URL;
  clearDiscordPublicCache();
}

const server = await (await import("node:fs/promises")).readFile(new URL("../server.js", import.meta.url), "utf8");
assert(server.includes('/api/public/discord'));
assert(server.includes('discord:discordPublicConfigured()'));
assert.doesNotMatch(server, /discord:\s*Boolean\(process\.env\.DISCORD_BOT_TOKEN/);
console.log("Discord public widget: allowlisted read model, neutral counts, caching and route wiring passed.");

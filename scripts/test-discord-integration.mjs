import assert from "node:assert/strict";
import { normalizeDiscordWidget } from "../src/discord-contracts.js";
import { clearDiscordPublicCache, discordPublicConfigured, publicDiscordCommunity } from "../src/discord-public.js";

assert.deepEqual(normalizeDiscordWidget({ id: "123456789012345678", name: "CFS Zockt", presence_count: 7, instant_invite: "https://discord.gg/cfs-zockt", channels: [{ id: "1" }] }), {
  id: "123456789012345678", name: "CFS Zockt", invite_url: "https://discord.gg/cfs-zockt", online: 7, members: null, channel_count: 1, source: "discord_public_widget"
});
assert.equal(normalizeDiscordWidget({ id: "123456789012345678", name: "CFS Zockt", presence_count: "" }).online, null);
assert.equal(normalizeDiscordWidget({ id: "123456789012345678", name: "CFS Zockt", instant_invite: "https://evil.example/invite" }).invite_url, null);
assert.equal(normalizeDiscordWidget({ id: "bad", name: "CFS Zockt" }), null);

const env = { DISCORD_GUILD_ID: process.env.DISCORD_GUILD_ID, DISCORD_WIDGET_ENABLED: process.env.DISCORD_WIDGET_ENABLED };
const originalFetch = globalThis.fetch;
try {
  process.env.DISCORD_GUILD_ID = "123456789012345678";
  process.env.DISCORD_WIDGET_ENABLED = "true";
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
} finally {
  globalThis.fetch = originalFetch;
  if (env.DISCORD_GUILD_ID === undefined) delete process.env.DISCORD_GUILD_ID; else process.env.DISCORD_GUILD_ID = env.DISCORD_GUILD_ID;
  if (env.DISCORD_WIDGET_ENABLED === undefined) delete process.env.DISCORD_WIDGET_ENABLED; else process.env.DISCORD_WIDGET_ENABLED = env.DISCORD_WIDGET_ENABLED;
  clearDiscordPublicCache();
}

const server = await (await import("node:fs/promises")).readFile(new URL("../server.js", import.meta.url), "utf8");
assert(server.includes('/api/public/discord'));
assert(server.includes('discord:discordPublicConfigured()'));
assert.doesNotMatch(server, /discord:\s*Boolean\(process\.env\.DISCORD_BOT_TOKEN/);
console.log("Discord public widget: allowlisted read model, neutral counts, caching and route wiring passed.");

import { providerRequest } from "./provider-http.js";

// Private operator view only. No member lists, messages, writes or public projection.
export async function discordBotStatus(env = process.env, request = providerRequest) {
  const guildId = String(env.DISCORD_GUILD_ID || "").trim();
  const token = String(env.DISCORD_BOT_TOKEN || "").trim();
  if (env.DISCORD_BOT_READ_ENABLED !== "yes" || !/^\d{5,25}$/.test(guildId) || !token)
    return { ok: true, state: "not_configured", guild: null };
  try {
    const { data } = await request({ provider: "discord", endpoint: "guild", search: { guild_id: guildId },
      headers: { authorization: `Bot ${token}` }, maxBytes: 256 * 1024 });
    if (String(data?.id) !== guildId || typeof data?.name !== "string") return { ok: true, state: "unavailable", guild: null };
    const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
    return { ok: true, state: "verified", guild: { name: data.name.slice(0, 100),
      approximate_members: count(data.approximate_member_count), approximate_online: count(data.approximate_presence_count) } };
  } catch (error) {
    const state = error?.status === 401 || error?.status === 403 ? "authorization_required" : "unavailable";
    return { ok: true, state, guild: null };
  }
}

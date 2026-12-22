const DISCORD_ID = /^\d{5,25}$/;
const SAFE_INVITE = /^https:\/\/(?:discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,128}$/i;

function text(value, max = 160) {
  const result = typeof value === "string" ? value.trim() : "";
  return result ? result.slice(0, max) : null;
}

function safeCount(value) {
  if (value === null || value === undefined || value === "") return null;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : null;
}

export function normalizeDiscordWidget(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const id = String(payload.id || "").trim();
  const name = text(payload.name, 100);
  if (!DISCORD_ID.test(id) || !name) return null;
  const invite = text(payload.instant_invite, 220);
  const inviteUrl = invite && SAFE_INVITE.test(invite) ? invite : null;
  const channels = Array.isArray(payload.channels) ? payload.channels : [];
  return {
    id,
    name,
    invite_url: inviteUrl,
    online: safeCount(payload.presence_count),
    members: null,
    channel_count: channels.length,
    source: "discord_public_widget"
  };
}

export { DISCORD_ID };

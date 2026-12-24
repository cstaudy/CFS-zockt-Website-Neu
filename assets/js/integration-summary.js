// Account-only status projection. Never render arbitrary provider responses or tokens.
const allowedScopes = new Set([
  "user.info.basic", "user.info.profile", "user.info.stats", "video.list",
  "moderator:read:followers", "user:read:email", "user:read:chat", "user:write:chat",
  "https://www.googleapis.com/auth/youtube.readonly", "instagram_business_basic"
]);

export function integrationAccountSummary(provider, data) {
  if (!data || data.ok !== true) return null;
  const identity = provider === "youtube" ? data.channel?.title
    : provider === "twitch" ? data.account?.display_name || data.account?.login
    : provider === "instagram" ? data.profile?.username
    : provider === "tiktok" ? data.profile?.display_name || data.profile?.username : null;
  const raw = Array.isArray(data.scopes) ? data.scopes
    : Array.isArray(data.scopes?.granted) ? data.scopes.granted
    : typeof data.scope === "string" ? data.scope.split(/[\s,]+/) : [];
  const scopes = [...new Set(raw.filter(scope => allowedScopes.has(scope)))].sort();
  const date = data.last_success_at || data.sync?.last_success_at;
  const timestamp = date && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : null;
  return {
    identity: typeof identity === "string" && identity.trim() ? identity.trim().slice(0, 100) : null,
    scopes,
    lastSuccessAt: timestamp,
    error: typeof data.error === "string" && /^[A-Z][A-Z0-9_]{0,59}$/.test(data.error) ? data.error : null
  };
}

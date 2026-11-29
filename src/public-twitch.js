import { providerRequest, ProviderHttpError } from "./provider-http.js";

let tokenCache = { token: "", expiresAt: 0 };

async function appToken() {
  if (tokenCache.token && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) return null;
  try {
    const result = await providerRequest({
      provider: "twitch",
      endpoint: "token",
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID, client_secret: process.env.TWITCH_CLIENT_SECRET, grant_type: "client_credentials" })
    });
    if (typeof result.data?.access_token !== "string" || !result.data.access_token || !Number.isFinite(Number(result.data.expires_in)) || Number(result.data.expires_in) <= 0) return null;
    tokenCache = { token: result.data.access_token, expiresAt: Date.now() + Number(result.data.expires_in) * 1000 };
    return tokenCache.token;
  } catch { return null; }
}

async function queryTwitch(endpoint, search) {
  const token = await appToken();
  if (!token) return null;
  try {
    const result = await providerRequest({ provider: "twitch", endpoint, search, headers: { Authorization: `Bearer ${token}`, "Client-Id": process.env.TWITCH_CLIENT_ID } });
    return result.data;
  } catch (error) {
    if (error instanceof ProviderHttpError && error.code === "PROVIDER_UNAUTHORIZED") tokenCache = { token: "", expiresAt: 0 };
    return null;
  }
}

export async function publicTwitchState() {
  const login = String(process.env.TWITCH_CHANNEL_LOGIN || "cfs_zockt").trim().toLowerCase();
  const user = await queryTwitch("users", { login });
  const profile = user?.data?.[0];
  if (!profile || typeof profile.id !== "string") return { ok: true, live: null, status: "unknown", channel: login, title: "Live-Status nicht verfügbar", game: null, viewer_count: null, source: "unavailable" };
  const stream = await queryTwitch("streams", { user_id: profile.id });
  if (!stream || !Array.isArray(stream.data)) return { ok: true, live: null, status: "unknown", channel: profile.login || login, title: "Live-Status nicht verfügbar", game: null, viewer_count: null, source: "unavailable" };
  const active = stream.data[0];
  const viewerCount = Number(active?.viewer_count);
  return {
    ok: true,
    live: Boolean(active),
    status: active ? "live" : "offline",
    channel: typeof profile.login === "string" ? profile.login : login,
    title: active?.title || "Aktuell nicht live",
    game: active?.game_name || null,
    viewer_count: active && Number.isFinite(viewerCount) && viewerCount >= 0 ? viewerCount : null,
    thumbnail_url: typeof active?.thumbnail_url === "string" ? active.thumbnail_url : null,
    profile_image_url: typeof profile.profile_image_url === "string" ? profile.profile_image_url : null,
    source: "twitch"
  };
}

export async function publicTwitchCommunity() {
  const login = String(process.env.TWITCH_CHANNEL_LOGIN || "cfs_zockt").trim().toLowerCase();
  const user = await queryTwitch("users", { login });
  const profile = user?.data?.[0];
  if (!profile || typeof profile.id !== "string") return { ok: true, twitch_followers: null, source: "unavailable" };
  const follows = await queryTwitch("followers", { broadcaster_id: profile.id });
  const total = Number(follows?.total);
  return { ok: true, twitch_followers: Number.isFinite(total) && total >= 0 ? total : null, source: follows ? "twitch" : "unavailable" };
}

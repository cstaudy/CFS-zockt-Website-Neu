import { providerRequest, ProviderHttpError } from "./provider-http.js";
import {
  normalizeTwitchChannel,
  normalizeTwitchClip,
  normalizeTwitchStream,
  normalizeTwitchUser,
  normalizeTwitchVideo,
  normalizeTwitchPagination,
  twitchChannelUrl
} from "./twitch-contracts.js";

const PUBLIC_STATE_TTL_MS = 15_000;
const PUBLIC_MEDIA_TTL_MS = 60_000;
const PUBLIC_FIRST_MAX = 20;
let tokenCache = { token: "", expiresAt: 0 };
let tokenInFlight = null;
let identityCache = { value: null, expiresAt: 0 };
let identityInFlight = null;
let stateCache = { value: null, expiresAt: 0 };
let stateInFlight = null;
const mediaCache = new Map();
const mediaInFlight = new Map();

function channelLogin() {
  return String(process.env.TWITCH_CHANNEL_LOGIN || "cfs_zockt").trim().toLowerCase();
}
function publicConfigured() {
  return Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET);
}

function errorState(error) {
  if (error instanceof ProviderHttpError && error.code === "PROVIDER_UNAUTHORIZED") return "AUTORISIERUNG ERFORDERLICH";
  if (error instanceof ProviderHttpError && error.code === "PROVIDER_RATE_LIMITED") return "PROVIDER NICHT ERREICHBAR";
  return "PROVIDER NICHT ERREICHBAR";
}

async function appToken() {
  if (tokenCache.token && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  if (!publicConfigured()) return null;
  if (tokenInFlight) return tokenInFlight;
  tokenInFlight = (async () => {
    try {
      const result = await providerRequest({
        provider: "twitch",
        endpoint: "token",
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.TWITCH_CLIENT_ID,
          client_secret: process.env.TWITCH_CLIENT_SECRET,
          grant_type: "client_credentials"
        })
      });
      const expiresIn = Number(result.data?.expires_in);
      if (typeof result.data?.access_token !== "string" || !result.data.access_token ||
          !Number.isFinite(expiresIn) || expiresIn <= 0) return null;
      tokenCache = { token: result.data.access_token, expiresAt: Date.now() + expiresIn * 1000 };
      return tokenCache.token;
    } catch { return null; }
    finally { tokenInFlight = null; }
  })();
  return tokenInFlight;
}

async function queryTwitch(endpoint, search) {
  const token = await appToken();
  if (!token) throw new ProviderHttpError(publicConfigured() ? "PROVIDER_AUTH_UNAVAILABLE" : "PROVIDER_NOT_CONFIGURED");
  try {
    const result = await providerRequest({
      provider: "twitch",
      endpoint,
      search,
      headers: { Authorization: `Bearer ${token}`, "Client-Id": process.env.TWITCH_CLIENT_ID }
    });
    return result.data;
  } catch (error) {
    if (error instanceof ProviderHttpError && error.code === "PROVIDER_UNAUTHORIZED") tokenCache = { token: "", expiresAt: 0 };
    throw error;
  }
}

async function loadIdentity() {
  if (identityCache.value && identityCache.expiresAt > Date.now()) return identityCache.value;
  if (identityInFlight) return identityInFlight;
  identityInFlight = (async () => {
    try {
      const users = await queryTwitch("users", { login: channelLogin() });
      const profile = normalizeTwitchUser(users);
      if (!profile) return null;
      const value = { profile };
      identityCache = { value, expiresAt: Date.now() + PUBLIC_MEDIA_TTL_MS };
      return value;
    } finally { identityInFlight = null; }
  })();
  return identityInFlight;
}

function unavailableState(state, last = null) {
  const login = last?.channel || channelLogin();
  return {
    ok: true,
    live: null,
    status: "unknown",
    provider_status: state,
    stale: Boolean(last),
    channel: login,
    channel_name: last?.channel_name || null,
    channel_url: twitchChannelUrl(login),
    title: "Live-Status nicht verfügbar",
    channel_title: null,
    game: null,
    current_game: null,
    viewer_count: null,
    started_at: null,
    duration_seconds: null,
    thumbnail_url: null,
    profile_image_url: last?.profile_image_url || null,
    last_success_at: last?.last_success_at || null,
    source: "unavailable",
    channels: { twitch: { status: "unknown", connected: false, stale: true, url: twitchChannelUrl(login), last_success_at: last?.last_success_at || null } }
  };
}

function stateFromSuccess(profile, channel, stream, lastSuccessAt) {
  // `stream` is already normalized by fetchPublicState. Re-normalizing it
  // would drop the `type` field and turn a confirmed live response into
  // false offline data.
  const active = stream;
  const live = Boolean(active);
  const login = profile.login || channel?.broadcaster_login || channelLogin();
  const gameName = active?.game_name || channel?.game_name || null;
  const gameId = active?.game_id || channel?.game_id || null;
  const twitchChannel = {
    status: live ? "live" : "offline",
    connected: true,
    stale: false,
    login,
    display_name: profile.display_name || channel?.broadcaster_name || login,
    url: twitchChannelUrl(login),
    title: active?.title || channel?.title || "Aktuell nicht live",
    game_name: gameName,
    game_id: gameId,
    viewer_count: active?.viewer_count ?? null,
    started_at: active?.started_at || null,
    duration_seconds: active?.duration_seconds ?? null,
    thumbnail_url: active?.thumbnail_url || null,
    profile_image_url: profile.profile_image_url || null,
    last_success_at: lastSuccessAt
  };
  return {
    ok: true,
    live,
    status: live ? "live" : "offline",
    provider_status: live ? "LIVE" : "OFFLINE",
    stale: false,
    channel: login,
    channel_name: profile.display_name || channel?.broadcaster_name || login,
    channel_url: twitchChannelUrl(login),
    description: profile.description || "",
    title: active?.title || "Aktuell nicht live",
    channel_title: channel?.title || null,
    game: gameName,
    current_game: gameName ? { id: gameId, name: gameName, source: "twitch" } : null,
    viewer_count: active?.viewer_count ?? null,
    started_at: active?.started_at || null,
    duration_seconds: active?.duration_seconds ?? null,
    thumbnail_url: active?.thumbnail_url || null,
    profile_image_url: profile.profile_image_url || null,
    last_success_at: lastSuccessAt,
    source: "twitch",
    channels: { twitch: twitchChannel }
  };
}

async function fetchPublicState() {
  if (!publicConfigured()) return unavailableState("NICHT KONFIGURIERT");
  try {
    const identity = await loadIdentity();
    if (!identity?.profile) return unavailableState("PROVIDER NICHT ERREICHBAR");
    const streamPayload = await queryTwitch("streams", { user_id: identity.profile.id });
    if (!Array.isArray(streamPayload?.data)) return unavailableState("PROVIDER NICHT ERREICHBAR");
    let channel = null;
    try {
      channel = normalizeTwitchChannel(await queryTwitch("channels", { broadcaster_id: identity.profile.id }));
    } catch { /* A confirmed stream/offline response remains useful without channel metadata. */ }
    const stream = normalizeTwitchStream(streamPayload);
    const result = stateFromSuccess(identity.profile, channel, stream, new Date().toISOString());
    stateCache = { value: result, expiresAt: Date.now() + PUBLIC_STATE_TTL_MS };
    return result;
  } catch (error) {
    return unavailableState(errorState(error), stateCache.value);
  }
}

export async function publicTwitchState() {
  if (stateCache.value && stateCache.expiresAt > Date.now()) return stateCache.value;
  if (stateInFlight) return stateInFlight;
  stateInFlight = fetchPublicState().finally(() => { stateInFlight = null; });
  return stateInFlight;
}

function firstValue(value, fallback = 6) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? Math.max(1, Math.min(PUBLIC_FIRST_MAX, parsed)) : fallback;
}

function sortNewest(items, dateKey) {
  return items.sort((a, b) => {
    const dateDifference = (Date.parse(b?.[dateKey] || "") || 0) - (Date.parse(a?.[dateKey] || "") || 0);
    return dateDifference || String(b?.id || "").localeCompare(String(a?.id || ""));
  });
}

async function fetchPublicMedia(first) {
  if (!publicConfigured()) return { ok: true, available: false, provider_status: "NICHT KONFIGURIERT", videos: [], highlights: [], clips: [], last_success_at: null };
  try {
    const identity = await loadIdentity();
    if (!identity?.profile) return { ok: true, available: false, provider_status: "PROVIDER NICHT ERREICHBAR", videos: [], highlights: [], clips: [], last_success_at: null };
    const [videosResult, highlightsResult, clipsResult] = await Promise.allSettled([
      queryTwitch("videos", { user_id: identity.profile.id, first, type: "archive" }),
      queryTwitch("videos", { user_id: identity.profile.id, first, type: "highlight" }),
      queryTwitch("clips", { broadcaster_id: identity.profile.id, first })
    ]);
    const videosPayload = videosResult.status === "fulfilled" ? videosResult.value : null;
    const highlightsPayload = highlightsResult.status === "fulfilled" ? highlightsResult.value : null;
    const clipsPayload = clipsResult.status === "fulfilled" ? clipsResult.value : null;
    const videos = Array.isArray(videosPayload?.data) ? sortNewest(videosPayload.data.map(normalizeTwitchVideo).filter(Boolean), "published_at").slice(0, first) : [];
    const highlights = Array.isArray(highlightsPayload?.data) ? sortNewest(highlightsPayload.data.map(normalizeTwitchVideo).filter(Boolean), "published_at").slice(0, first) : [];
    const clips = Array.isArray(clipsPayload?.data) ? sortNewest(clipsPayload.data.map(normalizeTwitchClip).filter(Boolean), "created_at").slice(0, first) : [];
    const available = videosResult.status === "fulfilled" || highlightsResult.status === "fulfilled" || clipsResult.status === "fulfilled";
    const failures = [videosResult, highlightsResult, clipsResult].filter(result => result.status === "rejected");
    const providerStatus = available ? "VERIFIED" : errorState(failures[0]?.reason);
    const result = {
      ok: true,
      available,
      provider_status: providerStatus,
      channel: identity.profile.login,
      channel_url: twitchChannelUrl(identity.profile.login),
      videos,
      highlights,
      clips,
      pagination: {
        videos: normalizeTwitchPagination(videosPayload),
        highlights: normalizeTwitchPagination(highlightsPayload),
        clips: normalizeTwitchPagination(clipsPayload)
      },
      last_success_at: available ? new Date().toISOString() : null,
      message: available ? "Nur öffentliche Twitch-Inhalte werden angezeigt." : "Twitch-Inhalte derzeit nicht verfügbar."
    };
    mediaCache.set(first, { value: result, expiresAt: Date.now() + PUBLIC_MEDIA_TTL_MS });
    return result;
  } catch (error) {
    return { ok: true, available: false, provider_status: errorState(error), videos: [], highlights: [], clips: [], last_success_at: null };
  }
}

export async function publicTwitchMedia({ first = 6 } = {}) {
  const boundedFirst = firstValue(first);
  const cached = mediaCache.get(boundedFirst);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (mediaInFlight.has(boundedFirst)) return mediaInFlight.get(boundedFirst);
  const promise = fetchPublicMedia(boundedFirst).finally(() => mediaInFlight.delete(boundedFirst));
  mediaInFlight.set(boundedFirst, promise);
  return promise;
}

export async function publicTwitchCommunity() {
  // Get Channel Followers requires an authorized user token with
  // moderator:read:followers. The public app token must never be presented as
  // sufficient evidence, so the public page stays neutral here.
  return {
    ok: true,
    twitch_followers: null,
    twitch: { available: false, followers: null, status: "AUTORISIERUNG ERFORDERLICH" },
    source: "authorized_only",
    message: "Followerzahl wird nur nach autorisierter Twitch-Synchronisierung angezeigt."
  };
}

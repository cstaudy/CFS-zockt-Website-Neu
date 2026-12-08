import { scopeList } from "./provider-contracts.js";

const TWITCH_ID = /^[0-9]{1,24}$/;
const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/i;
const TWITCH_CLIENT_ID = /^[A-Za-z0-9]{10,80}$/;
const TWITCH_VIDEO_ID = /^[0-9]{1,32}$/;
const TWITCH_CLIP_ID = /^[A-Za-z0-9_-]{3,120}$/;

// Only the follower total and channel.follow v2 need an elevated read scope.
// Stream, channel, video and clip reads accept an app or user token.
export const TWITCH_REQUIRED_OAUTH_SCOPES = Object.freeze(["moderator:read:followers"]);
export const TWITCH_EVENTSUB_READ_SCOPES = Object.freeze(["moderator:read:followers", "user:read:chat"]);

export class TwitchContractError extends Error {
  constructor(code, status = 502) {
    super(code);
    this.name = "TwitchContractError";
    this.code = code;
    this.status = status;
  }
}

function cleanText(value, max = 500) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export function parseTwitchScopes(value) {
  return scopeList(value);
}

export function normalizeTwitchTokenResponse(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      typeof data.access_token !== "string" || !data.access_token ||
      typeof data.refresh_token !== "string" || !data.refresh_token ||
      !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) {
    throw new TwitchContractError("TWITCH_TOKEN_RESPONSE_INVALID");
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: Number(data.expires_in),
    scope: parseTwitchScopes(data.scope)
  };
}

export function validateTwitchTokenResponse(data, { clientId, expectedUserId = null } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      typeof data.client_id !== "string" || !TWITCH_CLIENT_ID.test(data.client_id) ||
      typeof clientId !== "string" || data.client_id !== clientId ||
      typeof data.user_id !== "string" || !TWITCH_ID.test(data.user_id) ||
      !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0 ||
      (expectedUserId !== null && String(expectedUserId) !== data.user_id)) {
    throw new TwitchContractError("TWITCH_TOKEN_IDENTITY_MISMATCH", 409);
  }
  return {
    client_id: data.client_id,
    user_id: data.user_id,
    login: typeof data.login === "string" && TWITCH_LOGIN.test(data.login) ? data.login : "",
    scopes: parseTwitchScopes(data.scopes),
    expires_in: Number(data.expires_in)
  };
}

export function normalizeTwitchUser(data) {
  const user = Array.isArray(data?.data) ? data.data[0] : null;
  if (!user || typeof user !== "object" || Array.isArray(user) ||
      typeof user.id !== "string" || !TWITCH_ID.test(user.id) ||
      typeof user.login !== "string" || !TWITCH_LOGIN.test(user.login) ||
      typeof user.display_name !== "string" || !user.display_name.trim()) return null;
  return {
    id: user.id,
    login: user.login,
    display_name: cleanText(user.display_name, 120),
    description: cleanText(user.description, 500),
    profile_image_url: safeHttpsUrl(user.profile_image_url),
    offline_image_url: safeHttpsUrl(user.offline_image_url),
    created_at: isoOrNull(user.created_at),
    email: typeof user.email === "string" ? cleanText(user.email, 254) : ""
  };
}

export function normalizeTwitchChannel(data) {
  const channel = Array.isArray(data?.data) ? data.data[0] : null;
  if (!channel || typeof channel !== "object" || Array.isArray(channel) ||
      typeof channel.broadcaster_id !== "string" || !TWITCH_ID.test(channel.broadcaster_id)) return null;
  return {
    broadcaster_id: channel.broadcaster_id,
    broadcaster_login: cleanText(channel.broadcaster_login, 25).toLowerCase(),
    broadcaster_name: cleanText(channel.broadcaster_name, 120),
    broadcaster_language: cleanText(channel.broadcaster_language, 12),
    game_id: typeof channel.game_id === "string" && TWITCH_ID.test(channel.game_id) ? channel.game_id : null,
    game_name: cleanText(channel.game_name, 180),
    title: cleanText(channel.title, 300),
    tags: Array.isArray(channel.tags) ? channel.tags.filter(value => typeof value === "string").slice(0, 25).map(value => value.slice(0, 80)) : [],
    content_classification_labels: Array.isArray(channel.content_classification_labels)
      ? channel.content_classification_labels.filter(value => typeof value === "string").slice(0, 25).map(value => value.slice(0, 80))
      : []
  };
}

export function normalizeTwitchStream(data, now = Date.now()) {
  const stream = Array.isArray(data?.data) ? data.data[0] : null;
  if (!stream) return null;
  if (typeof stream.user_id !== "string" || !TWITCH_ID.test(stream.user_id) ||
      typeof stream.type !== "string" || stream.type !== "live") return null;
  const startedAt = isoOrNull(stream.started_at);
  const startedMs = startedAt ? Date.parse(startedAt) : NaN;
  const durationSeconds = Number.isFinite(startedMs) && Number.isFinite(now)
    ? Math.max(0, Math.floor((now - startedMs) / 1000)) : null;
  const viewerCount = Number(stream.viewer_count);
  return {
    id: typeof stream.id === "string" && TWITCH_ID.test(stream.id) ? stream.id : null,
    user_id: stream.user_id,
    user_login: cleanText(stream.user_login, 25).toLowerCase(),
    user_name: cleanText(stream.user_name, 120),
    game_id: typeof stream.game_id === "string" && TWITCH_ID.test(stream.game_id) ? stream.game_id : null,
    game_name: cleanText(stream.game_name, 180),
    title: cleanText(stream.title, 300),
    language: cleanText(stream.language, 12),
    tags: Array.isArray(stream.tags) ? stream.tags.filter(value => typeof value === "string").slice(0, 25).map(value => value.slice(0, 80)) : [],
    started_at: startedAt,
    duration_seconds: durationSeconds,
    viewer_count: Number.isSafeInteger(viewerCount) && viewerCount >= 0 ? viewerCount : null,
    thumbnail_url: safeHttpsUrl(stream.thumbnail_url)
  };
}

export function normalizeTwitchVideo(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      typeof value.id !== "string" || !TWITCH_VIDEO_ID.test(value.id) ||
      String(value.viewable || "public").toLowerCase() !== "public") return null;
  const viewCount = Number(value.view_count);
  return {
    id: value.id,
    stream_id: typeof value.stream_id === "string" && TWITCH_ID.test(value.stream_id) ? value.stream_id : null,
    title: cleanText(value.title, 180),
    description: cleanText(value.description, 500),
    created_at: isoOrNull(value.created_at),
    published_at: isoOrNull(value.published_at),
    url: `https://www.twitch.tv/videos/${value.id}`,
    thumbnail_url: safeHttpsUrl(value.thumbnail_url),
    view_count: Number.isSafeInteger(viewCount) && viewCount >= 0 ? viewCount : null,
    language: cleanText(value.language, 12),
    type: ["archive", "highlight", "upload"].includes(value.type) ? value.type : "unknown",
    duration_seconds: parseTwitchDuration(value.duration)
  };
}

export function normalizeTwitchClip(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      typeof value.id !== "string" || !TWITCH_CLIP_ID.test(value.id)) return null;
  const viewCount = Number(value.view_count);
  return {
    id: value.id,
    title: cleanText(value.title, 180),
    created_at: isoOrNull(value.created_at),
    url: `https://clips.twitch.tv/${value.id}`,
    embed_url: safeHttpsUrl(value.embed_url),
    thumbnail_url: safeHttpsUrl(value.thumbnail_url),
    creator_name: cleanText(value.creator_name, 120),
    broadcaster_name: cleanText(value.broadcaster_name, 120),
    game_id: typeof value.game_id === "string" && TWITCH_ID.test(value.game_id) ? value.game_id : null,
    video_id: typeof value.video_id === "string" && TWITCH_VIDEO_ID.test(value.video_id) ? value.video_id : null,
    view_count: Number.isSafeInteger(viewCount) && viewCount >= 0 ? viewCount : null,
    duration_seconds: Number.isFinite(Number(value.duration)) && Number(value.duration) >= 0 ? Number(value.duration) : null,
    language: cleanText(value.language, 12)
  };
}

export function normalizeTwitchPagination(data) {
  const cursor = data?.pagination?.cursor;
  return typeof cursor === "string" && /^[A-Za-z0-9._~-]{1,512}$/.test(cursor) ? cursor : null;
}

export function twitchChannelUrl(login) {
  const normalized = String(login || "").trim().toLowerCase();
  return TWITCH_LOGIN.test(normalized) ? `https://www.twitch.tv/${normalized}` : null;
}

export function normalizeTwitchDuration(value) {
  return parseTwitchDuration(value);
}

function parseTwitchDuration(value) {
  if (typeof value !== "string" || !value) return null;
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match || !match[0].length) return null;
  const seconds = Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
  return Number.isSafeInteger(seconds) ? seconds : null;
}

function isoOrNull(value) {
  if (typeof value !== "string" || !value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function safeHttpsUrl(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch { return null; }
}

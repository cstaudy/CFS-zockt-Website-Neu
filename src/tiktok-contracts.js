import { scopeList, scopeSet } from "./provider-contracts.js";

export const TIKTOK_REQUIRED_OAUTH_SCOPES = Object.freeze([
  "user.info.basic",
  "user.info.profile",
  "user.info.stats",
  "video.list"
]);

export const TIKTOK_VIDEO_LIST_MAX = 20;
export const TIKTOK_VIDEO_QUERY_MAX = 20;

const TIKTOK_ID = /^[A-Za-z0-9._:-]{1,256}$/;
const TIKTOK_VIDEO_ID = /^[0-9]{1,64}$/;
const TIKTOK_USERNAME = /^[A-Za-z0-9._-]{1,64}$/;
const TIKTOK_CDN_SUFFIXES = [
  ".tiktokcdn.com",
  ".tiktokcdn-us.com",
  ".tiktokcdn-eu.com",
  ".tiktokcdn-asia.com"
];

export class TikTokContractError extends Error {
  constructor(code, status = 502) {
    super(code);
    this.name = "TikTokContractError";
    this.code = code;
    this.status = status;
  }
}

function cleanText(value, max = 500) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : "";
}

function opaqueToken(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(value)
    ? value
    : null;
}

function positiveSeconds(value, required) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) return required ? null : null;
  return number;
}

function countOrNull(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function isoFromEpochSeconds(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) return null;
  const date = new Date(number * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function safeHttpsUrl(value, allowedHost) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (allowedHost && !allowedHost(url.hostname.toLowerCase())) return null;
    return url.href;
  } catch {
    return null;
  }
}

function isTikTokHost(hostname) {
  return hostname === "tiktok.com" || hostname.endsWith(".tiktok.com");
}

function isTikTokCdnHost(hostname) {
  return TIKTOK_CDN_SUFFIXES.some(suffix => hostname.endsWith(suffix)) || hostname === "tiktokcdn.com";
}

export function parseTikTokScopes(value) {
  return scopeList(value);
}

export function missingTikTokScopes(value) {
  const granted = scopeSet(value);
  return TIKTOK_REQUIRED_OAUTH_SCOPES.filter(scope => !granted.has(scope));
}

export function tikTokScopeFlags(value) {
  const granted = scopeSet(value);
  return {
    basic: granted.has("user.info.basic"),
    profile: granted.has("user.info.profile"),
    stats: granted.has("user.info.stats"),
    videos: granted.has("video.list")
  };
}

export function fieldsForTikTokScopes(value) {
  const flags = tikTokScopeFlags(value);
  const fields = ["open_id", "avatar_url", "avatar_url_100", "avatar_large_url", "display_name"];
  if (flags.profile) fields.push("bio_description", "profile_deep_link", "is_verified", "username");
  if (flags.stats) fields.push("follower_count", "following_count", "likes_count", "video_count");
  return fields;
}

export function normalizeTikTokTokenResponse(data, { requireRefresh = true, requireRefreshExpiry = true } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new TikTokContractError("TIKTOK_TOKEN_RESPONSE_INVALID");
  const accessToken = opaqueToken(data.access_token);
  const refreshToken = opaqueToken(data.refresh_token);
  const expiresIn = positiveSeconds(data.expires_in, true);
  const refreshExpiresIn = positiveSeconds(data.refresh_expires_in, requireRefreshExpiry);
  const openId = typeof data.open_id === "string" && TIKTOK_ID.test(data.open_id) ? data.open_id : null;
  if (!accessToken || (requireRefresh && !refreshToken) || !expiresIn || (requireRefreshExpiry && !refreshExpiresIn) || !openId) {
    throw new TikTokContractError("TIKTOK_TOKEN_RESPONSE_INVALID");
  }
  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: expiresIn,
    refresh_expires_in: refreshExpiresIn,
    open_id: openId,
    scope: parseTikTokScopes(data.scope)
  };
}

export function tiktokProfileUrl(value) {
  if (typeof value !== "string" || !value) return null;
  const url = safeHttpsUrl(value, isTikTokHost);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return /^\/@[A-Za-z0-9._-]{1,64}\/?$/.test(parsed.pathname) ? parsed.href : null;
  } catch {
    return null;
  }
}

export function tiktokVideoUrl(value) {
  if (typeof value !== "string" || !value) return null;
  const url = safeHttpsUrl(value, isTikTokHost);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return /^\/@[A-Za-z0-9._-]{1,64}\/video\/[0-9]{1,64}\/?$/.test(parsed.pathname) ? parsed.href : null;
  } catch {
    return null;
  }
}

export function tiktokCoverUrl(value) {
  return safeHttpsUrl(value, isTikTokCdnHost);
}

export function normalizeTikTokUserInfo(data, { expectedOpenId = null } = {}) {
  const user = data?.data?.user;
  if (!user || typeof user !== "object" || Array.isArray(user)) throw new TikTokContractError("TIKTOK_PROFILE_INVALID");
  const openId = typeof user.open_id === "string" && TIKTOK_ID.test(user.open_id) ? user.open_id : null;
  if (!openId || (expectedOpenId && openId !== expectedOpenId)) throw new TikTokContractError("TIKTOK_IDENTITY_MISMATCH", 409);
  const username = typeof user.username === "string" && TIKTOK_USERNAME.test(user.username) ? user.username : null;
  return {
    open_id: openId,
    profile: {
      display_name: cleanText(user.display_name, 120) || null,
      username,
      bio_description: cleanText(user.bio_description, 500) || null,
      profile_deep_link: tiktokProfileUrl(user.profile_deep_link),
      is_verified: typeof user.is_verified === "boolean" ? user.is_verified : null,
      avatar_url: tiktokCoverUrl(user.avatar_large_url) || tiktokCoverUrl(user.avatar_url_100) || tiktokCoverUrl(user.avatar_url)
    },
    stats: {
      follower_count: countOrNull(user.follower_count),
      following_count: countOrNull(user.following_count),
      likes_count: countOrNull(user.likes_count),
      video_count: countOrNull(user.video_count)
    }
  };
}

export function normalizeTikTokVideo(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const id = typeof value.id === "string" && TIKTOK_VIDEO_ID.test(value.id) ? value.id : null;
  if (!id) return null;
  return {
    id,
    title: cleanText(value.title, 150) || null,
    description: cleanText(value.video_description, 150) || null,
    thumbnail_url: tiktokCoverUrl(value.cover_image_url),
    url: tiktokVideoUrl(value.share_url),
    embed_link: tiktokVideoUrl(value.embed_link),
    published_at: isoFromEpochSeconds(value.create_time),
    duration_seconds: countOrNull(value.duration),
    width: countOrNull(value.width),
    height: countOrNull(value.height),
    like_count: countOrNull(value.like_count),
    comment_count: countOrNull(value.comment_count),
    share_count: countOrNull(value.share_count),
    view_count: countOrNull(value.view_count),
    is_aigc: typeof value.is_aigc === "boolean" ? value.is_aigc : null
  };
}

export function dedupeTikTokVideos(values, limit = TIKTOK_VIDEO_LIST_MAX) {
  const unique = new Map();
  for (const value of Array.isArray(values) ? values : []) {
    const video = normalizeTikTokVideo(value);
    if (!video || unique.has(video.id)) continue;
    unique.set(video.id, video);
  }
  return [...unique.values()]
    .sort((left, right) => String(right.published_at || "").localeCompare(String(left.published_at || "")) || left.id.localeCompare(right.id))
    .slice(0, Math.max(1, Math.min(TIKTOK_VIDEO_LIST_MAX, Number(limit) || TIKTOK_VIDEO_LIST_MAX)));
}

export function normalizeTikTokCursor(value) {
  if (value == null || value === "") return null;
  const string = String(value);
  const number = Number(string);
  return /^\d{1,16}$/.test(string) && Number.isSafeInteger(number) ? string : null;
}

export function normalizeTikTokPagination(data) {
  const hasMore = data?.data?.has_more === true;
  const cursor = normalizeTikTokCursor(data?.data?.cursor);
  return { cursor: hasMore && cursor ? cursor : null, has_more: hasMore && Boolean(cursor) };
}

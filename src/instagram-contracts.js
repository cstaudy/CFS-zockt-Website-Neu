export const INSTAGRAM_REQUIRED_OAUTH_SCOPES = Object.freeze(["instagram_business_basic"]);
export const INSTAGRAM_MEDIA_MAX = 20;

const ID = /^[0-9]{1,64}$/;
const HOSTS = ["instagram.com", "cdninstagram.com", "fbcdn.net"];

function text(value, max = 3000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function count(value) { const n = Number(value); return Number.isSafeInteger(n) && n >= 0 ? n : null; }
function date(value) { return typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null; }
function safeUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return null;
    const host = url.hostname.toLowerCase();
    if (!HOSTS.some(suffix => host === suffix || host.endsWith(`.${suffix}`))) return null;
    return url.href;
  } catch { return null; }
}

export function parseInstagramScopes(value) {
  const raw = Array.isArray(value) ? value : String(value || "").split(/[\s,]+/);
  return [...new Set(raw.map(scope => String(scope).trim()).filter(scope => /^instagram_business_[a-z_]+$/.test(scope)))];
}

export function normalizeInstagramToken(payload, { requireExpiry = false } = {}) {
  const data = Array.isArray(payload?.data) ? payload.data[0] : payload?.data || payload;
  const accessToken = typeof data?.access_token === "string" ? data.access_token.trim() : "";
  const expiresIn = Number(data?.expires_in);
  const userId = String(data?.user_id || data?.user?.id || "").trim();
  if (!accessToken || (requireExpiry && (!Number.isSafeInteger(expiresIn) || expiresIn <= 0)) || (userId && !ID.test(userId))) return null;
  return { access_token: accessToken, refresh_token: accessToken, expires_in: Number.isSafeInteger(expiresIn) && expiresIn > 0 ? expiresIn : null, user_id: userId || null, scope: parseInstagramScopes(data?.permissions || data?.scope) };
}

export function normalizeInstagramProfile(payload) {
  const data = payload?.data || payload;
  const userId = String(data?.user_id || data?.id || "").trim();
  if (!ID.test(userId)) return null;
  return {
    user_id: userId,
    username: text(data?.username, 128),
    name: text(data?.name, 256),
    biography: text(data?.biography, 2000),
    profile_picture_url: safeUrl(data?.profile_picture_url),
    followers_count: count(data?.followers_count),
    follows_count: count(data?.follows_count),
    media_count: count(data?.media_count),
    url: data?.username ? `https://www.instagram.com/${encodeURIComponent(String(data.username).replace(/^@/, ""))}/` : null
  };
}

export function normalizeInstagramMedia(item) {
  const id = String(item?.id || "").trim();
  if (!ID.test(id)) return null;
  const type = ["IMAGE", "VIDEO", "CAROUSEL_ALBUM"].includes(item?.media_type) ? item.media_type : "UNKNOWN";
  const product = ["FEED", "REELS", "STORY"].includes(item?.media_product_type) ? item.media_product_type : null;
  return {
    id,
    media_type: type,
    media_product_type: product,
    caption: text(item?.caption, 4000),
    media_url: safeUrl(item?.media_url),
    thumbnail_url: safeUrl(item?.thumbnail_url),
    permalink: safeUrl(item?.permalink),
    timestamp: date(item?.timestamp),
    like_count: count(item?.like_count),
    comments_count: count(item?.comments_count),
    view_count: count(item?.view_count),
    reach: count(item?.reach),
    total_interactions: count(item?.total_interactions),
    children: (Array.isArray(item?.children?.data) ? item.children.data : []).slice(0, 10).map(child => ({
      id: ID.test(String(child?.id || "")) ? String(child.id) : null,
      media_type: ["IMAGE", "VIDEO"].includes(child?.media_type) ? child.media_type : "UNKNOWN",
      media_url: safeUrl(child?.media_url),
      thumbnail_url: safeUrl(child?.thumbnail_url)
    })).filter(child => child.media_url || child.thumbnail_url)
  };
}

export function dedupeInstagramMedia(items, limit = INSTAGRAM_MEDIA_MAX) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).filter(item => item && !seen.has(item.id) && seen.add(item.id))
    .sort((a, b) => (Date.parse(b.timestamp || "") || 0) - (Date.parse(a.timestamp || "") || 0))
    .slice(0, Math.max(1, Math.min(INSTAGRAM_MEDIA_MAX, Number(limit) || INSTAGRAM_MEDIA_MAX)));
}

export function instagramProfileUrl(username) {
  const value = String(username || "").trim().replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,64}$/.test(value) ? `https://www.instagram.com/${value}/` : null;
}

export function instagramMediaUrl(value) { return safeUrl(value); }

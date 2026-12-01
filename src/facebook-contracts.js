export const FACEBOOK_GRAPH_VERSION = "v27.0";

export const FACEBOOK_REQUIRED_READ_SCOPES = Object.freeze([
  "pages_show_list",
  "pages_read_engagement",
  "pages_read_user_content",
  "read_insights"
]);

export const FACEBOOK_PUBLISH_SCOPES = Object.freeze(["pages_manage_posts"]);
export const FACEBOOK_STREAM_SCOPES = Object.freeze(["pages_manage_posts", "publish_video"]);

const count = value => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
};

function summaryCount(value) {
  return count(value?.summary?.total_count ?? value?.total_count ?? value);
}

export function parseFacebookScopes(value) {
  if (Array.isArray(value)) return [...new Set(value.filter(item => typeof item === "string" && item.trim()).map(item => item.trim()))];
  return [...new Set(String(value || "").split(/[\s,]+/).filter(Boolean))];
}

export function normalizeFacebookToken(input, { requireExpiry = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const accessToken = typeof input.access_token === "string" ? input.access_token.trim() : "";
  if (!accessToken || accessToken.length > 4096) return null;
  const expiresIn = count(input.expires_in);
  const expiresAt = input.expires_at ? new Date(input.expires_at) : null;
  if (requireExpiry && !expiresIn && (!expiresAt || !Number.isFinite(expiresAt.getTime()))) return null;
  return {
    access_token: accessToken,
    expires_in: expiresIn,
    expires_at: expiresAt && Number.isFinite(expiresAt.getTime()) ? expiresAt.toISOString() : null,
    token_type: typeof input.token_type === "string" ? input.token_type.slice(0, 40) : "bearer",
    scope: parseFacebookScopes(input.scope)
  };
}

export function normalizeFacebookPage(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const id = String(input.id || "").trim();
  const name = String(input.name || "").trim();
  if (!/^\d{5,40}$/.test(id) || !name || name.length > 200) return null;
  return {
    page_id: id,
    name: name.slice(0, 200),
    username: typeof input.username === "string" ? input.username.slice(0, 120) : null,
    link: typeof input.link === "string" ? input.link : null,
    profile_picture_url: typeof input.picture?.data?.url === "string" ? input.picture.data.url : (typeof input.picture_url === "string" ? input.picture_url : null),
    followers_count: count(input.followers_count),
    fan_count: count(input.fan_count),
    tasks: Array.isArray(input.tasks) ? [...new Set(input.tasks.filter(item => typeof item === "string").slice(0, 32))] : []
  };
}

export function normalizeFacebookPost(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const id = String(input.id || "").trim();
  if (!id || id.length > 160) return null;
  const reactionCount = summaryCount(input.reactions);
  const commentCount = summaryCount(input.comments);
  const shareCount = summaryCount(input.shares);
  return {
    post_id: id,
    message: typeof input.message === "string" ? input.message.slice(0, 10_000) : null,
    permalink_url: typeof input.permalink_url === "string" ? input.permalink_url : null,
    created_at: input.created_time && Number.isFinite(Date.parse(input.created_time)) ? new Date(input.created_time).toISOString() : null,
    reaction_count: reactionCount,
    comment_count: commentCount,
    share_count: shareCount,
    media_type: typeof input.type === "string" ? input.type.slice(0, 40) : null
  };
}

export function normalizeFacebookInsights(input) {
  const rows = Array.isArray(input?.data) ? input.data : [];
  const result = {};
  for (const row of rows) {
    const name = typeof row?.name === "string" ? row.name : "";
    if (!name || !Array.isArray(row.values)) continue;
    const latest = row.values.at(-1);
    const value = count(latest?.value);
    if (value !== null) result[name] = value;
  }
  return result;
}

export function normalizeFacebookContent({ page, feed, insights } = {}) {
  const profile = normalizeFacebookPage(page);
  if (!profile) throw new Error("FACEBOOK_PAGE_INVALID");
  const posts = (Array.isArray(feed?.data) ? feed.data : []).map(normalizeFacebookPost).filter(Boolean);
  const metrics = normalizeFacebookInsights(insights);
  return {
    profile,
    stats: {
      follower_count: profile.followers_count,
      fan_count: profile.fan_count,
      visible_post_count: posts.length,
      post_engagements: metrics.page_post_engagements ?? null,
      impressions: metrics.page_impressions ?? null,
      reach: metrics.page_impressions_unique ?? null,
      media_views: metrics.page_media_view ?? null,
      follows: metrics.page_follows ?? null,
      metrics_available: Object.keys(metrics).length > 0,
      metrics_source: Object.keys(metrics).length > 0 ? "facebook_page_insights" : null
    },
    posts,
    reels: [],
    reels_status: "read_not_available_from_page_video_reels_endpoint",
    live: { status: "read_only_not_verified", video: null },
    insights: metrics,
    fetched_at: new Date().toISOString()
  };
}

export function normalizeFacebookAccount(input) {
  const page = normalizeFacebookPage(input);
  if (!page || typeof input?.access_token !== "string" || !input.access_token.trim()) return null;
  return { ...page, page_access_token: input.access_token.trim() };
}

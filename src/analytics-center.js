import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { readProviderCapabilities } from "./provider-capabilities.js";
import { tiktokConfigured } from "./tiktok.js";
import { twitchConfigured } from "./twitch.js";
import { youtubeConfigured } from "./youtube.js";
import { instagramConfigured } from "./instagram.js";
import { facebookConfigured } from "./facebook.js";

const PROVIDERS = Object.freeze({
  twitch: { label: "Twitch", source: "Twitch Helix", metrics: ["followers", "live_viewers", "views", "videos", "clips"] },
  youtube: { label: "YouTube", source: "YouTube Data API", metrics: ["subscribers", "views", "videos", "live_viewers"] },
  tiktok: { label: "TikTok", source: "TikTok Display API", metrics: ["followers", "following", "likes", "videos"] },
  instagram: { label: "Instagram", source: "Instagram Business Login", metrics: ["followers", "following", "media", "likes", "comments", "views", "reach", "interactions"] },
  facebook: { label: "Facebook Page", source: "Meta Graph API / Page Insights", metrics: ["followers", "fans", "posts", "post_engagements", "impressions", "reach", "media_views", "follows"] },
  discord: { label: "Discord", source: "Discord public widget", metrics: ["members", "online"] },
  playstation: { label: "PlayStation", source: "lokaler Launcher-Import", metrics: ["games", "recent_games"] }
});

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const number = value => {
  if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return null;
  return Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : null;
};

export const ANALYTICS_PROVIDER_DEFINITIONS = PROVIDERS;

export function normalizeAnalyticsMetric(provider, key, value, source, verified = false, collectedAt = null) {
  if (!PROVIDERS[provider] || typeof key !== "string" || !PROVIDERS[provider].metrics.includes(key)) return null;
  const numeric = number(value);
  if (numeric === null) return null;
  return { provider, metric: key, value: numeric, source: String(source || PROVIDERS[provider].source), verified: verified === true, collected_at: collectedAt || null };
}

export function buildAnalyticsProvider(provider, configured, connection = "not_connected", metrics = [], limitations = []) {
  const definition = PROVIDERS[provider];
  return {
    provider, label: definition.label, source: definition.source, configured: configured === true,
    connection, verified: metrics.some(item => item.verified === true), metrics,
    available_metrics: [...definition.metrics], limitations: [...limitations]
  };
}

async function safeRows(pool, sql, values) {
  try { return (await pool.query(sql, values)).rows || []; }
  catch (error) { if (["42P01", "42703"].includes(error?.code)) return []; throw error; }
}

function pushMetric(target, provider, key, value, source, verified, collectedAt) {
  if (!verified || !collectedAt) return;
  const metric = normalizeAnalyticsMetric(provider, key, value, source, verified, collectedAt);
  if (metric) target.push(metric);
}

export async function buildAnalyticsSnapshot(pool, accountId, { configured = {}, capabilities = [], now = Date.now() } = {}) {
  if (!pool || !accountId) throw new Error("ANALYTICS_ACCOUNT_REQUIRED");
  const [tiktok, youtube, instagram, instagramMedia, facebookProfile, facebookInsights] = await Promise.all([
    safeRows(pool, "select follower_count,following_count,likes_count,video_count,last_success_at from tiktok_profiles where account_id=$1", [accountId]),
    safeRows(pool, "select subscriber_count,view_count,video_count,last_success_at,hidden_subscriber_count from youtube_channel_profiles where account_id=$1", [accountId]),
    safeRows(pool, "select followers_count,follows_count,media_count,last_success_at from instagram_profiles where account_id=$1", [accountId]),
    safeRows(pool, "select count(*)::int as media_count,sum(like_count)::bigint as likes,sum(comments_count)::bigint as comments,sum(view_count)::bigint as views,sum(reach)::bigint as reach,sum(total_interactions)::bigint as interactions,max(updated_at) as updated_at from instagram_media where account_id=$1 having count(*)>0", [accountId]),
    safeRows(pool, "select followers_count,fan_count,last_success_at from facebook_profiles where account_id=$1", [accountId]),
    safeRows(pool, "select metric,value,updated_at from facebook_insights where account_id=$1", [accountId])
  ]);
  const metrics = { tiktok: [], youtube: [], instagram: [], facebook: [], twitch: [], discord: [], playstation: [] };
  const tt = tiktok[0];
  if (tt) { for (const [key, value] of [["followers", tt.follower_count], ["following", tt.following_count], ["likes", tt.likes_count], ["videos", tt.video_count]]) pushMetric(metrics.tiktok, "tiktok", key, value, "tiktok_display_api", Boolean(tt.last_success_at), tt.last_success_at); }
  const yt = youtube[0];
  if (yt) { if (!yt.hidden_subscriber_count) pushMetric(metrics.youtube, "youtube", "subscribers", yt.subscriber_count, "youtube_data_api", Boolean(yt.last_success_at), yt.last_success_at); for (const [key, value] of [["views", yt.view_count], ["videos", yt.video_count]]) pushMetric(metrics.youtube, "youtube", key, value, "youtube_data_api", Boolean(yt.last_success_at), yt.last_success_at); }
  const ig = instagram[0], igMedia = instagramMedia[0];
  if (ig) { for (const [key, value] of [["followers", ig.followers_count], ["following", ig.follows_count], ["media", ig.media_count]]) pushMetric(metrics.instagram, "instagram", key, value, "instagram_business_login", Boolean(ig.last_success_at), ig.last_success_at); }
  if (igMedia) { for (const [key, value] of [["likes", igMedia.likes], ["comments", igMedia.comments], ["views", igMedia.views], ["reach", igMedia.reach], ["interactions", igMedia.interactions]]) pushMetric(metrics.instagram, "instagram", key, value, "instagram_business_login", Boolean(ig?.last_success_at), igMedia.updated_at); }
  const fb = facebookProfile[0];
  if (fb) { for (const [key, value] of [["followers", fb.followers_count], ["fans", fb.fan_count]]) pushMetric(metrics.facebook, "facebook", key, value, "facebook_graph_api", Boolean(fb.last_success_at), fb.last_success_at); }
  for (const row of facebookInsights) { const key = { page_follows: "follows", page_post_engagements: "post_engagements", page_impressions: "impressions", page_impressions_unique: "reach", page_media_view: "media_views" }[row.metric]; if (key) pushMetric(metrics.facebook, "facebook", key, row.value, "facebook_page_insights", true, row.updated_at); }
  const capabilityByProvider = new Map((capabilities || []).map(item => [item.provider, item]));
  const config = { ...configured };
  return Object.keys(PROVIDERS).map(provider => {
    const capability = capabilityByProvider.get(provider);
    const providerMetrics = metrics[provider];
    const limitations = [];
    if (!config[provider]) limitations.push("Provider lokal nicht konfiguriert");
    if (providerMetrics.length === 0) limitations.push("Keine bestätigte Projektion verfügbar");
    if (provider === "facebook") limitations.push("Reels-/Streaming-Schreibpfade bleiben deaktiviert");
    if (provider === "twitch") limitations.push("Follower-/LIVE-Zahlen werden erst nach echter verifizierter Helix-Synchronisierung angezeigt");
    return buildAnalyticsProvider(provider, config[provider] === true, capability?.connection || (providerMetrics.length ? "projection_present" : "not_connected"), providerMetrics, limitations);
  });
}

export async function getAnalyticsCenter(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  if (!pool) return { error: "DATABASE_NOT_CONFIGURED", status: 503 };
  const configured = { twitch: twitchConfigured(), tiktok: tiktokConfigured(), youtube: youtubeConfigured(), instagram: instagramConfigured(), facebook: facebookConfigured() };
  let capabilities = [];
  try { capabilities = (await readProviderCapabilities(pool, account.id, configured)).map(item => ({ provider: item.provider, connection: item.connection, verified: item.read?.verified === true })); } catch {}
  const providers = await buildAnalyticsSnapshot(pool, account.id, { configured, capabilities, now: Date.now() });
  return { ok: true, generated_at: new Date().toISOString(), providers, totals: providers.flatMap(item => item.metrics).length, source_policy: "Nur bestätigte, accountgebundene Providerprojektionen; keine Mockzahlen im Produktivpfad." };
}

export function analyticsFixture() {
  return { providers: Object.keys(PROVIDERS).map(provider => buildAnalyticsProvider(provider, false, "fixture_only", [], ["synthetische Testfixture; nicht öffentlich"])) };
}

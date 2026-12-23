const endpointTable = Object.freeze({
  twitch: Object.freeze({
    authorize: "https://id.twitch.tv/oauth2/authorize",
    token: "https://id.twitch.tv/oauth2/token",
    validate: "https://id.twitch.tv/oauth2/validate",
    users: "https://api.twitch.tv/helix/users",
    channels: "https://api.twitch.tv/helix/channels",
    streams: "https://api.twitch.tv/helix/streams",
    followers: "https://api.twitch.tv/helix/channels/followers",
    videos: "https://api.twitch.tv/helix/videos",
    clips: "https://api.twitch.tv/helix/clips",
    eventsub: "https://api.twitch.tv/helix/eventsub/subscriptions",
    revoke: "https://id.twitch.tv/oauth2/revoke"
  }),
  tiktok: Object.freeze({
    authorize: "https://www.tiktok.com/v2/auth/authorize/",
    token: "https://open.tiktokapis.com/v2/oauth/token/",
    revoke: "https://open.tiktokapis.com/v2/oauth/revoke/",
    userInfo: "https://open.tiktokapis.com/v2/user/info/",
    videos: "https://open.tiktokapis.com/v2/video/list/",
    videoQuery: "https://open.tiktokapis.com/v2/video/query/"
  }),
  youtube: Object.freeze({
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    revoke: "https://oauth2.googleapis.com/revoke",
    channels: "https://www.googleapis.com/youtube/v3/channels",
    playlistItems: "https://www.googleapis.com/youtube/v3/playlistItems",
    playlists: "https://www.googleapis.com/youtube/v3/playlists",
    videos: "https://www.googleapis.com/youtube/v3/videos"
  }),
  instagram: Object.freeze({
    authorize: "https://www.instagram.com/oauth/authorize",
    token: "https://api.instagram.com/oauth/access_token",
    longLivedToken: "https://graph.instagram.com/access_token",
    refreshToken: "https://graph.instagram.com/refresh_access_token",
    me: "https://graph.instagram.com/me",
    media: "https://graph.instagram.com/me/media"
  }),
  facebook: Object.freeze({
    authorize: "https://www.facebook.com/v27.0/dialog/oauth",
    token: "https://graph.facebook.com/v27.0/oauth/access_token",
    accounts: "https://graph.facebook.com/v27.0/me/accounts",
    page: "https://graph.facebook.com/v27.0/page",
    feed: "https://graph.facebook.com/v27.0/page/feed",
    insights: "https://graph.facebook.com/v27.0/page/insights",
    liveVideos: "https://graph.facebook.com/v27.0/page/live_videos",
    revoke: "https://graph.facebook.com/v27.0/me/permissions"
  }),
  discord: Object.freeze({
    widget: "https://discord.com/api/guilds",
    guild: "https://discord.com/api/v10/guilds"
  })
});

const DEFAULT_TIMEOUT_MS = 7_000;
const DEFAULT_MAX_BYTES = 256 * 1024;

export class ProviderHttpError extends Error {
  constructor(code, { status = 0, retryAfterSeconds = null, providerReason = null } = {}) {
    super(code);
    this.name = "ProviderHttpError";
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
    this.providerReason = typeof providerReason === "string" ? providerReason : null;
  }
}

export function providerEndpoint(provider, endpoint, search = {}) {
  const base = endpointTable[provider]?.[endpoint];
  if (!base) throw new ProviderHttpError("PROVIDER_ENDPOINT_NOT_ALLOWED");
  if (provider === "discord" && endpoint === "widget") {
    const guildId = String(search?.guild_id || "").trim();
    if (!/^\d{5,25}$/.test(guildId)) throw new ProviderHttpError("PROVIDER_QUERY_INVALID");
    return new URL(`https://discord.com/api/guilds/${guildId}/widget.json`);
  }
  if (provider === "discord" && endpoint === "guild") {
    const guildId = String(search?.guild_id || "").trim();
    if (!/^\d{5,25}$/.test(guildId)) throw new ProviderHttpError("PROVIDER_QUERY_INVALID");
    return new URL(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`);
  }
  if (provider === "facebook" && ["page", "feed", "insights", "liveVideos"].includes(endpoint)) {
    const pageId = String(search?.page_id || "").trim();
    if (!/^\d{5,40}$/.test(pageId)) throw new ProviderHttpError("PROVIDER_QUERY_INVALID");
    const base = endpointTable.facebook[endpoint];
    const url = new URL(base.replace("/page", `/${pageId}`));
    const query = { ...search };
    delete query.page_id;
    for (const [key, value] of Object.entries(query)) {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(key) || value == null) continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }
  const url = new URL(base);
  if (!search || typeof search !== "object" || Array.isArray(search)) throw new ProviderHttpError("PROVIDER_QUERY_INVALID");
  for (const [key, value] of Object.entries(search)) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(key) || value == null) continue;
    url.searchParams.set(key, String(value));
  }
  return url;
}

export function assertProviderEndpoint(provider, endpoint, value) {
  const expected = providerEndpoint(provider, endpoint);
  const actual = value instanceof URL ? new URL(value.href) : new URL(String(value));
  if (actual.protocol !== "https:" || actual.username || actual.password || actual.port ||
      actual.origin !== expected.origin || actual.pathname !== expected.pathname) {
    throw new ProviderHttpError("PROVIDER_ENDPOINT_NOT_ALLOWED");
  }
  return actual;
}

async function boundedText(response, maxBytes) {
  const declared = Number(response.headers?.get?.("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) throw new ProviderHttpError("PROVIDER_RESPONSE_TOO_LARGE", { status: response.status });
  if (!response.body?.getReader) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) throw new ProviderHttpError("PROVIDER_RESPONSE_TOO_LARGE", { status: response.status });
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch {}
        throw new ProviderHttpError("PROVIDER_RESPONSE_TOO_LARGE", { status: response.status });
      }
      chunks.push(Buffer.from(part.value));
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  return Buffer.concat(chunks, total).toString("utf8");
}

function responseError(status, headers) {
  if (status === 401 || status === 403) return "PROVIDER_UNAUTHORIZED";
  if (status === 408 || status === 425 || status === 429) return status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_TEMPORARILY_UNAVAILABLE";
  if (status >= 500) return "PROVIDER_TEMPORARILY_UNAVAILABLE";
  return "PROVIDER_HTTP_ERROR";
}

function providerReasonFromPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const nested = payload.error;
  const candidate = nested && typeof nested === "object" && !Array.isArray(nested)
    ? (nested.code || nested.error || nested.error_code || nested.status || nested.message)
    : (nested || payload.error_code || payload.code || payload.status || payload.message || payload.error_description);
  if (typeof candidate !== "string" || !candidate) return null;
  return candidate.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 64) || null;
}

function payloadFailureCode(providerReason) {
  if (["rate_limit_exceeded", "rate_limited", "too_many_requests"].includes(providerReason)) return "PROVIDER_RATE_LIMITED";
  if (["invalid_token", "access_token_invalid", "unauthorized", "authorization_required", "scope_not_authorized"].includes(providerReason)) return "PROVIDER_UNAUTHORIZED";
  return "PROVIDER_HTTP_ERROR";
}

function responsePayload(text) {
  if (!text) return null;
  try {
    const payload = JSON.parse(text);
    return payload && typeof payload === "object" && !Array.isArray(payload) ? payload : null;
  } catch {
    return null;
  }
}

export async function providerRequest({
  provider,
  endpoint,
  search,
  method = "GET",
  headers = {},
  body,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxBytes = DEFAULT_MAX_BYTES,
  expectedStatuses = null
} = {}) {
  const url = providerEndpoint(provider, endpoint, search);
  const safeHeaders = new Headers(headers);
  for (const name of ["host", "origin", "cookie", "set-cookie", "proxy-authorization", "x-forwarded-host", "x-forwarded-for", "x-forwarded-proto"]) safeHeaders.delete(name);
  const authorization = safeHeaders.get("authorization");
  const botAuth = provider === "discord" && endpoint === "guild" && /^Bot [\x21-\x7e]+$/.test(authorization || "");
  if (authorization && !botAuth && !/^(?:Bearer|OAuth) [\x21-\x7e]+$/.test(authorization)) throw new ProviderHttpError("PROVIDER_AUTH_HEADER_INVALID");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(250, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));
  let response;
  try {
    response = await fetch(url, { method, headers: safeHeaders, body, redirect: "manual", signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") throw new ProviderHttpError("PROVIDER_TIMEOUT");
    throw new ProviderHttpError("PROVIDER_NETWORK_ERROR");
  } finally {
    clearTimeout(timer);
  }
  if (response.status >= 300 && response.status < 400) throw new ProviderHttpError("PROVIDER_REDIRECT_REJECTED", { status: response.status });
  const text = await boundedText(response, Math.max(1024, Number(maxBytes) || DEFAULT_MAX_BYTES));
  const allowed = Array.isArray(expectedStatuses) && expectedStatuses.length ? expectedStatuses.includes(response.status) : response.status >= 200 && response.status < 300;
  if (!allowed) {
    const retryAfter = Number(response.headers?.get?.("retry-after"));
    const providerReason = providerReasonFromPayload(responsePayload(text));
    throw new ProviderHttpError(responseError(response.status, response.headers), {
      status: response.status,
      retryAfterSeconds: Number.isFinite(retryAfter) ? Math.max(0, retryAfter) : null,
      providerReason
    });
  }
  if (!text) return { status: response.status, data: null, headers: response.headers };
  const data = responsePayload(text);
  if (!data) throw new ProviderHttpError("PROVIDER_INVALID_JSON", { status: response.status });
  const providerReason = providerReasonFromPayload(data);
  if (providerReason && providerReason !== "ok") {
    throw new ProviderHttpError(payloadFailureCode(providerReason), { status: response.status, providerReason });
  }
  return { status: response.status, data, headers: response.headers };
}

export function isRetryableProviderError(error) {
  return ["PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR", "PROVIDER_TEMPORARILY_UNAVAILABLE", "PROVIDER_RATE_LIMITED"].includes(error?.code);
}

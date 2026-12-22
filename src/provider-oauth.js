import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const OAUTH_STATE_TTL_SECONDS = 600;

const redirectPaths = Object.freeze({ twitch: "/auth/twitch/callback", tiktok: "/api/auth/tiktok/callback", youtube: "/auth/youtube/callback", instagram: "/auth/instagram/callback", facebook: "/auth/facebook/callback" });

export function hashOAuthState(value) {
  return createHash("sha256").update(String(value), "utf8").digest("base64url");
}

export function createPkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier, "utf8").digest("base64url");
  return { verifier, challenge };
}

export function createOAuthState({ pkce = false } = {}) {
  const raw = randomBytes(32).toString("base64url");
  const pair = pkce ? createPkcePair() : null;
  return { raw, hash: hashOAuthState(raw), verifier: pair?.verifier || null, challenge: pair?.challenge || null };
}

export function oauthCookieName(provider, env = process.env) {
  const names = {
    twitch: "cfs_twitch_oauth",
    tiktok: "cfs_tiktok_oauth",
    youtube: "cfs_youtube_oauth",
    instagram: "cfs_instagram_oauth",
    facebook: "cfs_facebook_oauth"
  };
  const name = names[provider];
  if (!name) throw new Error("OAUTH_PROVIDER_INVALID");
  return String(env.CFS_REVIEW_HOST_COOKIE_PREFIX || "").trim().toLowerCase() === "yes" ? `__Host-${name}` : name;
}

export function readCookie(req, name) {
  const prefix = `${name}=`;
  return String(req?.headers?.cookie || "").split(";").map(value => value.trim()).find(value => value.startsWith(prefix))?.slice(prefix.length) || "";
}

export function sameSecretValue(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length > 0 && a.length <= 512 && a.length === b.length && timingSafeEqual(a, b);
}

export function redirectUri(provider, env = process.env, requestOrigin = "") {
  const base = provider === "twitch" ? env?.TWITCH_REDIRECT_URI : provider === "tiktok" ? env?.TIKTOK_REDIRECT_URI : provider === "youtube" ? env?.YOUTUBE_REDIRECT_URI : provider === "instagram" ? env?.INSTAGRAM_REDIRECT_URI : provider === "facebook" ? env?.FACEBOOK_REDIRECT_URI : null;
  const fallbackBase = env?.APP_BASE_URL || "https://cfs-zockt.de";
  const primary = base || new URL(redirectPaths[provider], fallbackBase).href;
  const extraValue = provider === "tiktok" ? env?.TIKTOK_REDIRECT_URIS : provider === "twitch" ? env?.TWITCH_REDIRECT_URIS : "";
  const extra = String(extraValue || "").split(",").map(value => value.trim()).filter(Boolean);
  const candidates = [primary, ...extra].map(raw => {
    let url;
    try { url = new URL(raw); } catch { throw new Error("OAUTH_REDIRECT_URI_INVALID"); }
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && env?.NODE_ENV !== "production")) throw new Error("OAUTH_REDIRECT_URI_MUST_USE_HTTPS");
    if (url.username || url.password || url.search || url.hash || url.pathname !== redirectPaths[provider]) throw new Error("OAUTH_REDIRECT_URI_INVALID");
    return url;
  });
  if (!requestOrigin) return candidates[0].href;
  const origin = configuredOriginForRedirect(requestOrigin);
  const selected = candidates.find(url => url.origin === origin);
  if (!selected) throw new Error("OAUTH_REDIRECT_URI_ORIGIN_NOT_ALLOWED");
  return selected.href;
}

function configuredOriginForRedirect(value) {
  try { return new URL(String(value || "")).origin; } catch { return ""; }
}

export async function consumeOAuthState(pool, { provider, accountId, rawState } = {}) {
  if (!pool || typeof pool.query !== "function" || !provider || !accountId || !rawState) return null;
  const hash = hashOAuthState(rawState);
  const result = await pool.query(
    "delete from oauth_states where provider=$1 and account_id=$2 and (state=$3 or state=$4) and expires_at > now() returning account_id",
    [provider, accountId, hash, rawState]
  );
  return result.rows?.[0] || null;
}

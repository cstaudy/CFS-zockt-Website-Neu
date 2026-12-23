// An explicitly configured reviewer remains restricted even after expiry.
export function isTikTokReviewer(account, env = process.env) {
  return Boolean(account?.id && env.TIKTOK_REVIEWER_ACCOUNT_ID &&
    String(account.id) === env.TIKTOK_REVIEWER_ACCOUNT_ID);
}

export function activeTikTokReviewer(account, env = process.env, now = Date.now()) {
  if (!isTikTokReviewer(account, env) || account.role !== "creator" ||
      !account.email_verified_at || String(account.id) === env.TIKTOK_REVIEW_OWNER_ACCOUNT_ID) return false;
  const raw = env.TIKTOK_REVIEWER_EXPIRES_AT || "";
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(raw)) return false;
  const expires = Date.parse(raw);
  return Number.isFinite(expires) && expires > now && expires - now <= 7 * 86400_000;
}

export function reviewerRequestAllowed(method, path) {
  if (["GET", "HEAD"].includes(method) && ["/api/account/me", "/api/health", "/api/ready"].includes(path)) return true;
  if (method === "GET" && ["/api/integrations/tiktok/review/start",
    "/api/integrations/tiktok/review/availability", "/api/integrations/tiktok/review/content",
    "/api/auth/tiktok/callback"].includes(path)) return true;
  return method === "POST" && ["/api/integrations/tiktok/review/disconnect",
    "/api/auth/logout", "/api/account/logout"].includes(path);
}

const REVIEW_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' https: ws://localhost:* ws://127.0.0.1:* wss://localhost:* wss://127.0.0.1:*",
  "media-src 'self' data: blob: https:",
  "frame-src 'self' https: blob:",
  "worker-src 'self' blob:"
].join("; ");

export function applySecurityHeaders(res, env = process.env) {
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("x-frame-options", "SAMEORIGIN");
  res.setHeader("referrer-policy", "strict-origin-when-cross-origin");
  res.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (String(env.CFS_TIKTOK_REVIEW_MODE || "").trim().toLowerCase() === "yes") {
    res.setHeader("content-security-policy", REVIEW_CONTENT_SECURITY_POLICY);
  }
}

export function reviewContentSecurityPolicy() {
  return REVIEW_CONTENT_SECURITY_POLICY;
}

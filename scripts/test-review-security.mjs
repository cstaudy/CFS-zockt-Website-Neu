import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { applySecurityHeaders, reviewContentSecurityPolicy } from "../src/http-security-headers.js";
import { cookie, sessionCookieName, sessionFromRequest } from "../src/auth.js";
import { oauthCookieName } from "../src/provider-oauth.js";

const headers = new Map();
const response = { setHeader: (name, value) => headers.set(name.toLowerCase(), value) };

applySecurityHeaders(response, {});
assert.equal(headers.get("x-content-type-options"), "nosniff");
assert.equal(headers.has("content-security-policy"), false, "CSP must not silently change existing non-review deployments.");

headers.clear();
applySecurityHeaders(response, { CFS_TIKTOK_REVIEW_MODE: "yes" });
const csp = headers.get("content-security-policy");
assert.equal(csp, reviewContentSecurityPolicy());
for (const directive of ["default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'self'", "form-action 'self'"]) {
  assert.ok(csp.includes(directive), `Review CSP must include ${directive}.`);
}
assert.doesNotMatch(csp, /unsafe-eval|(?:^|;)\s*\*(?:\s|;|$)/);
const securityPage = await readFile(new URL("../pages/security.html", import.meta.url), "utf8");
assert.match(securityPage, /nur auf der ausdrücklich isolierten Review-Instanz aktiviert/);
assert.match(securityPage, /CSP-Meldeendpunkt und eine gespeicherte CSP-Telemetriequelle sind in dieser Installation nicht aktiviert/);
assert.doesNotMatch(securityPage, /Die erzwungene Content-Security-Policy meldet Browser-Verstöße/);

const previousCookieMode = process.env.CFS_REVIEW_HOST_COOKIE_PREFIX;
try {
  delete process.env.CFS_REVIEW_HOST_COOKIE_PREFIX;
  assert.equal(sessionCookieName(), "cfs_session");
  assert.equal(sessionFromRequest({ headers: { cookie: "cfs_session=legacy-token" } }), "legacy-token");
  assert.equal(oauthCookieName("tiktok"), "cfs_tiktok_oauth");

  process.env.CFS_REVIEW_HOST_COOKIE_PREFIX = "yes";
  assert.equal(sessionCookieName(), "__Host-cfs_session");
  assert.equal(sessionFromRequest({ headers: { cookie: "cfs_session=production-token; __Host-cfs_session=review-token" } }), "review-token");
  assert.equal(sessionFromRequest({ headers: { cookie: "cfs_session=production-token" } }), "");
  assert.equal(oauthCookieName("tiktok"), "__Host-cfs_tiktok_oauth");
  const reviewCookie = cookie(sessionCookieName(), "opaque-session", 60);
  assert.match(reviewCookie, /^__Host-cfs_session=opaque-session;/);
  assert.match(reviewCookie, /Path=\/; HttpOnly; Secure; SameSite=Lax/);
  assert.doesNotMatch(reviewCookie, /Domain=/i);
} finally {
  if (previousCookieMode === undefined) delete process.env.CFS_REVIEW_HOST_COOKIE_PREFIX;
  else process.env.CFS_REVIEW_HOST_COOKIE_PREFIX = previousCookieMode;
}

console.log("Review security: opt-in CSP and host-bound session/OAuth cookie contracts passed.");

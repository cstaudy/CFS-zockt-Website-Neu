import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createOAuthState, consumeOAuthState, readCookie } from "../src/provider-oauth.js";
import { inspectYouTubeOAuthCallback, youtubeOAuthCookieNames, youtubeOAuthDiagnostic, youtubeOAuthOriginMatches, youtubeOAuthSetCookies } from "../src/youtube.js";

const first = createOAuthState({ pkce: true });
const second = createOAuthState({ pkce: true });
const firstNames = youtubeOAuthCookieNames(first.raw);
const secondNames = youtubeOAuthCookieNames(second.raw);
assert.deepEqual(firstNames, youtubeOAuthCookieNames(first.raw), "the callback deterministically derives its own cookie names");
assert.notEqual(firstNames.state, secondNames.state, "parallel attempts receive independent state cookies");
assert.notEqual(firstNames.pkce, secondNames.pkce, "parallel attempts receive independent PKCE cookies");
const reviewNames = youtubeOAuthCookieNames(first.raw, { CFS_REVIEW_HOST_COOKIE_PREFIX: "yes" });
assert.match(reviewNames.state, /^__Host-/);
assert.match(reviewNames.pkce, /^__Host-/);

const firstHeaders = youtubeOAuthSetCookies(first.raw, first.verifier);
const secondHeaders = youtubeOAuthSetCookies(second.raw, second.verifier);
assert.equal(firstHeaders.length, 2, "state and verifier are emitted as separate Set-Cookie values");
for (const value of firstHeaders) {
  assert.match(value, /; Path=\/;/);
  assert.match(value, /; HttpOnly;/);
  assert.match(value, /; Secure;/);
  assert.match(value, /; SameSite=Lax$/);
  assert.doesNotMatch(value, /; Domain=/i, "OAuth cookies remain host-only");
}
const jar = [...firstHeaders, ...secondHeaders].map(value => value.split(";", 1)[0]).join("; ");
assert.equal(readCookie({ headers: { cookie: jar } }, firstNames.state), first.raw);
assert.equal(readCookie({ headers: { cookie: jar } }, firstNames.pkce), first.verifier);
assert.equal(readCookie({ headers: { cookie: jar } }, secondNames.state), second.raw);
assert.equal(readCookie({ headers: { cookie: jar } }, secondNames.pkce), second.verifier);

assert.equal(inspectYouTubeOAuthCallback({ state: first.raw, cookieState: first.raw, verifier: first.verifier }).error, null);
assert.equal(inspectYouTubeOAuthCallback({ state: "", cookieState: first.raw, verifier: first.verifier }).error, "YOUTUBE_OAUTH_STATE_INVALID");
assert.equal(inspectYouTubeOAuthCallback({ state: `${first.raw}x`, cookieState: first.raw, verifier: first.verifier }).error, "YOUTUBE_OAUTH_STATE_INVALID");
assert.equal(inspectYouTubeOAuthCallback({ state: first.raw, cookieState: first.raw, verifier: "" }).error, "YOUTUBE_OAUTH_PKCE_INVALID");
assert.equal(inspectYouTubeOAuthCallback({ state: first.raw, cookieState: first.raw, verifier: "short" }).error, "YOUTUBE_OAUTH_PKCE_INVALID");
assert.equal(createHash("sha256").update(first.verifier).digest("base64url"), first.challenge, "PKCE S256 challenge remains bound to its matching verifier");

const expectedRedirect = "https://staging.example.test/auth/youtube/callback";
const proxiedRequest = { cfsRequestId: "req-test-42", headers: { host: "staging.example.test", "x-forwarded-proto": "https" } };
assert.equal(youtubeOAuthOriginMatches(proxiedRequest, expectedRedirect), true);
assert.equal(youtubeOAuthOriginMatches({ headers: { host: "alias.example.test", "x-forwarded-proto": "https" } }, expectedRedirect), false,
  "an alias that cannot receive the host-only callback cookie is rejected before authorization starts");
const diagnostic = youtubeOAuthDiagnostic(proxiedRequest, new URL(expectedRedirect), expectedRedirect,
  inspectYouTubeOAuthCallback({ state: first.raw, cookieState: first.raw, verifier: first.verifier }));
assert.equal(diagnostic.callback_origin_match, true, "HTTPS reverse-proxy origin is compared to the configured callback origin");
assert.equal(diagnostic.callback_path_match, true);
assert.equal(diagnostic.forwarded_https, true);
assert.equal(diagnostic.request_id, "req-test-42");
const mismatch = youtubeOAuthDiagnostic({ ...proxiedRequest, headers: { ...proxiedRequest.headers, host: "alias.example.test" } },
  new URL("https://staging.example.test/api/auth/youtube/callback"), expectedRedirect,
  inspectYouTubeOAuthCallback({ state: first.raw, cookieState: "different", verifier: "" }));
assert.equal(mismatch.callback_origin_match, false);
assert.equal(mismatch.callback_path_match, false);
const fallbackDiagnostic = youtubeOAuthDiagnostic(proxiedRequest, new URL(expectedRedirect), expectedRedirect,
  { ...inspectYouTubeOAuthCallback({ state: first.raw, cookieState: first.raw, verifier: first.verifier }), flowCookiePresent: false, flowVerifierPresent: false });
assert.equal(fallbackDiagnostic.state_cookie_present, false, "diagnostic distinguishes missing per-flow cookies from a legacy cookie candidate");
assert.equal(fallbackDiagnostic.state_cookie_candidate_present, true);
const serialized = JSON.stringify(diagnostic);
for (const secret of [first.raw, first.verifier, "oauth-code-synthetic", "synthetic-access-token"]) assert.equal(serialized.includes(secret), false,
  "diagnostics contain only presence/comparison booleans and callback paths");

// Model the one-time, account-bound database delete contract without a Google
// request or real account. Expired, wrong-account and replayed states all fail.
let stateRow = { provider: "youtube", account_id: "account-a", state: first.hash, expires_at: Date.now() + 60_000 };
const mockPool = { async query(_sql, params) {
  const [provider, accountId, hash, raw] = params;
  if (!stateRow || stateRow.provider !== provider || stateRow.account_id !== accountId || ![hash, raw].includes(stateRow.state) || stateRow.expires_at <= Date.now()) return { rows: [] };
  const consumed = stateRow;
  stateRow = null;
  return { rows: [{ account_id: consumed.account_id }] };
} };
assert.deepEqual(await consumeOAuthState(mockPool, { provider: "youtube", accountId: "account-a", rawState: first.raw }), { account_id: "account-a" });
assert.equal(await consumeOAuthState(mockPool, { provider: "youtube", accountId: "account-a", rawState: first.raw }), null, "authorization state cannot be reused");
stateRow = { provider: "youtube", account_id: "account-a", state: second.hash, expires_at: Date.now() + 60_000 };
assert.equal(await consumeOAuthState(mockPool, { provider: "youtube", accountId: "account-b", rawState: second.raw }), null, "state cannot cross account boundaries");
stateRow.expires_at = Date.now() - 1;
assert.equal(await consumeOAuthState(mockPool, { provider: "youtube", accountId: "account-a", rawState: second.raw }), null, "expired state is rejected");

const { readFile } = await import("node:fs/promises");
const youtube = await readFile(new URL("../src/youtube.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(youtube, /res\.setHeader\("set-cookie", youtubeOAuthSetCookies\(state\.raw, state\.verifier\)\)/);
assert.match(youtube, /youtubeOAuthOriginMatches\(req, redirect\)/);
assert.match(youtube, /console\.warn\("youtube_oauth_diagnostic"/);
assert.match(server, /req\.cfsRequestId = id/);
console.log("YouTube OAuth state/PKCE: parallel cookies, secure attributes, proxy host/path diagnostics, missing/tampered/expired/replay/account-isolation contracts passed without Google credentials.");

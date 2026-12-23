import assert from "node:assert/strict";
import { test } from "node:test";
import { isTikTokReviewer, activeTikTokReviewer, reviewerRequestAllowed } from "../src/tiktok-reviewer-access.js";

const now = Date.parse("2026-12-23T12:00:00Z");
const env = { TIKTOK_REVIEWER_ACCOUNT_ID: "reviewer", TIKTOK_REVIEW_OWNER_ACCOUNT_ID: "owner",
  TIKTOK_REVIEWER_EXPIRES_AT: "2026-12-24T12:00:00Z" };
const reviewer = { id: "reviewer", role: "creator", email_verified_at: "verified" };
test("only a verified, non-admin, distinct reviewer is active", () => {
  assert.equal(activeTikTokReviewer(reviewer, env, now), true);
  for (const account of [{ ...reviewer, role: "admin" }, { ...reviewer, email_verified_at: null },
    { ...reviewer, id: "owner" }]) assert.equal(activeTikTokReviewer(account, env, now), false);
  assert.equal(activeTikTokReviewer(reviewer, { ...env, TIKTOK_REVIEW_OWNER_ACCOUNT_ID: "reviewer" }, now), false);
});
test("expired, invalid and excessive grants fail closed", () => {
  for (const expiry of ["", "invalid", "2026-12-22T12:00:00Z", "2027-01-20T12:00:00Z"])
    assert.equal(activeTikTokReviewer(reviewer, { ...env, TIKTOK_REVIEWER_EXPIRES_AT: expiry }, now), false);
  assert.equal(isTikTokReviewer(reviewer, { ...env, TIKTOK_REVIEWER_EXPIRES_AT: "" }), true);
});
test("only the review flow and logout are allowed", () => {
  assert.equal(reviewerRequestAllowed("GET", "/api/integrations/tiktok/review/content"), true);
  assert.equal(reviewerRequestAllowed("POST", "/api/integrations/tiktok/review/disconnect"), true);
  for (const path of ["/api/admin/accounts", "/api/creator/projects", "/api/integrations/tiktok/start",
    "/auth/tiktok/callback", "/api/account/export", "/api/creator/tiktok/content"])
    assert.equal(reviewerRequestAllowed("GET", path), false);
  assert.equal(reviewerRequestAllowed("POST", "/api/integrations/tiktok/review/content"), false);
});

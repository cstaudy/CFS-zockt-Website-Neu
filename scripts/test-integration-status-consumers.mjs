import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const [server, stability, performance, localStability, load, guide, integrationUi] = await Promise.all([
  read("server.js"),
  read("scripts/test-local-30m-stability.mjs"),
  read("scripts/measure-local-performance.mjs"),
  read("scripts/test-local-stability.mjs"),
  read("scripts/test-local-load.mjs"),
  read("docs/operations/WEBSITE3_LOKALE_TESTANLEITUNG.md"),
  read("assets/js/page-integrations.js")
]);

const statusRouteStart = server.indexOf('if (url.pathname === "/api/integrations/status"');
const capabilityRouteStart = server.indexOf('if (url.pathname === "/api/creator/integration-capabilities"');
assert(statusRouteStart >= 0 && capabilityRouteStart > statusRouteStart, "status and provider capability routes must remain distinct");
const statusRoute = server.slice(statusRouteStart, capabilityRouteStart);
assert.match(statusRoute, /currentAccount\(req\)/);
assert.match(statusRoute, /AUTHENTICATION_REQUIRED/);
assert.match(statusRoute, /mediaUploadStatusPayload\(mediaUploadsEnabled\)/);

assert.match(stability, /anonymous integration status must require authentication/);
assert.match(stability, /authenticated synthetic integration status/);
assert.match(stability, /typeof uploadsEnabled, "boolean"/);
assert.match(stability, /insert into sessions\(account_id, token_hash, expires_at\).*now\(\) - interval '1 minute'/i,
  "the 30-minute test must exercise an actually expired synthetic database session");
assert.match(stability, /expired synthetic session must be rejected/);
assert.match(stability, /AUTHENTICATED_SESSION_EXPIRED_OR_REVOKED/);

assert.match(performance, /expected HTTP 401 auth guard/);
assert.match(performance, /synthetic local account password login must succeed/);
assert.match(performance, /\/api\/account\/me/);
assert.match(performance, /actual integration-status route/);
assert.match(performance, /authenticated status timing samples must all be real HTTP 200 responses/);
assert.match(performance, /expected_authentication_rejection_not_a_successful_endpoint_measurement/);
assert.match(performance, /not requested|NOT_MEASURED/i);
assert.match(performance, /logged-out synthetic session must no longer authorize/);

assert.match(localStability, /AUTHENTICATION_REQUIRED/);
assert.match(load, /HTTP_401_AUTHENTICATION_REQUIRED/);
assert.match(guide, /ohne Sitzung ist HTTP 401/);
assert.match(guide, /Testsitzung ist HTTP 200/);
assert.doesNotMatch(guide, /Invoke-RestMethod\s+http:\/\/localhost:10001\/api\/integrations\/status/,
  "the manual guide must not encourage anonymous status checks");
assert.match(integrationUi, /\/api\/creator\/integration-capabilities/,
  "the integration center must continue using its separate capabilities contract");

console.log("Integration-status consumer regression PASS: protected route contract, anonymous 401 handling, synthetic authenticated 200 and upload field, real expired-session fixture, separated perf result classes, local guide, and unchanged provider-capabilities route.");

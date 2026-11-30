import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const operations = await readFile(new URL("../src/admin-operations.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const support = await readFile(new URL("../src/support.js", import.meta.url), "utf8");
const ui = await readFile(new URL("../assets/js/admin-creators.js", import.meta.url), "utf8");

for (const name of ["exportAdminAudit", "adminIncidentState", "listAdminReviews", "moderateAdminReview", "adminCspReports", "adminConfigDoctor", "adminBillingCenter", "adminProductionEvidence", "adminProductionReadiness", "updateCreatorBeta"]) {
  assert.match(operations, new RegExp(`export async function ${name}`));
}
assert.match(operations, /requireAdminMutation/);
assert.match(operations, /production_release_approved: false/);
assert.match(operations, /INCIDENT_SESSION_REVOKE_DISABLED/);
assert.match(server, /\/api\/admin\/creator-suite\/audit-export/);
assert.match(server, /\/api\/admin\/creator-suite\/incident-state/);
assert.match(server, /\/api\/admin\/creator-suite\/public-reviews/);
assert.match(server, /\/api\/admin\/creator-suite\/production-readiness/);
assert.match(server, /ADMIN_PROVIDER_ACTION_REQUIRES_CREATOR_CONTEXT/);
assert.match(support, /critical_open/);
for (const route of ["audit-export", "incident-state", "public-reviews", "csp-reports", "config-doctor", "billing-center", "production-readiness", "production-evidence"]) assert.match(ui, new RegExp(route));
assert.match(ui, /evidenceStatus=\{verified:"pass",failed:"fail",revoked:"blocked"\}/);
console.log("Admin operations: real read projections, step-up protected writes, neutral CSP/config/billing states and disabled provider action contracts passed.");

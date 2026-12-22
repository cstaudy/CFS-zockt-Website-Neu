import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { adminBetaFeedbackStatusForStorage, normalizeAdminBetaFeedback } from "../src/admin-beta.js";

const operations = await readFile(new URL("../src/admin-operations.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const support = await readFile(new URL("../src/support.js", import.meta.url), "utf8");
const ui = await readFile(new URL("../assets/js/admin-creators.js", import.meta.url), "utf8");
const legacyBetaUi = await readFile(new URL("../assets/js/cfs-r77-beta-feedback.js", import.meta.url), "utf8");
const betaBackend = await readFile(new URL("../src/admin-beta.js", import.meta.url), "utf8");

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
assert.match(server, /\/api\/admin\/creator-suite\/beta-center.*adminBetaCenter/);
assert.match(support, /critical_open/);
for (const route of ["audit-export", "incident-state", "public-reviews", "csp-reports", "config-doctor", "billing-center", "production-readiness", "production-evidence"]) assert.match(ui, new RegExp(route));
assert.match(ui, /evidenceStatus=\{verified:"pass",failed:"fail",revoked:"blocked"\}/);
assert.match(ui, /\/api\/admin\/owner-beta\/feedback/);
assert.doesNotMatch(ui, /\/api\/admin\/creator-suite\/beta-feedback/);
assert.match(ui, /Beta-Testsessions sind in diesem Backend noch nicht erfasst/);
assert.match(ui, /Beta-Testhandbuch ist hier noch nicht angebunden/);
assert.ok(ui.includes('s.completed_sessions??"–"'));
assert.ok(ui.includes('s.tested_creators??"–"'));
assert.ok(ui.includes('c.evaluation?.completed_sessions??"–"'));
assert.ok(ui.includes('textContent="Nicht angebunden"'));
const inbox = normalizeAdminBetaFeedback([
  { id: "critical-1", subject: "Absturz", message: "App stürzt beim Öffnen ab", priority: "critical", status: "new", contact_email: "creator@example.test" },
  { id: "high-1", subject: "Fehler", message: "Export bleibt stehen", priority: "high", status: "reviewing" },
  { id: "done-1", subject: "Gelöst", message: "Anzeige korrigiert", priority: "normal", status: "resolved" }
]);
assert.deepEqual(inbox.summary, { open_feedback: 2, open_critical: 1, open_high: 1, completed_sessions: null, tested_creators: null });
assert.equal(inbox.feedback[0].creator.display_name, "creator@example.test");
assert.equal(inbox.feedback[0].status, "new");
assert.equal(inbox.feedback[2].status, "fixed");
assert.equal(adminBetaFeedbackStatusForStorage("fixed"), "resolved");
assert.equal(adminBetaFeedbackStatusForStorage("closed"), "rejected");
assert.ok(legacyBetaUi.includes('priority:priority(values.severity)'));
assert.ok(legacyBetaUi.includes('subject:String(values.title'));
assert.ok(legacyBetaUi.includes('status:toStorage(select.value)'));
assert.ok(legacyBetaUi.includes('data.feedback.map(normalize)'));
assert.ok(legacyBetaUi.includes('data.reports.map(normalize)'));
assert.ok(betaBackend.includes('BETA_ACCESS_REQUIRED'));
assert.ok(betaBackend.includes("m.status='active' and c.status='active'"));
console.log("Admin operations: real read projections, step-up protected writes, neutral CSP/config/billing states and disabled provider action contracts passed.");

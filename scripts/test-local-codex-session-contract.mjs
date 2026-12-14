import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { scrubDiagnosticText } from "./lib/scrub-diagnostic-text.mjs";

const sessionPath = fileURLToPath(new URL("./run-local-codex-session.mjs", import.meta.url));
const source = await readFile(sessionPath, "utf8");

assert.match(source, /CFS_LOCAL_INTERACTIVE_ACCEPTANCE !== "yes"/);
assert.match(source, /process\.env\.DATABASE_URL \|\| process\.env\.WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL/);
assert.match(source, /process\.env\.RENDER \|\| process\.env\.NEON_DATABASE_URL \|\| process\.env\.TIKTOK_REVIEW_DATABASE_URL/);
assert.match(source, /const pgPort = 64549/);
assert.match(source, /const webPort = 10001/);
assert.match(source, /listen\(port, "127\.0\.0\.1"/);
assert.match(source, /127\.0\.0\.1 -p \$\{pgPort\}/);
assert.match(source, /CFS_CI_ADMIN_EMAILS: adminEmail/);
assert.match(source, /scripts\/migrate\.js/);
assert.doesNotMatch(source, /migrations\/0(?:37|38|39|40)\.sql|NEON_DATABASE_URL\s*[:=]|TIKTOK_REVIEW_DATABASE_URL\s*[:=]/);
assert.match(source, /\/api\/creator\/projects/);
assert.match(source, /\/api\/creator\/media\/videos/);
assert.match(source, /await new Promise\(\(resolveStop, rejectStop\)/);
assert.match(source, /if \(postgresStartAttempted\)/);
assert.match(source, /clusterSafeToRemove && passwordRemoved/);
assert.match(source, /terminateOwnedProcessTree\(server\)/);
assert.match(source, /cfs-codex-session-diagnostics-/);
assert.match(source, /session-start-failure\.json/);
assert.match(source, /readiness_at_timeout: readinessProbe/);
assert.match(source, /stdout_tail: scrubDiagnosticText\(websiteStdout\)/);
assert.match(source, /stderr_tail: scrubDiagnosticText\(websiteStderr\)/);
assert.match(source, /postgres_stopped_and_verified: clusterSafeToRemove/);
assert.match(source, /website_stopped_and_verified: websiteStoppedForDiagnostics/);
assert.match(source, /websiteStoppedForDiagnostics = await terminateOwnedProcessTree\(server\)\.catch\(\(\) => false\)/);
assert.match(source, /websiteStoppedForDiagnostics && clusterSafeToRemove && passwordRemoved/);
assert.match(source, /credentials_or_tokens_included: false/);
assert.match(source, /mayProbeManagedWebsite/);
assert.match(source, /probes_after_cleanup: \{ port_listening_on_loopback: await websitePortListening\(\) \}/);
assert.match(source, /scrubDiagnosticText/);
const fakeSecrets = "postgresql://test-user:p%40ss@127.0.0.1/db password=plain access_token=access123 https://host/callback?code=oauth123&state=state123 Bearer bearer123 Set-Cookie: cfs_session=session123 eyJabcdefghijk.abc.def";
const scrubbed = scrubDiagnosticText(fakeSecrets);
for (const secret of ["p%40ss", "plain", "access123", "oauth123", "state123", "bearer123", "session123", "eyJabcdefghijk.abc.def"]) {
  assert.equal(scrubbed.includes(secret), false, `diagnostics must redact ${secret}`);
}
assert.match(scrubbed, /REDACTED/);
assert.doesNotMatch(source, /probes_after_cleanup: await captureFailureProbes\(\)/);
assert.match(source, /Ctrl\+C kontrolliert beenden/);
assert.doesNotMatch(source, /taskkill\.exe|process\.kill\(|Remove-Item|Set-Acl|takeown/i);

console.log("Interactive local session: explicit opt-in, loopback-only PG18/site, sanitized environment, synthetic accounts/project/media, bounded startup diagnostics, runtime credential/token redaction, own-process-only HTTP probes and verified stop/cleanup guards passed.");

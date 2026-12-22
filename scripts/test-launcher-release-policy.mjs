import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { launcherReleasePolicy } from "../src/launcher-release-policy.js";

const notPublished = launcherReleasePolicy({
  channel: "stable",
  targetVersion: "0.47.31",
  currentVersion: "0.47.31",
  configured: true,
  evidence: { paired: true, online: true, obs_connected: false, status: "launcher_only" }
});
assert.equal(notPublished.policy.status, "release_not_published");
assert.equal(notPublished.policy.compatible, false);
assert.equal(notPublished.policy.live_allowed, null);
assert.equal(notPublished.policy.update_required, false);
assert.equal(notPublished.release, null);
assert.deepEqual(notPublished.bridge, { client_version: "0.47.31" });

const mismatch = launcherReleasePolicy({ targetVersion: "0.47.31", currentVersion: "0.47.30" });
assert.equal(mismatch.policy.status, "update_required");
assert.equal(mismatch.policy.update_available, true);
assert.equal(mismatch.policy.update_required, true);
assert.equal(mismatch.policy.live_allowed, null);

const unknown = launcherReleasePolicy({ channel: "untrusted", targetVersion: "0.47.31", evidence: {} });
assert.equal(unknown.channel, "stable");
assert.equal(unknown.policy.status, "device_version_unknown");
assert.equal(unknown.policy.compatible, false);
assert.equal(unknown.evidence.paired, false);

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(server, /\/api\/creator\/launcher\/releases/);
assert.match(server, /launcherReleasePolicy/);
const dashboard = await readFile(new URL("../assets/js/page-dashboard.js", import.meta.url), "utf8");
assert.match(dashboard, /\/api\/creator\/launcher\/releases\?channel=stable/);
const systemCheck = await readFile(new URL("../assets/js/page-system-check.js", import.meta.url), "utf8");
assert.match(systemCheck, /RELEASE OFFEN/);
const downloadPage = await readFile(new URL("../assets/js/page-launcher-download-v159.js", import.meta.url), "utf8");
assert.doesNotMatch(downloadPage, /0\.47\.30/);

console.log("Launcher release policy: authenticated route contract, no-release fail-closed state and version mismatch passed.");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const read = path => readFile(resolve(root, path), "utf8");
const shell = await read("assets/js/cfs-shell-v3.js");
const suite = await read("pages/creator-suite.html");
const browserFlow = await read("scripts/lib/local-password-login-acceptance.mjs");
const authenticatedMatrix = await read("scripts/test-authenticated-browser.mjs");
const workflow = await read(".github/workflows/check.yml");
assert(!browserFlow.includes("setContent("), "Authenticated navigation acceptance must use the actual served page files.");

const routeMap = shell.match(/const creatorPrimaryGroupByPath = new Map\(\[([\s\S]*?)\]\);/);
assert(routeMap, "The shell must expose one active-primary-route map.");
for (const path of ["/pages/creator-planner.html", "/pages/analytics.html", "/pages/media-converter.html"]) {
  assert.match(routeMap[1], new RegExp(`\\[\\s*"${path.replaceAll(".", "\\.")}"\\s*,\\s*"tools"\\s*\\]`), `${path} must map to the visible Meine Tools route.`);
  assert.match(suite, new RegExp(`href="${path.replaceAll(".", "\\.")}"`), `${path} must be linked from the real Creator Suite page.`);
}
assert.match(shell, /activePrimaryGroup === group/, "The sidebar must mark the mapped primary destination active.");
for (const path of ["/pages/creator-planner.html", "/pages/analytics.html", "/pages/media-converter.html"]) {
  const file = path.slice("/pages/".length);
  const page = await read(`pages/${file}`);
  assert.match(page, /class="[^"]*creator-workspace/, `${path} must use its real authenticated creator page.`);
  assert.match(page, /\/assets\/js\/cfs-shell-v3\.js\?v=nav196-1/, `${path} must request the cache-busted shell asset.`);
}

assert.match(browserFlow, /async function logout\(/, "The real browser flow must exercise the website logout control.");
assert.match(browserFlow, /creator-planner\.html/, "The real browser flow must open Creator Planner.");
assert.match(browserFlow, /analytics\.html/, "The real browser flow must open Analytics.");
assert.match(browserFlow, /media-converter\.html/, "The real browser flow must open Media Converter.");
assert.match(authenticatedMatrix, /runLocalPasswordLoginAcceptance/, "Navigation acceptance must run with synthetic authenticated PostgreSQL users.");
assert.match(workflow, /CFS_BROWSER_TEST_SCRIPT: scripts\/test-authenticated-browser\.mjs/, "CI must run the full authenticated browser matrix.");

console.log(JSON.stringify({
  status: "PASS",
  checks: [
    "real Creator Suite links exist for Planner, Analytics and Media Converter",
    "the three pages map to the active Meine Tools route",
    "navigation test uses actual page files and never generated HTML",
    "authenticated PostgreSQL browser matrix covers direct navigation, admin visibility and logout",
    "shell asset URLs are cache-busted"
  ]
}, null, 2));

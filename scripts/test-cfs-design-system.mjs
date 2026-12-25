import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const pagesDir = join(root, "pages");
const htmlPages = [
  join(root, "index.html"),
  ...(await readdir(pagesDir)).filter(name => name.endsWith(".html")).map(name => join(pagesDir, name))
];
const missingSharedStylesheet = [];
const creatorWorkspacePagesWithoutShell = [];
for (const path of htmlPages) {
  const html = await readFile(path, "utf8");
  if (!html.includes("cfs-reference-system.css")) missingSharedStylesheet.push(path.slice(root.length));
  if (html.includes("cfs-guide-v5.js")) {
    const activeHtml = html.replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "");
    const guideStylesheets = [...activeHtml.matchAll(/cfs-guide-v5\.css\?v=([^"'\s>]+)/g)];
    assert.equal(guideStylesheets.length, 1, `${path.slice(root.length)} must load the canonical Guide stylesheet exactly once with an explicit cache version.`);
  }
  if (html.includes("creator-workspace") && (html.match(/cfs-shell-v3\.js/g) || []).length !== 1) {
    creatorWorkspacePagesWithoutShell.push(path.slice(root.length));
  }
  const refs = [...html.matchAll(/cfs-reference-system\.css\?v=([^"'\s>]+)/g)].map(match => match[1]);
  assert.equal(refs.length, 1, `${path.slice(root.length)} must load the shared design stylesheet exactly once with an explicit cache version.`);
}
assert.deepEqual(missingSharedStylesheet, [], "Pages missing shared design layer: " + missingSharedStylesheet.join(", "));
assert.deepEqual(creatorWorkspacePagesWithoutShell, [], "Creator workspace pages missing exactly one shared navigation shell: " + creatorWorkspacePagesWithoutShell.join(", "));

const css = await readFile(join(root, "assets", "css", "cfs-reference-system.css"), "utf8");
assert.match(css, /--cfs-platform-navy:#071421;--cfs-platform-navy-deep:#06111b;--cfs-platform-surface:#0d2233;--cfs-platform-surface-2:#102b3f/, "Shared CFS surfaces must match the verified Launcher dark-navy panel palette.");
assert.match(css, /--cfs-platform-cyan:#48d9f4;--cfs-platform-blue:#13738e;--cfs-platform-text:#f3fbff;--cfs-platform-muted:#a6c2d2/, "Shared CFS controls must use the Launcher cyan, blue, white and muted palette.");
const shellPages = [
  "dashboard.html", "creator-suite.html", "creator-planner.html", "analytics.html", "media-converter.html"
];
for (const name of shellPages) {
  const html = await readFile(join(pagesDir, name), "utf8");
  assert.equal((html.match(/cfs-shell-v3\.js/g) || []).length, 1, `${name} must load the shared creator navigation exactly once.`);
}
const shellJs = await readFile(join(root, "assets", "js", "cfs-shell-v3.js"), "utf8");
for (const route of ["/pages/creator-planner.html", "/pages/analytics.html", "/pages/media-converter.html"]) {
  assert.ok(shellJs.includes(`"${route}"`), `Shared creator shell must recognize ${route}.`);
}
const uiJs = await readFile(join(root, "assets", "js", "cfs-ui-v18.js"), "utf8");
for (const route of ["/pages/creator-suite.html", "/pages/creator-planner.html", "/pages/analytics.html", "/pages/integrations.html"]) {
  assert.ok(uiJs.includes(`"${route}"`), `Unified creator navigation must expose ${route}.`);
}
assert.match(uiJs, /dockLink\("\/pages\/creator-suite\.html","Tools"/, "Mobile navigation must expose the full tools directory.");
const uiCss = await readFile(join(root, "assets", "css", "cfs-ui-v18.css"), "utf8");
assert.match(uiCss, /body\.cfs-os-v24 \.cfs-mobile-dock\.cfs-mobile-only\{display:grid!important;grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/, "Six primary mobile destinations must remain on one navigation row.");

const requiredTokens = [
  "--cfs-color-canvas", "--cfs-color-surface", "--cfs-color-border", "--cfs-color-accent",
  "--cfs-color-text", "--cfs-color-muted", "--cfs-font-family-ui", "--cfs-font-size-md",
  "--cfs-font-size-h1", "--cfs-font-size-h2", "--cfs-font-size-h3", "--cfs-font-weight-heading",
  "--cfs-line-height-body", "--cfs-space-4", "--cfs-radius-card", "--cfs-control-height",
  "--cfs-shadow-card", "--cfs-motion-fast", "--cfs-focus-ring"
];
for (const token of requiredTokens) {
  const escaped = token.replaceAll("-", "\\-");
  assert.match(css, new RegExp(escaped + "\\s*:"), "Missing design token " + token);
}
assert.match(css, /--cfs-color-accent\s*:\s*var\(--cfs-platform-cyan\)/, "Canonical accent must preserve the established platform color");
assert.match(css, /:focus-visible/, "Shared focus styling must remain present");
assert.match(css, /prefers-reduced-motion\s*:\s*reduce/, "Reduced-motion behavior must remain present");
assert.match(css, /font-family:var\(--cfs-font-family-ui\);font-weight:var\(--cfs-font-weight-heading\);letter-spacing:var\(--cfs-letter-spacing-heading\);line-height:var\(--cfs-line-height-tight\);text-wrap:balance/, "Workspace headings must share the canonical type hierarchy.");
assert.match(css, /:where\(th\)\{font-weight:700;color:var\(--cfs-color-text\)\}/, "Workspace table headings must use the shared text contrast and weight.");
assert.match(css, /html body\.public-auth-page \.cfs-help-strip\{display:grid!important/, "The login help strip must use its accessible shared grid layout");
assert.match(css, /html body\.public-auth-page \.cfs-help-strip-copy\{grid-column:2/, "Login help copy must keep a usable text column");
assert.match(css, /html body\.public-auth-page \.cfs-help-strip-actions\{grid-column:2;display:grid!important/, "Login help actions must wrap into responsive columns");
const homeCss = await readFile(join(root, "assets", "css", "cfs-reference-home-v1.css"), "utf8");
assert.match(homeCss, /body\.public-home \.ref-tiktok \.ref-video-grid>:only-child\{grid-column:1\/-1\}/, "A single TikTok empty state must span the full content grid");
assert.match(homeCss, /body\.public-home \.ref-twitch-columns\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/, "The three Twitch content categories must share one aligned desktop row");
assert.match(homeCss, /@media\(min-width:761px\) and \(max-width:1000px\)\{body\.public-home \.ref-twitch-columns\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}\}/, "Twitch content cards must use a two-column tablet layout");
assert.match(homeCss, /@media\(max-width:760px\).*body\.public-home \.ref-ps-grid,body\.public-home \.ref-video-grid,body\.public-home \.ref-twitch-columns\{grid-template-columns:1fr\}/s, "Public home content grids must collapse at mobile widths");
console.log("CFS design system contract: " + htmlPages.length + " website pages load the shared stylesheet exactly once with an explicit cache version; " + requiredTokens.length + " canonical tokens, workspace typography hierarchy, tables, responsive account help, public-home grids, focus visibility and reduced motion verified.");

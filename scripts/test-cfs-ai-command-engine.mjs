import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { interpretCfsAiCommand } from "../assets/js/cfs-ai-command-engine.js";
import { cfsGuideKnowledgeCatalog, findCfsGuideKnowledge } from "../assets/js/cfs-guide-knowledge.js";

const cases = [
  ["CFS AI, öffne mein Audio Studio", { type: "navigate", target: { label: "Audio Studio", href: "/pages/audio-studio.html" } }],
  ["open dashboard", { type: "navigate", target: { label: "Dashboard", href: "/pages/dashboard.html" } }],
  ["Öffne Stream Studio", { type: "navigate", target: { label: "Stream Studio", href: "/pages/stream-studio.html" } }],
  ["CFS AI, öffne mein Grundsetup", { type: "navigate", target: { label: "Grundsetup", href: "/pages/setup.html" } }],
  ["open settings", { type: "navigate", target: { label: "Einstellungen", href: "/pages/settings.html" } }],
  ["zeige mir Sicherheit", { type: "navigate", target: { label: "Sicherheit", href: "/pages/security.html" } }],
  ["öffne Account-Sicherheit", { type: "navigate", target: { label: "Account-Sicherheit", href: "/pages/account.html#account-security" } }],
  ["öffne Games", { type: "navigate", target: { label: "Games", href: "/pages/games.html" } }],
  ["öffne OBS Setup", { type: "navigate", target: { label: "OBS Setup", href: "/pages/obs-setup.html" } }],
  ["gehe zu Support", { type: "navigate", target: { label: "Support", href: "/pages/support.html" } }],
  ["Status", { type: "status", action: "read_public_status" }],
  ["CFS AI, prüfe den Systemstatus", { type: "status", action: "read_public_status" }],
  ["website status", { type: "status", action: "read_public_status" }],
  ["öffne Supporttickets", { type: "navigate", target: { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" } }],
  ["spiele meine Gaming-Musik", { type: "music", action: "play" }],
  ["CFS AI, pausiere die Musik", { type: "music", action: "pause" }],
  ["CFS AI, stoppe die Wiedergabe", { type: "music", action: "stop" }],
  ["öffne meine Playlist", { type: "music", action: "open_playlist" }],
  ["spiele den nächsten Titel", { type: "music", action: "next" }],
  ["spiele den vorherigen Titel", { type: "music", action: "previous" }],
  ["stelle die Lautstärke auf 30 Prozent", { type: "music", action: "set_volume", value: 30 }],
  ["set volume 101", { type: "invalid", reason: "volume_out_of_range" }],
  ["öffne https://evil.example/", null],
  ["führe diesen SQL-Befehl aus", null],
  ["start shell: del *", null],
  ["x".repeat(241), null],
  [null, null]
];

for (const [input, expected] of cases) {
  assert.deepEqual(interpretCfsAiCommand(input), expected, `Unexpected command result for ${String(input).slice(0, 60)}`);
}

const knowledgeCases = [
  ["Wie mache ich ein erstes Widget?", "first-widget"],
  ["Mein Widget erscheint nicht", "maker-troubleshoot"],
  ["Wie exportiere ich einen Clip?", "cut-workflow"],
  ["Ist Soundboard schon verfügbar?", "audio-status"],
  ["Wie richte ich eine OBS Browserquelle ein?", "obs-browser-source"],
  ["Passkey einrichten", "passkeys"],
  ["Support kontaktieren", "support-troubleshooting"],
  ["Aktive Sitzungen prüfen", "active-sessions"],
  ["Datenexport", "data-export"],
  ["Account dauerhaft löschen", "delete-account"],
  ["Gerätecode eingeben", "device-link"],
  ["Grundsetup ändern", "creator-setup"],
  ["Wie verbinde ich externe Dienste?", "integration-workflow"],
  ["Account absichern", "account-security"],
  ["Wo ist mein Creator Dashboard?", "creator-dashboard"],
  ["Öffne meine Tools", "creator-tools-index"],
  ["Widget veröffentlichen", "widget-studio-publication"],
  ["Szene im Scene Studio gestalten", "scene-studio-workflow"],
  ["Wie exportiere ich ein Design Bundle?", "universal-builder-workflow"],
  ["Stream Studio Program Vorschau", "stream-studio-preview"],
  ["Design Vorschau", "design-catalog"],
  ["Originaldesign Ebenen importieren", "original-design-import"],
  ["Stream Maker Kamera Rahmen", "stream-maker-workflow"],
  ["Creator Editor Projekte öffnen", "creator-editor"],
  ["PlayStation Spiele sync Status", "playstation-overview"],
  ["Twitch verbinden", "twitch-integration"],
  ["Wie ist der technische API Status?", "technical-status-details"],
  ["System Check Readiness prüfen", "system-check-scope"],
  ["Website OBS Abnahme", "website-obs-acceptance"],
  ["Website Sicherheitsgrenzen und Rollen", "security-model"],
  ["Shop Produkt Kaufstatus", "shop-and-products"],
  ["Ist der Merch Shop schon live?", "merch-status"],
  ["Datenschutz der Website", "legal-and-privacy"],
  ["Gibt es einen Creator Planner?", "planned-creator-modules"],
  ["Ist Push to Talk verfügbar?", "voice-control-status"],
  ["Kannst du Supportticket Analyse machen?", "admin-data-boundary"],
  ["Welche Weltraumrakete ist neu?", null]
];
for (const [query, expectedId] of knowledgeCases) {
  assert.equal(findCfsGuideKnowledge(query)?.id ?? null, expectedId, `Unexpected knowledge match for ${query}`);
}
const originalHelp = globalThis.CFSHelpV6;
globalThis.CFSHelpV6 = { getTopic: key => key === "sessions"
  ? { text:"Live-Hilfe", steps:["Schritt eins."], actions:[["Sitzungen", "/pages/account.html#account-sessions", "primary"]] }
  : null };
const connectedHelp = findCfsGuideKnowledge("Aktive Sitzungen prüfen");
assert.equal(connectedHelp.answer, "Live-Hilfe Schritt eins.", "Guide should reuse the existing detailed help topic when available");
assert.deepEqual(connectedHelp.actions, [["Sitzungen", "/pages/account.html#account-sessions", "primary"]]);
if (originalHelp === undefined) delete globalThis.CFSHelpV6;
else globalThis.CFSHelpV6 = originalHelp;
assert.equal(new Set(cfsGuideKnowledgeCatalog.map(entry => entry.id)).size, cfsGuideKnowledgeCatalog.length,
  "Knowledge entry IDs must be unique");
const normalizedKeys = new Map();
for (const entry of cfsGuideKnowledgeCatalog) {
  for (const key of entry.keys) {
    const normalized = key.toLocaleLowerCase("de-DE").normalize("NFD")
      .replace(/\p{Diacritic}/gu, "").replace(/ß/gu, "ss").trim();
    const owners = normalizedKeys.get(normalized) || [];
    owners.push(entry.id);
    normalizedKeys.set(normalized, owners);
  }
}
const knowledgeMap = await readFile(new URL("../docs/operations/CFS_AI_WEBSITE_KNOWLEDGE_MAP.md", import.meta.url), "utf8");
const indexedPages = [...knowledgeMap.matchAll(/`([a-z0-9-]+\.html)`/gu)].map(match => match[1]);
const sourcePages = (await readdir(new URL("../pages/", import.meta.url)))
  .filter(name => name.endsWith(".html")).sort();
assert.equal(indexedPages.length, sourcePages.length, "Knowledge map must list every page exactly once");
assert.deepEqual([...indexedPages].sort(), sourcePages, "Knowledge map page inventory must match the source tree");
assert.deepEqual([...normalizedKeys].filter(([, owners]) => owners.length > 1), [],
  "Knowledge search keys must not be duplicated across entries");
for (const entry of cfsGuideKnowledgeCatalog) {
  assert.match(entry.source, /^\/pages\/[a-z0-9-]+\.html$/u, `Unsafe source route for ${entry.id}`);
  assert.ok(existsSync(fileURLToPath(new URL(`..${entry.source}`, import.meta.url))), `Missing source page for ${entry.id}`);
  assert.ok(entry.answer.length > 30 && entry.keys.length > 0, `Incomplete knowledge entry: ${entry.id}`);
  for (const [, href] of entry.actions) {
    assert.match(href, /^(?:\/pages\/[a-z0-9-]+\.html(?:\?guide=[a-z-]+)?(?:#[A-Za-z0-9-]+)?|\/api\/public\/status|help:start)$/u,
      `Unsafe action for ${entry.id}: ${href}`);
    if (href.startsWith("/pages/")) {
      const [pathname, fragment] = href.split(/[?#]/u);
      const targetFile = fileURLToPath(new URL(`..${pathname}`, import.meta.url));
      assert.ok(existsSync(targetFile), `Missing action page for ${entry.id}: ${href}`);
      if (fragment && href.includes("#")) {
        const targetHtml = await readFile(targetFile, "utf8");
        assert.match(targetHtml, new RegExp(`\\bid=["']${fragment}["']`, "u"), `Missing action fragment for ${entry.id}: ${href}`);
      }
    }
  }
}

for (const action of Object.values((await import("../assets/js/cfs-ai-command-engine.js")).cfsAiNavigationCatalog)) {
  assert.match(action.href, /^(?:\/|\/pages\/[a-z0-9-]+\.html)(?:#[A-Za-z0-9-]+)?$/u,
    `Unsafe navigation target: ${action.href}`);
  const projectRoot = new URL("../", import.meta.url);
  const path = action.href.split("#", 1)[0];
  const file = path === "/" ? new URL("index.html", projectRoot) : new URL(`.${path}`, projectRoot);
  assert.ok(existsSync(fileURLToPath(file)), `Missing navigation target: ${action.href}`);
  const [, fragment] = action.href.split("#");
  if (fragment) {
    const targetHtml = await readFile(fileURLToPath(file), "utf8");
    assert.match(targetHtml, new RegExp(`\\bid=["']${fragment}["']`, "u"), `Missing navigation fragment: ${action.href}`);
  }
}

const [activeGuide, guideFallback, shell, pageHelp] = await Promise.all([
  readFile(new URL("../assets/js/cfs-ui-v18.js", import.meta.url), "utf8"),
  readFile(new URL("../assets/js/cfs-guide-v5.js", import.meta.url), "utf8"),
  readFile(new URL("../assets/js/cfs-shell-v3.js", import.meta.url), "utf8"),
  readFile(new URL("../assets/js/cfs-help-v6.js", import.meta.url), "utf8")
]);
for (const [name, source] of [["active CFS UI", activeGuide], ["Guide V5", guideFallback]]) {
  assert.match(source, /import\("\/assets\/js\/cfs-ai-command-engine\.js\?v=20261227-CMD4"\)/,
    `${name} must load the fixed command engine`);
  assert.match(source, /interpretCommand\(raw\)/, `${name} must pass user text to the command engine`);
  assert.match(source, /command\?\.type === "status"/, `${name} must handle public status requests`);
  assert.match(source, /safeJson\("\/api\/public\/status"\)/, `${name} must read the public status endpoint`);
  assert.match(source, /cfs-guide-knowledge\.js\?v=20261227-KB4/, `${name} must load the shared knowledge catalog`);
  assert.match(source, /findKnowledge\?\.\(raw\)/, `${name} must query the shared knowledge catalog`);
  assert.doesNotMatch(source, /\/api\/admin\/creator-suite\/support-reports/u,
    `${name} must not fetch admin support data`);
}
assert.match(pageHelp, /getTopic\(key\)/, "Page help must expose its existing topic text to the shared Guide catalog");
assert.match(shell, /cfs-ui-v18\.js\?v=CFS-AI-20261227-MUSIC1/,
  "Shared shell must refresh the active CFS UI script");

console.log(`CFS AI + website knowledge: ${cases.length} command cases and ${knowledgeCases.length} knowledge queries passed.`);

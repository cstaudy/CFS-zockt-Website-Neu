import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { interpretCfsAiCommand } from "../assets/js/cfs-ai-command-engine.js";

const cases = [
  ["CFS AI, öffne mein Audio Studio", { type: "navigate", target: { label: "Audio Studio", href: "/pages/audio-studio.html" } }],
  ["open dashboard", { type: "navigate", target: { label: "Dashboard", href: "/pages/dashboard.html" } }],
  ["Öffne Stream Studio", { type: "navigate", target: { label: "Stream Studio", href: "/pages/stream-studio.html" } }],
  ["gehe zu Support", { type: "navigate", target: { label: "Support", href: "/pages/support.html" } }],
  ["Status", { type: "status", action: "read_public_status" }],
  ["CFS AI, prüfe den Systemstatus", { type: "status", action: "read_public_status" }],
  ["website status", { type: "status", action: "read_public_status" }],
  ["öffne Supporttickets", { type: "navigate", target: { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" } }],
  ["spiele meine Gaming-Musik", { type: "music", action: "play" }],
  ["CFS AI, pausiere die Musik", { type: "music", action: "pause" }],
  ["CFS AI, stoppe die Wiedergabe", { type: "music", action: "stop" }],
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

const [activeGuide, guideFallback, shell] = await Promise.all([
  readFile(new URL("../assets/js/cfs-ui-v18.js", import.meta.url), "utf8"),
  readFile(new URL("../assets/js/cfs-guide-v5.js", import.meta.url), "utf8"),
  readFile(new URL("../assets/js/cfs-shell-v3.js", import.meta.url), "utf8")
]);
for (const [name, source] of [["active CFS UI", activeGuide], ["Guide V5", guideFallback]]) {
  assert.match(source, /import\("\/assets\/js\/cfs-ai-command-engine\.js\?v=20261226"\)/,
    `${name} must load the fixed command engine`);
  assert.match(source, /interpretCommand\(raw\)/, `${name} must pass user text to the command engine`);
  assert.match(source, /command\?\.type === "status"/, `${name} must handle public status requests`);
  assert.match(source, /safeJson\("\/api\/public\/status"\)/, `${name} must read the public status endpoint`);
  assert.doesNotMatch(source, /\/api\/admin\/creator-suite\/support-reports/u,
    `${name} must not fetch admin support data`);
}
assert.match(shell, /cfs-ui-v18\.js\?v=CFS-AI-20261226/,
  "Shared shell must refresh the active CFS UI script");

console.log(`CFS AI command engine: ${cases.length} fixed-command, bounds and injection cases passed.`);

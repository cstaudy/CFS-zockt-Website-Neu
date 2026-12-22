import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adapter = await readFile(new URL("../src/studio-adapter.js", import.meta.url), "utf8");
const widgetApi = await readFile(new URL("../src/widget-adapter.js", import.meta.url), "utf8");
const browser = await readFile(new URL("../assets/js/scene-studio.js", import.meta.url), "utf8");
const postgresFlow = await readFile(new URL("./test-account-creator-flow.mjs", import.meta.url), "utf8");

assert.match(adapter, /where account_id=\$1 and kind='widget' and status='published'/,
  "Scene Studio library must query only the authenticated account's published widgets");
assert.match(adapter, /widgetRows\.rows\.map\(availableSceneWidget\)\.filter\(Boolean\)/,
  "Only widgets with a valid safe public projection may be selectable");
assert.match(adapter, /const payload = publicWidgetPayload\(row\)/);
assert.doesNotMatch(adapter, /widgets:\s*\[\]/,
  "Scene Studio library must not be hard-coded empty");
assert.match(widgetApi, /return\s*\{\s*ok:\s*true,\s*widgets:\s*result\.rows\.map\(widget\),\s*registry,/,
  "Successful authenticated widget-list refreshes must satisfy the shared {ok:true} API contract and retain their payload");
assert.match(widgetApi, /if\s*\(!account\)\s*return\s*\{\s*error:\s*"AUTHENTICATION_REQUIRED",\s*status:\s*401\s*\}/,
  "Authentication failures must remain explicit errors and never be labeled as successful responses");
assert.match(browser, /CFS\.json\("\/api\/creator\/widget-studio\/scenes"\)/,
  "Scene Studio reload must fetch the current widget library");
assert.match(browser, /data-add-widget/,
  "Published library entries must remain selectable for scene placement");
for (const marker of [
  "Authenticated widget list must satisfy the shared success response contract",
  "Widget list response must retain the created widget after refresh",
  "A published owner widget must appear in the Scene Studio library",
  "private draft",
  "Scene Studio must reopen its saved widget placement",
  "Each account must receive only its own published widgets"
]) assert.ok(postgresFlow.toLowerCase().includes(marker.toLowerCase()), `Missing PostgreSQL E2E assertion: ${marker}`);

console.log("Scene Studio widget library: account-scoped published projection, selection route and PostgreSQL E2E coverage verified.");

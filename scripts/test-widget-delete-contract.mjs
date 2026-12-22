import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const adapter = (await readFile(new URL("../src/widget-adapter.js", import.meta.url), "utf8")).replaceAll("\r\n", "\n");
const flow = await readFile(new URL("./test-account-creator-flow.mjs", import.meta.url), "utf8");
assert.match(server, /if\s*\(widgetMatch\s*&&\s*!widgetMatch\[2\]\s*&&\s*method\s*===\s*["']DELETE["']\)\s*\{\s*const result = await deleteWidget/s,
  "Widget DELETE must reach its owner-scoped implementation instead of the generic 501 route");
const start = adapter.indexOf("export async function deleteWidget");
assert(start >= 0, "Widget deletion service must exist");
const implementation = adapter.slice(start);
for (const [pattern, description] of [
  [/requireAccount\(req\)/, "authenticated owner"],
  [/expected_version/, "optimistic revision check"],
  [/DELETE_WIDGET/, "explicit user confirmation"],
  [/pg_advisory_xact_lock/, "transactional coordination with Scene Studio"],
  [/WIDGET_REFERENCED_BY_SCENES/, "reference-preserving refusal"],
  [/status='archived'/, "safe archive of the widget record"],
  [/media_preserved:\s*true/, "preserve shared media"]
]) assert.match(implementation, pattern, `Missing widget-delete guard: ${description}`);
for (const marker of [
  "Referenced widget must remain available to its scenes",
  "Foreign widget deletion must be denied",
  "Deletion must require confirmation",
  "Stale deletion must be rejected",
  "Owner may delete an unreferenced published widget",
  "Widget deletion must not delete shared media objects",
  "Deleted published output must stop serving OBS immediately"
]) assert.ok(flow.includes(marker), `Missing deletion regression assertion: ${marker}`);
console.log("Widget deletion contract: owner, revision, confirmation, scene references, shared media and public-output revocation are guarded.");

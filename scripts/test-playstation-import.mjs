import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PLAYSTATION_IMPORT_FORMAT, mergedPlayStationGame, summarizePlayStationImport, validatePlayStationImport } from "../src/playstation-import.js";

const valid = {
  format: PLAYSTATION_IMPORT_FORMAT,
  source_label: "Autorisierter persönlicher Export",
  profile: { platform: "PS5", display_name: "Testkonto" },
  games: [
    { external_game_id: "game-1", title: "Racing", platform: "PS5", library_state: "owned", in_catalog: true,
      cover_url: "https://cdn.example.com/racing.webp", last_played_at: "2026-11-13T10:00:00Z",
      playtime_minutes: 120, trophy_count: 100, earned_trophy_count: 42, platinum_count: 1,
      progress_percent: 42.5, metrics_updated_at: "2026-11-13T11:00:00Z" },
    { external_game_id: "game-1", title: "Racing duplicate", platform: "PS5" },
    { title: "Second", platform: "PS4", library_state: "reported" }
  ]
};
const parsed = validatePlayStationImport(valid);
assert.equal(parsed.error, undefined);
assert.equal(parsed.games.length, 2);
assert.equal(parsed.duplicate_count, 1);
assert.equal(parsed.games[0].platform, "playstation_5");
assert.equal(parsed.games[0].identity_source, "manual_import");
assert.equal(parsed.games[0].metrics_source, "manual_import");

for (const [input, error] of [
  [{ ...valid, format: "other" }, "UNSUPPORTED_PLAYSTATION_IMPORT_FORMAT"],
  [{ ...valid, source_label: "" }, "PLAYSTATION_IMPORT_SOURCE_REQUIRED"],
  [{ ...valid, games: [{ title: "Unsafe", cover_url: "http://localhost/a" }] }, "INVALID_PLAYSTATION_IMPORT_GAME"],
  [{ ...valid, games: [{ title: "Bad", trophy_count: 2, earned_trophy_count: 3 }] }, "INVALID_PLAYSTATION_IMPORT_METRICS"],
  [{ ...valid, games: [{ title: "Bad", platform: "xbox" }] }, "INVALID_PLAYSTATION_IMPORT_PLATFORM"]
]) assert.equal(validatePlayStationImport(input).error, error);

const existing = [{ id: "existing", title: "Racing", platform: "playstation_5", external_game_id: "game-1", cover_url: "https://cdn.example.com/old.webp", in_catalog: true }];
const summary = summarizePlayStationImport(parsed, existing);
assert.equal(summary.total, 2);
assert.equal(summary.updates, 1);
assert.equal(summary.creates, 1);
const merged = mergedPlayStationGame(existing[0], parsed.games[0]);
assert.equal(merged.cover_url, "https://cdn.example.com/racing.webp");
const preserved = mergedPlayStationGame(existing[0], { ...parsed.games[0], cover_url: null, playtime_minutes: undefined });
assert.equal(preserved.cover_url, existing[0].cover_url);

const source = await readFile(new URL("../src/playstation.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const page = await readFile(new URL("../pages/playstation.html", import.meta.url), "utf8");
const browser = await readFile(new URL("../assets/js/playstation.js", import.meta.url), "utf8");
assert.match(source, /previewPlayStationImport/);
assert.match(source, /select id from accounts where id=\$1 for update/);
assert.match(source, /importPreviewToken/);
assert.match(source, /PLAYSTATION_IMPORT_PREVIEW_STALE/);
assert.match(server, /\/api\/creator\/playstation\/import\/preview/);
assert.match(server, /\/api\/creator\/playstation\/import/);
assert.match(server, /\/api\/creator\/playstation\/visibility/);
for (const id of ["psnImportFile", "psnImportPreview", "psnImportCommit", "psnImportStatus", "psnPublicVisibility", "psnVisibilityStatus"]) {
  assert.match(page, new RegExp(`id="${id}"`));
}
assert.match(browser, /cfs_playstation_export_v1|PLAYSTATION_IMPORT/);
assert.match(browser, /preview_token/);
assert.match(page, /keine Sony-Zugangsdaten/i);
console.log("PlayStation import: versioned format, validation, deduplication, protected merge and route/UI contracts passed.");

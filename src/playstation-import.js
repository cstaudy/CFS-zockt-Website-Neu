import { safePlayStationUrl } from "./playstation-validation.js";

export const PLAYSTATION_IMPORT_FORMAT = "cfs_playstation_export_v1";
const MAX_IMPORT_BYTES = 512 * 1024;
const MAX_GAMES = 500;
const platforms = new Map([
  ["ps4", "playstation_4"], ["ps5", "playstation_5"],
  ["playstation 4", "playstation_4"], ["playstation 4", "playstation_4"],
  ["playstation 5", "playstation_5"]
]);
const libraryStates = new Set(["reported", "owned", "subscription", "played", "unknown"]);

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const text = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const optionalText = (value, max) => value === undefined || value === null || (typeof value === "string" && value.length <= max);

function isoDate(value) {
  if (typeof value !== "string" || value.length > 40 || !Number.isFinite(Date.parse(value))) return false;
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
}

function normalizePlatform(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 40) return undefined;
  const normalized = platforms.get(value.trim().toLocaleLowerCase("de-DE"));
  return normalized || (value === "playstation_4" || value === "playstation_5" ? value : undefined);
}

function nonNegativeInteger(value, max) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function importGame(value) {
  if (!isObject(value) || !text(value.title, 160)) return { error: "INVALID_PLAYSTATION_IMPORT_GAME" };
  const platform = normalizePlatform(value.platform);
  if (platform === undefined) return { error: "INVALID_PLAYSTATION_IMPORT_PLATFORM" };
  if (!optionalText(value.external_game_id, 160) || !optionalText(value.cover_url, 500) ||
      !optionalText(value.metrics_source, 80) ||
      (value.last_played_at !== undefined && value.last_played_at !== null && !isoDate(value.last_played_at)) ||
      (value.metrics_updated_at !== undefined && value.metrics_updated_at !== null && !isoDate(value.metrics_updated_at)) ||
      (value.cover_url && !safePlayStationUrl(value.cover_url, 500))) {
    return { error: "INVALID_PLAYSTATION_IMPORT_GAME" };
  }
  const numericFields = [
    ["playtime_minutes", 10_000_000], ["trophy_count", 20_000],
    ["earned_trophy_count", 20_000], ["platinum_count", 5_000]
  ];
  for (const [field, max] of numericFields) {
    if (value[field] !== undefined && value[field] !== null && !nonNegativeInteger(value[field], max)) {
      return { error: "INVALID_PLAYSTATION_IMPORT_METRICS" };
    }
  }
  if (value.trophy_count !== undefined && value.trophy_count !== null &&
      value.earned_trophy_count !== undefined && value.earned_trophy_count !== null &&
      value.earned_trophy_count > value.trophy_count) {
    return { error: "INVALID_PLAYSTATION_IMPORT_METRICS" };
  }
  if (value.progress_percent !== undefined && value.progress_percent !== null &&
      (typeof value.progress_percent !== "number" || !Number.isFinite(value.progress_percent) ||
       value.progress_percent < 0 || value.progress_percent > 100)) {
    return { error: "INVALID_PLAYSTATION_IMPORT_METRICS" };
  }
  if (value.library_state !== undefined && (!text(value.library_state, 20) || !libraryStates.has(value.library_state))) {
    return { error: "INVALID_PLAYSTATION_IMPORT_LIBRARY_STATE" };
  }
  if (value.in_catalog !== undefined && typeof value.in_catalog !== "boolean") {
    return { error: "INVALID_PLAYSTATION_IMPORT_GAME" };
  }
  const externalGameId = value.external_game_id?.trim() || null;
  const coverUrl = value.cover_url ? safePlayStationUrl(value.cover_url, 500) : null;
  return {
    title: value.title.trim(),
    platform,
    external_game_id: externalGameId,
    identity_source: "manual_import",
    library_state: value.library_state || "reported",
    cover_url: coverUrl,
    last_played_at: value.last_played_at || null,
    in_catalog: value.in_catalog !== false,
    playtime_minutes: value.playtime_minutes,
    trophy_count: value.trophy_count,
    earned_trophy_count: value.earned_trophy_count,
    platinum_count: value.platinum_count,
    progress_percent: value.progress_percent,
    metrics_source: value.metrics_source?.trim() || "manual_import",
    metrics_updated_at: value.metrics_updated_at || null
  };
}

function gameKey(game) {
  return game.external_game_id
    ? `id:${game.external_game_id.toLocaleLowerCase("en-US")}`
    : `title:${game.title.toLocaleLowerCase("de-DE")}\u0000${game.platform || ""}`;
}

export function validatePlayStationImport(body) {
  if (!isObject(body)) return { error: "INVALID_PLAYSTATION_IMPORT", status: 400 };
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_IMPORT_BYTES)
    return { error: "PLAYSTATION_IMPORT_TOO_LARGE", status: 413 };
  if (body.format !== PLAYSTATION_IMPORT_FORMAT)
    return { error: "UNSUPPORTED_PLAYSTATION_IMPORT_FORMAT", status: 400 };
  if (!text(body.source_label, 120)) return { error: "PLAYSTATION_IMPORT_SOURCE_REQUIRED", status: 400 };
  if (!Array.isArray(body.games) || body.games.length > MAX_GAMES)
    return { error: "INVALID_PLAYSTATION_IMPORT_GAMES", status: 400 };
  if (body.profile !== undefined && !isObject(body.profile))
    return { error: "INVALID_PLAYSTATION_IMPORT_PROFILE", status: 400 };
  const profile = body.profile || {};
  if (!optionalText(profile.display_name, 120) || normalizePlatform(profile.platform) === undefined)
    return { error: "INVALID_PLAYSTATION_IMPORT_PROFILE", status: 400 };

  const games = new Map();
  for (const rawGame of body.games) {
    const game = importGame(rawGame);
    if (game.error) return { error: game.error, status: 400 };
    const key = gameKey(game);
    const previous = games.get(key);
    games.set(key, previous ? { ...mergedPlayStationGame(previous, game), title: previous.title } : game);
  }
  return {
    format: PLAYSTATION_IMPORT_FORMAT,
    source_label: body.source_label.trim(),
    profile: {
      display_name: profile.display_name?.trim() || null,
      platform: normalizePlatform(profile.platform)
    },
    games: [...games.values()],
    duplicate_count: body.games.length - games.size
  };
}

function rowKey(row) {
  return row?.external_game_id
    ? `id:${String(row.external_game_id).toLocaleLowerCase("en-US")}`
    : `title:${String(row?.title || "").toLocaleLowerCase("de-DE")}\u0000${row?.platform || ""}`;
}

export function summarizePlayStationImport(input, existingRows = []) {
  if (!input || !Array.isArray(input.games) || !Array.isArray(existingRows)) throw new Error("INVALID_PLAYSTATION_IMPORT");
  const byIdentity = new Map(existingRows.map(row => [rowKey(row), row]));
  const byTitle = new Map(existingRows.map(row => [
    `title:${String(row?.title || "").toLocaleLowerCase("de-DE")}\u0000${row?.platform || ""}`, row
  ]));
  const operations = input.games.map(game => {
    const existing = byIdentity.get(rowKey(game)) || byTitle.get(rowKey(game));
    return { action: existing ? "update" : "create", existing: existing || null, game };
  });
  return {
    format: input.format,
    source_label: input.source_label,
    duplicate_count: input.duplicate_count,
    total: operations.length,
    creates: operations.filter(operation => operation.action === "create").length,
    updates: operations.filter(operation => operation.action === "update").length,
    operations
  };
}

export function mergedPlayStationGame(existing, game) {
  if (!existing) return game;
  const merged = { ...existing, ...game };
  for (const field of ["cover_url", "last_played_at", "playtime_minutes", "trophy_count",
    "earned_trophy_count", "platinum_count", "progress_percent", "metrics_updated_at"]) {
    if (game[field] === undefined || game[field] === null || game[field] === "") merged[field] = existing[field] ?? null;
  }
  if (!own(game, "in_catalog")) merged.in_catalog = existing.in_catalog === true;
  return merged;
}

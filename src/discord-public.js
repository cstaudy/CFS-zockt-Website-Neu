import { ProviderHttpError, providerRequest } from "./provider-http.js";
import { normalizeDiscordWidget } from "./discord-contracts.js";

const DISCORD_WIDGET_TTL_MS = 30_000;
const DISCORD_WIDGET_MAX_BYTES = 128 * 1024;
let cache = { value: null, expiresAt: 0 };
let inFlight = null;

function guildId() {
  return String(process.env.DISCORD_GUILD_ID || "").trim();
}

export function discordPublicConfigured() {
  const enabled = String(process.env.DISCORD_WIDGET_ENABLED || "true").trim().toLowerCase();
  return /^\d{5,25}$/.test(guildId()) && ["true", "1", "yes"].includes(enabled);
}

function unavailable(status, last = null) {
  return {
    ok: true,
    available: false,
    provider_status: status,
    stale: Boolean(last),
    discord: {
      available: false,
      name: last?.discord?.name || null,
      members: null,
      online: last?.discord?.online ?? null,
      invite_url: last?.discord?.invite_url || null,
      source: "unavailable"
    },
    source: "discord_public_widget",
    message: "Discord-Statistik ist derzeit nicht bestätigt."
  };
}

function providerStatus(error) {
  if (error instanceof ProviderHttpError && error.code === "PROVIDER_RATE_LIMITED") return "PROVIDER NICHT ERREICHBAR";
  if (error instanceof ProviderHttpError && error.code === "PROVIDER_UNAUTHORIZED") return "WIDGET NICHT FREIGEGEBEN";
  return "PROVIDER NICHT ERREICHBAR";
}

async function fetchCommunity() {
  if (!discordPublicConfigured()) return unavailable("NICHT KONFIGURIERT");
  try {
    const response = await providerRequest({
      provider: "discord",
      endpoint: "widget",
      search: { guild_id: guildId() },
      maxBytes: DISCORD_WIDGET_MAX_BYTES
    });
    const widget = normalizeDiscordWidget(response.data);
    if (!widget) return unavailable("WIDGETDATEN UNGÜLTIG", cache.value);
    const value = {
      ok: true,
      available: true,
      provider_status: "VERIFIED",
      stale: false,
      discord: { available: true, ...widget },
      source: "discord_public_widget",
      last_success_at: new Date().toISOString(),
      message: "Nur öffentlich bestätigte Discord-Widgetdaten werden angezeigt."
    };
    cache = { value, expiresAt: Date.now() + DISCORD_WIDGET_TTL_MS };
    return value;
  } catch (error) {
    return unavailable(providerStatus(error), cache.value);
  }
}

export async function publicDiscordCommunity() {
  if (cache.value && cache.expiresAt > Date.now()) return cache.value;
  if (inFlight) return inFlight;
  inFlight = fetchCommunity().finally(() => { inFlight = null; });
  return inFlight;
}

export function clearDiscordPublicCache() {
  cache = { value: null, expiresAt: 0 };
  inFlight = null;
}

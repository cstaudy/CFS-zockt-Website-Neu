const CFS_AI_NAVIGATION_ACTIONS = Object.freeze({
  start: { label: "Startseite", href: "/" },
  dashboard: { label: "Dashboard", href: "/pages/dashboard.html" },
  "creator dashboard": { label: "Dashboard", href: "/pages/dashboard.html" },
  "creator-suite": { label: "Creator Suite", href: "/pages/creator-suite.html" },
  "creator suite": { label: "Creator Suite", href: "/pages/creator-suite.html" },
  "grundsetup": { label: "Grundsetup", href: "/pages/setup.html" },
  setup: { label: "Grundsetup", href: "/pages/setup.html" },
  settings: { label: "Einstellungen", href: "/pages/settings.html" },
  einstellungen: { label: "Einstellungen", href: "/pages/settings.html" },
  security: { label: "Sicherheit", href: "/pages/security.html" },
  sicherheit: { label: "Sicherheit", href: "/pages/security.html" },
  "account security": { label: "Account-Sicherheit", href: "/pages/account.html#account-security" },
  "account-sicherheit": { label: "Account-Sicherheit", href: "/pages/account.html#account-security" },
  "account sicherheit": { label: "Account-Sicherheit", href: "/pages/account.html#account-security" },
  plans: { label: "Pläne", href: "/pages/plans.html" },
  plaene: { label: "Pläne", href: "/pages/plans.html" },
  shop: { label: "Vorlagen & Shop", href: "/pages/shop.html" },
  games: { label: "Games", href: "/pages/games.html" },
  tiktok: { label: "TikTok", href: "/pages/tiktok.html" },
  launcher: { label: "Launcher", href: "/pages/launcher.html" },
  "geraet verbinden": { label: "Gerät verbinden", href: "/pages/launcher-connect.html" },
  "obs setup": { label: "OBS Setup", href: "/pages/obs-setup.html" },
  "audio studio": { label: "Audio Studio", href: "/pages/audio-studio.html" },
  "stream studio": { label: "Stream Studio", href: "/pages/stream-studio.html" },
  "cut studio": { label: "Cut Studio", href: "/pages/cut-studio.html" },
  "widget studio": { label: "Widget Studio", href: "/pages/widget-studio.html" },
  "scene studio": { label: "Scene Studio", href: "/pages/scene-studio.html" },
  "stream maker": { label: "Stream Maker", href: "/pages/stream-maker.html" },
  "content center": { label: "Content Center", href: "/pages/creator-suite.html" },
  analytics: { label: "Analytics", href: "/pages/dashboard.html" },
  medienbibliothek: { label: "Medienbibliothek", href: "/pages/creator-suite.html" },
  "media library": { label: "Medienbibliothek", href: "/pages/creator-suite.html" },
  integrations: { label: "Integrationen", href: "/pages/integrations.html" },
  integrationen: { label: "Integrationen", href: "/pages/integrations.html" },
  account: { label: "Account", href: "/pages/account.html" },
  support: { label: "Support", href: "/pages/support.html" },
  hilfecenter: { label: "Hilfe-Center", href: "/pages/support.html" },
  "help center": { label: "Hilfe-Center", href: "/pages/support.html" },
  "system status": { label: "Systemstatus", href: "/pages/technical-status.html" },
  systemstatus: { label: "Systemstatus", href: "/pages/technical-status.html" },
  tickets: { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" },
  "support tickets": { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" },
  supporttickets: { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" },
  "offene tickets": { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" },
  "support inbox": { label: "Supporttickets (Admin)", href: "/pages/admin-creators.html#adminSupportPanel" }
});

const CFS_AI_MUSIC_COMMANDS = Object.freeze([
  { action: "resume", pattern: /^(?:musik\s+)?(?:fortsetzen|weiter|resume|continue)(?:\s+(?:the\s+)?(?:musik|music|wiedergabe|playback))?$/u },
  { action: "pause", pattern: /^(?:musik\s+)?(?:pausieren|pausiere|pause|anhalten|halte\s+an|halt)(?:\s+(?:(?:die|the)\s+)?(?:musik|music|wiedergabe|playback))?$/u },
  { action: "stop", pattern: /^(?:musik\s+)?(?:stoppen|stoppe|stop)(?:\s+(?:(?:die|the)\s+)?(?:musik|music|wiedergabe|playback))?$/u },
  { action: "next", pattern: /^(?:(?:musik|titel|track)\s+)?(?:nächster|nächsten|naechster|naechsten|next)(?:\s+(?:titel|track))?$|^spiele?\s+(?:den\s+)?(?:nächsten|naechsten)\s+(?:titel|track)$/u },
  { action: "previous", pattern: /^(?:(?:musik|titel|track)\s+)?(?:vorheriger|vorherigen|vorige|zurück|zurueck|previous)(?:\s+(?:titel|track))?$|^spiele?\s+(?:den\s+)?(?:vorherigen|vorheriger)\s+(?:titel|track)$/u },
  { action: "shuffle", pattern: /^(?:musik\s+)?(?:zufall|shuffle)(?:\s+(?:an|aus|aktivieren|deaktivieren))?$/u },
  { action: "repeat", pattern: /^(?:musik\s+)?(?:wiederholen|repeat)(?:\s+(?:an|aus|aktivieren|deaktivieren))?$/u }
]);

function normalizeCfsAiCommand(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase("de-DE")
    .replace(/ä/gu, "ae")
    .replace(/ö/gu, "oe")
    .replace(/ü/gu, "ue")
    .replace(/ß/gu, "ss")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[\u2018\u2019']/gu, "")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/[.!?]+$/u, "");
}

export function interpretCfsAiCommand(input) {
  if (typeof input !== "string") return null;
  const command = normalizeCfsAiCommand(input)
    .replace(/^cfs\s+ai\s*[, ]\s*/u, "");
  if (!command || command.length > 240) return null;

  if (/^(?:status|systemstatus|system\s+status|website\s+status|(?:pruefe|check)\s+(?:den\s+)?(?:system\s+|system)?status|status\s+pruefen)$/u.test(command)) {
    return { type: "status", action: "read_public_status" };
  }

  const directPage = CFS_AI_NAVIGATION_ACTIONS[command];
  if (directPage) return { type: "navigate", target: { ...directPage } };

  const navigationMatch = command.match(/^(?:cfs\s+ai\s*[, ]\s*)?(?:oeffne|offne|open|zeige(?:\s+mir)?|gehe\s+zu|geh\s+zu|go\s+to|wechsel\s+zu|navigiere\s+zu)\s+(.+)$/u);
  if (navigationMatch) {
    const targetName = navigationMatch[1].replace(/^(?:meine|mein|den|das|die|the)\s+/u, "").trim();
    const target = CFS_AI_NAVIGATION_ACTIONS[targetName];
    if (target) return { type: "navigate", target: { ...target } };
  }

  if (/^(?:spiele|spiel|play)\s+(?:(?:meine|my)\s+)?(?:gaming-)?(?:musik|music)$/u.test(command) || /^(?:spiele|spiel|play)\s+(?:meine|my)\s+playlist$/u.test(command)) {
    return { type: "music", action: "play" };
  }
  if (/^(?:oeffne|offne|open|zeige(?:\s+mir)?)\s+(?:(?:meine|my)\s+)?playlist$/u.test(command)) {
    return { type: "music", action: "open_playlist" };
  }

  const volumeMatch = command.match(/^(?:cfs\s+ai\s*[, ]\s*)?(?:stelle|setz|set)\s+(?:die\s+)?(?:(?:musik-?)?lautstaerke|volume)\s+(?:auf\s+)?(\d{1,3})(?:\s*(?:prozent|percent|%))?$/u);
  if (volumeMatch) {
    const volume = Number(volumeMatch[1]);
    if (volume < 0 || volume > 100) return { type: "invalid", reason: "volume_out_of_range" };
    return { type: "music", action: "set_volume", value: volume };
  }

  for (const entry of CFS_AI_MUSIC_COMMANDS) {
    if (entry.pattern.test(command)) return { type: "music", action: entry.action };
  }

  return null;
}

export const cfsAiNavigationCatalog = CFS_AI_NAVIGATION_ACTIONS;

const CFS_GUIDE_KNOWLEDGE = Object.freeze([
  {
    id: "maker-troubleshoot",
    keys: ["funktioniert nicht", "nicht sichtbar", "kein bild", "widget erscheint nicht", "fehler", "problem"],
    answer: "Prüfe zuerst Speicherung und Vorschau, dann die Browser-Quelle in OBS. Im Aufgabenmenü findest du den Ablauf „Mein Widget erscheint nicht“. Nenne dem Support die Fehlermeldung, aber keine privaten Ausgabe-URLs.",
    source: "/pages/stream-maker.html",
    actions: [["Widget-Fehlersuche", "/pages/stream-maker.html?guide=help", "primary"], ["Support", "/pages/support.html", ""]]
  },
  {
    id: "cut-workflow",
    keys: ["cut", "clip", "schneiden", "video export"],
    answer: "Cut verwaltet Projekte und Schnittzeiten auf der Website. Die Videodatei und FFmpeg-Verarbeitung laufen lokal im verbundenen Launcher. Der geführte Clip-Ablauf zeigt die Schritte.",
    source: "/pages/cut-studio.html",
    actions: [["Clip-Ablauf", "/pages/cut-studio.html?guide=cut", "primary"], ["Launcher", "/pages/launcher.html", ""]]
  },
  {
    id: "audio-status",
    keys: ["audio", "soundboard", "voice chain"],
    answer: "Die Audio-Seite speichert Presets. Soundboard und Voice Chain sind dort als geplant gekennzeichnet. Die Seite zeigt den aktuellen Funktionsstand.",
    source: "/pages/audio-studio.html",
    actions: [["Audio Studio", "/pages/audio-studio.html", "primary"]]
  },
  {
    id: "games-preview",
    keys: ["games", "spiel", "boss", "quiz"],
    answer: "Öffne Games und prüfe das gewählte Modul in der Vorschau. Ein Eintrag im Katalog allein bedeutet nicht, dass jedes Spiel vollständig ausgearbeitet ist.",
    source: "/pages/games.html",
    actions: [["Games öffnen", "/pages/games.html", "primary"]]
  },
  {
    id: "cfs-ai-admin",
    keys: ["cfs ai", "ki", "ollama"],
    answer: "CFS AI ist eine Admin-Anbindung an einen separaten Dienst. Die Verfügbarkeit hängt von dessen Konfiguration ab. Der CFS Guide beantwortet lokale Hilfethemen unabhängig davon.",
    source: "/pages/cfs-ai.html",
    actions: [["CFS AI Admin", "/pages/cfs-ai.html", ""], ["Support", "/pages/support.html", ""]]
  },
  {
    id: "maker-create",
    keys: ["maker", "bild widget", "datei hochladen", "drag", "timer", "zähler", "zaehler"],
    answer: "Lade PNG, JPG oder WebP im Maker hoch. Wähle ein Element, positioniere Text oder Zahlen und prüfe die Vorschau. Timer, Zähler und Alerts werden manuell gesteuert.",
    source: "/pages/stream-maker.html",
    actions: [["Bild-zu-Widget-Ablauf", "/pages/stream-maker.html?guide=maker", "primary"]]
  },
  {
    id: "shop-template",
    keys: ["shop", "vorlage", "bundle"],
    answer: "Wähle eine Maker-Vorlage im Shop und öffne sie als eigene Kopie. Anpassungen verändern das Original nicht. Bestehende Shop-Produkte haben ihren eigenen Import-Ablauf.",
    source: "/pages/shop.html",
    actions: [["Vorlagen öffnen", "/pages/shop.html?guide=shop", "primary"]]
  },
  {
    id: "obs-browser-source",
    keys: ["obs", "browser quelle", "browser-quelle"],
    answer: "Speichere dein Maker-Bundle und kopiere die OBS-Quelle des gewünschten Elements. Füge sie in OBS als Browser-Quelle mit den angezeigten Pixelmaßen hinzu. Ein Alert erscheint erst nach dem Auslösen.",
    source: "/pages/stream-maker.html",
    actions: [["OBS-Ausgabe prüfen", "/pages/stream-maker.html?guide=help", "primary"]]
  },
  {
    id: "getting-started",
    keys: ["start", "anfang", "beginnen", "loslegen", "erste schritte", "neu anfangen", "bin neu hier"],
    answer: "Für den Start: E-Mail bestätigen, Account mit Passkey oder 2FA absichern, Grundsetup speichern und ein erstes Widget anlegen.",
    source: "/pages/setup.html",
    actions: [["Dashboard öffnen", "/pages/dashboard.html", "primary"], ["Grundsetup", "/pages/setup.html", ""]]
  },
  {
    id: "passkeys",
    keys: ["passkey", "webauthn", "windows hello", "sicherheitsschlüssel"],
    answer: "Öffne Account → Sicherheit → Passkeys und füge dort einen Passkey hinzu. Das Konto verlangt beim Hinzufügen eine erneute Anmeldung.",
    source: "/pages/account.html",
    actions: [["Passkeys öffnen", "/pages/account.html#account-security", "primary"]]
  },
  {
    id: "two-factor-authentication",
    keys: ["2fa", "totp", "authenticator", "recovery code", "recovery-code"],
    answer: "Unter Account → Sicherheit kannst du eine Authenticator-App einrichten. Recovery-Codes sind Einmalcodes und sollten sicher außerhalb des Browsers gespeichert werden.",
    source: "/pages/account.html",
    actions: [["2FA öffnen", "/pages/account.html#account-security", "primary"]]
  },
  {
    id: "first-widget",
    keys: ["widget", "follower goal", "overlay"],
    answer: "Für ein erstes Widget brauchst du TikTok nicht. Erstelle im Widget Studio ein einfaches Widget und prüfe zuerst die Vorschau.",
    source: "/pages/widget-studio.html",
    actions: [["Widget Studio", "/pages/widget-studio.html", "primary"]]
  },
  {
    id: "tiktok-optional",
    keys: ["tiktok", "oauth", "live"],
    answer: "TikTok ist optional für den Grundstart. Verbinde es erst, wenn Account, Sicherheit und dein erstes Widget eingerichtet sind.",
    source: "/pages/tiktok.html",
    actions: [["TikTok öffnen", "/pages/tiktok.html", "primary"], ["Integrationen", "/pages/integrations.html", ""]]
  },
  {
    id: "launcher-purpose",
    keys: ["launcher", "desktop", "gerät", "device"],
    answer: "Der CFS Launcher verbindet Desktop-Funktionen mit deinem Account. Für normale Website- und Widget-Funktionen musst du ihn nicht sofort installieren.",
    source: "/pages/launcher.html",
    actions: [["Launcher öffnen", "/pages/launcher.html", "primary"]]
  },
  {
    id: "stream-workflow",
    keys: ["stream", "szene", "scene"],
    answer: "Baue zuerst Widgets und Szenen. Danach kannst du im Stream Studio Quellen und Ausgabe für deinen Workflow zusammenführen.",
    source: "/pages/stream-studio.html",
    actions: [["Stream Studio", "/pages/stream-studio.html", "primary"], ["Scene Studio", "/pages/scene-studio.html", ""]]
  },
  {
    id: "plans",
    keys: ["plan", "free", "creator", "pro", "preis", "kosten"],
    answer: "Du kannst mit FREE starten. CREATOR und PRO schalten zusätzliche Module frei. Prüfe auf der Planseite, welche Funktionen enthalten sind, bevor du wechselst.",
    source: "/pages/plans.html",
    actions: [["Pläne ansehen", "/pages/plans.html", "primary"]]
  },
  {
    id: "email-verification",
    keys: ["email", "e-mail", "bestätigen", "verifizierung", "verification"],
    answer: "Fordere auf der Bestätigungsseite einen Link an, prüfe auch Spam/Junk und öffne den neuesten Link. Nach erfolgreicher Bestätigung kannst du dich anmelden.",
    source: "/pages/verify-email.html",
    actions: [["E-Mail bestätigen", "/pages/verify-email.html", "primary"]]
  },
  {
    id: "password-recovery",
    keys: ["passwort", "password", "vergessen", "recovery"],
    answer: "Nutze für ein vergessenes Passwort ausschließlich den offiziellen Recovery-Ablauf. Recovery-Links laufen ab und sollten nicht weitergegeben werden.",
    source: "/pages/forgot-password.html",
    actions: [["Passwort-Recovery", "/pages/forgot-password.html", "primary"]]
  },
  {
    id: "help-center",
    keys: ["hilfe-center", "hilfecenter", "hilfe center", "warum"],
    answer: "Im integrierten Hilfe-Center findest du kurze Erklärungen zu den wichtigsten Funktionen und sichere nächste Schritte.",
    source: "/pages/support.html",
    actions: [["Hilfe-Center öffnen", "help:start", "primary"], ["Support", "/pages/support.html", ""]]
  },
  {
    id: "support-troubleshooting",
    keys: ["support", "hilfe", "problem", "fehler", "funktioniert nicht"],
    answer: "Prüfe zuerst die sichtbare Fehlermeldung und den Status der betroffenen Funktion. Für technische Probleme kannst du danach den Support-Bereich öffnen. Sende keine Passwörter oder Tokens.",
    source: "/pages/support.html",
    actions: [["Support öffnen", "/pages/support.html", "primary"], ["Systemstatus", "/api/public/status", ""]]
  }
]);

function normalizeCfsGuideKnowledge(value) {
  return String(value ?? "")
    .toLocaleLowerCase("de-DE")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ß/gu, "ss")
    .replace(/[\u2018\u2019']/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

export function findCfsGuideKnowledge(query) {
  const normalized = normalizeCfsGuideKnowledge(query);
  if (!normalized || normalized.length > 240) return null;
  const queryWords = normalized.match(/[\p{Letter}\p{Number}]+/gu) || [];
  const includesPhrase = key => {
    const keyWords = normalizeCfsGuideKnowledge(key).match(/[\p{Letter}\p{Number}]+/gu) || [];
    if (!keyWords.length || keyWords.length > queryWords.length) return false;
    return queryWords.some((_, index) => keyWords.every((word, offset) => queryWords[index + offset] === word));
  };
  const entry = CFS_GUIDE_KNOWLEDGE.find(item =>
    item.keys.some(includesPhrase)
  );
  if (!entry) return null;
  return {
    id: entry.id,
    answer: entry.answer,
    source: entry.source,
    actions: entry.actions.map(action => [...action])
  };
}

export const cfsGuideKnowledgeCatalog = CFS_GUIDE_KNOWLEDGE;

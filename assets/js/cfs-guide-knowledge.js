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
    answer: "Der lokale Musikplayer spielt eigene Audiodateien in einem separaten Fenster ab und speichert Playlists nur in diesem Browser. Der Sample-Editor bearbeitet Audiodateien lokal. Live-Mixer, Soundboard und Voice Chain bleiben getrennte, noch nicht verfügbare Funktionen.",
    source: "/pages/audio-studio.html",
    actions: [["Musikplayer öffnen", "/pages/music-player.html", "primary"], ["Audio Studio", "/pages/audio-studio.html", ""]]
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
    helpTopic: "start",
    keys: ["start", "anfang", "beginnen", "loslegen", "erste schritte", "neu anfangen", "bin neu hier"],
    answer: "Für den Start: E-Mail bestätigen, Account mit Passkey oder 2FA absichern, Grundsetup speichern und ein erstes Widget anlegen.",
    source: "/pages/setup.html",
    actions: [["Dashboard öffnen", "/pages/dashboard.html", "primary"], ["Grundsetup", "/pages/setup.html", ""]]
  },
  {
    id: "account-security",
    helpTopic: "passkey",
    keys: ["account absichern", "account sicherheit", "sicherheitseinstellungen", "konto schützen"],
    answer: "Öffne die Account-Sicherheit, prüfe Passkeys und 2FA und widerrufe unbekannte Sitzungen. Gib Passwörter oder Recovery-Codes nicht im Guide oder Support ein.",
    source: "/pages/account.html",
    actions: [["Account-Sicherheit öffnen", "/pages/account.html#account-security", "primary"], ["Sitzungen prüfen", "/pages/account.html#account-sessions", ""]]
  },
  {
    id: "passkeys",
    helpTopic: "passkey",
    keys: ["passkey", "webauthn", "windows hello", "sicherheitsschlüssel"],
    answer: "Öffne Account → Sicherheit → Passkeys und füge dort einen Passkey hinzu. Das Konto verlangt beim Hinzufügen eine erneute Anmeldung.",
    source: "/pages/account.html",
    actions: [["Passkeys öffnen", "/pages/account.html#account-security", "primary"]]
  },
  {
    id: "two-factor-authentication",
    helpTopic: "mfa",
    keys: ["2fa", "totp", "authenticator", "recovery code", "recovery-code"],
    answer: "Unter Account → Sicherheit kannst du eine Authenticator-App einrichten. Recovery-Codes sind Einmalcodes und sollten sicher außerhalb des Browsers gespeichert werden.",
    source: "/pages/account.html",
    actions: [["2FA öffnen", "/pages/account.html#account-security", "primary"]]
  },
  {
    id: "first-widget",
    helpTopic: "widgets",
    keys: ["widget", "follower goal", "overlay"],
    answer: "Für ein erstes Widget brauchst du TikTok nicht. Erstelle im Widget Studio ein einfaches Widget und prüfe zuerst die Vorschau.",
    source: "/pages/widget-studio.html",
    actions: [["Widget Studio", "/pages/widget-studio.html", "primary"]]
  },
  {
    id: "integration-workflow",
    helpTopic: "integrations",
    keys: ["integrationen", "integration verbinden", "anbieter verbinden", "externe dienste", "oauth verbindung"],
    answer: "Verbinde nur die Dienste, die du verwendest. Prüfe Status und Berechtigungen, teste die Verbindung und trenne nicht mehr benötigte Dienste wieder.",
    source: "/pages/integrations.html",
    actions: [["Integrationen öffnen", "/pages/integrations.html", "primary"]]
  },
  {
    id: "tiktok-optional",
    helpTopic: "tiktok",
    keys: ["tiktok", "oauth", "live"],
    answer: "TikTok ist optional für den Grundstart. Verbinde es erst, wenn Account, Sicherheit und dein erstes Widget eingerichtet sind.",
    source: "/pages/tiktok.html",
    actions: [["TikTok öffnen", "/pages/tiktok.html", "primary"], ["Integrationen", "/pages/integrations.html", ""]]
  },
  {
    id: "launcher-purpose",
    helpTopic: "launcher",
    keys: ["launcher", "desktop", "gerät", "device"],
    answer: "Der CFS Launcher verbindet Desktop-Funktionen mit deinem Account. Für normale Website- und Widget-Funktionen musst du ihn nicht sofort installieren.",
    source: "/pages/launcher.html",
    actions: [["Launcher öffnen", "/pages/launcher.html", "primary"]]
  },
  {
    id: "stream-workflow",
    helpTopic: "stream",
    keys: ["stream", "szene", "scene"],
    answer: "Baue zuerst Widgets und Szenen. Danach kannst du im Stream Studio Quellen und Ausgabe für deinen Workflow zusammenführen.",
    source: "/pages/stream-studio.html",
    actions: [["Stream Studio", "/pages/stream-studio.html", "primary"], ["Scene Studio", "/pages/scene-studio.html", ""]]
  },
  {
    id: "plans",
    helpTopic: "plans",
    keys: ["plan", "free", "creator", "pro", "preis", "kosten"],
    answer: "Du kannst mit FREE starten. CREATOR und PRO schalten zusätzliche Module frei. Prüfe auf der Planseite, welche Funktionen enthalten sind, bevor du wechselst.",
    source: "/pages/plans.html",
    actions: [["Pläne ansehen", "/pages/plans.html", "primary"]]
  },
  {
    id: "email-verification",
    helpTopic: "email",
    keys: ["email", "e-mail", "bestätigen", "verifizierung", "verification"],
    answer: "Fordere auf der Bestätigungsseite einen Link an, prüfe auch Spam/Junk und öffne den neuesten Link. Nach erfolgreicher Bestätigung kannst du dich anmelden.",
    source: "/pages/verify-email.html",
    actions: [["E-Mail bestätigen", "/pages/verify-email.html", "primary"]]
  },
  {
    id: "password-recovery",
    helpTopic: "password",
    keys: ["passwort", "password", "vergessen", "recovery"],
    answer: "Nutze für ein vergessenes Passwort ausschließlich den offiziellen Recovery-Ablauf. Recovery-Links laufen ab und sollten nicht weitergegeben werden.",
    source: "/pages/forgot-password.html",
    actions: [["Passwort-Recovery", "/pages/forgot-password.html", "primary"]]
  },
  {
    id: "active-sessions",
    helpTopic: "sessions",
    keys: ["aktive sitzungen", "sitzungen", "sessions", "unbekannte sitzung"],
    answer: "Prüfe deine aktiven Login-Sitzungen im Account. Widerrufe unbekannte oder alte Sitzungen; ändere bei Verdacht zusätzlich dein Passwort und prüfe Passkey oder 2FA.",
    source: "/pages/account.html",
    actions: [["Sitzungen öffnen", "/pages/account.html#account-sessions", "primary"]]
  },
  {
    id: "data-export",
    helpTopic: "export",
    keys: ["datenexport", "daten exportieren", "meine daten herunterladen"],
    answer: "Der Account-Export enthält accountbezogene Daten, aber keine Passwörter, Passwort-Hashes oder geheimen Schlüssel. Speichere die Exportdatei lokal sicher.",
    source: "/pages/account.html",
    actions: [["Datenexport öffnen", "/pages/account.html#account-advanced", "primary"]]
  },
  {
    id: "delete-account",
    helpTopic: "delete",
    keys: ["konto löschen", "account löschen", "konto dauerhaft löschen", "account dauerhaft löschen"],
    answer: "Die Kontolöschung ist endgültig. Prüfe verbundene Dienste und erstelle bei Bedarf vorher einen Datenexport. Der Guide führt die Löschung nicht selbst aus.",
    source: "/pages/account.html",
    actions: [["Account-Verwaltung öffnen", "/pages/account.html#account-advanced", "primary"]]
  },
  {
    id: "device-link",
    helpTopic: "device",
    keys: ["gerät verbinden", "geraet verbinden", "device code", "gerätecode", "launcher code"],
    answer: "Der Gerätecode gilt nur für die aktuelle Verbindung. Teile ihn nicht öffentlich und prüfe Gerätename sowie Account, bevor du bestätigst.",
    source: "/pages/launcher-connect.html",
    actions: [["Gerät verbinden", "/pages/launcher-connect.html", "primary"]]
  },
  {
    id: "creator-setup",
    helpTopic: "setup",
    keys: ["grundsetup", "creator setup", "theme einstellen", "start workflow"],
    answer: "Im Grundsetup legst du Theme, bevorzugte Widgets und deinen Start-Workflow fest. Feintuning kannst du später vornehmen.",
    source: "/pages/setup.html",
    actions: [["Grundsetup öffnen", "/pages/setup.html", "primary"], ["Dashboard", "/pages/dashboard.html", ""]]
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
  const topic = entry.helpTopic ? globalThis.CFSHelpV6?.getTopic?.(entry.helpTopic) : null;
  return {
    id: entry.id,
    answer: topic ? [topic.text, ...topic.steps].join(" ") : entry.answer,
    source: entry.source,
    actions: (topic?.actions?.length ? topic.actions : entry.actions).map(action => [...action])
  };
}

export const cfsGuideKnowledgeCatalog = CFS_GUIDE_KNOWLEDGE;

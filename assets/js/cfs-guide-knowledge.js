const CFS_GUIDE_KNOWLEDGE = Object.freeze([
  {
    id: "maker-troubleshoot",
    keys: ["nicht sichtbar", "kein bild", "widget erscheint nicht"],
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
    keys: ["widget erstellen", "bild widget", "datei hochladen", "drag", "timer", "zähler", "zaehler"],
    answer: "Lade PNG, JPG oder WebP im Maker hoch. Wähle ein Element, positioniere Text oder Zahlen und prüfe die Vorschau. Timer, Zähler und Alerts werden manuell gesteuert.",
    source: "/pages/stream-maker.html",
    actions: [["Bild-zu-Widget-Ablauf", "/pages/stream-maker.html?guide=maker", "primary"]]
  },
  {
    id: "shop-template",
    keys: ["shop vorlage", "vorlage", "shop bundle"],
    answer: "Wähle eine Maker-Vorlage im Shop und öffne sie als eigene Kopie. Anpassungen verändern das Original nicht. Bestehende Shop-Produkte haben ihren eigenen Import-Ablauf.",
    source: "/pages/shop.html",
    actions: [["Vorlagen öffnen", "/pages/shop.html?guide=shop", "primary"]]
  },
  {
    id: "obs-browser-source",
    keys: ["obs browserquelle", "browser quelle", "browser-quelle"],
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
    keys: ["erstes widget", "widget anlegen", "follower goal", "overlay"],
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
    keys: ["tiktok", "oauth", "tiktok live"],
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
    keys: ["stream ablauf", "stream szene", "live szene"],
    answer: "Baue zuerst Widgets und Szenen. Danach kannst du im Stream Studio Quellen und Ausgabe für deinen Workflow zusammenführen.",
    source: "/pages/stream-studio.html",
    actions: [["Stream Studio", "/pages/stream-studio.html", "primary"], ["Scene Studio", "/pages/scene-studio.html", ""]]
  },
  {
    id: "plans",
    helpTopic: "plans",
    keys: ["plan", "free", "creator plan", "pro", "preis", "kosten"],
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
    id: "creator-dashboard",
    keys: ["creator dashboard", "dashboard übersicht", "workspace start"],
    answer: "Das Dashboard bündelt deinen Creator-Workspace, bestätigte Kanalhinweise und Schnellzugriffe. Der Vier-Schritte-Weg führt von Widget über Szene und OBS-Prüfung zur Stream-Studio-Vorschau. Er veröffentlicht nichts und startet keinen Livestream.",
    source: "/pages/dashboard.html",
    actions: [["Dashboard öffnen", "/pages/dashboard.html", "primary"], ["Creator Tools", "/pages/creator-suite.html", ""]]
  },
  {
    id: "creator-tools-index",
    keys: ["creator suite", "meine tools", "werkzeugübersicht"],
    answer: "Meine Tools ist der Einstieg zu den vorhandenen Creator-Werkzeugen. Widget Studio, Scene Studio, Universal Builder, Stream Maker, Cut Studio, Audio Studio, Games und weitere Bereiche bleiben eigenständige Funktionen mit eigenen Prüf- und Speicherabläufen.",
    source: "/pages/creator-suite.html",
    actions: [["Creator Suite öffnen", "/pages/creator-suite.html", "primary"]]
  },
  {
    id: "widget-studio-publication",
    keys: ["widget studio", "widget veröffentlichen", "widget entwurf"],
    answer: "Im Widget Studio legst du Widgets für TikTok LIVE, Twitch oder providerfreie OBS-Ausgaben an. Entwurf und veröffentlichte Ausgabe sind getrennt: Änderungen werden erst nach ausdrücklichem Veröffentlichen öffentlich. Öffentliche OBS-Ausgaben enthalten nur freigegebene Projektionen; private Kontodaten und Entwürfe gehören nicht hinein.",
    source: "/pages/widget-studio.html",
    actions: [["Widget Studio öffnen", "/pages/widget-studio.html", "primary"], ["OBS-Ausgabe einrichten", "/pages/obs-setup.html", ""]]
  },
  {
    id: "scene-studio-workflow",
    keys: ["scene studio", "szene gestalten", "scene entwerfen"],
    answer: "Das Scene Studio kombiniert eigene Widgets und Quellen zu einer Szene und bietet Vorschau sowie Layoutwerkzeuge. Speichern eines Entwurfs ist nicht dasselbe wie Veröffentlichung; nutze die Ausgabe- und OBS-Prüfung, bevor du eine Quelle öffentlich verwendest.",
    source: "/pages/scene-studio.html",
    actions: [["Scene Studio öffnen", "/pages/scene-studio.html", "primary"], ["OBS einrichten", "/pages/obs-setup.html", ""]]
  },
  {
    id: "universal-builder-workflow",
    keys: ["universal builder", "design bundle", "design editor"],
    answer: "Der Universal Builder führt durch Designwahl, Farben, Elemente und gespeicherte Entwürfe. Du kannst ein Bundle für OBS exportieren. Manuelle Countdown-, Ziel- und Tickerwerte bleiben Momentaufnahmen; sie sind keine Live-Providerdaten.",
    source: "/pages/universal-builder.html",
    actions: [["Universal Builder öffnen", "/pages/universal-builder.html", "primary"]]
  },
  {
    id: "stream-studio-preview",
    keys: ["stream studio", "program vorschau", "stream session"],
    answer: "Im Stream Studio kannst du Szenen vorbereiten, in Preview prüfen und bei entsprechender Einrichtung in Program übernehmen. Launcher, Provider, Audio und OBS haben getrennte Zustände. Ein geladenes Studio oder eine Vorschau bestätigt keinen echten Livestream.",
    source: "/pages/stream-studio.html",
    actions: [["Stream Studio öffnen", "/pages/stream-studio.html", "primary"], ["Technischen Status", "/pages/technical-status.html", ""]]
  },
  {
    id: "design-catalog",
    keys: ["design vorschau", "designkatalog", "496 farbvarianten"],
    answer: "Die Designvorschau zeigt 31 Designwelten mit jeweils 16 Farbvarianten. Öffentliche Vorschaubilder sind keine Zusage für vollständige Downloads, Shop-Verfügbarkeit oder Nutzungsrechte. Originalpakete bleiben getrennt, bis Download- und Rechteprüfung abgeschlossen sind.",
    source: "/pages/design-vorschau.html",
    actions: [["Designvorschau öffnen", "/pages/design-vorschau.html", "primary"], ["Creator Shop", "/pages/shop.html", ""]]
  },
  {
    id: "original-design-import",
    keys: ["originaldesign import", "originaldesign ebenen", "original design", "design ebenen"],
    answer: "Originaldesigns können im Builder als bearbeitbare Entwürfe übernommen werden, wenn der Zugriff dafür freigegeben ist. Die neue Builder-Darstellung führt keine alte HTML-Designengine aus. Der Import ist kein Beleg für einen öffentlichen Download oder eine Kaufberechtigung.",
    source: "/pages/original-design.html",
    actions: [["Originaldesign ansehen", "/pages/original-design.html", "primary"], ["Builder öffnen", "/pages/universal-builder.html", ""]]
  },
  {
    id: "stream-maker-workflow",
    keys: ["stream maker", "maker", "stream branding", "kamera rahmen"],
    answer: "Der Stream Maker erstellt aus integrierten Looks oder eigenen ausgewählten Bildern Designs, Kamera-Rahmen, Panels und Bundles. Private Uploads und Bundles bleiben accountgebunden. Eine öffentliche Ausgabe wird nur über die dafür vorgesehene Veröffentlichung erzeugt.",
    source: "/pages/stream-maker.html",
    actions: [["Stream Maker öffnen", "/pages/stream-maker.html", "primary"]]
  },
  {
    id: "creator-editor",
    keys: ["creator editor", "editor bearbeiten", "editor projekte"],
    answer: "Der Creator Editor öffnet vorhandene Creator-Projekte und ihre Bearbeitungsansichten. Prüfe den Bereich und den Speicherstatus in der Oberfläche; der Guide liest oder ändert keine privaten Projektdaten.",
    source: "/pages/editor.html",
    actions: [["Creator Editor öffnen", "/pages/editor.html", "primary"]]
  },
  {
    id: "playstation-overview",
    keys: ["playstation status", "psn sync", "playstation spiele"],
    answer: "Die PlayStation-Übersicht zeigt accountbezogene Launcher-Synchronisierung und verfügbare Spiel-/Clipdaten. Nur bestätigte, aktuelle Daten gelten als Aktivität; veraltete oder nicht verfügbare Zustände bleiben entsprechend markiert. Verbindungsdaten gehören nicht in den Guide.",
    source: "/pages/playstation.html",
    actions: [["PlayStation-Übersicht öffnen", "/pages/playstation.html", "primary"], ["Launcher-Verbindung", "/pages/launcher.html", ""]]
  },
  {
    id: "twitch-integration",
    keys: ["twitch verbinden", "twitch integration", "twitch status"],
    answer: "Twitch wird im Bereich Integrationen mit dem eigenen Creator-Konto verbunden. Status und Berechtigungen prüfst du dort; Tokens und Providerkontodaten werden nicht im Guide angezeigt. Eine Verbindung allein bestätigt weder LIVE-Status noch eine erfolgreiche Stream-Ausgabe.",
    source: "/pages/integrations.html",
    actions: [["Integrationen öffnen", "/pages/integrations.html", "primary"], ["Stream Studio öffnen", "/pages/stream-studio.html", ""]]
  },
  {
    id: "technical-status-details",
    keys: ["technischer status", "api status", "datenbank status"],
    answer: "Der öffentliche Status unterscheidet erreichbare Website und Datenbankbereitschaft. Bei einem eingeschränkten Zustand können Anmeldung und Creator-Speicherung betroffen sein. Der öffentliche Status enthält keine Verbindungszeichenfolgen oder internen Fehler; er ersetzt keine geschützte Admin- oder Integrationsprüfung.",
    source: "/pages/technical-status.html",
    actions: [["Technischen Status öffnen", "/pages/technical-status.html", "primary"]]
  },
  {
    id: "system-check-scope",
    keys: ["system check", "creator suite readiness", "readiness prüfen"],
    answer: "Der System Check zeigt die Website-Readiness für den Creator-Ablauf. Ein grüner Teilstatus bestätigt nicht automatisch Providerzugriff, lokale OBS-Installation, Upload-Persistenz oder Produktionsfreigabe. Folge den einzelnen angezeigten Prüfpunkten.",
    source: "/pages/system-check.html",
    actions: [["System Check öffnen", "/pages/system-check.html", "primary"], ["Website- und OBS-Abnahme", "/pages/website-abnahme.html", ""]]
  },
  {
    id: "website-obs-acceptance",
    keys: ["website abnahme", "obs abnahme", "obs browserquelle testen"],
    answer: "Die Website- und OBS-Abnahme führt durch reale Prüfungen der Website-Ausgabe und Browserquellen. Sie ist eine Prüfhilfe, keine automatische Veröffentlichung oder Livestream-Steuerung. Ohne verbundenen Launcher kann sie die OBS-Installation auf deinem PC nicht bestätigen.",
    source: "/pages/website-abnahme.html",
    actions: [["Website- und OBS-Abnahme öffnen", "/pages/website-abnahme.html", "primary"], ["OBS Anleitung", "/pages/obs-setup.html", ""]]
  },
  {
    id: "security-model",
    keys: ["website sicherheit", "rollen und berechtigungen", "sicherheitsgrenzen"],
    answer: "Creator-Daten bleiben accountgebunden; Admin-Ansichten und Admin-APIs benötigen die bestehende Autorisierung. Der Guide bietet Navigation und lokale Hilfe, aber keinen Zugriff auf private Supporttickets, Finanzdaten, Kontolisten oder beliebige API-Aufrufe.",
    source: "/pages/security.html",
    actions: [["Sicherheitsinformationen öffnen", "/pages/security.html", "primary"], ["Account-Sicherheit", "/pages/account.html#account-security", ""]]
  },
  {
    id: "shop-and-products",
    keys: ["shop katalog", "shop produkt", "produktdetails", "shop kaufstatus"],
    answer: "Der Creator Shop zeigt verfügbare Katalog- und Produktinformationen. Prüfe den Status direkt am Produkt; eine Vorschau oder ein Produktdatensatz bestätigt keinen Checkout oder eine erfolgreiche Zahlung. Live-Zahlungen werden nicht durch den Guide ausgelöst.",
    source: "/pages/shop.html",
    actions: [["Creator Shop öffnen", "/pages/shop.html", "primary"]]
  },
  {
    id: "merch-status",
    keys: ["merch", "merch shop"],
    answer: "Der Merch-Bereich ist als geplant markiert. Er ist nicht als verfügbarer Kauf oder aktiver Checkout zu behandeln.",
    source: "/pages/merch.html",
    actions: [["Merch-Status ansehen", "/pages/merch.html", "primary"]]
  },
  {
    id: "legal-and-privacy",
    keys: ["datenschutz website", "datenschutz", "nutzungsbedingungen", "impressum"],
    answer: "Rechtliche Angaben stehen auf den Seiten Datenschutz, Nutzungsbedingungen und Impressum. Für Kontodaten nutze zusätzlich die Account-Verwaltung; gib keine Passwörter, Recovery-Codes oder Tokens im Support ein.",
    source: "/pages/datenschutz.html",
    actions: [["Datenschutz öffnen", "/pages/datenschutz.html", "primary"], ["Nutzungsbedingungen", "/pages/nutzungsbedingungen.html", ""], ["Impressum", "/pages/impressum.html", ""]]
  },
  {
    id: "planned-creator-modules",
    keys: ["creator planner", "content center", "analytics dashboard"],
    answer: "Creator Planner, Content Center und ein eigener Analytics-Bereich sind in der geprüften Website-Seitenstruktur nicht als verfügbare Module ausgewiesen. Ich kann sie deshalb nicht als bestehende Funktion darstellen. Prüfe Roadmap oder Support für den aktuellen Planungsstand.",
    source: "/pages/roadmap.html",
    actions: [["Roadmap öffnen", "/pages/roadmap.html", "primary"], ["Support öffnen", "/pages/support.html", ""]]
  },
  {
    id: "voice-control-status",
    keys: ["sprachsteuerung", "mikrofonsteuerung", "push to talk"],
    answer: "Sprachsteuerung und Push-to-talk sind im geprüften CFS Guide noch nicht verfügbar. Der Guide verarbeitet die eingegebenen Textbefehle; es gibt keine dauerhafte Mikrofonaufnahme.",
    source: "/pages/cfs-ai.html",
    actions: [["CFS AI öffnen", "/pages/cfs-ai.html", "primary"]]
  },
  {
    id: "admin-data-boundary",
    keys: ["admin daten", "admin tickets lesen", "support ticket analyse", "supportticket analyse"],
    answer: "Adminübersichten, Supportticket-Inhalte, Finanzdaten und Creator-Kontolisten bleiben in den geschützten Admin-Seiten. Der öffentliche Guide liest oder fasst diese Daten nicht zusammen. Nutze dafür die autorisierte Adminoberfläche.",
    source: "/pages/admin.html",
    actions: [["Adminbereich öffnen", "/pages/admin.html", "primary"]]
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

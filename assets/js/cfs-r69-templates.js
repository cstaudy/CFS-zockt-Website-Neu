/* R69 v2 · Editable static scenes. No embedded brand, logo, live claim or countdown runtime. */
(() => {
  "use strict";
  const rows = [
    { id: "start-countdown", version: 2, style: "Neon", name: "Streamstart · Intro", use: "Start & Ende", layout: "stream-start", platform: "obs", format: "landscape", design_family: "orbitkommando", color_variant: "lila", accent: "#b881ff", background: "#100d22", animation: "none", description: "Ruhiges Startbild mit frei bearbeitbarer Begrüßung. Der Text ist statisch; es läuft kein Timer.", transparency: 0, elements: [
      { key: "starting", role: "headline", text: "DER STREAM BEGINNT", subtitle: "Willkommen im Chat", position: { x: 70, y: 380 }, size: { width: 1240, height: 190 } },
      { key: "text", role: "support", text: "MACH ES DIR GEMÜTLICH", subtitle: "Wir legen gleich los", position: { x: 72, y: 600 }, size: { width: 890, height: 110 } }
    ] },
    { id: "break-cozy", version: 2, style: "Warm", name: "Pause · Ruhiger Moment", use: "Start & Ende", layout: "pause", platform: "obs", format: "landscape", design_family: "abendstudio", color_variant: "gold", accent: "#d9b44a", background: "#17120b", animation: "none", description: "Zurückhaltende Pausenszene mit klarer Rückkehr- und Zusatzzeile.", transparency: 0, elements: [
      { key: "pause", role: "headline", text: "KURZE PAUSE", subtitle: "Ich bin gleich zurück", position: { x: 78, y: 365 }, size: { width: 990, height: 190 } },
      { key: "social_bar", role: "support", text: "DANKE FÜRS WARTEN", subtitle: "Bis gleich im Chat", position: { x: 82, y: 590 }, size: { width: 740, height: 100 } }
    ] },
    { id: "ending-thanks", version: 2, style: "Minimal", name: "Streamende · Danke", use: "Start & Ende", layout: "stream-end", platform: "obs", format: "landscape", design_family: "perlglanz", color_variant: "weiss", accent: "#e5e9f0", background: "#121722", animation: "none", description: "Aufgeräumter Abspann mit eigener Dankeszeile und frei editierbarem Folgetext.", transparency: 0, elements: [
      { key: "ending", role: "headline", text: "DANKE FÜRS ZUSCHAUEN", subtitle: "Schön, dass du dabei warst", position: { x: 82, y: 375 }, size: { width: 1440, height: 175 } },
      { key: "social_bar", role: "support", text: "BIS ZUM NÄCHSTEN MAL", subtitle: "Weitere Termine findest du im Streamplan", position: { x: 88, y: 590 }, size: { width: 1170, height: 105 } }
    ] },
    { id: "game-hud", version: 2, style: "Taktisch", name: "Gaming · Kompaktes HUD", use: "Stream-Overlay", layout: "gaming-hud", platform: "obs", format: "landscape", design_family: "rasterrausch", color_variant: "tuerkis", accent: "#37e0d0", background: "transparent", animation: "none", description: "Drei kompakte Eckmodule mit freier Gameplay-Mitte. Der Canvas bleibt transparent.", transparency: 1, elements: [
      { key: "text", role: "hud-status", text: "LIVE", subtitle: "Gameplay", position: { x: 24, y: 28 }, size: { width: 410, height: 92 } },
      { key: "sponsor", role: "hud-partner", text: "PARTNER", subtitle: "Name bearbeiten", position: { x: 755, y: 28 }, size: { width: 410, height: 92 } },
      { key: "social_bar", role: "hud-social", text: "KANAL", subtitle: "Social Links", position: { x: 24, y: 875 }, size: { width: 640, height: 105 } }
    ] },
    { id: "webcam-frame", version: 2, style: "Minimal", name: "Kamera · Klarer Rahmen", use: "Stream-Overlay", layout: "camera-frame", platform: "obs", format: "landscape", design_family: "flutlichtliga", color_variant: "blau", accent: "#28b7ff", background: "transparent", animation: "none", description: "Transparenter Kamerarahmen mit separat editierbarer Namensleiste. Keine Freistellung oder Kameraquelle enthalten.", transparency: 1, elements: [
      { key: "camera_frame", role: "camera", text: "", subtitle: "", position: { x: 690, y: 570 }, size: { width: 535, height: 360 } },
      { key: "text", role: "camera-name", text: "DEIN NAME", subtitle: "Creator", position: { x: 690, y: 900 }, size: { width: 535, height: 95 } }
    ] },
    { id: "lower-third", version: 2, style: "Neon", name: "Lower Third · Creator", use: "Stream-Overlay", layout: "lower-third", platform: "obs", format: "landscape", design_family: "chromgasse", color_variant: "blau", accent: "#28b7ff", background: "transparent", animation: "none", description: "Zweizeilige Namenseinblendung mit ruhigem Akzent und freier Sicht auf den Inhalt.", transparency: 1, elements: [
      { key: "text", role: "lower-name", text: "DEIN NAME", subtitle: "Creator · Live", position: { x: 45, y: 815 }, size: { width: 700, height: 105 } },
      { key: "social_bar", role: "lower-social", text: "@DEIN_KANAL", subtitle: "Community & Updates", position: { x: 45, y: 928 }, size: { width: 700, height: 74 } }
    ] },
    { id: "social-strip", version: 2, style: "Warm", name: "Social Banner · Breit", use: "Social & Promo", layout: "social-banner", platform: "obs", format: "landscape", design_family: "blitze", color_variant: "bordeaux", accent: "#bc607a", background: "transparent", animation: "none", description: "Breite, flache Einblendung für einen selbst gepflegten Kanalnamen und Hinweis.", transparency: 1, elements: [
      { key: "social_bar", role: "social-banner", text: "@DEIN_KANAL", subtitle: "Twitch · TikTok · Community", position: { x: 45, y: 875 }, size: { width: 1120, height: 105 } }
    ] },
    { id: "goal-manual", version: 2, style: "Taktisch", name: "Community-Ziel · Manuell", use: "Ziele & Info", layout: "community-goal", platform: "obs", format: "square", design_family: "mintwelle", color_variant: "gruen", accent: "#46e68b", background: "#071911", animation: "none", description: "Manuell gepflegte Fortschrittsanzeige. Kein automatischer Abruf von Followern oder Zielen.", transparency: 0, elements: [
      { key: "manual_goal", role: "manual-goal", text: "COMMUNITY-ZIEL", subtitle: "Manuell gepflegt · nicht live", metric: "0", goal: 250, position: { x: 90, y: 410 }, size: { width: 900, height: 210 } }
    ] },
    { id: "ticker-news", version: 2, style: "Minimal", name: "Info-Ticker · Statisch", use: "Ziele & Info", layout: "info-ticker", platform: "obs", format: "landscape", design_family: "nebelrevier", color_variant: "blau", accent: "#28b7ff", background: "transparent", animation: "none", description: "Statische Textleiste am unteren Rand. Kein Feed und keine automatische Bewegung.", transparency: 1, elements: [
      { key: "ticker", role: "ticker", text: "NEU IM STREAM", subtitle: "Heute: Community, Chat und Gaming", position: { x: 26, y: 895 }, size: { width: 1260, height: 92 } }
    ] },
    { id: "mobile-intro", version: 2, style: "Neon", name: "Mobile · Hochformat Intro", use: "Start & Ende", layout: "mobile-intro", platform: "obs", format: "vertical", design_family: "sternenatlas", color_variant: "lavendel", accent: "#c6b5f2", background: "#12101c", animation: "none", description: "Eigenständiges 9:16 Layout mit sicherem Rand und vertikaler Textfolge.", transparency: 0, elements: [
      { key: "starting", role: "mobile-eyebrow", text: "LIVE IN KÜRZE", subtitle: "", position: { x: 72, y: 230 }, size: { width: 820, height: 85 } },
      { key: "text", role: "mobile-headline", text: "WILLKOMMEN", subtitle: "Mach es dir gemütlich", position: { x: 72, y: 570 }, size: { width: 830, height: 260 } },
      { key: "social_bar", role: "mobile-social", text: "FOLGE DEM KANAL", subtitle: "Termine und Updates", position: { x: 72, y: 840 }, size: { width: 830, height: 115 } }
    ] },
    { id: "square-promo", version: 2, style: "Warm", name: "Quadrat · Ankündigung", use: "Social & Promo", layout: "square-promo", platform: "obs", format: "square", design_family: "aprikosenglas", color_variant: "orange", accent: "#ff9a3c", background: "#21150d", animation: "none", description: "Eigenständige 1:1 Ankündigung mit klarer Titelzone und separater Zeitangabe.", transparency: 0, elements: [
      { key: "text", role: "square-eyebrow", text: "HEUTE LIVE", subtitle: "", position: { x: 85, y: 235 }, size: { width: 780, height: 90 } },
      { key: "sponsor", role: "square-time", text: "20:00 UHR", subtitle: "Deine Zeit eintragen", position: { x: 85, y: 660 }, size: { width: 780, height: 130 } }
    ] },
    { id: "schedule-card", version: 2, style: "Minimal", name: "Streamplan · Woche", use: "Ziele & Info", layout: "weekly-schedule", platform: "obs", format: "square", design_family: "nachtgarten", color_variant: "gruen", accent: "#46e68b", background: "#081711", animation: "none", description: "Wochenübersicht mit sieben getrennten, manuell editierbaren Tageszeilen.", transparency: 0, elements: [
      { key: "schedule", role: "schedule-title", text: "STREAMPLAN", subtitle: "Diese Woche", position: { x: 75, y: 115 }, size: { width: 730, height: 90 } },
      { key: "text", role: "schedule-row", text: "MO", subtitle: "20:00 · Streamtitel", position: { x: 75, y: 250 }, size: { width: 730, height: 72 } },
      { key: "text", role: "schedule-row", text: "DI", subtitle: "Kein Stream", position: { x: 75, y: 334 }, size: { width: 730, height: 72 } },
      { key: "text", role: "schedule-row", text: "MI", subtitle: "20:00 · Streamtitel", position: { x: 75, y: 418 }, size: { width: 730, height: 72 } },
      { key: "text", role: "schedule-row", text: "DO", subtitle: "Kein Stream", position: { x: 75, y: 502 }, size: { width: 730, height: 72 } },
      { key: "text", role: "schedule-row", text: "FR", subtitle: "20:00 · Streamtitel", position: { x: 75, y: 586 }, size: { width: 730, height: 72 } },
      { key: "text", role: "schedule-row", text: "SA", subtitle: "Kein Stream", position: { x: 75, y: 670 }, size: { width: 730, height: 72 } },
      { key: "text", role: "schedule-row", text: "SO", subtitle: "Kein Stream", position: { x: 75, y: 754 }, size: { width: 730, height: 72 } }
    ] },
    { id: "sponsor-compact", version: 2, style: "Taktisch", name: "Partner · Kompakt", use: "Social & Promo", layout: "partner-compact", platform: "obs", format: "landscape", design_family: "graphitgold", color_variant: "gold", accent: "#d9b44a", background: "transparent", animation: "none", description: "Kleine, dezente Partnerkarte mit transparentem Umfeld.", transparency: 1, elements: [
      { key: "sponsor", role: "partner", text: "PARTNER", subtitle: "Name oder Hinweis", position: { x: 728, y: 865 }, size: { width: 430, height: 112 } }
    ] },
    { id: "offline-panel", version: 2, style: "Minimal", name: "Offline · Hinweis", use: "Start & Ende", layout: "offline-screen", platform: "obs", format: "landscape", design_family: "tiefenrausch", color_variant: "blau", accent: "#28b7ff", background: "#071827", animation: "none", description: "Offline-Szene mit manuell gepflegtem Hinweis. Sie zeigt keinen Live-Status.", transparency: 0, elements: [
      { key: "pause", role: "offline-headline", text: "AKTUELL OFFLINE", subtitle: "Der nächste Stream folgt bald", position: { x: 100, y: 365 }, size: { width: 1260, height: 175 } },
      { key: "social_bar", role: "offline-updates", text: "UPDATES", subtitle: "Termine und Neuigkeiten im Kanal", position: { x: 103, y: 590 }, size: { width: 880, height: 95 } }
    ] }
  ];
  window.CFSR69Templates = Object.freeze(rows.map(row => Object.freeze({ ...row, elements: Object.freeze(row.elements.map(element => Object.freeze(element))) })));
})();

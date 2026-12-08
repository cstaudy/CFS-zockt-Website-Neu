# Website 3 – offene externe Freigaben

Technisch lokal abgeschlossen oder vorbereitet sind die read-only Providerpfade, die Creator-Projektzustände, Multi-Publisher Preview/Draft, Launcher-/OBS-Sicherheitsverträge und der technische Shop. Die folgenden Punkte benötigen echte Konten, Portale oder Geräte und werden nicht durch synthetische Tests ersetzt.

## Provider

- Twitch: Developer-App, `http://localhost:10001/auth/twitch/callback`, OAuth-Consent und Kanalabnahme; keine Schreibaktionen, kein Chat, kein EventSub-Subscribe.
- YouTube: Google-OAuth-Client/Consent, `http://localhost:10001/auth/youtube/callback`, API-Quota und echter Kanal-Read-Test.
- Instagram: Meta-App für Business Login, `http://localhost:10001/auth/instagram/callback`, Business-/Professional-Konto, Scopes und gegebenenfalls App Review.
- TikTok: Redirect `http://localhost:10001/api/auth/tiktok/callback`, Display-API-Freigabe; LIVE/Encoder separat und nicht automatisch angenommen.
- Discord: nur öffentliche Widgetquelle/Guild-Konfiguration; kein Discord-OAuth-Login.

Für jede reale Autorisierung ist eine separate Zustimmung des Auftraggebers erforderlich. Tokens dürfen weder Chat, Git, Screenshots noch Freigabepakete erreichen.

## Geräte

- Launcher auf einem ausdrücklich freigegebenen Windows-Testgerät koppeln.
- OBS WebSocket nur lesend prüfen: Version, Szenen und Quellen; keine automatische Szenenänderung.
- Native FFmpeg-/Export-, Installer- und Update-Abnahme gesondert mit realem Gerät durchführen.

## Bewusst nicht freigegeben

Multi-Publisher bleibt Preview/Draft-only. Kein Provider-Upload, kein Scheduling, kein Multi-Publisher-Worker, kein Multistream-Start und kein Cloud-Relay. Billing, Commerce, CFS AI, CFSON Live-Ingest und vorgefertigte Streamdesignpakete bleiben deaktiviert. Migration 026 bleibt Produktionsfreigabeblocker.

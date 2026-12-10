# Social-Plattformen für das Staging einrichten

Dieses Blatt beschreibt die persönlichen Anbieter-Schritte für die vorhandenen, serverseitigen Integrationen. Es enthält keine Zugangsdaten. Die öffentliche Social-Übersicht liest ausschließlich die bestehenden öffentlichen Endpunkte und lädt keine Drittanbieter-Player automatisch.

Staging-Host: https://cfs-zockt-staging.onrender.com

Vor dem Einrichten je Anbieter erst die App-Konfiguration im Entwicklerportal abschließen und danach die Variablennamen im Render-Dashboard beim Staging-Webdienst setzen. Werte niemals in Git, PR-Kommentare oder Supportmeldungen kopieren. Für jedes persönliche Konto muss der Kontoinhaber die angeforderte Berechtigung selbst genehmigen. Eine erfolgreiche CI-Prüfung belegt keine echte Anbieterverbindung.

## TikTok

- Entwicklerportal: [TikTok for Developers](https://developers.tiktok.com/), App mit Login Kit und Display API.
- Benötigte Variablen in Render: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REDIRECT_URI, PROVIDER_TOKEN_KEY und SESSION_SECRET. Für die öffentliche Website-Auswahl zusätzlich genau eine öffentliche Zuordnung über TIKTOK_PUBLIC_ACCOUNT_ID oder TIKTOK_PUBLIC_ACCOUNT_EMAIL.
- Exakte Staging-Callback-URL: https://cfs-zockt-staging.onrender.com/api/auth/tiktok/callback. Im Portal ohne Queryparameter registrieren und identisch bei TIKTOK_REDIRECT_URI setzen.
- Leseberechtigungen: user.info.basic; für Profil-Link user.info.profile; für Follower-/Profilstatistiken user.info.stats; für eigene öffentliche Videos video.list. TikTok muss die zusätzlich benötigten Produkte und Scopes für die App freigeben. Nur den benötigten Umfang aktivieren.
- Persönlicher Schritt: im Creator Center „TikTok verbinden“ wählen, TikTok-Konto anmelden, Scope-Einwilligung prüfen und zustimmen.
- Erfolgsnachweis: Creator-Verbindung zeigt bestätigtes Profil, genehmigte Scopes und Sync-Zeit; die öffentliche Seite zeigt nur vom bestehenden öffentlichen Endpunkt freigegebene Videos. TikTok LIVE wird nicht behauptet, wenn kein offizieller Live-Nachweis vorliegt.

## Twitch

- Entwicklerportal: [Twitch Developer Console](https://dev.twitch.tv/console/apps) – Web-Anwendung registrieren.
- Benötigte Variablen in Render: TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET, TWITCH_REDIRECT_URI, PROVIDER_TOKEN_KEY und SESSION_SECRET.
- Exakte Staging-Callback-URL: https://cfs-zockt-staging.onrender.com/auth/twitch/callback. Dieselbe URL im Twitch-Portal als OAuth Redirect URL und in TWITCH_REDIRECT_URI eintragen.
- Minimalrechte: öffentliche Kanal-/Stream-/Video- und Clipabfragen benötigen keine Stream-Schreibrechte. Followerdaten benötigen zusätzlich moderator:read:followers mit Zustimmung des berechtigten Kanals. Keinen Stream-Key-, Chat-Schreib- oder Publishing-Scope aktivieren.
- Persönlicher Schritt: im Creator Center „Twitch verbinden“ wählen und nur die erforderlichen Scopes genehmigen.
- Erfolgsnachweis: OAuth-Verbindung wird als verifiziert angezeigt; öffentliche Statusdaten kommen aus Helix. LIVE/Offline wird nur bei erfolgreicher offizieller Statusabfrage angezeigt.
- Einbettung: die Website verwendet auf der Social-Übersicht derzeit direkte Links statt eines automatisch geladenen Players. Falls ein Player später ausdrücklich eingesetzt wird, müssen alle tatsächlichen Hosting-Domains im Twitch-parent-Parameter stehen.

## Instagram

- Entwicklerportal: [Meta for Developers](https://developers.facebook.com/) – Meta-App mit „Instagram API with Instagram Login“ für ein Creator-/Business-Konto.
- Benötigte Variablen in Render: INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET, INSTAGRAM_REDIRECT_URI, PROVIDER_TOKEN_KEY und SESSION_SECRET. Für die öffentliche Zuordnung INSTAGRAM_PUBLIC_ACCOUNT_ID oder INSTAGRAM_PUBLIC_ACCOUNT_EMAIL.
- Exakte Staging-Callback-URL: https://cfs-zockt-staging.onrender.com/auth/instagram/callback. Diese URL im Meta-Produkt und bei INSTAGRAM_REDIRECT_URI exakt registrieren.
- Leseberechtigung: instagram_business_basic. Das Konto muss ein unterstütztes professionelles Konto sein; Meta-App-Modus, Testpersonen und erweiterte Freigaben richten sich nach dem jeweiligen App-Einsatz.
- Persönlicher Schritt: Instagram-Verbindung im Creator Center starten und die Kontoberechtigung bestätigen. In den Kontoeinstellungen öffentliche Sichtbarkeit ausdrücklich aktivieren, bevor Inhalte in der öffentlichen Übersicht erscheinen.
- Erfolgsnachweis: verifiziertes Profil und erfolgreiche Medienabfrage; öffentliche Beiträge erscheinen erst bei bestätigter Kontofreigabe.

## YouTube

- Entwicklerportal: [Google Cloud Console](https://console.cloud.google.com/) – Projekt wählen und YouTube Data API v3 aktivieren; OAuth-Client für Webanwendung einrichten.
- Benötigte Variablen in Render: für Konto-OAuth YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REDIRECT_URI, PROVIDER_TOKEN_KEY und SESSION_SECRET. Für einen öffentlichen Kanal über API-Schlüssel YOUTUBE_API_KEY plus genau eine Kanalzuordnung über YOUTUBE_PUBLIC_CHANNEL_ID oder YOUTUBE_PUBLIC_CHANNEL_HANDLE. Alternativ kann ein autorisiertes Konto über YOUTUBE_PUBLIC_ACCOUNT_ID oder YOUTUBE_PUBLIC_ACCOUNT_EMAIL explizit für öffentliche Inhalte ausgewählt werden.
- Exakte Staging-Callback-URL: https://cfs-zockt-staging.onrender.com/auth/youtube/callback. Im Google OAuth-Client unter autorisierte Weiterleitungs-URIs und bei YOUTUBE_REDIRECT_URI exakt eintragen.
- OAuth-Berechtigung: https://www.googleapis.com/auth/youtube.readonly. Öffentliche Uploads lassen sich je nach Abfrage mit API-Schlüssel lesen; private oder kontobezogene Daten nur nach OAuth und ausdrücklicher Freigabe.
- Persönlicher Schritt: Creator Center öffnen, YouTube verbinden und Googles Einwilligungsdialog prüfen.
- Erfolgsnachweis: bestätigter Kanal und Videos. Die API-Verbindung, tägliches Kontingent und öffentliche Sichtbarkeit getrennt bewerten; keine privaten Videos veröffentlichen.

## Discord-Community (kein OAuth)

- Entwicklerportal ist für die bestehende Widget-Anzeige nicht erforderlich. Im Discord-Server unter Servereinstellungen → Widget das Server-Widget aktivieren.
- Benötigte Variablen in Render: DISCORD_GUILD_ID und DISCORD_WIDGET_ENABLED=true. Der Server muss die öffentliche Widgetabfrage zulassen.
- Alternative ohne Widget: DISCORD_PUBLIC_INVITE_URL mit einem ausdrücklich für die Website freigegebenen HTTPS-Einladungslink setzen; DISCORD_WIDGET_ENABLED=false. Der Beitrittslink bleibt unabhängig von der Widget-Verfügbarkeit sichtbar. Gültigkeit und Serverzugehörigkeit des Links müssen persönlich geprüft werden; keine Online-Zahlen ohne Widget-Nachweis.
- OAuth-Callback: keiner. Discord-Login, Rollenverknüpfung und Bot-Funktionen bleiben deaktiviert.
- Persönlicher Schritt: öffentliche Widget-Einstellung im eigenen Server prüfen und die öffentliche Social-Seite öffnen.
- Erfolgsnachweis: verifizierter Widget-Status, Online-Präsenzzahl und ein vom Widget selbst gelieferter sicherer Einladungslink. Das Widget wird nicht als Gesamtmitgliederzahl interpretiert; wenn es nicht verfügbar ist, wird keine Zahl angezeigt.

## Abschließende Online-Prüfung

Nach jeder persönlich autorisierten Verbindung die Schritte getrennt kontrollieren: App im Anbieterportal freigegeben, Konto autorisiert, API-Abruf erfolgreich, öffentliche Sichtbarkeit ausdrücklich gesetzt, Beitrag auf /pages/social.html sichtbar. Die Social-Seite startet keine Veröffentlichung, keine LIVE-Übertragung und keinen Drittanbieter-Player.

# Auftrag 14.14 – Facebook- und Creator-Integrationsabschluss

Stand: lokal vorbereitet, keine externe Autorisierung ausgeführt.

Ausgangsbasis ist Commit `042191f9aa36a7947a2b8a5c5157dde4c2eb197b`. Die bestehende DPAPI-/Provider-Token-Speicherung, lokale PostgreSQL-Testumgebung, Creator-Werkzeuge und Schutzgrenzen bleiben erhalten.

## Facebook-Adapter

Der additive Adapter liegt in `src/facebook.js` und `src/facebook-contracts.js`. Er verwendet die allowlist-basierte Provider-HTTP-Schicht und unterstützt lokal:

- OAuth-State, Callback `/auth/facebook/callback`, Kurz-/Langzeittoken-Austausch und Page-Auswahl.
- Verschlüsselte Speicherung von Page- und User-Token über die vorhandene Provider-Token-Verschlüsselung.
- Account-gebundene Status-, Profil-, Feed- und Page-Insights-Lesewege.
- Synchronisierung in ein separates, noch nicht freigegebenes Facebook-Projektionsschema.
- Lokales Trennen der Verbindung und private/öffentliche Sichtbarkeitssteuerung.
- Fehlerzustände für fehlende Konfiguration, abgelaufene/ungültige Berechtigungen, Rate-Limits, Provider- und Schemaprobleme.

Die UI zeigt Facebook erst als verbunden/verifiziert, wenn eine gespeicherte Verbindung einen erfolgreichen echten Graph-Leseabruf bestanden hat. App-Konfiguration allein wird nur als `BEREIT` angezeigt. Ohne die additive Schemafreigabe bleibt der Status `SCHEMA OFFEN`; es werden keine Providerdaten erfunden.

Die Projektionswerte unterscheiden Follower, Fan-Zahl, sichtbare Posts, Post-Interaktionen, Impressions/Reichweite, Medienaufrufe und Follows. Leere oder nicht autorisierte Kennzahlen bleiben `null` bzw. werden nicht veröffentlicht.

## Bewusste Grenzen

Die offiziellen Meta-Endpunkte werden getrennt behandelt:

- Lesen: `pages_show_list`, `pages_read_engagement`, `pages_read_user_content`, `read_insights`.
- Publishing-Vorbereitung: `pages_manage_posts`; noch keine Provider-Schreibaktion.
- Streaming-Vorbereitung: Page-Live-Lesen ist vorbereitet; Live-Start, Stream-Key-Verarbeitung und externe Veröffentlichung bleiben deaktiviert.
- Reels: Multi-Publisher akzeptiert `facebook_reels` nur als lokalen Vorbereitungszieltyp. Der Graph-Read-Endpunkt für Page-Reels wird nicht als lesend verfügbar behauptet; es gibt keine versteckte POST-Aktion.
- Discord-OAuth, OBS-Schreibaktionen, externe Veröffentlichungen und LIVE-Streams bleiben ausgeschaltet.

Primärquellen:

- https://developers.facebook.com/docs/graph-api/reference/insights/
- https://developers.facebook.com/docs/graph-api/reference/page/feed/
- https://developers.facebook.com/docs/graph-api/reference/page/video_reels
- https://developers.facebook.com/docs/graph-api/reference/page/videos/
- https://developers.facebook.com/docs/graph-api/reference/page/

## Datenbankfreigabe

`docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` ist ausschließlich ein SQL-Entwurf. Er wurde weder registriert noch ausgeführt und verändert keine bestehende Migration. Vor einer realen Verbindung müssen die Tabellen für Connection, Profile, Posts, Insights, Sichtbarkeit und Sync-Ledger gesondert freigegeben werden.

## Zentraler Assistent

`scripts/configure-local-platforms.ps1` fragt Facebook im gemeinsamen Lauf ab, speichert App-ID, App-Secret und optionale Page-ID DPAPI-geschützt und setzt die lokale Callback-URL:

`http://localhost:10001/auth/facebook/callback`

Der Assistent verlangt keine Discord-Secrets. Die Anzeige trennt Konfiguration, Read-Adapter sowie Publishing-/Streaming-Blocker. Vorhandene verschlüsselte Werte werden wiederverwendet.

## Creator-Phasen

- Creator Planner: bestehende lokale Creator-/Projekt- und Jobpfade bleiben der Arbeitsgrund. Eine externe Facebook-Veröffentlichung wird nicht simuliert.
- Analytics Center: Facebook-Page-Insights sind als accountgebundene Adapterdaten vorbereitet; ohne echte Page-Verbindung bleibt die Anzeige neutral.
- Stream Preflight: Facebook ist als getrenntes Streaming-Ziel vorbereitet, aber nicht startbereit. Das verhindert eine falsche Live-Freigabe.
- Medien-Konverter und Publisher: `facebook_reels` ist als lokaler Preview-/Vorbereitungszieltyp vorhanden. Native Konvertierung, FFprobe und lokale Queue bleiben unverändert.
- Creator Shop/Merch Shop: vorhandene Kataloge und freigegebene Bilder bleiben erhalten; Commerce, Billing, Bestände und Checkout bleiben deaktiviert.
- Design: rundes CFS-Logo, freigegebener Berg-/See-Hintergrund und bestehende Website-Shell bleiben unverändert.

## Reale Übergabe

Vor einer Autorisierung müssen Meta-App, Page-Aufgabe, App-Review/Advanced-Access-Anforderungen und die exakte localhost-Callback-URL gemeinsam geprüft werden. Danach ist ein getrenntes Creator-Testkonto zu verwenden. Keine Tokens gehören in Chat, Logs, Screenshots, Git oder Freigabepakete.

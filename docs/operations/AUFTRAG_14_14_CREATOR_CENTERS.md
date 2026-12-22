# Gesamtauftrag 14.14 – Creator Planner, Analytics und Stream-Preflight

Stand: lokal implementiert und isoliert testbar; keine produktive Migration und keine externe Aktion.

## Umgesetzte gemeinsame Grundlagen

### Creator Planner

`src/creator-planner.js` und `/pages/creator-planner.html` bilden einen accountgebundenen Planungsweg für Content, Streams, Aufnahmen, Reviews und Publisher-Vorbereitungen. Einträge können optional mit bestehenden Projekten und Medien verknüpft werden. Statusänderungen verwenden eine Versionsprüfung; Abbrechen ist ein lokaler Soft-State. Externe Veröffentlichungen werden nicht ausgelöst.

### Analytics Center

`src/analytics-center.js` und `/pages/analytics.html` führen einen einheitlichen Katalog für:

- Twitch: Follower, LIVE-Zuschauer, Aufrufe, Videos und Clips.
- YouTube: Abonnenten, Aufrufe, Videos und LIVE-Zuschauer.
- TikTok: Follower, Following, Likes und Videos.
- Instagram: Follower, Following, Medien, Likes, Kommentare, Aufrufe, Reichweite und Interaktionen.
- Facebook Page: Follower, Fans, Posts, Post-Interaktionen, Impressions, Reichweite, Medienaufrufe und Follows.
- Discord: Mitglieder und Online-Anteil, nur bei bestätigtem öffentlichem Widget.
- PlayStation: importierte Spiele und letzte Spiele, ohne erfundene Live-Statistik.

Nur vorhandene, accountgebundene Projektionen werden angezeigt. Fehlende Tabellen, fehlende Berechtigungen oder nicht verifizierte Providerwerte erzeugen einen neutralen Zustand. Es gibt keine Schätzwerte und keine öffentliche Veröffentlichung privater Kennzahlen.

### Stream-Preflight

`src/stream-preflight.js` stellt den read-only Serververtrag `/api/creator/stream-preflight` bereit. Dashboard und Stream Studio können Launcher, OBS-Meldung, Scene, Quelle, Mikrofon, Output, Zielprofile, Planlimit und Providerstatus gemeinsam prüfen. Die Antwort enthält ausdrücklich `external_publish=false`, `external_live=false` und `obs_write=false`.

Der bestehende lokale Stream-Check bleibt erhalten; der neue Server-Preflight ergänzt ihn um account- und persistenzgebundene Fakten. Keine der beiden Prüfungen startet einen Stream oder verändert OBS.

## Additive Schemafreigabe

`docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` sammelt die notwendigen Entwürfe für:

- `creator_planner_items` mit Account-, Projekt- und Medienbezug, Status, Zeitplanung, Zielprofilen, Version und Indizes.
- `creator_analytics_snapshots` mit Provider-/Metrik-Allowlist, Quellen, Verifikation, Sichtbarkeit und Zeitfenster.
- `creator_stream_preflight_runs` mit accountgebundener Evidence und erzwungenem `external_action_performed=false`.
- `shop_product_visuals` mit Produktbezug, Rollen, Sortierung und Entwurfsstatus.

Der Entwurf ist nicht in `migrations/` registriert und wurde nicht ausgeführt. Löschregeln sind accountbezogen und kaskadieren nur innerhalb der isolierten Testfixtures. Ein Rückrollplan steht am Ende des Entwurfs.

Der vorhandene Facebook-Entwurf `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` bleibt ebenfalls unverändert freigabepflichtig.

## Shop, Merch und Produktvisualisierung

Die vorhandenen Shop- und Merch-Visualisierungen unter `assets/img/brand/merch/` werden wiederverwendet. Sie bleiben als geplante beziehungsweise technische Konzepte gekennzeichnet; Preise, Bestände, Checkout, Billing und Commerce werden nicht aktiviert. Die entfernten Streamdesignpakete und historischen Kataloge bleiben aus dem aktiven Umfang entfernt.

## Administration und persönlicher Assistent

Die Admin-Control-Seite verweist auf Planner und Analytics, ohne private Creator-Daten in öffentliche Projektionen zu übernehmen. Die neuen JSON-Lese-/Schreibverträge sind für einen späteren persönlichen CFS-Assistenten geeignet, weil sie accountgebunden, versionsgeprüft, allowlist-basiert und ohne Provider-Schreibaktionen sind.

## Nachweise

- `test-creator-planner.mjs`
- `test-analytics-center.mjs`
- `test-stream-preflight.mjs`
- `test-auftrag-14-14-drafts.mjs`
- HTML- und Responsive-Verträge
- bestehende Publisher-, Multistream-, Native-Media-, Shop-, Creator- und Sicherheitsregressionen
- Medien-Konverter: `/pages/media-converter.html` verbindet lokale Bildausgabe, native Video-/Audio-Konvertierung, Vorschau, Fortschritt, Abbruch, Download und accountgebundene Mediathek-Uebergabe.

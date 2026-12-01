# Gesamtauftrag 14.14 - lokaler Abnahme- und Freigabestand

Stand: 2026-12-01
Ausgangscommit: `34a888ca02f74405d29853da92a6b655e6f1daa5`
Scope: lokale Entwicklungs- und Testumgebung; keine produktive Freigabe.

## Ergebnis

Die unabhaengig umsetzbaren Creator-Center-Arbeiten wurden auf dem bestehenden Website-3-Code umgesetzt:

- Creator Planner mit accountgebundener Planung, erlaubten Zielprofilen, Projekt-/Medienreferenzen und Versionspruefung.
- Analytics Center mit einem gemeinsamen, offiziellen Metrikkatalog fuer Twitch, YouTube, TikTok, Instagram, Facebook, Discord und PlayStation. Fehlende oder nicht bestaetigte Daten bleiben neutral.
- Stream Preflight fuer Dashboard und Stream Studio. Launcher-, OBS-, Scene-, Output- und Providerhinweise sind read-only; `external_publish`, `external_live` und `obs_write` bleiben false.
- Gemeinsame Creator-Center-Navigation auf Dashboard, Creator Suite, Stream Studio und Administration.
- Vorhandene Merch-Visualisierungen unter `assets/img/brand/merch/` wiederverwendet. Preise, Bestand, Checkout, Commerce und Billing bleiben deaktiviert.
- Facebook bleibt read-only und lokal mit Fixtures testbar. OAuth, Reels-Publishing und Streaming wurden nicht ausgelost.

Die technische Umsetzung und die noch erforderliche Schemafreigabe sind in `docs/operations/AUFTRAG_14_14_CREATOR_CENTERS.md` beschrieben.

## Additive Schemaentwuerfe

Freigabepaket:

- `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`
- `docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`

Beide Dateien liegen bewusst ausserhalb von `migrations/`, wurden nicht ausgefuehrt und haben keinen Produktionsbezug. Die Entwuerfe enthalten Account-FKs, Constraints, Allowlist-Felder, Indizes, Loeschregeln und Rollback-Hinweise. Eine Freigabe ist vor einer spaeteren Migration erforderlich. Migration 026 bleibt Produktionsfreigabeblocker.

## Test- und Messnachweise

Ausgefuehrt und bestanden:

- `npm.cmd run check` - komplette lokale Regression inklusive Facebook, Planner, Analytics, Preflight, Creator Studios, Shop, Auth, Sicherheits- und Boundary-Tests.
- `npm.cmd run test:local-multistream` - drei isolierte Loopback-Ziele, Fehlerisolierung pro Ziel, keine externen oder OBS-Nebeneffekte.
- `npm.cmd run test:publisher-pipeline` mit isoliertem PostgreSQL 18.6 - Account-Isolation, Idempotenz, Metadaten, Queue-Persistenz und Wiederholbarkeit.
- `npm.cmd run measure:local-performance` - 51 Seiten, alle HTTP 200; Median 13.82 ms, p95 31.15 ms, Maximum 32.13 ms.
- `npm.cmd run test:local-load` - 1/10/25/50 simulierte Nutzer; p95 14.84/61.16/116.62/398.90 ms.
- `npm.cmd run measure:pg-performance` - PostgreSQL 18.6 auf `127.0.0.1:64549`, synthetische Projekte/Medien/Jobs, Plaene und Pooltest bestanden; 50 parallele Abfragen p95 113.82 ms.
- Native FFmpeg/FFprobe-Abnahme - horizontale/vertikale H.264/AAC-Ausgabe mit Untertitel-/Branding-Pfad, FFprobe-Validierung und Launcher-Uebergabe bestanden. Provideraktionen waren deaktiviert.
- HTML-Integritaet - 57 Seiten, 2357 IDs und 87 lokale Anker ohne defekte interne Verweise.
- Responsive Contract - 61 Seiten mit Breakpoints 980/760/520.

Das Publisher-Pipeline-Protokoll meldet den nativen Pfad nur dann als ausgefuehrt, wenn die lokalen FFmpeg-/FFprobe-Pfade gesetzt sind. Ohne diese Pfade bleibt native Verarbeitung ehrlich als uebersprungen markiert; die separate Native-Media-Abnahme hat den Pfad zuvor erfolgreich bestaetigt.

## Screenshots und visuelle Pruefung

Die aktuellen authentifizierten Desktop-/Mobilaufnahmen liegen in:

`docs/operations/browser-captures/20261201-authenticated/`

Enthalten sind unter anderem Startseite, Dashboard, Creator Suite, Audio Studio, Cut Studio, Stream Maker, Universal Builder, Administration, Creator-Administration, PlayStation und Shop. Die anonymen Aufnahmen und die Ergebnisdatei liegen ebenfalls dort. Neue Planner-/Analytics-Seiten sind auth- und schemaabhängig; ohne persoenliche OAuth- oder Schemafreigabe werden sie nicht als funktionsfaehige Browserabnahme behauptet. Die Darstellung verwendet weiterhin das runde CFS-Logo, den bevorzugten Berg-/See-Hintergrund und die bestehende Marineblau/Cyan/Weiss-Gestaltung.

## Externe und persoenliche Schritte

Nicht ausgefuehrt:

- OAuth-Autorisierungen und Provider-Schreibaktionen.
- Facebook-Reels-Publishing, Facebook-Streaming, echte externe Veroeffentlichungen und Live-Streams.
- OBS-Schreibaktionen.
- Push, Merge, Deployment und GitHub Actions.
- Produktionsdatenbank- oder Migrationsaenderungen.

Weiterhin erforderlich fuer die praktische Produktabnahme sind die persoenliche Provider-Autorisierung, ein genehmigter Launcher-/OBS-Lesetest und die separate Entscheidung ueber die oeffentliche Sichtbarkeit. Diese Punkte sind externe Einrichtungsschritte und keine lokalen Implementierungsfehler.

## Rollback und Integritaet

Die Codeaenderungen sind additive und lokal ruecksetzbar ueber den folgenden Commit. Die beiden SQL-Dateien sind reine Entwuerfe und koennen ohne Datenbank-Rollback entfernt werden, solange sie nicht freigegeben und registriert werden. Geheimnisse, Provider-Tokens und Produktionsdaten sind nicht Bestandteil dieses Dokuments oder der Screenshots.

Der vollstaendige Commit-SHA und die SHA-256-Pruefsumme dieses Abnahmeberichts werden nach dem lokalen Commit im Uebergabeprotokoll ausgewiesen.
- Medien-Konverter unter `/pages/media-converter.html` mit lokaler Bildumwandlung, nativer Video-/Audio-Konvertierung, Vorschau, Fortschritt, Abbruch, Download und accountgebundener Mediathek-Übergabe.
- `npm.cmd run test:auftrag-14-14-schema` - separate PG18-Testdatenbank, Migrationen 001-036 plus beide SQL-Entwürfe, Indexe, Constraints und Account-Cascade bestanden; Testdatenbank anschliessend entfernt.
- `npm.cmd run test:media-converter-e2e` - synthetisches Video nativ in vertikales H.264/AAC umgewandelt, FFprobe bestaetigt und in der isolierten Creator-Mediathek persistiert.

# Auftrag 14.16 – lokales Freigabepaket

Stand: 2026-12-05
Ausgangscommit des Auftraggebers: `99070b83ab40250bfeceb2a7a04abb95163e9597`
Persönlicher Abnahmestand: `1067ac404e45ff51661dc988ab65fd0557d70f3a`
Korrekturcommit: nach der letzten lokalen Fehlerkorrektur aus diesem Arbeitsbaum zu bilden.

## Ergebnis

## Kanonischer Nachtrag 2026-12-05

Der aktuelle lokale Normalbenutzerstand ersetzt widersprechende historische
Zwischenzeilen dieses Dokuments: vollständige Regression, PostgreSQL-18.6-
Lifecycle, lokaler Backup-/isolierter Restore, Website-Studio- und Shop-
Browserabläufe sowie PowerShell-5.1-Prüfung sind PASS. Der lokale Restore lief
auf der Quelle `127.0.0.1:64549/postgres` mit Ledger 36/36, 139.180-Byte-Dump,
isoliertem Restore auf Port 52886, identischem Schema-Digest und
`source_unchanged=true`. Der Restricted-Token-/Fehler-87-Befund betrifft nur
den eingeschränkten Hostlauf. Persönliche Abnahme, autorisiertes Render-Backup,
Migration 026, Migrationen 037–039, dauerhafte externe Medienablage und
Lighthouse-Zielwerte bleiben offen oder gesperrt.

Die lokal prüfbaren Implementierungs- und Regressionstests sind bestanden. Website Studio hat nun die wesentlichen produktiven Pfade für die lokale Nutzung: bestehende Seiten können in einen Studio-Entwurf importiert, Texte und Dokumentstruktur bearbeitet, individuelle Hintergründe gesetzt, globale Gestaltung und Navigation geändert sowie Vorlagen und Komponenten gespeichert werden. Entwürfe werden über die vorhandenen Studio-Tabellen dauerhaft gespeichert und können lokal übernommen bzw. über Fassungen wiederhergestellt werden.

Die zentrale Shop-Verwaltung bleibt für Creator Shop und Merch Shop gemeinsam. Produkte, Kategorien, Varianten, Beschreibungen, Bilder und eine interne Preisentwurfsnotiz können administrativ gepflegt werden. Commerce und Billing bleiben deaktiviert; die neun historischen Merch-Konzepte werden nicht veröffentlicht.

Die letzte Fehlerkorrektur entfernt den doppelten `facebook`-Schlüssel aus dem Plattformassistenten, erhält den tatsächlichen Konfigurationsstatus, schreibt alle sechs PowerShell-Skripte UTF-8-kompatibel mit BOM und ersetzt den verschluckenden Enter-Dialog des Control Centers durch eine direkte Menüschleife. Der neue dauerhafte Schema-Preflight bleibt read-only.

## Schemafreigabe

Der gemeinsame additive SQL-Entwurf umfasst Facebook, Creator Planner, Analytics Center, Stream-Preflight, Shop und Website Studio. Die Reihenfolge ist im Gesamtentwurf festgelegt; die regulären Migrationen 001–036 werden weder verändert noch registriert oder angewendet.

Geprüfte SHA-256-Prüfsummen:

- `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`: `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623`
- `docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`: `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45`
- `docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`: `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA`
- gemeinsamer Entwurf `docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql`: `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D`

Tabellen, Abhängigkeiten, Constraints, Indizes, Berechtigungsgrenzen und Löschregeln sind im [Schema-Prüfbericht](AUFTRAG_14_16_SCHEMA_PRUEFBERICHT.md) dokumentiert. Es gibt keine Freigabe für `DROP`, `TRUNCATE`, Ledger-Änderungen oder produktive Datenbankzugriffe.

Die persönliche Windows-Abnahme bestätigt PostgreSQL 18.6 auf einer isolierten Loopback-Instanz, Migrationen 001–036, den gemeinsamen additiven Entwurf, Backup/Dump-Prüfsumme, Manipulationserkennung, Restore sowie Schema- und Datendigest-Prüfungen. Diese Nachweise werden nicht unnötig wiederholt. Die Codex-Sandbox hatte den früheren Restricted-Token-Fehler 87/3; der normale Benutzerlauf ist der maßgebliche erfolgreiche Nachweis.

## Durchgeführte Prüfungen

- `npm.cmd run check`: bestanden.
- `npm.cmd run test:website-studio`: bestanden.
- `npm.cmd run test:website3-schema-bundle`: bestanden; gemeinsamer Entwurf statisch geprüft, nicht registriert.
- `npm.cmd run test:technical-shop-catalog`: bestanden.
- `npm.cmd run test:website-inventory`: bestanden; 64 HTML-Seiten und 27 Kernflüsse inventarisiert.
- `npm.cmd run test:local-runtime`: bestanden.
- `node scripts/test-site-content-fallback.mjs`: bestanden.
- `node scripts/test-auftrag-14-16-start.mjs`: bestanden; zentraler Menü-/Delegationsvertrag.
- `npm.cmd run test:powershell-syntax`: bestanden; PowerShell 5.1 parser für alle sechs Skripte.
- `powershell.exe ... -SchemaPreview`: bestanden; Schema-Vorschau ohne Anwendung ausgeführt.
- Persönliche Browsermatrix: 432 Kombinationen, 54 Seiten, vier Viewports, Creator-/Admin-Testkonten und 26 Screenshots erfolgreich; Aufnahmen liegen unter `docs/operations/browser-captures/20261201-authenticated/`.
- `git diff --check`: bestanden; nur erwartete LF/CRLF-Hinweise.
- JavaScript-Syntaxprüfungen für Server, Studio, öffentliche Darstellung und Shop: bestanden.
- Lokaler DB-loser HTTP-Smoke: Studio-Seite 200, nicht authentifizierte Admin-API 401, `/api/ready` 503 ohne Datenbank, Public-Site-Fallback 200.

Die aktuelle Funktions-, Integrations- und Admin-Inventarisierung steht in [WEBSITE_FUNKTIONSINVENTAR.csv](../WEBSITE_FUNKTIONSINVENTAR.csv). Die persönliche Matrix bestätigt Seitenaufrufe und Layout-/Statusprüfungen. Website Studio wurde geöffnet; generische Browsermatrixdaten beweisen allein noch keine vollständige Text-/Speicher-/Wiederherstellungsaktion im Editor. Diese gezielte Bedienabnahme bleibt entsprechend separat zu protokollieren.

## Bedienung und Übergabe

Die zentrale deutschsprachige Anleitung einschließlich PostgreSQL-Backup/Restore, lokaler Schemafreigabe, Website-Start, Studio-Abnahme, Shop-Bearbeitung, Creator-Werkzeugen, Plattformkonfiguration, Launcher-Prüfung, OBS-Read-only-Handshake und separater iPhone/LAN-Prüfung steht in [AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md](AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md). Ergänzend: [Shop-Bedienung](AUFTRAG_14_16_SHOP_BEDIENUNG.md), [Browserabnahme](AUFTRAG_14_16_BROWSERABNAHME.md), [reguläre Migrationsfreigabe](AUFTRAG_14_16_REGULAERE_MIGRATIONSFREIGABE.md) und [SHA-256-Paketliste](AUFTRAG_14_16_FREIGABEPAKET_2026-12-02.sha256).

Ausführbares Hilfsskript:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1
```

Die Optionen `-RunPg18`, `-SchemaPreview`, `-SchemaPreflight`, `-StartWebsite` und `-StopWebsite` sind ausdrücklich getrennt und arbeiten nur lokal. Eine nicht-loopback gebundene `DATABASE_URL` wird abgelehnt; Control Center und Plattformassistent übernehmen die vorhandene lokale PG18-/DPAPI-Konfiguration gemeinsam. Der Website-Start akzeptiert ausschließlich den bereits vollständigen Ledgerstand 001–036 und wendet keine Migration automatisch an. Die aktuelle Fehlerkorrektur steht in [AUFTRAG_14_16_LAUFZEITFEHLER_20261202.md](AUFTRAG_14_16_LAUFZEITFEHLER_20261202.md).

## Schutzgrenzen und offene Freigaben

- Migration 026 bleibt Produktionsfreigabeblocker.
- Keine regulären Migrationen registriert oder angewendet.
- Kein Push, Merge, Deployment oder GitHub Actions.
- Keine produktive oder externe Staging-Datenbankänderung.
- Keine OAuth-Zustimmung, keine externen Veröffentlichungen, keine LIVE-Streams und keine OBS-Schreibaktion.
- Commerce, Billing, CFS AI und derzeit deaktivierte Passkeys bleiben deaktiviert.
- Browserbasierte Studio-/Shop-Abnahme und echte Screenshots müssen vom Auftraggeber in der normalen lokalen Benutzerumgebung nachgeholt werden.

Rollback für die lokalen Codeänderungen: Arbeitsbaum vor Anwendung sichern und die in diesem Paket aufgeführten lokalen Änderungen verwerfen oder den vorherigen Arbeitsstand wiederherstellen. Es wurden keine Datenbankänderungen durchgeführt, daher ist kein Datenbank-Rollback erforderlich.


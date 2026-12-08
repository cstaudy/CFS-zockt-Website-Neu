# Auftrag 14.16 â€“ lokales Freigabepaket

Stand: 2026-12-05
Ausgangscommit des Auftraggebers: `99070b83ab40250bfeceb2a7a04abb95163e9597`
PersÃ¶nlicher Abnahmestand: `1067ac404e45ff51661dc988ab65fd0557d70f3a`
Korrekturcommit: nach der letzten lokalen Fehlerkorrektur aus diesem Arbeitsbaum zu bilden.

## Ergebnis

## Kanonischer Nachtrag 2026-12-05

Der aktuelle lokale Normalbenutzerstand ersetzt widersprechende historische
Zwischenzeilen dieses Dokuments: vollstÃ¤ndige Regression, PostgreSQL-18.6-
Lifecycle, lokaler Backup-/isolierter Restore, Website-Studio- und Shop-
BrowserablÃ¤ufe sowie PowerShell-5.1-PrÃ¼fung sind PASS. Der lokale Restore lief
auf der Quelle `127.0.0.1:64549/postgres` mit Ledger 36/36, 139.180-Byte-Dump,
isoliertem Restore auf Port 52886, identischem Schema-Digest und
`source_unchanged=true`. Der Restricted-Token-/Fehler-87-Befund betrifft nur
den eingeschrÃ¤nkten Hostlauf. PersÃ¶nliche Abnahme, autorisiertes Render-Backup,
Migration 026, Migrationen 037â€“039, dauerhafte externe Medienablage und
Lighthouse-Zielwerte bleiben offen oder gesperrt.

Die lokal prÃ¼fbaren Implementierungs- und Regressionstests sind bestanden. Website Studio hat nun die wesentlichen produktiven Pfade fÃ¼r die lokale Nutzung: bestehende Seiten kÃ¶nnen in einen Studio-Entwurf importiert, Texte und Dokumentstruktur bearbeitet, individuelle HintergrÃ¼nde gesetzt, globale Gestaltung und Navigation geÃ¤ndert sowie Vorlagen und Komponenten gespeichert werden. EntwÃ¼rfe werden Ã¼ber die vorhandenen Studio-Tabellen dauerhaft gespeichert und kÃ¶nnen lokal Ã¼bernommen bzw. Ã¼ber Fassungen wiederhergestellt werden.

Die zentrale Shop-Verwaltung bleibt fÃ¼r Creator Shop und Merch Shop gemeinsam. Produkte, Kategorien, Varianten, Beschreibungen, Bilder und eine interne Preisentwurfsnotiz kÃ¶nnen administrativ gepflegt werden. Commerce und Billing bleiben deaktiviert; die neun historischen Merch-Konzepte werden nicht verÃ¶ffentlicht.

Die letzte Fehlerkorrektur entfernt den doppelten `facebook`-SchlÃ¼ssel aus dem Plattformassistenten, erhÃ¤lt den tatsÃ¤chlichen Konfigurationsstatus, schreibt alle sechs PowerShell-Skripte UTF-8-kompatibel mit BOM und ersetzt den verschluckenden Enter-Dialog des Control Centers durch eine direkte MenÃ¼schleife. Der neue dauerhafte Schema-Preflight bleibt read-only.

## Schemafreigabe

Der gemeinsame additive SQL-Entwurf umfasst Facebook, Creator Planner, Analytics Center, Stream-Preflight, Shop und Website Studio. Die Reihenfolge ist im Gesamtentwurf festgelegt; die regulÃ¤ren Migrationen 001â€“036 werden weder verÃ¤ndert noch registriert oder angewendet.

GeprÃ¼fte SHA-256-PrÃ¼fsummen:

- `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`: `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623`
- `docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`: `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45`
- `docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`: `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA`
- gemeinsamer Entwurf `docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql`: `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D`

Tabellen, AbhÃ¤ngigkeiten, Constraints, Indizes, Berechtigungsgrenzen und LÃ¶schregeln sind im [Schema-PrÃ¼fbericht](AUFTRAG_14_16_SCHEMA_PRUEFBERICHT.md) dokumentiert. Es gibt keine Freigabe fÃ¼r `DROP`, `TRUNCATE`, Ledger-Ã„nderungen oder produktive Datenbankzugriffe.

Die persÃ¶nliche Windows-Abnahme bestÃ¤tigt PostgreSQL 18.6 auf einer isolierten Loopback-Instanz, Migrationen 001â€“036, den gemeinsamen additiven Entwurf, Backup/Dump-PrÃ¼fsumme, Manipulationserkennung, Restore sowie Schema- und Datendigest-PrÃ¼fungen. Diese Nachweise werden nicht unnÃ¶tig wiederholt. Die Codex-Sandbox hatte den frÃ¼heren Restricted-Token-Fehler 87/3; der normale Benutzerlauf ist der maÃŸgebliche erfolgreiche Nachweis.

## DurchgefÃ¼hrte PrÃ¼fungen

- `npm.cmd run check`: bestanden.
- `npm.cmd run test:website-studio`: bestanden.
- `npm.cmd run test:website3-schema-bundle`: bestanden; gemeinsamer Entwurf statisch geprÃ¼ft, nicht registriert.
- `npm.cmd run test:technical-shop-catalog`: bestanden.
- `npm.cmd run test:website-inventory`: bestanden; 64 HTML-Seiten und 27 KernflÃ¼sse inventarisiert.
- `npm.cmd run test:local-runtime`: bestanden.
- `node scripts/test-site-content-fallback.mjs`: bestanden.
- `node scripts/test-auftrag-14-16-start.mjs`: bestanden; zentraler MenÃ¼-/Delegationsvertrag.
- `npm.cmd run test:powershell-syntax`: bestanden; PowerShell 5.1 parser fÃ¼r alle sechs Skripte.
- `powershell.exe ... -SchemaPreview`: bestanden; Schema-Vorschau ohne Anwendung ausgefÃ¼hrt.
- PersÃ¶nliche Browsermatrix: 432 Kombinationen, 54 Seiten, vier Viewports, Creator-/Admin-Testkonten und 26 Screenshots erfolgreich; Aufnahmen liegen unter `docs/operations/browser-captures/20261201-authenticated/`.
- `git diff --check`: bestanden; nur erwartete LF/CRLF-Hinweise.
- JavaScript-SyntaxprÃ¼fungen fÃ¼r Server, Studio, Ã¶ffentliche Darstellung und Shop: bestanden.
- Lokaler DB-loser HTTP-Smoke: Studio-Seite 200, nicht authentifizierte Admin-API 401, `/api/ready` 503 ohne Datenbank, Public-Site-Fallback 200.

Die aktuelle Funktions-, Integrations- und Admin-Inventarisierung steht in [WEBSITE_FUNKTIONSINVENTAR.csv](../WEBSITE_FUNKTIONSINVENTAR.csv). Die persÃ¶nliche Matrix bestÃ¤tigt Seitenaufrufe und Layout-/StatusprÃ¼fungen. Website Studio wurde geÃ¶ffnet; generische Browsermatrixdaten beweisen allein noch keine vollstÃ¤ndige Text-/Speicher-/Wiederherstellungsaktion im Editor. Diese gezielte Bedienabnahme bleibt entsprechend separat zu protokollieren.

## Bedienung und Ãœbergabe

Die zentrale deutschsprachige Anleitung einschlieÃŸlich PostgreSQL-Backup/Restore, lokaler Schemafreigabe, Website-Start, Studio-Abnahme, Shop-Bearbeitung, Creator-Werkzeugen, Plattformkonfiguration, Launcher-PrÃ¼fung, OBS-Read-only-Handshake und separater iPhone/LAN-PrÃ¼fung steht in [AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md](AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md). ErgÃ¤nzend: [Shop-Bedienung](AUFTRAG_14_16_SHOP_BEDIENUNG.md), [Browserabnahme](AUFTRAG_14_16_BROWSERABNAHME.md), [regulÃ¤re Migrationsfreigabe](AUFTRAG_14_16_REGULAERE_MIGRATIONSFREIGABE.md) und [SHA-256-Paketliste](AUFTRAG_14_16_FREIGABEPAKET_2026-12-02.sha256).

AusfÃ¼hrbares Hilfsskript:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1
```

Die Optionen `-RunPg18`, `-SchemaPreview`, `-SchemaPreflight`, `-StartWebsite` und `-StopWebsite` sind ausdrÃ¼cklich getrennt und arbeiten nur lokal. Eine nicht-loopback gebundene `DATABASE_URL` wird abgelehnt; Control Center und Plattformassistent Ã¼bernehmen die vorhandene lokale PG18-/DPAPI-Konfiguration gemeinsam. Der Website-Start akzeptiert ausschlieÃŸlich den bereits vollstÃ¤ndigen Ledgerstand 001â€“036 und wendet keine Migration automatisch an. Die aktuelle Fehlerkorrektur steht in [AUFTRAG_14_16_LAUFZEITFEHLER_20261202.md](AUFTRAG_14_16_LAUFZEITFEHLER_20261202.md).

## Schutzgrenzen und offene Freigaben

- Migration 026 bleibt Produktionsfreigabeblocker.
- Keine regulÃ¤ren Migrationen registriert oder angewendet.
- Kein Push, Merge, Deployment oder GitHub Actions.
- Keine produktive oder externe Staging-DatenbankÃ¤nderung.
- Keine OAuth-Zustimmung, keine externen VerÃ¶ffentlichungen, keine LIVE-Streams und keine OBS-Schreibaktion.
- Commerce, Billing, CFS AI und derzeit deaktivierte Passkeys bleiben deaktiviert.
- Browserbasierte Studio-/Shop-Abnahme und echte Screenshots mÃ¼ssen vom Auftraggeber in der normalen lokalen Benutzerumgebung nachgeholt werden.

Rollback fÃ¼r die lokalen CodeÃ¤nderungen: Arbeitsbaum vor Anwendung sichern und die in diesem Paket aufgefÃ¼hrten lokalen Ã„nderungen verwerfen oder den vorherigen Arbeitsstand wiederherstellen. Es wurden keine DatenbankÃ¤nderungen durchgefÃ¼hrt, daher ist kein Datenbank-Rollback erforderlich.


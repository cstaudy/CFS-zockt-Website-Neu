# Auftrag 14.16 – lokales Freigabepaket

Stand: 2026-12-02
Ausgangscommit des Auftraggebers: `99070b83ab40250bfeceb2a7a04abb95163e9597`
Der finale lokale Commit wird aus diesem geprüften Arbeitsbaum gebildet; die exakte SHA wird nach dem Commit mit `git rev-parse HEAD` ausgegeben.

## Ergebnis

Die lokal prüfbaren Implementierungs- und Regressionstests sind bestanden. Website Studio hat nun die wesentlichen produktiven Pfade für die lokale Nutzung: bestehende Seiten können in einen Studio-Entwurf importiert, Texte und Dokumentstruktur bearbeitet, individuelle Hintergründe gesetzt, globale Gestaltung und Navigation geändert sowie Vorlagen und Komponenten gespeichert werden. Entwürfe werden über die vorhandenen Studio-Tabellen dauerhaft gespeichert und können lokal übernommen bzw. über Fassungen wiederhergestellt werden.

Die zentrale Shop-Verwaltung bleibt für Creator Shop und Merch Shop gemeinsam. Produkte, Kategorien, Varianten, Beschreibungen, Bilder und eine interne Preisentwurfsnotiz können administrativ gepflegt werden. Commerce und Billing bleiben deaktiviert; die neun historischen Merch-Konzepte werden nicht veröffentlicht.

## Schemafreigabe

Der gemeinsame additive SQL-Entwurf umfasst Facebook, Creator Planner, Analytics Center, Stream-Preflight, Shop und Website Studio. Die Reihenfolge ist im Gesamtentwurf festgelegt; die regulären Migrationen 001–036 werden weder verändert noch registriert oder angewendet.

Geprüfte SHA-256-Prüfsummen:

- `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`: `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623`
- `docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`: `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45`
- `docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`: `284B73EA11F5486E70F29884B2C20AF6FB759C3C827BF409EDFB312DCD536868`
- gemeinsamer Entwurf `docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql`: `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D`

Tabellen, Abhängigkeiten, Constraints, Indizes, Berechtigungsgrenzen und Löschregeln sind im [Schema-Prüfbericht](AUFTRAG_14_16_SCHEMA_PRUEFBERICHT.md) dokumentiert. Es gibt keine Freigabe für `DROP`, `TRUNCATE`, Ledger-Änderungen oder produktive Datenbankzugriffe.

Der isolierte PostgreSQL-18.6-Test konnte in dieser verwalteten Windows-Umgebung nicht gestartet werden: `initdb`/`pg_ctl` scheitern am Restricted-Token-Fehler Win32 87 bzw. Fehler 3. Das sichere normale-Benutzer-Skript ist vorhanden; es verwendet ausschließlich eine temporäre Loopback-Instanz und räumt diese auf. Es wurde keine Produktions- oder externe Staging-Datenbank kontaktiert. Backup/Restore bleibt bis zur Ausführung in einer normalen Benutzerumgebung `ungetestet`.

## Durchgeführte Prüfungen

- `npm.cmd run check`: bestanden.
- `npm.cmd run test:website-studio`: bestanden.
- `npm.cmd run test:website3-schema-bundle`: bestanden; gemeinsamer Entwurf statisch geprüft, nicht registriert.
- `npm.cmd run test:technical-shop-catalog`: bestanden.
- `npm.cmd run test:website-inventory`: bestanden; 64 HTML-Seiten und 27 Kernflüsse inventarisiert.
- `npm.cmd run test:local-runtime`: bestanden.
- `node scripts/test-site-content-fallback.mjs`: bestanden.
- `node scripts/test-auftrag-14-16-start.mjs`: bestanden; zentraler Menü-/Delegationsvertrag.
- PowerShell-Parser für `scripts/auftrag-14-16-start.ps1`: bestanden; Schema-Vorschau ohne Anwendung ausgeführt.
- `git diff --check`: bestanden; nur erwartete LF/CRLF-Hinweise.
- JavaScript-Syntaxprüfungen für Server, Studio, öffentliche Darstellung und Shop: bestanden.
- Lokaler DB-loser HTTP-Smoke: Studio-Seite 200, nicht authentifizierte Admin-API 401, `/api/ready` 503 ohne Datenbank, Public-Site-Fallback 200.

Die aktuelle Funktions-, Integrations- und Admin-Inventarisierung steht in [WEBSITE_FUNKTIONSINVENTAR.csv](../WEBSITE_FUNKTIONSINVENTAR.csv). Externe Autorisierungen, echte Browser-Screenshots und die manuelle Abnahme im Admin-Browser konnten in dieser Umgebung nicht ausgeführt werden, weil der zulässige Browserzugriff nicht verfügbar war.

## Bedienung und Übergabe

Die zentrale deutschsprachige Anleitung einschließlich PostgreSQL-Backup/Restore, lokaler Schemafreigabe, Website-Start, Studio-Abnahme, Shop-Bearbeitung, Creator-Werkzeugen, Plattformkonfiguration, Launcher-Prüfung, OBS-Read-only-Handshake und separater iPhone/LAN-Prüfung steht in [AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md](AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md). Ergänzend: [Shop-Bedienung](AUFTRAG_14_16_SHOP_BEDIENUNG.md), [Browserabnahme](AUFTRAG_14_16_BROWSERABNAHME.md) und [SHA-256-Paketliste](AUFTRAG_14_16_FREIGABEPAKET_2026-12-02.sha256).

Ausführbares Hilfsskript:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1
```

Die Optionen `-RunPg18`, `-SchemaPreview`, `-StartWebsite` und `-StopWebsite` sind ausdrücklich getrennt und arbeiten nur lokal. Eine nicht-loopback gebundene `DATABASE_URL` wird abgelehnt; ein Website-Start mit Datenbank verlangt zusätzlich `CFS_LOCAL_SCHEMA_APPROVAL=yes`.

## Schutzgrenzen und offene Freigaben

- Migration 026 bleibt Produktionsfreigabeblocker.
- Keine regulären Migrationen registriert oder angewendet.
- Kein Push, Merge, Deployment oder GitHub Actions.
- Keine produktive oder externe Staging-Datenbankänderung.
- Keine OAuth-Zustimmung, keine externen Veröffentlichungen, keine LIVE-Streams und keine OBS-Schreibaktion.
- Commerce, Billing, CFS AI und derzeit deaktivierte Passkeys bleiben deaktiviert.
- Browserbasierte Studio-/Shop-Abnahme und echte Screenshots müssen vom Auftraggeber in der normalen lokalen Benutzerumgebung nachgeholt werden.

Rollback für die lokalen Codeänderungen: Arbeitsbaum vor Anwendung sichern und die in diesem Paket aufgeführten lokalen Änderungen verwerfen oder den vorherigen Arbeitsstand wiederherstellen. Es wurden keine Datenbankänderungen durchgeführt, daher ist kein Datenbank-Rollback erforderlich.

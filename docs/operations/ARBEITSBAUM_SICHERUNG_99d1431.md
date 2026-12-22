# Arbeitsbaum-Sicherung – HEAD 99d1431

Stand: 30.11.2026  
Branch: `security/staging-neon-tls-20261125`  
Remoteabweichung: lokal `ahead 18`  
Staged Änderungen: keine  
Commit: in dieser Umgebung nicht möglich, `.git` ist schreibgeschützt

Dieses Manifest enthält nur Pfade und technische Zuordnung. Es enthält keine
Secrets, Tokenwerte, personenbezogenen Daten oder Datenbankinhalte.

## Änderungsgruppen

### Gruppe A – Projektgrenze / Haushalts-App-Abgrenzung

- `AGENTS.md`
- `scripts/test-project-boundaries.mjs`
- `scripts/test-static-boundary.mjs`
- `docs/operations/PROJEKTGRENZEN_HAUSHALTSAPP.md`
- `codex_handover/FEATURE_ENTSCHEIDUNGSMATRIX.csv`
- `docs/WEBSITE_FUNKTIONSINVENTAR.csv`

Rollback: nur diese Dateien in einem später freigegebenen separaten Commit
zurücknehmen; die Projektgrenzenregel in `AGENTS.md` darf nicht ohne
ausdrückliche Entscheidung entfernt werden.

### Gruppe B – YouTube öffentlicher Read-only-Pfad

- `src/youtube-contracts.js`
- `src/youtube-public.js`
- `assets/js/cfs-home-youtube.js`
- `scripts/test-youtube-integration.mjs`
- `server.js`
- `src/provider-capabilities.js`
- `src/provider-http.js`
- `.env.example`
- `index.html`
- `package.json`
- Provider-/Abnahme-/Fortschrittsdokumentation

Rollback: öffentlichen YouTube-Read-Pfad und seine Konfiguration gemeinsam
entfernen; keine OAuth- oder Datenbankzeilen sind vorhanden.

### Gruppe C – Discord öffentliches Widget-Read-Model

- `src/discord-contracts.js`
- `src/discord-public.js`
- `scripts/test-discord-integration.mjs`
- `server.js`
- `src/provider-capabilities.js`
- `src/provider-http.js`
- `.env.example`
- `package.json`
- Provider-/Abnahme-/Fortschrittsdokumentation

Rollback: `/api/public/discord` und die Community-Stats-Projektion gemeinsam
entfernen; kein Bot-Token und keine Discord-OAuth-Tabelle wurden hinzugefügt.

### Gruppe D – PlayStation 11.5/11.6 Katalog-UI

- `assets/js/playstation.js`
- `assets/css/playstation.css`
- `assets/css/playstation-import.css`
- `pages/playstation.html`
- `src/playstation-import.js`
- `src/playstation.js`
- `src/playstation-state.js`
- `scripts/test-playstation-import.mjs`
- `scripts/test-playstation-view.mjs`
- `docs/operations/PLAYSTATION_ADDITIVE_MIGRATION_DRAFT.sql`
- Provider-/Abnahme-/Fortschrittsdokumentation

Rollback: Katalog-Steuerelemente und Coverdarstellung isoliert zurücknehmen;
der bestehende Launcher-Import und die bestehende Migration 007 bleiben
erhalten.

### Gruppe E – additive CFS-Datenmodelle 028–034

- `migrations/028_provider_sync_schema.sql`
- `migrations/029_twitch_eventsub_playstation_metrics.sql`
- `migrations/030_creator_public_visibility.sql`
- `migrations/031_beta_cohorts.sql`
- `migrations/032_shop_catalog.sql`
- `migrations/033_youtube_channel_projection.sql`
- `migrations/034_twitch_eventsub_ingestion.sql`
- `src/youtube.js`
- `src/youtube-public.js`
- `src/provider-oauth.js`
- `src/provider-http.js`
- `src/provider-capabilities.js`
- `pages/integrations.html`
- `assets/js/page-integrations.js`
- `scripts/test-youtube-oauth.mjs`
- `.env.example`
- `src/migrations.js`
- `src/provider-capabilities.js`
- `scripts/test-provider-capabilities.mjs`
- `src/tiktok.js`
- `scripts/test-tiktok-persistence.mjs`
- Migrations-/Baseline-/Additivpaket-Tests und Übergabedokumentation

Rollback: Die neuen Dateien wurden nicht ausgeführt. Vor einer Zielsystem-
Freigabe sind sie als zusammenhängender, checksumgeprüfter Additivblock in
einer isolierten PostgreSQL-18-Instanz zu prüfen; kein Löschen oder Umschreiben
bestehender Tabellen/Migrationsdateien.

## Verifizierter Sicherungsstand 30.11.2026

- Sicherung: `C:\Users\cstau\AppData\Local\Temp\cfs-zockt-final-backup-20261130-084049`
- SHA-256-Manifest: `backup-manifest.csv`
- Wiederherstellungstest: `C:\Users\cstau\AppData\Local\Temp\cfs-zockt-final-restore-20261130-084049`
- 1.243 Quelldateien und 39.379.969 Bytes wurden kopiert und hashgleich
  wiederhergestellt.
- Ausgeschlossen: `.git`, `node_modules`, `launcher/node_modules`; diese sind
  aus Lockfiles reproduzierbar und enthalten keine Entwicklungsänderungen.
- Benannte Secret-Dateien: 0; Private-Key-Marker: 0.

### Dauerhafter Sicherungspunkt außerhalb von Temp

- Sicherung: `C:\Users\cstau\CFS-Zockt-Backups\cfs-zockt-checkpoint-20261130-084932`
- Wiederherstellungstest: `C:\Users\cstau\CFS-Zockt-Backups\cfs-zockt-checkpoint-restore-20261130-084932`
- Manifest: `backup-manifest.csv`
- 1.243 Dateien und 39.379.981 Bytes wurden hashgleich wiederhergestellt.
- Der vorherige Temp-Sicherungspunkt bleibt unverändert erhalten.

### Neuester dauerhafter Sicherungspunkt nach Vollständigkeitsprüfung

- Sicherung: `C:\Users\cstau\CFS-Zockt-Backups\cfs-zockt-checkpoint-20261130-101500`
- Wiederherstellungstest: `C:\Users\cstau\CFS-Zockt-Backups\cfs-zockt-checkpoint-restore-20261130-101500`
- Manifest: `backup-manifest.csv`
- 1.248 Dateien und 39.439.107 Bytes wurden hashgleich wiederhergestellt.
- Keine benannten Secret-Dateien und keine Private-Key-Marker im Sicherungsstand.

## Sicherheitsprüfung

- Keine staged Änderungen.
- Keine Änderungen an bestehenden Migrationen; neue additive Dateien 028–034
  wurden ausschließlich lokal ergänzt.
- Keine produktive oder bestehende Staging-Datenbank geöffnet.
- Keine Binäränderungen im Git-Diff festgestellt.
- Secret-Scan: nur `.env.example`-Platzhalter und synthetische Testwerte;
  keine echten Zugangsdaten ausgegeben oder eingecheckt.
- Keine ACL- oder Berechtigungsänderung.

## Manueller Abschlussweg bei freigegebenem Git-Zugriff

1. `git status --short --branch` erneut prüfen.
2. Dieses Manifest und die Änderungsgruppen gegen die Arbeitskopie prüfen.
3. Secret-/Dump-/Environment-Scan erneut ausführen.
4. Gruppe A–E getrennt oder nach ausdrücklicher Entscheidung gemeinsam
   stagen.
5. `npm.cmd run check`, Launcher-Check/-Tests und `git diff --check` erneut
   ausführen.
6. Erst danach die freigegebenen Commits erstellen; kein Push und kein Merge
   ohne ausdrückliche Freigabe.

Ein automatisches `reset`, `checkout`, Löschen oder Umschreiben der Historie
ist ausdrücklich nicht Teil der Sicherung.

## Fortschreibung Auftrag 14.4

Der lokale Checkpoint wurde nach der Responsive-Korrektur und dem letzten
PG18-/Browserlauf erneut synchronisiert. Die Abschlussdokumente, der redigierte
Browserreport und die Testskripte wurden per SHA-256 abgeglichen. Betreiber-
und kontobezogene Screenshotartefakte wurden nicht als Abnahmebilder belassen.

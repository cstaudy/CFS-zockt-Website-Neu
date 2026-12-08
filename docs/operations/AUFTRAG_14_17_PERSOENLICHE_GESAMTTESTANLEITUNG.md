# Auftrag 14.17 – persönliche Gesamt-Testanleitung

## Zentraler Einstieg

```powershell
Set-Location (Join-Path $env:USERPROFILE 'OneDrive\Desktop\CFS-zockt-Website-Neu')
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1
```

## Verbindlicher Normalbenutzer-Ablauf

Alle folgenden Befehle in derselben gewöhnlichen Windows-PowerShell und im selben Benutzerkonto ausführen. Kein Befehl beendet fremde PostgreSQL-Prozesse oder wendet Migrationen an.

```powershell
Set-Location (Join-Path $env:USERPROFILE 'OneDrive\Desktop\CFS-zockt-Website-Neu')

powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -StartPostgres
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -ShowStatus
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -SchemaPreflight
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -StartWebsite
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local-runtime-normal-user.ps1 -ExerciseLifecycle
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local-runtime-normal-user.ps1 -ExercisePostgresRecovery
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -StartWebsite
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -BackupLocalTargetRestore
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-lighthouse-normal-user.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -StopWebsite
```

Nach jedem Schritt den Exitcode und die Ausgabe sichern. `POSTGRES_STOP_NOT_PERMITTED`, `RESTRICTED_TOKEN_BLOCKED`, `SOURCE_DATABASE_UNREACHABLE` oder `LIGHTHOUSE_BLOCKED` sind getrennte Blocker und werden nicht durch Wiederholungen in einer anderen Prozessumgebung verschleiert. Erst bei erfolgreichem PostgreSQL-Recovery darf der isolierte Restore als PASS gewertet werden.

Das Backup-/Restore-Kommando muss über den zentralen Einstieg ausgeführt werden. Dadurch lädt `Import-SharedLocalConfiguration` dieselbe lokale DPAPI-Konfiguration wie Control Center, Website und Schema-Preflight; `DATABASE_URL` wird nicht manuell gesetzt und kein Geheimnis ausgegeben. Das direkte Hilfsskript ist kein eigenständiger Betreiber-Einstieg.

Für die vorbereitete lokale Lifecycle-Prüfung in einer normalen Windows-PowerShell:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local-runtime-normal-user.ps1 -LaunchExistingPostgres -ExerciseLifecycle
```

## Isolierter Website-Studio-/Shop-Nachweis

Der folgende Lauf verwendet nur eine temporäre Loopback-Datenbank. Er liest das bereits vorhandene lokale Passwort aus der DPAPI-verwalteten Laufzeitdatei, gibt es nicht aus und entfernt die Testdatenbank sowie synthetische Uploads nach dem Lauf. Er ist der technische Bediennachweis; die persönliche Bearbeitung der echten Website bleibt separat erforderlich.

```powershell
$passwordFile = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime\initdb-password.txt'
$password = (Get-Content -LiteralPath $passwordFile -Raw).Trim()
$env:DATABASE_URL = "postgresql://cfs_local_14_9:$([Uri]::EscapeDataString($password))@127.0.0.1:64549/postgres"
$env:CFS_CI_DATABASE_ACCEPTANCE = 'yes'
$env:CFS_BROWSER_ACCEPTANCE = 'yes'
node .\scripts\test-website-studio-existing-pg.mjs
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:CFS_CI_DATABASE_ACCEPTANCE -ErrorAction SilentlyContinue
Remove-Item Env:CFS_BROWSER_ACCEPTANCE -ErrorAction SilentlyContinue
```

## Reihenfolge

1. Menü 15: vorhandenen PostgreSQL-Cluster prüfen/starten und die persönliche Bestätigung erteilen.
2. Menü 4: Schema-Preflight ausführen; dieser Schritt schreibt nichts.
3. Menü 5: Website starten; `/api/ready` und Datenbankverbindung werden getrennt geprüft.
4. Menü 13: Status prüfen.
5. Menü 7 oder `-OpenStudio`: Website Studio öffnen, persönlich anmelden und die bestehende Seite bearbeiten, speichern, neu laden, lokal übernehmen und wiederherstellen.
6. Menü 8 oder `-OpenCreator`: Creator-Werkzeuge und Mediathek mit eigenen oder synthetischen Testdaten prüfen.
7. Menü 9 oder `-OpenShop`: Creator Shop und Merch Shop über die gemeinsame Produktverwaltung prüfen. Alte Merch-Konzepte bleiben unveröffentlicht; Commerce/Billing bleiben aus.
8. Menü 16–18: Native Medien, Launcher/OBS und Mobile-Vorbereitung prüfen.
9. Menü 17: automatisierbaren lokalen Testmodus ausführen.
10. Menü 19: zentralen Testbericht schreiben.
11. Menü 14: Website kontrolliert beenden.

## Persönliche Abnahme

Die Admin-Anmeldung, Provider-OAuth, Launcher-Geräteprüfung, OBS-Read-only-Handshake sowie die iPhone-Prüfung nach gesonderter LAN-Freigabe bleiben persönliche Schritte. Keine externen Uploads, Veröffentlichungen, LIVE-Streams, OBS-Schreibaktionen oder echten Käufe ausführen.

Die Menuepunkte 21-29 sind ergaenzende Pruefungen: 21 Playwright/axe-core, 22 Lighthouse, 23 lokales Backup/Restore, 24 PostgreSQL-Stop, 25 Stabilitaet, 26 autorisierter Render-Export, 27 Creator-E2E, 28 authentifizierte Browserabnahme und 29 Billing-Sicherheitslauf. Menue 26 bleibt ausdruecklich opt-in; Menue 29 darf trotz Sicherheitspruefung keinen Checkout ausfuehren.

## Autorisierter Render-Export

Vor Ablauf der alten Render-Datenbank kann der Export nur nach ausdruecklicher persoenlicher Freigabe ueber Menue 26 ausgefuehrt werden. Die Verbindungsdaten werden nicht dokumentiert oder ausgegeben; der Ausgabeordner muss ausserhalb des Repositories liegen. Details stehen in `GENERALAUFTRAG_16_RENDER_BACKUP_ANLEITUNG.md`.

Aktueller read-only Nachweis: Ziel `cfs-zockt-db`, Render-ID `dpg-dbp1583m8hqs73dqovs0-a`, Ablauf `2026-12-09T18:36:16.141826Z` (19:36:16 MEZ). Vor dem Ablauf im Render-Dashboard den geschützten externen Host, Port, Datenbanknamen und Benutzer selbst ablesen und nur dann den dokumentierten Exportbefehl ausführen. Host und Passwort werden nicht in Dateien, Befehlsverlauf oder Bericht eingetragen.

## Nachweis

Der zentrale Bericht wird unter `docs/operations/AUFTRAG_14_17_TESTBERICHT.md` geschrieben. Er enthält keine Zugangsdaten. Screenshots müssen dem tatsächlichen Arbeitsstand zugeordnet werden; ältere Browseraufnahmen werden nicht als neue Aufnahmen ausgegeben.

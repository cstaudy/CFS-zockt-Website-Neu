# Auftrag 14.17 – persönliche lokale Einrichtung

Diese Anleitung führt nur lokale, reversible Schritte aus. Sie ersetzt keine persönlichen Freigaben. Keine OAuth-Zustimmung, kein LIVE-Stream, keine OBS-Schreibaktion, kein Push/Merge/Deployment und keine produktive Migration.

## Zentraler Einstieg

Im Projektordner genau diesen Befehl ausführen:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1
```

Das Menü bündelt Systemprüfung, isolierten PostgreSQL-18.6-Test, vorhandenen PostgreSQL-Cluster, Schema-Vorschau, dauerhaften Schema-Preflight ohne Anwendung, Website-Start, Website Studio, Creator Suite, beide Shops, Plattformassistent, Launcher, OBS-Read-only-Check, Native-Media-Prüfung, Mobile-Vorbereitung, Testmodus, Bericht, Status und kontrolliertes Beenden. Der vorhandene Plattformassistent `scripts/configure-local-platforms.ps1` wird mit DPAPI-Wiederverwendung und `-NoBrowser` aufgerufen.

Nicht interaktive Einzelaktionen sind ebenfalls möglich, zum Beispiel `-SystemCheck`, `-StartPostgres`, `-SchemaPreflight`, `-StartWebsite`, `-RunLocalTestMode`, `-GuidedSetup`, `-ShowStatus` und `-StopWebsite`. Die vorgesehenen lokalen Migrationen 037–039 stehen in [AUFTRAG_14_17_SCHEMAFREIGABE.md](AUFTRAG_14_17_SCHEMAFREIGABE.md); sie sind nicht registriert.

Für die persönliche Lighthouse-Pruefung mit derselben Loopback-Readiness:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-lighthouse-normal-user.ps1
```

Das Ergebnis wird als echte Messung oder als `LIGHTHOUSE_RESTRICTED_TOKEN_BLOCKED` klassifiziert. Es werden keine Sandbox-Flags verwendet.

## 1. Isolierte Datenbank

In einer normalen Windows-Benutzerumgebung im Projektordner:

```powershell
$env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-pg18-windows.ps1
```

Das Skript verwendet nur eine zufällige Loopback-Portnummer, ein temporäres Datenverzeichnis, synthetische Konten und ein temporäres Uploadverzeichnis. Es wendet 001–036 und den unregistrierten Gesamtentwurf nur in der Wegwerf-Testdatenbank an und prüft Backup/Restore. Bei `RESTRICTED_TOKEN_BLOCKED` endet es mit einer eindeutigen Klassifizierung; keine ACL-/Sandbox-Änderung vornehmen.

Nur nach ausdrücklicher Freigabe darf eine isolierte lokale `DATABASE_URL` gesetzt und der Website-Start ausgeführt werden. Nie eine Render-, Neon-, Produktions- oder externe Staging-URL verwenden.

## 2. Website und Admin

```powershell
npm.cmd run check
$env:PORT = '10001'
node scripts/start.js
```

Dann lokal öffnen: `http://127.0.0.1:10001/`. Mit dem persönlichen Admin anmelden, den Step-up durchführen und `/pages/website-studio.html` öffnen.

## 3. Website Studio – echte Abnahme

1. Eine vorhandene Seite unter „Vorhandene Seiten“ übernehmen oder `NEUE SEITE` verwenden.
2. Einen Text im Canvas ändern, eine Komponente hinzufügen/verschieben, Desktop und Smartphone prüfen.
3. Einen individuellen Seitenhintergrund und unter „Globales Design“ Hintergrund, Logo, Schrift, Farben, Header-/Footer-Text speichern.
4. Header-, Footer- und Smartphone-Navigation jeweils ändern und speichern.
5. Ein eigenes Bild hochladen, im Bildbaustein einsetzen, den Entwurf speichern und lokal veröffentlichen.
6. Die betroffene Website-Seite neu laden und die sichtbare Änderung prüfen.
7. Mit `VERSIONEN` eine frühere Fassung als neuen Entwurf wiederherstellen und erneut prüfen.
8. `URSPRÜNGLICHES DESIGN` ausführen und die Rückkehr zu den freigegebenen Brand-Defaults prüfen.
9. Eine Vorlage und eine eigene Komponente speichern und nach erneutem Öffnen des Studios wiederfinden.

Ohne angewandtes Website-Studio-Schema muss der Server ehrlich `503 WEBSITE_STUDIO_SCHEMA_REQUIRED` melden; das zählt nicht als bestandene Persistenzabnahme.

## 4. Beide Shops

`/pages/shop-admin.html` öffnen. Creator- und Merch-Entwürfe in derselben Produktverwaltung anlegen, Beschreibung/Kategorien/Varianten bearbeiten, Produktbild hochladen, speichern, neu laden und Detailseite prüfen. Die neun alten Merch-Konzepte bleiben unveröffentlicht. Keine Preise, Bestände, Käufe, Billing- oder Commerce-Felder anlegen.

Ein interner Preisentwurf darf nur als nichtöffentliche Notiz gespeichert werden. Die ausführliche Bedienung steht in [AUFTRAG_14_16_SHOP_BEDIENUNG.md](AUFTRAG_14_16_SHOP_BEDIENUNG.md). Die Browserreihenfolge steht in [AUFTRAG_14_16_BROWSERABNAHME.md](AUFTRAG_14_16_BROWSERABNAHME.md).

## 5. Bestehende Kernflüsse

Creator Suite, Mediathek, Planner, Analytics, Medien-Konverter, Publisher, Multistreaming, Launcher, Account, Administration und Plattformintegrationen jeweils öffnen und den vorhandenen neutralen Status prüfen. Provider-Zugänge bleiben persönlich; nicht konfigurierte Provider werden als offen/unbekannt gemeldet.

Launcher-Geräteprüfung und OBS-Read-only-Handshake nur lokal und manuell: keine OBS-Schreibrequests. iPhone-Prüfung erst nach gesonderter LAN-Freigabe und persönlicher Bestätigung.

## 6. Ergebnisprotokoll

Zu dokumentieren sind Datum/Uhrzeit, Commit-SHA, lokale Test-URL, verwendete isolierte DB, Testausgaben, Screenshots der Studio-Seite in Desktop/Smartphone, sichtbare Persistenz nach Neustart, Wiederherstellung sowie offene persönliche Freigaben. Geheimnisse, Passwörter und Providerantworten nicht in das Repository schreiben.

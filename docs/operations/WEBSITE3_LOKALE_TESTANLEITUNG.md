# Website 3 – lokale Testanleitung (Auftrag 14.11)

Stand: 01.12.2026. Diese Anleitung verwendet ausschließlich die isolierte PostgreSQL-18.6-Instanz und synthetische Creator-Konten.

## Laufzeit

- Website: `http://localhost:10001` beziehungsweise IPv4-Fallback `http://127.0.0.1:10001`
- PostgreSQL: `127.0.0.1:64549`, Datenbank `postgres`, lokaler Benutzer `cfs_local_14_9`
- Laufzeitverzeichnis: `%TEMP%\cfs-zockt-pg18-local-14-9-runtime`
- Die Passwortdatei wird nur von lokalen PowerShell-/PostgreSQL-Prozessen gelesen und nie ausgegeben.

## Read-only-Bereitschaft

```powershell
Invoke-RestMethod http://localhost:10001/api/ready
Invoke-RestMethod http://localhost:10001/api/integrations/status
```

Erwartet werden `ok=true`, verbundene lokale Datenbank und keine ausgegebenen Secrets. EventSub, Chat, Billing, Commerce und CFS AI bleiben deaktiviert.

## Regressionen

```powershell
npm.cmd run check
npm.cmd run test:publisher-preview
npm.cmd run test:creator-studios
npm.cmd run test:technical-shop-catalog
npm.cmd run test:local-instagram-persistence
npm.cmd run test:website-inventory
npm.cmd run test:publisher-pipeline
npm.cmd run test:native-render-e2e
npm.cmd run test:local-multistream

# Mit den bereits laufenden lokalen PG18-Variablen und explizitem CI-Opt-in:
npm.cmd run test:publisher-routes
```

Für Launcher/OBS werden ausschließlich statische Sicherheits-, Claim-, Output- und Read-only-Verträge ausgeführt. Eine echte OBS-Verbindung, ein Streamstart oder ein Provider-Upload gehört nicht in diesen lokalen Test.

## Native Medienabnahme

Die portable Installation wird ausschließlich über lokale Pfade aktiviert. Die Werte niemals ausgeben oder committen:

```powershell
$env:CFS_FFMPEG_PATH = 'C:\Users\<Benutzer>\Desktop\CFS_Zockt HUD Studio\resources\video-studio\bin\ffmpeg\ffmpeg.exe'
$env:CFS_FFPROBE_PATH = 'C:\Users\<Benutzer>\Desktop\CFS_Zockt HUD Studio\resources\video-studio\bin\ffmpeg\ffprobe.exe'
$env:CFS_NATIVE_MEDIA_ACCEPTANCE = 'yes'
node scripts/test-native-render-e2e.mjs
node scripts/test-publisher-pipeline.mjs
```

Erwartet werden reale H.264/AAC-Ausgaben, FFprobe-Validierung, horizontale und vertikale Varianten, Captions sowie das freigegebene runde CFS-Logo. Die Testartefakte werden danach aus dem temporären Uploadbereich entfernt.

## Persönlicher OBS-Read-only-Schritt

OBS 33.0.1 lokal starten, obs-websocket ausschließlich lesend aktivieren und das lokale Passwort nur als Prozessumgebungsvariable `CFS_OBS_TEST_PASSWORD` setzen. Danach `node launcher/test/obs-real-smoke.mjs` ausführen. Keine Szenen, Quellen, Streams oder sonstige OBS-Zustände verändern; Passwort und Ausgabe nicht teilen.

## Multi-Publisher-Test

1. Mit einem synthetischen Creator-Konto `/pages/integrations.html` öffnen.
2. Ein eigenes Video oder einen Clip aus der Mediathek auswählen.
3. Mindestens ein Zielprofil wählen und `VORSCHAU PRÜFEN` ausführen.
4. Pro Ziel die Formatdaten und die ehrlichen Blocker prüfen.
5. `ENTWURF SPEICHERN` ausführen und die Wiederaufnahme/Entwurfsanzahl prüfen.
6. Erwartet: `mode=preview_only` beziehungsweise `draft_only`, `can_publish=false`, kein Upload, kein Provider-Request.
7. Mit der Schaltfläche `VORBEREITUNGSJOB EINREIHEN` einen lokalen Queue-Job anlegen. Erwartet: per-Ziel-Metadaten, `status=queued`, danach lokale Mock-Vorbereitung mit `status=completed`; `publish_enabled=false` und `external_upload_attempted=false`.

## Lokaler Multistream-Test

Im Stream Studio `LOOPBACK-TEST AUSFÜHREN` ausführen. Die Anwendung sendet nur synthetische Daten an isolierte `127.0.0.1`-Ziele. Erwartet werden drei abgeschlossene Ziele, ein Payload-Hash und kein externer Live- oder OBS-Schreibzugriff. Der Test `test:local-multistream` prüft zusätzlich die Fehlerisolation eines künstlich ausgefallenen Ziels.

## Aufräumen

Synthetische Konten, Projekte und Testmedien nach einer Abnahme accountgebunden entfernen. Keine Produktionsdatenbank und keine externen Konten verwenden.

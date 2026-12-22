# Website 3 – lokale Testanleitung (Auftrag 14.11)

Stand: 18.12.2026. Diese Anleitung verwendet ausschließlich eine isolierte PostgreSQL-18.6-Instanz und synthetische Creator-/Admin-Konten.

## Laufzeit

- Website: `http://localhost:10001` beziehungsweise IPv4-Fallback `http://127.0.0.1:10001`
- PostgreSQL: `127.0.0.1:64549`, Datenbank `postgres`, lokaler Benutzer `cfs_local_14_9`
- Laufzeitverzeichnis: `%TEMP%\cfs-zockt-pg18-local-14-9-runtime`
- Die Passwortdatei wird nur von lokalen PowerShell-/PostgreSQL-Prozessen gelesen und nie ausgegeben.

## Read-only-Bereitschaft

```powershell
Invoke-RestMethod http://localhost:10001/api/ready
```

Erwartet werden `ok=true` und eine verbundene lokale Datenbank. `GET /api/integrations/status` ist kontogeschützt: ohne Sitzung ist HTTP 401 mit `AUTHENTICATION_REQUIRED` korrekt; mit gültiger lokaler Testsitzung ist HTTP 200 mit `integrations.storage.uploadsEnabled` als Boolean zu erwarten. Der Endpunkt liefert keine weiteren Provider- oder Konfigurationswerte. Prüfe ihn nach der Anmeldung über die Studio-Oberfläche beziehungsweise im authentifizierten Browserkontext; keine Sitzungscookies in PowerShell-Verlauf, Dateien oder Berichte kopieren. EventSub, Chat, Billing, Commerce und CFS AI bleiben deaktiviert.

## Isolierte lokale Creator-/Admin-Abnahme

Voraussetzungen: PostgreSQL 18.6 ist lokal installiert; die ursprüngliche Datenbank und vorhandene Website-Prozesse bleiben unberührt. Es werden ausschließlich synthetische `example.test`-Konten und die vom Runner neu erzeugte temporäre Datenbank verwendet.

In einem normalen Windows-PowerShell-Fenster ohne Administratorrechte:

```powershell
if ($env:DATABASE_URL -or $env:WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL -or $env:NEON_DATABASE_URL -or $env:TIKTOK_REVIEW_DATABASE_URL -or $env:RENDER) {
  throw 'Abbruch: erst eine getrennte PowerShell ohne externe Datenbank-/Providerkonfiguration öffnen.'
}
$env:CFS_LOCAL_INTERACTIVE_ACCEPTANCE = 'yes'
npm.cmd run local:interactive
```

Der Runner prüft vorab, dass `127.0.0.1:64549` und `127.0.0.1:10001` frei sind; bei Belegung stoppt er, ohne den belegenden Prozess anzuhalten. Er erzeugt eine temporäre PostgreSQL-18.6-Instanz, wendet ausschließlich registrierte Migrationen 001–037 darauf an und erstellt synthetische Creator-/Admin-Konten. Anmeldung, Rollen, CSRF, Launcher-Paarung, Heartbeat und Widerruf werden lokal geprüft. Keine bestehende PostgreSQL-Installation, fremde Datenbank oder externe Provider werden verändert. Während der interaktiven Sitzung beide Ausgaben der Runner-Konsole privat behandeln; synthetische Anmeldedaten nicht in Berichte kopieren. Mit Ctrl+C kontrolliert beenden und auf die bestätigte Bereinigung warten.

Nach erfolgreichem Start im angemeldeten Creator-Browser nacheinander diese neun Studioseiten öffnen und jeweils den Statushinweis prüfen: Audio Studio, Cut Studio, Media Converter, Shop Studio, Stream Maker, Stream Studio, Universal Builder, Website Studio und Widget Studio. HTTP 200 muss den tatsächlichen Boolean-Status zeigen. Bei `false` muss der Hinweis erklären, dass eine lokale Vorschau keine dauerhafte Mediathek-Speicherung ist. Bei `true` darf der Deaktivierungshinweis nicht erscheinen. Abmelden oder eine abgelaufene Sitzung muss den Status wieder unbekannt/sicher behandeln; es darf kein erfolgreicher Speichervorgang behauptet werden.

### Authentifizierte lokale Performance-Messung

Diese optionale Messung benötigt die oben gestartete datenbankgestützte Website auf `127.0.0.1:10001` und das synthetische Creator-Konto aus derselben temporären Sitzung. In einem zweiten PowerShell-Fenster Zugangsdaten verdeckt einlesen; das Passwort wird nur kurz als Prozessumgebungsvariable an das lokale Messskript übergeben, nie ausgegeben:

```powershell
$env:CFS_LOCAL_PERF_ALLOW_AUTH = 'yes'
$env:CFS_LOCAL_PERF_BASE_URL = 'http://127.0.0.1:10001/'
$env:CFS_LOCAL_PERF_TEST_EMAIL = Read-Host 'Synthetische Creator-E-Mail aus der lokalen Runner-Konsole'
$securePassword = Read-Host 'Synthetisches Creator-Passwort' -AsSecureString
$passwordBstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:CFS_LOCAL_PERF_TEST_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordBstr)
  node scripts/measure-local-performance.mjs
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordBstr)
  Remove-Item Env:CFS_LOCAL_PERF_TEST_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CFS_LOCAL_PERF_TEST_EMAIL, Env:CFS_LOCAL_PERF_BASE_URL, Env:CFS_LOCAL_PERF_ALLOW_AUTH -ErrorAction SilentlyContinue
  $securePassword.Dispose()
}
```

Das Skript akzeptiert nur Loopback-Port 10001 und `@example.test`, meldet sich regulär an, verifiziert `/api/account/me`, misst ausschließlich echte HTTP-200-Antworten des authentifizierten Statusendpunkts und meldet anonyme HTTP-401 separat als erwartete Zugriffssperre. Es beendet die eigene synthetische Sitzung und bestätigt die anschließende 401-Antwort. Ohne diese Freigabevariablen misst der isolierte No-DB-Modus nur öffentliche Endpunkte; der authentifizierte Status bleibt ausdrücklich `NOT_MEASURED`.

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

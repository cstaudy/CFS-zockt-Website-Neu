# Website-3 Launcher-Adapter

Diese erste ausführbare Integrationsgrundlage ist absichtlich unabhängig von
Electron und externen Laufzeitpaketen. Sie spricht ausschließlich die aktuellen
Website-3-Launcherpfade an:

- `POST /api/launcher/devices/register`
- `POST /api/launcher/heartbeat`
- `GET /api/launcher/jobs`
- `PUT /api/launcher/jobs/:id`

Die Bestätigung des einmaligen Codes bleibt eine Aktion des angemeldeten
Website-Kontos über `/api/creator/launcher/device-link/confirm`. Der Adapter
zeigt nur die vom Server gelieferte, auf dieselbe HTTPS-Origin geprüfte
Bestätigungs-URL an und sendet keine globalen Bridge-Schlüssel.

## Credential-Sicherheit

Nach der Registrierung wird das per TLS gelieferte `cfsd_...`-Gerätecredential
nicht geloggt und nicht in einer UI-Antwort weitergereicht. Ein ausgelieferter
Electron-Host muss `createSafeStorageCredentialStore` mit Electron
`safeStorage`, `fs/promises`, `app.getPath("userData")` als `userDataPath` und
einem darunter liegenden Credential-Pfad injizieren. Der Adapter verweigert
Pfade außerhalb dieses Verzeichnisses und den Betrieb ohne Secure-Store; der
Memory-Store ist ausschließlich für Tests.

Das Credential ist serverseitig ausschließlich mit dem dedizierten
`LAUNCHER_DEVICE_SIGNING_SECRET` HMAC-signiert, an die Geräte-ID gebunden und
läuft ab. Der Legacy-Bridge-Modus ist ein separat gesetztes
`LAUNCHER_LEGACY_BRIDGE_ENABLED=true`-Rolloutflag und wird niemals als
Signierschlüssel wiederverwendet. Jeder API-Aufruf prüft zusätzlich den
aktiven Datenbankstatus; ein Widerruf wirkt daher sofort. Die Erneuerung
erfolgt bewusst über eine neue Geräteverknüpfung und nicht über eine stille
Schlüsselrotation.

## Electron-Host

Der aktuelle Host liegt in `main.js`, `preload.js` und `renderer/`. Electron
`45.5.0` wird ausschließlich projektlokal über `launcher/package-lock.json`
verwendet. Der Main-Prozess besitzt die Website-Verbindungen und den
Credential-Speicher; der Renderer erhält nur die explizite `cfsLauncher`-
Preload-API. `contextIsolation`, `nodeIntegration=false`, `sandbox` und
`webSecurity` bleiben aktiv. Navigation und neue Fenster sind fail-closed.
`npm ci` führt zusätzlich `scripts/install-electron.cjs` aus, damit der
projektlokale Runtime-Bestandteil vorhanden ist. Dieses Skript entfernt
`ELECTRON_RUN_AS_NODE` ausschließlich aus dem Installations-Child-Prozess;
es ändert keine globale Umgebung und verwendet keinen Sandbox-Bypass.

Lokale Befehle:

- `npm.cmd --prefix launcher install --cache <temp-cache> --no-audit --no-fund`
- `npm.cmd --prefix launcher start`
- `npm.cmd --prefix launcher run check`
- `npm.cmd --prefix launcher test`
- `npm.cmd --prefix launcher run smoke`

Der Smoke-Test nutzt ausschließlich ein lokales synthetisches Backend und ein
temporäres Profil. Bei Windows-ACLs ohne `ALL APPLICATION PACKAGES` wird die
Sandbox nicht abgeschaltet; der Test bleibt dann BLOCKED.

## OBS-Grundfunktionen

`ObsReadOnlyController` erlaubt ausschließlich die lesenden OBS-WebSocket-
Anfragen `GetVersion`, `GetSceneList`, `GetCurrentProgramScene`,
`GetInputList` und `GetInputSettings`. Nicht-lokale `ws://`-Verbindungen,
URLs mit Credentials/Query-Daten sowie Schreibanfragen werden abgelehnt.
Passwörter verlassen nur die lokale OBS-Authentifizierungsnachricht und werden
weder in Snapshots noch in Logs oder Website-Anfragen aufgenommen.

Der Adapter claimt ausschließlich `cut_export`-Jobs. Er startet keine lokalen
Programme, führt keine unbekannten Jobarten aus und ändert keine OBS-Szene.

`npm test` simuliert Website-3 und OBS vollständig; `npm run check` prüft die
Quellsyntax. Electron wird nur projektlokal und reproduzierbar aus dem
Launcher-Lockfile installiert. Es gibt weiterhin keine automatische
Aufnahme, Streamveröffentlichung, Szenenänderung oder unbekannte Jobausführung.

Für eine echte lokale OBS-Abnahme stellt `test/obs-real-smoke.mjs` nur ein
synthetisches Passwort über die temporäre Prozessumgebung
`CFS_OBS_TEST_PASSWORD` bereit. Das Passwort wird nicht ausgegeben oder
gespeichert. Der Harness prüft Authentifizierung, Read-only-Requests,
Disconnect und Reconnect; OBS muss lokal auf `127.0.0.1:4455` mit einem
separaten Testprofil laufen.

Fehlertexte aus dem OBS-Transport und aus fehlgeschlagenen Requests werden vor
der Statusanzeige gegen das aktive Passwort redigiert. `GetInputSettings` ist
nur Teil der lokalen Read-only-Allowlist; Rohantworten und sensible
Einstellungsdaten werden nicht an den Renderer oder die Website weitergereicht.

# Launcher-/OBS-Kompatibilitätsprüfung

Stand: 2026-11-28
Website 3: `security/staging-neon-tls-20261125`, Ausgangs-HEAD `1d67ce9ef3c68e4430daaede4a309bdca0b12efb`
Lesereferenz: `cstaudy/cfs-zockt-Website-main`, Commit `e6af25b9701ffaaf808e12d0e0c7300efe2a8fe5`, Launcher `0.47.31`

## Ergebnis

Die vorhandene Website-3-Launcher-Architektur ist serverseitig sicherheitsseitig abgenommen. Der Desktop-Launcher aus der Referenz ist jedoch nicht drop-in-kompatibel: Er erwartet einen anderen Device-Link-Ablauf und signierte `/api/bridge/*`-Routen, die Website 3 bewusst nicht vortäuscht. Es wurden keine alten Backend- oder Website-Dateien übernommen.

Die erste Integration bleibt deshalb auf die vorhandenen Website-3-Verträge begrenzt. Ein Protokolladapter und ein Desktop-Paket benötigen einen eigenen Integrationsschritt mit neuer Vertrags-/Migrationsprüfung.

## API-Kompatibilität

| Bereich | Referenz 0.47.31 | Website 3 | Entscheidung |
|---|---|---|---|
| Device-Link | `POST /api/launcher/device-link/start` und `POST /api/launcher/device-link/poll`; per-Gerät `device_secret` und danach `bridge_token` | `POST /api/launcher/devices/register`, authentifizierte Web-Bestätigung unter `/api/creator/launcher/device-link/confirm` | Nicht mischen; Website-3-Vertrag beibehalten |
| Geräteauthentifizierung | Bearer-Token `cfsb_*`, signierte POSTs mit Timestamp, Nonce und HMAC | Shared constant-time Bridge-Secret plus gültige Geräte-UUID; aktives Gerät und Konto werden serverseitig geprüft | Bestehende Architektur verwenden; kein Token-Bypass |
| Heartbeat | `/api/bridge/widget-studio/heartbeat`, umfangreiche Capability-Payload | `/api/launcher/heartbeat`, aktives Gerät, Konto, OBS-Status und Version | Website-3-Heartbeat bleibt maßgeblich |
| Geräteverwaltung | Lokaler Link-/Token-Zustand im Launcher | `launcher_devices`, Web-Bestätigung, Status `pending/active/revoked` | Bestehende Datenbankverwaltung verwenden |
| Exportjobs | Viele `/api/bridge/cut-studio/*`-Operationen | `cut_export`-Jobs mit Migration 027 und exakt bindendem `claimed_by_device` | Nur bekannte Exportjobs zulassen |
| Unbekannte Aufträge | Referenz besitzt zahlreiche Action-/Event-Pfade | Website 3 führt keine unbekannten Desktop-Aufträge automatisch aus | Fail-closed beibehalten |

## Referenzkomponenten

| Datei | Befund | Status |
|---|---|---|
| `launcher/package.json` | Electron 38.0.0, electron-builder 26.0.12, electron-updater 6.6.2, tiktok-live-api 1.4.9 | Nur geprüft; keine Abhängigkeit übernommen |
| `main.js` / `preload.js` | `contextIsolation=true`, `nodeIntegration=false`, `sandbox=true`, allowlistartige IPC-Methoden; externe Fenster nur über HTTPS | Sicherheitsmuster geeignet, aber keine pauschale Dateiübernahme |
| `bridge-client.js` | HMAC-signierte Requests, Replay-/Zeitfelder, `/api/bridge/*`, Event-Spool und viele Creator-Funktionen | Protokoll nicht kompatibel; keine Aktivierung ohne Adapter |
| `device-link-client.js` | Start/Poll-Vertrag mit verschlüsseltem lokalem Linkzustand | Nicht kompatibel mit Website-3-Routen |
| `obs-websocket-controller.js` | OBS-Auth-Challenge, `ws://` nur localhost, `wss://` für entfernte Hosts, Scene-/Source-Erkennung; enthält auch schreibende Requests | Read-only-Subset für später vorgesehen; keine produktive OBS-Änderung |
| `obs-doctor.js` | URL-Allowlist, Redirect-Grenzen, Größenlimit, Secret-Redaktion | Sicherheitslogik als Referenz dokumentiert |
| `stream-engine.js` | Lokales FFmpeg, Windows-Capture, Audio-/Multistream- und Recording-Pfade | BLOCKIERT; keine lokale Engine im Website-3-Checkout nachgewiesen |
| `stream-credential-store.js` | Electron `safeStorage`, atomare Datei, kein Klartext-Secret in der öffentlichen Projektion | Geeignetes Muster; nicht in Website-Serverdaten übernehmen |
| `cut-media-engine.js` | Lokale FFmpeg-Analyse und Exporte | Website 3 nutzt serverseitige Jobs; Desktop-Engine offen |
| `recording-handoff-store.js` | Lokale Dateipfade und atomare JSON-Speicherung | Nicht als Cloud-Persistenz ausgeben |
| `application-audio-source-manager.js` | Windows-Hilfsprozess für Prozess-Audio | BLOCKIERT; kein verifizierter Helper im aktuellen Checkout |
| `update-manager.js` | `electron-updater`, manueller Download, Installation nur packaged | BLOCKIERT; Website 3 veröffentlicht derzeit keinen Launcher-Release |

Die elf angeforderten Referenzdateien wurden am angegebenen Commit vollständig gelesen. Inventar der Referenzdatei-Längen: `main.js` 2731 Zeilen, `preload.js` 142, `bridge-client.js` 768, `device-link-client.js` 57, `obs-websocket-controller.js` 406, `obs-doctor.js` 182, `stream-engine.js` 876, `stream-credential-store.js` 172, `cut-media-engine.js` 824, `recording-handoff-store.js` 100, `application-audio-source-manager.js` 613 und `update-manager.js` 161.

## Sicherheitsbewertung

- Die Website-3-Authentifizierung verwendet `src/launcher-auth.js` mit constant-time Digest-Vergleich und fail-closed Verhalten.
- Heartbeat, Job-Claim und Statusupdate verlangen ein aktives Gerät mit zugehörigem Konto.
- Gerätebestätigung ist einmalig und wird parallel getestet; der transaktionale Widerruf ist als PG18-E2E-Regressionsfall ergänzt. Der positive Lauf ist lokal wegen fehlender isolierter DB blockiert.
- Beim Widerruf werden `claimed`-Jobs zurückgestellt und `processing`-Jobs fehlgeschlagen markiert; kein Job bleibt an einem widerrufenen Gerät gebunden.
- Lokale Provider-/OBS-Geheimnisse gehören ausschließlich in OS-geschützten Desktop-Speicher. Website-3-APIs geben keine solchen Geheimnisse aus.
- Für einen späteren Referenzadapter müssen Token-Hash/Revocation, Nonce-Replay-Schutz, Ablauf, Session-Invalidierung und ein neues Migrations-/Ledgerkonzept separat abgenommen werden. Migration 026 bleibt unverändert Release-Blocker.

## OBS-Grundintegration

Die aktuelle Website bietet einen sicheren Browser-Source-Assistenten und zeigt `obs_connected` nur als Launcher-Evidence an. Eine lokale OBS-WebSocket-Verbindung ist im Website-3-Server nicht implementiert. Damit werden weder OBS-Verbindung noch sichtbarer Stream vorgetäuscht.

Für die nächste isolierte Desktopprüfung ist zuerst ausschließlich dieses Request-Subset freizugeben:

- `GetVersion`
- `GetSceneList`
- `GetCurrentProgramScene`
- `GetInputList`
- `GetInputSettings`

`SetCurrentProgramScene`, `SetInputSettings` und `CreateInput` aus der Referenz bleiben bis zu einer separaten Freigabe gesperrt. Eine simulierte/isolierte OBS-Instanz war in dieser Umgebung nicht verfügbar; die Abnahme bleibt daher `BLOCKIERT`.

## Abhängigkeiten und Lizenzen

Die Referenzmanifest-Datei wurde gelesen. Die vier genannten Electron-/Provider-Abhängigkeiten wurden nicht in Website 3 übernommen, nicht installiert und nicht in `package.json` oder `package-lock.json` geändert. Eine vollständige Lizenzfreigabe ist daher erst vor einer tatsächlichen Desktop-Übernahme erforderlich; aktuell besteht kein neuer Lizenz- oder Lieferumfang im Website-3-Commit.

## Nächste sichere Schritte

1. Separaten Desktop-Adaptervertrag für Device-Link, Bearer-Token, Signatur, Nonce und Revocation entwerfen.
2. Isolierte Migration/PG18-Tests für Link-Ablauf, Token-Hash, Replay und Session-Invalidierung ergänzen; Migration 026 nicht umschreiben.
3. Minimalen read-only OBS-Controller mit Fake-WebSocket testen.
4. Erst danach den Desktop-Launcher als getrenntes, signiertes Paket aufnehmen.

Es wurden keine produktiven Datenbanken, Produktionsdienste, OBS-Konfigurationen, Launcher-Releases oder externen Zugangsdaten verändert.

## Auftrag 07 – ausgeführter Website-3-Adapter

Die geplante Adapterarbeit wurde am 2026-11-29 selektiv umgesetzt. Die
ausführbaren Dateien liegen im aktuellen Hauptrepository unter `launcher/`;
die alte Referenzimplementierung wurde nicht kopiert und Electron wurde nicht
installiert.

| Bereich | Ergebnis |
|---|---|
| Website-3-Register/Pairing | `Website3Client` ruft `/api/launcher/devices/register` auf, speichert das Credential sicher und verwendet die vom Server auf dieselbe Origin geprüfte Bestätigungs-URL. Die Webbestätigung bleibt `/api/creator/launcher/device-link/confirm`. |
| Heartbeat/Jobs | Der Client verwendet `/api/launcher/heartbeat`, `/api/launcher/jobs` und `/api/launcher/jobs/:id`; nur `cut_export` wird geclaimt, unbekannte Jobarten werden verworfen. |
| Geräteauthentifizierung | `cfsd_`-Credential mit Server-HMAC, Ablauf, UUID-Bindung und bestehender aktiver DB-Prüfung. Der Client enthält kein globales Bridge-Secret. |
| Credential-Speicher | `safeStorage`-Injektionsgrenze mit atomarem verschlüsseltem Record; Memory-Store nur im Test. |
| OBS | Read-only-Controller mit Challenge-Auth für Version, Szenen, aktuelle Szene, Inputs und Browserquellen; Schreibrequests, unsichere URLs und Passwort-Leaks werden abgewiesen. |
| Tests | `npm.cmd --prefix launcher run check`, `npm.cmd --prefix launcher test` (7/7), Token-Regression und vollständiges `npm.cmd run check` PASS. |

Die reale PostgreSQL-18-Parallelabnahme, eine echte OBS-Instanz, Windows-
IPC/Sandbox, Electron-Lizenzprüfung und ein signierter Installer bleiben
BLOCKIERT. Migration 026 bleibt Release-Blocker. Ein Push oder Deployment ist
nicht Teil dieser lokalen Arbeit.

Die Nachbesserung aus Review #125 trennt den neuen
`LAUNCHER_DEVICE_SIGNING_SECRET` vom Legacy-Schlüssel. Legacy-Authentifizierung
ist nur mit `LAUNCHER_LEGACY_BRIDGE_ENABLED=true` aktiv und wird bei gemischten
Headern abgelehnt. Heartbeat-Zustände, Redirect-/Timeout-/Antwortgrenzen,
Origin-Bindung, Claim-Lebenszyklus und OBS-Handshake-Generationen sind
zusätzlich regressionsgetestet.

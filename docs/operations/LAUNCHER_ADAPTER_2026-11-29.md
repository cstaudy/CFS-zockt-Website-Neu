# Website-3 Launcher-Adapter – Auftrag 07

Stand: 2026-11-29
Branch: `security/staging-neon-tls-20261125`
Lokaler Ausgangs-HEAD: `453c5a820ccd663cc27dc951f6d19ab8e1a79189`

## Ergebnis

Eine erste ausführbare, dependency-freie Integrationsgrundlage liegt im
Hauptrepository unter `launcher/`. Sie verwendet den Website-3-Vertrag und
keine alten `/api/bridge/*`-Routen. Der Code startet keine lokalen Prozesse,
führt keine unbekannten Aufträge aus und verändert keine OBS-Szene.

Der angemeldete Website-Benutzer bestätigt den einmaligen Code weiterhin über
`/api/creator/launcher/device-link/confirm`. Der Desktop-Adapter registriert
das Gerät, speichert das vom Server erhaltene Credential im injizierten
Secure-Store und prüft die Freischaltung über den bestehenden Heartbeat.

## Implementierte Komponenten

| Komponente | Status | Nachweis |
|---|---|---|
| Website-3 HTTP-Adapter | IMPLEMENTIERT / GETESTET | `launcher/src/website3-client.js`; Register, Heartbeat, Job-Claim und Job-Update |
| Gerätecredential | IMPLEMENTIERT / GETESTET | Server-HMAC, Geräte-ID-Bindung, Ablauf; keine globalen Bridge-Schlüssel im Adapter |
| Lokale Credential-Speicherung | IMPLEMENTIERT / GETESTET | `launcher/src/credential-store.js`; Electron-`safeStorage` wird injiziert, Klartext und Pfade außerhalb von `app.getPath("userData")` werden abgelehnt |
| Pairing-Runtime | IMPLEMENTIERT / GETESTET | `launcher/src/runtime.js`; Pairing, Heartbeat und expliziter Exportjob-Status |
| OBS WebSocket | IMPLEMENTIERT / GETESTET | `launcher/src/obs-readonly-controller.js`; Challenge-Auth und fünf lesende Requests |
| Simuliertes Backend/OBS | GETESTET | `launcher/test/adapter.test.mjs`, sieben Tests bestanden |
| Electron-Produktpaket | BLOCKIERT | Keine ungeprüfte Electron-Abhängigkeit oder Veröffentlichung übernommen |
| Realer OBS-/Windows-Lauf | BLOCKIERT | Keine isolierte lokale OBS-Testinstanz in dieser Umgebung |

## Sicherheitsentscheidungen

- Die Registrierungsroute erstellt nur eine rate-limitierte `pending`-Zeile.
  Ein Konto- oder Jobzugriff entsteht erst nach der einmaligen Bestätigung im
  angemeldeten Webkonto.
- Der Server signiert ein `cfsd_...`-Credential ausschließlich mit
  `LAUNCHER_DEVICE_SIGNING_SECRET`. Der Legacy-Bridge-Schlüssel wird niemals
  als Signierschlüssel wiederverwendet; die alte Authentifizierung ist nur mit
  dem expliziten `LAUNCHER_LEGACY_BRIDGE_ENABLED=true`-Rolloutflag aktiv.
  Kein Wert verlässt den Server.
- Das Credential läuft nach 30 Tagen ab, ist an die UUID im Header gebunden
  und wird bei jedem Heartbeat, Job-Claim und Statusupdate zusätzlich gegen
  `launcher_devices.status='active'` und das zugeordnete Konto geprüft.
- Ein Widerruf nutzt weiterhin die bestehende Transaktion: `claimed`-Jobs
  gehen zurück auf `queued`, `processing`-Jobs werden fehlgeschlagen markiert
  und von `claimed_by_device` gelöst. Ein Client behält die Claim-ID bis zum
  bestätigten Terminalstatus; Netzwerkfehler lösen keinen automatischen
  Wiederholungsversuch aus.
- Die Erneuerung erfolgt bewusst über eine neue Geräteverknüpfung. Es gibt
  keine stille oder unkontrollierte Schlüsselrotation.
- Die Website-3-Clientdateien enthalten weder `LAUNCHER_BRIDGE_SECRET` noch
  `x-cfs-launcher-secret`; Redirects, Timeouts, Antwortgrößen und Credential-
  Origin werden fail-closed geprüft. Unbekannte Jobarten werden ignoriert.
- OBS erlaubt nur `GetVersion`, `GetSceneList`, `GetCurrentProgramScene`,
  `GetInputList` und `GetInputSettings`. Schreiboperationen werden vor dem
  Versand abgelehnt; Passwörter erscheinen nicht in Snapshots oder Logs.
- Es wurde keine neue Datenbankmigration hinzugefügt. Migration 026 bleibt
  unverändert Release-Blocker; Migration 027 muss im Ziel-Ledger vorhanden
  sein, bevor ein Launcher-Release überhaupt in Betracht kommt.

## Tests

Erfolgreich ausgeführt:

- `npm.cmd --prefix launcher run check`
- `npm.cmd --prefix launcher test` – 7/7 Tests PASS
- `node scripts/test-launcher-auth-playstation.mjs` – Legacy-Kompatibilität,
  HMAC-Gerätebindung, Ablauf und Manipulationsprüfung PASS
- `npm.cmd run check` – vollständige Website-3-Testkette PASS
- `git diff --check` – PASS

Die lokale PowerShell-Ausführungsrichtlinie blockiert `npm.ps1`; deshalb wurde
der unveränderte Windows-Wrapper `npm.cmd` verwendet. Es wurden keine
Systemrichtlinien, Programme, Datenbanken oder Produktionszugänge geändert.

## Offene Grenzen

- Die positive PostgreSQL-18-Integration mit realem HTTP-Server, synthetischen
  Konten und parallelen Claim-/Widerrufstransaktionen bleibt CI-/isoliert-
  datenbankabhängig und wurde nicht als lokal bestanden ausgegeben.
- Die Referenzabhängigkeiten Electron 38, `electron-builder`,
  `electron-updater` und `tiktok-live-api` wurden nur gelesen, nicht
  installiert oder übernommen. Eine Lizenz- und Paketfreigabe ist vor einem
  tatsächlichen Desktop-Paket erforderlich.
- Ein echter OBS-WebSocket-Server, Windows-Sandbox-/IPC-Abnahme und
  signierter Installer wurden nicht ausgeführt.
- Der lokale Commit ist noch nicht gepusht. Ein Push bleibt bis zur
  ausdrücklichen Freigabe ausgeschlossen.

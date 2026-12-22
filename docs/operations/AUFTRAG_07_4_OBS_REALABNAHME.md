# Auftrag 07.4 – OBS-Realabnahme und Windows-Laufzeitnachweis

Datum: 2026-11-29

Status: **PASS für den dokumentierten externen Electron-Smoke und lokale
Read-only-Regressionen; OFFEN für einen echten OBS-WebSocket-Handschlag**

## Ausgangslage und Schutzgrenzen

- Repository: `CFS-zockt-Website-Neu`
- Branch: `security/staging-neon-tls-20261125`
- Ausgangs-HEAD: `75ddf8d95e5f36922d25e91781d114fe704e7894`
- Staging-Remote: `3f9bd3a220890946def60ebb19604d2a36a4beb0`

Es gab keinen Push, Merge, Deployment, Produktionsdatenbankzugriff,
Migrationsänderung, OBS-Profiländerung, Streamstart, Aufnahme, Szenenwechsel,
ACL-Eingriff oder `--no-sandbox`-Aufruf. Migration 026 bleibt Release-Blocker.

## Tatsächlicher externer Windows-Nachweis

Der Benutzer hat außerhalb der Codex-Ausführungsumgebung in einer normalen
Windows PowerShell den bestehenden Befehl ausgeführt:

```powershell
npm.cmd --prefix launcher run smoke
```

Tatsächliches Ergebnis:

```text
Electron smoke PASS: Electron 45.5.0, Chromium 156.0.8078.109,
safeStorage/IPC/renderer checks passed.
$LASTEXITCODE = 0
```

Dieser Befund wird als echter externer Windows-Laufzeitnachweis dokumentiert.
Er umfasst den vorhandenen Smoke-Scope, aber nicht automatisch jede mögliche
GUI-, Lebenszyklus- oder OBS-Prüfung. Die Codex-interne ACL-/AppContainer-
Blockade bleibt als Umgebungsbeschränkung bestehen.

## OBS-Bestandsprüfung

| Komponente | Befund |
|---|---|
| OBS Studio | `33.0.1`, installiert unter `C:\Program Files\obs-studio` |
| OBS-Prozess | während der Prüfung nicht gestartet |
| obs-websocket-Binärdatei | `C:\Program Files\obs-studio\core\obs-websocket\obs-websocket.dll` vorhanden |
| obs-websocket-Version | Binärstring `5.7.6` gefunden; Live-Handshake-Version noch nicht bestätigt |
| Testprofil | kein isoliertes aktives Profil vorhanden; produktives/default Profil wurde nicht verändert |
| WebSocket-Port | Controller erwartet lokal `ws://127.0.0.1:4455`; v5 verwendet standardmäßig Port 4455 |

Die lokale Read-only-Implementierung liegt in
`launcher/src/obs-readonly-controller.js`. Die vorhandenen Statusabfragen sind:

- `GetVersion`
- `GetSceneList`
- `GetCurrentProgramScene`
- `GetInputList`
- `GetInputSettings`

Beim initialen `refresh()` werden die ersten vier Abfragen ausgeführt.
`GetInputSettings` bleibt für eine explizite lesende Abfrage allowlisted. Alle
Anfragen laufen als OBS-WebSocket-v5-Request (`op: 6`). Hello/Identify (`op: 0`,
`op: 1`, `op: 2`) dienen ausschließlich dem Handshake.

Die offizielle obs-websocket-Dokumentation beschreibt den v5-Protokollwechsel
und den Standardport 4455 ([obs-websocket Releases](https://github.com/obsproject/obs-websocket/releases)).
Die OBS-Installation 33.0.1 ist zusätzlich im offiziellen OBS-Releasebestand
nachvollziehbar ([OBS Studio 33.0.1](https://github.com/obsproject/obs-studio/releases)).

## Read-only-Sicherheitsnachweis

Die Allowlist enthält ausschließlich die fünf oben genannten Request-Typen.
Schreibanfragen wie `SetCurrentProgramScene`, Streaming-, Aufnahme-,
Audio-, Szenen-, Quellen-, Profil- oder Replay-Buffer-Operationen werden vor
dem Versand abgelehnt. Der Regressionstest erfasst alle tatsächlich gesendeten
Mock-Requests und prüft, dass jeder `op: 6`-Request in der Allowlist liegt.

Das OBS-Passwort wird nur für die lokale Identify-Nachricht verwendet. Es wird
nicht in Snapshots, Renderer-Projektionen oder Logs ausgegeben. Die Renderer-
Eingabe wird nach dem Verbindungsversuch geleert. OBS-Fehler werden jetzt als
bereinigte Statusmeldung angezeigt, ohne Credentials zu projizieren.

## Lokale Regressionen

- Website-/Launcher-/OBS-Mock-Tests: PASS, 18/18
- OBS-Handshake, Authentifizierung, Timeout, stale Socket, Disconnect und
  Transportfehler: PASS im simulierten WebSocket-Test
- Read-only-Allowlist einschließlich `GetInputSettings`: PASS
- IPC-/Electron-Sicherheitsvertrag: PASS
- `npm.cmd --prefix launcher run check`: PASS
- `npm.cmd run check`: PASS
- Auth-/Claim-/HTTPS-Verträge: PASS
- `git diff --check`: PASS
- Secret-/Schlüssel-/Dump-Scan: PASS

Diese Ergebnisse sind keine echte OBS-Instanz. Eine `OBS_REAL_SMOKE_PASS`-
Ausgabe wurde in der Codex-Umgebung nicht behauptet.

## Manueller echter OBS-Abnahmeweg

1. OBS Studio normal als Benutzer öffnen.
2. Ein separates Profil und eine separate Szenensammlung anlegen, zum Beispiel
   `CFS-Zockt-OBS-Realtest`. Keine Streaming- oder Aufnahmeziele konfigurieren.
3. In den OBS-WebSocket-Servereinstellungen die lokale Verbindung aktivieren,
   Port `4455` beibehalten und Authentifizierung mit einem synthetischen,
   lokalen Testpasswort aktivieren. Das Passwort niemals in Chat, Git oder
   Logs übertragen.
4. Aus dem Repository in PowerShell 5.1 den folgenden geschützten Wrapper
   ausführen. Das Passwort bleibt nur in der Prozessumgebung des Kindprozesses
   und wird danach gelöscht:

```powershell
$secure = Read-Host 'Synthetisches OBS-Testpasswort' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:CFS_OBS_TEST_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  node launcher\test\obs-real-smoke.mjs
  $code = $LASTEXITCODE
} finally {
  Remove-Item Env:CFS_OBS_TEST_PASSWORD -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
exit $code
```

Erwartet wird:

```text
OBS_REAL_SMOKE_PASS { ... "wrongPasswordRejected":true, ... }
```

Der Harness prüft Verbindung, Hello/Identify, falsches Passwort, vorhandene
Statusabfragen, Read-only-Request-Typen, Disconnect und Reconnect. Er startet
keinen Stream, keine Aufnahme und keine OBS-Schreiboperation.

Danach kann optional die Launcher-Oberfläche mit
`npm.cmd --prefix launcher start` geöffnet werden. Nur `ws://127.0.0.1:4455`
und das synthetische Passwort verwenden; `OBS LESEN`, Fehlerstatus,
Disconnect und geleertes Passwortfeld prüfen. Bei einem laufenden Testprofil
keine produktiven Website-Origin- oder Providerdaten eintragen.

Timeouts und stale-Socket-Ereignisse sind bereits im Mock-Test abgedeckt. Ein
echter Timeout-/Netzunterbrechungstest bleibt manuell, falls der Benutzer OBS
während einer laufenden Verbindung beendet und anschließend kontrolliert
reconnectet.

## Nachtrag Auftrag 07.5

Die technische Sicherheitsgrenze wurde weiter konsolidiert. Fehlertexte aus
OBS-Transport- und Request-Fehlern werden vor Speicherung und Anzeige gegen das
verwendete Passwort redigiert. Der Read-only-Request `GetInputSettings` bleibt
für den lokalen Vertragstest erlaubt, seine Rohantwort und sensible
Einstellungsfelder werden jedoch nicht in den Snapshot, Renderer-State, API-
Antworten oder Logs übernommen. Diese Eigenschaften sind durch Regressionen
abgesichert.

Der frühere echte OBS-Versuch bleibt **BLOCKIERT**: `OBS WebSocket connection
failed:` wurde gemeldet, ohne dass die Ursache in der Ausführungsumgebung
abschließend geklärt werden konnte. Es wird daher kein `OBS_REAL_SMOKE_PASS`
behauptet. Die offene Abnahme ist im Masterplan unter `OBS-002` geführt.

## Verbleibende Blockade und Rollback

Die echte OBS-WebSocket-Abnahme ist offen, weil in der Codex-Umgebung kein
isoliertes OBS-Testprofil läuft. Die konkrete nächste Aktion ist der oben
beschriebene lokale Benutzerlauf. Ein Rollback der lokalen Änderungen erfolgt
reversibel mit `git revert <finaler-Commit-SHA>`; kein Reset und kein Force-Push.

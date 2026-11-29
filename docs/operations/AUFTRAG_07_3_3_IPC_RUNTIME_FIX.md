# Auftrag 07.3.3 – IPC-Laufzeitfehler korrigieren

Datum: 2026-11-29

Status: **PASS für die lokale Korrektur und Regressionstests; BLOCKIERT für
die erneute reale Windows-Abnahme innerhalb der Codex-Umgebung**

## Ausgangsstand

- Repository: `CFS-zockt-Website-Neu`
- Branch: `security/staging-neon-tls-20261125`
- Ausgangs-HEAD: `aab29f80a983e8de0f4d5999b420f0fdb5c7941b`
- Erwarteter Remote-HEAD: `3f9bd3a220890946def60ebb19604d2a36a4beb0`
- Electron: `45.5.0`

Der Benutzer meldete einen erfolgreichen Prozessstart außerhalb der Codex-
Ausführungsumgebung. Electron erreichte `launcher:get-state`, scheiterte aber
mit `TypeError: frame?.url is not a function`. Der Stacktrace verwies auf
`trustedRendererEvent` in `launcher/main.js`. Dieser manuelle Befund wird als
Benutzerbeobachtung dokumentiert; er wurde nicht als eigener Realtest ausgegeben.

## Ursache

Die vorherige Implementierung behandelte `event.senderFrame.url` wie eine
Funktion:

```js
frame?.url?.()
```

Electron stellt `WebFrameMain.url` jedoch als readonly-String bereit. Die
offizielle API-Referenz bestätigt, dass `frame.url` eine `string`-Eigenschaft
ist: [Electron WebFrameMain.url](https://www.electronjs.org/docs/latest/api/web-frame-main/#frameurl-readonly).

Die bisherigen Vertragstests erkannten den Fehler nicht, weil sie die
Anwendung nur statisch auf `senderFrame` und Sicherheitsoptionen prüften. Es
gab keinen Laufzeitvertrag mit einem WebFrameMain-förmigen Objekt und einer
String-Eigenschaft `url`.

## Korrektur

Die Absenderprüfung liegt jetzt in `launcher/src/ipc-trust.js` und wird vom
Main-Prozess verwendet. Sie akzeptiert nur, wenn alle Bedingungen erfüllt sind:

1. `event.sender` ist exakt das erwartete `BrowserWindow.webContents`.
2. Der Sender ist vorhanden und nicht zerstört.
3. `event.senderFrame` ist exakt `sender.mainFrame`.
4. Frame und Sender sind nicht zerstört.
5. `frame.url` ist ein String und entspricht exakt der erlaubten lokalen
   `file:`-Renderer-URL.
6. Fehlende Objekte, ungültige Typen oder auslösende Getter führen zu `false`.

Die IPC-Allowlist, `contextIsolation`, `sandbox`, `nodeIntegration=false`,
`webSecurity` und der Fensterschutz wurden nicht abgeschwächt. GPU-Fehler wurden
nicht als JavaScript-Ursache behandelt und nicht durch eine GPU-Deaktivierung
umgangen.

## Regressionstests

`launcher/test/ipc-trust.test.mjs` prüft API-realistisch:

- positiven Mainframe mit `url` als String;
- die frühere falsche `url()`-Form als Ablehnung;
- fremden WebContents-Absender;
- vertrauenswürdige URL in einem Child-Frame;
- falsche URL;
- fehlende Frames;
- zerstörte Frames und Sender;
- auslösende Frame-Getter und fehlenden `mainFrame`.

Der API-Scan findet keine verbleibende Verwendung von `frame.url()` im Launcher.

## Tatsächliche Testergebnisse

- `npm.cmd --prefix launcher run check`: PASS
- `npm.cmd --prefix launcher test`: PASS, 18/18
- `npm.cmd run check`: PASS
- Auth-/Claim-/HTTPS-Verträge: PASS
- `git diff --check`: PASS nach Bereinigung
- Secret-Scan: PASS
- Electron-Smoke innerhalb Codex: BLOCKIERT mit dem bekannten
  `install_dir_access.cc:52`-/ACL-Fehler und Exitcode `2147483651`, bevor der
  IPC-Handler erreicht wird.

Damit ist nicht behauptet, dass die korrigierte IPC-Funktion bereits in einem
echten Windows-Electron-Fenster erfolgreich abgenommen wurde. Der Benutzer
soll den bestehenden Befehl nach diesem Commit außerhalb Codex erneut ausführen:

```powershell
npm.cmd --prefix launcher run smoke
```

Erst eine Ausgabe mit `ELECTRON_SMOKE_PASS` gilt als reale Abnahme.

Der Benutzer hat diesen externen Smoke-Test anschließend tatsächlich mit
Exitcode 0 ausgeführt. Die Ausgabe lautete:

```text
Electron smoke PASS: Electron 45.5.0, Chromium 156.0.8078.109,
safeStorage/IPC/renderer checks passed.
```

Damit ist der zuvor beobachtete `frame?.url is not a function`-Fehler im
bestätigten manuellen Lauf nicht mehr aufgetreten. Eine unabhängige OBS-
WebSocket-Abnahme ist davon getrennt und bleibt Gegenstand von Auftrag 07.4.

## Änderungen und Grenzen

- Neues Trust-Modul: `launcher/src/ipc-trust.js`
- Main-Prozess auf das Trust-Modul umgestellt.
- Electron-Vertragstest aktualisiert.
- API-realistische IPC-Regressionstests ergänzt.
- Entwicklungsübersicht, Feature-Matrix und Windows-Abnahmedokumentation
  aktualisiert.

Keine Produktionsdatenbank, Migration, ACL, Remote-Referenz, PR #124,
Zwischenrelease 01, Deployment oder produktive Zugangsdaten wurden verändert.

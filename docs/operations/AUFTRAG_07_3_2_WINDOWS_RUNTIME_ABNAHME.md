# Auftrag 07.3.2 – Windows-Electron-Laufzeitabnahme

Datum: 2026-11-29
Status: **BLOCKIERT für die echte Windows-Electron-Abnahme; PASS für Diagnose, Bootstrap, statische Sicherheit und simulierte Regressionen**

## Scope und Schutzgrenzen

Dieser Bericht betrifft ausschließlich `CFS-zockt-Website-Neu`. Es wurden kein
Push, Merge, Deployment, Produktionsdatenbankzugriff, keine Migration und keine
Änderung an PR #124 oder Zwischenrelease 01 durchgeführt. Es wurden weder
Windows-ACLs verändert noch Administratorrechte, `--no-sandbox`, TLS- oder
Credential-Sicherheitsprüfungen verwendet oder abgeschwächt. OBS blieb read-only.

## Baseline

- Branch: `security/staging-neon-tls-20261125`
- Ausgangs-HEAD: `a644ca656162c101a14f0e7224744c602d672ff7`
- Erwarteter Remote-HEAD: `3f9bd3a220890946def60ebb19604d2a36a4beb0`
- Lokaler Status vor der Nachbesserung: Branch korrekt, sieben Commits voraus,
  Arbeitsbaum sauber.
- Electron: `45.5.0`
- Ausführungssystem: Windows `10.0.26300.10075`, Node `v24.19.0`, npm `11.17.0`
- Bestehender Smoke-Befehl: `npm.cmd --prefix launcher run smoke`
- Der verwaltete Prozess besitzt `ELECTRON_RUN_AS_NODE`; der bestehende Runner
  entfernt diese Variable nur aus seinem Electron-Child-Prozess.

Die sieben lokalen Commits blieben erhalten. Die geschützten Remote-Referenzen
blieben unverändert:

| Referenz | SHA |
|---|---|
| `origin/security/staging-neon-tls-20261125` | `3f9bd3a220890946def60ebb19604d2a36a4beb0` |
| `origin/release/abgeschlossen-auftrag-06` | `453c5a820ccd663cc27dc951f6d19ab8e1a79189` |
| `origin/review/launcher-auftrag-07` | `ca13db17f352ef3f566fdc41c91f0ccebece7fdb` |

## ACL-Diagnose

Die Prüfung erfolgte ausschließlich lesend mit `Get-Acl` und `icacls`.

- Repository, `launcher`, Electron-Paket, `dist` und `electron.exe` zeigen in
  der zugänglichen ACL keine `S-1-15-2-1`- oder `S-1-15-2-2`-Einträge und keine
  expliziten Deny-Einträge.
- `%LOCALAPPDATA%` und `%LOCALAPPDATA%\Temp` enthalten vererbte bzw. lokale
  `CodexSandboxUsers`-Einträge; der erwartete `ALL APPLICATION PACKAGES`-
  Zugriff ist dort nicht sichtbar.
- `CodexSandboxService.OpenAI.Codex` war aktiv; die lokale Gruppe
  `CodexSandboxUsers` existiert.
- Der ACL-Zugriff auf `C:\Users\cstau` selbst wurde ohne Administratorrechte
  verweigert. Deshalb kann ein möglicher expliziter AppContainer-Eintrag am
  Profilroot nicht abschließend bestätigt oder ausgeschlossen werden.

Der direkte Electron-Befund ist jedoch reproduzierbar und eindeutig:

```text
Electron smoke failed (2147483651):
[...]:ERROR:components\os_crypt\sync\os_crypt_win.cc:77
Failed to encrypt: The system cannot find the file specified. (0x2)
[...]:FATAL:electron\shell\browser\win\install_dir_access.cc:52
Sandboxed processes cannot read [TEMP_ARTIFACT]\dist: its ACL has an entry
for an AppContainer package SID but none for ALL APPLICATION PACKAGES, so
Windows denies the sandbox token access.
```

Electron nennt als mögliche ACL-Reparatur einen `icacls`-Grant. Dieser wurde
nicht ausgeführt, weil Windows-Berechtigungen ausdrücklich unverändert bleiben
müssen. Die Diagnose passt zum beschriebenen Codex-Windows-Sandbox-Problem,
ist für den Profilroot lokal aber wegen der verweigerten Leseberechtigung nicht
vollständig beweisbar. Siehe [Codex issue #53272](https://github.com/openai/codex/issues/53272),
[Codex issue #15777](https://github.com/openai/codex/issues/15777) und die
[Electron-Sandbox-Dokumentation](https://www.electronjs.org/docs/latest/tutorial/sandbox/).

## Test außerhalb von OneDrive

Ein neuer, temporärer Checkout wurde mit `git archive HEAD` exakt aus dem
committed Ausgangsstand erzeugt. Vor der Installation enthielt er keine
`node_modules`, keine `.env`-Dateien und keine Datenbank-Dumps. Die Abhängigkeiten
wurden nur anhand des vorhandenen `launcher/package-lock.json` installiert.

Ergebnis des exakten Ausgangsstands außerhalb OneDrive:

- `npm ci`: PASS, 13 Pakete installiert.
- Der Electron-Runtime-Bestandteil war danach in dieser Umgebung noch nicht
  vorhanden, weil Electron 45.5.0 nur die CLI-Dateien lieferte. Das vorhandene
  `electron/install.js` stellte ihn lokal mit entferntem `ELECTRON_RUN_AS_NODE`
  wieder her.
- Der Smoke-Test startete anschließend außerhalb OneDrive und reproduzierte
  denselben Exitcode `2147483651` und denselben `install_dir_access.cc:52`-
  Fatalfehler.

Damit ist OneDrive als alleinige Ursache ausgeschlossen. Der Fehler tritt auch
bei einem frischen Temp-Checkout und einem frischen Temp-Electron-Profil auf.

## Gezielt behobener Packaging-Befund

Die Anwendung wurde nicht verändert, um ACLs zu umgehen. Ergänzt wurde nur:

- `launcher/scripts/install-electron.cjs`: ruft das bereits vorhandene
  Electron-Installationsskript mit `ELECTRON_RUN_AS_NODE` ausschließlich aus
  der Child-Umgebung entfernt auf und bricht bei Fehlern ab.
- `launcher/package.json`: `postinstall` und Syntaxprüfung des Installers.
- `launcher/test/electron-contract.test.mjs`: Vertrag für Bootstrap und das
  ausdrückliche Fehlen von `--no-sandbox`.
- `launcher/test/electron-smoke.mjs`: relevante stderr-Diagnose wird bis 12000
  Zeichen bereinigt ausgegeben; Benutzer- und Temp-Pfade werden redigiert.

Nach dieser Korrektur meldet `npm ci` im aktuellen Checkout den `postinstall`-
Schritt und `launcher/node_modules/electron/dist/electron.exe` ist vorhanden.

## Tests

| Prüfung | Ergebnis |
|---|---|
| `npm.cmd ci --prefix launcher --cache %TEMP%\cfs-zockt-launcher-npm-cache --no-audit --no-fund` | PASS |
| `npm.cmd run check` | PASS vor der reinen Laufzeit-Dokumentation; betroffene Root-Quellen unverändert |
| `npm.cmd --prefix launcher run check` | PASS |
| `npm.cmd --prefix launcher test` | PASS, 12/12 |
| Auth-/Claim-/HTTPS-Verträge | PASS |
| `node --check launcher/test/electron-smoke.mjs` | PASS |
| `npm.cmd --prefix launcher run smoke` im Repository | BLOCKIERT, Exitcode 1 / Electron 2147483651 |
| Smoke im exakten Temp-Checkout außerhalb OneDrive | BLOCKIERT, derselbe Exitcode/Fatalfehler |
| `git diff --check` und Secret-Dateiprüfung | PASS |

Die echten Main-/Renderer-/Preload-/safeStorage-/IPC- und GUI-Ergebnisse können
nicht als PASS ausgewiesen werden, weil Electron vor dem Main-Prozessstart durch
die Windows-Sandbox-ACL beendet wird. Es wurden deshalb keine Screenshots als
erfolgreiche Realabnahme ausgegeben.

## Konkreter manueller Abnahmeweg

Die folgende Prüfung muss in einer normalen interaktiven Windows-PowerShell
außerhalb der Codex-Ausführungsumgebung und ohne Administratorrechte erfolgen.
Sie verwendet nur einen temporären Checkout, synthetisches Backend und ein
temporäres Benutzerprofil:

```powershell
$repo = 'C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu'
$work = Join-Path $env:TEMP ('cfs-zockt-0732-manual-' + [guid]::NewGuid().ToString('N'))
$archive = "$work.tar"
New-Item -ItemType Directory -Path $work -Force | Out-Null
git -C $repo archive --format=tar --output=$archive HEAD
tar.exe -xf $archive -C $work
Remove-Item -LiteralPath $archive -Force

npm.cmd ci --prefix "$work\launcher" `
  --cache (Join-Path $env:TEMP 'cfs-zockt-launcher-npm-cache') `
  --no-audit --no-fund
npm.cmd --prefix "$work\launcher" run smoke
```

Erwartet wird eine Zeile `ELECTRON_SMOKE_PASS ...` und Exitcode 0. Die Ausgabe
muss `safeStorageAvailable:true`, `rendererBridge:true`,
`rendererNoRequire:true`, `sandbox:true` und `webSecurity:true` enthalten.
Es darf weder `--no-sandbox` noch ein Administratorprompt verwendet werden.

Bei erneutem `install_dir_access.cc:52`-Fehler ist die Abnahme BLOCKIERT. Die
Fehlermeldung sichern, keine `icacls`-Reparatur ausführen und keine Sandbox
deaktivieren. Für die reine sichtbare Fensterprüfung kann danach optional
`npm.cmd --prefix "$work\launcher" start` ausgeführt und das Fenster normal
geschlossen werden; dabei keine Website-Origin und keine echten Zugangsdaten
eintragen.

Nach der Prüfung ausschließlich den eigens angelegten Ordner löschen:

```powershell
$resolved = (Resolve-Path -LiteralPath $work).Path
$tempRoot = (Resolve-Path -LiteralPath $env:TEMP).Path
if ($resolved.StartsWith($tempRoot + '\', [StringComparison]::OrdinalIgnoreCase) -and
    (Split-Path $resolved -Leaf) -like 'cfs-zockt-0732-manual-*') {
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
```

## Rollback und Abschluss

Die Nachbesserung ist ausschließlich lokal. Der Rollback erfolgt bei Bedarf
reversibel mit `git revert <finaler-Commit-SHA>`; kein Reset und kein Force-Push.
Geschützte Remote-Referenzen, Produktionsdienste, Datenbanken und Windows-
Berechtigungen wurden nicht verändert.

## Nachtrag Auftrag 07.4

Der Benutzer hat den bestehenden Smoke-Test außerhalb der Codex-
Ausführungsumgebung erfolgreich ausgeführt:

```text
Electron smoke PASS: Electron 45.5.0, Chromium 156.0.8078.109,
safeStorage/IPC/renderer checks passed.
$LASTEXITCODE = 0
```

Dieser Lauf ist ein tatsächlicher externer Windows-Nachweis und wird nicht als
vollständige GUI- oder OBS-Abnahme überinterpretiert. Die Codex-interne
ACL-/AppContainer-Blockade bleibt für diese Umgebung dokumentiert.

## Nachtrag Auftrag 07.3.3

Der Benutzer hat den Smoke-Test am 2026-11-29 außerhalb der Codex-
Ausführungsumgebung in Windows PowerShell 5.1 erneut ausgeführt. Die vorherige
ACL-/AppContainer-Blockade trat dort nicht auf; Electron erreichte den IPC-
Handler `launcher:get-state`. Der Test stoppte anschließend mit:

```text
TypeError: frame?.url is not a function
trustedRendererEvent – launcher/main.js:93:33
assertTrustedRendererEvent – launcher/main.js:98:8
IPC-Handler – launcher/main.js:269:5
ELECTRON_SMOKE_FAIL Error invoking remote method 'launcher:get-state'
```

Die Ursache war die falsche Annahme, `WebFrameMain.url` sei eine Methode. Die
offizielle Electron-API beschreibt `frame.url` als readonly `string`:
[WebFrameMain.url](https://www.electronjs.org/docs/latest/api/web-frame-main/#frameurl-readonly).
Die Korrektur liest die Eigenschaft typgesichert und prüft zusätzlich Sender,
Hauptframe, Zerstörungsstatus und exakte lokale Renderer-URL fail-closed.

Die lokale Codex-Ausführung wurde danach erneut getestet. Dort tritt weiterhin
der frühere ACL-Fehler mit Exitcode `2147483651` vor dem IPC-Handler auf; deshalb
ist die externe Windows-Realabnahme nach der Korrektur noch offen. GPU-IPC-
Meldungen wurden nicht als Ursache angenommen und nicht durch eine
GPU-Deaktivierung umgangen.

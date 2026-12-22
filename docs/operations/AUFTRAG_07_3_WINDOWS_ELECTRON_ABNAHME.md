# Auftrag 07.3 - Windows-Electron-Realabnahme

Stand: 2026-11-29

Repository: `CFS-zockt-Website-Neu`

Branch: `security/staging-neon-tls-20261125`

Ausgangs-HEAD: `a60ace8e46d0dbcb19c294db0deb373797ac9e00`

## Gesamtstatus

`BLOCKIERT` fuer die echte Electron-Realabnahme. Die Blockade ist technisch
konkret und reproduzierbar: Der aktuelle Website-3-Checkout enthaelt keine
Electron-Laufzeit, keine Electron-Abhaengigkeit und keine Main-/Preload-
Dateien. Der vorhandene Launcher ist bewusst ein dependency-freier Adapter
mit injizierbarer `safeStorage`-Grenze. Eine Node.js-Simulation ist deshalb
kein Ersatz fuer diese Abnahme.

Es wurden keine Produktionsdatenbanken, echten Benutzerkonten, produktiven
Website-Endpunkte, OBS-Instanzen, Windows-Credentials oder geschuetzten
Remote-Referenzen verwendet.

## Phase A - Umgebung und reproduzierbarer Befund

| Pruefung | Ergebnis |
|---|---|
| Branch / Ausgangs-HEAD | PASS - `security/staging-neon-tls-20261125` / `a60ace8e46d0dbcb19c294db0deb373797ac9e00` |
| Arbeitsbaum vor Dokumentationsaenderung | CLEAN |
| Windows | PASS - `Microsoft Windows [Version 10.0.26300.10075]`, x64 |
| Node.js / npm | PASS - Node `v24.19.0`, npm `11.17.0` |
| Aktuelles Launcher-Paket | PASS - `launcher/package.json` Version `0.1.0`, dependency-freier Adapter |
| Electron im Projekt-Lockfile | BLOCKED - kein Electron-Eintrag vorhanden |
| Electron im Launcher | BLOCKED - `npm ls electron electron-builder electron-updater --depth=0 --prefix launcher` ist leer |
| Globale Electron-Ausfuehrung | BLOCKED - `electron`, `electron.cmd` und `electron.exe` wurden nicht gefunden |
| Windows-App-Inventur | BLOCKED - keine laufende Electron-Anwendung bzw. kein Electron-Fenster gefunden |
| Aktuelle Main-/Preload-Laufzeit | BLOCKED - `launcher/main.js` und `launcher/preload.js` existieren nicht |

Der alte Referenzstand mit Electron 38 ist nur eine Vergleichsquelle. Er ist
nicht Teil des aktuellen Masters und wurde weder installiert noch uebernommen.

## Phasen B bis G - nicht verantwortbar ausfuehrbar

| Teilpruefung | Status | Technische Ursache |
|---|---|---|
| Isoliertes Electron-Profil | BLOCKED | Ohne Electron-Prozess kann kein getrenntes `userData`-Profil erzeugt oder geprueft werden. |
| Echter Main-/Renderer-/Preload-Start | BLOCKED | Keine Main-Datei und keine Electron-Laufzeit im aktuellen Repository. |
| Reales Windows-`safeStorage` | BLOCKED | `createSafeStorageCredentialStore` erwartet die echte Electron-API; die vorhandenen Tests injizieren nur einen kontrollierten Fake. |
| Reale IPC-/Sandbox-Pruefung | BLOCKED | Keine `BrowserWindow`, kein Preload und keine IPC-Kanaele im aktuellen Checkout. |
| Echter Launcher-Lebenszyklus | BLOCKED | Adapter kann nur unter Node.js bzw. in einer spaeteren Host-Runtime simuliert werden. |
| Grafische Sichtpruefung | BLOCKED | Es gibt keine gestartete Launcher-Oberflaeche; deshalb wurden keine irrefuehrenden Screenshots erstellt. |

Die read-only-OBS-Allowlist und die Website-3-Adaptertests bleiben unveraendert.
Es wurde keine OBS-Steuerungsfunktion ergaenzt.

## Ausgefuehrte Ersatz- und Regressionstests

Die vorhandene Website-3-Codebasis wurde nicht umgangen. Vor der Abnahme
wurden die bestehenden lokalen Tests erneut ausgefuehrt:

- `npm.cmd run check`: PASS, Exitcode 0
- `npm.cmd --prefix launcher run check`: PASS
- `npm.cmd --prefix launcher test`: PASS, 10/10 Simulationstests
- `node scripts/test-launcher-auth-playstation.mjs`: PASS
- `node scripts/test-launcher-claim-contract.mjs`: PASS
- `node scripts/test-launcher-security-contract.mjs`: PASS
- `git diff --check`: PASS

Diese Ergebnisse sind Node.js-/Mock-/Vertragstests und werden ausdruecklich
nicht als Electron-Realabnahme ausgegeben.

## Konkrete manuelle Fortsetzung nach Bereitstellung einer freigegebenen Laufzeit

Die folgende Reihenfolge ist fuer eine spaetere, separat freigegebene
Abnahme reproduzierbar:

1. Eine aktuelle Electron-Main-/Preload-Architektur fuer Website 3 als
   eigener, gepruefter Aenderung bereitstellen. Dabei muessen
   `contextIsolation=true`, `nodeIntegration=false`, Sandbox, IPC-Allowlist
   und Origin-/Navigationsschutz festgelegt sein. Der alte Referenzcode darf
   nicht blind kopiert werden.
2. Nur die dazu gehoerende, gepruefte Electron-Abhaengigkeit in
   `launcher/package.json` und `package-lock.json` aufnehmen. Danach mit
   einem separaten Temp-npm-Cache `npm ci` ausfuehren; keine globale
   Installation verwenden.
3. Den Launcher gegen einen ausschliesslich lokalen synthetischen Testserver
   starten. Fuer das Electron-Profil ein separates temporaeres `userData`
   unter `%TEMP%` verwenden; keine produktive URL und keine echten Secrets.
4. Mit synthetischen Credentials `safeStorage` speichern, Neustart/
   Entschluesselung, beschaedigte oder fehlende Datei, Originwechsel und
   fail-closed bei nicht verfuegbarer Verschluesselung pruefen. Nur
   PASS/FAIL-Metadaten protokollieren, niemals Credential-Inhalte.
5. Im echten Renderer `contextIsolation`, fehlendes Node.js, erlaubte IPC-
   Kanaele, Absenderpruefung, ungueltige Aufrufe, Navigation und externe
   Links pruefen. Nur kontrollierte lokale Testinhalte verwenden.
6. Danach Heartbeat-Zustaende, Timeout, Netzwerkunterbrechung, ungueltige
   Antworten, Originwechsel, Credential-Loeschung und Neustart gegen den
   lokalen Testserver pruefen. Exportclaims duerfen nicht doppelt oder
   automatisch wiederholt werden.
7. Screenshots nur der synthetischen lokalen Oberflaeche erstellen und
   temporaere Profile, Credentials und Laufzeitdateien nach der Abnahme
   bereinigen.

Ohne Schritt 1 und 2 waere jeder Electron-Start entweder eine neue
Architektur oder eine ungepruefte Installation und bleibt daher ausserhalb
dieses Auftrags.

## Aenderungen und Rollback

In diesem Auftrag wurden nur die Abnahmedokumentation, die Entwicklungs-
uebersicht und die Feature-Matrix aktualisiert. Es wurden keine Quellcode-,
Migrations- oder Abhaengigkeitsdateien geaendert.

Rollback der Dokumentationsaenderung erfolgt codefrei ueber den lokalen
Review-Commit dieses Auftrags; produktive Daten und Laufzeiten sind nicht
betroffen.

Kein Push, kein Merge, kein Deployment und kein Zugriff auf produktive
Datenbanken. Migration 026 bleibt Release-Blocker.

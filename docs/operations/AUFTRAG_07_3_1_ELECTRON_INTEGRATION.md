# Auftrag 07.3.1 - Sichere Electron-Desktop-Integration

Stand: 2026-11-29

Repository: `CFS-zockt-Website-Neu`

Branch: `security/staging-neon-tls-20261125`

Ausgangs-HEAD: `437913670023fb2c982bd1d7a0601d6578e400cb`

## Ergebnis

Die minimale projektlokale Electron-Integration ist `IMPLEMENTIERT` und die
statischen sowie Node.js-basierten Sicherheitsvertraege sind `GETESTET`.
Der echte Windows-Electron-Smoke-Test wurde gestartet, ist aber wegen einer
unveraenderbaren Windows-Sandbox-ACL `BLOCKIERT`. Die Sandbox wurde nicht
deaktiviert und Windows-Berechtigungen wurden nicht geaendert.

Es wurden keine produktiven Endpunkte, Datenbanken, Konten, OBS-Instanzen oder
Secrets verwendet.

## Remote-Hashklaerung

Die tatsaechliche Staging-Referenz ist:

`3f9bd3a220890946def60ebb19604d2a36a4beb0`

Dieser Wert stimmt mit dem lokalen `refs/remotes/origin/security/staging-neon-tls-20261125` und der lesenden GitHub-Referenzabfrage ueberein. Der im Auftrag-07.3-Bericht genannte Wert
`3f9bd3a2204c6921394b22b946ab5ff13ebb3037` ist ein Transkriptionsfehler und
keine nachgewiesene Remote-Aenderung.

Die geschuetzten Referenzen bleiben:

- `release/abgeschlossen-auftrag-06` -> `453c5a820ccd663cc27dc951f6d19ab8e1a79189`
- `review/launcher-auftrag-07` -> `ca13db17f352ef3f566fdc41c91f0ccebece7fdb`

## Versionsentscheidung

Ausgewaehlt wurde Electron `45.5.0`, weil es am 2026-11-29 die neueste
stabile Version war. Die offizielle Electron-Unterstuetzung umfasst die drei
neuesten stabilen Major-Versionen; zum Pruefzeitpunkt waren 43, 44 und 45
gelistet. Die Version wird ausschliesslich in `launcher/package.json` und
`launcher/package-lock.json` pinnt, nicht global installiert.

Electron 45 erfordert fuer den Credential-Adapter die asynchronen
`safeStorage`-Methoden. Die synchronen Methoden sind ab Electron 45
deprecated. Windows schuetzt die Schluessel ueber DPAPI; ein Klartext- oder
Fallback-Speicher wird nicht akzeptiert.

Quellen:

- https://releases.electronjs.org/?channel=stable
- https://www.electronjs.org/docs/latest/tutorial/electron-timelines
- https://www.electronjs.org/docs/latest/api/safe-storage
- https://www.electronjs.org/docs/latest/tutorial/security

## Architektur

| Komponente | Umsetzung |
|---|---|
| Main-Prozess | `launcher/main.js`; verwaltet Fenster, Website-Adapter, Runtime, OBS-Controller, safeStorage und sichere externe Links |
| Preload | `launcher/preload.js`; nur benannte `cfsLauncher`-Methoden, kein `ipcRenderer`- oder Node-Leak |
| Renderer | `launcher/renderer/`; lokale CFS-Zockt-Oberflaeche mit bestehendem Logo, Status-, Pairing-, OBS- und Jobanzeige |
| Credential-Speicher | `launcher/src/credential-store.js`; asynchrones safeStorage, atomare Datei, Originbindung, Rotation, fail-closed |
| Website-Adapter | Bestehendes `Website3Client`; keine `/api/bridge/*`-Wiederherstellung |
| Runtime | Bestehendes `Website3LauncherRuntime`; keine automatische Jobausfuehrung |
| OBS | Bestehender `ObsReadOnlyController`; nur Version, Szenen und Quellen lesen |

BrowserWindow setzt `contextIsolation=true`, `nodeIntegration=false`,
`sandbox=true`, `webSecurity=true` und laedt nur die lokale Renderer-Datei.
Navigationen und neue Fenster werden abgewiesen. Die CSP verbietet Netzwerk-
verbindungen aus dem Renderer (`connect-src 'none'`).

## IPC-Allowlist

| Kanal | Zweck | Grenze |
|---|---|---|
| `launcher:get-state` | statusbereinigte Projektion | keine Credentials oder Passwoerter |
| `launcher:configure` | Website-Origin setzen | HTTPS bzw. Loopback-HTTP, validierte Laenge |
| `launcher:register` | Device-Registrierung | bestehender Website-3-Adapter |
| `launcher:heartbeat` | aktiven Zustand pruefen | kein Erfolg ohne Serverantwort |
| `launcher:clear-credential` | lokale Trennung | UI bestaetigt Loeschung |
| `launcher:obs-connect` | lokale OBS-Leseverbindung | Passwort nur einmalig im Main-Prozess, keine Persistenz |
| `launcher:obs-disconnect` | OBS trennen | read-only |
| `launcher:claim-export` | bekannten `cut_export` claimen | aktiver Status erforderlich, keine Ausfuehrung |
| `launcher:report-job` | expliziten Jobstatus melden | begrenzte Statuswerte und Fehlermeldung |
| `launcher:open-verification` | bestaetigten Pairing-Link oeffnen | exakte Backend-Origin und Pfadpruefung |

Jeder Handler prueft den IPC-Absender, den Main-Frame und die lokale
Renderer-URL. Es gibt keine generische IPC-Weiterleitung.

## safeStorage

Credentials werden nur im Main-Prozess mit
`isAsyncEncryptionAvailable`, `encryptStringAsync` und
`decryptStringAsync` verarbeitet. Gespeichert wird ein atomar ersetztes,
verschluesseltes JSON-Dokument unter `app.getPath("userData")`.

Fehlende Verschluesselung, ungueltige Dateien, falsche Origins und nicht
validierbare Records fuehren zu einem Fehler. Bei `shouldReEncrypt` wird der
Record erneut verschluesselt. Der Renderer sieht nur eine statusbereinigte
Projektion.

## Tests und Smoke-Befund

Erfolgreich:

- projektlokales `npm.cmd install` mit Electron 45.5.0 und Temp-npm-Cache
- `npm.cmd --prefix launcher run check`: PASS
- `npm.cmd --prefix launcher test`: PASS, 12/12
- asynchroner safeStorage-Fail-closed-/Rotationstest: PASS
- Electron-IPC-/CSP-/Versionsvertrag: PASS
- Auth-, Claim- und HTTPS-Vertraege: PASS

Der echte Smoke-Befehl war:

`npm.cmd --prefix launcher run smoke`

Der Electron-Prozess wurde gestartet, brach aber vor dem App-Start mit
Exitcode `2147483651` ab:

`Sandboxed processes cannot read ... electron\\dist: its ACL has an entry for an AppContainer package SID but none for ALL APPLICATION PACKAGES`

Der Fehler trat sowohl im Repositorypfad als auch in einem temporaeren
Profil-/Distributionpfad auf. Es wurde weder `--no-sandbox` verwendet noch
eine ACL veraendert. Deshalb sind reale safeStorage-, IPC-, Renderer- und
GUI-Ergebnisse weiterhin `BLOCKIERT`; es wurden keine Screenshots als PASS
ausgegeben. Die temporaeren Profile und die temporaere Distribution wurden
nach jedem Versuch entfernt.

## Packaging-Grenzen

Es gibt keinen Installer, keine automatische Aktualisierung, keine
Verteilung, keine Binaries im Git und keine Code-Signing-Implementierung.
Eine spaetere Windows-x64-Paketierung muss reproduzierbare Builds,
Authenticode-Signierung, Update-Signaturen, Integritaetspruefung und eine
separate Lizenzabnahme enthalten.

## Rollback und Schutzgrenzen

Rollback erfolgt code-only ueber den lokalen Commit dieses Auftrags. Es gab
keine Migration, keine Produktionsaenderung und keinen Datenbankzugriff.
Migration 026 bleibt Release-Blocker. Kein Push, Merge oder Deployment.

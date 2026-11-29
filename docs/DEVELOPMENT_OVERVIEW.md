# CFS Zockt – zentrale Entwicklungsübersicht

Stand: 29.11.2026
Arbeitsbranch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD Auftrag 11.3: `f6d6428f09c947e1fddcd13b1ad6fe4c6ec44f39`
Ausgangs-HEAD Auftrag 11.2: `9869e7d791cf5fc72d3e9a06639cc935eddfb70f`
Ausgangs-HEAD Auftrag 11.1: `ea1cf4b090a1fe8dcb14fa3a8b5d0c83c069b1ac`
Aktueller dokumentierter Stand: Auftrag 11.3 lokal implementiert; finaler HEAD
steht im lokalen Übergabe-Commit fest. Es wurde nichts gepusht.

## Statuswerte

- **OFFEN** – noch nicht begonnen oder nicht ausreichend spezifiziert
- **IN ARBEIT** – aktuell bearbeitet
- **IMPLEMENTIERT** – Quellcode oder Dokumentation ist vorhanden
- **GETESTET** – der relevante lokale Test ist erfolgreich gelaufen
- **BLOCKIERT** – eine externe Abhängigkeit oder eine ausdrücklich nicht erlaubte Ausführung fehlt
- **ABGESCHLOSSEN** – implementiert, getestet, dokumentiert und ohne offene Abnahmebedingung

## Baseline und Teststand

| Bereich | Status | Tatsächlicher Nachweis / offene Grenze |
|---|---|---|
| Repository und Entwicklungsbranch | GETESTET | Checkout auf `security/staging-neon-tls-20261125`; Auftrag 11.3 startete bei `f6d6428` |
| Website-3-Mastercode | IMPLEMENTIERT | `index.html`, `server.js`, `src/`, `pages/`, `migrations/` an der Projektwurzel; Archive unter `_codex_sources/` bleiben Read-only-Referenzen |
| HTML-Seiten | IMPLEMENTIERT | 59 HTML-Dateien im Responsive-Vertrag geprüft |
| Datenbankmigrationen | IMPLEMENTIERT | Migrationen 001–027; 026 ist Passwort-Recovery, 027 bindet Launcher-Jobs an das exakt claimende Gerät |
| Automatisierte Prüfung | GETESTET | `npm ci --no-audit --no-fund` und vollständiges `npm run check` mit separatem Temp-npm-Cache erfolgreich; neue Status-/Katalog-/Backup-Verträge eingeschlossen |
| PostgreSQL-18-Integration | BLOCKIERT | Statischer PG18-Backupvertrag und sichere Verweigerung sind getestet; lokale Bash/Docker- und disposable PostgreSQL-18-Abnahme fehlen in dieser Umgebung. Keine produktive DB wurde angesprochen |
| Externe Provider | BLOCKIERT | Twitch, TikTok, PlayStation und Discord-Statistik benötigen echte, nicht im Repository gespeicherte Zugangsdaten bzw. Providerfreigaben |
| Browser-/Screenshot-Abnahme | GETESTET | Öffentliche Startseite und Login wurden bei 320/375/390/430/768/1280/1920 px im lokalen Browser geprüft; bei 768 px wurde die Startseiten-Navigation auf das mobile Menü umgestellt. Geschützte Seiten bleiben ohne Testkonto BLOCKIERT |

## Masterplan nach Funktionsbereich

| Funktionsbereich | Status | Ist-Stand und nächste prüfbare Aufgabe |
|---|---|---|
| Startseite, Über mich, Community, Spiele | GETESTET | Seiten und API-Fallbacks vorhanden; echte Werte werden nur aus bestätigten Quellen angezeigt. Öffentliche Browseransicht visuell geprüft |
| Login und Registrierung | GETESTET | Login-/Registrierungsansicht, Tabs, mobile Darstellung und neutrale Recovery-Einstiegspunkte geprüft |
| Passwort-Recovery | GETESTET | Einmalige Tokenverwendung, Ablauf, transaktionaler Versand, Account-/IP-Limits und parallele Anfragen regressionsgetestet |
| E-Mail-Verifizierung | GETESTET | Sichtbarer Status, erneuter Versand, Resend-Fehler, Ablauf, atomare einmalige Tokenverwendung und parallele Requests im Vertrags-/Concurrency-Test bestanden; Live-Mail-/DB-Abnahme bleibt stagingabhängig |
| Admin-Navigation und Berechtigungen | GETESTET | Gemeinsame Account-Projektion; Admin nur bei übereinstimmender Betreiber-E-Mail, Rolle `admin` und bestätigter E-Mail. Browser-/Live-DB-Abnahme bleibt separat |
| Creator Dashboard und Creator Suite | IMPLEMENTIERT / GETESTET | Bestehende Projekt-/Studio-APIs erhalten; Admin-Creator-Overview ergänzt und synthetisch regressionsgetestet; authentifizierte Ende-zu-Ende-Abnahme bleibt ohne isolierte DB/Session BLOCKIERT |
| Stream Studio, Widget, Scene, Cut, Audio | IMPLEMENTIERT | Website- und Persistenzpfade vorhanden; OBS-/Desktop-Funktionen werden nicht als Browserfunktion vorgetäuscht |
| Streamdesign-Katalog | IMPLEMENTIERT | 31 Katalogwelten und 16 Varianten referenziert; vorhandene WebPs sind nur Vorschauen, echte animierte Originalmotive fehlen |
| Twitch / TikTok / YouTube / PlayStation / Discord / OBS | IMPLEMENTIERT / GETESTET / BLOCKIERT | Gemeinsame Verträge, sichere HTTP-/OAuth-/Token-/Refresh-Grundlage und Integrationsprojektion lokal getestet; YouTube-OAuth und Discord-Statistik fehlen, PSN nutzt sicheren Launcher-Import, OBS bleibt read-only |
| Shop und Zahlungen | BLOCKIERT | Katalog-/PayPal-Vorbereitung vorhanden; kostenpflichtige Käufe bleiben bis Provider-, Rechts- und Abnahmetests gesperrt |
| Datenschutz und Kontowerkzeuge | IMPLEMENTIERT | Sessions, Export, Kontolöschung, MFA- und Passkey-Oberflächen vorhanden; reale Accountabnahme bleibt DB-abhängig |
| Responsive Design und Barrierefreiheit | GETESTET | Gemeinsames Designsystem, Fokus-/Skip-Mechanismen und Breakpoints 980/760/520 vorhanden; Startseiten-Shell nutzt bis 820 px das zugängliche mobile Menü |
| Persistente Speicherung | IMPLEMENTIERT | PostgreSQL-Projekte, Sessions, Upload-Speicher und Quota-Pfade vorhanden; isolierte Ende-zu-Ende-Abnahme noch offen |
| Backup und Wiederherstellung | ABGESCHLOSSEN | Vorheriger Migrationsnachweis mit unabhängiger Neon-Sicherung und isolierter Wiederherstellung bleibt dokumentiert; in diesem Auftrag keine neuen Produktions-Backups |

## Abgleich der GitHub-Entwürfe

Die Entwürfe wurden gelesen und selektiv geprüft. Es wurde kein Pull Request blind gemergt und keine vollständige Datei aus einem Entwurf ersetzt.

| Entwurf | Ergebnis | Übernommene bzw. bewusst nicht übernommene Punkte |
|---|---|---|
| PR #103 Passwort-Recovery | IMPLEMENTIERT / GETESTET | Migration 026, persistente Account-/IP-Limits, deterministische Advisory-Lock-Reihenfolge, neutrale Antworten, Mail-Rollback und Regressionstests übernommen; der vorhandene transaktionale Tokenverbrauch blieb erhalten |
| PR #108 Neon-TLS/Zielprüfung | IMPLEMENTIERT / GETESTET | Striktes `rejectUnauthorized` aus dem bestehenden Code beibehalten; zusätzliche read-only Zielprüfung für exakten Neon-Host, Datenbanknamen, `sslmode=verify-full` und erlaubte URL-Parameter ergänzt |
| PR #109 Migrationssicherheit | IMPLEMENTIERT / GETESTET | Manifestprüfung auf gültige, lückenlose und sortierte Dateinamen vor jedem DB-Zugriff ergänzt; Ledger- und Baseline-Guards bleiben aktiv |
| PR #117 Admin-Sicherheit | IMPLEMENTIERT / GETESTET | Einheitliche `accountAccessView`-Projektion ergänzt; Rollenlisten in Creator Settings entfernt; Passwort-Hashes bleiben außerhalb von API-/Login-Projektionen |
| PR #121 Launcher-Gerätezuordnung | IMPLEMENTIERT / GETESTET | Migration 027 und exakte `claimed_by_device`-Prädikate für Claim/Update ergänzt; E2E-DB-Abnahme bleibt CI-/isoliert-datenbankabhängig |
| PR #107 Entwicklungsplan | ABGEGLICHEN | Roadmap und technische Inventur als Grundlage verwendet; Multi-Publisher bleibt entsprechend der Vorgabe pausiert |

### Auftrag 04 – selektive Grundintegration

| Bereich | Status | Tatsächlicher Nachweis / Grenze |
|---|---|---|
| PR #122 / Backup-Testkorrektur | GETESTET | Externer erfolgreicher Workflow `46128783131` berücksichtigt; `3cffc528` selektiv übernommen: Manifestanzahl statt `25`, zusätzliche Recovery-/Launcher-/Job-Fingerprints |
| Migration 026 Audit | GETESTET | PR-103-Datei aus `244cd66` mit SHA-256 `8890594f…` gegen aktuelle Datei `86032e51…` geprüft; Abweichung dokumentiert, keine angewandte Migration oder Ledgerzeile umgeschrieben |
| Migration 027 / Launcher-Claim | GETESTET | Bestehende Migration und Claim-Prädikate erhalten; bestehender isolierter PG18-HTTP-Lauf deckt parallele Geräte-/Jobgrenzen ab |
| Recovery-/Passwort-Paralleltest | IMPLEMENTIERT | Neuer echter PG18-Test in `scripts/test-auth-concurrency-pg18.mjs`, im GitHub-Workflow nach `npm run migrate` verdrahtet; lokal ohne disposable PG18 nicht ausführbar |
| PR #110 Provider-Capabilities | IMPLEMENTIERT / GETESTET | Read-only, accountgebundene Scope-/Ablaufmetadaten; keine Tokenprojektion, keine Publishing-Freigabe; Vertrags- und UI-Test PASS |
| PR #118 Status-Evidence | IMPLEMENTIERT / GETESTET | Frische/alte/future Heartbeats, Providerstatus und unbekannte Zustände; keine erfundenen Live-/Release-Signale |
| PR #119 Creator-Setup | IMPLEMENTIERT / GETESTET | Vorhandene `creator_settings`-Zeile, Account-Lock, Content-Version, Namespace-Schutz; statischer Vertrag PASS, positiver PG18-Lauf CI |
| PR #120 Modulkatalog | IMPLEMENTIERT / GETESTET | 16 vorhandene Ziele, echte Quoten, getrennte Navigation/Runtime/Produktionsstatus; statischer Vertrag PASS |
| Authentifizierte Browserabnahme | BLOCKIERT | Keine isolierte synthetische PostgreSQL-18-Session und kein verfügbarer Browser-Testlauf in dieser Umgebung; keine geschützten Screenshots als PASS ausgegeben |

### Auftrag 05 – technische Restabnahme und Launcher-/OBS-Vorbereitung

| Bereich | Status | Tatsächlicher Nachweis / Grenze |
|---|---|---|
| PR #123 | GETESTET | Read-only geprüft; zwei Test-/Dokumentationscommits, GitHub-Workflow `46152877978` vollständig erfolgreich |
| Integrierte Creator-/Launcher-HTTP-Fälle | IMPLEMENTIERT / GETESTET | Setup-Validierung, Versionskonflikte, Konto-Isolation, exakte Geräte-Claims und fremde Jobtypen in `scripts/test-account-creator-flow.mjs` ergänzt |
| Migration 026 Konsolidierungsstrategie | IMPLEMENTIERT / BLOCKIERT | Read-only-Befund aus PR #123 mit CRLF-Ledger-Hash `58f7d968…`, PR-103-LF-Hash `8890594f…` und aktueller Staging-Datei `86032e51…`; kein direkter Ledgerzugriff, keine Ledger-/SQL-Änderung |
| Launcher-/OBS-Bestand | IMPLEMENTIERT / BLOCKIERT | Website-Device-Link, Heartbeat, OBS-Status, Browserquellen und Exportjobs nachgewiesen; echte Windows-/OBS-/Aufnahme-/Installer-Abnahme fehlt |
| Geschützte Browserabnahme | BLOCKIERT | Browserhost und isolierte synthetische PG18-Session waren lokal nicht verfügbar; keine Screenshots als bestanden ausgegeben |

### Auftrag 06 – Desktop-Launcher- und OBS-Grundintegration

| Bereich | Status | Tatsächlicher Nachweis / Grenze |
|---|---|---|
| Ausgangscommit | GETESTET | Lokaler Ausgangs-HEAD `1d67ce9ef3c68e4430daaede4a309bdca0b12efb`; Branch `security/staging-neon-tls-20261125`; Arbeitsbaum vor Änderungen sauber |
| Website-3-Launcher-Verträge | IMPLEMENTIERT / BLOCKIERT | Device-Registrierung, authentifizierte Bestätigung, Heartbeat, Widerruf und exakter Export-Claim; parallele Bestätigung und Widerruf laufender Jobs als PG18-E2E ergänzt, positiver Lauf wartet auf isolierte DB/CI |
| Referenz-Launcher 0.47.31 | GEPRÜFT / BLOCKIERT | Referenzcommit `e6af25b9701ffaaf808e12d0e0c7300efe2a8fe5` erwartet anderen Device-Link- und `/api/bridge/*`-Vertrag; keine blinde Übernahme |
| Electron-/IPC-Sicherheitsmuster | GEPRÜFT | Referenz nutzt `contextIsolation`, `nodeIntegration=false`, `sandbox` und begrenzte IPC-Methoden; aktuelles Website-Repository enthält keine Desktop-Laufzeit |
| OBS read-only Grundintegration | VORBEREITET / BLOCKIERT | Referenz-Controller und Auth-/Allowlist-Verhalten dokumentiert; kein lokaler OBS-Testdienst und kein read-only Desktop-Controller im aktuellen Checkout |
| Lokale Zugangsdaten | VORBEREITET | Referenz nutzt Electron `safeStorage`; Website 3 speichert keine Desktop-Provider-Secrets; vollständige Lizenz-/Desktopfreigabe vor Übernahme offen |
| Migration 026 | BLOCKIERT | Unverändert; Ledger-/Prüfsummenklärung bleibt notwendiger Release-Gate |
| Vollständige geschützte Browserabnahme | BLOCKIERT | Isolierte PG18-Session, authentifizierte Screenshots und echte OBS-/Windows-Abnahme fehlen |

## Aktuelles Arbeitspaket – Nachweis

| Paket | Status | Nachweis / Grenze |
|---|---|---|
| Lockfile-Abhängigkeiten | GETESTET | `npm ci --no-audit --no-fund` mit temporärem Cache außerhalb des Projekts erfolgreich |
| Sicherheitskonsolidierung | GETESTET | Recovery-, E-Mail-, Admin-, Neon-Ziel-, Migrations- und Launcher-Verträge erfolgreich |
| Responsive HTML-Vertrag | GETESTET | 59 Seiten mit `lang` und Viewport-Meta; gemeinsame Breakpoints 980/760/520 |
| Browser-Screenshots | GETESTET | Tatsächliche lokale Browseransichten vor/nach der 768-px-Navigationskorrektur sowie bei den geforderten Breiten; der nachfolgende PNG-Export war nach einem Browserhost-Abbruch nicht wiederholbar und wurde nicht als vollständiger Nachweis ausgegeben. Keine neuen Markenassets oder CSS-Konkurrenzschicht |
| Authentifizierte Creator-/Admin-Seiten | BLOCKIERT | Ohne isolierte synthetische PostgreSQL-18-Datenbank und Session keine verantwortbare praktische Abnahme; unauthentifizierte Aufrufe redirecten erwartungsgemäß zum Login |
| Produktiv veröffentlicht | BLOCKIERT | Kein Produktionsdeployment und kein Merge in `main` im Rahmen dieses Auftrags |

### Auftrag 07 – erste ausführbare Launcher-/OBS-Integration

| Bereich | Status | Tatsächlicher Nachweis / Grenze |
|---|---|---|
| Website-3-API-Adapter | IMPLEMENTIERT / GETESTET | `launcher/src/website3-client.js` nutzt Register, Heartbeat, Jobs und Job-Update; keine `/api/bridge/*`-Route |
| Individuelle Geräteauthentifizierung | IMPLEMENTIERT / GETESTET | HMAC-signiertes, ablaufendes `cfsd_`-Credential, Geräte-ID-Bindung, aktiver DB-Status, rate-limitierte Registrierung |
| Einmaliges Pairing | IMPLEMENTIERT / GETESTET | Vorhandener Web-Confirm bleibt maßgeblich; Adapter pollt ausschließlich über den authentifizierten Heartbeat |
| Widerruf und Jobbindung | IMPLEMENTIERT / GETESTET | Bestehende transaktionale Widerrufs-/Claim-Logik bleibt aktiv; Token-Test und simuliertes Job-Backend PASS |
| Secure Credential Store | IMPLEMENTIERT / GETESTET | `safeStorage`-Adapter mit atomarem verschlüsseltem Datensatz; kein Klartext- oder UI-Leak im Simulationstest |
| OBS read-only | IMPLEMENTIERT / GETESTET | Challenge-Auth, Version/Szenen/Quellen lesen; Schreibanfragen und unsichere URLs abgewiesen |
| Electron/IPC/Installer | BLOCKIERT | Keine neue Laufzeitabhängigkeit, kein Installer und keine Veröffentlichung ohne separate Prüfung |
| Echte OBS-/Windows-Abnahme | BLOCKIERT | Keine isolierte OBS-Testinstanz und kein signierter Desktoplauf verfügbar |
| PostgreSQL-18-Launcher-E2E | BLOCKIERT | Positiver DB-/Paralleltest bleibt CI-/isolierter Testdatenbankaufgabe |
| Migration 026 | BLOCKIERT | Unverändert und weiterhin Release-Blocker |

Der vollständige Nachweis steht in
`docs/operations/LAUNCHER_ADAPTER_2026-11-29.md`.

### Auftrag 07.1 – Review-Nachbesserung

| Bereich | Status | Tatsächlicher Nachweis / Grenze |
|---|---|---|
| PostgreSQL-Widerruf | IMPLEMENTIERT / GETESTET | `processing`-Jobs werden bei Gerätewiderruf auf `failed` gesetzt und von `claimed_by_device` gelöst; der vorhandene PG18-E2E-Test deckt diesen Zustand ab |
| Legacy-Downgrade | IMPLEMENTIERT / GETESTET | Dedizierter `LAUNCHER_DEVICE_SIGNING_SECRET`, explizites Legacy-Rolloutflag und fail-closed gemischte Header |
| Netzwerk-/Credential-Schutz | IMPLEMENTIERT / GETESTET | Redirects verweigert, Timeout und Antwortgröße begrenzt, Credential an Backend-Origin gebunden, keine Geheimnisse in Fehlerdetails |
| Exportjob-Lebenszyklus | IMPLEMENTIERT / GETESTET | Claim-ID bleibt bis Terminalstatus; Doppelclaim und Netzwerkunterbrechung werden getestet; keine automatische Wiederholung |
| Heartbeat-Zustände | IMPLEMENTIERT / GETESTET | Pending, abgelaufener Link, widerrufenes Gerät und ungültiges Credential werden getrennt; fehlende Erfolgsdaten sind kein `active` |
| OBS-Verbindungsaufbau | IMPLEMENTIERT / GETESTET | Handshake-Timeout, Generation-/Socket-Bindung und stale-close-Schutz; Read-only-Allowlist unverändert |
| Realabnahme | BLOCKIERT | Synthetischer PG18-CI-Lauf und echte Windows-/OBS-Abnahme müssen noch unabhängig ausgeführt werden |

### Auftrag 07.2 - unabhaengiges Sicherheitsreview

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| HTTP-/Response-Sicherheit | GETESTET | Gestreamte Bodies werden auf 256 KiB begrenzt; Body-Timeout, Redirect-Blockade und Response-Origin werden getestet |
| Exportjob-Rennen | GETESTET | Lokaler Claim-Mutex verhindert parallele Claims und das Ueberschreiben der Claim-ID; unbekannte Jobarten bleiben ausgeschlossen |
| OBS-Lebenszyklus | GETESTET | Handshake-Abbruch, stale sockets, Transportfehler, Listener-Cleanup und Identify-vor-Hello sind simuliert regressionsgetestet |
| Launcher-URL und Konfigurationsstatus | GETESTET | Remote-HTTP-Verifizierungslinks fail-closed; dedizierter Signierschluessel und Legacy-Rollout werden korrekt ausgewiesen |
| Root-/Launcher-Testkette | GETESTET | `npm.cmd run check`, Launcher-Check und Launcher-Suite 10/10; PG18/Electron/echte OBS bleiben extern blockiert |
| Praktische Windows-/Electron-/OBS-Abnahme | BLOCKIERT | Keine isolierte Electron-Laufzeit, echte OBS-Instanz oder disposable PostgreSQL-18-Testdatenbank verfuegbar |
| Produktiv veroeffentlicht | BLOCKIERT | Kein Push, Merge, Deployment oder produktiver Datenbankzugriff |

### Auftrag 07.3 - Windows-Electron-Realabnahme

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| Windows-Baseline | GETESTET | Windows 10 `10.0.26300.10075`, x64; Node `v24.19.0`; npm `11.17.0` |
| Electron im aktuellen Master | BLOCKIERT | Keine Electron-Abhaengigkeit, kein Electron-Binary, keine `main.js`/`preload.js`-Laufzeit im aktuellen Website-3-Checkout |
| Echter Electron-/safeStorage-/IPC-Lauf | BLOCKIERT | Ohne freigegebene Electron-Laufzeit keine verantwortbare Realabnahme; Node-/Mock-Tests sind separat ausgewiesen |
| Website-3-Regressionen | GETESTET | Root-Check PASS, Launcher-Check PASS, Launcher-Simulation 10/10, Auth-/Claim-/HTTPS-Vertraege PASS |
| Sichtpruefung | BLOCKIERT | Keine gestartete Launcher-Oberflaeche; deshalb keine fingierten Electron-Screenshots |
| Geschuetzte Grenzen | GETESTET | Keine Produktion, keine Migration, keine echten Credentials, kein Push, kein Deployment |

Der vollstaendige technische Befund und die reproduzierbare Vorbereitung
stehen in `docs/operations/AUFTRAG_07_3_WINDOWS_ELECTRON_ABNAHME.md`.

### Auftrag 07.3.1 - sichere Electron-Desktop-Integration

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| Electron-Version | IMPLEMENTIERT | Projektlokal auf Electron 45.5.0 gepinnt; keine globale Installation |
| Main-/Preload-/Renderer-Grundlage | IMPLEMENTIERT | `launcher/main.js`, `launcher/preload.js` und lokale CFS-Zockt-Oberflaeche; bestehende Website-3-Adapter wiederverwendet |
| IPC-/Renderer-Sicherheit | GETESTET | contextIsolation, nodeIntegration=false, sandbox, webSecurity, CSP, Sender-/Frame-Pruefung und Allowlist-Vertrag PASS |
| Async Windows-safeStorage-Grenze | GETESTET | Async API, fail-closed, atomare Speicherung, Originbindung und Rotation im Vertragstest PASS |
| Echter Electron-Smoke-Test | BLOCKIERT | Prozessstart versucht; Windows-Sandbox verweigert den Distributionpfad wegen fehlendem `ALL APPLICATION PACKAGES`-ACL-Eintrag; keine Berechtigungsänderung |
| OBS / Exportjobs | IMPLEMENTIERT | Bestehende read-only OBS- und Website-3-Jobpfade eingebunden; keine neuen Steuerungsfunktionen |
| Packaging / Veröffentlichung | BLOCKIERT | Kein Installer, keine Signierung, keine Updates und kein Deployment |

Der vollständige Befund steht in
`docs/operations/AUFTRAG_07_3_1_ELECTRON_INTEGRATION.md`.

### Auftrag 07.3.2 - Windows-Electron-Laufzeitabnahme

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| Baseline und geschuetzte Referenzen | GETESTET | HEAD `a644ca6`; Branch korrekt; Remote-Staging bleibt auf `3f9bd3a`; sieben lokale Commits erhalten |
| ACL-Diagnose | BLOCKIERT | CodexSandboxService und CodexSandboxUsers nachweisbar; Profilroot nicht lesbar ohne Administratorrechte; kein ACL-Eintrag wurde veraendert |
| Temp-Test ausserhalb OneDrive | GETESTET | Exakter committed Checkout in `%TEMP%`; npm-Abhaengigkeiten installiert; derselbe Electron-ACL-Fatalfehler reproduziert |
| Projektlokaler Electron-Bootstrap | IMPLEMENTIERT / GETESTET | `postinstall` ruft nur das vorhandene Electron-Installationsskript auf; `electron.exe` nach `npm ci` im Test vorhanden |
| Bereinigte Smoke-Diagnose | GETESTET | Vollstaendiger relevanter stderr-Befund bis 12000 Zeichen; Benutzer-/Temp-Pfade werden bereinigt |
| Echter Electron-Prozess, Renderer und safeStorage | BLOCKIERT | Start scheitert vor Main-/Renderer-/safeStorage-Abnahme mit Exitcode `2147483651` durch Windows-Sandbox-ACL |
| Manuelle Realabnahme | OFFEN | Konkreter normaler Benutzerlauf ausserhalb der Codex-Ausfuehrungsumgebung dokumentiert |

Der vollständige Befund steht in
`docs/operations/AUFTRAG_07_3_2_WINDOWS_RUNTIME_ABNAHME.md`.

### Auftrag 07.3.3 - IPC-Laufzeitfehler

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| Manuell gemeldeter Windows-Befund | GETESTET / BLOCKIERT | Electron erreichte `launcher:get-state`; der Fehler `frame?.url is not a function` ist reproduzierbar beschrieben, aber nicht in dieser Codex-Umgebung ausgefuehrt |
| WebFrameMain-API-Korrektur | IMPLEMENTIERT | `WebFrameMain.url` wird als String gelesen; keine Funktionserwartung bleibt bestehen |
| IPC-Absenderpruefung | GETESTET | WebContents-, Mainframe-, URL-, Destroyed- und Exception-Faelle mit 7 API-realistischen Tests abgesichert |
| Electron-Smoke in Codex | BLOCKIERT | Bekannter ACL-/AppContainer-Fehler beendet Electron weiterhin vor dem IPC-Handler |
| Externe Realabnahme | OFFEN | Manueller Smoke-Test ausserhalb Codex muss nach dem Commit erneut ausgefuehrt werden |

Der vollständige Nachtrag steht in
`docs/operations/AUFTRAG_07_3_3_IPC_RUNTIME_FIX.md`.

### Auftrag 07.4 - OBS-Realabnahme und Windows-Laufzeitnachweis

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| Externer Windows-Electron-Smoke | GETESTET | Benutzerbefund: Electron 45.5.0, Chromium 156.0.8078.109, safeStorage/IPC/Renderer PASS, `$LASTEXITCODE=0` |
| OBS-Installation | INVENTARISIERT | OBS Studio 33.0.1 unter `C:\Program Files\obs-studio`; Prozess nicht gestartet |
| obs-websocket | TEILWEISE VERIFIZIERT | DLL vorhanden; Binärstring 5.7.6; kein Live-Handshake in Codex |
| Read-only-Request-Allowlist | GETESTET | `GetVersion`, `GetSceneList`, `GetCurrentProgramScene`, `GetInputList`, `GetInputSettings`; Mock-Allowlist und Schreibablehnung PASS |
| OBS-Fehleranzeige | IMPLEMENTIERT / GETESTET | Renderer zeigt `obs.error` jetzt im globalen Status, ohne Credentials zu projizieren |
| Echte OBS-WebSocket-Abnahme | OFFEN | Kein laufendes isoliertes OBS-Testprofil in der Codex-Umgebung; manueller Harness dokumentiert |

Der vollständige Befund steht in
`docs/operations/AUFTRAG_07_4_OBS_REALABNAHME.md`.

### Auftrag 07.5 - technische Integrationskonsolidierung

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| Lokale Launcher-/OBS-Regressionskette | GETESTET | Launcher 19/19 (vorherige Baseline 18/18), Root-Check, Auth-/Claim-/Security-Vertraege und Syntaxchecks PASS |
| OBS-Sicherheitsgrenze | GETESTET | Read-only-Allowlist, stale Socket, Timeouts, Fehleranzeige, Passwort-Redaction und Ausschluss roher `GetInputSettings`-Daten PASS |
| Externer Windows-Electron-Smoke | GETESTET | Benutzerbericht: Electron/safeStorage/IPC/Renderer PASS, Exitcode 0 |
| Echte OBS-WebSocket-Abnahme | BLOCKIERT | Vorheriger manueller Versuch meldete `OBS WebSocket connection failed:`; Ursache nicht abschliessend geklaert, kein PASS behauptet |
| PostgreSQL-18-Realabnahme | BLOCKIERT | Isolierter CI-Pfad ist vorbereitet; lokaler PG18-Nachweis wurde in diesem Auftrag nicht erfunden |
| Geschuetzte Browser-/Screenshot-Abnahme | BLOCKIERT | Authentifizierte Zielseiten und alle geforderten Breiten bleiben als Gesamtabnahme offen |
| Migration 026 / Release Readiness | BLOCKIERT | Keine Ledger-Manipulation; Release-Gate bleibt fail-closed |

Die vollständige ID-basierte Matrix mit Voraussetzungen, Befehlen,
Erwartungen, Evidenz, Realabnahme und Sicherheitsgrenzen steht in
`docs/operations/GESAMTABNAHME_MASTERPLAN.md`.

### Auftrag 08 - Website-3-Funktionsvollständigkeit

| Bereich | Status | Tatsaechlicher Nachweis / Grenze |
|---|---|---|
| HTML-Inventar | GETESTET | 60/60 HTML-Dateien und aktuell 24 Kernabläufe in `docs/WEBSITE_FUNKTIONSINVENTAR.csv` erfasst; Auftrag-08-Baseline waren 23 |
| Navigation und lokale Verlinkungen | GETESTET | Bestehende HTML-/Asset-/ID-Regression PASS; keine URL entfernt |
| Creator-Launcher-Release-Policy | IMPLEMENTIERT / GETESTET | Authentifizierte `/api/creator/launcher/releases`-Route, accountgebundener Geräte-/Versionsstatus und fail-closed Releasezustand |
| Öffentliche Launcher-Downloadseite | IMPLEMENTIERT / GETESTET | Veralteter `0.47.30`-Fallback entfernt; fehlender Katalog bleibt neutral |
| Frontend-/API-Konsistenz | GETESTET | Launcher-Dashboard/Systemcheck-Vertrag ergänzt und isoliert getestet |
| Admin Creator Suite | UNVOLLSTÄNDIG / GETESTET | Account-/Projekt-/Launcher-Overview ist nun echt und read-only; Beta-/Release-/Shop-/CSP-Pfade bleiben ohne vorhandene Tabellen bzw. Verträge blockiert; keine Schein-APIs ergänzt |
| Shop/Billing, Provider und OBS-Realität | BEWUSST PAUSIERT / BLOCKIERT | Externe Zugänge, Releases und gemeinsame Realabnahmen bleiben offen |

Der ausführliche Befund steht in
`docs/operations/AUFTRAG_08_WEBSITE_FUNKTIONSVOLLSTAENDIGKEIT.md`.

### Auftrag 09 – Creator Suite und Provider-Grundlagen

| Bereich | Status | Tatsächlicher Nachweis / Grenze |
|---|---|---|
| Admin-Creator-Overview | GETESTET | `/api/admin/creator-suite/overview` liest ausschließlich bestehende Account-, Projekt-, Launcher- und Provider-Metadaten; `scripts/test-admin-creator-overview.mjs` PASS |
| Creator Dashboard / Creator Suite | IMPLEMENTIERT / GETESTET | Bestehende accountgebundene Projekt-, Widget-, Szenen-, Stream-, Cut- und Modulpfade erhalten; keine zweite Projektverwaltung ergänzt |
| Provider-Zielarchitektur | IMPLEMENTIERT | `docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md` unterscheidet reale Implementierung, gespeicherte Verbindung, unbekannten Zustand und externe Abnahme |
| Twitch / TikTok | IMPLEMENTIERT / GETESTET / BLOCKIERT | OAuth- und Statuspfade mit PKCE bzw. serverseitigem Login-Kit, verschlüsselter Tokenrotation und Cross-Process-Lock getestet; persistente Zusatzprojektionen und externe Providerabnahme offen |
| YouTube / Discord | BLOCKIERT | YouTube-OAuth sowie eine autorisierte Discord-Statistikquelle fehlen im aktuellen Schema/Checkout |
| PlayStation / OBS | IMPLEMENTIERT / BLOCKIERT | PSN-Import über authentifizierten Launcher vorhanden; OBS bleibt read-only und benötigt Realabnahme |
| Beta / Release / Shop-Operations | BLOCKIERT | Keine freigegebenen Tabellen oder belastbaren Datenquellen; keine Schein-APIs oder Fake-Zustände ergänzt |

Der Auftrag-09-Bericht steht in
`docs/operations/AUFTRAG_09_CREATOR_SUITE.md`.

## Sicherheits- und Betriebsgrenzen

- Keine produktive Neon-Datenbank, Render-Umgebungsvariable oder Produktionsbereitstellung wurde verändert.
- TLS bleibt strikt; keine `rejectUnauthorized`-Abschwächung und kein `DATABASE_SSL=false` für entfernte Ziele.
- Keine Passwörter, Token, API-Schlüssel, Dumps oder echten Providerdaten in Git, Chat oder Testprotokollen.
- Keine neuen Originaldesigns oder erfundenen Providerstatistiken.
- Migration 027 muss vor einem Launcher-Produktiveinsatz im Ziel-Ledger vorhanden sein; die Release-Readiness-Prüfung blockiert sonst fail-closed.
- Rollback der Codeänderungen erfolgt über den vorherigen Commit/Branchstand. Datenbankmigrationen und produktive Umschaltungen bleiben separat freigabepflichtig.

## Nächste Arbeitspakete

| Priorität | Paket | Status |
|---|---|---|
| P0 | Isolierte PostgreSQL-18-DB für Migration-/Launcher-/Creator-E2E-Abnahme bereitstellen | BLOCKIERT |
| P1 | Authentifizierte Browserabnahme der Creator-Suite und Admin-Seiten mit synthetischen Konten | BLOCKIERT |
| P1 | Provider-Abnahmen für Twitch, TikTok, PlayStation und Discord | BLOCKIERT |
| P1 | API-/Frontend-Inventar je Seite mit echten Leer-/Fehlerzuständen vervollständigen | OFFEN |
| P2 | Original-Streammotive oder separat freigegebener Kreativauftrag | BLOCKIERT |
| P2 | Multi-Publisher | BLOCKIERT / pausiert gemäß Auftrag |

### Auftrag 10 – Creator-Studios und Editoren

| Bereich | Status | Nachweis / Grenze |
|---|---|---|
| Audio Studio Persistenz | IMPLEMENTIERT / GETESTET | Kanonisches Preset-Upsert, Account-Lock, erwartete Version und 409-Konflikt; `scripts/test-creator-studios.mjs` und Root-Check |
| Universal Builder | IMPLEMENTIERT / GETESTET | Servervalidierung fuer Design, Plattform, Elemente, Geometrie, lokale Quellen und 512 KiB; atomare Save-/Rename-/Archive-CAS |
| Gemeinsame Projekt-Fallbacks | IMPLEMENTIERT / GETESTET | `src/projects.js` und `src/tool-projects.js` liefern Versionen und verweigern stale PATCH-/DELETE-Schreibungen |
| Widget / Scene / Stream / Cut / Stream Maker | IMPLEMENTIERT / GETESTET | Bestehende Validator-, Publication-, Output-, Timeline-, Quoten- und Versionsvertraege bleiben im Root-Check aktiv |
| Creator Editor / Asset-Bibliothek / Games | IMPLEMENTIERT | Vorhandene Strukturen und Sicherheitsgrenzen erhalten; praktische geschuetzte Browserabnahme offen |
| Export / Launcher | GETESTET | Claim-, Gerätebindungs-, HTTPS- und Secret-Redaction-Vertraege; kein echter Renderer oder OBS-Schreibpfad behauptet |
| Authentifizierte visuelle Abnahme | BLOCKIERT | Keine synthetische PG18-Session und keine neue Screenshotserie in diesem Auftrag |

Der vollstaendige technische Befund steht in
`docs/operations/AUFTRAG_10_CREATOR_STUDIOS.md`, die Einzelmatrix in
`docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv`. Provider-Realabnahmen, PG18-
End-to-End, native Renderingpfade, OBS-Read-only-Handschlag und Migration 026
bleiben separate Gates.

### Auftrag 11.1 – gemeinsame Provider-Architektur

| Bereich | Status | Nachweis / Grenze |
|---|---|---|
| Gemeinsame Providerverträge | GETESTET | `src/provider-contracts.js` und `src/provider-capabilities.js`; Zustände, Verbindungstypen, Scope-/Expiry- und Public-Projektionen |
| OAuth-Sicherheit | GETESTET | `src/provider-oauth.js`; Hash-State, Account-/Providerbindung, Einmalverbrauch, Ablauf, HTTPS-/Redirect-Prüfung; Twitch-PKCE-Verifier fail-closed |
| Tokenverwaltung | GETESTET | Legacy-AES-GCM bleibt lesbar; `PROVIDER_TOKEN_KEY` v2 ohne Klartext-Fallback; Tamper-/Kompatibilitätstest |
| Refresh-Rotation | GETESTET | Advisory-Lock plus `FOR UPDATE`, atomare Speicherung, Refresh-Expiry, Rotations- und Netzwerkfehlerverträge |
| Provider-HTTP | GETESTET | feste HTTPS-Allowlist, Timeout, Größenlimit, manuelle Redirects, JSON-/Header-/Rate-Limit-Fehler |
| Synchronisierung / Projektion | GETESTET / BLOCKIERT | neutrale unbekannte Zustände und keine Fake-Nullen; additive persistente Sync-Ledger und echte Providerabnahme fehlen |
| YouTube / Discord | BLOCKIERT | keine aktive OAuth-/Statistikquelle und keine funktionslosen Buttons ergänzt |
| PlayStation / OBS | IMPLEMENTIERT / BLOCKIERT | bestehender Launcher-Import bzw. lokale OBS-Read-only-Grenze erhalten; Realabnahme offen |

Der vollständige Auftrag-11.1-Bericht steht in
`docs/operations/AUFTRAG_11_1_PROVIDER_ARCHITEKTUR.md`. Die verwendeten
offiziellen OAuth-Vertragsgrundlagen und die Folgeaufträge sind dort sowie im
Provider-Masterplan vermerkt.

### Auftrag 11.2 – technische Twitch-Vervollständigung

| Bereich | Status | Nachweis / Grenze |
|---|---|---|
| Twitch OAuth, Validate, Refresh und Revoke | GETESTET / EXTERNE ABNAHME OFFEN | src/twitch.js; PKCE, client_id-/user_id-Bindung, verschlüsselte Rotation und sicherer Disconnect |
| Twitch Kanal, LIVE, Follower, VODs und Clips | GETESTET / EXTERNE ABNAHME OFFEN | twitch-contracts.js, creator/content-Route und öffentliche media-Route; echte Providerantworten fehlen |
| Öffentliche Startseite | GETESTET | creator-state/live-session-Projektion, Twitch VOD-/Clip-Sektion und unknown/stale ohne Fake-Offline |
| EventSub und Chat | GETESTET / BLOCKIERT | Vertragsplan, HMAC, Replay-Guard und Cleanup; keine aktive Subscription, Webhook-Route oder Chat-Ingestion |
| Schema / Migration | GETESTET | keine Migration; bestehende twitch_connections-Tabelle bleibt Master |
| Echte Twitch-Abnahme | BLOCKIERT | keine Credentials, Callback-Freigabe, Testkonto oder Provider-Schreibaktion in diesem Auftrag |

Der vollständige Befund steht in
docs/operations/AUFTRAG_11_2_TWITCH_INTEGRATION.md. Nach der ausdrücklichen
Twitch-Realabnahme wird als Folgeauftrag 11.3 TikTok – persistente
Profil-/Video-Projektion empfohlen.

### Auftrag 11.3 – technische TikTok-Vervollständigung

| Bereich | Status | Nachweis / Grenze |
|---|---|---|
| TikTok OAuth und Accountbindung | GETESTET / EXTERNE ABNAHME OFFEN | State-Cookie, DB-State, Sessionbindung, einmaliger Verbrauch, exakte Redirect-URI; Login Kit Web dokumentiert für diesen Flow keinen PKCE-Parameter |
| Token-Lebenszyklus | GETESTET / EXTERNE ABNAHME OFFEN | `open_id`, tatsächliche `expires_in`/`refresh_expires_in`, verschlüsselte Rotation, Lock, Revoke und lokaler Disconnect bei unbestätigtem Remote-Status |
| Profil und Statistiken | GETESTET | Scope-getrennte `/v2/user/info/`-Felder, unbekannte Werte bleiben `null`, keine persistente Profilprojektion ohne Migration |
| Videos und Cover | GETESTET | Cursor-/20er-Limit, List/Query, ID-Deduplizierung, Safe-URLs, flüchtige Cover-URLs, private Accountbindung |
| Öffentliche Website / TikTok-Hub | GETESTET / EXTERNE ABNAHME OFFEN | explizite Public-Allowlist, Creator-Content-Route, Stale-/Rate-Limit-/Leerzustände, keine Fake-Daten |
| TikTok LIVE / Publishing | BLOCKIERT / NICHT NACHGEWIESEN | Display API enthält keinen allgemeinen LIVE-/Encoder-/RTMP-Vertrag; Upload/Publish/OBS-Schreiben bleibt deaktiviert |
| Schema / Migration | GETESTET | Migration 005 unverändert; additive Profil-/Sync-Projektion nur als freigabepflichtiger Entwurf dokumentiert |

Der vollständige Befund steht in
`docs/operations/AUFTRAG_11_3_TIKTOK_INTEGRATION.md`. Die offenen Twitch-
EventSub-/Chat- und Ledger-Arbeiten bleiben erhalten. Als nächster Provider-
auftrag wird 11.4 YouTube empfohlen.

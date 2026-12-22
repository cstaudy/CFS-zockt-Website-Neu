# Auftrag 14.7.2 – abschließende unabhängige Freigabevorbereitung

Stand: 30.11.2026 · Ausgangs-HEAD `4a2fddd5b95da8ecc4d8af3d6557ec238ff8f5e0` · kein Push, Merge oder Deployment

Dieser Bericht bewertet ausschließlich den lokalen Website-3-Checkout. Es wurden keine Produktionsdatenbanken, echten Providerkonten, Mailkonten oder OBS-Schreiboperationen verwendet. Auftrag 15 bleibt zurückgestellt.

## Ergebnis

Der Inventar-Blocker ist behoben; PostgreSQL 18.6, Migrationen 001–035, Backup/Restore/Concurrency, Creator-/Launcher-E2E und der native FFmpeg-/FFprobe-Lauf sind PASS. Die erneute authentifizierte Edge-Matrix bleibt wegen einer konkret reproduzierten Windows-Sandbox-/Renderer-Blockade offen. Das ist keine Freigabeentscheidung.

## 1. Korrektur des Inventartests

Die verbindliche Statusdefinition steht in `docs/WEBSITE_FUNKTIONSINVENTAR_STATUS.md`.

`TECHNISCH IMPLEMENTIERT` bedeutet ausschließlich: Code, Verträge und lokale Anbindung sind vorhanden; ausdrücklich offene Browser-, Provider-, Mail-, Geräte-, Produktions- oder sonstige Realabnahmen bestehen weiter. Der Status beweist keine Produktionsreife und ersetzt keine fehlende Funktion.

Der konkrete Inventarfehler war kein fehlendes Feature: Zwei historische `PAGE`-Zeilen für `pages/design-vorschau.html` und `pages/original-design.html` verwiesen auf Dateien, die nach Auftrag 14.6.2 bereits aus dem aktiven Checkout entfernt waren. Der Validator erwartete damit einen veralteten Bestand. Die beiden stale `PAGE`-Zeilen wurden entfernt; der historische `FLOW;original-design-catalog`-Eintrag bleibt als `ENTFERNT` dokumentiert. Der Validator ermittelt jetzt den erwarteten HTML-Bestand zuerst und vergleicht die Inventarseiten exakt damit.

Nachweis: `node scripts/test-website-function-inventory.mjs` → PASS, 58 HTML-Seiten und 26 Kernflows. Keine fehlende Funktion wurde durch eine Statusänderung als vollständig markiert.

## 2. Prüfstatus

| Prüfung | Ergebnis | Nachweis / Ursache |
|---|---|---|
| Root-Gesamtregression | PASS | `npm.cmd run check` |
| Website-Inventar | PASS | `node scripts/test-website-function-inventory.mjs` |
| Projektgrenzen | PASS | 819 sichtbare/verfolgte Pfade, keine Haushalts-App-Übernahme |
| Design-/Asset- und Streamdesign-Evidence | PASS | `npm.cmd run test:design-evidence`, `npm.cmd run test:project-boundaries` |
| Responsive Vertrag | PASS | 58 Seiten, 980/760/520 px; Root-Check |
| DOM-/Accessibility-Vertrag | PASS | HTML-Integrität, Labels, Alttexte, Fokus- und Fehlerprüfungen |
| Authentifizierte Browsermatrix | BLOCKIERT | Edge 158.0.4370.45; Page-Target ohne Renderer-PID; `Page.enable` Timeout |
| Vorhandene authentifizierte Evidenz | PASS, historisch belastbar | redigierter 14.4-Bericht: 408/408, vier Viewports, 0 Overflow-/Accessibility-/Screenshotfehler |
| PostgreSQL-Version | PASS | direkte isolierte `postgres.exe`-Instanz 18.6 auf Loopback |
| Migrationen 001–035 | PASS | Legacy-Upgrade, Baseline, Idempotenz, Checksum-Guard und frisches `npm.cmd run migrate` |
| Backup / Restore / Concurrency | PASS | Dump, Tamper-Hash, Clean-Restore, Digest und Auth-Concurrency |
| Native FFmpeg / FFprobe | PASS | portabler Release-Essentials-Build 9.1, echter H.264/AAC-Export, FFprobe und Dekodierung |
| Electron-Smoke | BLOCKIERT | Windows ACL/AppContainer; keine ACL-Änderung |
| Launcher-Vertrags-/Unit-Tests | PASS | `npm.cmd --prefix launcher run check`, `npm.cmd --prefix launcher test` 21/21 |
| OBS-Realabnahme | OFFEN / bewusst read-only | kein OBS-Prozess und kein Passwort verwendet |

## 3. Ursachen der erneut blockierten Prüfungen

### PostgreSQL Windows-Wrapper

`npm.cmd run test:pg18-windows` ist standardmäßig fail-closed. Mit der lokalen Opt-in-Freigabe startete `initdb`, aber `pg_ctl` scheiterte in der verwalteten Windows-Sandbox mit:

```text
could not create restricted token: error code 87
could not re-execute with restricted token: error code 3
```

Die freigegebene lokale PostgreSQL-18.6-Installation unter `C:\Program Files\PostgreSQL\18\bin` war vorhanden. Der Lauf wurde deshalb mit der nicht systemweiten Alternative `postgres.exe` direkt auf einem zufälligen Loopback-Port und in einem Wegwerf-Datenverzeichnis ausgeführt. Der direkte Lauf war PASS; kein bestehender Dienst wurde gestoppt oder verändert. Der Wrapper selbst bleibt wegen seiner Sandbox-Abhängigkeit reproduzierbar blockiert.

### Edge-CDP

Geprüft wurden ausschließlich neu gestartete Edge-Prozesse mit zufälligem Loopback-CDP-Port, eindeutiger temporärer Profil-ID und anschließender Prozessbereinigung. Die vorhandene Konfiguration aus Auftrag 14.4 wurde wiederverwendet: `--headless=new`, `--disable-gpu`, `--user-data-dir`, `--remote-debugging-address=127.0.0.1` und zufälliger Port.

Der Browser-Endpunkt `/json/version` antwortet und ein CDP-Handshake ist möglich. `Target.attachToTarget` funktioniert am Browser-Endpunkt. Der Page-Target wird jedoch mit `pid: 0` gemeldet und beantwortet `Page.enable` nicht. Edge beendet unter der aktuellen Sandbox zusätzlich den GPU-Prozess mit Exit `2147483651` und meldet `GPU process isn't usable`. Ein 15-Sekunden-CDP-Timeout tritt danach in `scripts/test-authenticated-browser.mjs` auf.

Nicht verwendet wurden `--no-sandbox`, `--disable-gpu-sandbox`, ACL-Änderungen, vorhandene Browserprofile, fremde Browserprozesse oder externe Ziele. Der konkret erforderliche nächste Schritt ist ein freigegebenes Windows-Testprofil bzw. eine verwaltete Testumgebung, in der Edge-Renderer/AppContainer die isolierte Testprofilstruktur lesen und einen Renderer starten dürfen. Danach ist derselbe Opt-in-Lauf erneut auszuführen.

### Electron-Smoke

Der reguläre Test bleibt absichtlich blockiert. Der exakte bereits bekannte PowerShell-Befehl für den Auftraggeber lautet:

```powershell
npm.cmd --prefix launcher run smoke
```

Die Diagnose nennt als Ursache, dass der Electron-Sandbox-Prozess `launcher\test\[TEMP_ARTIFACT]\dist` nicht lesen darf, weil der ACL-Eintrag für `ALL APPLICATION PACKAGES` fehlt. Die vorgeschlagene `icacls`-Änderung wurde nicht ausgeführt. Auch `--no-sandbox` oder eine andere Sandbox-Umgehung wurde nicht verwendet.

## 4. Native Medien

Der bereits freigegebene portable Weg wurde benutzt; keine systemweite Installation und kein Repository-Binary:

| Punkt | Nachweis |
|---|---|
| Quelle | `https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip`, verlinkter Windows-Build der offiziellen FFmpeg-Downloadseite |
| Version | FFmpeg/FFprobe `9.1-essentials_build-www.gyan.dev` |
| Archiv-SHA-256 | `B9BBBB3ACECE000CBEEC994F856649354E52C773807841E78908374B24D658FD` |
| `ffmpeg.exe` SHA-256 | `ED8F66CB877087A96F5BBB40A2944F0E764F2AD8870D5CB647360D912E62BC07` |
| `ffprobe.exe` SHA-256 | `DF0199F606FAA88E9AD192732A7C3987ACFB647663534C297772E17730611A08` |
| E2E | `CFS_NATIVE_MEDIA_ACCEPTANCE=yes`, `scripts/test-native-render-e2e.mjs` → PASS |
| Ausgabe | 2 echte MP4-Dateien, je 1,520 s, H.264/AAC, 1080×1920; erneute FFprobe-/Dekodierprüfung PASS |

Die temporären Binärdateien und synthetischen Ausgabedateien wurden nicht in das Repository oder das Freigabe-ZIP aufgenommen.

## 5. Funktions- und Plattformmatrix

Die ausführliche SOLL-IST-Matrix steht in `docs/WEBSITE3_SOLL_IST_FUNKTIONSMATRIX.csv`, die Providerdetails in `docs/PROVIDER_FUNKTIONSVOLLSTAENDIGKEIT.csv`. Diese Matrix präzisiert Implementierung, Nachweis und Grenze.

| Bereich | Implementiert und lokal nachgewiesen | Backend / Frontend / Persistenz / Sync / öffentliche Darstellung / Creator | Technisch fehlend oder externe Grenze |
|---|---|---|---|
| Twitch | OAuth-Vertrag, Tokenbindung/Refresh/Disconnect, Kanal-/LIVE-/VOD-/Clip-Read-Modelle, sichere Fallbacks, EventSub-Verifikation und Replay-Schutz; lokale Vertrags- und Provider-Tests PASS | `/api/integrations/twitch/*`, `/api/auth/twitch/callback`, `/api/creator/twitch/*`, `/api/public/twitch/*`; Integrations-/Creator-UI; Provider-Sync-/Projection-Tabellen; Stream-/Widget-Integration; öffentliche Projektion nur bestätigter Daten | Keine echte Credential-/Callback-/Quota-/LIVE-Abnahme; Chat und aktive EventSub-Ingestion bleiben nicht freigegeben bzw. nicht als echte Laufzeit nachgewiesen |
| TikTok | Login-Kit-/Display-API-Verträge, Scope-Trennung, Profil-/Video-Normalisierung, Cursor-/Query-Grenzen, Rotation/Disconnect und öffentliche Allowlist; lokale Tests PASS | `/api/integrations/tiktok/start`, `/api/auth/tiktok/callback`, `/api/creator/tiktok/*`, `/api/public/tiktok/videos`; TikTok-UI und Creator-Widgets; accountgebundene Sync-Ledger-/Projection-Daten; öffentliche Videos nur Allowlist | Keine echte Credential-/Callback-/Rate-Limit-Abnahme; TikTok-LIVE-/Encoder-/Publisher-Funktion fehlt technisch bzw. ist nicht nachgewiesen |
| YouTube | Read-only OAuth/PKCE, Kanal-/Upload-/Video-Normalisierung, Pagination, Cache und Disconnect; lokale YouTube- und OAuth-Tests PASS | `/api/integrations/youtube/start`, `/api/auth/youtube/callback`, `/api/creator/youtube/*`, `/api/public/youtube`; Integrations-/Creator-Frontend; verschlüsselte Token-/Projection-Persistenz; Sync und öffentliche Kanal-/Video-Projektion | Keine Google-OAuth-/Quota-/echte Kanalabnahme; kein YouTube-Publishing, kein echter Account verbunden |
| Discord | Public-Widget-Read-Model, sichere Invite-URL-/Count-Normalisierung, Cache und neutraler Fallback; lokale Vertragsprüfung PASS | `/api/public/discord` und kombinierte Community-Projektion; öffentliche Website-Anbindung; keine privaten Accountdatenpersistenz; Creator/Widget-Darstellung nutzt nur bestätigte Communitywerte | Ja, Community-Daten können technisch aus dem **öffentlichen Discord-Widget** abgerufen werden, wenn `DISCORD_GUILD_ID` und Widget-Konfiguration vorhanden sind. Nein zu OAuth/Bot/Memberliste/privaten Serverdaten; echte Widget-Erreichbarkeit und Werte sind nicht abgenommen |
| PlayStation | Validiertes `cfs_playstation_export_v1`, Preview ohne Schreiben, deduplizierter Import, Sichtbarkeit, Launcher-Sync-Vertrag und private/öffentliche Projektion; lokale Tests PASS | `/api/creator/playstation/*`, `/api/public/playstation`, `/api/launcher/playstation/sync`; PlayStation-Seite und Creator-UI; `playstation_*`-Persistenz; Launcher-Synchronisierung und öffentliche Allowlist | Der PlayStation-Spielekatalog ist **nicht vollständig automatisch nutzbar**: kein nachgewiesener vollständiger PSN-Katalog, keine direkte PSN-API-/Account-Synchronisierung; nutzbar ist der validierte Import-/Launcher-Katalog. Echte Geräte-/Datenabnahme offen |
| Eigene Creator-Editoren | Widget, Scene, Universal Builder, Stream Maker, Stream Studio, Cut, Audio, Creator Editor, eigene Medien/Overlays/Widgets; Creator-Studio-Verträge und Creator-/Launcher-E2E PASS; native Medienlauf PASS | Accountgebundene CRUD-/Revision-/Publish-Routen, Quoten, Eigentümerprüfungen, Projekt-/Asset-/Jobtabellen; vorhandene Studio-Frontends; öffentliche Widget-/Scene-/Stream-Maker-Ausgaben; Creator-Integration in Dashboard und Integrationsseiten | Vollständige praktische Durchläufe, Zielgeräte, Storage-/Cancel-/Fehlerabnahme und externe Providerdaten bleiben Realabnahmen; keine vorgefertigten Designpakete |
| Windows-Launcher | Device-Claim, signierte Geräteauth, Ablauf/Revocation, Job-Claim, sichere URL, Native-Renderer-Vertrag; Unit-/Contract-Tests 21/21 und PG18-Creator-E2E PASS | `/api/launcher/*`, `/api/creator/launcher/*`, `launcher/`, `src/launcher.js`; Geräte-/Job-/Projektpersistenz; Status-/Claim-Sync; Cut-Export-Anbindung | Electron-GUI-Smoke blockiert durch Windows-ACL/AppContainer; Windows-Installer-/Zielgerätabnahme offen |
| OBS | Cookie-freie öffentliche Scene-/Widget-/Stream-Maker-Ausgaben, Token-/Revocation-/Renderer-Contracts; statische OBS-Tests PASS | öffentliche Rendererpfade, sichere Iframe-/Token-Ausgaben; Creator-Publishing und OBS-URL-Anbindung | Echter OBS-Prozess-/WebSocket-/Installerlauf offen; OBS bleibt ausschließlich read-only, keine Schreiboperation |
| Account / Admin / Shop | Registrierung, Login, Session, Recovery, MFA-Verträge, Admin-Elevation/Read-Modelle und technischer Shopkatalog; Root-/PG18-E2E PASS | `/api/account/*`, `/api/admin/*`, `/api/shop/*`; Account-/Admin-/Shopseiten; Account-, Audit-, Katalog- und Projektmodelle | Mailversand, echte Administrator-/Geräteabnahme, Billing/Commerce bleiben deaktiviert; keine Zahlungs- oder Produktionsdaten |

## 6. Design-, Asset- und Scope-Vollständigkeit

- Das Website-Design ist als gemeinsames System umgesetzt: dunkles Marineblau, Cyan/Weiß, matte Typografie, gemeinsame Navigation/Footer, responsive Breakpoints und vorhandene CFS-Brand-/Bergsee-Assets. Der lokale Assettest meldet 49 geprüfte HTML-Seiten und 0 fehlende lokale Assets; der Root-Responsive-/HTML-Lauf deckt 58 Seiten ab.
- Die sechs freigegebenen Referenzbilder und die Branddateien bleiben als Referenznachweise im Paket. Mockup-Zahlen und Spiele wurden nicht als echte Daten bewertet.
- Vorgefertigte Streamdesign-Kataloge, 31er-/16er-/496er-Angebote, Vorschauen, Originaldesign-Importe und zugehörige Shopangebote sind aus dem aktiven Umfang entfernt. `test-original-design-evidence.mjs` ist PASS; das historische Archiv liegt ausschließlich unter `docs/operations/archives/`.
- Die aktuellen redigierten Laufzeitscreenshots liegen unter `docs/operations/browser-captures/20261130/` und `docs/operations/browser-captures/20261130-authenticated/`. Der authentifizierte Satz enthält ausschließlich synthetische Rollen und redigierte E-Mail-Felder. Wegen des aktuellen Edge-Blocks wurde dieser Satz nicht überschrieben; der UI-Quellstand hat sich seit der belastbaren 14.4-Aufnahme nicht geändert. Die Hashes sind im Sicherungsmanifest des Pakets.

## 7. Offene Entwicklungsarbeiten und echte Realabnahmen

### Technische mögliche Freigabeblocker

1. Migration 026 muss am tatsächlichen freigegebenen Ziel-Ledger read-only vorgeprüft, mit Betreiberfreigabe und vorherigem Backup bewertet werden. Das bleibt ein Produktionsfreigabeblocker. Keine Ziel-DB wurde geöffnet.
2. Der authentifizierte Edge-Matrixlauf benötigt ein Windows-Testprofil, in dem der Edge-AppContainer-Renderer das isolierte Profil starten darf. Keine ACL-/Sandbox-Umgehung ist akzeptabel.
3. Der Electron-Smoke benötigt dieselbe freigegebene Windows-Sandbox-/ACL-Korrektur außerhalb dieses Repositories oder einen Auftraggeberlauf mit dem oben genannten Befehl.
4. Der PlayStation-Vollkatalog und automatische PSN-Synchronisierung sind technisch nicht implementiert/nicht nachgewiesen; der sichere Importpfad ist nicht mit einem vollständigen Katalog gleichzusetzen.

### Ausstehende echte gemeinsame Abnahme

Echte Provider-, Mail-, OBS-, Geräte-, Installer-, Quota-, Ziel-DB- und manuelle Screenreader-/WCAG-Prüfungen sind bewusst Bestandteil der späteren gemeinsamen Gesamtabnahme. Sie sind kein Grund, Auftrag 15 technisch zu verhindern, sofern die technischen Implementierungs- und Nachweisblocker separat behandelt werden. Auftrag 15 wird hier nicht gestartet.

## 8. Nachweise, Sicherung und Schutzgrenzen

Das Freigabe-ZIP enthält die Vollständigkeitsprüfung, SOLL-IST- und Provider-Matrizen, Design-/Assetinventar, technische Abschlussmatrix, offene Entwicklungsarbeiten und Realabnahmen, redigierte Screenshots, Testnachweise, Git-Nachweise und Sicherungsmanifest.

Es gab keinen Push, Merge, Deployment, keine PR-#124-Änderung, keine Änderung an bestehenden Migrationen, keine ACL-Änderung, keine Providerverbindung, keine OBS-Schreiboperation, keine Aktivierung von Multi-Publisher, Billing oder Commerce und keine Übernahme von Haushalts-App-Bestandteilen.

# Technische Abschlussmatrix – CFS Zockt Website 3

Stand: 06.12.2026 · Branch `security/staging-neon-tls-20261125` · lokaler HEAD
`1e809952e39e801d00212f9df673476e492c18c0` (uncommitted Arbeitsbaum)

Diese Matrix trennt technische Implementierung, lokale Automatisierung,
Datenbankabnahme und externe Realabnahme. Das kanonische Detailinventar mit
Backend-Route, Frontend-Handler, Berechtigung und Persistenz bleibt
`docs/WEBSITE_FUNKTIONSINVENTAR.csv`; diese Matrix bewertet zusätzlich die
tatsächliche technische Vollständigkeit.

## Kanonischer Nachtrag 06.12.2026

Die aktuelle lokale Abnahme umfasst 64 HTML-Dateien und 27 inventarisierte
Kernflüsse. Die vollständige Regression `npm.cmd run check` ist PASS; der
normale lokale Website-/PostgreSQL-Lifecycle, der isolierte Website-Studio-/
Shop-Browserlauf, der 30-Minuten-Stabilitätslauf sowie der lokale Backup-/
Restore-Nachweis sind separat belegt. Diese Matrix trennt weiterhin lokale
Nachweise von persönlicher und externer Freigabe. Migration 026 bleibt
Produktionsfreigabeblocker; 037–039 bleiben unregistrierte Entwürfe.
Der aktuelle Lighthouse-Lauf bleibt WARN (Performance 59 Desktop / 72 Mobil,
übrige Kategorien jeweils 100). Der Arbeitsbaum ist uncommitted; es wurden
keine externen Änderungen vorgenommen.

## P0 – Erklärung der HTML-Seitendifferenz

Der Arbeitsbaum enthält weiterhin 60 HTML-Dateien. Die zuletzt gemeldeten 51
gezählten Seiten stammen aus dem statischen Boundary-Lauf: gezählt werden die
Startseite und die 50 Dateien unter `pages/`. Neun technische bzw. öffentliche
Runtime-Dateien werden dort nicht in diese Kennzahl eingerechnet:

| Nicht in „51 Seiten“ enthalten | Rolle | Nachweis |
|---|---|---|
| `assets/cfson/obs-probequelle.html` | bewusst pausierte lokale OBS-Probequelle | Inventar, HTML-Integrität |
| `auth/tiktok/callback.html` | OAuth-Rückkehrseite | Inventar, HTML-Integrität |
| `games/runtime.html` | öffentliche Game-Runtime | Static-Boundary, HTML-Integrität |
| `launcher/renderer/index.html` | Electron-Launcher-Renderer | Launcher 19/19, Electron-Verträge |
| `widgets/follower-goal.html` | signierte öffentliche Widgetausgabe | Widget-Renderer-Tests |
| `widgets/output.html` | öffentliche Widgetausgabe | Widget-Ausgabetest |
| `widgets/scene.html` | öffentliche Szenenausgabe | Scene-Output-Tests |
| `widgets/stream-maker.html` | signierte Stream-Maker-Ausgabe | Stream-Maker-Output-Test |
| `widgets/studio.html` | öffentliche Studioausgabe | Widget-Renderer-Test |

Es wurde keine Seite gelöscht und keine künstliche Seite ergänzt. Der aktuelle
Website-Inventartest bestätigt `60 HTML-Seiten und 26 Kernabläufe`.

## Vollständiges Seiteninventar

| Seite | Tatsächlicher Status | Automatischer Nachweis / technische Grenze |
|---|---|---|
| `index.html` | AUTOMATISIERT GETESTET | Startseiten-, Game-, HTML- und Providerverträge; externe Providerabnahme offen |
| `pages/account.html` | AUTOMATISIERT GETESTET | Auth-/E-Mail-/MFA-/Login-Verträge; geschützter Browserlauf offen |
| `pages/admin.html` | AUTOMATISIERT GETESTET | Admin-Gate und Root-Check; geschützter Browserlauf offen |
| `pages/admin-creators.html` | TECHNISCH IMPLEMENTIERT / BROWSER OFFEN | Overview, Beta-/Release-/Review-/Incident-/Evidence-/Konfigurationspfade und Audit-Export; Provider-Sync, Billing/CSP bleiben begrenzt |
| `pages/audio-studio.html` | AUTOMATISIERT GETESTET | Preset-CAS; Live-Mixer und Browserabnahme offen |
| `pages/beta-acceptance.html` | TECHNISCH IMPLEMENTIERT | Formularvertrag; externe Beta-Abnahme offen |
| `pages/beta-feedback.html` | AUTOMATISIERT GETESTET | Feedbackroute über Support-Storage; Mail-/Browserabnahme offen |
| `pages/branding-test.html` | BEWUSST DEAKTIVIERT | reine Referenz-/Testansicht |
| `pages/cfs-ai.html` | BEWUSST DEAKTIVIERT | AI-Provider und Bridge nicht produktiv aktiviert |
| `pages/cfson-lab.html` | BEWUSST DEAKTIVIERT | lokales Diagnose-Lab ohne Live-Ingest |
| `pages/creator-suite.html` | AUTOMATISIERT GETESTET | Module und Readiness; authentifizierter Browserlauf offen |
| `pages/cut-studio.html` | TECHNISCH UNVOLLSTÄNDIG | atomarer Projektspeicher, begrenztes Cut-Manifest und expliziter Launcher-Renderer; echte FFmpeg-Ausführung lokal blockiert |
| `pages/dashboard.html` | AUTOMATISIERT GETESTET | Creator-Status und Launcher-Release-Policy; Browserabnahme offen |
| `pages/datenschutz.html` | TECHNISCH IMPLEMENTIERT | HTML-Integrität |
| `pages/design-vorschau.html` | ENTFERNT DURCH AUFTRAGGEBER | Auftrag 14.6.2; historische Dateien und Assets separat archiviert |
| `pages/editor.html` | TECHNISCH IMPLEMENTIERT | bestehende Widget-Editorverträge; praktische Editorabnahme offen |
| `pages/error.html` | TECHNISCH IMPLEMENTIERT | HTML-Integrität |
| `pages/forgot-password.html` | AUTOMATISIERT GETESTET | Recovery-Atomik und neutrale Antworten; Mailabnahme offen |
| `pages/games.html` | TECHNISCH IMPLEMENTIERT | Creator-Games-Vertrag; Browser-/Providerabnahme offen |
| `pages/impressum.html` | TECHNISCH IMPLEMENTIERT | HTML-Integrität |
| `pages/integrations.html` | EXTERNE REALABNAHME OFFEN | Providerverträge lokal geprüft; OAuth-/Providerzugänge fehlen |
| `pages/launcher.html` | AUTOMATISIERT GETESTET | Pairing, Claim und PlayStation-Import; isolierter Windows-/PG18-Lauf bestanden |
| `pages/launcher-connect.html` | AUTOMATISIERT GETESTET | Launcher-Auth-Vertrag; isolierter Windows-/PG18-Lauf bestanden |
| `pages/launcher-download.html` | TECHNISCH UNVOLLSTÄNDIG | kein öffentlicher Launcher-Release wird vorgetäuscht |
| `pages/launcher-provider-connect.html` | EXTERNE REALABNAHME OFFEN | Provider-/Launcher-Testzugang fehlt |
| `pages/login.html` | AUTOMATISIERT GETESTET | Login-, Throttle- und Destination-Verträge |
| `pages/merch.html` | TECHNISCH IMPLEMENTIERT | statische Merchdarstellung; Commerce nicht aktiviert |
| `pages/not-found.html` | TECHNISCH IMPLEMENTIERT | HTML-Integrität |
| `pages/nutzungsbedingungen.html` | TECHNISCH IMPLEMENTIERT | HTML-Integrität |
| `pages/obs-setup.html` | BEWUSST DEAKTIVIERT | OBS bleibt ausschließlich read-only |
| `pages/original-design.html` | ENTFERNT DURCH AUFTRAGGEBER | Kein aktiver Originaldesign-Detailpfad mehr; Creator-Tools arbeiten mit eigenen Assets |
| `pages/plans.html` | BEWUSST DEAKTIVIERT | keine produktiven Pläne oder Zahlungen |
| `pages/playstation.html` | AUTOMATISIERT GETESTET | Import, Token, Konflikt, Katalog, Filter und öffentliche Projektion |
| `pages/reset-password.html` | AUTOMATISIERT GETESTET | Recovery-Atomik und One-time-Vertrag |
| `pages/roadmap.html` | TECHNISCH IMPLEMENTIERT | Statusdarstellung ohne Fake-Freigaben |
| `pages/scene-studio.html` | AUTOMATISIERT GETESTET | Draft/Publish/Revocation; OBS-/Browserabnahme offen |
| `pages/security.html` | TECHNISCH IMPLEMENTIERT | HTML-Integrität |
| `pages/settings.html` | AUTOMATISIERT GETESTET | Creator-Settings-Route; Browserabnahme offen |
| `pages/setup.html` | AUTOMATISIERT GETESTET | Creator-Settings-/Modulvertrag |
| `pages/shop.html` | TECHNISCH UNVOLLSTÄNDIG | eigene Creator-Bundles und öffentlicher technischer Katalog; Migration-032-Datensätze ohne Commerce |
| `pages/shop-product.html` | TECHNISCH UNVOLLSTÄNDIG | Creator-Bundle-Workflow und neutraler technischer Produktdetailpfad ohne Commerce |
| `pages/stream-maker.html` | AUTOMATISIERT GETESTET | Bundle, Tokenrotation und signierte Ausgabe; Browser-/OBS-Abnahme offen |
| `pages/stream-studio.html` | AUTOMATISIERT GETESTET | versionierter CAS-Zustand; Live-Engine pausiert |
| `pages/support.html` | AUTOMATISIERT GETESTET | Support-Report und Adminmoderation |
| `pages/system-check.html` | AUTOMATISIERT GETESTET | Release-Policy und technische Statusverträge |
| `pages/technical-status.html` | AUTOMATISIERT GETESTET | Evidence-/Release-Readiness-Verträge |
| `pages/tiktok.html` | EXTERNE REALABNAHME OFFEN | Display-/Profil-/Video-Read lokal; LIVE-Schnittstelle nicht nachgewiesen |
| `pages/universal-builder.html` | AUTOMATISIERT GETESTET | CAS, Manifest und lokaler ZIP-Export |
| `pages/verify-email.html` | AUTOMATISIERT GETESTET | E-Mail-Verifizierungsvertrag |
| `pages/website-abnahme.html` | BEWUSST DEAKTIVIERT | gemeinsame Realabnahme erst nach Freigabe |
| `pages/widget-studio.html` | AUTOMATISIERT GETESTET | Widget-/Asset-/Publication-Verträge; Browser-/OBS-Abnahme offen |
| `assets/cfson/obs-probequelle.html` | BEWUSST DEAKTIVIERT | lokale Probequelle, kein Live-Feature |
| `auth/tiktok/callback.html` | EXTERNE REALABNAHME OFFEN | OAuth-Callbackdarstellung |
| `games/runtime.html` | TECHNISCH IMPLEMENTIERT | öffentliche Runtime-Verträge |
| `launcher/renderer/index.html` | TECHNISCH IMPLEMENTIERT | Pairing, Claim, expliziter Native-Render-Button und Renderer-Contract; Windows-/FFmpeg-Lauf offen |
| `widgets/follower-goal.html` | TECHNISCH IMPLEMENTIERT | signierte Widgetausgabe |
| `widgets/output.html` | TECHNISCH IMPLEMENTIERT | öffentliche Widgetausgabe |
| `widgets/scene.html` | TECHNISCH IMPLEMENTIERT | öffentliche Szenenausgabe |
| `widgets/stream-maker.html` | TECHNISCH IMPLEMENTIERT | signierte Stream-Maker-Ausgabe |
| `widgets/studio.html` | TECHNISCH IMPLEMENTIERT | öffentliche Studioausgabe |

## Kernabläufe und Plattformen

| Funktion | Zuständige Implementierung | Datenmodell / Route | Tests | Status / Restbedingung |
|---|---|---|---|---|
| Öffentliche Website | `index.html`, `assets/js/cfs-gaming-home-v112.js` | öffentliche Read-Routen | `test-public-home`, `test-home-real-games` | AUTOMATISIERT GETESTET; Provider-Realabnahme offen |
| Registrierung/Login/MFA/Sessions | `src/auth.js`, `src/mfa*.js` | `accounts`, `sessions`, MFA-Routen | Auth-, TOTP-, Recovery-Tests | AUTOMATISIERT GETESTET; geschützter Browserlauf offen |
| E-Mail-Verifizierung/Recovery | `src/email-verification.js`, `src/mail.js` | Migrationen 013/016/026 | E-Mail-/Recovery-Tests, isolierter PG18-Lauf | SYNTHETISCHE DATENBANKABNAHME BESTANDEN; Mailprovider offen; Migration 026-Ledger bleibt Releaseblocker |
| Account-Export/Löschung | `src/auth.js` | account-owned query/delete | Auth-Verträge | AUTOMATISIERT GETESTET; Browserabnahme offen |
| Twitch | `src/twitch.js`, `src/public-twitch.js` | `twitch_connections`, public read | `test-twitch-integration` | EXTERNE REALABNAHME OFFEN; keine Publishingrechte |
| Twitch EventSub/Chat | `src/twitch-eventsub-ingestion.js` | Migrationen 029/034, opt-in Webhook | EventSub-Signatur- und Ingestion-Test | TECHNISCH IMPLEMENTIERT; standardmäßig deaktiviert, PG18/Callback offen |
| TikTok | `src/tiktok.js` | Migration 028, OAuth-/Sync-Routen | TikTok- und Persistenztests | EXTERNE REALABNAHME OFFEN; LIVE nicht verfügbar |
| YouTube | `src/youtube.js`, `src/youtube-public.js` | Migration 028/033/030 | YouTube- und OAuth-Tests | TECHNISCH IMPLEMENTIERT; Google-Quota/OAuth/PG18 offen |
| PlayStation | `src/playstation.js`, `assets/js/playstation.js` | Launcher-Import, Migration 029 | Import-, State-, View-Tests | AUTOMATISIERT GETESTET; isolierter Windows-/Launcher-/PG18-Lauf bestanden |
| Discord | `src/discord-public.js`, `src/discord-contracts.js` | öffentliches Widget-Read | Discord-Vertragstest | TECHNISCH IMPLEMENTIERT; Widgetfreigabe/Browserabnahme offen; Mitgliederzahl bleibt `null` |
| OBS | `src/public-live.js`, Widget-/Scene-Output | signierte read-only Ausgaben | Launcher-/OBS-Verträge | BEWUSST DEAKTIVIERT für Schreiboperationen; OBS-Realabnahme offen |
| Windows-Launcher | `launcher/`, `src/launcher.js`, `launcher/src/native-renderer.js` | Device-/Claim-/Jobtabellen; lokaler Renderplan | Launcher-/Renderer-Contracts | AUTOMATISIERT GETESTET; isolierter Windows-/PG18-Backendlauf bestanden, GUI und freigegebenes FFmpeg offen |
| Beta-Kohorten | `src/admin-beta.js` | Migration 031, `beta_cohorts`, `beta_cohort_members` | Syntax-/Contract-Tests, DB-Lauf offen | TECHNISCH IMPLEMENTIERT; Sessions, Mailversand und externe Betaabnahme offen |
| Technischer Shopkatalog | `src/admin-catalog.js`, `src/packages.js`, `assets/js/cfs-technical-shop-catalog.js` | Migration 032, `shop_products`, öffentliche Read-Projektion | Syntax-/Contract-Tests, DB-Lauf offen | TECHNISCH IMPLEMENTIERT; Billing/Commerce bewusst deaktiviert |
| Lokaler Server-Smoke | `server.js`, `scripts/test-local-runtime-smoke.mjs` | reale HTTP-Anfragen gegen lokalen Serverprozess | Root-Regression | AUTOMATISIERT GETESTET; DB-lose Katalogantwort bleibt bewusst 503 |
| Admin-/Release-Entscheidungen | `src/admin-beta.js`, `src/admin-catalog.js`, `src/admin-operations.js`, `src/admin-elevation.js`, `audit_events` | audit metadata, Kohorten, Reviews, Incident-/Evidence-Status, sessiongebundene Step-up-Freigabe | `test-admin-operations`, `test-admin-elevation`, Admin-Readiness/Root-Check | TECHNISCH IMPLEMENTIERT; Provider-Sync/CSP/Billing bewusst begrenzt, Browser-/PG18-Abnahme offen |

## Creator-Studios

| Modul | Backend/API | Ausgabe / Wiederherstellung | Status |
|---|---|---|---|
| Stream Studio | `src/stream-studio-state.js`, `/api/creator/stream-studio` | versionierter CAS-Zustand, read-only Laufzeit | AUTOMATISIERT GETESTET; Live-Engine/Multi-Publisher pausiert |
| Widget Studio | `src/widget-adapter.js`, `src/widget-publication.js` | Draft/Publish/Republish/Revocation | AUTOMATISIERT GETESTET; Browser-/OBS-Abnahme offen |
| Scene Studio | `src/studio-adapter.js`, `src/scene-output.js` | Draft/Publish/Revocation | AUTOMATISIERT GETESTET; laufende OBS-Steuerung fehlt bewusst |
| Cut Studio | `src/cut-project-crud.js`, `src/cut-project-save.js`, `src/tool-jobs.js`, `launcher/src/native-renderer.js` | atomarer Timeline-Snapshot, begrenztes Manifest, lokaler expliziter FFmpeg-Renderpfad | TECHNISCH IMPLEMENTIERT / AUSFÜHRUNG OFFEN; `npm --prefix launcher run check`, `native-renderer.test.mjs` |
| Audio Studio | `src/modules.js`, `assets/js/page-audio-studio.js` | Preset-CAS, lokaler WAV-Export | TECHNISCH IMPLEMENTIERT; Live-Mixer/Cloud-Audio pausiert |
| Stream Maker | `src/stream-maker.js`, signierte Outputroute | Bundle-/Tokenversionierung, PNG/HTML/ZIP | AUTOMATISIERT GETESTET; OBS-Abnahme offen |
| Universal Builder | `src/universal-builder.js` | CAS, Manifest, lokaler ZIP-Export | AUTOMATISIERT GETESTET; Asset-/Browserabnahme offen |
| Creator Editor | bestehende Widget-Editor-APIs | Draft und Preview | TECHNISCH IMPLEMENTIERT; praktische Editorabnahme offen |
| Creator Games | `src/games.js` | accountgebundene Regeln/Runtime | TECHNISCH IMPLEMENTIERT; Browser-/Providerabnahme offen |
| Medien-/Assetverwaltung | `src/assets.js`, `src/user-media.js`, Quoten | Owner-/MIME-/Pfad-/Quota-Verträge | AUTOMATISIERT GETESTET; Storage-/Browserabnahme offen |
| Projektverwaltung | `src/projects.js`, `src/tool-projects.js` | Version/CAS/409/Archivierung | AUTOMATISIERT GETESTET; isolierter PG18-End-to-End-Lauf bestanden |

## Sicherheits- und Abschlussstatus

- Keine Haushalts-App-Bestandteile, keine Discord-OAuth-Anmeldung, keine
  privaten Mitgliederlisten und keine Bot-Schreiboperationen.
- Twitch, YouTube, TikTok und Discord bleiben read-only; OBS bleibt read-only.
- Billing, Commerce, Multi-Publisher und öffentliche Launcher-Releases bleiben
  deaktiviert.
- Keine bestehende Migration und kein angewandter Migration-Ledger wurde
  verändert. Migration 026 bleibt ein separater Releaseblocker.
- Verbleibende technische Blockaden sind nicht als bloße externe Abnahme
  umklassifiziert: FFmpeg-Ausführung/Windows-Renderer, geschützter
  Browserlauf, der echte Betreiberbackup-/Ledger-Abgleich für Migration 026
  und fehlende Provider-/Mail-Schnittstellen bleiben offen. Der isolierte
  PG18-/Restore-Lauf ist bestanden. Provider-Sync, CSP-Telemetrie und Billing
  sind weiterhin bewusst begrenzt und nicht als produktiv aktiviert
  ausgegeben.

## PostgreSQL-18-CI-Nachweis

Die isolierte PostgreSQL-18-Abnahme ist in `.github/workflows/check.yml`
technisch verdrahtet und verwendet ausschließlich den kurzlebigen
`postgres:18`-CI-Dienst. Die Pipeline führt die Account-/Creator-Regression,
Passwort-Recovery- und Passwortänderungs-Konkurrenz, den Legacy-Baseline-/MFA-
Upgradepfad, das Legacy-Dump/Restore-Rehearsal sowie den verschlüsselten
Dump-/Restore-/ACL-Probelauf aus. Die destruktiven Läufe verlangen zusätzlich
`CFS_CI_DATABASE_ACCEPTANCE=yes` und verweigern abweichende Datenbank-URLs.
Der lokale datenbanklose Vertragstest
`scripts/test-pg18-workflow-contract.mjs` schützt diese Verdrahtung gegen
spätere Workflow-Regressionen.

Dieser Nachweis ist lokal nicht ausgeführt: PostgreSQL, Docker und Bash sind
in der aktuellen Umgebung nicht freigegeben bzw. nicht verfügbar. Es wurde
keine lokale, Staging- oder Produktionsdatenbank geöffnet. Der Status lautet
daher: CI technisch vorbereitet, lokale PG18-Realabnahme ausstehend.

Die schreibgeschützte GitHub-Prüfung bestätigt zusätzlich: Der Remote-Branch
`security/staging-neon-tls-20261125` steht auf `3f9bd3a`, während der lokale
Arbeitsbaum auf `99d1431` steht. Für den Remote-Commit wurden keine Workflow-
Runs und keine Statuschecks zurückgeliefert. Die PG18-Pipeline ist daher nicht
als erfolgreich ausgeführt zu bewerten; ein Push oder eine automatische
Ausführung wurde nicht vorgenommen.

## Auftrag 14.3 – authentifizierte Browser- und Native-Medien-Fortschreibung

Der lokale authentifizierte Harness `scripts/test-authenticated-browser.mjs` hat 51 HTML-Seiten mit synthetischen Creator- und Admin-Sitzungen in vier Breiten besucht: 408 Matrixpunkte insgesamt. Admin-Elevation, Beta-Mitgliedschaft, Creator-Isolation und Admin-Schutz wurden über die laufende API geprüft.

Der Bericht und die echten Screenshots liegen unter `docs/operations/browser-captures/20261130-authenticated/`. Der automatisierte DOM-Scope meldet 0 fehlende sichtbare Control-Namen, 0 fehlende Bild-Alttexte und 0 Screenshotfehler. Zwei horizontale Admin-Überläufe bleiben im Bericht als Responsive-Restbefund; die letzte CSS-Korrektur muss noch durch eine neue Matrix bestätigt werden.

Der native lokale Mediennachweis steht in `scripts/test-native-render-e2e.mjs`: synthetisches Video plus synthetischer Ton, zwei echte H.264/AAC-Ausgaben, FFprobe- und Dekodierprüfung sowie Ungültig-/Abort-Pfade. `launcher/src/native-renderer.js` verwendet weiterhin keine Shell und führt keine OBS-Schreiboperation aus.

## Browserabnahme – öffentliche Laufzeit

Die öffentliche Startseite wurde als echte laufende Website mit isoliertem
headless Edge bei 390 px und 1280 px geprüft. Das mobile Menü öffnete sich
per tatsächlichem Klick; Login-/Registrierungs-Tabs bestanden den CDP-Lauf.
Der datenbanklose Vertragstest `scripts/test-browser-capture-contract.mjs`
stellt zusätzlich lokale Zielbegrenzung, beobachteten Redirect-Pfad,
Responsive-Metriken und Screenshot-/Interaktionsprüfungen sicher.
Die Aufnahmen liegen in
`docs/operations/browser-captures/20261130/`, der Ablauf ist in
`docs/operations/BROWSER_ABNAHME_20261130.md` dokumentiert. Shop und Admin
wurden ohne Session nicht als zugänglich ausgegeben: Die Weiterleitung auf
`/pages/login.html` wurde reproduziert. Eine authentifizierte Gesamtabnahme
bleibt wegen des noch offenen geschützten Browserlaufs und der fehlenden
externen Providerfreigaben offen; die isolierte PG18-Sessionabnahme ist
bestanden.

## Rollback und Sicherung

Die neue Beta-/Katalog-/Rendererimplementierung ist additiv und kann über die
neuen Dateien und die dazugehörigen Routen zurückgenommen werden. Bestehende
Migrationen bleiben unangetastet. Der neue lokale Sicherungspunkt ist
`C:\Users\cstau\CFS-Zockt-Backups\cfs-zockt-checkpoint-latest`;
er wird nach dieser Fortschreibung ohne `.git` und `node_modules` erstellt;
die Dateianzahl wird im Sicherungsmanifest verifiziert.

## Empfehlung

Der Stand ist für eine technische gemeinsame Gesamtabnahme nur mit den oben
genannten Blockern geeignet. Eine Produktionsfreigabe, ein Deployment oder
eine Veröffentlichung ist nicht empfohlen, solange Migration 026, PG18-
Restore, geschützte Browserabnahme und die nativen Export-/Providerabnahmen
offen sind.
## Fortschreibung Gesamtauftrag – Admin-Elevation und Schutz der Schreibpfade

Migration 035 (`035_admin_elevation.sql`) ergänzt ausschließlich eine neue,
sessiongebundene `admin_elevations`-Tabelle. Bestehende Migrationen und
Ledger-Einträge bleiben unverändert. Die vorhandene Admin-Step-up-Oberfläche
ist jetzt serverseitig mit erneuter Passwortbestätigung, zehnminütiger
Session-/Account-Bindung, Ablauf, explizitem Widerruf, Audit-Ereignissen und
Same-Origin-Schutz für Schreibanfragen verbunden. Fehlende oder abgelaufene
Freigaben liefern fail-closed `428 ADMIN_REAUTH_REQUIRED`.

Beta-/Release-, technischer Shop- und Support-Schreibpfade verwenden diese
Prüfung. Die bestehende Login-/MFA-Session wird wiederverwendet; es entsteht
keine konkurrierende Authentifizierungsarchitektur. Passkeys bleiben wie bisher
nicht aktiviert und daher extern offen.

Lokaler Vertragsnachweis: `scripts/test-admin-elevation.mjs`. Migration 035
wurde auf der isolierten synthetischen PG18-Datenbank angewandt und im
Backend-/Admin-E2E mitgeprüft; kein Zielsystem wurde verwendet.

## Auftrag 14.2 – lokaler PG18-Endabnahmelauf

Der Windows-Abnahmelauf `scripts/test-pg18-windows.ps1` wurde mit
PostgreSQL 18.6 erfolgreich ausgefuehrt. Eine eigene temporaere
Loopback-Instanz wurde initialisiert, Migrationen 001–035 wurden angewandt,
der historische 001–021-Pfad mit Baseline, Schema-Drift-Verweigerung,
Migration-026-Checksum-Guard und idempotentem Upgrade wurde reproduziert.
Account-/Creator-/Launcher-/PlayStation-E2E, Auth-Konkurrenz sowie echter
synthetischer `pg_dump`-/Tamper-/`pg_restore`-Vergleich sind bestanden.

Detailnachweis: `docs/operations/AUFTRAG_14_2_POSTGRESQL_TECHNISCHE_ENDABNAHME.md`.
Der echte Betreiber-Ledger-/Backup-Abgleich von Migration 026 bleibt trotz
bestandenem synthetischem Guard-Test ein separater Release-Blocker.

## Aktueller Nachtrag 2026-12-06

Der isolierte authentifizierte Playwright-Lauf gegen eine temporäre Datenbank mit Migrationen 001-036 und unregistrierten Additiv-Entwürfen bestand für Website Studio sowie Creator Shop und Merch Shop. Der gemeinsame Katalog, Bilder, Kategorien und Varianten wurden real über die Oberfläche gespeichert und nach Reload geprüft. Die reguläre Zieldatenbank blieb unverändert; persönliche Abnahme und Migration 039 bleiben offen.

Erweiterter Nachweis 2026-12-06: Der isolierte Browserlauf beendet und startet den Website-Prozess zwischen dem Speichern und dem erneuten Öffnen des Entwurfs. Seiten- und globaler Hintergrund, Medien, Navigation, Vorlagen, Komponenten und Entwurfsrevisionen wurden danach erneut geladen (`server_restart_reopen=true`). Eine Race-Condition beim parallelen Workspace-Laden wurde durch `workspaceReady` in `assets/js/website-studio.js` behoben; Contract-, Syntax- und vollständige Regressionstests blieben PASS.

Der Shop-Teil desselben Laufs prüfte zusätzlich die administrative Bearbeitung: Beschreibung und Kategorie eines Creator-Entwurfs wurden geändert, eine Variante umbenannt, ein weiteres Produktbild hochgeladen und alle Werte nach Reload sowie im Datenbank-Payload bestätigt. Commerce und Billing blieben deaktiviert.

## Migration-026-Nachweis

Die aktuelle Datei `migrations/026_password_recovery_rate_limit.sql` hat
SHA-256 `86032E512E9390FC256822E3C627048AAB78308D6EEB6E542182F19E055202BA`.
Historisch unterscheiden sich zwei nachvollziehbare Varianten: Commit
`244cd66` beziehungsweise `9ec25bc` enthält SHA-256
`8890594F2B249A6E9E64E4142D0A03FBA72FFE92179C79462AFF684DFBBD5E2C`, während
Commit `0223110` und der aktuelle HEAD die aktuelle Variante enthalten.
Ursache und Zielsystem-Ledger lassen sich lokal ohne Datenbankzugriff nicht
abschließend bestimmen. Migration 026 bleibt deshalb ein eigenständiger
Release-Blocker; keine Datei und kein Ledger wurde verändert.

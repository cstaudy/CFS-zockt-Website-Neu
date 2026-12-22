# CFS Zockt – Masterplan technische Gesamtabnahme

Stand: 29.11.2026
Repository: `CFS-zockt-Website-Neu`
Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD dieses Arbeitspakets: `c3321d7d0d9bc8298ce87625c5251c16458d4ed1`

## Auftrag 14.7.4 Guide-/AI-Stand

Der CFS Guide ist lokal regelbasiert aktiv, diskret über ein manuell zu öffnendes Hilfe-Symbol erreichbar und auf technische Laufzeitseiten ausgeschlossen. CFS AI ist bewusst pausiert: keine aktive Navigation, keine Providerverbindung und keine API-Nutzung; die direkten API-Pfade liefern `410 CFS_AI_DISABLED`. Die spätere KI-Entscheidung bleibt eine separate Sicherheits-, Datenschutz- und Providerabnahme.

## Zweck und Statusmodell

Dieses Dokument ist die zentrale technische Abnahmematrix für die Website-3-
Integration. Es ersetzt keine produktive Freigabe und behauptet keine externe
Realabnahme, wenn nur ein Mock, ein Vertragstest oder ein Benutzerbericht
vorliegt.

Die Statuswerte bedeuten:

- **OFFEN**: Nachweis oder technische Vorbereitung fehlt.
- **IN ARBEIT**: Der Nachweis wird im aktuellen Arbeitspaket bearbeitet.
- **IMPLEMENTIERT**: Der relevante Code oder die reproduzierbare Teststrecke
  ist vorhanden.
- **GETESTET**: Der in der Zeile genannte lokale oder CI-Test lief erfolgreich.
- **BLOCKIERT**: Eine notwendige Umgebung, Freigabe oder echte Abnahme fehlt.
- **ABGESCHLOSSEN**: Alle Voraussetzungen einschließlich der geforderten
  Realabnahme sind erfüllt.

## Reproduzierbare lokale Baseline

Alle folgenden Befehle laufen ausschließlich gegen den Checkout und synthetische
Testdaten. Sie verwenden keine produktive Datenbank oder produktive Konten:

```powershell
npm.cmd --prefix launcher run check
npm.cmd --prefix launcher test
npm.cmd run check
node scripts/test-launcher-auth-playstation.mjs
node scripts/test-launcher-claim-contract.mjs
node scripts/test-launcher-security-contract.mjs
git diff --check
```

Für einen echten OBS-Lauf wird ausschließlich das in
`docs/operations/AUFTRAG_07_4_OBS_REALABNAHME.md` beschriebene separate
Testprofil verwendet. Das Passwort bleibt in der lokalen Prozessumgebung und
wird weder in Argumenten, Logs noch Git gespeichert. Für PostgreSQL 18 sind die
Integrationstests in `.github/workflows/check.yml` mit einer isolierten
Testinstanz vorgesehen; ein lokaler Lauf wird nicht als erfolgt markiert, wenn
Docker/PostgreSQL 18 nicht verfügbar ist.

## Abnahmematrix

| ID | Bereich / Testfall | Voraussetzungen | Reproduzierbare Ausführung | Erwartetes Ergebnis | Nachweis im aktuellen Stand | Erforderliche echte Abnahme | Sicherheitsgrenze | Status |
|---|---|---|---|---|---|---|---|---|
| WIN-001 | Windows Electron Smoke | normaler Windows-Benutzerlauf, projektlokales Electron | `npm.cmd --prefix launcher run smoke` | Electron startet, Renderer und IPC antworten, Exitcode 0 | Benutzerbericht: Electron 45.5.0, Chromium 156.0.8078.109, safeStorage/IPC/Renderer PASS | vollständiger GUI-/Lifecycle-Lauf auf dem Ziel-Windows | kein `--no-sandbox`, keine ACL-Änderung | GETESTET |
| IPC-001 | IPC-Absender, Hauptframe und URL | Launcher-Vertragstests | `npm.cmd --prefix launcher test` | fremde, zerstörte oder falsche Frames werden fail-closed abgelehnt | 19/19 Launcher-Tests (vorherige Baseline 18/18), API-realistische `WebFrameMain.url`-Prüfung | kein zusätzlicher manueller Nachweis für die Logik | exakte lokale Renderer-Origin, `contextIsolation`, Sandbox | GETESTET |
| STORE-001 | safeStorage/Credential Store | injizierter Test-Store, kein echtes Credential | `npm.cmd --prefix launcher test` | Speicherung ist verschlüsselt/atomar; Secrets fehlen in UI und Logs | Launcher-Vertrag und Credential-Regression PASS | Windows-DPAPI/safeStorage-Lauf im Zielprofil | kein Klartext außerhalb des geschützten User-Data-Pfads | GETESTET |
| DEV-001 | Gerätepairing und individuelle Authentifizierung | synthetisches Website-3-Backend | `node scripts/test-launcher-auth-playstation.mjs` | Bindung an Gerät, Ablauf und Widerruf werden geprüft | Auth-/PlayStation-Vertrag PASS | isolierte PG18-Integration mit echten Transaktionen | kein globaler Bridge-Schlüssel, keine Legacy-Drop-in-Routen | GETESTET |
| DEV-002 | Heartbeat, Widerruf und Sitzungsinvalidierung | simulierte Geräte und Sessions | `node scripts/test-launcher-security-contract.mjs` | Widerruf wirkt fail-closed; Status und Origin sind gebunden | Sicherheitsvertrag PASS | PG18-Parallel- und Ablaufprüfung | aktive DB-Prüfung bleibt erforderlich | GETESTET |
| JOB-001 | Job-Claim, Parallelität und Terminalzustände | synthetische Exportjobs | `node scripts/test-launcher-claim-contract.mjs` | nur erlaubte Jobs, kein Doppel-Claim, terminale Zustände bleiben stabil | Claim-Vertrag PASS; PG18-Lauf in CI vorgesehen | echte parallele DB-Transaktionen | keine unbekannten lokalen Aufträge, keine stillen Retries | GETESTET |
| OBS-001 | OBS Read-only-Allowlist | Fake-WebSocket | `npm.cmd --prefix launcher test` | nur fünf lesende Requests; Schreibrequests werden abgelehnt | Auth, Timeout, stale Socket, Disconnect und Allowlist PASS | keine, solange nur Mock-Vertrag bewertet wird | keine Szenen-, Stream-, Aufnahme- oder Audio-Schreiboperation | GETESTET |
| OBS-002 | OBS echter WebSocket-Handschlag | separates lokales OBS-Profil, synthetisches Passwort | `node launcher/test/obs-real-smoke.mjs` über den geschützten Wrapper | Hello/Identify, falsches Passwort, Lesen, Disconnect/Reconnect PASS | Harness vorhanden; letzter manueller Versuch endete mit `OBS WebSocket connection failed:` ohne abschließende Ursachenklärung | echter lokaler OBS-Lauf mit protokolliertem PASS-Nachweis | nur `ws://127.0.0.1:4455` oder verifiziertes `wss`; Passwort redigieren | BLOCKIERT |
| OBS-003 | Sensitive `GetInputSettings`-Daten | Fake-WebSocket und Renderer-State | Launcher-Test und Electron-Vertrag | Rohantworten/Einstellungen erscheinen nicht in Snapshot, Renderer oder Logs | explizite Regression auf `inputSettings`/`rawResponse`; Fehlerredaction ergänzt | keine Schreibabnahme | Allowlist bedeutet nicht Projektion sensibler Felder | GETESTET |
| PG18-001 | Migrationen, Account und Creator | isolierte PostgreSQL-18-Instanz | CI-Workflow `check.yml` | 001–032 und Account-/Creator-Tests laufen ohne produktive Daten | statischer Runner-/Baseline-Nachweis PASS; lokaler PG18-Start in dieser Windows-Sandbox blockiert | frischer und bestehender PG18-Schema-Lauf inklusive 028–032 | keine Ledger-Manipulation, keine Produktionsmigration | BLOCKIERT |
| PG18-002 | Recovery-, Passwort- und Launcher-Parallelität | isolierte PostgreSQL-18-Instanz | CI-Workflow; lokale Vertragsläufe wie oben | atomare Einmalverwendung, Sperrreihenfolge und Isolation | CI-Testpfad und lokale Sicherheitsverträge vorhanden | vollständiger lokaler/CI-Log mit PG18 | gleiche Sperrreihenfolge, Rollback bei Mailfehler | BLOCKIERT |
| MIG-001 | Migrationsprüfsummen und Baseline | Repository-Migrationsledger | `npm.cmd run check` | Checksummen-/Baseline-Prüfungen fail-closed | Root-Check PASS | keine zusätzliche Realabnahme, aber Release-Gate | Migration 026 wird nicht umgeschrieben | GETESTET |
| MIG-026 | Recovery-Migrationshistorie | geklärter Neon-Recovery-Ledger | Release-Preflight und CI | bekannte Variante und Indexnamen bleiben reproduzierbar | technische Dokumentation vorhanden | Ledger-/Produktfreigabe außerhalb dieses Auftrags | keine Ledger-Manipulation, keine pauschale Checksum-Deaktivierung | BLOCKIERT |
| BAK-001 | Backup, Manifest und Restore | vorhandener geprüfter Dump und isoliertes Ziel | dokumentierter Restore-Validator | Archiv, SHA-256, 26 Tabellen, Daten, Sequenzen, Indizes und Constraints stimmen | vorheriger tatsächlicher Nachweis: `restore_validation=PASS`, 26/26 Tabellen | keine Wiederholung ohne neue Abweichung | keine Produktionsdatenbank überschreiben | GETESTET |
| WEB-001 | Creator Dashboard und Creator Suite | synthetische Konten, authentifizierte Browserumgebung | Start-/Testbefehle plus Browserabnahme | Status, Navigation und Fehlerzustände sind responsiv bedienbar | technische Regressionen PASS; echte geschützte Browserabnahme fehlt | Browserlauf auf allen Zielbreiten | keine erfundenen Konten, Stats oder Providerzustände | BLOCKIERT |
| WEB-002 | Stream Studio und Studios | synthetisches Konto, lokale Daten | Creator-/Frontend-Tests und Browserlauf | Module laden ohne Overflow und ohne Schreibfehler | Vertrags-/Root-Checks PASS; vollständiger visueller Lauf offen | authentifizierte Desktop-/Tablet-/Mobilabnahme | OBS bleibt lesend; keine Live-Aktion | BLOCKIERT |
| ACCOUNT-001 | Konto, E-Mail, Recovery, MFA/Passkeys | synthetische Benutzer und Mail-Testadapter | Root-Regressionen und isolierte Auth-Tests | öffentliche Antworten gleich, Tokens atomar/einmalig, Status korrekt | bestehende Auth-/Recovery-Regressionen PASS | authentifizierter Browserlauf mit Mailadapter | keine Verifizierung vortäuschen; keine echten Mails | GETESTET |
| ADMIN-001 | Admin-Navigation und Endpunkte | synthetisches Admin-Konto mit allen Bedingungen | Auth-/Admin-Verträge und Browserlauf | nur übereinstimmende Admin-E-Mail, Rolle und bestätigte E-Mail gewähren Zugriff | Sicherheitsverträge PASS; echte UI-Abnahme offen | Browser-/API-Endabnahme in isolierter Umgebung | kein Aussperren durch Testdaten, keine Rechteausweitung | BLOCKIERT |
| INTEGR-001 | Twitch, TikTok, PlayStation, Discord | konfigurierte Test-Provider oder explizit unkonfiguriert | Integrationsverträge und Statusprüfung | realer Zustand oder klarer `unconfigured`-Status, keine Fake-Daten | PlayStation-Launcher-Vertrag; übrige Provider-Realabnahme offen | je Provider autorisierte Testverbindung | keine Discord-OAuth-Anmeldung, keine Tokens in Logs | BLOCKIERT |
| UI-001 | Responsive Zielbreiten | laufende Website, Referenzbilder | 320, 375, 390, 430, 768, 1280, 1920 px | kein Overflow, abgeschnittene Controls oder unbedienbare Navigation | CSS-/Frontend-Regressionen PASS; vollständige Screenshot-Serie offen | tatsächliche Browser-Screenshots je Prioritätsseite | Originallogo und Markenassets erhalten; vorgefertigte Streamdesignpakete durch Auftrag 14.6.2 entfernt | BLOCKIERT |
| A11Y-001 | Tastatur, Fokus, Kontrast, Statusmeldungen | Browser-Testumgebung | Root-/Frontend-Checks plus manuelle Tastaturprüfung | sichtbarer Fokus, verständliche Fehler, semantische Controls | Teilprüfungen vorhanden; Vollabnahme offen | manuelle assistive/keyboard Abnahme | keine rein visuellen Statusinformationen | OFFEN |
| SEC-001 | Sicherheits- und Secret-Regressionen | sauberer Checkout | Root-Check, Launcher-Check, Secret-Scan, `git diff --check` | keine Secrets/Dumps, TLS/Origin/IPC fail-closed | lokale Prüfungen PASS | unabhängiger CI-Lauf und Release-Review | keine TLS-Abschwächung, kein Secret-Logging | GETESTET |
| REL-001 | Release-Readiness | alle Blocker geschlossen | CI, Migrations-Preflight, Abnahmematrix | reproduzierbarer Build und dokumentierter Rollback | technisch vorbereitet, Migration 026/Realabnahmen offen | explizite Releasefreigabe | kein Deployment oder Merge in diesem Auftrag | BLOCKIERT |

## Sicherheits- und Betriebsgrenzen

- Die OBS-Integration bleibt ausschließlich lesend. `GetInputSettings` darf
  für einen lokalen Read-only-Test abgefragt werden, aber dessen Rohdaten
  werden nicht in den Renderer-State, eine API-Antwort oder Logs übernommen.
- Passwörter, Tokens, Datenbankzugänge, Dumps und Provider-Geheimnisse dürfen
  nur über geschützte lokale Eingaben bzw. Testadapter verarbeitet werden.
- Es gibt keine Änderungen an Produktionsdatenbanken, Migrationen,
  Umgebungsvariablen, Benutzerrechten, PR #124 oder Zwischenrelease 01.
- Kein Push, Merge, Deployment, Force-Push, `--no-sandbox` oder ACL-Eingriff.
- Ein Rollback der Codeänderungen bleibt über `git revert <Commit-SHA>` möglich;
  ein Datenbank-Rollback ist ein separater, freigabepflichtiger Vorgang.

## Fortschreibung Auftrag 08

| ID | Bereich | Nachweis | Status |
|---|---|---|---|
| WEB3-001 | Vollständiges Website-Inventar | `scripts/test-website-function-inventory.mjs`: 60/60 HTML-Dateien und 23 Kernabläufe | GETESTET |
| WEB3-002 | Navigation und lokale Ziele | bestehende HTML-/Asset-/ID-Regression im Root-Check | GETESTET |
| LAUNCH-003 | Creator-Launcher-Release-Policy | authentifizierte Route, accountgebundene Evidence, Version mismatch und no-release Regression | GETESTET |
| LAUNCH-004 | Öffentlicher Launcher-Download | kein hartcodierter veralteter Fallback; neutraler Zustand bei fehlendem Katalog | GETESTET |
| ADMIN-003 | Admin Creator Suite Backend | Read-/Moderations-/Incident-/Evidence-/Konfigurationsrouten, Audit-Export und Step-up-Schutz; Provider-Sync bleibt creator-sessiongebunden | TECHNISCH IMPLEMENTIERT / BROWSER OFFEN |

Die vollständige Seiten-/Flow-Zuordnung steht in
`docs/WEBSITE_FUNKTIONSINVENTAR.csv`. Nicht verfügbare Provideraktionen,
Billing und CSP-Telemetrie bleiben explizit deaktiviert; sie werden nicht durch
Scheinzustände freigeschaltet.

## Fortschreibung Auftrag 09 – Creator Dashboard und Provider-Grundlagen

| ID | Bereich | Nachweis | Status |
|---|---|---|---|
| CREATOR-009 | Creator Dashboard / Creator Suite | Bestehende accountgebundene Projekt-, Widget-, Szenen-, Stream-, Cut- und Modulpfade; keine zweite Projektverwaltung | IMPLEMENTIERT / GETESTET |
| ADMIN-004 | Admin-Creator-Overview | `/api/admin/creator-suite/overview`, `src/admin-creator-suite.js`, `scripts/test-admin-creator-overview.mjs` | GETESTET |
| PROVIDER-009 | Gemeinsamer Provider-Masterplan | `docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md` mit tatsächlichen Lücken, Datenmodell und Folgeaufträgen | IMPLEMENTIERT |
| PROVIDER-010 | Twitch / TikTok | OAuth-/Statuspfade vorhanden; Refresh, persistente Projektion und Realabnahme offen | BLOCKIERT |
| PROVIDER-011 | YouTube / Discord | YouTube-OAuth bleibt offen; Discord-Widget-Read lokal vorhanden, Realabnahme offen | BLOCKIERT |
| PROVIDER-012 | PlayStation / OBS | Launcher-Import bzw. OBS-Read-only vorhanden; Quelle-/Realabnahme offen | BLOCKIERT |

Der Admin-Creator-Overview projiziert keine Tokens, Provider-IDs oder
unbestätigten Live-/Followerwerte. Beta-, Release-, Review-, Incident- und
Evidence-Operations verwenden jetzt vorhandene Tabellen beziehungsweise
Audit-Ereignisse; CSP, Billing und Provider-Sync bleiben neutral bzw.
ausdrücklich gesperrt, wenn keine Quelle oder Freigabe vorhanden ist.

## Gesamtergebnis dieses Arbeitspakets

Die technische lokale Konsolidierung ist nach den oben genannten Tests bereit.
Die Gesamtabnahme ist **nicht abgeschlossen**: OBS-Realabnahme, lokale/CI-
PG18-Nachweise mit vollständigem Log, authentifizierte Browser-/Screenshot-
Abnahme, Provider-Verbindungen, Accessibility-Vollprüfung und die Klärung des
Migration-026-Release-Blockers bleiben offen oder blockiert. Diese Punkte sind
bewusst nicht als PASS markiert und erfordern keine erneute manuelle Abnahme in
diesem Arbeitspaket.

## Fortschreibung Auftrag 10 – Creator-Studios und Editoren

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| STUDIO-001 | Audio-Preset speichern und wiederherstellen | `scripts/test-creator-studios.mjs`, Root-Check; kanonische Felder, Account-Lock und Versions-CAS statisch verifiziert | GETESTET | PG18-HTTP-Rennen und authentifizierte Browserabnahme |
| STUDIO-002 | Universal-Builder-Bundle validieren und revidieren | `scripts/test-creator-studios.mjs`, Root-Check; Allowlist, 24-Element-Grenze, lokale Quellen und atomare Versionspraedikate | GETESTET | authentifizierte Browser-/Assetabnahme |
| STUDIO-003 | Generische Projekt-Fallbacks | `src/projects.js` und `src/tool-projects.js` mit Version in Antworten, 409-Konflikt und DELETE-Body | GETESTET | Legacy-Client-Kompatibilitaet im PG18-Lauf |
| STUDIO-004 | Widget-/Scene-/Stream-/Cut-/Maker-Regressionskette | bestehende Validator-, Output-, Publication-, Timeline- und Versionsvertraege im Root-Check | GETESTET | Browser-, PG18-, Storage- und OBS-Abnahme |
| STUDIO-005 | Design-/Asset-/Exportgrenzen | Quoten-, Upload-, Path-, Claim- und Secret-Redaction-Vertraege | GETESTET | native Renderer, echte Exportjobs und Originalasset-Nachweis |
| STUDIO-006 | Responsive geschuetzte Creator-Seiten | keine neue authentifizierte Screenshotserie in diesem Auftrag | BLOCKIERT | synthetisches Konto und lokaler Browserlauf |

Die Moduldetails stehen in `docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv` und der
technische Befund in `docs/operations/AUFTRAG_10_CREATOR_STUDIOS.md`. Die neue
Arbeit erweitert keine Provider-Architektur. OBS bleibt read-only, der
Multi-Publisher bleibt pausiert und Migration 026 bleibt Release-Blocker.

## Fortschreibung Auftrag 11.1 – Provider-Architektur

| ID | Bereich / Testfall | Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| PROVIDER-ARCH-001 | Gemeinsame Verbindungstypen und Synchronisierungszustände | `src/provider-contracts.js`, `src/provider-capabilities.js`, `scripts/test-provider-capabilities.mjs` | GETESTET | PG18-/Browser-Endabnahme |
| PROVIDER-OAUTH-002 | State-Hash, Account-/Providerbindung, Einmalverbrauch und Redirects | `src/provider-oauth.js`, `scripts/test-provider-architecture.mjs` | GETESTET | echte Providerantworten |
| PROVIDER-OAUTH-003 | Twitch-PKCE und minimale Providerrechte | `src/twitch.js`, Architekturvertrag | GETESTET | autorisierte Twitch-Abnahme |
| PROVIDER-TOKEN-004 | Legacy-/v2-Verschlüsselung und Tamper-Schutz | `src/provider-token-crypto.js`, Architekturvertrag | GETESTET | kontrollierte Produktions-Schlüsselrotation |
| PROVIDER-REFRESH-005 | Mehrprozess-Lock, Rotation, Expiry und Disconnect-Grenze | `src/provider-refresh.js`, synthetischer Paralleltest | GETESTET | isolierter PostgreSQL-18-Paralleltest |
| PROVIDER-HTTP-006 | HTTPS-Allowlist, Timeout, Response-Limit, Redirect-/JSON-/Rate-Limit-Fehler | `src/provider-http.js`, Architekturvertrag | GETESTET | keine; externe Providerabnahme separat |
| PROVIDER-SYNC-007 | Keine Fake-Nullen, neutrale Fehler-/Leerprojektionen | `src/public-twitch.js`, `src/tiktok.js`, Public-Home-Tests | GETESTET | echte Providerdaten und Cache-/Stale-Abnahme |
| PROVIDER-REAL-008 | Twitch, TikTok, PlayStation, Discord, OBS | bestehende Verträge und Integrationsübersicht | BLOCKIERT | externe Credentials, zulässige Datenquellen, lokale OBS-/PG18-Abnahme |

Die technische Dokumentation steht in
`docs/operations/AUFTRAG_11_1_PROVIDER_ARCHITEKTUR.md`. Keine Migration wurde
geändert; YouTube-OAuth und Discord-OAuth-Login bleiben nicht implementiert.

## Fortschreibung Auftrag 11.2 – Twitch-Read-Model

| ID | Bereich / Testfall | Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| TWITCH-OAUTH-009 | OAuth-Start, PKCE, Validate-Bindung und minimale Scopes | src/twitch.js, src/twitch-contracts.js, test-twitch-integration.mjs | GETESTET | autorisierte Twitch-Callback-Abnahme |
| TWITCH-READ-010 | Kanal-/Profil-, LIVE-, VOD- und Clip-Allowlist | Twitch contracts, creator/content und public/twitch/media | GETESTET | echte Providerantworten, Rate-Limits und Cache-Soak |
| TWITCH-FOLLOW-011 | Followerzahl nur mit moderator:read:followers | Creator-Read-Model und neutrale öffentliche Community-Projektion | GETESTET | echte Scope-/Moderator-Abnahme |
| TWITCH-STATE-012 | Unknown/Stale statt falschem Offline oder Nullwert | public-twitch.js, Homepage-Projektion und Integrations-UI | GETESTET | Browserabnahme mit autorisiertem Testkonto |
| TWITCH-EVENTSUB-013 | HMAC, Raw-Body, Replay-Guard, Contracts und Revocation | twitch-eventsub-verification.js, EventSub-Tests | GETESTET | autorisierte Callback-Abnahme |
| TWITCH-EVENTSUB-014 | Opt-in Webhook, atomare Deduplizierung, Subscription-Status und befristete Chat-Leseprojektion | twitch-eventsub-ingestion.js, Migration 034, Ingestion-Test | GETESTET / OPT-IN | Betreiberfreigabe, PG18-/Restore-Abnahme und externer Twitch-Callback |
| TWITCH-SCHEMA-015 | Keine ungeprüfte Migration oder Produktionsänderung | bestehende `twitch_connections`; additive Migrationen 029 und 034 nur lokal vorbereitet | GETESTET | PG18-/Restore-Abnahme und Zielsystemfreigabe |
| TWITCH-REAL-015 | Twitch Credentials, LIVE, Refresh, VOD/Clip und Disconnect | externer Testlauf | BLOCKIERT | echte Secrets, Callback-Registrierung und Testkonto |

Die Details, Konfiguration und der Rollback stehen in
docs/operations/AUFTRAG_11_2_TWITCH_INTEGRATION.md. EventSub-Subscriptions,
Chat-Ingestion bleibt über `TWITCH_EVENTSUB_INGESTION_ENABLED=false` standardmäßig
deaktiviert; Subscription-Erstellung und Widget-Liveevents bleiben deaktiviert.

## Fortschreibung Auftrag 11.3 – TikTok

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| TIKTOK-OAUTH-016 | OAuth-Start, State-/Sessionbindung, Redirect und Teil-Scopes | `src/tiktok.js`, `src/provider-oauth.js`, `scripts/test-tiktok-integration.mjs` | GETESTET | echte App-/Callback-Abnahme |
| TIKTOK-TOKEN-017 | Ablauf, Refresh-Rotation, `open_id`, Revoke und Disconnect | `src/tiktok.js`, `src/provider-refresh.js`, synthetischer Rotationstest | GETESTET / EXTERNE ABNAHME OFFEN | echte Tokenantworten und Provider-Revoke |
| TIKTOK-PROFILE-018 | Basic-/Profile-/Stats-Read-Model ohne Fake-Nullen | `src/tiktok-contracts.js`, Status-/Sync-Routen | GETESTET | echte Scope- und Profilantwort |
| TIKTOK-PERSIST-018A | Accountgebundene Profilprojektion und gemeinsamer Sync-Status | `src/tiktok.js`, `scripts/test-tiktok-persistence.mjs`, Migration 028 | GETESTET / PG18 OFFEN | isolierter Transaktionslauf mit vorhandenem Schema 028 |
| TIKTOK-VIDEO-019 | List/Query, Cursor, 20er-Limit, Dedupe und Cover-Refresh | `src/tiktok.js`, Creator-/Public-Route, TikTok-Regression | GETESTET | echte Videos, TTL-/429-Soak |
| TIKTOK-PUBLIC-020 | explizite öffentliche Account-Allowlist und Stale-/Leerzustände | `TIKTOK_PUBLIC_ACCOUNT_ID/EMAIL`, `cfs-home-tiktok.js` | GETESTET / EXTERNE ABNAHME OFFEN | Zielumgebung konfigurieren und Browserabnahme |
| TIKTOK-LIVE-021 | offizieller LIVE-/Encoder-/RTMP-Nachweis | Display-API-Vertragsprüfung, UI `not_available` | BLOCKIERT / NICHT NACHGEWIESEN | keine zulässige offizielle Schnittstelle im geprüften Vertrag |
| TIKTOK-SCHEMA-022 | keine ungeprüfte Migration, konkreter Additivblock | Migration 005 unverändert, Migration 028 lokal vorbereitet | GETESTET | PG18-/Restore-Abnahme und Zielsystemfreigabe |

Die Details, Konfiguration und der Rollback stehen in
`docs/operations/AUFTRAG_11_3_TIKTOK_INTEGRATION.md`. Keine echte Provider-
Abnahme, Datenbankänderung, Veröffentlichung oder Deployment wurde in diesem
Auftrag durchgeführt. Auftrag 11.4 wird für YouTube empfohlen; Twitch-
EventSub-/Chat-Restarbeiten bleiben ein separates Gate.

## Fortschreibung Auftrag 11.3A – Projektgrenze Haushalts-App

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| BOUNDARY-001 | Bekannte Haushalts-App-Pfade und -Marker | `npm.cmd run test:project-boundaries` | GETESTET | Test bewusst auf hochsignifikante Marker begrenzt |
| BOUNDARY-002 | CFS-Funktionsinventar nach Prüfung | `scripts/test-website-function-inventory.mjs`, 60 HTML-Seiten / 24 Kernabläufe | GETESTET | geschützte Browserabnahme bleibt separat |
| BOUNDARY-003 | Datenbank-, Migrations- und Secret-Grenze | `docs/operations/PROJEKTGRENZEN_HAUSHALTSAPP.md` | GETESTET | keine produktive oder Staging-Datenbank öffnen |

Der Bericht dokumentiert, dass im aktuellen Checkout kein bestätigter
Haushalts-App-Fremdcode gefunden wurde. Es wurde daher nichts aus dem
CFS-Quellbaum gelöscht; legitime CFS-Finanz-, Account-, Shop- und
Commerce-Bestandteile bleiben geschützt.

## Fortschreibung Gesamtauftrag 11.3A.1–14 – YouTube Read-Only

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| YOUTUBE-PUBLIC-001 | Öffentlichen Kanal laden | `src/youtube-public.js`, `scripts/test-youtube-integration.mjs` | GETESTET | API-Key und Kanalzuordnung in Testumgebung |
| YOUTUBE-PUBLIC-002 | Uploads-Playlist, Dedupe, Stats und sichere Links | `src/youtube-contracts.js`, `assets/js/cfs-home-youtube.js` | GETESTET | echte Providerantwort und Rate-Limit-Abnahme |
| YOUTUBE-OAUTH-003 | Autorisierte Kanalverbindung | `youtube_connections` in Migration 028 lokal vorbereitet; kein OAuth-Code | BLOCKIERT | Google-OAuth-Freigabe, PG18-/Restore-Test und Zielsystemfreigabe |
| YOUTUBE-LIVE-004 | bestätigter YouTube-LIVE-Status | öffentliche Read-Only-Projektion bleibt `unknown`, kein Fake-Offline | BLOCKIERT | offizieller Live-Datenpfad und gesonderte Quota-/Realabnahme |

## Fortschreibung Gesamtauftrag 11.3A.1–14 – Discord Read-Only

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| DISCORD-PUBLIC-001 | Öffentliches Widget sicher laden | `src/discord-public.js`, `scripts/test-discord-integration.mjs` | GETESTET | freigegebene Guild-ID und Widget-Aktivierung |
| DISCORD-PUBLIC-002 | Onlinezahl, Invite-URL und neutrale Zähler | `src/discord-contracts.js`, `/api/public/community-stats` | GETESTET | echte Widgetantwort und Rate-Limit-Abnahme |
| DISCORD-OAUTH-003 | Discord-OAuth-Login | bewusst nicht implementiert | NICHT VORGESEHEN | keine Discord-Anmeldung ohne gesonderte Produktfreigabe |

## Fortschreibung Gesamtauftrag 11.5/11.6 – PlayStation-Katalog

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| PSN-CATALOG-001 | Accountgebundener Launcher-Import und sichere Projektion | `src/playstation.js`, `src/playstation-state.js` | GETESTET | autorisierte Launcher-Realabnahme |
| PSN-CATALOG-002 | Letzte drei Spiele, Cover und Offline-/Stale-Zustände | `assets/js/playstation.js`, `assets/js/cfs-home-playstation.js` | GETESTET | echte Launcherdaten und Browserabnahme |
| PSN-CATALOG-003 | Suche, Plattformfilter und Sortierung | `pages/playstation.html`, `assets/js/playstation.js` | GETESTET | manuelle Bedienabnahme |
| PSN-METRICS-004 | Spielzeiten, Trophäen, Platin und Fortschritt | versionierter accountgeschützter JSON-Import, `src/playstation-import.js`, Migration 029 lokal vorbereitet | GETESTET / PG18 OFFEN | autorisierte Quelle, PG18-/Restore-Freigabe und Zielsystemlauf |
| PSN-IMPORT-006 | Vorschau, Deduplizierung, geschützter Merge und öffentliche Sichtbarkeit | `src/playstation.js`, `scripts/test-playstation-import.mjs` | GETESTET | authentifizierter Browserlauf mit synthetischem Konto |
| PSN-SOURCE-005 | Automatische PSN-Datenquelle ohne Passwortspeicherung | bestehender Quellenbefund | BLOCKIERT | offizielle zulässige Quelle nicht nachgewiesen |

## Fortschreibung YouTube-OAuth und Sichtbarkeit

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| YOUTUBE-OAUTH-005 | Autorisierte Kanalverbindung mit State/S256-PKCE | `src/youtube.js`, `scripts/test-youtube-oauth.mjs`, Migration 028 | GETESTET / EXTERNE ABNAHME OFFEN | Google-OAuth-Freigabe, PG18-/Restore-Test und Zielsystemfreigabe |
| YOUTUBE-READ-006 | Kanal, Uploads, Playlists, Videos und Statistiken | `src/youtube.js`, Migration 033 | GETESTET / QUOTA-ABNAHME OFFEN | echte Providerantwort, Quota- und Browserlauf |
| YOUTUBE-LIVE-007 | Bestätigter LIVE-Zustand ohne Fake-Offline | private Read-only-Projektion; unbekannt bleibt `unknown` | GETESTET / EXTERNE ABNAHME OFFEN | offizieller Live-Datenpfad und gesonderte Quota-Abnahme |
| YOUTUBE-PUBLIC-008 | Ausdrückliche Freigabe und Cacheinvalidierung | Migration 030, Sichtbarkeitsroute, `clearYoutubePublicCache` | GETESTET / PG18 OFFEN | authentifizierter Browserlauf und isolierter Datenbanktest |

## Auftrag 14.3 – authentifizierte Browser- und Medienabnahme

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| BROWSER-AUTH-0143 | Creator-/Admin-Sitzungen, Admin-Elevation und Beta-Kohorte | `scripts/test-authenticated-browser.mjs`, isoliertes PG18 | GETESTET | externe Provider und produktive Freigaben bleiben ausgeschlossen |
| BROWSER-MATRIX-0143 | 51 Seiten, 4 Viewports, zwei synthetische Rollen | `authenticated-browser-results.json`, 408 Punkte | GETESTET | Auftrag 14.4 bestätigt die Korrektur ohne Layout-Overflow |
| A11Y-DOM-0143 | Sichtbare Controls, Alttexte, Fokusziele und Fehlerzustände | Browserbericht | GETESTET | Screenreader-/manuelle WCAG-Prüfung offen |
| MEDIA-NATIVE-0143 | Synthetischer Video-/Audiolauf mit zwei Clips | `scripts/test-native-render-e2e.mjs`, FFprobe | GETESTET | echter Windows-/OBS-/Installerlauf offen |
| RELEASE-0143 | Produktionsfreigabe und Migration-026-Zielledger | bestehende Release-Gates | BLOCKIERT | ausdrückliche Betreiberfreigabe erforderlich |

## Fortschreibung Gesamtauftrag – lokale Browserprüfung

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| BROWSER-HOME-001 | Tatsächliche Startseite lokal öffnen | Edge unter `http://127.0.0.1:10000/`, Screenshot und Accessibility-Baum | GETESTET | weitere Seiten-/Viewportabnahme |
| BROWSER-HOME-002 | Navigation und Community-Anker | CFS-Hauptnavigation, `#community`, Footer und Rechtstexte | GETESTET | manuelle Tastatur-/Screenreader-Gesamtabnahme |
| BROWSER-HOME-003 | Neutrale Provider-/Leerzustände | YouTube, PlayStation, Twitch, TikTok und Discord ohne Konfiguration | GETESTET | echte Providerkonfiguration und Realabnahme |

## Auftrag 14.4 – Abschluss und Auftrag-15-Vorbereitung

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| RESPONSIVE-0144 | Admin-Grids bei 1280/1024/768/390 px | `assets/css/admin-creators.css`, Browserreport | GETESTET / BEHOBEN | manuelle Tastatur- und Screenreaderabnahme |
| PRIVACY-0144 | Browserartefakte ohne Betreiberadresse | redigierter JSON-Report, keine kontobezogenen Adminbilder | GETESTET | keine echte PII in Abnahmeartefakten |
| PLAN-015 | Gemeinsame Gesamtabnahme | `docs/operations/AUFTRAG_15_GEMEINSAME_GESAMTABNAHME.md` | VORBEREITET | gesonderte Durchführung und Freigabe |
## Phase 3 – Plattformanbindungen (22.12.2026)

Ausgangspunkt ist Production-Commit `fbcc9dd715a1f633f1c74c6cda2f2270baf6109e`. Die Arbeiten liegen in einem separaten Branch. Es wurde kein Deployment durchgeführt.

| Plattform | Nachweis / verbleibender Schritt |
|---|---|
| TikTok | Separater, standardmäßig gesperrter Review-Pfad mit eigener verschlüsselter Verbindung, Eigentümer- und Sitzungsbindung, einmaligem State sowie separater Erneuerung. PostgreSQL-18.6-Test mit simuliertem Provider bestanden. Echte Sandbox-Autorisierung steht für diesen neuen Code noch aus. Bestehende Live-Verbindung bleibt unberührt. |
| Twitch | Produktionsdienst enthält OAuth-Variablennamen. Im geöffneten Entwicklerportal waren localhost und Staging als Redirects eingetragen. Der echte Production-Start liefert HTTP 400 invalid client. Client-ID stimmt mit der geöffneten Staging-App nicht überein. Separate Production-App zur Bestätigung vorbereitet; Staging bleibt erhalten. |
| Discord | Öffentliche Einladung/Widget über vorhandenen öffentlichen Adapter. Eine Guild-ID ist kein Bot-Token. Der bestehende öffentliche Einladungslink wurde per Discord-API für cfs_zockt Gaming Community bestätigt (Guild-ID 1541672921297190942). Das öffentliche Widget antwortet HTTP 403 / 50004 (deaktiviert). DISCORD_PUBLIC_INVITE_URL und DISCORD_GUILD_ID können gezielt konfiguriert werden. Widget-Aktivierung veröffentlicht zusätzliche Serverdaten und erfordert Betreiberentscheidung. |
| Instagram / Facebook | Code für lesende OAuth-Anbindung vorhanden. Im Dienst wurden keine direkten Meta-Client-Variablennamen gefunden. Verknüpfte Gruppen und Meta-App-Zuordnung bleiben zu prüfen. Instagram verwendet bereits Instagram Login ohne Facebook-Seite, mit instagram_business_basic. Das angemeldete Profil wurde nach ausdrücklicher Zustimmung in ein öffentliches Creator-Profil umgestellt; Instagram bestätigte die Einrichtung. Das Entwicklerportal bietet Facebook- oder beruflichen Meta-Login an, keinen Instagram-Login. App-Konfiguration und OAuth-Abnahme bleiben offen. Facebook bleibt separat offen. |
| PlayStation | Import über autorisierten, gepaarten Launcher vorgesehen. Kein Zugriff auf private PSN-Daten über erfundene API. Geräte-Pairing und realer Import offen. |
| OBS / Launcher | Geräte- und OBS-Statuspfade vorhanden. Reale lokale Kopplung und Bestätigung durch Betreiber stehen aus. Keine Firewall-Regeln geändert. |

### TikTok-Review-Konfiguration

Migration 045 ist additiv und muss vor einem freigegebenen Deployment im manuellen Migrationsverfahren angewendet werden. Die Variablen `TIKTOK_REVIEW_ENABLED` (standardmäßig aus), `TIKTOK_REVIEW_CLIENT_KEY`, `TIKTOK_REVIEW_CLIENT_SECRET`, `TIKTOK_REVIEW_OWNER_ACCOUNT_ID`, `TIKTOK_REVIEW_REDIRECT_URI` und der bestehende dedizierte `PROVIDER_TOKEN_KEY` sind erforderlich. Der Redirect muss exakt `https://cfs-zockt.de/api/auth/tiktok/callback` sein. Sandbox- und Live-Client-Key müssen verschieden sein. Werte werden ausschließlich über geschützte Provider-/Render-Verfahren gesetzt. Der Eigentümer sieht die Review-Aktionen nach Aktivierung auf der TikTok-Seite. Lokales Trennen entfernt nur die Review-Zuordnung; eine mögliche TikTok-Freigabe bleibt beim Anbieter bestehen.

Für die Online-Abnahme sind echte Zustimmung des Sandbox-Testkontos, vier Scopes, Profil, Statistik, Videos, Pagination, Token-Erneuerung und Wiederanmeldung zu prüfen. Keine echten Provider-Daten wurden im lokalen Test vorgetäuscht. Offizielle Referenzen sind https://developers.tiktok.com/docs/en/add-a-sandbox und https://developers.tiktok.com/docs/en/login-kit-manage-user-access-tokens.

Production bleibt bis zur gesonderten Freigabe unverändert. Registrierung und Medienuploads bleiben geschlossen. Vor Rollout sind Backup, manuelle Migration 045, Rollback mit Schema-Kompatibilität und CI zu bestätigen. Alte Neon-Zugänge erst nach nachgewiesener Verbrauchertrennung und separater Widerrufsfreigabe sperren.

### Bereitstellungsprüfung 22.12.2026

- PR 171 enthält den Review-Pfad. Er bindet Origin und Callback an `https://cfs-zockt.de`. Der Staging-Dienst kann diesen Pfad auf seiner eigenen Origin nicht ausführen. Für den verlangten Test auf der offiziellen Domain ist deshalb eine gesondert genehmigte Production-Bereitstellung erforderlich.
- Die Health-Antworten von `cfs-zockt.de` und `cfs-tiktok-backend.onrender.com` zeigen denselben Commit und Startzeitpunkt. Der zugehörige Render-Dienst heißt `CFS-TikTok-Backend` und hat Auto-Deploy aus. Vor einem Rollout Routing und Datenbankzuordnung im geschützten Betreiberkontext nochmals bestätigen.
- Die bekannte Production- und Staging-Datenbank haben je 40 Ledger-Einträge bis 044. Alle 40 Staging-Prüfsummen stimmen mit dem Release überein. 045 erstellt ausschließlich die zusätzliche Tabelle mit Fremdschlüssel auf `accounts`. Benötigt werden CREATE im Schema, REFERENCES auf `accounts(id)` und INSERT ins Ledger. Rechte der tatsächlich eingesetzten separaten Migrationsrolle sind vor Freigabe zu prüfen.
- Die vorhandene verschlüsselte Production-Sicherung stammt vom 22.12. vor dem aktuellen Start. Vor Umschaltung ist ein aktuelles verschlüsseltes Backup mit geprüftem Restore erforderlich. Keine Migration wurde ausgeführt.
- Schema-kompatibler Rollback liegt in PR 172, Commit `63fc553506765c743be7a92feabce9c36f6c0efb`. Er behält 045 im Manifest und deaktiviert den neuen Review-Pfad durch Rückkehr zum bisherigen Programm. Lokale Vertragsprüfungen bestanden; CI läuft. 045 und bestehende Verbindungen bleiben erhalten.
- In Render Staging ist `TIKTOK_REVIEW_ENABLED=no` ohne Deployment gespeichert. Die getrennten Review-Zugangsdaten, Eigentümer-ID und Redirect fehlen. Die Aktivierung für die offizielle Domain gehört ausschließlich in die gesondert freizugebende Zielkonfiguration. Keine bestehenden Live- oder Staging-Zugangsdaten ersetzen.
- Die separate Twitch-App `CFS Zockt Production` wurde mit genehmigtem Production-Callback registriert. Die sichere Übernahme ihrer Zugangsdaten und ein echter OAuth-Test stehen aus. Die Staging-App blieb erhalten.
- OBS 33.0.1 wurde gestartet. Der erwartete WebSocket-Port 4455 ist nicht erreichbar. Windows meldet für das öffentliche Profil standardmäßig eingehendes Blockieren, die vollständige Prüfung der aktiven Ausnahmeregeln scheiterte jedoch an fehlendem Lesezugriff. Deshalb wurde der WebSocket trotz bedingter Zustimmung nicht aktiviert.

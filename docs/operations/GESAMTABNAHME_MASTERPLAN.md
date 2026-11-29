# CFS Zockt – Masterplan technische Gesamtabnahme

Stand: 29.11.2026
Repository: `CFS-zockt-Website-Neu`
Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD dieses Arbeitspakets: `c3321d7d0d9bc8298ce87625c5251c16458d4ed1`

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
| PG18-001 | Migrationen, Account und Creator | isolierte PostgreSQL-18-Instanz | CI-Workflow `check.yml` | 001–027 und Account-/Creator-Tests laufen ohne produktive Daten | unabhängiger CI-Testpfad vorhanden; lokaler PG18-Lauf nicht behauptet | frischer und bestehender PG18-Schema-Lauf | keine Ledger-Manipulation, keine Produktionsmigration | BLOCKIERT |
| PG18-002 | Recovery-, Passwort- und Launcher-Parallelität | isolierte PostgreSQL-18-Instanz | CI-Workflow; lokale Vertragsläufe wie oben | atomare Einmalverwendung, Sperrreihenfolge und Isolation | CI-Testpfad und lokale Sicherheitsverträge vorhanden | vollständiger lokaler/CI-Log mit PG18 | gleiche Sperrreihenfolge, Rollback bei Mailfehler | BLOCKIERT |
| MIG-001 | Migrationsprüfsummen und Baseline | Repository-Migrationsledger | `npm.cmd run check` | Checksummen-/Baseline-Prüfungen fail-closed | Root-Check PASS | keine zusätzliche Realabnahme, aber Release-Gate | Migration 026 wird nicht umgeschrieben | GETESTET |
| MIG-026 | Recovery-Migrationshistorie | geklärter Neon-Recovery-Ledger | Release-Preflight und CI | bekannte Variante und Indexnamen bleiben reproduzierbar | technische Dokumentation vorhanden | Ledger-/Produktfreigabe außerhalb dieses Auftrags | keine Ledger-Manipulation, keine pauschale Checksum-Deaktivierung | BLOCKIERT |
| BAK-001 | Backup, Manifest und Restore | vorhandener geprüfter Dump und isoliertes Ziel | dokumentierter Restore-Validator | Archiv, SHA-256, 26 Tabellen, Daten, Sequenzen, Indizes und Constraints stimmen | vorheriger tatsächlicher Nachweis: `restore_validation=PASS`, 26/26 Tabellen | keine Wiederholung ohne neue Abweichung | keine Produktionsdatenbank überschreiben | GETESTET |
| WEB-001 | Creator Dashboard und Creator Suite | synthetische Konten, authentifizierte Browserumgebung | Start-/Testbefehle plus Browserabnahme | Status, Navigation und Fehlerzustände sind responsiv bedienbar | technische Regressionen PASS; echte geschützte Browserabnahme fehlt | Browserlauf auf allen Zielbreiten | keine erfundenen Konten, Stats oder Providerzustände | BLOCKIERT |
| WEB-002 | Stream Studio und Studios | synthetisches Konto, lokale Daten | Creator-/Frontend-Tests und Browserlauf | Module laden ohne Overflow und ohne Schreibfehler | Vertrags-/Root-Checks PASS; vollständiger visueller Lauf offen | authentifizierte Desktop-/Tablet-/Mobilabnahme | OBS bleibt lesend; keine Live-Aktion | BLOCKIERT |
| ACCOUNT-001 | Konto, E-Mail, Recovery, MFA/Passkeys | synthetische Benutzer und Mail-Testadapter | Root-Regressionen und isolierte Auth-Tests | öffentliche Antworten gleich, Tokens atomar/einmalig, Status korrekt | bestehende Auth-/Recovery-Regressionen PASS | authentifizierter Browserlauf mit Mailadapter | keine Verifizierung vortäuschen; keine echten Mails | GETESTET |
| ADMIN-001 | Admin-Navigation und Endpunkte | synthetisches Admin-Konto mit allen Bedingungen | Auth-/Admin-Verträge und Browserlauf | nur übereinstimmende Admin-E-Mail, Rolle und bestätigte E-Mail gewähren Zugriff | Sicherheitsverträge PASS; echte UI-Abnahme offen | Browser-/API-Endabnahme in isolierter Umgebung | kein Aussperren durch Testdaten, keine Rechteausweitung | BLOCKIERT |
| INTEGR-001 | Twitch, TikTok, PlayStation, Discord | konfigurierte Test-Provider oder explizit unkonfiguriert | Integrationsverträge und Statusprüfung | realer Zustand oder klarer `unconfigured`-Status, keine Fake-Daten | PlayStation-Launcher-Vertrag; übrige Provider-Realabnahme offen | je Provider autorisierte Testverbindung | keine Discord-OAuth-Anmeldung, keine Tokens in Logs | BLOCKIERT |
| UI-001 | Responsive Zielbreiten | laufende Website, Referenzbilder | 320, 375, 390, 430, 768, 1280, 1920 px | kein Overflow, abgeschnittene Controls oder unbedienbare Navigation | CSS-/Frontend-Regressionen PASS; vollständige Screenshot-Serie offen | tatsächliche Browser-Screenshots je Prioritätsseite | Originaldesign und Logo erhalten | BLOCKIERT |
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
| ADMIN-003 | Admin Creator Suite Backend | mehrere von `admin-creators.js` erwartete Routen fehlen weiterhin | UNVOLLSTÄNDIG |

Die vollständige Seiten-/Flow-Zuordnung steht in
`docs/WEBSITE_FUNKTIONSINVENTAR.csv`. Die fehlenden Admin-Creator-, Shop- und
Providerbereiche werden nicht durch Scheinantworten freigeschaltet.

## Fortschreibung Auftrag 09 – Creator Dashboard und Provider-Grundlagen

| ID | Bereich | Nachweis | Status |
|---|---|---|---|
| CREATOR-009 | Creator Dashboard / Creator Suite | Bestehende accountgebundene Projekt-, Widget-, Szenen-, Stream-, Cut- und Modulpfade; keine zweite Projektverwaltung | IMPLEMENTIERT / GETESTET |
| ADMIN-004 | Admin-Creator-Overview | `/api/admin/creator-suite/overview`, `src/admin-creator-suite.js`, `scripts/test-admin-creator-overview.mjs` | GETESTET |
| PROVIDER-009 | Gemeinsamer Provider-Masterplan | `docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md` mit tatsächlichen Lücken, Datenmodell und Folgeaufträgen | IMPLEMENTIERT |
| PROVIDER-010 | Twitch / TikTok | OAuth-/Statuspfade vorhanden; Refresh, persistente Projektion und Realabnahme offen | BLOCKIERT |
| PROVIDER-011 | YouTube / Discord | keine aktive Website-3-OAuth- bzw. Statistikquelle | BLOCKIERT |
| PROVIDER-012 | PlayStation / OBS | Launcher-Import bzw. OBS-Read-only vorhanden; Quelle-/Realabnahme offen | BLOCKIERT |

Der Admin-Creator-Overview projiziert keine Tokens, Provider-IDs oder
unbestätigten Live-/Followerwerte. Beta-, Release-, CSP- und Shop-Operations
bleiben mangels vorhandener Tabellen oder freigegebener Datenquellen
unvollständig; es gibt hierfür keine Schein-APIs.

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
| TWITCH-EVENTSUB-013 | HMAC, Raw-Body, Replay-Guard, Contracts und Revocation | twitch-eventsub-verification.js, EventSub-Tests | GETESTET / BLOCKIERT | persistenter Ledger, dedizierter Webhook und Betreiberfreigabe |
| TWITCH-SCHEMA-014 | Keine ungeprüfte Migration oder Produktionsänderung | bestehende twitch_connections; keine neue Migration | GETESTET | additive Migration erst in eigenem Auftrag |
| TWITCH-REAL-015 | Twitch Credentials, LIVE, Refresh, VOD/Clip und Disconnect | externer Testlauf | BLOCKIERT | echte Secrets, Callback-Registrierung und Testkonto |

Die Details, Konfiguration und der Rollback stehen in
docs/operations/AUFTRAG_11_2_TWITCH_INTEGRATION.md. EventSub-Subscriptions,
Chat-Ingestion und Widget-Liveevents bleiben bis zu einem eigenen
Freigabeauftrag deaktiviert.

## Fortschreibung Auftrag 11.3 – TikTok

| ID | Bereich / Testfall | Lokaler Nachweis | Status | Restbedingung |
|---|---|---|---|---|
| TIKTOK-OAUTH-016 | OAuth-Start, State-/Sessionbindung, Redirect und Teil-Scopes | `src/tiktok.js`, `src/provider-oauth.js`, `scripts/test-tiktok-integration.mjs` | GETESTET | echte App-/Callback-Abnahme |
| TIKTOK-TOKEN-017 | Ablauf, Refresh-Rotation, `open_id`, Revoke und Disconnect | `src/tiktok.js`, `src/provider-refresh.js`, synthetischer Rotationstest | GETESTET / EXTERNE ABNAHME OFFEN | echte Tokenantworten und Provider-Revoke |
| TIKTOK-PROFILE-018 | Basic-/Profile-/Stats-Read-Model ohne Fake-Nullen | `src/tiktok-contracts.js`, Status-/Sync-Routen | GETESTET | echte Scope- und Profilantwort |
| TIKTOK-VIDEO-019 | List/Query, Cursor, 20er-Limit, Dedupe und Cover-Refresh | `src/tiktok.js`, Creator-/Public-Route, TikTok-Regression | GETESTET | echte Videos, TTL-/429-Soak |
| TIKTOK-PUBLIC-020 | explizite öffentliche Account-Allowlist und Stale-/Leerzustände | `TIKTOK_PUBLIC_ACCOUNT_ID/EMAIL`, `cfs-home-tiktok.js` | GETESTET / EXTERNE ABNAHME OFFEN | Zielumgebung konfigurieren und Browserabnahme |
| TIKTOK-LIVE-021 | offizieller LIVE-/Encoder-/RTMP-Nachweis | Display-API-Vertragsprüfung, UI `not_available` | BLOCKIERT / NICHT NACHGEWIESEN | keine zulässige offizielle Schnittstelle im geprüften Vertrag |
| TIKTOK-SCHEMA-022 | keine ungeprüfte Migration, konkreter späterer Entwurf | Migration 005 unverändert, Auftrag-11.3-Bericht | GETESTET | additive Migration und PG18-Freigabe |

Die Details, Konfiguration und der Rollback stehen in
`docs/operations/AUFTRAG_11_3_TIKTOK_INTEGRATION.md`. Keine echte Provider-
Abnahme, Datenbankänderung, Veröffentlichung oder Deployment wurde in diesem
Auftrag durchgeführt. Auftrag 11.4 wird für YouTube empfohlen; Twitch-
EventSub-/Chat-Restarbeiten bleiben ein separates Gate.

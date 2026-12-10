# Generalauftrag 66–80 – konsolidierter Abschlussbericht

Stand: 2026-12-07, Europe/Berlin. Gesamtstatus: **BLOCKED**.

Der Auftrag ist technisch weitgehend vorbereitet. Die lokale persönliche
Laufzeit wurde am 07.12.2026 zunächst erfolgreich hergestellt und geprüft:
PostgreSQL-PID `18040` akzeptierte Verbindungen auf `127.0.0.1:64549`, die
Website-PID `18508` lief und `/api/ready` lieferte HTTP 200 mit
`database.connected=true`. Während der anschließenden Regression endete der
PostgreSQL-Prozess jedoch mit dem Windows-Control-Event `0xC000013A`; danach
war die Website zwar noch erreichbar, aber nicht mehr Readiness-bereit. Die
Ursache ist klassifiziert, eine Startentkopplung ist vorbereitet, aber im
Restricted-Token-Kontext noch nicht erneut bestätigt. Eine praktische
Produktionsfreigabe ist außerdem wegen des fehlenden Render-Dumps, Migration
026 und der absichtlich unregistrierten Migrationen 037–039 nicht zulässig.

## Zentrale Fortschrittsübersicht der acht Abschlussphasen

| Phase | Implementiert / vorhanden | Technisch nachgewiesen | Persönlich / produktiv | Offener Blocker |
|---|---|---|---|---|
| 1 Datensicherung und Infrastruktur | Neon-/Render-Zuordnung, Snapshot- und Restore-Referenzen, sichere Exportwege | Schema-Diff leer; Restore-Branch SQL-erreichbar, 25/26 Inhaltsprüfsummen identisch | Render-Dump und Betreiber-Backup offen | Render-Ablauf 09.12.2026; kein externer Schreibzugriff |
| 2 Lokale Laufzeit und Datenbank | PostgreSQL-/Website-Startweg, Readiness, isolierte 037–039-Prüfung | Studio-/Shop-Persistenz und Recovery PASS; Control-Event klassifiziert | Startkorrektur im normalen Windows-Benutzerkontext offen | Restricted Token; Migration 026; 037–039 nicht freigegeben |
| 3 Website-Grundstruktur | öffentliche Bereiche, Konten, Admin/Creator, Shop und gemeinsames Designsystem vorhanden | Hauptregression, HTML-/Responsive-/Boundary-Verträge PASS | persönliche Bedienabnahme offen | lokale Runtime aktuell nicht bereit |
| 4 Creator-Werkzeuge | Medien, Renderer, Launcher, Studios, Widgets, OBS read-only vorhanden | Launcher 21/21, Native-Renderer-Verträge und Creator-Verträge PASS | vollständige persönliche Export-/Geräteabnahme offen | native reale Medienausgabe und Gerätezugriff |
| 5 Plattformintegrationen | zulässige Twitch-, TikTok-, YouTube-, Instagram-, Facebook- und PlayStation-Pfade; Discord ohne OAuth | Provider-, Scope-, Token- und Read-Model-Verträge PASS | OAuth-/Providerfreigaben und echte Events offen | keine automatischen Zustimmungen oder Veröffentlichungen |
| 6 Systemübergreifende Integration | gemeinsame Projekt-/Medien-/Job-/Output-Pfade vorhanden | isolierter Studio-/Shop-/Recovery-Fluss PASS | vollständiger persönlicher End-to-End-Fluss offen | Plattform-, OBS- und Gerätefreigaben |
| 7 Premium-Qualität | responsives Design, Accessibility-/SEO-/Security-Verträge und Monitoring-Konzept | axe/browser quality PASS; Regression PASS | Lighthouse-Normalbenutzerlauf offen | Restricted Token; historische Werte bleiben unverändert |
| 8 Release und Gesamtabnahme | Freigabepaket, Rollback- und persönliche Ablaufunterlagen vorhanden | Paket-/Sidecar-Abgleich und Regression PASS | keine Produktionsfreigabe erteilt | Render-Backup, Migration 026, 037–039, persönliche Abnahmen |

„Technisch nachgewiesen“ bedeutet hier ausschließlich lokale oder isolierte
Tests. Es bedeutet nicht persönliche Abnahme, Providerfreigabe oder produktive
Verfügbarkeit.

## 1. Bestandsschutz und Arbeitsstand

- Master bleibt ausschließlich dieses Repository.
- HEAD: `1e809952e39e801d00212f9df673476e492c18c0`.
- Bestehende Arbeitsbaumänderungen bleiben erhalten; kein Commit, Push, Merge,
  Deployment oder GitHub-Actions-Lauf wurde ausgeführt.
- Keine Secrets, Tokens, Dumps, privaten Browserdaten oder Datenbankdateien
  wurden in das Freigabepaket aufgenommen.
- Die neun Merch-Konzepte mit alter Wortmarke bleiben unveröffentlicht.
- Commerce, Billing, CFS AI und derzeit deaktivierte Passkeys bleiben aus.

## 2. Infrastruktur – tatsächlicher Read-only-Stand

| Ebene | Nachweis | Bewertung |
|---|---|---|
| Neon-Projekt | `cfs-zockt-render-migration` / `divine-rain-75133547`, `aws-eu-central-1`, PostgreSQL 18 | aktiv relevant |
| Neon Production | `br-patient-wind-baf5d6mx`, `ready`, ca. 33,5 MB, primär/default | strukturierter Legacy-Bestand |
| Neon Production DB | `cfs_zockt_render_import`, Owner `cfs_zockt_render_import_owner` | 26 Tabellen, kein sichtbarer `schema_migrations`-Ledger |
| Neon Snapshot | `cfs-render-safety-backup-2026-11-24`, Snapshot-ID `snap-twilight-king-bago34d4` | manuell, Ablauf laut Read-only-Nachweis 24.12.2026 23:59 UTC |
| Neon Restore-Branch | `snapshot-restore-validation-20261124`, `ready`, ca. 42,9 MB, zweite DB vorhanden | technischer Restore-Hinweis, aktuelle Abnahme fehlt |
| Neon Safety-Branch | `cfs-production-safety-2026-12-06`, `ready` gemeldet | Tabellenabfrage leer; kein Restore-Nachweis |
| Neon Production Backup 2026-12-07 | `cfs-production-backup-2026-12-07` / `br-shiny-hall-baqdue5w`, READY, Parent `br-patient-wind-baf5d6mx` | Sicherungsreferenz direkt bestätigt; kein Compute-Endpunkt, daher noch kein SQL-Restore-Nachweis |
| Neon Clean-Validation | `clean-migration-validation-20261124`, `ready`, 26 Legacy-Tabellen | isolierter Vergleichsstand |
| Render DB | `cfs-zockt-db` / `dpg-dbp1583m8hqs73dqovs0-a`, Frankfurt, PostgreSQL 18, Free | verfügbar, Ablauf 09.12.2026 19:36:16 MEZ |
| Render DB-Schutz | kein Pooler, keine HA, keine Read Replicas, externe Allowlist `0.0.0.0/0` | Sicherheits-/Betriebsrisiko offen |
| Render Staging | Service `cfs-zockt-staging`, Branch `security/staging-neon-tls-20261125`, Auto-Deploy aus | Ziel-Datenbank nicht anhand eines Secretwerts bestätigt |
| TikTok Backend | Service `CFS-TikTok-Backend`, Branch `security/production-neon-tls-20261125`, Auto-Deploy aus | nur Zuordnung, kein Provider-Schreibzugriff |
| separates Widget Studio | Service `CFS-Widget-Studio`, Repository `CFS-Widget-Studio`, Branch `main`, Auto-Deploy an | nicht verändert |

Der tatsächliche Wert von `DATABASE_URL` wurde nicht gelesen oder ausgegeben.
Die Existenz eines Konfigurationsschlüssels beweist daher keine Zielzuordnung.
Render und Neon wurden in diesem Prüfschritt nur lesend geprüft. Der bereits
gemeldete Neon-Sicherungsbranch wurde direkt bestätigt; in diesem Prüfschritt
wurde keine weitere Ressource erstellt, gelöscht, restauriert, geändert oder
deployed.

Der aktuelle read-only-Datenvergleich bestätigt für Render und Neon jeweils
26 Tabellen und 199 Spalten. Render weist 4, Neon 5 geschätzte Datensätze in
den geprüften Anwendungstabellen aus. `creator_game_state` enthält jeweils
einen Datensatz, aber unterschiedliche nicht rückführbare Inhaltsprüfsummen.
`sessions` enthält Render 2 und Neon 3 Datensätze und ebenfalls unterschiedliche
nicht rückführbare Inhaltsprüfsummen. Diese Tabellen bleiben bis zur
fachlichen Zuordnung getrennt; es wird nichts blind zusammengeführt.

## 3. Lokale Laufzeit

| Prüfung | Ergebnis |
|---|---|
| `npm.cmd run check` | PASS |
| PowerShell-5.1-Syntax | PASS, 11 Skripte |
| PID-Zuweisungsscan | PASS, keine `$pid`/`$Pid`/`$PID`-Zuweisung |
| PostgreSQL `127.0.0.1:64549` | nach einem echten Laufzeitabbruch aktuell BLOCKED; PID 18040 erhielt laut PostgreSQL-Log `0xC000013A` und eine Fast-Shutdown-Anforderung |
| Website `http://127.0.0.1:10001/api/ready` | nach dem Datenbankabbruch HTTP 503; Website-Prozess blieb bestehen, Readiness meldet die Datenbank nicht bereit |
| Normalbenutzer-Start | BLOCKED im Restricted-Token-Kontext (`pg_ctl` Exit 3 / restricted token); keine ACL-/Sandbox-Umgehung |
| DB-loser lokaler Smoke | PASS, ehrlicher Datenbank-unavailable-Zustand |
| Browserqualität/axe-core | PASS, aktueller Lauf gegen die laufende Website: 6 lokale Seiten-/Viewport-Läufe, HTTP 200, 0 axe-Verstöße, 0 Überläufe |
| Lighthouse-Normalbenutzerlauf | BLOCKED, Browser-WebSocket unter Restricted Token nicht erreichbar; keine Messwerte erfunden |
| Fehlgeschlagene `pg_ctl`-Controllerbereinigung | BLOCKED durch Windows-Zugriffsschutz; zwei ausschließlich für die fehlgeschlagenen Retests gestartete Controller blieben ohne Listener zurück, kein ACL-Bypass und kein PostgreSQL-/Fremdprozess beendet |

Der geprüfte persönliche Startweg bleibt:

```powershell
Set-Location 'C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -StartPostgres -StartWebsite -ShowStatus
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local-runtime-normal-user.ps1 -LaunchExistingPostgres
```

Dieser Ablauf benötigt eine normale persönliche Windows-PowerShell. Im
erfolgreichen Vorlauf wurden keine Umgehungsflags, ACL-Änderungen oder fremden
Prozessbeendigungen verwendet. Der anschließende Stabilitätsabbruch wurde
konkret im PostgreSQL-Log als Windows-Control-Event `0xC000013A` klassifiziert.
Die Startverwaltung wurde danach auf einen versteckten, entkoppelten
`pg_ctl`-Controller umgestellt; die erneute Bestätigung ist hier wegen des
Restricted-Token-Blocks noch offen.

## 4. Werkzeug- und Website-Matrix

| Bereich | Tatsächlicher Stand | Abnahmezustand |
|---|---|---|
| Öffentliche Website | vorhandene Seiten, Brand-Assets, Social-Fallbacks, responsive Verträge | lokal/automatisiert PASS; aktuelle Runtime persönlich offen |
| Creator Control Center | Status-, Projekt-, Medien-, Export- und Provider-Projektionen | technisch/isoliert PASS; echte Konten und Berechtigungen offen |
| Admin Control Center | account-scoped Read-Modelle und step-up-geschützte Operationen | Verträge PASS; persönliche Bedienabnahme offen |
| Website Studio | Bearbeiten, Draft-Versionen, Wiederöffnen, Publish-/Restore-Verträge, sichere Komponenten | aktueller isolierter PostgreSQL-/Browserlauf PASS: Auswahl, Text, Medien, Design, Abschnitte, Navigation, Header/Footer, Vorschau, Persistenz, Neustart und Wiederherstellung |
| Creator Shop/Merch Shop | gemeinsame Produktverwaltung, Kategorien/Varianten/Bilder-Verträge, getrennte Ansichten | isoliert PASS; Commerce/Billing bewusst deaktiviert |
| Cut Studio | Projekt-/Clip-/Revision-/Exportplanung und atomare Browser-Verträge | Kernvertrag PASS; native Ausgabe und persönliche Bedienabnahme offen |
| Audio Studio | Projektzustand, Import-/Exportpfad und UI-Verträge | technisch vorhanden/isoliert; echte Medienabnahme offen |
| Stream Studio | versionierter Einzelzustand, Szenen-/Profil-/OBS-Read-only-Verträge | Vertrag PASS; keine OBS-Schreibabnahme |
| Widget Studio | integrierte sichere Widgets/Scenes plus separates Render-Widget-Studio | integrierte Verträge PASS; Doppelpflege/Providerfreigabe offen |
| Stream Maker | validierte Vorlagen, Ausgabe-URL und signierte OBS-Ausgabe | Vertrag PASS; keine Live-/OBS-Schreibaktion |
| Universal Builder | atomare Bundle-Revisionen und sichere Module | Vertrag PASS; Vollabnahme im Browser offen |
| Medienverwaltung | Uploadschutz, MIME-/Quota-/Ownership-/Cleanup-Guards | lokal PASS; dauerhafte externe Ablage nicht nachgewiesen |
| Launcher | Gerätebindung, Jobs, Heartbeat und Sicherheitsverträge | lokal/isoliert PASS; echte Geräteprüfung offen |
| OBS | read-only Preflight und sichere öffentliche Ausgaben | PASS read-only; kein OBS-Schreibzugriff |

Eine Oberfläche wird nicht als produktiv fertig bewertet, wenn der zugrunde
liegende Export, Providerzugriff, dauerhafte Speicherpfad oder persönliche
Handshake fehlt.

## 5. Social-Media-Matrix

| Plattform | Implementierung | Externer/ persönlicher Status |
|---|---|---|
| Twitch | OAuth-/Status-/Sync-Grundlagen, Scope-/Token-/EventSub-Verträge, öffentliche Read-Modelle | OAuth, Scopes, EventSub-Registrierung und echte Events nicht freigegeben |
| PlayStation | vorhandene Launcher-/Projektionspfade und ehrliche Offline-/Stale-Darstellung | keine allgemeine offizielle PSN-API vorausgesetzt; offizielle Partnerfreigabe/Quelle offen |
| Discord | öffentliche Community-Verlinkung und allowlisted Read-Modelle | kein Discord-OAuth-Login, kein Bot, keine Nachrichten/Rollenaktionen |
| TikTok | OAuth-/Callback-/Status-/Sync- und eigenes Backend, safe public read contracts | App-Review, Scopes, Publishing und LIVE-Funktionen offen; keine LIVE-API angenommen |
| Instagram | additive Read-/Projection-Grundlagen und Migration 036 im lokalen Bestand | Meta-App-/Business-/Creator-Freigaben und Publishing offen |
| YouTube | OAuth state/PKCE, read projection, quota/cache contracts, Upload als autorisierter Pfad vorbereitet | Google-OAuth, Quota, Uploadfreigabe und ausdrückliche Veröffentlichungsbestätigung offen |

Keine erfolgreiche externe Verbindung, kein LIVE-Event und keine veröffentlichte
Plattformaktion wird behauptet.

## 6. Datenbank, Migrationen und Medien

- Migrationen 001–036 sind als lokaler Baseline-/Vertragsstand geprüft.
- Migration 026 bleibt Produktionsfreigabeblocker; der externe Legacy-Bestand
  liefert keinen sicheren Ledger-Provenienzpfad.
- Migrationen 037–039 bleiben vorbereitete Entwürfe mit Prüfsummen,
  Abhängigkeiten, Constraints, Indizes, Berechtigungs- und Löschregeln. Sie
  sind nicht als reguläre Dateien registriert und nicht angewendet.
- Website-Studio-/Shop-Erweiterungen dürfen daher nicht als auf Neon oder
  Render produktiv vorhanden ausgegeben werden.
- Lokale Uploads sind geschützt und Pfad-/Quota-/Löschregeln sind geprüft.
  Eine dauerhafte Render-Ablage oder ein bestätigter Object-Storage-Bucket ist
  nicht nachgewiesen. Backup/Restore muss Datenbank und Medien getrennt, aber
  gemeinsam nachvollziehbar sichern.
- Neuer Meilenstein-1-Nachweis: Der Neon-Sicherungsbranch hat keinen
  eingetragenen Ablauf und besitzt gegenüber Produktion keinen Schema-Diff.
  Der bestehende Restore-Branch ist SQL-erreichbar; beide darin geprüften
  Datenbanken enthalten 26 Anwendungstabellen und jeweils 4 Datensätze. Im
  Vergleich mit Render sind 25 von 26 Tabellenprüfsummen identisch.
  `creator_game_state` stimmt überein; ausschließlich `sessions` weicht ab.
  Sessions werden nicht zusammengeführt oder überschrieben.

## 7. Performance, Sicherheit und Qualität

- Historische echte Lighthouse-Werte: Desktop 59, Mobile 72, LCP ca. 6 s.
  Der aktuelle Normalbenutzer-Lighthouse-Lauf ist Restricted-Token-blockiert;
  keine 90+- oder 2,5-s-Verbesserung wird erfunden.
- Aktuelle Browserqualität: sechs lokale Desktop-/Mobile-Läufe gegen die
  laufende Website, HTTP 200, axe 0 und kein horizontaler Überlauf.
- Aktueller isolierter Website-Studio-/Shop-Lauf: PASS. Migrationen 001–036
  wurden nur in einer Wegwerf-Datenbank ergänzt um die drei 037–039-Entwürfe
  geprüft; acht Studio-Tabellen waren vorhanden. Authentifizierte Browserflüsse
  für Seitenwahl, Textrevision, Desktop/Mobile, Hintergründe, Medienupload und
  -ersatz, Abschnitte, Design, Navigation, Header/Footer, Vorlagen,
  Komponenten, Reload, Neustart-Wiederöffnung und Wiederherstellung bestanden.
  Creator- und Merch-Shop nutzten den gemeinsamen Katalog; Kategorien,
  Varianten, Bildersatz und Beschreibungen bestanden. Commerce und Billing
  blieben deaktiviert.
- Aktueller kontrollierter Neustart-/Recovery-Lauf: PASS. Ein gespeicherter
  Auftrag und Medienbestand blieben erhalten; der Auftrag wurde nach dem
  Neustart bis `completed` fortgeführt (lokaler Mock-Prozessor).
- Der allgemeine authentifizierte Browser-Harness verweigerte den direkten
  Lauf gegen den unveränderten Baseline-Stand 001–036 korrekt mit
  `AUTHENTICATED_BROWSER_SCHEMA_REQUIRED`; dabei wurde keine Migration
  angewendet. Der isolierte Wrapper mit den drei unregistrierten Entwürfen ist
  der maßgebliche Studio-/Shop-Nachweis und ist PASS.
- `npm.cmd run check`: PASS. Enthalten sind Sicherheits-, Upload-, Auth-,
  Provider-, Creator-, Studio-, Shop-, Launcher-, OBS-, Migration- und
  Release-Readiness-Verträge.
- `npm.cmd --prefix launcher test`: PASS, 21 Tests für Gerätebindung,
  verschlüsselten Credential-Speicher, Origin-/Timeout-Grenzen, OBS-read-only
  und Electron-IPC.
- `npm.cmd --prefix launcher run check`: PASS, Syntaxprüfung und Native-
  Renderer-Verträge bestanden.
- Keine Secrets im aktuellen Paketscan; keine privaten Schlüssel, Tokens,
  Dumps oder Browserprofile im Paket.
- Render-Allowlist `0.0.0.0/0` ist ein offener Infrastruktur-Fund und wurde
  nicht eigenmächtig geändert.

## 8. Tatsächliche Änderungen dieses Auftragsschritts

- Read-only Neon-/Render-Abgleich auf 2026-12-07 aktualisiert.
- Neue direkte Neon-Nachweise übernommen: Sicherungsbranch ohne Ablaufdatum,
  leerer Schema-Diff, SQL-erreichbarer Restore-Branch mit zwei Datenbanken,
  26 Tabellen je Datenbank, 4 Datensätze je geprüfter Datenbank und 25/26
  identische Inhaltsprüfsummen gegenüber Render; `sessions` bleibt die einzige
  dokumentierte Inhaltsabweichung.
- Den Neon-Sicherungsbranch `cfs-production-backup-2026-12-07` /
  `br-shiny-hall-baqdue5w` direkt als READY bestätigt; kein weiterer
  Sicherungsbranch wurde erstellt.
- Render/Neon read-only erneut verglichen: jeweils 26 Tabellen und 199
  Spalten; Render 4 und Neon 5 geschätzte Anwendungsdatensätze. Die
  Inhaltsprüfsummen und Datensatzanzahlen von `creator_game_state` und
  `sessions` weichen ab; keine Zusammenführung oder Überschreibung erfolgte.
- `scripts/export-render-postgres-safe.ps1` geprüft: Render-Host-Allowlist,
  Ausgabe außerhalb des Repositories, interaktive Passwortabfrage, `pg_dump`
  im Custom-Format, `pg_restore --list`, SHA-256 und getrennte Fehlerklassen
  sind vorhanden. Ein persönlicher Export wurde noch nicht bereitgestellt.
- Widersprüchliche Render-Versionsangabe in der Zuordnung auf PostgreSQL 18
  korrigiert.
- Safety-Branch ohne Tabellen ausdrücklich als nicht ausreichenden
  Restore-Nachweis klassifiziert.
- `server.js`: PlayStation wird im Integrationsstatus jetzt auch dann als
  technisch vorbereitet erkannt, wenn die zulässige Launcher-Signaturquelle
  konfiguriert ist; eine PSN-Live- oder OAuth-Verbindung wird dadurch nicht
  behauptet.
- `scripts/test-provider-capabilities.mjs`: Regressionstest für diese
  Launcher-basierte PlayStation-Konfiguration ergänzt.
- `pages/roadmap.html`: veraltete Aussage zu nicht implementiertem YouTube-
  OAuth und Discord-Read-Model korrigiert.
- Launcher- und Native-Renderer-Suite zusätzlich außerhalb der Hauptregression
  ausgeführt; keine neue externe Aktion erforderlich.
- Lokaler Runtime-Start und anschließende Readiness-/`pg_isready`-Prüfung
  tatsächlich ausgeführt; Website und Datenbank blieben dabei erreichbar.
- Browserqualitätslauf, isolierter Website-Studio-/Shop-Lauf und kontrollierter
  Neustart-/Recovery-Lauf tatsächlich ausgeführt; Lighthouse korrekt als
  Restricted-Token-blockiert klassifiziert.
- Nach dem fehlgeschlagenen Start-Retest sind keine Listener auf den verwalteten
  Ports 10001/64549 vorhanden; zwei zugehörige `pg_ctl`-Hilfsprozesse konnten
  aus dieser Sitzung wegen Zugriffsschutz nicht beendet werden. Sie wurden
  nicht als PostgreSQL- oder Fremdprozesse behandelt und nicht per ACL- oder
  Sandbox-Umgehung bereinigt.
- `scripts/auftrag-14-16-start.ps1`, Funktion `Start-ExistingLocalPostgres`:
  den `pg_ctl`-Start von einem direkten Konsolenaufruf auf einen versteckten,
  überwachten und korrekt quotierten `Start-Process`-Controller umgestellt.
  Anlass war der im Log nachgewiesene Control-Event `0xC000013A`; der Controller
  wird nach Readiness/Exitcode geprüft und bleibt auf das verifizierte lokale
  Datenverzeichnis begrenzt. Die lokale Restricted-Token-Umgebung blockierte
  die erneute Ausführung mit `pg_ctl` Exit 3; deshalb wird die Änderung nicht
  als praktisch bestätigt ausgegeben.
- `scripts/test-auftrag-14-16-start.mjs`: Vertragsprüfung an die entkoppelte
  Windows-PowerShell-5.1-Startlogik angepasst; Parser- und Entry-Point-Test
  PASS.
- Bestehende Gesamtstatus-, Qualitäts-, Integrations- und Funktionsmatrix um
  den konsolidierten 66–80-Nachtrag ergänzt.
- Dieser Bericht wird in das vorhandene lokale Freigabepaket aufgenommen.
- Keine Provider-, Datenbank- oder Git-Remote-Änderung.

### Nachtrag: Arbeitspaket 1/2 – öffentliche Integrität und Integrationsstatus

- `scripts/test-html-integrity.mjs` prüft jetzt zusätzlich seitenübergreifende
  lokale HTML-Links und Hash-Ziele sowie lokale CSS-, JavaScript-, Bild-,
  Video- und Audio-Ressourcen. Query- und Hash-Anteile werden normalisiert;
  externe URLs, API-Pfade und dynamische Laufzeitinhalte bleiben getrennt.
  Der Test lief mit 60 Seiten, 1.088 lokalen Seitenlinks und 1.603 lokalen
  Ressourcen erfolgreich durch.
- `pages/merch.html` enthält keine veralteten `#about-me`-Ziele mehr. Die
  fehlenden Runtime-Ressourcen von `games/runtime.html` und
  `widgets/follower-goal.html` wurden auf vorhandene bzw. ehrliche aktuelle
  Runtime-Verträge korrigiert. Der öffentliche Game Runtime zeigt ohne
  verifizierten Backend-State ausdrücklich keinen erfundenen Live-Inhalt.
- `assets/js/cfs-home-tiktok.js`, Funktion `init`: TikTok-Videoabfrage hat
  jetzt ein 5-Sekunden-Abbruchsignal und löscht den Timer zuverlässig. Die
  vorhandene leere/Fehler-Fallbackdarstellung bleibt aktiv; Erfolg, leerer
  Bestand, ungültige URLs, Netzwerkfehler und Timeout sind in
  `scripts/test-public-home.mjs` abgedeckt.
- `assets/js/page-integrations.js`: fehlende DOM-Referenzen für TikTok und OBS
  ergänzt; Twitch, TikTok, YouTube, Instagram, Facebook und
  Integrationsfähigkeiten starten ihre Statusabfragen unabhängig mit
  begrenztem 8-Sekunden-Timeout. PlayStation- und Discord-Anzeigenamen bleiben
  korrekt abgebildet; Discord-OAuth wurde nicht hinzugefügt.
- `scripts/test-provider-capabilities.mjs` und die vollständige
  `npm.cmd run check`-Regression liefen erfolgreich. Zusätzlich bestanden
  `node --check` für die geänderten JavaScript-Dateien und `git diff --check`.
  Diese Nachweise sind lokale Vertrags-/Regressionsprüfungen und ersetzen
  nicht die weiterhin blockierte persönliche PostgreSQL-/Website-Laufzeit.

### Nachtrag: Arbeitspakete 3–5 – Admin, Creator-Projekte und Medienbibliothek

- `server.js`, Route `/api/admin/control-center/summary`: die bisherige
  Dreifachzählung wurde durch account-, Projekt-, Website-, Shop- und
  Asset-Projektionen ersetzt. Nicht vorhandene optionale Tabellen werden als
  unbekannt (`null`) ausgegeben; die Admin-Oberfläche stellt daraus keine
  erfundenen Nullen her. `/api/admin/accounts` meldet bei fehlender lokaler
  Datenbank kontrolliert `DATABASE_NOT_CONFIGURED`.
- `assets/js/admin-control-center-v181.js`, `assets/js/admin-creators.js` und
  `assets/js/page-admin-v197.js`: fehlende Werte bleiben als `–` sichtbar;
  Assets werden ehrlich als accountgebundener Gesamtbestand bezeichnet, weil
  `creator_assets` keinen Rechte-/Freigabestatus speichert. Bestehende
  Elevation-, Session- und Admin-Mutationsschutzpfade wurden nicht gelockert.
- `src/assets.js` und `server.js`: Video-Uploads verwenden die vorhandene
  Signaturprüfung und accountgebundene Speicherpfade. PATCH-Kategorisierung
  und DELETE sind jetzt an den tatsächlichen Asset-Routen verdrahtet. Die
  Löschung prüft aktive Creator-Projekt- und optionale Website-Medienreferenzen
  und entfernt physische Dateien nur über den bestehenden fail-closed Cleanup.
  Keine Migration und kein neues Datenmodell wurde angelegt.
- `pages/widget-studio.html`, `assets/js/cfs-asset-download.js` und
  `assets/css/cfs-asset-download.css`: die bestehende Medienbibliothek hat
  jetzt einen sichtbaren Downloadpfad für das jeweils accountgebundene Asset;
  die URL wird erst nach einer authentifizierten Bibliotheksabfrage verwendet.
- `pages/dashboard.html`, `assets/js/cfs-project-overview.js` und
  `assets/css/cfs-project-overview.css`: zentrale, responsive Creator-
  Projektübersicht ergänzt. Sie lädt vorhandene Projekte, zeigt Art, Status,
  letzte Änderung, nur tatsächlich ableitbare Medien-/Exportwerte und öffnet
  das zugehörige vorhandene Werkzeug. Neue Projekte werden ausschließlich
  über die bestehende `/api/creator/projects`-API gespeichert; Cut-/spezielle
  Stream-Projekte bleiben den vorhandenen Spezial-APIs vorbehalten.
- Neue fokussierte Nachweise `scripts/test-admin-control-center.mjs`,
  `scripts/test-creator-project-overview.mjs` und
  `scripts/test-creator-media-library.mjs`: PASS. Zusätzlich bestanden die
  Admin-, Asset-, HTML- und vollständige `npm.cmd run check`-Regression sowie
  die PowerShell-5.1-Prüfung. Das sind lokale Quell-/Vertrags- und
  Regressionsnachweise; die persönliche Runtime-Abnahme bleibt wegen des
  Restricted-Token-/PostgreSQL-Blocks offen.

### Nachtrag: Arbeitspakete 6–8 – Launcher, Native Renderer, Cut und Audio

- `launcher/src/native-renderer.js`: lokale FFmpeg-/FFprobe-Aufrufe bleiben
  ohne Shell-Interpolation, mit begrenzten Prozesszeiten, Abbruchpfad und
  Fortschrittsbeobachtung. Videoausgaben werden standardmäßig per FFprobe
  validiert, bevor ein Job als erfolgreich gelten darf. Zusätzlich wurde ein
  lokaler Audioexport für WAV, MP3, M4A und OGG mit begrenzten Zeitgrenzen,
  Audio-Streamprüfung und sicherem Ausgabepräfix ergänzt.
- `launcher/main.js`: der Exportjob wird vor dem nativen Aufruf als
  `processing` gemeldet und erst nach vorhandener, per FFprobe validierter
  Ausgabe als abgeschlossen gemeldet. Die Pfade können weiterhin über die
  vorhandenen lokalen `CFS_FFMPEG_PATH`-/`CFS_FFPROBE_PATH`-Variablen gesetzt
  werden; es wurde keine externe Installation vorgenommen.
- `pages/audio-studio.html` und `assets/js/audio-sample-studio-v32062.js`:
  die vorhandene lokale Samplebearbeitung bleibt erhalten. Ein erzeugtes WAV
  kann nach Anmeldung ausdrücklich in die bestehende accountgebundene
  Creator-Medienbibliothek gespeichert werden. Es wurde kein Schema und kein
  Live-Mixer hinzugefügt.
- Die tatsächlich gefundenen nativen Werkzeuge unter
  `C:\Users\cstau\Desktop\CFS_Zockt HUD Studio\resources\video-studio\bin\ffmpeg\`
  wurden für synthetische lokale Abnahmedateien wiederverwendet. Der Video-
  E2E-Test erzeugte zwei validierte H.264/AAC-Ausgaben mit 1080x1920 und
  1,520 Sekunden. Der Audio-E2E-Test erzeugte einen validierten MP3-Trim von
  1,000 Sekunden, 25.388 Bytes, SHA-256
  `dfc37540afef4801fb08b6969c008e13aa152d513c1d292e756ea83a41d45aca`.
- `launcher/test/native-renderer.test.mjs`, die Launcher-Vertragstests und
  `launcher`-Regression: PASS, 22/22 Tests. Die Audio-Bibliotheksprüfung und
  die JavaScript-Syntaxprüfungen: PASS. Die bestehenden Cut-Studio-
  Projekt-, Timeline-, Job- und Medienverträge blieben PASS; ein vollständiger
  authentifizierter Website-/PostgreSQL-/Launcher-End-to-End-Lauf war wegen
  des bekannten Restricted-Token-/lokalen Datenbankblocks nicht möglich.
- Damit sind die Pakete 6–8 technisch weiter abgesichert, aber nicht als
  vollständige persönliche Abnahme abgeschlossen: die Launcher-Geräteprüfung,
  der echte Cut-Job über Website und Launcher sowie dauerhafte Audio-
  Projektwiederaufnahme und direkte Cut-Studio-Audioübergabe bleiben offen.
  Migration 026 sowie die noch nicht freigegebenen Migrationen 037–039
  bleiben unverändert Produktionsfreigabeblocker.

### Nachtrag: Arbeitspakete 9–12 – Widget, Scene, Stream Maker, Stream Studio und Builder

- Die vorhandenen integrierten Widget-/Scene-Studios, signierten öffentlichen
  Ausgaben, Renderer, Stream-Maker-Bundles, Stream-Studio-Zustände und
  Universal-Builder-Bundles wurden weiterverwendet. Es wurde keine zweite
  Widget-Architektur und kein separates Hosting verändert.
- Die vorhandenen Schutzgrenzen bleiben wirksam: Entwürfe sind privat,
  veröffentlichte Ausgaben nutzen signierte URLs, Token werden nicht in
  öffentlichen Projektdaten ausgegeben, OBS bleibt read-only und echte
  Plattform-/LIVE-Zustände werden nicht behauptet.
- `src/modules.js`: Audio-Projekte speichern jetzt zusätzlich eine validierte
  Editierbeschreibung (`sample`) mit Dauer, Auswahlgrenzen, Fades, Pegel,
  Peak-Limit und optionaler eigener Asset-ID. Die bestehende Audio-Preset-
  Revision und Optimistic-Concurrency-Prüfung bleibt erhalten; keine Migration
  wurde angelegt.
- `assets/js/audio-sample-studio-v32062.js` und
  `pages/audio-studio.html`: gespeicherte WAV-Assets und die Editierauswahl
  können nach einem Neustart wieder geladen werden. Der explizite Übergang
  nach Cut Studio wird erst nach einer accountgebundenen Bibliotheksspeicherung
  freigegeben; ein Konflikt der Projektversion wird einmalig neu gelesen und
  sicher erneut versucht.
- `assets/js/cfs-cut-audio-library.js` und `pages/cut-studio.html`: Cut Studio
  bietet für Musik und Voiceover eine Auswahl aus derselben geschützten
  Creator-Medienbibliothek. Die ausgewählte Asset-URL wird erst durch das
  normale Speichern in der bestehenden Projektstruktur referenziert; dadurch
  greifen die vorhandenen Eigentums- und Löschschutzprüfungen. Der URL-Parameter
  `audio_asset` dient nur der vorbereiteten Auswahl und speichert nicht
  automatisch.
- Tatsächliche Vertragsnachweise: Widget-Element- und Scene-Validierung,
  Widget-Publishing, Widget-/Scene-Renderer, öffentliche Ausgaben, Stream
  Maker, signierte Maker-Ausgabe, Stream Studio, Universal Builder, Cut Studio
  und Audio-Cut-Handoff: PASS. Root-Regression und JavaScript-Prüfungen:
  PASS. HTML-Integrität: 60 Seiten, 2.432 IDs, 1.089 lokale Seitenlinks und
  1.608 lokale Ressourcen.
- Die Arbeitspakete 9–12 bleiben für die persönliche Browser-/OBS-Abnahme
  offen. Nicht nachgewiesen sind ein authentifizierter Studio-End-to-End-Lauf,
  produktive OBS-Schreibaktionen, echte Plattformverbindungen, ein echter
  Launcher-Export aus Cut Studio und ein bestätigter LIVE-Status. Diese Grenzen
  sind keine Erfolgsbehauptung und wurden nicht durch Vertragstests ersetzt.

### Nachtrag: Arbeitspakete 13–14 – OBS-Read-only, Game-Runtime und Providergrenzen

- `launcher/src/obs-readonly-controller.js` und die bestehende Launcher-Suite wurden
  erneut geprüft. Die lokale OBS-URL wird validiert, Auth-Challenges werden
  verarbeitet, Version/Szenen/aktuelle Szene/Inputs/Browserquellen werden gelesen,
  Timeouts und Disconnects werden begrenzt behandelt, ein begrenzter manueller
  Reconnect ist verfügbar und Passwörter werden aus Diagnosen entfernt.
  Nicht-Leseanforderungen bleiben technisch abgewiesen.
- `src/games.js`: Die vorhandene `creator_game_state`-JSONB-Runtime unterstützt
  jetzt zusätzlich Teilnehmer, Ranglisten, begrenzte Trefferhistorie,
  Event-Deduplizierung, Pause/Fortsetzen, nächste Runde sowie explizite
  Test-Event-Aktionen. Die vorhandenen Konfigurationen und Tabellen bleiben
  erhalten; es wurde keine Migration angelegt.
- `src/twitch-eventsub-ingestion.js`: Verifizierte offizielle Twitch-Events
  (`channel.follow`, `channel.chat.message`, `channel.subscribe` und
  `channel.cheer`) werden nach der bestehenden eindeutigen EventSub-Ledgerprüfung
  accountgebunden an die Game-Regeln weitergeleitet. Bereits verarbeitete
  Event-IDs werden nicht erneut gewertet. Nicht unterstützte oder nicht
  verifizierte Eventtypen werden nicht künstlich ergänzt.
- `server.js`, `assets/js/games.js`, `games/runtime.html` und
  `assets/js/cfs-game-runtime.js` stellen einen widerrufbaren, zufälligen
  Bearer-Output bereit. Der Token wird nur gehasht in der bestehenden JSONB-
  Runtime gespeichert; die öffentliche Projektion enthält nur Titel, Teams,
  Punkte, Rangliste und begrenzte Treffer-Metadaten. Account-IDs, Event-IDs,
  Token-Hashes und Providerdaten werden nicht ausgegeben. Aktivierung und
  Widerruf bleiben ausdrückliche Creator-Aktionen.
- `scripts/test-game-runtime-events.mjs`: Reale Regelprojektion im isolierten
  Funktionspfad, Teilnehmer-/Ranglistenwerte, Runden-/Deduplizierungslogik und
  Twitch-Event-Mapping sowie öffentliche Projektion ohne Token-/Account-Leak:
  PASS. EventSub-Ingestion, Launcher-Adapter und OBS-Read-only-Tests: PASS.
  Die Provider-Module bleiben read-only bzw. opt-in;
  keine OAuth-Zustimmung, externe Provider-Veröffentlichung, OBS-Schreibaktion
  oder LIVE-Verbindung wurde ausgelöst.
- Instagram- und YouTube-Implementierungen waren bereits vorhanden und wurden
  durch die bestehenden Scope-, Token-, OAuth-, Read-Model-, Cache- und
  Integrationsverträge erneut in der Root-Regression bestätigt. Es wurde kein
  erfundener Providerpfad ergänzt.
- Der vorhandene Lighthouse-Normalbenutzerlauf wurde tatsächlich gestartet;
  Ergebnis: `BLOCKED`, weil `http://127.0.0.1:10001/api/ready` in der aktuellen
  Umgebung keine erreichbare Datenbank-Readiness lieferte. Daher wurden keine
  Lighthouse-, LCP- oder CLS-Messwerte als neue Ergebnisse ausgegeben.

### Nachtrag: praktische Laufzeit- und Abnahmeprüfung – 08.12.2026

- Gegen die bereits laufende normale Windows-Instanz wurden tatsächlich
  `GET /api/health`, `GET /api/ready`, `GET /` und `/api/public/status` geprüft:
  HTTP 200, `healthy`, `ready`, `database.connected=true`, verwalteter
  Website-Prozess PID 18508 weiterhin erreichbar und antwortend. Die Logs
  bestätigen PostgreSQL 18.6 sowie den unveränderten Ledgerstand 001–036.
- `npm.cmd run test:browser-quality` wurde gegen diese laufende Instanz
  ausgeführt: Startseite, Anmeldung und Passwort-Wiederherstellung jeweils
  Desktop/Mobile HTTP 200, kein horizontaler Überlauf, axe-core 0 Verstöße.
  Der Test bleibt auf öffentliche Seiten begrenzt und ist kein persönlicher
  Login-/MFA-Nachweis.
- `test-website-studio-existing-pg.mjs` lief mit einer temporären lokalen
  PostgreSQL-Datenbank und den Entwürfen vollständig durch: Website Studio
  bestehende Seite, Textrevision, Desktop/Mobile-Vorschau, Hintergrund,
  Abschnitte, globale Gestaltung, Navigation, Header/Footer, Vorlagen,
  Komponenten, Medienupload/-ersatz, Neustart-Wiederaufnahme und beide Shops
  mit Kategorien, Varianten, Beschreibungen und Bildern: PASS. Commerce und
  Billing blieben deaktiviert; die temporäre Datenbank wurde entfernt.
- Native Video-/Audioabnahme mit den vorhandenen lokalen FFmpeg-/FFprobe-
  Binärdateien: zwei H.264/AAC-Videoausgaben 1080x1920 mit je 1,52 s sowie
  MP3-Ausgabe 1,00 s, 25.388 Bytes, SHA-256
  `dfc37540afef4801fb08b6969c008e13aa152d513c1d292e756ea83a41d45aca`: PASS.
  Die temporären Ausgabedateien wurden durch die Tests bereinigt.
- Der synthetische breite Auth-/Admin-Browserlauf wurde zunächst gegen eine
  isolierte 001–036-Datenbank mit den drei Entwürfen gestartet und scheiterte
  im alten manuellen Edge-CDP-Adapter bei `Page.enable` nach 15 Sekunden.
  Dieser historische Edge-CDP-Lauf bleibt BLOCKED; er wird nicht als
  Funktions-PASS gewertet.
- Lighthouse wurde nach hergestellter Readiness erneut gestartet, scheiterte
  konkret am Chromium-WebSocket-Endpunkt (`/json/version`, Fetch failed).
  Deshalb bleiben Desktop-/Mobile-Scores, LCP und CLS ungemessen.
- Der konfigurierte lokale Integrationsstatus wurde ohne Secrets gelesen:
  Twitch ist konfiguriert; EventSub-Ingestion, TikTok, YouTube, Instagram,
  Discord, Facebook, Launcher, OBS, E-Mail, PayPal und PlayStation sind im
  persönlichen Lauf nicht konfiguriert bzw. nicht verbunden. Der Uploadpfad
  ist lokal, ein dauerhafter Mount ist nicht bestätigt. Diese Zustände wurden
  weder durch erfundene Zugangsdaten noch durch externe Aktionen verändert.

### Nachtrag: native Browserabnahme und verbleibende Mess-/Integrationspunkte – 08.12.2026

- `scripts/test-authenticated-browser.mjs` verwendet standardmäßig einen
  nativen Playwright-Kontext mit eigenem temporärem Profil. Der manuelle Edge-
  CDP-Pfad bleibt nur über `CFS_BROWSER_ENGINE=edge-cdp` als Diagnosepfad
  auswählbar. Es werden weder bestehende Browserprofile verwendet noch
  Sandbox-/ACL-Umgehungsflags gesetzt.
- Der persönlich ausführbare Einstieg
  `scripts/test-authenticated-browser-normal-user.ps1` akzeptiert nur die
  lokale Zielinstanz `127.0.0.1:64549/postgres`, übernimmt bei fehlender
  Prozessvariable die vorhandene lokale Passwortdatei ohne Ausgabe des
  Geheimnisses, setzt die ausdrückliche Testfreigabe und erstellt/verwirft
  nur eine isolierte Testdatenbank. Zusätzlich stehen die npm-Einstiege
  `npm.cmd run test:browser-auth-normal-user` und
  `npm.cmd run measure:lighthouse-normal-user` bereit.
- Browserdiagnose: Playwright `1.65.2`, gebundeltes Chromium
  `159.0.8154.6` unter dem Playwright-Cache, Microsoft Edge
  `158.0.4370.61`. Ein neu gestartetes Edge-Testprofil stellte
  `http://127.0.0.1:<temporärer-Port>/json/version` mit Protokoll 1.3 und
  `webSocketDebuggerUrl` bereit. Der konkrete Fehler liegt damit nicht bei
  der Loopback-Erreichbarkeit, sondern im alten `Page.enable`-Handshake;
  native Playwright ist der nachgewiesene funktionierende Pfad.
- Der native Lauf wurde tatsächlich mit einer isolierten Datenbank und
  Migrationen 001–036 plus den drei Additiv-Entwürfen ausgeführt:
  54 Seiten × 4 Viewports × 2 synthetische Konten = 432 Ergebnisse,
  `error_records=0`, `accessibility_errors=0`,
  `layout_overflow_records=0`. Website Studio und Shops blieben PASS.
  Zusätzlich PASS: Audio-Preset speichern/erneut laden, Audio-zu-Cut-
  Projekt/Clip-Handoff und Persistenz, Widget speichern/veröffentlichen,
  Scene speichern/veröffentlichen, Stream-Maker-Bundle speichern,
  Universal-Builder-Bundle speichern sowie Game-Ausgabe aktivieren,
  anonym abrufen und widerrufen. Alle diese Daten entstanden und vergingen
  nur in der isolierten Testdatenbank; Provider-Veröffentlichung, Commerce
  und Billing blieben deaktiviert.
- Die MP3-Prüfsumme wurde erneut direkt aus der erzeugten Datei gelesen:
  25.388 Bytes, 1,000 s, Codec `mp3`, SHA-256
  `dfc37540afef4801fb08b6969c008e13aa152d513c1d292e756ea83a41d45aca`.
- Lighthouse wurde nach Readiness erneut über den vorbereiteten normalen
  PowerShell-Einstieg gestartet. Das Ergebnis ist weiterhin konkret
  `BLOCKED`: Chromium/Lighthouse konnte den lokalen DevTools-WebSocket unter
  `/json/version` im aktuellen Restricted-Token-Kontext nicht erreichen.
  Es wurden keine Desktop-/Mobile-Scores, LCP- oder CLS-Werte erfunden;
  Performanceziele bleiben ungemessen und damit offen.
- Medienablage: der aktive Adapter ist weiterhin lokale Ablage; der
  Integrationsstatus bestätigt keinen persistenten Mount. Ein Neustart-/
  Deployment-Erhalt von Dateien ist deshalb nicht als PASS behauptet.
  Render bleibt als Hosting vorgesehen, Neon als PostgreSQL; eine kosten-
  pflichtige oder externe Speicheränderung wurde nicht vorgenommen.

### Nachtrag: korrigierter 30-Minuten-Stabilitätslauf und lokales Backup – 08.12.2026

- Der erste 30-Minuten-Lauf war diagnostisch verwertbar für HTTP/DB, aber nicht
  für den Website-Prozess: die lokalisierte Windows-Ausgabe verwendete
  `ABHÖREN` statt `LISTENING`, wodurch die PID-Erkennung als `Idle` endete.
  Dieser Lauf wird nicht als vollständige Prozessabnahme gewertet.
- Korrektur in `scripts/test-local-30m-stability.mjs` und
  `scripts/test-local-30m-stability-normal-user.ps1`: ungültige PIDs werden
  nicht mehr als PID 0 gelesen; die `netstat`-Erkennung ist unabhängig von der
  lokalisierten Statusbezeichnung und übergibt die tatsächliche Website-PID.
- Der korrigierte Lauf gegen die bereits laufende Website
  `http://127.0.0.1:10001` war tatsächlich PASS: 30,00 Minuten, 360
  Iterationen, 3.600 Requests, Fehlerquote 0, Median 21,87 ms, P95
  116,38 ms, `process_monitoring=PASS`, Website PID 18508 als `node`,
  Handle-Delta 0, RSS-Delta +9.302.016 Bytes, maximale DB-Verbindungen 6,
  Pool-Warteschlange 0, 2 native FFmpeg-Publisherläufe und 29 isolierte
  Multistream-Läufe. PostgreSQL PID 17084 blieb 18.6/ready; die Website
  wurde nicht beendet. Nach Abschluss und Bereinigung blieb `/api/ready`
  weiterhin erfolgreich.
- Der lokale Backup-Lauf gegen `127.0.0.1:64549/postgres` prüfte die Quelle
  read-only und erstellte ein PostgreSQL-Custom-Backup mit 152.096 Bytes und
  SHA-256 `BD5CA98BE73A63CC93E50D10D630F7009E0CE07A957DD52948C72D3DD8A295A2`.
  Quelle, Daten und Ledger blieben unverändert; der lokale Uploadbestand war
  leer, daher wurde kein Medienarchiv erzeugt.
- Der isolierte Restore ist nicht als PASS auszugeben: `RESTORE_INITDB` wurde
  durch den Windows-Restricted-Token-Fehler `could not create restricted
  token (error code 87)` blockiert. Das vorhandene PowerShell-Skript bleibt
  der normale Benutzerpfad; keine Sandbox-, ACL- oder Administratorumgehung
  wurde vorgenommen. Render-Dump und persönliche Zugangsdaten stehen weiterhin
  aus.

### Verbleibende persönliche Einstellungen je Integration

| Integration | Fehlende Einstellung / Ort | Persönliche Freigabe | Erfolgsnachweis |
|---|---|---|---|
| Launcher | Gerät im Launcher-/Gerätebereich registrieren; lokaler Endpoint | Geräte- und LAN-Freigabe | Gerät online, Heartbeat und Read-only-Status |
| Native Renderer | Portable FFmpeg/FFprobe-Pfade im lokalen Setup; keine festen Produktionspfade | Lokale Pfadbestätigung | verifizierte H.264/AAC- und MP3-Ausgabe |
| OBS | `OBS_WEBSOCKET_URL`/lokaler Read-only-Handshake im Setup | OBS Read-only-Freigabe; keine Schreibaktionen | Version/Szenen/Quellen lesbar |
| Twitch/EventSub | Client-/Webhook-Konfiguration im Plattformassistenten | OAuth und EventSub-Scopes | Verbindung plus signiertes EventSub-Ereignis |
| PlayStation | Provider-/Client-Konfiguration im Launcher/Plattformassistenten | gesonderte Konto-/LAN-Freigabe | read-only Profil-/Spielstatus |
| TikTok | Client-ID, Redirect-URL und Scopes im Plattformassistenten | OAuth-Freigabe | verbundener Kanalstatus ohne Veröffentlichung |
| Instagram | App-/Redirect-Konfiguration im Plattformassistenten | OAuth-Freigabe | read-only Account-/Medienstatus |
| YouTube | OAuth-Client und Redirect-URL im Plattformassistenten | OAuth-Freigabe | Kanal-/Uploadstatus read-only |
| E-Mail | Mail-Provider, Absender und verifizierte Domain im lokalen/Provider-Setup | Provider- und Domainfreigabe | Testversand erst nach ausdrücklicher Freigabe |
| PayPal | Sandbox Client-ID/Secret im Billing-Setup | Sandbox-Konto und ausdrückliche Zahlungsfreigabe | nur Sandbox-Order; produktive Zahlungen bleiben gesperrt |
| Dauerhafte Medienablage | bestätigter persistenter Mount/Object-Storage-Adapter im Render-Setup | Kosten-/Providerfreigabe | Datei nach Neustart und Deployment wieder lesbar |

Discord-OAuth bleibt ausgeschlossen. Keine dieser noch fehlenden Einstellungen
wurde automatisiert oder mit Secrets dokumentiert.

### Nachtrag: Integrations- und Staging-Gate - 08.12.2026

- GitHub wurde read-only verifiziert: Repository `cstaudy/CFS-zockt-Website-Neu`,
  Zielbranch `security/staging-neon-tls-20261125`, aktueller Ziel-Commit
  `3f9bd3a220890946def60ebb19604d2a36a4beb0`. Der Produktionsbranch wurde
  nicht verwendet.
- Render wurde read-only verifiziert: Service `cfs-zockt-staging`, Branch
  `security/staging-neon-tls-20261125`, `autoDeploy=off`, Region Frankfurt,
  URL `https://cfs-zockt-staging.onrender.com`. Der letzte Live-Stand ist
  `ea54afe05243d6771eae95f726d429fcc2483f07`. Es wurde kein Deploy ausgelöst.
- Der Staging-Service besitzt die Konfigurationsschlüssel
  `DATABASE_URL`, `DATABASE_SSL`, `NODE_ENV` und `ASSET_UPLOAD_ROOT`; Secretwerte
  wurden nicht gelesen oder protokolliert.
- Neon wurde read-only verifiziert: Projekt `divine-rain-75133547`, Branch
  `staging-isolated-test` (`br-plain-thunder-baw1h5fi`), Datenbank
  `cfs_zockt_render_import`, PostgreSQL 18, Zustand `ready`. Der Ledger enthält
  aktuell nur `001-025`; der lokale Startweg importiert bei gesetzter
  `DATABASE_URL` automatisch `scripts/migrate.js`. Deshalb bleiben Merge,
  Render-Deploy und jeder Schema-Write bis zur ausdrücklichen Klärung von
  Migration 026 und der fehlenden Zielstufen 027-036 gesperrt. Migrationen
  037-039 bleiben unregistriert und unangewendet.
- Der Arbeitsbaum wurde selektiv auf einem lokalen Branch
  `codex/integration-staging-20261208` vorbereitet: 111 geprüfte Pfade im
  Index, darunter Quellcode, Tests, Betriebs-Skripte und dieser zentrale
  Bericht. Browsercaptures, ZIPs, Backups, Dumps, Logs und private
  Laufzeitdaten blieben ausgeschlossen. Der Secret-/Privatdatei-Scan fand nur
  synthetische CI-/Testplatzhalter, keine echten Zugangsdaten.
- Die Root-Regression `npm.cmd run check` ist erneut PASS; PowerShell 5.1
  meldet 13 Skripte PASS. Der externe Sicherheitsstand liegt außerhalb des
  Repositories unter `%TEMP%\cfs-zockt-git-safety-20261208-111907`.

- Der erste GitHub-Workflow-Lauf war wegen zweier fehlender, im Arbeitsbaum
  bereits vorhandener Testreferenzen unvollständig. Die referenzierte
  Schemafreigabe sowie der 037-039-Vorbereitungsstand und die erforderlichen
  gesperrten Operator-Gate-Dokumente wurden selektiv aufgenommen. Danach
  liefen alle fachlichen Schritte bis zum letzten Host-Schritt PASS.
- Der letzte CI-Fehler war ausschließlich der Windows-Aufruf
  `powershell.exe` auf Ubuntu (`exit 127`). `package.json` verwendet nun den
  lokalen Wrapper `scripts/run-powershell-syntax-check.mjs`: unter Windows
  wird zuerst PowerShell 5.1 genutzt, unter Linux der vorhandene `pwsh`-Host;
  es werden keine Sandbox- oder Sicherheitsflags ergänzt.

- Danach wurden zwei echte Linux-Testfixture-Fehler selektiv behoben:
  `launcher/test/native-renderer.test.mjs` und
  `launcher/test/adapter.test.mjs` verwenden nun hostplattformneutrale
  absolute Testpfade. Der lokale Launcher-Test bleibt `23/23 PASS`.
- Der veraltete Erwartungswert im Legacy-Dump/Restore-Rehearsal wurde auf die
  aktuelle vollständige Kette `migrationFiles.length` korrigiert; der Test
  prüft damit die isolierte Anwendung `022-036`, ohne die Legacy-Quelle zu
  verändern. Lokales Docker war nicht vorhanden; GitHub Actions Run `745`
  bestand den vollständigen Workflow einschließlich PostgreSQL-18-Dump,
  isoliertem Restore und Restore-Akzeptanz (`success`).
- Die selektiv gepushte Integrationsbranch steht aktuell auf Commit
  `2e00399d678f205c2fea9a82836b24f15c6db79d`; PR `#126` bleibt als Draft
  offen. Es wurde weder gemergt noch ein Render-Deploy ausgelöst.

## 9. Einmalige persönliche Restaufgaben in Prioritätsreihenfolge

1. **Sofort Render sichern:** Im Render-Dashboard `cfs-zockt-db` bestätigen,
   Host/Port/DB/User ablesen, außerhalb des Repositories einen geschützten
   Ordner wählen und `scripts/export-render-postgres-safe.ps1` mit
   `-ConfirmTarget cfs-zockt-db` ausführen. Passwort nur interaktiv eingeben.
2. **Lokale Runtime:** Der korrigierte Normalbenutzer-Einstieg
   `scripts/test-local-30m-stability-normal-user.ps1` ist mit der bereits
   laufenden Website auszuführen, wenn ein persönlicher Wiederholungsnachweis
   gewünscht ist; der korrigierte 30-Minuten-Lauf ist technisch PASS.
3. **Lokale Datenbank:** Das Backup gegen `127.0.0.1:64549/postgres` ist PASS
   und die Quelle blieb unverändert. Der isolierte Restore muss in einer
   normalen Benutzerumgebung erneut ausgeführt werden, weil `initdb` hier am
   Restricted-Token-Fehler 87 blockiert wurde; keine fremden Prozesse beenden.
4. **Studio/Shop:** Website Studio, Creator Shop und Merch Shop selbst öffnen,
   bearbeiten, speichern, lokal übernehmen und wiederherstellen. Keine Preise
   oder Produkte veröffentlichen.
5. **Provider:** Twitch, YouTube, TikTok, Instagram, Discord und PlayStation
   nur mit eigener Freigabe und minimalen Scopes verbinden; OAuth-Zustimmungen
   und Veröffentlichungen nicht automatisieren.
6. **Launcher/OBS/iPhone:** Launcher-Gerät prüfen, OBS-read-only-Handshake
   durchführen und iPhone/Safari erst nach gesonderter LAN-Freigabe testen.
7. **Schemafreigabe:** Migration 026 zuerst klären; 037–039 nur nach expliziter
   Einzelgenehmigung registrieren/anwenden.

## 10. Freigabepaket und Rollback

Das vorhandene Paket wird nach Aufnahme dieses Berichts durch den bestehenden
Generator neu erzeugt. Dateiliste, Dateihashes, ZIP-Größe und ZIP-SHA-256
stehen im benachbarten `.sha256`-Sidecar; dieses Sidecar ist die maßgebliche
nicht-zirkuläre Quelle für die Paketprüfsumme. Der Bericht selbst enthält
bewusst keine sich selbst referenzierende ZIP-Prüfsumme.

Rollback: Nur die lokalen Arbeitsbaumänderungen dieses Schritts gezielt
zurücknehmen, ohne `git reset --hard` oder pauschales Checkout. Externe
Ressourcen bleiben unverändert; bei fehlerhaftem Export wird ausschließlich
der konkrete Exportvorgang klassifiziert und abgebrochen.

## 11. Schlussurteil

**BLOCKED** bleibt der einzig zulässige Gesamtstatus. Browserqualität, der
native isolierte Auth-/Admin-/Creator-Flow, Website Studio, beide Shops, die
kontrollierte lokale Readiness und der korrigierte 30-Minuten-Stabilitätslauf
sind tatsächlich bestanden. Der historische Edge-CDP-Handshake ist als
Diagnosefehler dokumentiert und wird durch den nachgewiesenen nativen
Playwright-Pfad umgangen, ohne Sandbox- oder ACL-Umgehung. Offen bleiben der
zeitkritische Render-Export, der isolierte Restore in der normalen
Benutzerumgebung, die echte Provider-/Geräteabnahme, der
Lighthouse-Normalbenutzerlauf mit echten Scores, Migration 026 sowie die nicht
freigegebenen Migrationen 037–039. Eine Veröffentlichung oder
Produktionsfreigabe wäre mit dem aktuellen Nachweisstand nicht zulässig.


### Nachtrag: Website-Studio-Publikation und Schemafreigabevorbereitung – 08.12.2026

- `src/website-studio.js`: Das Speichern und Wiederherstellen eines Seitenentwurfs ändert den Status einer bereits veröffentlichten Seite nicht mehr. Die öffentliche Ausgabe verknüpft die veröffentlichte Seitenfassung zusätzlich über `account_id` und liest globale Design-/Navigationsdaten ausschließlich aus veröffentlichten Snapshots desselben Kontos.
- `server.js`: Neue geschützte Admin-Aktion `/api/admin/website-studio/workspace/publish`.
- `assets/js/website-studio.js` und `pages/website-studio.html`: Ausdrückliche Schaltfläche für die atomare lokale Veröffentlichung von Design und Navigation; sie bleibt bis zu einem gespeicherten Entwurf deaktiviert.
- `docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`: Migration-039-Entwurf um getrennte `published_revision`-/`published_document`-Snapshots für globale Designs und Navigation ergänzt. Keine Registrierung, kein Ledger-Eintrag, keine Anwendung.
- `docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json`: SHA-256 für Migration 039 auf `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA` aktualisiert.

Nachweis: Vollständige lokale Regression PASS; Website-Studio-Vertrag und vorbereitete Migrationen PASS; JavaScript-Syntaxprüfungen PASS; Secret-/Artefaktprüfung der Änderungsdateien ohne Treffer. Der isolierte PostgreSQL-Test blieb mangels ausdrücklich gesetzter lokaler `DATABASE_URL` ungetestet und kontaktierte keine Datenbank. Migrationen 037–039 bleiben unregistriert, Migration 026 bleibt Produktionsfreigabeblocker.

### Nachtrag: Website-Studio-Sicherheitskorrektur und erweiterte Online-Freigabevorbereitung - 08.12.2026

- `src/website-studio.js`: Mehrdeutige öffentliche Slugs werden nicht mehr mit `LIMIT 1` ausgewählt. Öffentliche Kandidaten müssen eindeutig, veröffentlicht und kontogebunden sein. Lokale Medienreferenzen werden beim Veröffentlichen auf Kontobesitz geprüft; die öffentliche Ausgabe akzeptiert nur veröffentlichte Medien.
- `scripts/test-website-studio-playwright.mjs`: Der bestehende isolierte Browserlauf prüft jetzt Entwurfsschutz, Restore und erneute Veröffentlichung, private Design-/Navigationsentwürfe, atomare Revisionskonflikte, zwei Administratoren mit identischem Slug sowie fremde und unveröffentlichte Medienreferenzen.
- `scripts/test-website-studio.mjs`: Die neuen Fail-Closed- und Mediengrenzen sind als Vertrag abgesichert.

Die lokale Regression und Syntaxprüfungen waren PASS. Der echte PG18-/Playwright-Lauf benötigt weiterhin den persönlichen Loopback-Ablauf mit `DATABASE_URL`; in der Codex-Umgebung wurde keine Datenbank kontaktiert. Migrationen 037--039 bleiben unregistriert und unangewendet; Migration 026 bleibt Produktionsfreigabeblocker.\n

### Nachtrag: Testeinrichtung korrigiert - 08.12.2026

Zwei konkrete Fehler aus dem persoenlichen Lauf auf Commit `b3021c0adf4f58a68c1039804cef353f9566abbb` wurden gezielt behoben:

- `scripts/test-website-studio-playwright.mjs`: `CFS_CI_ADMIN_EMAILS` verwendet jetzt die kommagetrennte Freigabeliste aus `adminEmail` und `secondAdminEmail`. Die eigentliche Admin-Autorisierung, MFA und produktive Zugriffsregeln blieben unveraendert.
- `scripts/test-website-studio-existing-pg.mjs`: `browserTestScript` liegt jetzt im gemeinsamen Gueltigkeitsbereich und wird vor dem Start validiert. Der Wrapper gibt den urspruenglichen Browserfehler weiter. Nach dem kontrollierten `DROP DATABASE ... WITH (FORCE)` wird `pg_database` erneut abgefragt; `created_and_dropped_verified` wird nur nach bestaetigter Entfernung ausgegeben.

Nachweis: `node --check` fuer beide Testskripte, Website-Studio-Vertrag, vorbereitete Migrationen 037-039, vollstaendige `npm.cmd run check`-Regression und `git diff --check` PASS. Der echte PostgreSQL-/Playwright-Lauf wurde in dieser Codex-Umgebung mangels ausdruecklicher lokaler `DATABASE_URL` und nicht erreichbarem `127.0.0.1:64549` nicht gestartet; es wurde keine Datenbank kontaktiert. Der persoenliche Wiederholungslauf bleibt erforderlich.

Migrationen 037-039 wurden weiterhin nicht registriert oder angewendet; Migration 026 bleibt Produktionsfreigabeblocker.

### Nachtrag: Einheitliche Plattformgestaltung - 08.12.2026

Die gemeinsame sichtbare UI-Schicht wurde auf dem aktuellen Staging-Merge `716eb38bbcbb18bd486d274042c0526e2e840964` konsolidiert. Cache-Versionen der Einbindungen werden auf `v=5` vereinheitlicht; Website Studio verwendet keinen doppelten `cfs_zockt`-Headertext mehr. Bestehende Funktionslogik, Website-Studio-Sicherheitskorrekturen, Migrationen und Providergrenzen blieben erhalten.

Nachweis: lokale HTML-Integrität, Responsive-Vertrag, Assetprüfung, Browser-Capture-Vertrag und vollständige Regression PASS. Authentifizierte Studio-Screenshots und Lighthouse-Werte bleiben für den normalen Windows-Benutzerlauf offen; Migrationen 037-039 wurden nicht angewendet.

### Nachtrag: Verifizierter Notfallrestore und Medienbackup – 09.12.2026

- Nach vom Betreiber übermitteltem tatsächlichem Windows-Prüflauf: verschlüsseltes logisches Render-Archiv SHA-256 `307D7A3EC44ADEC5EC1D998B9BD012FC4025FA71316152AD33F1F3F91C452DB8`; Entschlüsselung, SQL-Restore und nativer PostgreSQL-18-Dump-/Restore-Roundtrip PASS im frischen isolierten Cluster auf 127.0.0.1:64550. 26 Tabellen, 199 Spalten, 4 Datensätze, 59 Indizes, 70 Constraints (ohne NOT NULL), 2 Sequenzen. Temporäre Datenbanken, Klartext und Testcluster nachweislich entfernt; bestehender Cluster auf Port 64549 nicht verändert. Kein externer Datenbankkontakt. Der native Dump stammt aus dem restaurierten Archiv, nicht unmittelbar von Render.
- Nach Betreiberbericht: lokales Medienbackup 36 Dateien / 9.051.848 Bytes; SHA-256-Dateimanifest, Dateigrößenvergleich und Verzeichnisstruktur PASS; Quelle unverändert. Keine Sicherungsdateien, Schlüssel oder privaten Pfade im öffentlichen Repository.
- Neon-Sicherungszweige vom 09.12.2026 vorhanden. Verbindungsziel der Render-Dienste und Vollständigkeit außerhalb der Datenbank gespeicherter Remote-Dateien bleiben offen. Keine Garantie über neuere Änderungen nach dem Export.
- CI 776: authentifizierte Browser-Matrix 432/432 und isolierter Migrationsnachweis 39/39 PASS; Lighthouse-Start blockiert. CI 777: transienter Wechsel des Dokumentkontexts während eines lesenden DOM-Snapshots. Testkorrektur wartet begrenzt auf ein stabiles Dokument; Schreibaktionen werden nicht wiederholt. Neuer CI-Nachweis erforderlich. Kein Merge/Deploy, bevor alle Freigabekriterien erfüllt sind.
- Migrationen 037–039 weiterhin unregistriert und nicht auf Staging angewendet; Produktionsfreigabeblocker 026 unverändert. Keine produktive Änderung.

### Nachtrag: PR #132 Performance-Finalisierung und echte CI-Abnahme – 09.12.2026

Der bestehende Feature-Branch `feat/unified-platform-ui-20261208` enthält den aktuellen Staging-Vorfahren `716eb38bbcbb18bd486d274042c0526e2e840964`. Der nachfolgende Stand wurde ausschließlich im bestehenden PR #132 bearbeitet; es wurden keine Produktions-, Provider- oder Datenbankänderungen durchgeführt.

Umgesetzte, gemessene Änderungen:

- `index.html`: Das alte 69-KB-`favicon.ico` wird nicht mehr angefordert; Favicon und Manifest verwenden das bereits vorhandene freigegebene `cfs-zockt-mark-clean-540.webp`. `styles.css` und neun nicht für den Above-the-fold-Bereich erforderliche Stylesheets werden parallel per Preload mit `noscript`-Fallback geladen. Ein kleiner, identischer kritischer Grundstil hält Body, Box-Sizing, Typografie und Bildgrenzen beim ersten Render stabil.
- `assets/css/cfs-r111-atmosphere.css` und `assets/css/cfs-reference-system.css`: doppelte sichtbare Hero-/About-Hintergrundbildinstanzen entfernt; der vorhandene Body-Hintergrund und die Navy/Cyan-Verläufe bleiben erhalten. Die Hero-Markierung wurde nach einem gemessenen Regressionstest unverändert als freigegebenes Bild beibehalten.
- `scripts/measure-local-lighthouse.mjs`: nur beobachtende LCP-Diagnostik über `PerformanceObserver` ergänzt. Keine Schwelle, Drosselung, Browser-Sandbox oder Prüfbedingung wurde abgeschwächt. Der inkompatible `browser.disconnect()`-Aufruf wurde entfernt; der vorhandene Launcher beendet den Browser kontrolliert.
- Die nicht bestandene Hero-CSS-Variante wurde nach echter Messung zurückgenommen und ist nicht Bestandteil des freigegebenen Ergebnisses.

Tatsächlicher Nachweis im erfolgreichen Lauf:

- GitHub Actions `Website checks`, Run `48301301866`, Job `148294000630`: SUCCESS.
- `npm run check`, PowerShell-5.1-Prüfung, Launcher-/OBS-Read-only-Simulationen, PostgreSQL-18-Recovery/Backup-/Restore-Rehearsal und isolierte Rehearsal der Migrationen 037–039: PASS. Der erwartete Ledgerstand der Laufzeit blieb 36; Migrationen 037–039 wurden nicht registriert oder angewendet.
- Authentifizierte Browser-Matrix: PASS. Website Studio: Seite auswählen, Texte/Design/Navigations-/Header-/Footer-/Medienbearbeitung, Desktop-/Mobile-Vorschau, Entwurf/Reload/Neustart, Veröffentlichung, private Entwürfe, Restore/Republish, atomarer Revisionskonflikt, mehrdeutiger Slug sowie fremde/private Medienreferenzen: PASS. Creator- und Merch-Shop nutzen die gemeinsame Verwaltung; Bilder, Ersetzen, Beschreibungen, Kategorien und Varianten: PASS. Commerce und Billing blieben deaktiviert.
- Lighthouse im tatsächlichen CI-Lauf gegen `http://127.0.0.1:10001`, mit bestehender Drosselung (RTT 150 ms, 1.638,4 Kbit/s, CPU 4x): Desktop Performance 96, Accessibility 100, Best Practices 100, SEO 100, LCP 1.056,6 ms, CLS 0, TBT 0; Mobile Performance 100, Accessibility 100, Best Practices 100, SEO 100, LCP 1.059,6 ms, CLS 0, TBT 0. Die beobachtete LCP-Fläche war der statische Hero-Textabsatz; keine Lighthouse-Opportunity blieb offen.
- Ein vorheriger einzelner Website-Studio-Timeout wurde nicht als PASS gewertet. Der ausschließlich fehlgeschlagene Job wurde erneut ausgeführt und bestand; der anschließende vollständige Fallback-CSS-Lauf bestand ebenfalls.

Aktueller PR-Stand zum Zeitpunkt dieses Nachtrags: PR #132 offen, Draft, mergeable; Head vor diesem Berichtsnachtrag `807b44fd18dabe66f7ca8bda38387fd4ebc72eb0`. Kein Merge, kein Render-Deployment und keine Produktionsfreigabe. Die bestehenden Schutzgrenzen bleiben unverändert: Migration 026 bleibt Produktionsfreigabeblocker; 037–039 benötigen eine gesonderte ausdrückliche Freigabe; keine echten Zahlungen, Provideraktionen, LIVE-Streams, Discord-OAuth- oder OBS-Schreibaktionen.

### Nachtrag: Staging-Release und Mediengrenzen des Website-Studio-Workspaces – 09.12.2026

- CI 796 PASS, PR #132 in Staging gemergt (`c858a8a48ea42a748fd0724f70879715f2e79604`), Render-Deploy `dep-dccm37mtlv9c73did74g` LIVE seit 14:12 UTC. Lokale CI-Lighthouse-Werte Desktop 96, Mobile 100, LCP ca. 1,06 s, CLS 0; keine bestätigte öffentliche Online-Messung. Staging-Ledger weiterhin 36/36. Direkte HTTP-Abnahme und tatsächliche Render-DATABASE_URL-Ziele nicht über die verfügbaren Schnittstellen verifizierbar. Der alte Render-Datenbestand ist durch den geprüften Notfallrestore und Neon-Kopien abgesichert; Remote-Dateibestand weiterhin nicht vollständig bestätigt.
- Separater Folgebranch für Website-Studio: kanonische lokale Medienreferenzen, Besitzprüfung von registriertem Medium und Creator-Asset, atomare Sichtbarkeitsänderung bei expliziter Veröffentlichung von Seiten, Design und Navigation. Öffentliche Inhaltsabfrage verweigert nicht verfügbare oder nicht veröffentlichte Medien; die Auslieferung globaler Medien setzt eine eindeutig veröffentlichte öffentliche Seite desselben Kontos voraus.
- Isolierte Browser-/DB-Abnahme ergänzt: Workspace-only-Upload privat vor Veröffentlichung und öffentlich danach, fremdes Logo und fremder Navigationslink abgelehnt, atomarer Rollback, inkonsistenter publizierter Snapshot abgelehnt, Neustart/Medienbestand. Vertragstests für nichtkanonische Upload-URLs ergänzt. Neue CI-Abnahme noch erforderlich; kein PASS vorweggenommen.
- Keine Änderung an Migrationen 037–039, keine Datenbankmutation außerhalb synthetischer Tests, kein Produktionsdeploy. Alte lokale Arbeitskopie bleibt erhalten; neuer Worktree wegen Windows-Eigentümerprüfung blockiert, keine Sicherheitsausnahme gesetzt.

### Nachtrag: unabhängige Arbeitskopie und Windows-Prüfsummenregression – 09.12.2026

- Die ursprüngliche Arbeitskopie mit 265 Statuszeilen blieb unangetastet. Statt des eigentümerblockierten Worktrees wurde eine frische Klonkopie im temporären, freigegebenen Arbeitsbereich erstellt. Remote ist ausschließlich `https://github.com/cstaudy/CFS-zockt-Website-Neu.git`; Branch `security/staging-neon-tls-20261125`, HEAD `c35c8f28b59a9714116aa3b3306741b40e619a91`, initial sauber. `npm ci --no-audit --no-fund` installierte 137 Pakete aus dem Lockfile.
- `npm run check` deckte einen Windows-spezifischen Fehler in den beiden Prüfskripten `scripts/test-auftrag-14-14-drafts.mjs` und `scripts/test-prepared-migrations.mjs` auf: bei `core.autocrlf=true` wurden SQL-Entwürfe mit CRLF ausgecheckt, während die geprüften Schemafreigabe-Hashes den kanonischen LF-Inhalt identifizieren. Beide Tests normalisieren jetzt ausschließlich CRLF zu LF vor dem Hashvergleich. Kein SQL-Entwurf, Manifest, Ledger oder reguläre Migration wurde geändert.
- Nachweis: beide gezielten Schemaentwurfstests PASS; anschließendes vollständiges `npm.cmd run check` PASS, einschließlich lokaler Runtime-Smokeprüfung, Auth-/Session-/CSRF-Verträgen, Creator-/Admin- und Studio-Verträgen, Launcher-/OBS-Read-only-Verträgen, Backup-Schutztests, Shop-/PayPal-Schutz und Guard für unregistrierte Migrationen 037–039. PowerShell 5.1-Syntaxprüfung: 13 Skripte PASS. `git diff --check` PASS. Diese Vertrags-/Smokeprüfungen sind kein neuer authentifizierter Browser- oder Lighthouse-Lauf.
- Render-API-Leseabruf nach `expiresAt=2026-12-09T18:36:16.141826Z` (19:36:16 MEZ) meldete die alte Datenbank `cfs-zockt-db` weiterhin als `available`; ein direkter Dump oder SQL-Abruf wurde dabei nicht durchgeführt. Vorhandene Restore-/Backupnachweise bleiben die zuletzt bestätigte Sicherung.
- Noch offen: GitHub-Push/PR/CI/Merge/Staging-Deployment für diese kleine Windows-Testkorrektur; authentifizierte Online-Abnahme; tatsächliche Zielhosts der Render-`DATABASE_URL`-Werte (die verfügbare Render-Leseansicht gibt diese Geheimniswerte nicht aus); verbleibende geräte- und anbietergebundene Prüfungen. Keine Migrationen 037–039 angewendet, keine Produktion oder Provider verändert.

### Nachtrag: PR #134 und Staging-Nachprüfung – 09.12.2026

- PR [#134](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/134) wurde nach erfolgreichem GitHub-Workflow `Website checks` Run `798` gemergt. Merge-Commit: `fadaa78e3ccdce76f74dc514d2d4006d55e23802`. Der vollständige Workflow bestand einschließlich `npm run check`, PostgreSQL-18-Recovery/Backup/Restore, Website-Studio-Veröffentlichung und Medienisolation, synthetischem Migrationsrehearsal, authentifizierter Browsermatrix und Lighthouse.
- Tatsächliche CI-Messung: Browsermatrix 432/432; Lighthouse Desktop Performance 96, Accessibility/Best Practices/SEO je 100, LCP 1.060,5 ms, CLS 0; Mobile Performance 100, Accessibility/Best Practices/SEO je 100, LCP 1.064,9 ms, CLS 0. Das synthetische CI-Rehearsal prüfte die Entwürfe 037–039 auf einer isolierten PostgreSQL-18-Datenbank. Es registrierte sie nicht in der Laufzeit und veränderte keine Produktions- oder Staging-Datenbank.
- Render-Staging-Deployment `dep-dccq4tbl550s739q17p0` ist `LIVE` auf Merge-Commit `fadaa78e3ccdce76f74dc514d2d4006d55e23802`. Read-only HTTPS-GETs gegen `/api/health` und `/api/ready` ergaben `healthy`, `ready` und `checks.database.connected=true`. Dies ersetzt keine vollständige authentifizierte Online-Browserabnahme.
- Die geplante Render-Ablaufzeit der alten Datenbank ist verstrichen; ein späterer Render-Metadatenabruf meldete dennoch `available`. Daraus wurde weder fortdauernde Verfügbarkeit garantiert noch ein direkter Dump-/SQL-Zugriff behauptet. Tatsächliche Render-`DATABASE_URL`-Zielhosts bleiben BLOCKED, da die verfügbare Leseschnittstelle nur Variablennamen ohne geheime Verbindungswerte liefert.
- Keine Produktionsänderung, kein Provideraufruf, keine Migrationregistrierung und keine Anwendung von 037–039. Die 037–039 bleiben unregistriert; Migration 026 bleibt Produktionsfreigabeblocker.

### Nachtrag: Admin-Beta-Inbox und Fortsetzung Generalauftrag 81–100 – 09.12.2026

- Ausgangspunkt der separaten Temp-Klonkopie geprüft: Repository `cstaudy/CFS-zockt-Website-Neu`, Branch `security/staging-neon-tls-20261125`, HEAD `e520aba58e0351657f6639f9cba7cbdabf4c6da1`, anfangs sauber. Die ursprüngliche Arbeitskopie mit 265 Statuszeilen wurde nicht verwendet oder verändert.
- Tatsächlicher Admin-Center-Fehler behoben: `/api/admin/creator-suite/beta-center` lieferte bisher Cohorts/Release-Daten, aber keine Beta-Feedbackliste, obwohl die Admin-Oberfläche diese Daten erwartete. Moderationsspeichern zielte zudem auf einen nicht vorhandenen Endpunkt. Das Center liest nun die vorhandenen Beta-`support_reports` (Schema aus Migration 017), normalisiert gespeicherte Stati und Kennzahlen für die UI und verwendet beim Speichern den bestehenden step-up-geschützten `/api/admin/owner-beta/feedback/:id`-Endpunkt. Status `fixed`/`closed` wird verlustfrei auf Datenbankstatus `resolved`/`rejected` abgebildet. Unverfügbare Sessions und Handbuchnachweise werden ausdrücklich als nicht angebunden angezeigt; es werden keine Nachweise oder Zahlen erfunden.
- `scripts/test-authenticated-browser.mjs` erweitert den vorhandenen isolierten, authentifizierten Browser-/DB-Lauf um einen synthetischen Creator-Report, Admin-Abruf, geschützte Moderation und erneutes Lesen von Status/Notiz aus der Datenbank. Dieser neue DB-End-to-End-Pfad wurde hier noch nicht ausgeführt: in dieser Umgebung ist `DATABASE_URL` nicht gesetzt. Kein unbekanntes Konto oder Datenbankziel verwendet.
- Geänderte Implementierung: `src/admin-beta.js`, `server.js`, `assets/js/admin-creators.js`. Prüfungen: Node-Syntax aller betroffenen Laufzeit-/Testskripte PASS; `scripts/test-admin-operations.mjs` PASS; `scripts/test-admin-control-center.mjs` PASS; vollständiges `npm.cmd run check` PASS, einschließlich 54 Seiten-Asset-Prüfung, Migrations-Entwurfsprüfsummen 037–039, vorhandener Sicherheits-/Modulverträge und PowerShell 5.1 (13 Skripte). Diese Vertrags-/Unit-Regressionssuite ist kein Ersatz für den noch nicht gelaufenen DB-End-to-End-Test.
- Funktionsgrenzen/Staging-Schema: Beta-Feedbackmoderation verwendet vorhandene Tabellen und ist unabhängig von 037–039. Migration 037 bleibt Facebook-Read-Model, 038 Planner/Analytics/Preflight/Shop-Erweiterungen, 039 Website-Studio. Die zuvor dokumentierte isolierte PG18-Rehearsal und SHA-256-/Reihenfolgeprüfung bleiben der Testnachweis für den Entwurfssatz; in der bereitgestellten Staging-Laufzeit gilt weiterhin Ledger 36/36. Keine Neon-Zielverbindung, keine Live-Sicherung und kein Restore wurden in diesem Lauf erneut verifiziert. Daher keine neue Schemafreigabe und keine Anwendung.
- Noch zu verifizieren: die neue authentifizierte DB-/Browser-Regression auf einer ausdrücklich lokalen isolierten PG18-Instanz; Zielhost/Branch und aktueller Backup-/Restorebeleg für genau Neon-Staging; GitHub-Branchschutz/CI und anschließende Staging-Auslieferung. `DATABASE_URL` war in der Klonumgebung nicht gesetzt. Keine Migration, externe Datenbankmutation, Provideraktion, Zahlung oder Produktionsänderung.
- Modulstatus für diese Fortsetzung: Admin-Beta-Inbox korrigiert und Vertrags-/Gesamtregression PASS; Admin-Sessions/Handbuch bleiben mangels Backend-Datenquelle nicht implementiert und werden jetzt ehrlich gekennzeichnet. Website-Studio-Persistenz sowie 037/038-Funktionen bleiben auf Staging ledgerabhängig, bis die separate Schemafreigabe erteilt und angewandt ist. Creator-Werkzeuge/Launcher/Plattformen behalten die vorherigen CI-Nachweise; geräte-/providergebundene Abläufe sind weiterhin persönlich zu konfigurieren und online zu verifizieren. Shops bleiben ohne Commerce/Billing-Aktivierung.
- Git/Release: noch kein Commit, Push, PR, CI-Lauf für diese Korrektur, Merge oder Deployment. Geändert sind die Implementierung, zwei gezielte Tests und dieser zentrale Bericht; keine Migrationen oder Nutzerdaten geändert.

### Nachtrag: Beta-Prioritäten und ehrliche Sessionnachweise – 09.12.2026

- Ausgangspunkt: PR #136 gemergt, CI 800 PASS, Render-Staging-Deployment `dep-dccr84qfngtc73f78pl0` LIVE auf `d4fed2e486d9e0ae09b5ca8143d54cf4bab2f730`.
- `src/admin-beta.js`: Die Admin-Feedbackabfrage liefert die gespeicherte Priorität mit; ungültige Feedback-IDs und Moderationsstatus werden mit HTTP 400 abgelehnt, statt den bisherigen Status zu überschreiben. Nicht erfasste Kohorten-Sessions werden als null (unbekannt) statt als 0 gemeldet.
- `assets/js/admin-creators.js`: Fehlende Session- und Creator-Nachweise als Gedankenstrich, nicht angebundenes Handbuch ausdrücklich gekennzeichnet. Keine fiktiven Nachweise oder Änderungen an der Freigabelogik.
- `scripts/test-authenticated-browser.mjs`: tatsächlicher synthetischer kritischer Beta-Report, Priorität/Kennzahl und Status/Notiz nach abgelehntem Moderationsversuch prüfen; `scripts/test-admin-operations.mjs`: Anzeigevertrag ergänzt. Neuer CI-Nachweis noch ausstehend.
- Neon-Staging: sämtliche 36 Ledger-SHA-256-Prüfsummen und drei Entwurfsprüfsummen auf dem Ausgangscommit per lesendem Vergleich PASS; 037–039 weiterhin unregistriert. Tatsächlicher Render-Zielhost und aktueller Restore des exakten Staging-Ziels noch nicht bestätigt. Keine Anwendung von Migrationen, keine Produktionsänderung.
- PR #137 wurde nach vollständigem GitHub-Workflow `Website checks` Run 801 (SUCCESS) gemergt. Merge-Commit `a83b5fb4ff978ace3d6be534c612b22aea8e6a06`; Render-Deployment `dep-dccs043l550s73a06vg0` ist LIVE auf demselben Commit. Read-only HTTPS-Prüfung nach dem Deployment: `/api/health` HTTP 200 `healthy`; `/api/ready` HTTP 200 `ready`; Datenbank konfiguriert und verbunden. Kein produktiver Endpunkt geprüft.
- PR #137 vervollständigt die Feedbacksicherheit aus PR #136: gespeicherte Priorität wird in der Admin-Inbox angezeigt; unbekannte Session-/Creator-Zahlen und Cohort-Sessionanzahl bleiben `null` und erscheinen als „–“; ungültige Feedback-UUIDs oder Moderationsstati werden mit HTTP 400 abgelehnt und überschreiben keine vorhandenen Notizen/Stati.
- Die Erweiterung des authentifizierten synthetischen Testlaufs prüft kritische Priorität/Kennzahl, persistierte Moderation sowie unveränderte Daten nach ungültigem Status. CI 801 bestand vollständig einschließlich PostgreSQL-18-, isoliertem Restore-/Migrations-Rehearsal, authentifizierter Browsermatrix und Lighthouse. Gemeldeter CI-Lighthouse-Lauf blieb Desktop 96, Mobile 100; LCP rund 1,06 s, CLS 0; Accessibility/Best Practices/SEO je 100.
- Bestandsprüfung für Sessions/Handbuch: Migration 031 speichert nur Cohorts und Mitgliedschaften; Migration 001 enthält ein generisches Audit-Event-Log, aber weder strukturierte Sessionfelder noch Testschritte/Ergebnisse. Migration 017 speichert Support-Reports, nicht Session- oder Handbuchdaten. Im Bestand gibt es keinen Creator-Schreibpfad für solche Nachweise. Diese Bereiche bleiben deshalb fachlich BLOCKED, bis eine getrennt freigegebene, strukturierte Datenquelle und ihr Creator-Eingabefluss vorbereitet sind; Audit-Metadaten werden nicht als fachliche Sessiondaten umgedeutet.
- Im neuen Arbeitslauf wurden keine 037–039-Prüfsummen wiederholt. CI führte die bestehende isolierte Rehearsal aus; Neon-Staging-Migrationen wurden nicht registriert oder angewandt. Render zeigt `DATABASE_URL` als gesetzte Variablenbezeichnung, aber der Zielhostwert ist in der Lese-API nicht verfügbar; deshalb ist die Zuordnung zu einem konkreten Neon-Branch weiterhin unbestätigt und es liegt hier kein neuer Backup-/Restore-Nachweis des exakten Ziels vor.
- Aktuelle Fortsetzung: Staging-Branch `security/staging-neon-tls-20261125` steht lokal und remote sauber auf `a83b5fb4ff978ace3d6be534c612b22aea8e6a06`. Ursprüngliche Arbeitskopie mit 265 Statuszeilen blieb unberührt. Keine Produktion, Zahlungen, kostenpflichtigen Ressourcen, Discord-OAuth- oder Provideraktionen verändert.

### Nachtrag: Geschlossene Beta – tatsächlicher Feedback-Eingabefluss und Owner-Inbox – 09.12.2026

- Ausgangspunkt: PR #137 und #138 gemergt, CI 801/802 PASS. GitHub-Staging `0b1c678546a2f177b9cf028068ab0bc16a4f7cf8`, Render LIVE `a83b5fb4ff978ace3d6be534c612b22aea8e6a06` (`dep-dccs043l550s73a06vg0`); dazwischen ausschließlich Berichtsnachtrag, kein zusätzliches Deployment notwendig.
- `assets/js/cfs-r77-beta-feedback.js`: Das separate Creator-Formular sendet den tatsächlichen Backend-Vertrag (`subject`, `message`, `priority`); Art, Bereich und freiwillig angegebener Teststand werden nachvollziehbar als Text in der Meldung erhalten. Eigene Meldungen und die ältere Owner-Inbox werden aus den tatsächlichen Report-Feldern gerendert; `resolved/rejected` und `fixed/closed` werden passend abgebildet. Keine vorgetäuschte Metadatenstruktur oder nicht implementierte Konfliktprüfung. Die Inbox-Zahlen beziehen sich auf die zuletzt geladenen Reports. `pages/admin.html` und `pages/beta-feedback.html`: Cache-Version aktualisiert; kein erfundener vorausgefüllter Teststand.
- `src/admin-beta.js`: Der bestehende, als geschlossene Beta bezeichnete Endpunkt prüft jetzt bei GET/POST aktive Mitgliedschaft in einer aktiven Kohorte innerhalb ihrer optionalen Zeitgrenzen; nicht berechtigte Konten erhalten 403. Creator-Historie enthält die tatsächliche Priorität, aber keine als intern bezeichneten Admin-Notizen. Keine neue Tabelle, keine Provideraktion.
- `scripts/test-authenticated-browser.mjs`: echter synthetischer Browser-Formularablauf, DB-Persistenz, Reload, Priorität, Schutz interner Notizen sowie Abweisung unberechtigter und widerrufener Mitgliedschaften ergänzt; `scripts/test-admin-operations.mjs`: Vertragsprüfungen. Neuer CI-Nachweis noch ausstehend; keine Freigabe vor vollständigem PASS. Owner-Altoberfläche noch separat persönlich abnehmen; kein Nachweis einer optimistischen Nebenläufigkeitskontrolle.
- Strukturierte Beta-Sessions/Handbuch bleiben separat schemaabhängig; die lokale Acceptance-Seite `pages/beta-acceptance.html` mit `assets/js/page-beta-acceptance-v32057.js` und Testkatalog ist ein vorhandener lokaler Eingabefluss, aber noch keine fachlich persistente, konto- und kohortenbezogene Datenquelle. Migrationen 037–039 bleiben unregistriert; keine Produktions- oder echten Datenbankänderungen.

### Nachtrag: PR #139 und persistente Beta-Sessions – 10.12.2026

- PR #139 (`df65ec1f3c7f2a0e0d998fed5349d11200220592`) wurde nach GitHub-Actions-Lauf 803 SUCCESS gemergt. Merge-Commit `509181f853ce20f1c7c07af9fe9b6e6ce53d3dfb`; Render-Staging-Deployment `dep-dcd6bt7b9u1s738nqb4g` LIVE auf diesem Merge-Commit. Lesende Online-Prüfung: `/api/health` HTTP 200 healthy, `/api/ready` HTTP 200 ready, Datenbank verbunden. Keine Produktions- oder Provideraktion.
- Auf dem sauberen Folgebranch `feat/beta-acceptance-persistence-040-20261210`, Basis `509181f853ce20f1c7c07af9fe9b6e6ce53d3dfb`, ist eine konten- und kohortenbezogene Beta-Session-Funktion vorbereitet. Beta-Tester können ausdrücklich eine neue Server-Session aus dem angezeigten lokalen Stand starten, Schritte/Status/Nachweise/Kommentare/Umgebung/Version speichern, Session erneut öffnen, abschließen und ausdrücklich wieder öffnen. Optimistische Revisionsprüfung weist veraltete Änderungen ab; aktive Mitgliedschaft wird innerhalb einer gesperrten Transaktion beim Start und beim Schreiben erneut geprüft. Creator lesen nur eigene Sessions; Admin-Übersicht und Detailansicht zeigen reale Testzahlen, Schrittnachweise und Kommentare.
- Die vorhandene LocalStorage-Matrix und der JSON-Export bleiben verfügbar. Es gibt keine automatische Übertragung oder Löschung. Beim expliziten Öffnen einer Server-Session wird der vorherige Browserstand unter einem separaten LocalStorage-Schlüssel archiviert. Kein bestehender lokaler Stand wurde für diese Entwicklung migriert.
- Additiver Entwurf `docs/operations/BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql`: zwei Tabellen (Sessionkopf und Testschritte), Fremdschlüssel mit Kohortenmitgliedschaft, Status-/Skip-/Längenconstraints, Revisions- und Wiederöffnungszähler sowie Account-/Kohorten-/Statusindizes. SHA-256: `93BC9CC69067CAC0F098C23377B2CE11DCAC3AB2AC83EE9D94F82D8A3BBF5837`. Der Entwurf ist nicht in `src/migrations.js` eingetragen und wurde nicht auf Neon oder Render angewandt.
- Automatisierte Abnahme ergänzt: API-Authentifizierung, Nichtmitgliedschaft, Kontotrennung, Speichern/Wiederöffnen/Abschließen, Revisionskonflikt, Admin-Kennzahlen und Detailansicht; echter Browserablauf prüft außerdem explizites Erstellen, Reload, Wiederöffnen und Erhalt des vorherigen LocalStorage-Stands. Der Wrapper wendet den Entwurf ausschließlich auf seine eigens angelegte Testdatenbank an; das reguläre Ledger muss 36 Einträge behalten.
- Lokale Nachweise: vollständiges `npm.cmd run check` PASS nach der Implementierung; Beta-Session-Vertragsprüfung PASS; JavaScript-Syntaxprüfungen PASS; `git diff --check` PASS mit Windows-CRLF-Behandlung. Isolierter PostgreSQL-18-Lauf lokal BLOCKED: Port 64549 antwortete nicht; auf Port 5432 wurde das ausschließlich bekannte CI-Testkonto mit PostgreSQL-Authentifizierungsfehler abgewiesen, bevor eine Datenbankverbindung oder Änderung erfolgte. Neue PostgreSQL-18-Rehearsal und authentifizierter Browserablauf sind verpflichtende Schritte im GitHub-CI-Workflow; bis zu deren tatsächlichem PASS gibt es keinen Merge.
- Status dieses Nachtrags: Implementierung lokal, Commit/Push/PR/CI/Merge/Deployment für den Beta-Session-Branch noch ausstehend. Die Staging-Datenbank bleibt auf Ledger 36/36; Migration 040 ist nicht freigegeben. Keine Produktionsänderungen, Zahlungen, kostenpflichtigen Ressourcen oder Discord-OAuth-Änderungen.

### Nachtrag: PR #140 CI-Korrektur - 10.12.2026

- GitHub Actions Lauf 805 auf Commit 6886cbe2849e4026de3a67aa385232f8edab6bc4: Migration-040-Isolationsrehearsal PASS, reguläres Ledger blieb 36 Einträge; der authentifizierte Browserlauf scheiterte ausschließlich an einer veralteten Testassertion: Die Admin-Detailantwort enthält vier Testschritte plus den expliziten allgemeinen Kommentar (Ist 5, Test erwartete 4).
- Korrektur im Browsertest: Admin-Detail wird einmal geladen und prüft jetzt fünf Einträge sowie den ersten Eintrag `overall-comment`. Keine Änderung an der Session-Implementierung oder Berechtigungslogik.
- Nachweis der Korrektur: `node --check scripts/test-authenticated-browser.mjs` und Beta-Session-Vertragsprüfung PASS; vollständiges `npm.cmd run check` PASS. Die korrigierte PostgreSQL-/Browsermatrix benötigt den nächsten GitHub-CI-Lauf; Merge und Staging-Auslieferung bleiben bis zu dessen vollständigem PASS offen.
- Migration 040 bleibt unregistrierter Entwurf. Keine Änderung an Neon, Render-Datenbank oder Produktionssystemen.
### Nachtrag: Beta-Center-Laufzeitfehler in PR #140 - 10.12.2026

- GitHub CI 807/808 deckte neben der inzwischen korrigierten Schrittanzahl einen echten Fehler auf: Admin-Beta-Center antwortete mit HTTP 503. Der kontrollierte Diagnoseauszug enthielt nur Fehlerklasse und zeigte `ReferenceError`.
- Ursache: `src/admin-beta.js` rief `adminBetaTestSessions` in Release-/Adminprojektionen auf, importierte den Export aus `src/beta-test-sessions.js` jedoch nicht. Import ergänzt; diagnostische Serverprotokollierung entfernt. Keine Berechtigungs-, Schema- oder Datenänderung.
- Lokale gezielte Prüfung nach Korrektur: `node --check` für beide geänderten JavaScript-Dateien, `test-admin-operations.mjs`, `test-beta-session-contract.mjs` und `git diff --check`: PASS. Der neue vollständige GitHub-Lauf steht noch aus; Merge erst nach vollständigem CI-PASS.
- Migration 040 bleibt unregistriert und nicht angewandt; Staging-/Produktionsdatenbanken unverändert.
- GitHub CI 809 zeigte nach erfolgreichem Admin-API-Aufruf (HTTP 200, zwei synthetische Sessions), dass die Browserprüfung `innerText` eines standardmäßig geschlossenen `<details id="adminBetaPanel">` las. Die Oberfläche war korrekt eingeklappt; der Test öffnete den Bereich bisher nicht.
- Browserablauf korrigiert: vor der sichtbaren Zusammenfassungsprüfung wird jetzt der Beta-Panel-Summary-Button angeklickt. Das prüft den realen Bedienweg und erhält die echte UI-Anforderung. Korrigierter Voll-CI-Lauf steht aus.
- GitHub CI 811 bestätigte die Admin-Beta-Session-Zusammenfassung im sichtbaren Browser nach Öffnen des Beta-Bereichs. Anschließend fand der Lauf einen Testtreiberfehler: `browserClick` setzte den rohen CSS-Selektor zusätzlich in einen JavaScript-String; die Session-ID-Attributauswahl enthielt Anführungszeichen und erzeugte SyntaxError.
- `browserClick` serialisiert den Selektor jetzt einmal als JavaScript-Wert und verwendet ihn auch in der Fehlermeldung. Damit bleiben beliebige zulässige Attributselektoren syntaktisch sicher. Vollständiger CI-Lauf 812 ausstehend.

### Nachtrag: Beta-Sessions, PR #140 und paginierte Sessionliste - 10.12.2026

- PR #140 wurde mit vollstaendigem GitHub-CI-Lauf 812 gemergt: `75549232ae744375614ddfd523f45a5129b2651e`. Persistente Beta-Sessions, Konto-/Kohortenberechtigungen, Admin-Auswertung und Wiedereroeffnen wurden im isolierten PostgreSQL-18- und authentifizierten Browserlauf geprueft. Browsermatrix 432/432; vorhandene lokale Sessiondaten bleiben unveraendert und werden nicht automatisch importiert.
- CI 812: `npm run check` PASS; isolierter Entwurf-040-Rehearsal PASS bei unveraendertem regulaeren Ledger 36; Browser UI fuer Speichern, Reload, Wiedereroeffnen, Abschluss und Admin-Detail PASS. Synthetische Lighthouse-Messung: Desktop 96, Mobile 100; LCP 1.058/1.060 ms; CLS 0; Accessibility, Best Practices und SEO je 100. Diese Werte beziehen sich auf den lokalen CI-Testserver.
- Render-Staging-Deployment `dep-dcd81bs0916s73bn68ig` wurde LIVE auf dem Merge-SHA bestaetigt. Danach lieferten `/api/health` HTTP 200 `healthy` und `/api/ready` HTTP 200 `ready`, Datenbank verbunden. Nicht authentifizierte Creator- und Admin-Beta-Session-Endpunkte lieferten HTTP 401. Keine persistenten Schemaaenderungen auf Neon; Migration 040 blieb unregistriert.
- Neue konkrete Luecke: Konten mit mehr als 50 Beta-Sessions konnten aeltere gespeicherte Sessions nicht mehr in der Liste erreichen. Auf Folgebranch `feat/beta-session-pagination-20261210` wurde eine begrenzte Schluesselcursor-API (50 je Seite), Eingabevalidierung, Cursor-Navigation und die Schaltflaeche `Aeltere Sessions laden` ergaenzt. Lokale Vertrags-/Cursorpruefung und `npm.cmd run check` sind PASS.
- Der gezielte authentifizierte Datenbank-/Browserlauf fuer 51+ Sessions wurde um Seitenwechsel ohne Duplikate, ungueltigen Cursor, Kontotrennung und tatsaechliches Nachladen im Browser erweitert. Er wurde in dieser Klonumgebung noch nicht ausgefuehrt: `DATABASE_URL`, `CFS_CI_DATABASE_ACCEPTANCE`, `CFS_BROWSER_ACCEPTANCE` und `BETA_SESSION_SCHEMA_TEST_DATABASE_URL` sind nicht gesetzt. Der vollstaendige CI-Lauf auf dem Folge-PR ist der naechste erforderliche Laufzeitnachweis; kein Browser-PASS wird vorweggenommen.
- Migration 040 bleibt ausschliesslich ein additiver, nicht registrierter Entwurf. Keine Staging-/Produktionsdatenbank wurde veraendert. PR/CI/Merge/Deployment fuer die neue Pagination stehen aus.

### Nachtrag: PR #141 und Admin-Beta-Session-Paginierung - 10.12.2026

- Korrektur des vorigen Nachtrags: PR #141 ist nicht mehr offen. GitHub CI 813 ist vollstaendig SUCCESS; PR #141 wurde in den freigegebenen Staging-Branch gemergt. Merge-Commit `793894d1d800d3fa16e71adf34f51fcac2610ce4`.
- Render-Staging-Service `cfs-zockt-staging` (Branch `security/staging-neon-tls-20261125`) deployte Commit `793894d1d800d3fa16e71adf34f51fcac2610ce4` mit Deployment `dep-dcd8csbm8hqs7385icb0`, Status LIVE. Online-GET: `/api/health` HTTP 200 `healthy`, `/api/ready` HTTP 200 `ready`, beide mit dem aktuellen Commit; Beta-Acceptance-HTML HTTP 200 mit Paginierungsschaltflaeche und Cache-Version 041. Nicht authentifizierte Creator- und Admin-Session-APIs antworteten HTTP 401. Keine Schreib- oder Provideraktion durch diese Pruefungen.
- Naechste konkrete Luecke: Das Admin-Sessionlisting war auf 200 Eintraege begrenzt. Auf Folgebranch `feat/admin-beta-session-pagination-20261210` wurde die Admin-API auf 50 Eintraege pro Seite mit Cursor erweitert; Kennzahlen und Kohortenauswertung bleiben Gesamtwerte. Die Admin-Oberflaeche erhaelt einen expliziten Button zum Nachladen aelterer Sessions.
- Authentifizierter CI-Browsertest erweitert den isolierten Testbestand auf 102 Sessions und prueft fuer Creator- und Adminlisten drei Seiten, vollstaendige Abdeckung ohne Duplikate, ungueltige Cursor, Kontoabschottung sowie sichtbares Admin-Nachladen. Lokale Syntax-, Beta-Vertrags-, Admin-Operations-, Asset- und diff-Pruefungen PASS; vollstaendiges `npm.cmd run check` PASS. Isolierter DB-/Browserlauf fuer diese Admin-Aenderung ist noch nicht erfolgt; GitHub-CI/PR steht aus.
- Migration 040 bleibt unregistriert und unangewandt. Keine produktive oder Neon-Staging-Schemamutation.
- GitHub CI 814 erreichte alle PostgreSQL-18-, Migrationsrehearsal-, Backup/Restore- und Vorstufen PASS. Die authentifizierte Browserstufe scheiterte nur an der neuen Testannahme zur Seitenzahl nach dem zusaetzlichen Anlegen einer Session: Der gespeicherte aelteste Fixtureeintrag lag dadurch auf Seite 3. Die UI hatte Seite 2 geladen; Testannahme korrigiert, sodass Seite 2 und 3 explizit geprueft werden. Kein API-/Produktfehler aus diesem Lauf abgeleitet; vollstaendiger CI-Neulauf ist erforderlich.
- Abschlusskorrektur nach CI 815: Die Cursor-Paginierung der Creator- und Adminlisten bestand im vollstaendigen authentifizierten Browserlauf auf 102 isolierten Sessions. Alle drei API-Seiten deckten den Testbestand ohne Duplikate ab; Adminkennzahlen blieben globale Aggregate; aelteste Creator- und Adminsessions waren nach Nachladen erreichbar. Browsermatrix 432/432; PostgreSQL-18-, Draft-040-, 037-039-, Backup/Restore-, Website-Studio- und Lighthouse-Stufen PASS. Lighthouse lokaler CI-Testserver: Desktop 96, Mobile 100; LCP 1.069/1.066 ms; CLS 0; Accessibility/Best Practices/SEO je 100.
- PR #142 nach CI 815 SUCCESS gemergt: `30ac6bb4e5eaf42877262d73e82d018ab909ceb2`. Render-Deployment `dep-dcd8qagu01pc738pe2tg` LIVE. Online-GET mit aktuellem Commit: Health 200 healthy, Readiness 200 ready, Admin-Creator-Seite 200 mit Version 14.17.4 und Load-More-Control; anonyme Beta-Session-APIs 401.
- Keine echte Schemaanwendung: Migration 040 blieb unregistriert; Ledger-/Neon-/Produktionsdatenbanken unveraendert. Keine Provideraktionen oder Zahlungen.

### Nachtrag: Gemeinsame Schemafreigabe 037-040 in Vorbereitung - 10.12.2026

- Ausgangsbranch `feat/combined-schema-037-040-20261210` basiert auf dem abgeglichenen Staging-Merge `30ac6bb4e5eaf42877262d73e82d018ab909ceb2`. Der vorhandene PR-142-Berichtsnachtrag wurde erhalten und in denselben technischen Arbeitsstand aufgenommen.
- Das kombinierte isolierte Rehearsal verwendet den regulären `applyMigrations`-Runner mit bestehendem Runtime-Manifest 001-036 und einer nur im Testprozess erweiterten Kandidatenliste 037-040. `src/migrations.js` und reguläre Dateien `migrations/037.sql` bis `migrations/040.sql` bleiben unverändert/nicht vorhanden.
- Gemeinsame Reihenfolge: 037 Facebook-Read-Model; 038 Creator Planner, Analytics, Preflight und Shop-Visuals; 039 Website-Studio-Seiten/Versionen/Design/Navigation/Vorlagen/Komponenten/Medien/Audit; 040 persistente Beta-Sessions und Testschritte. Erwartete neue Tabellen: 18. Alle Tabellen-/FK-Abhängigkeiten bleiben auf vorherige Tabellen und Konten gerichtet.
- Beta-Session-Entwurf 040 verbessert: der Datenbanktrigger verlangt beim Start eine aktive Mitgliedschaft; historische Sessions und Nachweise überstehen Widerruf bzw. Entfernung der Mitgliedschaft. Eine Kohorte mit Sessions ist gegen Löschung gesperrt; ausdrückliche Kontolöschung kaskadiert die persönlichen Sessiondaten und Schritte. Dieser Entwurf ist weiterhin nicht registriert oder dauerhaft angewandt.
- Kanonischer SHA-256 des geänderten Drafts `BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql`: `8010DB002F24EE021F68067E1A08AD031CFBC91CAC76D7F25D42D9808891BC2F`. Die drei vorhandenen 037-039-Prüfsummen werden im Vorbereitungstest LF-normalisiert gegen das bestehende Manifest geprüft; die bestätigten Werte sind nicht manuell geändert.
- Gemeinsamer Test umfasst: PostgreSQL 18, Backup/Restore auf einer separaten Wegwerfkopie, Ledger 36 -> 40, Prüfsummen, 18 Tabellen, Baseline-Datenfingerprints, zweiter Runnerlauf als No-op, DDL-Rollback bei künstlichem Fehler, Creator-Projekt-/Medienübergabe, Website-Studio-Version, Beta-Sitzung, Nachweiserhalt, Kohorten-Löschsperre, Kontolöschung und verifizierte Entfernung der Testdatenbanken. Eigene CI-Stufe hinzugefügt.
- Lokal: `npm.cmd run check` PASS; Beta-Vertrags-/Migrationsrunner-Tests PASS; Skript-Syntax und `git diff --check` PASS. Die lokale PostgreSQL-Instanz auf 127.0.0.1:5432 lauscht, aber der isolierte Klon besitzt weder freigegebene lokale Zugangsdaten noch eine PostgreSQL-Passdatei; der echte Datenbanklauf wird daher der frischen PostgreSQL-18-CI-Stufe überlassen. Noch kein CI-, PR-, Merge- oder Deployment-Ergebnis vorweggenommen.
- Keine Anwendung der Kandidatenmigrationen auf Neon, Render, Produktion oder eine dauerhafte lokale Datenbank. Keine Provideraktion, Zahlung oder externe Veröffentlichung.

### Aktualisierung: gemeinsamer Schema-Rehearsal 037–040 und Audio Studio – 10.12.2026

Dieser Nachtrag ergänzt die historischen Zwischenstände. Die folgenden
Ergebnisse gelten für den späteren Arbeitsstand und ersetzen keine externen
Freigaben.

#### Schemaentwürfe 037–040

- PR #143 ist gemergt. Merge-Commit `56369b46b8d5eea7ee91092ea7d0f1e02cd21850`.
  GitHub Actions-Lauf 818: `SUCCESS`. Render-Staging-Deployment
  `dep-dcdae9mtlv9c73b6vrg0`: `LIVE`, Commit stimmt mit dem Merge überein.
- PostgreSQL-18-CI hat den regulären Runner erst mit dem bestehenden Ledger
  001–036 und danach mit einer ausschließlich für den isolierten Test
  erweiterten Kandidatenliste ausgeführt. Die Entwürfe wurden dabei nicht in
  `src/migrations.js`, den regulären `migrations/`-Laufzeitpfad oder ein
  dauerhaftes Datenbank-Ledger aufgenommen.
- Reihenfolge und kanonische SHA-256-Prüfsummen der SQL-Entwürfe:

  | Reihenfolge | Vorgesehene Migration | SQL-Entwurf | SHA-256 |
  |---:|---|---|---|
  | 1 | `037_facebook_read_model.sql` | `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` | `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623` |
  | 2 | `038_creator_planner_analytics_preflight_shop.sql` | `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` | `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45` |
  | 3 | `039_website_studio.sql` | `WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql` | `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA` |
  | 4 | `040_beta_test_sessions.sql` | `BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql` | `8010DB002F24EE021F68067E1A08AD031CFBC91CAC76D7F25D42D9808891BC2F` |

- Gemeinsamer Lauf: Ledger 36 → 40 in einer wegwerfbaren PostgreSQL-18-Testkopie;
  Backup und Restore, alle 18 neuen Tabellen, unveränderte Fingerprints des
  Ausgangsbestands, erneuter Runnerlauf ohne Änderungen, künstlicher
  Migrationsfehler mit Rollback und kontrollierte Testdatenbank-Entfernung:
  PASS. Der synthetische Creator-/Medien-/Website-Studio-/Beta-Fluss bestand.
- Löschschutz: Entfernung einer Kohortenmitgliedschaft erhält gespeicherte
  Sessions und Nachweise; eine Kohorte mit Sessions kann nicht gelöscht werden;
  die ausdrückliche Kontolöschung entfernt die zugehörigen Kontodaten. Die
  Entwürfe enthalten zusammen 18 neue Tabellen. CI ist der tatsächliche
  PostgreSQL-Laufnachweis; der lokale PostgreSQL-Port `127.0.0.1:5432` lehnte
  die verfügbaren Zugangsdaten ohne Passwort ab, daher wurde dort kein
  Datenbanktest behauptet.
- Neon-Staging, Produktion und jede dauerhafte Datenbank blieben unberührt.
  Migrationen 037–040 bleiben unregistriert. Erforderlich vor einer Anwendung:
  ausdrückliche konkrete Schemafreigabe, Backup des exakt bestätigten Ziels mit
  isoliertem Restore, Prüfung von Ledger 001–036 und Checksummen unmittelbar
  vorab sowie Klärung von Migration 026. Keine Produktionsfreigabe.
- Online-HTTP/Readiness für das neue Deployment ließ sich in dieser verwalteten
  Netzwerkumgebung nicht direkt verifizieren. `LIVE` bezeichnet den von Render
  gemeldeten Deploymentstatus und ist kein eigener HTTP-Health-Nachweis.

#### Neue, unabhängige Audio-Studio-Funktion

- Auf dem sauberen Temp-Klon, basierend auf dem oben genannten Staging-Merge,
  wurde ein lokaler 4-Spur-Dateimixdown ergänzt: Stimme, Spielton, Musik und
  Soundboard; je Spur Gain, Panorama und Stummschaltung; Master-Pegel,
  −1-dBFS-Spitzenbegrenzung, Wiedergabe/Stopp und Stereo-PCM-WAV-Export.
- Dateien werden im Browser dekodiert und verarbeitet. Die Implementierung
  fordert weder Mikrofon- noch Systemaudiozugriff an, sendet keine Datei an den
  Server und speichert keinen Mix in einem Konto. Maximal vier Mono-/Stereo-
  Spuren, 20 MB je Datei, 30 Sekunden, Ausgabe 48 kHz/16 Bit; längere oder
  ungültige Audiodateien werden abgewiesen. Der separate Launcher-Live-Mixer
  bleibt als geplant ausgewiesen.
- `npm run test:audio-mixer`: PASS in lokalem Chromium. Der Test lud echte
  synthetische WAV-Dateibytes über das tatsächliche Audio-Studio-Markup,
  dekodierte sie, bediente Panorama, spielte und stoppte die Vorschau, lud das
  erzeugte WAV herunter und prüfte RIFF/WAVE, Stereo, 48 kHz und 16 Bit. Es
  wurden keine HTTP-Anfragen gesendet. Desktop-, Tablet- und Smartphonebreiten
  bestanden den Overflow-Check; axe-core meldete im Testdokument keine
  Accessibility-Verstöße. Desktop- und Smartphone-Screenshots wurden erstellt
  und visuell geprüft.
- PCM-Unit-Tests für Mono/Stereo, Panorama, Summierung, Spitzenbegrenzung,
  Resampling, WAV-Header, 30-Sekunden- und Spurgrenzen: PASS. Bestehende
  Mediathek- und Cut-Studio-Übergabeverträge: PASS. PR #144 wurde nach CI 819
  `SUCCESS` gemergt (Commit `947171a89e661db66e4cfe72327cc8cdcd53503a`) und
  auf Render-Staging als `dep-dcdb15etlv9c73b8t2ug` `LIVE` geschaltet. Ein
  direkter HTTP-Abruf von Health, Readiness und Audio-Studio-Seite war aus der
  verwalteten Sandbox nicht erreichbar; die Render-Meldung `LIVE` ist kein
  eigener HTTP-Nachweis.
- Folgeentwicklung PR #145: Der gespeicherte Mix erhält eine ausdrückliche
  Aktion zum Ablegen in der Creator-Mediathek und einen kontogebundenen
  Cut-Studio-Link. Der authentifizierte Gesamttest erzeugt eine synthetische
  WAV-Datei im isolierten Temp-Verzeichnis, lädt sie über die tatsächliche
  Audio-Studio-Oberfläche hoch, prüft den kontogebundenen Bibliothekseintrag,
  den authentifizierten Download und die Cut-Studio-Auswahl und entfernt
  anschließend die temporären Uploads. CI-Lauf 820 fand `DOM.getDocument` im
  nativen Playwright-Pfad nicht unterstützt. Der gezielte Fix verwendet im
  nativen Browser `locator().setInputFiles()` und behält den DOM-CDP-Pfad für
  Edge bei. CI-Lauf 821: `SUCCESS`, einschließlich authentifiziertem Upload,
  Download und Cut-Studio-Übergabe. PR #145 wurde mit Merge-Commit
  `a405415bc88157476d5030cdd63ca07d3c188003` gemergt; Render-Staging-Deployment
  `dep-dcdbftd6e07s73f133o0` ist `LIVE`. Ein direkter HTTPS-Health-Abruf war
  aus der verwalteten Umgebung wegen verweigerter Verbindung nicht möglich.

### Nachtrag: Cut-Studio-Renderer und Launcher-Fortschritt – 10.12.2026

- Arbeitsbasis ist der verifizierte Staging-Merge `89dfe81b0679b390a9733573d719e41b540946d0` (PR #146); der Remote-Branch zeigte bei der Prüfung denselben SHA. Änderungen liegen in `feat/cut-renderer-audio-handoff-20261210`.
- Der lokale Native Renderer übermittelt jetzt den Clip-/Gesamtfortschritt mit Prozentwerten an den Launcher. Die Oberfläche zeigt Status, Fortschrittsbalken und Abbruchaktion; während eines Exports werden konkurrierende Jobaktionen deaktiviert. Exportausgaben werden lokal mit Dateiname, Pfad, Größe, Dauer, Codecs und Abmessungen angezeigt.
- Der Launcher kann einen noch nicht gestarteten `claimed`-Export auf demselben aktiven Gerät nach erneutem Start wieder aufnehmen. Fremde Geräteclaims werden im Client herausgefiltert. Ein unterbrochener Job im Status `processing` wird absichtlich nicht automatisch erneut gestartet; dafür ist ein belastbares Lease-/Recovery-Protokoll nötig.
- Der serverseitige Jobabschluss erhält nur Dateiname und validierte Mediendaten. Lokale absolute Pfade und vollständige FFprobe-Ausgaben werden nicht übertragen. Fehlerdetails mit potenziellen lokalen Pfaden bleiben im lokalen Launcher; an den Server geht nur ein geprüfter Fehlercode.
- Tests: Root-Gesamtsuite `npm run check` PASS (Exitcode 0); Launcher-Vertrag 23/23 PASS; `launcher npm run check` 3/3 PASS; Audio→Cut-Studio-Persistenz-/Bibliotheksübergabe PASS; Creator-Studio-Verträge PASS; Claim-/Datenschutz-Vertrag PASS; `git diff --check` PASS.
- Tatsächlicher nativer Export mit der vorhandenen portablen FFmpeg-/FFprobe-Installation und synthetischer Quelldatei: zwei H.264/AAC-MP4-Dateien, je 1,52 s, 1080×1920, Größen 255.709 und 279.572 Bytes; FFprobe bestätigte jeweils Video- und Audiostream. Der Test prüfte zusätzlich die Fortschrittsphasen und bereinigte sein temporäres Verzeichnis.
- Grenzen dieses Änderungspakets: Es ergänzt Fortschritt, Abbruch, gleichgerätige Wiederaufnahme vor Verarbeitung und sichere Ergebnisübergabe. Es implementiert keine Mehrquellen-Timeline, Mehrspur-Audio-/Videomischung, Schnittübergänge, Fades oder zeitliche Synchronisation. Diese Punkte benötigen weitere konkrete Studioarbeit. Ein interaktiver Electron-Smoke-Test war in dieser Arbeitskopie nicht verfügbar, weil `launcher/node_modules/electron` fehlt; keine Abhängigkeit wurde nachinstalliert. Die persönliche Windows-/Hardwareabnahme bleibt offen.
- Keine Migration, Datenbankänderung, OBS-Schreibaktion, Veröffentlichung oder externe Provideraktion ausgeführt. Änderungen sind lokal, noch ohne Commit/Push/PR/CI/Merge/Deployment; nächster Release-Schritt ist gezielter Commit und PR auf den Staging-Branch. Online-Abnahme folgt erst nach CI und Staging-Deployment.
#### CI-Nachbesserung im selben Cut-/Launcher-Arbeitspaket – 10.12.2026

- CI 823 deckte auf, dass eine automatische Wiederaufnahme eines alten Claims den nächsten neu eingestellten Auftrag desselben Geräts verdrängen konnte. Kein Merge/Deployment erfolgte.
- Korrektur: normales „Job claimen“ beansprucht weiterhin den nächsten Queue-Auftrag. Wiederaufnahme eines bereits beanspruchten, noch nicht gestarteten Jobs erfolgt ausschließlich über die neue ausdrückliche Aktion „Eigenen offenen Job fortsetzen“ (`?resume=1`); der Server begrenzt sie auf dasselbe aktive Gerät und dessen Konto. Fremde Claims werden nicht übernommen. Die tatsächliche PostgreSQL-Integrationsprüfung in CI 823 war vor der Korrektur an dieser Verdrängung gescheitert.
- Nach Korrektur: `npm run check` PASS; Launcher-Tests 24/24 PASS, Launcher-Renderer-Checks 3/3 PASS, Claim-Datenschutzvertrag PASS und `git diff --check` PASS. Die CI-Wiederholung ist nach Aktualisierung von PR #147 erforderlich und noch nicht vorweggenommen.
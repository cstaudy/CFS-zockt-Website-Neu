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

### Generalauftrag A, Entwicklungsphase 2 – lokale Testumgebung und öffentliche Oberflächen – 12.12.2026

- Ausgangspunkt: lokaler Branch `codex/platform-design-20261212`, HEAD `39dcf5e20d153e489062a5560cbf1f9cabdc351c` (Kurzform `39dcf5e`), entsprechend dem vom Auftraggeber bestätigten CI 859 PASS. Bereits vorhandene Änderungen an TikTok-Review-/Rechtstexten sowie `work/` wurden nicht geändert, gelöscht oder gestaged.
- Getrennte Änderungslisten: eigene Dateien dieser Phase: `assets/css/cfs-brand-v198.css`, `assets/css/cfs-r14-redesign.css`, `assets/css/styles.css`, `assets/js/cfs-integration-filter.js`, `assets/js/cfs-r14-shell.js`, `assets/js/cfs-r19-workspace.js`, `assets/js/cfs-shell-v3.js`, `assets/js/cfs-ui-v18.js`, `index.html`, `pages/creator-suite.html`, `pages/integrations.html`, `scripts/run-local-website-studio-pg18.mjs`, `scripts/test-authenticated-browser.mjs`, `scripts/test-integration-filter-browser.mjs`, `scripts/test-public-design-browser.mjs` und dieser zentrale Bericht. Unberührte vorbestehende Änderungen/Dateien: `docs/operations/TIKTOK_APP_REVIEW_VIDEO_SCRIPT.md`, `pages/datenschutz.html`, `pages/nutzungsbedingungen.html`, `pages/tiktok.html`, `docs/operations/DESIGN_SYSTEM_REVIEW_2026-12-12.md` und `work/`.
- Tatsächliche öffentliche Browserprüfung mit lokal gestarteter datenbankloser Website und Playwright/axe-core: Startseite, Login, öffentliche Creator-Suite, Support und YouTube bei 390, 768, 1024 und 1440 px; insgesamt 20 Seiten-/Viewportkombinationen. Alle Antworten lagen unter HTTP 500, kein horizontaler Überlauf und keine Browserfehler. In der Creator-Suite wurden mobiler Creator-Dock und mobiler Guide-Schwebeknopf aus dem öffentlichen Inhalt gehalten; der sichtbare Header führt Emblem plus `cfs_zockt`. axe-core: null Findings in den geprüften Desktop-/Mobilansichten. Screenshots und maschinenlesbarer Bericht außerhalb des Repositories in `cfs-public-design-c54d155f-a3ef-48c6-8abb-fb0b06a9e0ef`.
- Browserfeststellungen und Korrekturen: Skip-Link erhält ein vorhandenes `main`-Ziel auch dann, wenn `main` bereits eine andere ID hatte; der sichtbare Creator-Suite-Suchbutton verwendet seinen sichtbaren Namen; der öffentliche Creator-Suite-Einstieg wird vom nur für angemeldete Creator bestimmten Mobile-Dock ausgenommen; der mobile Guide-Schwebeknopf wird auf dieser öffentlichen Wegweiserseite entfernt; der zentrale R14-Header zeigt nun die sichtbare Wortmarke `cfs_zockt` neben dem Originalemblem; der Instagram-Linkname auf der Startseite umfasst die sichtbare Beschriftung; Fußzeilentext und Datenschutzlink auf Support wurden kontrastreicher und der Link zusätzlich unterstrichen. Die erneute Browsermatrix ergab danach null axe-core Findings; der mobile Screenshot wurde visuell geprüft.
- Integration Center: In `pages/integrations.html` gibt es eine beschriftete Provider-Suche mit Live-Trefferzahl. Die Suche filtert die fünf vorhandenen TikTok-, Twitch-, YouTube-, Instagram- und Facebook-Karten sowie nachträglich gerenderte Fähigkeitskarten; sie verändert keine Verbindung und ruft keinen Provider auf. Browserinteraktion mit Playwright prüfte Treffer, Live-Status, dynamisch hinzugefügte Fähigkeiten und Zurücksetzen (`scripts/test-integration-filter-browser.mjs`): PASS. Bestehende Provider-Hub-Prüfung: PASS.
- Nach dieser Ergänzung: erneute Browsermatrix 20/20 mit 0 axe-core Findings; `npm.cmd run check` vollständig PASS; gezielter Integrationsfilter-Browsertest PASS. Keine Providerautorisierung oder externe API-Anfrage ausgeführt.
- Verifikation: vollständiges `npm.cmd run check` PASS (Exitcode 0), einschließlich der Repository-Gesamtsuite; `test-cfs-design-system.mjs` PASS (57 Seiten/15 Tokens), `test-responsive-contract.mjs` PASS (68 Seiten), `test-provider-configuration.mjs` PASS, `test-provider-hubs.mjs` PASS, `test-admin-control-center.mjs` PASS, `git diff --check` PASS und Syntaxprüfung der neuen lokalen Runner-/Browserprüfskripte PASS. Die PowerShell-Verknüpfung `npm` wurde zunächst durch die lokale Execution Policy abgewiesen; `npm.cmd` führte denselben Projektcheck regulär aus. Es wurde keine Policy verändert.
- Isolierte lokale PG18-/Website-Studio-Abnahme ist vorbereitet durch `scripts/run-local-website-studio-pg18.mjs`. Opt-in ist ausschließlich `CFS_LOCAL_PG18_ACCEPTANCE=yes`; die Prüfung richtet einen eigenen temporären PG18-Cluster auf Loopback-Port 64549 ein, verwendet synthetische Zugangsdaten, migriert/testet ausschließlich eine zufällige Wegwerf-DB, führt den authentifizierten Browsertest aus und entfernt den Cluster nur nach bestätigtem Stop. `--headed` startet den Browser sichtbar. Ein tatsächlicher Lauf in der verwalteten Codex-Umgebung wurde durch Windows PostgreSQL `initdb`/`pg_ctl` Restricted-Token-Fehler (Fehler 87 / Re-execute with restricted token error 3) blockiert; daher wird kein lokaler PG18-Migrations-/authentifizierter Abnahmepass behauptet. Keine vorhandene PostgreSQL-Instanz wurde gestoppt oder verändert. Der normale Windows-Benutzer kann mit `Set-Location 'C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu'; $env:CFS_LOCAL_PG18_ACCEPTANCE='yes'; node .\scripts\run-local-website-studio-pg18.mjs --headed` denselben isolierten Ablauf ausführen; es wird weder eine Execution-Policy- noch eine Sandboxänderung verlangt.
- Der additive Website-Studio-Migrationsentwurf bleibt unregistriert. Er wurde in dieser Phase nicht auf Production, Neon, TikTok-Review oder eine andere dauerhafte Datenbank angewendet. Creator-/Admin-Testkonten und Testprojekte wurden wegen des blockierten temporären PG18-Starts nicht erzeugt; für authentifizierte Ansichten liegt deshalb noch kein neuer visueller Online-/Browsernachweis vor. Render-Staging-Ziel/aktives Deployment wurde nicht geändert oder neu ausgelöst.
- Noch offen: erfolgreiche persönliche Ausführung des PG18-Opt-in-Laufs im normalen Windows-Benutzerkontext, danach authentifizierte Browserbedienung mit synthetischen Konten; Abgleich des aktiven Render-/TikTok-Review-Deployments mit PC-Codex vor Branchwechseln oder Deployment; erst danach kann die umfassende angemeldete Design- und Funktionsüberarbeitung belastbar weitergeführt werden. Keine Migration, externe Autorisierung, Provideraktion, Veröffentlichung oder Deployment wurde ausgeführt.
- Die Änderungen dieser Phase sind lokal und noch nicht committed/pushed; es wurde nichts aus den vorbestehenden TikTok-/Rechtstextänderungen oder `work/` übernommen. Explizites Staging der exakt aufgelisteten acht eigenen Dateien scheiterte beim normalen `git add -- <dateiliste>` mit `Unable to create .git/index.lock: Permission denied`. Es wurde weder ein Lock entfernt noch eine ACL geändert oder umgangen. Der Feature-Branch ist auf GitHub auffindbar, aber die Statusabfrage lieferte für HEAD keine Check-Einträge und keinen offenen PR. Entsprechend wurden Push, PR und Deployment bis zur Klärung des aktiven Render-Stands nicht ausgelöst.

### Generalauftrag A – Integration Center und Providerstatus – 13.12.2026

- Das Laden der Integrationsübersicht war unnötig seriell: obwohl die sechs Status-GETs parallel gestartet wurden, wartete der DOM-Aufbau zuerst auf TikTok und danach nacheinander auf Twitch, YouTube, Instagram und Facebook. Ein langsamer Provider konnte so alle übrigen Karten und die Publisher-Vorschau verzögern. `assets/js/page-integrations.js` wertet die unabhängigen Status- und Vorschau-Aufgaben jetzt mit `Promise.allSettled` gleichzeitig aus; jeder Statusabruf behält sein eigenes 8-Sekunden-Timeout und Fehler eines Providers blockieren die anderen nicht.
- Die zusätzliche Read-only-Capability-Übersicht zeigte interne Enumwerte wie `connection_saved` und `not_configured`. Die Karten projizieren sie nun über eine feste Allowlist in deutsche Zustände und nennen Verbindungstyp, gespeicherten Synchronisationszustand, letzten erfolgreichen Abruf, Status der gespeicherten Lese-Berechtigungen, Token-Ablauf, LIVE-/Veröffentlichungsfreigabe sowie code-seitig vorgesehene Funktionen. Der Status-Chip priorisiert Neuautorisierung, Fehler und veraltete Daten vor dem bloßen Vorhandensein eines Verbindungseintrags. Der Hinweis trennt ausdrücklich Code-Funktionen von Verbindung und externer Freigabe. Daten kommen weiter aus der bestehenden kontogebundenen `integration-capabilities`-Route; Server/API, Datenbank und Migrationen blieben unverändert. Rendering erfolgt mit DOM-Elementen und `textContent`.
- `assets/css/styles.css` ergänzt dafür responsive, an das bestehende Navy/Cyan-System angepasste Status-Chips, Metadatenraster und Funktions-Tags. Die vorhandene Suche erfasst die dynamisch erzeugten Fähigkeitskarten weiterhin.
- Neue/aktualisierte Nachweise: `scripts/test-integration-status-concurrency.mjs` prüft im Browserfixture, dass Twitch/YouTube/Instagram/Facebook und Capability-Karten sichtbar werden, während TikTok verzögert ist, dass TikTok später selbstständig seinen Offline-Zustand rendert und die bestehende Live-Suche eine dynamisch gerenderte Capability-Karte findet. `scripts/test-provider-capabilities.mjs` prüft nun zusätzlich die sicheren, lesbaren Capability-Texte und dass in diesem Renderer keine `innerHTML`-Zuweisung verwendet wird.
- Tests nach Änderung: `node --check` für beide geänderten Skripte PASS; Provider-Capability-Vertrag PASS; Integration-Status-Parallelitäts-Browsertest PASS; Provider-Such-Browsertest PASS; `git diff --check` PASS; vollständiges `npm.cmd run check` PASS. Die datenbanklose öffentliche Playwright-/axe-Matrix lief danach erneut mit 20 Seiten-/Viewportkombinationen, 0 axe-Verstößen und 0 schweren/kritischen Befunden. Screenshots/Bericht liegen außerhalb des Repositories unter `%LOCALAPPDATA%\Temp\cfs-public-design-54b1ae2c-55ad-46af-b3d2-bdf1ee602e21`; die Capability-Ansicht wurde mit synthetischen Kontodaten im isolierten Browserfixture geprüft.
- Grenzen: Es wurde keine echte Creator-Sitzung, externe Providerautorisierung, Provider-API, PostgreSQL-Testdatenbank oder Integrationsänderung geprüft/ausgelöst. Die angemeldete praktische Abnahme bleibt dem PC-Codex-Lauf im normalen Windows-Benutzerkontext vorbehalten. Keine Migration, Production-/Neon-Änderung, TikTok-Review-Veröffentlichung, Zahlung oder Provideraktion fand statt.
- Die Code- und Teständerungen sind lokal. Es wurde kein Git-Staging/Commit/Push/PR/Merge/Deployment versucht; der bekannte `.git/index.lock`-Berechtigungsblocker wird von PC-Codex behandelt. Vorhandene TikTok-Rechtstexte, der TikTok-Review-Nachweis und `work/` wurden nicht geändert oder in diese Implementierung aufgenommen.

### Generalauftrag A – Entwicklungsphase 3: Testrunner und mobiler Guide – 13.12.2026

- Der lokale PG18-Abnahmepfad in `scripts/run-local-website-studio-pg18.mjs` und `scripts/test-website-studio-existing-pg.mjs` wurde gegen Hänger abgesichert: alle gestarteten Hilfs-/Browserprozesse verwenden den gemeinsamen zeitbegrenzten Runner `scripts/lib/owned-process.mjs`; Ausgabe wird vererbt statt in ungepufferten Pipes festzuhängen; ein Timeout beendet ausschließlich den vom Test gestarteten Kindprozessbaum. PostgreSQL-Clients haben begrenzte Connect-, Query- und Statement-Timeouts. Der Testprozess meldet den ursprünglichen Fehler und den Cleanup-Fehler getrennt.
- Der temporäre PG18-Cluster bindet ausschließlich an `127.0.0.1:64549`, wird vorab gegen bereits belegte Ports geschützt und niemals mit fremden Prozessen verwechselt. Die Wegwerf-DB wird nur nach identitätsbezogener Verbindung entfernt; ihre Entfernung wird per `pg_database` nachgeprüft. `pg_ctl status` muss das Stoppen bestätigen, die Bootstrap-Passwortdatei muss nach dem Entfernen nachweislich fehlen; bei unklarem Prozessstatus bleibt das temporäre Clusterverzeichnis zur Diagnose erhalten. `pg_ctl start` schreibt in ein eigenes Log. Die vorhandenen CLOUD-/DATABASE-URL-Umgebungswerte führen zu einer geschlossenen Ablehnung, nicht zu einem Verbindungsversuch.
- Der neue Playwright-Test `scripts/test-mobile-guide-overlap.mjs` deckte zwei Laufzeitfehler auf: `cfs-mobile-dock-ready` wurde auch auf öffentlichen Seiten ohne Dock gesetzt und versteckte dort den Guide; zudem hatten zwei gebündelte Guide-Layer denselben Launcher-Klickhandler registriert, wodurch das Öffnen direkt wieder rückgängig wurde. Der Dock-Status wird nur für Creator-Arbeitsseiten gesetzt. Beide Guide-Layer teilen einen Handler-Marker. Auf Mobilbreite liegt der Launcher im Dokumentfluss; die mobile Guide-Root-Ebene bleibt über dem Inhalt, und der Dialog verwendet die Visual Viewport-Höhe.
- Tatsächlicher lokaler Browsernachweis: 9 Fälle – Login, Support und Account bei 320, 360 und 390 px. Die Account-Prüfung kontrolliert sichtbare Passwort-Anzeigen-Schaltflächen einzeln gegen den Guide-Zugang im Mobile-Dock. Der Test prüft Überlappungen mit allen sichtbaren externen Bedienelementen, Horizontalüberlauf, Öffnen und Schließen, Grenzen des geöffneten Dialogs bei voller Höhe und bei simulierter verkleinerter Tastatur-Viewport sowie Browserfehler. Alle 9 Fälle: PASS.
- Die neue mobile Prüfung und der isolierte Prozessrunner-Test sind in `npm run check` registriert. Vollständiges `npm.cmd run check`: PASS, Exitcode 0. Die öffentliche Playwright-/axe-core-Matrix lief erneut: 20/20 Seiten-/Viewportkombinationen, kein Überlauf, keine Browserfehler, 0 axe-core Findings. Integration-Filter- und paralleler Providerstatus-Browsertest: PASS. `git diff --check` sowie Syntaxprüfungen der geänderten Guide-/Runner-Dateien: PASS. Screenshots der öffentlichen Matrix liegen in einem temporären Verzeichnis außerhalb des Repositories.
- Der tatsächliche lokale PostgreSQL-/authentifizierte Gesamtlauf wurde in dieser verwalteten Ausführung nicht gestartet; Parser-, Vertrag- oder Browsertests werden dafür nicht als Datenbanknachweis ausgegeben. PC-Codex kann im normalen Benutzerkonto mit einer frischen PowerShell-Umgebung (ohne geerbte `DATABASE_URL`, `WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL`, `RENDER` oder `NEON_DATABASE_URL`) aus dem Projektordner ausführen: `$env:CFS_LOCAL_PG18_ACCEPTANCE='yes'; node .\scripts\run-local-website-studio-pg18.mjs --headed`. Der Runner erstellt einen eigenen zufälligen temporären PG18-Cluster und synthetische Creator-/Admin-Testdaten, führt die isolierte Migration und Browserabnahme aus und entfernt Testdatenbank/Cluster nur nach bestätigtem Stop. Wenn `initdb.exe`, `pg_ctl.exe` oder `pg_isready.exe` nicht am Standardpfad liegen, `PG18_BIN` für genau diesen PowerShell-Prozess auf den vorhandenen PostgreSQL-18-`bin`-Ordner setzen. Bei belegtem Port 64549 wird abgebrochen, ohne den belegenden Prozess zu stoppen.
- Twitch: Code und vorhandene Betriebsunterlagen bestätigen den Callback-Pfad `/auth/twitch/callback`; lokal ist die konfigurierte URI `http://127.0.0.1:10001/auth/twitch/callback`. Das vorhandene Einrichtungsblatt nennt als Staging-Kandidaten `https://cfs-zockt-staging.onrender.com/auth/twitch/callback`, gespiegelt in `TWITCH_REDIRECT_URI`; der aktuell aktive Render-/Review-Stand wurde in dieser Phase nicht erneut verifiziert, daher keine Portal- oder Render-Änderung vornehmen, bis PC-Codex den tatsächlich aktiven Host bestätigt. Die vorhandene OAuth-Implementierung verwendet PKCE, State und kontogebundene verschlüsselte Tokens. Aktuell erforderlicher Scope laut Code ist ausschließlich `moderator:read:followers`; Chat-, EventSub-Schreib-, Stream-Key- und Publishing-Rechte werden nicht angefordert. Keine zusätzliche Developer-App, Berechtigung oder Kontoautorisierung wurde angelegt.
- Arbeit bleibt lokal und uncommitted. Kein Git-Staging, Commit, Push, PR, Merge, Render-Deployment, Datenbankmigration oder Providerzugriff wurde ausgelöst. Die vorbestehenden TikTok-Rechtstexte, der TikTok-Review-Nachweis und `work/` wurden nicht in diese Änderungen aufgenommen oder verändert. Der bekannte `.git/index.lock`-Berechtigungsblocker wird nicht umgangen; aktive Staging-Zuordnung bleibt mit PC-Codex abzugleichen.
### Generalauftrag A – Entwicklungsphase 4: interaktive lokale Creator-/Admin-Umgebung – 13.12.2026

- Ausgangslage des Auftraggebers: persönliche PostgreSQL-18-Abnahme sowie 456 authentifizierte Browserergebnisse über 57 Seiten seien PASS. Diese persönlichen Laufzeitergebnisse werden als übermittelte Nachweise aufgenommen, aber nicht als von dieser verwalteten Ausführung selbst gestarteter PostgreSQL-Lauf ausgegeben. Lokaler Arbeits-HEAD bleibt `39dcf5e20d153e489062a5560cbf1f9cabdc351c` auf `codex/platform-design-20261212`; bestehende Review- und Rechtstextdateien bleiben separat.
- Für die interaktive Bedienung ist `scripts/run-local-codex-session.mjs` mit dem Einstieg `npm run local:interactive` hinzugekommen. Es erfordert das ausdrückliche prozesslokale Opt-in `CFS_LOCAL_INTERACTIVE_ACCEPTANCE=yes`, verweigert geerbte Datenbank-URLs und Cloud-/Review-Umgebungsmarker, prüft die freien Ports 64549 und 10001 und bindet PostgreSQL sowie Website ausschließlich an Loopback.
- Jede Sitzung baut unter dem Betriebssystem-Temp-Verzeichnis ihren eigenen PG18-Cluster, Zufalls-Datenbankzugang und synthetischen `example.test`-Admin und Creator auf. Nur der registrierte Laufzeit-Migrationsbestand 001–036 wird mit `scripts/migrate.js` angewandt; Drafts 037–040 werden nicht geladen. Für interaktive Studioarbeit legt das Setup ein Creator-Widgetprojekt und einen synthetischen minimalen MP4-Testcontainer über die authentifizierte Medienroute an. Projekte und Testmedien bleiben während der Sitzung in derselben Wegwerf-Datenbank und Upload-Ablage erhalten.
- Der Website-Prozess erhält eine minimierte Umgebungsvariablenliste statt Provider-/Produktionskonfigurationen des Elternprozesses. Providerzugänge, Publishing, echte Zahlungen sowie Commerce/Billing sind in dieser lokalen Sitzung nicht konfiguriert. Anmeldeadressen und zufällige Testpasswörter werden nur im lokalen Terminal bei erfolgreichem Setup angezeigt, nicht in Dateien oder Berichten abgelegt. Die Website ist unter `http://127.0.0.1:10001` manuell im Browser bedienbar; `Ctrl+C` beendet sie und startet die Prüfung des ausschließlich eigenen PG-Datenverzeichnisses.
- Cleanup stoppt PostgreSQL mit `pg_ctl` anhand des konkreten temporären Datenverzeichnisses, bestätigt danach den Stopp, entfernt die Bootstrap-Passwortdatei und löscht den Sitzungsordner erst nach beiden Nachweisen. Bei unklarem Status bleiben private Diagnosedaten erhalten und der Vorgang meldet `CLEANUP BLOCKED`; kein fremder Prozess wird beendet.
- Nachweise dieser Arbeitskopie: Syntaxprüfung und `scripts/test-local-codex-session-contract.mjs` PASS; Owned-Process-Unit-Test PASS; vorhandener mobiler Guide-Browsertest 9/9 PASS; vollständiges `npm.cmd run check` PASS (Exitcode 0), einschließlich der Repository-Regression, Providerverträge, Studio- und Sicherheitsverträge. `git diff --check` PASS. Diese Tests bestätigen Schutz- und Codeverträge, nicht den tatsächlichen Start der interaktiven Windows-PG18-Sitzung.
- Persönlicher Startweg für PC-Codex in einer frischen normalen PowerShell, sofern dort keine geerbte `DATABASE_URL`, `WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL`, `RENDER`, `NEON_DATABASE_URL` oder `TIKTOK_REVIEW_DATABASE_URL` gesetzt ist: `Set-Location 'C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu'; $env:CFS_LOCAL_INTERACTIVE_ACCEPTANCE='yes'; npm.cmd run local:interactive`. Anschließend die ausgegebenen synthetischen Zugangsdaten lokal bei `http://127.0.0.1:10001` verwenden und mit `Ctrl+C` beenden. Liegen PostgreSQL-18-Binaries nicht im Standardordner, `PG18_BIN` nur für diesen Prozess auf den vorhandenen `bin`-Ordner setzen. Der Prozess bricht bei belegtem Port ab, statt eine vorhandene Website oder Datenbank zu stoppen.
- Im Anschluss an diese Umgebung sind Creator- und Admin-Ansichten dort interaktiv untersuchbar. Eine umfassende visuelle Harmonisierung aller 57 Seiten, eine manuelle Sichtprüfung sämtlicher Studios und ein persönlicher Test dieses neuen Sitzungseinstiegs sind noch nicht abgeschlossen. Die bereits bestätigte Browsermatrix 456/57 wird deswegen weder als Nachweis dieser neuen interaktiven Sitzung noch als vollständige visuelle Designabnahme umgedeutet.
- Twitch/Render-Portal-, OBS- und Desktop-Build-Schritte blieben in dieser Phase unangetastet. Der aktuelle aktive Render-/TikTok-Review-Host wurde nicht abgefragt; keine Callback-Änderung, externe Autorisierung, Migration, Produktionsänderung, OBS-Schreibaktion, Zahlung oder Veröffentlichung fand statt.
- Änderungen sind lokal und uncommitted. Kein Git-Index, Commit, Push, PR, Merge oder Deployment wurde ausgeführt; keine ACL-/Sandbox-Manipulation. Vorbestehende TikTok-Rechtstexte, `work/` und frühere Review-Unterlagen wurden nicht bereinigt oder überschrieben.

### Generalauftrag A – Entwicklungsphase 5: Startdiagnose und Creator-Dashboard – 13.12.2026

- Der interaktive Starter `scripts/run-local-codex-session.mjs` legt bei belegten Ports jetzt vor jedem Sitzungsverzeichnis eine Diagnose unter `%TEMP%\cfs-codex-session-diagnostics-*\session-start-failure.json` an. Bei einem Fehler nach dem Website-Start erfasst er Zeitstempel, verwaltete Website-PID, Start-/Exit-/Signalstatus, zuletzt gemessene Readiness, Health-/Readiness-Antworten während der Fehlerbeobachtung sowie begrenzte bereinigte stdout-/stderr-Enden. PostgreSQL-/Bearer-/Cookie- und benannte Token-/Passwortfelder werden redigiert. Die Diagnose liegt außerhalb des temporären Datenbankclusters. Ein bereits beendeter Website-Kindprozess führt nach Cleanup nur noch zu einer Loopback-Portstatusmessung; es werden keine HTTP-Aufrufe gegen einen möglicherweise inzwischen fremden Dienst auf Port 10001 gesendet. Portbelegung führt weiterhin zum Abbruch, ohne irgendeinen Prozess zu stoppen.
- Der vorherige persönliche Readiness-Timeout ließ sich hier nicht nachträglich einer Ursache zuordnen: Im erwarteten temporären Diagnoseordner wurde keine frühere `session-start-failure.json` gefunden. PostgreSQL-18-Binaries sind vorhanden; zum Prüfzeitpunkt lauschte kein Prozess auf den vorgesehenen Ports 10001 und 64549. Dieser Befund ist keine Datenbank- oder Website-Laufzeitabnahme. Der interaktive Starter wurde in dieser Ausführung nicht gestartet; damit sind ursprünglicher Timeout-Grund und authentifizierte Sitzung weiterhin offen. Der nächste normale Windows-Benutzerlauf muss die erzeugte Diagnosedatei bei Fehlern bewahren und deren bereinigten Inhalt dem Berichtsnachtrag beilegen.
- Creator-Dashboard: Die zwölf unabhängigen Status-GETs (Module, Stream-Readiness, TikTok, Launcher, Widget, Szene, Setup, Preflight, Game, Stream Studio, Cut Studio und Launcher-Release) werden jetzt über `assets/js/dashboard-status-batch.js` mit maximal vier gleichzeitigen Anfragen, einzelnem 8-Sekunden-Timeout und isoliertem Fehlerstatus geladen. Doppelte Pfade werden nur einmal angefragt; ein einzelner Provider-/Statusfehler verhindert die übrigen Ergebnisse nicht. `assets/js/page-dashboard.js` verwendet denselben Batch für die bestehenden Projektionen; Backend-Routen, Statussemantik und Berechtigungen bleiben unverändert. Das Hilfsskript wird vor dem Dashboard geladen.
- Neuer Regressionstest `scripts/test-dashboard-status-batch.mjs`: PASS für Parallelitätsgrenze, Timeout-Signalübergabe, Deduplizierung, unabhängigen Fehler und unbekannten Pfad. Der Test ist in `npm run check` registriert. Zielgerichtete Dashboard-, Admin-, Module-, Interaktionsstatus- und Starter-Tests: PASS; Syntaxprüfungen und `git diff --check`: PASS.
- Fortschrittsmatrix (Stand dieser Phase): Creator Dashboard – unabhängige Status-GETs begrenzt parallelisiert; automatisierte Verträge PASS, authentifizierte visuelle Windows-Abnahme offen. Integration Center – Providerstatus/Capabilities lesbar und parallel dargestellt; Fixture-Browsertest PASS, echte Providerautorisierung/API-Abnahme offen. Website Studio – vorhandene Funktions-/Sicherheitsverträge bleiben PASS laut Repository-Regression; persönlicher authentifizierter Test mit Wegwerf-PG18 weiterhin offen. Widget/Scene/Stream Maker – bestehende Render-/Privatentwurfs-/Gruppenverträge PASS laut Regression; keine neue manuelle Editorabnahme in dieser Phase. Cut/Audio – bestehende Audio-Cut- und Rendererprüfungen laut vorigem Nachweis; kein neuer nativer Windows-Export in dieser Phase. Admin Center/Creator-Projekte/Mediathek/Shops – vorhandene Admin-, Projekt-, Medien- und Shop-Verträge PASS laut Repository-Regression; kein erneuter persönlicher Adminbrowserlauf. Twitch/TikTok/YouTube/Instagram/Facebook – Code-/Providerverträge PASS; externe Portal-Konfiguration und autorisierte Echt-API-Daten bleiben mangels freigegebenem Zugriff BLOCKIERT. OBS/Launcher/Desktop – vorhandene Read-only-/Adapter-Verträge bleiben bestehen; native Windows-/OBS-Abnahme nicht ausgeführt.
- Ein vollständiges `npm.cmd run check` wurde nach der Dashboard-Änderung erneut abgeschlossen: Exitcode 0, sämtliche darin ausgeführten Prüfungen PASS. Kein normaler Benutzer-Lauf, keine authentifizierte Live-Website-Session und keine Performance-/Screenshotmessung wurden in dieser Phase behauptet. Die bereitgestellte vorherige persönliche Evidenz (PG18 sowie 456 Browserfälle über 57 Seiten) bleibt als vom Auftraggeber übermittelt gekennzeichnet und wurde nicht als eigener Lauf ausgegeben.
- Persönliche Fortsetzung nach dieser Revision: in normaler PowerShell aus dem Projektordner `$env:CFS_LOCAL_INTERACTIVE_ACCEPTANCE='yes'; npm.cmd run local:interactive` starten. Bei einem Readiness-Fehler den vom Starter genannten Diagnosepfad sichern und die JSON-Diagnose aufbewahren. Bei Erfolg die synthetischen Konten ausschließlich lokal im Browser verwenden und mit `Ctrl+C` kontrolliert beenden. Vorhandene Provider- oder Produktionsumgebungsvariablen werden absichtlich nicht übernommen.
- Alle Änderungen dieser Phase bleiben lokal und uncommitted. Es wurde weder ein Git-Schreibversuch noch eine Index-/ACL-Manipulation, ein Commit, Push, PR, Merge oder Deployment ausgeführt. Production, Render/Neon, TikTok-Review, Migrationen, externe Providerautorisierungen, Zahlungen und Veröffentlichungen blieben unangetastet.
- Eine außerhalb des Repositories liegende Arbeitskopie der neun für diese Phase berührten Dateien wurde in `%TEMP%\cfs-phase5-source-backup-700f93e9b49149ca973b7bcdf0e7d6b2` gespeichert. `manifest.json` enthält relative Pfade, Dateigrößen und SHA-256; jede Kopie wurde gegen das aktuelle Arbeitsverzeichnis verifiziert. Andere vorhandene lokale Änderungen, TikTok-Rechtstexte und `work/` blieben unangetastet und wurden nicht in diese Neun-Dateien-Sicherung aufgenommen.

### Generalauftrag A – Entwicklungsphase 6: öffentliche Bedienbarkeit und responsive Inhaltsraster – 13.12.2026

- Arbeitsbasis: Branch `codex/platform-design-20261212`, HEAD `39dcf5e20d153e489062a5560cbf1f9cabdc351c`. Alle vorgefundenen Änderungen blieben erhalten. Unveröffentlichte TikTok-/Rechtstextdateien und `work/` wurden weder editiert noch in die Sicherung oder neue Änderungsauswahl aufgenommen.
- Produktänderung in `assets/css/cfs-r66-compact-structure.css`: die öffentliche Hauptnavigation erhält über den nachgelagerten gemeinsamen Shell-Stil mindestens 44 CSS-Pixel hohe, zentrierte Links und Kontrollen. Die Inhaltsbreite wurde responsiv auf 1380 px erweitert; Abstände skalieren mit dem Viewport. Ein spezifischer Selektor verhindert, dass die ältere R83-Regel das Touch-Ziel wieder auf 41 px verkleinert. Die vorhandene Markenoptik blieb erhalten.
- Sichtbare Produktänderung in `assets/css/cfs-reference-home-v1.css`: die drei Twitch-Bereiche „VODs“, „Highlights“ und „Clips“ stehen auf Desktop jetzt in einer ausgerichteten Dreierspalte, auf Tablet in zwei Spalten und auf Smartphone einzeln. Im tatsächlichen Vorher/Nachher-Bild war zuvor die dritte Karte allein in einer zweiten Reihe; nachher sind die drei Karten gemeinsam auf einer Zeile angeordnet.
- Bestehende Regressionen in `scripts/test-public-design-browser.mjs` und `scripts/test-cfs-design-system.mjs` wurden erweitert: die öffentliche Browserprüfung öffnet das echte mobile Menü und misst die Höhe sichtbarer Navigationslinks; der Designvertrag verankert die Desktop-, Tablet- und Smartphone-Rasterregeln. Keine zusätzliche Testinfrastruktur wurde angelegt.
- Tatsächliche Browserprüfung nach der Korrektur: `node scripts/test-public-design-browser.mjs` PASS, 20 Ansichten (5 öffentliche Seiten × 4 Viewports: 390, 768, 1024 und 1440 px), axe-core 0 Verstöße, davon 0 schwerwiegende/kritische. Die Prüfung kontrollierte sichtbare mobile Menüpunkte, lokale Fehler, Layoutüberlauf und erstellte Screenshots. Vorher-Aufnahmen: `%TEMP%\cfs-public-design-47472626-dc2c-40cb-bcad-d27757b3059c`; Nachher-Aufnahmen: `%TEMP%\cfs-public-design-5608640f-99ef-41d7-9b5d-e67f175bfee1`. Startseitenbilder `home-1440.png` wurden visuell verglichen; `home-390.png` wurde nachher zusätzlich geprüft.
- Gezielte Prüfungen nach den Produktänderungen: `scripts/test-cfs-design-system.mjs`, `scripts/test-public-home.mjs`, `scripts/test-responsive-contract.mjs` und `git diff --check`: PASS. Die vollständige `npm.cmd run check`-Kette wurde mit Exitcode 0 abgeschlossen; alle eingetragenen Prüfungen bis einschließlich Provider-Hubs liefen erfolgreich. Die Browserprüfung wurde getrennt und zusätzlich ausgeführt.
- Fortschritt und Grenzen: Diese Phase liefert eine konkrete gemeinsame Navigationsverbesserung und eine sichtbare responsive Korrektur auf der öffentlichen Startseite. Sie ist keine abgeschlossene visuelle Überarbeitung aller öffentlichen Seiten. Die authentifizierten Dashboards, Admin-Oberfläche und Studio-Editoren wurden in dieser Phase weder visuell abgenommen noch umfangreich neu gestaltet; die praktische interaktive PG18-/Browserabnahme übernimmt weiterhin PC-Codex. Vorhandene Dashboard-Statusparallelisierung aus Phase 5 bleibt erhalten. Externe Twitch-Konfiguration wurde nicht gegen ein Portal geprüft; keine OAuth-Callback-URL wird hiermit neu freigegeben. Provider-APIs, OBS, Desktop-Builds, Datenbank oder Staging wurden nicht angesprochen.
- Änderungsumfang dieser Phase: `assets/css/cfs-r66-compact-structure.css`, `assets/css/cfs-reference-home-v1.css`, `scripts/test-cfs-design-system.mjs`, `scripts/test-public-design-browser.mjs` sowie dieser zentrale Abschlussbericht. Alle bereits vorhandenen Änderungen am Arbeitsbaum wurden weiter bewahrt; kein Staging, Commit, Push, PR, Merge, Deployment, Migration, Providerautorisierung oder Produktionszugriff fand statt.
- Sicherung der angesammelten eigenen Änderungen: Geänderte und ungetrackte, veröffentlichungsgeeignete Quell-/Dokumentdateien außerhalb des Repositorys liegen unter `%TEMP%\cfs-phase6-complete-source-backup-20261213`; jede Datei ist per SHA-256-Manifest geprüft. Die vier separaten TikTok-/Rechtstextdateien sowie `work/` sind ausdrücklich ausgeschlossen; Secrets, Schlüssel, Datenbank- und Backup-Artefakte ebenfalls. Frühere Phasen-Sicherungen bleiben erhalten.

### BERICHT A – VS CODE / Generalauftrag A, Entwicklungsphase 7 – Widget Studio und Studio-Responsive-Fixes – 13.12.2026

- Ausgangspunkt bleibt Branch `codex/platform-design-20261212`, HEAD `39dcf5e20d153e489062a5560cbf1f9cabdc351c`. Der vollständige vorhandene Arbeitsbaum blieb erhalten; TikTok-/Rechtstextdateien und `work/` wurden nicht geändert, übernommen oder gestaged.
- Tatsächlich bestätigter Widget-Studio-Fehler: `renderCreate()` referenzierte `.ws-create-design-area`, obwohl dieses Element in `pages/widget-studio.html` nicht existiert. Das löste beim Öffnen des Erstellungsbereichs einen Nullzugriff aus. `assets/js/widget-studio.js` entfernt den veralteten Zugriff; erforderliche Hostelemente werden geprüft, bevor die Ansicht weiter gerendert wird.
- Tatsächlich bestätigter Counter-Fehler: `controlManualCounter()` rief `/api/creator/widget-studio/widgets/:id/control` auf, für die das Backend keine Route besaß. `server.js` routet den kontrollierten POST nun zu `controlManualWidget()` in `src/widget-adapter.js`. Der Adapter verlangt Anmeldung, UUID, Aktion und aktuelle Version; lädt ausschließlich ein Widget des angemeldeten Kontos innerhalb einer Transaktion mit `FOR UPDATE`; begrenzt Einzelschritte auf ±1000 und den gespeicherten Wert auf 0 bis 1.000.000.000; schützt vor negativem Stand, falschem Widget-Typ und veralteter Revision. Bei veröffentlichten Widgets wird nur `settings.manualValue` in Entwurf und aktiver Veröffentlichung synchronisiert; das freigegebene Layout bleibt bestehen. Es wurde keine Migration benötigt.
- Die authentifizierte Browserregression in `scripts/test-authenticated-browser.mjs` prüft jetzt das tatsächliche Öffnen des manuellen Erstellungsbereichs, Erstellung und +5 über die Oberfläche, persistierte Version, explizite Veröffentlichung, veröffentlichte Wertänderung, Zurücksetzen, Untergrenze, Kontotrennung, Konflikt bei alter Revision sowie Wiederöffnung nach Reload. Der Stream-Maker-Browserablauf prüft erstmals das Speichern eines neuen Bundles über die Oberfläche, Abruf aus der kontogebundenen API, Reload, Wiederöffnung, Bearbeitung und erneutes Speichern. Diese neuen Laufzeitfälle sind vorbereitet, in dieser Sandbox aber noch nicht ausgeführt.
- Responsive Korrekturen anhand der Phase-6-Aufnahmen: `assets/css/cfs-r106-compact.css` verbirgt die redundante horizontale globale Seitenleiste im Creator-Smartphone-Layout mit einer spezifischeren Regel; der Header-Menüschalter bleibt bestehen. `assets/css/cfs-onboarding-v4.css` setzt Box-Sizing, minimale Breiten und Textumbrüche für schmale Karten. `assets/css/cfs-help-v6.css` lässt den Hilfetext samt Aktionszeile bereits bis 900 px umbrechen, damit die Tablet-Ansicht bei 768 px nicht den Beschreibungstext zusammenquetscht. Browserassertionen für 390-px-Dashboard und 768-px Widget-/Stream-Maker-Hilfe sind hinzugefügt, aber wegen des nachstehenden Datenbankblockers nicht praktisch bestätigt.
- Tests: `npm.cmd run check` vollständig PASS (Exitcode 0; die komplette deklarierte Regression lief einschließlich PS-5.1-Syntaxprüfung); gezielte `node --check` für `server.js`, `src/widget-adapter.js`, `assets/js/widget-studio.js`, `scripts/test-authenticated-browser.mjs` PASS; `git diff --check` PASS. Diese Ergebnisse ersetzen keinen authentifizierten Lauf.
- Praktischer isolierter Lauf: `scripts/run-local-website-studio-pg18.mjs` wurde mit `CFS_LOCAL_PG18_ACCEPTANCE=yes` gestartet. PostgreSQL-18-`initdb` legte einen neuen temporären Cluster an; `pg_ctl start` scheiterte in der verwalteten Sandbox mit `could not create restricted token: error code 87` / `could not start server: error code 3`. Daher wurden Migrationen und Browserfälle nicht erreicht. Der Runner verifizierte den Cluster-Status „no server running“, entfernte das Wegwerfverzeichnis und Passwort; danach war Port `127.0.0.1:64549` frei. Es wurde kein fremder Prozess beendet und keine ACL-/Sandbox-Umgehung versucht. Eine Wiederholung im normalen Windows-Benutzerkontext ist erforderlich.
- Twitch-Konfigurationshinweis nur aus vorhandenem Code und Einrichtungsdokumentation: Callback-Pfad `/auth/twitch/callback`; bekannte Staging-Callback-URL `https://cfs-zockt-staging.onrender.com/auth/twitch/callback`; lokale Test-Callback-URL `http://127.0.0.1:10001/auth/twitch/callback`. Das aktive Developer-Portal und aktuell aktive Render-Variablen wurden hier nicht geprüft oder geändert. Vor einer tatsächlichen Autorisierung muss PC-Codex die im Providerportal eingetragenen Redirect-URLs und Staging-Umgebung gemeinsam mit dem Projektinhaber bestätigen.
- Dauerhafte lokale Sicherung: Die vorherige 37-Datei-Phase-6-Sicherung wurde mit den sieben Phase-7-Dateien `assets/js/widget-studio.js`, `src/widget-adapter.js`, `server.js`, den drei betroffenen CSS-Dateien und `scripts/test-authenticated-browser.mjs` ergänzt und unter `%LOCALAPPDATA%\CFS-Zockt\phase7-source-backup-20261213` gesichert. 43 Quelldateien geprüft; Manifest-SHA-256 `59B523515C36967A8F570D78CBB76E80A1DFA1C7362E31106C25234F8EF87220`. TikTok-/Rechtstexte, `work/`, Secrets, Datenbank- und Backupdateien sind nicht enthalten.
- Release-/Git-Status: keine Commits, Git-Schreibaktionen, Pushes, PRs, Merges, Deployments, Provideraktionen oder Schemaänderungen ausgeführt. Lokale Phase-7-Änderungen bleiben zusammen mit sämtlichen vorherigen Änderungen uncommitted. Kein Produktions- oder Neon-Zugriff fand statt.
- Noch erforderliche persönliche Prüfung: als normaler Windows-Benutzer im Repository `C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu` ausführen:

  ```powershell
  $saved = @{}
  $keys = @('DATABASE_URL','WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL','RENDER','NEON_DATABASE_URL','TIKTOK_REVIEW_DATABASE_URL')
  foreach ($key in $keys) {
    $item = Get-Item -Path "Env:$key" -ErrorAction SilentlyContinue
    if ($item) { $saved[$key] = $item.Value; Remove-Item -Path "Env:$key" }
  }
  try {
    $env:CFS_LOCAL_PG18_ACCEPTANCE = 'yes'
    node scripts/run-local-website-studio-pg18.mjs
    if ($LASTEXITCODE -ne 0) { throw "Lokale PG18-/Browserabnahme fehlgeschlagen: Exit $LASTEXITCODE" }
  }
  finally {
    Remove-Item Env:CFS_LOCAL_PG18_ACCEPTANCE -ErrorAction SilentlyContinue
    foreach ($key in $saved.Keys) { Set-Item -Path "Env:$key" -Value $saved[$key] }
  }
  ```

  Das Skript erstellt ausschließlich einen neuen, loopbackgebundenen Wegwerf-PostgreSQL-18-Cluster, wendet darin die registrierten Migrationen 001–036 an, startet einen temporären lokalen Websiteprozess, führt den authentifizierten Playwright-Lauf einschließlich der neuen Fälle aus und prüft das Beenden/Entfernen. Es verweigert bereits belegte Ports und entfernt keine fremden Prozesse. Zugangsdaten werden im Bericht nicht ausgegeben. Ein fehlgeschlagener Lauf muss mit seiner echten Ursache gemeldet werden; keine Sandbox-/ACL-Umgehung durchführen.

### BERICHT A – VS CODE – Entwicklungsphase 8 – Widget-Speicherrennen und Studio-Arbeitsflächen – 13.12.2026

- Ausgangsstand unverändert: Branch `codex/platform-design-20261212`, HEAD `39dcf5e20d153e489062a5560cbf1f9cabdc351c`. Alle vorbestehenden lokalen Änderungen einschließlich `work/` und TikTok-Review-/Rechtstexten blieben erhalten. Es gab keine Git-Schreibaktionen.
- Neue konkrete Widget-Studio-Korrektur in `assets/js/widget-studio.js`: parallele Änderungen während eines laufenden Autospeicherns werden jetzt als nachfolgender Speichervorgang in Reihe verarbeitet. Die Antwort eines älteren Requests ersetzt die gerade weiterbearbeitete Konfiguration nicht mehr. Der nächste Request verwendet die aktuelle Serverrevision. Das Speichern meldet Fehlschläge weiterhin sichtbar; Aktionen, die den Editor verlassen oder persistente manuelle Counter-/Timer-Aktionen auslösen, werden bei fehlgeschlagenem Entwurfsspeichern angehalten. Beim Verlassen des Browserdokuments warnt `beforeunload`, solange noch eine Änderung, ein Timer oder ein Speichervorgang offen ist.
- `scripts/test-authenticated-browser.mjs` enthält nun einen gezielten authentifizierten Browserfall, der den ersten Draft-Request künstlich verzögert, den Widget-Namen währenddessen ein zweites Mal ändert und anschließend die gespeicherte Serverfassung prüft. Der Test ist dem vorhandenen manuellen Counter-Workflow zugeordnet. Dieser Browserfall ist wegen des unten beschriebenen Windows-Startsperrfehlers in dieser Ausführung **noch nicht praktisch ausgeführt**.
- Sichtbare gemeinsame Studio-Basis begonnen: neue `assets/css/cfs-studio-workbench.css`, eingebunden in `pages/widget-studio.html` und `pages/stream-maker.html`. Sie vereinheitlicht innerhalb dieser beiden Arbeitsflächen Navy-/Cyan-Farbwerte, Panelränder, Eingabefarben und Tastaturfokus; Stream Maker nutzt nun dieselben Akzenttokens. Bestehende Editorlogik und bestehende Stream-Maker-Speicherlogik blieben unverändert. Eine Screenshot-/Browserabnahme der angemeldeten Editoransichten fand noch nicht statt; die Stiländerung ist daher eine umgesetzte gemeinsame Grundlage, keine abgeschlossene Designabnahme.
- Tatsächliche Prüfungen: `node --check assets/js/widget-studio.js`, `node --check scripts/test-authenticated-browser.mjs` und `git diff --check` PASS. `npm.cmd run check` vollständig mit Exitcode 0 PASS (gesamte deklarierte Regression einschließlich Provider-, Projekt-, Medien-, Widget-/Scene-, PowerShell-5.1- und Release-Readiness-Prüfungen). Launcher `npm.cmd --prefix launcher run check` und `npm.cmd --prefix launcher test` PASS, 25 Launcher-Tests PASS.
- Praktischer Electron-Smoke-Test wurde mit dem vorhandenen Electron 45.5.0 und einem temporären Profil tatsächlich gestartet, aber vom Windows-Sandbox-ACL des temporären Electron-`dist` blockiert (Exitcode `2147483651`: AppContainer kann den temporären Ordner nicht lesen, weil der erforderliche `ALL APPLICATION PACKAGES`-Eintrag fehlt). Kein ACL-Befehl, Administratorstart oder Sandbox-Bypass wurde ausgeführt. Die Testdatei selbst weist zwar einen ACL-Befehl in der Diagnose aus; dieser wurde ausdrücklich nicht ausgeführt. Ein echter Launcher-Start bleibt deshalb durch PC-Codex im normalen, bereits unterstützten Benutzerkontext zu prüfen.
- Der vorhandene authentifizierte Website-/Playwright-Lauf wurde nicht erneut gestartet: Der frühere PG18-Wegwerfcluster scheiterte in dieser verwalteten Sandbox bei `pg_ctl` mit Restricted-Token-Fehler, bevor Browserfälle liefen. Für den neuen Speicherrennen-Fall muss PC-Codex den bestehenden PG18-Testweg im normalen Windows-Benutzerkontext erneut ausführen und prüfen, dass der neue Fall im Ergebnis enthalten ist. Diese Grenze ist keine erfolgreiche Laufzeitabnahme.
- Launcher-Quellen und die vorhandene lokale Electron-Abhängigkeit sind vorhanden. Ein eigener Installer/Releasebuild wurde nicht erzeugt; die Entwicklung bleibt auf lokale Adapter-/Smoke-Prüfung begrenzt. OBS wurde nicht verbunden und keine OBS-Schreibaktion ausgeführt.
- Nicht erneut gegen Providerportale oder externe Dienste geprüft: TikTok, Twitch, Discord, YouTube/Google, PlayStation, PayPal und E-Mail. Keine OAuth-Autorisierung, API-Veröffentlichung, kostenpflichtige Ressource, Datenbankverbindung, Migration, Produktions- oder Staging-Änderung erfolgte. Tatsächliche Providerportal-Konfiguration und aktive Redirect-URIs bleiben persönliche/PC-Codex-Prüfschritte.
- Nur diese Dateien wurden in Phase 8 geändert: `assets/js/widget-studio.js`, `scripts/test-authenticated-browser.mjs`, `assets/css/cfs-studio-workbench.css` (neu), `pages/widget-studio.html` und `pages/stream-maker.html`, zusätzlich dieser Bericht. Sämtliche vorherigen Änderungen blieben unberührt. Keine Commits, Pushes, PRs, Merges oder Deployments.
- Nächste konkrete Abnahme: PC-Codex startet den vorhandenen lokalen isolierten PG18-/Browserlauf als normaler Benutzer und bestätigt den `autosave_race_preserves_latest_edit`-Fall. Danach sind echte Screenshots und angemeldete Nutzungsprüfungen für Widget Studio und Stream Maker durchzuführen; erst anschließend die gemeinsame Stilschicht auf weitere Studios ausweiten. Vorhandene externe 43-Datei-Sicherung aus Phase 7 bleibt erhalten; sie enthält die neuen Phase-8-Dateien naturgemäß noch nicht.

### BERICHT A – VS CODE – Entwicklungsphase 9 – Studio-Design, sichere Entwürfe und Medienworkflow – 14.12.2026

- Ausgangspunkt und Bestandsschutz: Branch `codex/platform-design-20261212`, HEAD `39dcf5e20d153e489062a5560cbf1f9cabdc351c`. Sämtliche vorbestehenden Änderungen bleiben im selben Arbeitsbaum erhalten. TikTok-Review-/Rechtstexte, `work/`, Secrets und frühere Backup-Inhalte wurden nicht verändert.
- Gemeinsame sichtbare Designbasis: `assets/css/cfs-studio-workbench.css` wurde von den zwei ersten Editorflächen auf Widget Studio, Stream Maker, Stream Studio, Scene Studio, Cut Studio, Audio Studio und Website Studio sowie Creator Dashboard, Admin Center, Creator Suite und Integration Center ausgedehnt. Gemeinsame Schriftfamilie und Überschriftenzeilenhöhe, Navy-/Cyan-Tokens, einheitliche Fokusdarstellung, Formularfarben und Touch-Verhalten werden über dieselbe versionierte CSS-Datei geliefert. Die Seiten behalten ihre spezifischen Editorlayouts. Dies ist eine technische gemeinsame Gestaltungsschicht; angemeldete Screenshot-Abnahme aller genannten Ansichten steht noch aus.
- Website Studio: `assets/js/website-studio.js` bewahrt jetzt Änderungen, die eintreffen, während ein Seitenentwurf gespeichert wird. Die Serverrevision wird übernommen, der neuere lokale Dokumentstand bleibt offen und wird als noch zu speichernd angezeigt. Veröffentlichen ist bei ungespeicherten Änderungen deaktiviert/abgewiesen; Seitenwechsel und Versionswiederherstellung warnen vor dem Verwerfen; beim Verlassen des Browserdokuments schützt `beforeunload`. `scripts/test-authenticated-browser.mjs` enthält den verzögerten PUT-Rennbedingungstest mit anschließendem explizitem Speichern. Der Test ist vorbereitet, hier noch nicht praktisch gelaufen.
- Cut Studio: `assets/js/cut-studio.js` vergleicht jetzt den tatsächlich übermittelten Projekt- und Clipstand mit den während des Requests sichtbaren Formularwerten. Neuere Eingaben bleiben im Editor und sichtbar ungespeichert; sie werden nicht von der Serverantwort überschrieben. Timeline-Strukturänderungen und Launcher-Export werden angehalten, bis während des laufenden Speicherns entstandene Folgeänderungen ausdrücklich erneut gesichert sind. Die authentifizierte Browser-Suite enthält dafür einen verzögerten Save-Test, der ein geändertes Projekttitel-Feld nach dem ersten Commit erhält und das erneute Speichern über die isolierte API prüft. Auch dieser Browsertest ist hier noch nicht praktisch gelaufen.
- Speicherprüfung anderer Werkzeuge: Stream Maker erfasst bereits einen Snapshot und bewahrt Änderungen nach dem Request als `Ungespeicherte Änderungen`; ein eigener Umbau wurde deshalb nicht vorgenommen. Stream Studio vergleicht den Request-Snapshot mit späteren Edits, ersetzt diese nicht und kennzeichnet sie zur erneuten Speicherung. Die dort sichtbare „Änderungen nicht gespeichert“-Behandlung bleibt bestehen. Website Studio und Cut Studio waren die konkret nachgewiesenen Überschreibungsstellen, die korrigiert wurden. Gemeinsame Backend-Projektversionen und kontogebundene APIs bleiben erhalten; keine Migration wurde verwendet.
- Overlay und CFS AI: Es wurde keine separate `overlay-studio.html`-Seite gefunden. Overlay-Erstellung und -Ausgabe sind in Widget Studio sowie Scene-/Stream-Workflows integriert. CFS-AI-UI/Administrationsdateien existieren, aber der aktuelle Server weist `/api/creator/cfs-ai/` und `/api/admin/cfs-ai/` ausdrücklich mit `410 CFS_AI_DISABLED` ab. Das bleibt deaktiviert; kein kostenpflichtiger Anbieter oder Ersatzdienst wurde eingerichtet.
- Creator Dashboard und Admin: bestehende Status-Parallelisierung und reale Datenquellen wurden erhalten. Die gemeinsame Formular-/Fokus-/Typografie-Grundlage ist eingebunden; keine erfundenen Statistikdaten, Zugriffsrechte oder Providerzustände wurden hinzugefügt.
- Provider- und Desktop-Aktionen: keine externen Providerportale oder TikTok-App-Scopes geändert; keine Autorisierung, Zahlung, Veröffentlichung, OBS-Verbindung oder Streamaktion durchgeführt. Aus der vorhandenen Electron-45.5.0-Installation wurde ein lokaler, nicht signierter und nicht öffentlicher Testbuild mit 86 manifestierten Dateien unter `%LOCALAPPDATA%\CFS-Zockt\launcher-local-test-build-20261214` erstellt. `electron.exe`, `resources/app/main.js` und `renderer/index.html` sind vorhanden; alle 86 Manifestprüfsummen wurden erneut verifiziert. SHA-256 des Build-Manifests: `C019F3C83CFA3BFBBCC1F5C3CA01C37C998B6D32E4BA00E1E754821F4CE569EB`. Der Build wurde hier nicht gestartet; der frühere Electron-Smoke-Start scheiterte am Windows-AppContainer-Zugriff auf das temporäre `dist`-Verzeichnis. Windows-Start und OBS-Read-only-Handshake bleiben persönliche Prüfungen. Kein öffentliches Release.
- Tests nach den Phase-9-Codeänderungen: gezielte `node --check` für Website Studio, Cut Studio, Launcher-Buildskript und authentifizierte Browser-Suite PASS; `scripts/test-website-studio.mjs` PASS; `scripts/test-cut-studio-atomic-ui-contract.mjs` PASS; Launcher `npm.cmd --prefix launcher run check` PASS und 25 Launcher-Tests PASS; `scripts/check-local-assets.js` PASS (57 Seiten, keine fehlenden lokalen Assets); `scripts/test-html-integrity.mjs` PASS (63 Seiten, 2.500 IDs, 94 lokale Anker, 1.156 lokale Seitenlinks, 1.661 lokale Ressourcen); `scripts/test-responsive-contract.mjs` PASS (68 Seiten, Breakpoints 980/760/520); `git diff --check` PASS. Die vollständige Root-Regressionskette `npm.cmd run check` wurde ebenfalls vollständig PASS abgeschlossen. Diese Verträge ersetzen nicht die noch offene authentifizierte Browserabnahme.
- Isolierte praktische Abnahme bleibt BLOCKED: PostgreSQL-/Playwright-Lauf nicht erneut in dieser verwalteten Sandbox gestartet, nachdem der vorhandene PG18-Wegwerfcluster zuvor beim `pg_ctl`-Restricted-Token-Start scheiterte. PC-Codex muss die beiden neuen Race-Fälle zusammen mit dem bestehenden Authentifizierungsworkflow im normalen Windows-Benutzerkonto ausführen. Screenshots und tatsächliche Ansichts-/Persistenzprüfung sind erforderlich, bevor das gemeinsame Design als abgenommen gilt.
- Dauerhafte lokale Sicherung erweitert: neue, getrennte Ergänzung `%LOCALAPPDATA%\CFS-Zockt\phase7-source-backup-20261213\phase8-9-source-backup-20261214`; 21 Projektdateien werden einzeln kopiert und bytegleich per SHA-256 verifiziert. Das Manifest wird nach Einbeziehung dieses Phase-9-Berichts erneut gehasht und in der Übergabe angegeben. TikTok-Review-Texte, `work/`, Secrets und generierte Dateien sind ausgeschlossen.
- GitHub-/Release-Status: keine Git-Schreibaktionen, Commits, Pushes, PRs, Merges, Deployments, Migrationen oder Datenbankzugriffe. Der Arbeitsbaum bleibt uncommitted; eine Git-Freigabe/Veröffentlichung wurde nicht ausgeführt.
- Konkrete nächste persönliche Schritte: PC-Codex führt die isolierte PG18-/Playwright-Abnahme im normalen Windows-Benutzerkonto aus und kontrolliert die drei verzögerten Speicherfälle für Widget Studio, Website Studio und Cut Studio sowie Counter-API, Stream-Maker-Persistenz, responsive Studioansichten und Screenshots. Den vorhandenen Launcher-Testbuild im lokalen Windows-Benutzerkontext starten über `%LOCALAPPDATA%\CFS-Zockt\launcher-local-test-build-20261214\electron.exe`; danach Website-Konto verbinden und ausschließlich den lokalen OBS-Read-only-Handshake bestätigen. Der Sandbox-ACL-Fehler darf nicht durch ACL-Änderung oder Abschalten von Sandboxschutz umgangen werden. Providerportal-Konfiguration und aktive OAuth-Redirects bleiben ohne persönliche Autorisierung ungeprüft.

### BERICHT A – VS CODE – Entwicklungsphase 10: UI-Fehler und Studio-Speicherrennen – 14.12.2026

- Widget Studio: `renderCreate()` berücksichtigt jetzt, dass die aktuelle Seite keinen alten `#wsTemplateGrid`-Bereich mehr enthält. Die Verfügbarkeitszeile wird optional aktualisiert; bei fehlendem Legacy-Grid endet nur dieser veraltete Vorlagenrenderer, bevor er `#wsTemplateHeading`, `#wsCreateSummary` oder weitere entfernte IDs dereferenziert. Der gemeldete `textContent`-Fehler ist dadurch am tatsächlichen Markup/Codepfad reproduzierbar erklärt und abgefangen. Ein authentifizierter Browser-Stacktrace aus dem persönlichen Konto lag in dieser Ausführung nicht vor; die bestehende Authentifizierungsprüfung bleibt für PC-Codex erforderlich.
- Dashboard-Onboarding: Die dekorative `:before`-Leuchtfläche stand mit `right:-90px` 90 px außerhalb des Onboarding-Containers und vergrößerte dessen `scrollWidth`, obwohl das Dokument selbst wegen `overflow:hidden` nicht breiter wurde. Die Fläche liegt jetzt innerhalb des Containers. Zusätzliche `min-width:0`- und Textumbruchregeln halten Inhalte in den Grid-/Flex-Spalten. Der Playwright-Browserlauf lud die Produktions-CSS-Dateien und prüfte den internen Container einschließlich Kopf, Schrittraster, Karten und nächstem Schritt bei 390, 768 und 1440 px: kein interner oder Dokumentüberlauf. Die übrigen bestehenden 9 Guide-/Konto-Fälle bei 320/360/390 px bestanden ebenfalls; zusammen 12 Fälle.
- Scene Studio: Der Speichervorgang erstellt jetzt einen Konfigurations-/Namenssnapshot und behält die optimistische `expected_version`-Prüfung. Bei Änderungen während des PUT werden Serverrevision und gespeicherter Stand übernommen, neuere lokale Eingaben bleiben im Editor ungespeichert; der Speichercode lädt die Konfiguration nicht mehr erneut und überschreibt sie nicht. Veröffentlichung und Duplizierung halten an, solange Folgeänderungen offen sind. `scripts/test-creator-studios.mjs` prüft diese Schutzbedingung. Ein authentifizierter verzögerter Backend-Browserlauf gegen PG18 ist hier nicht erfolgt.
- Audio Studio: Eine Mix-Revision verhindert, dass die verzögerte Antwort eines Mediathek-Uploads einen inzwischen veränderten Mix als aktuelle Cut-Studio-Übergabe markiert. `scripts/test-audio-mixer-browser.mjs` reproduziert dies im Browser mit synthetischem WAV: keine Anfrage vor ausdrücklichem Speichern; Regleränderung während des verzögerten Uploads lässt die Cut-Verknüpfung geschlossen; erneutes Speichern des aktuellen Mixes erzeugt die gültige `audio_asset`-Übergabe. Tatsächlicher WAV-Decode, Vorschau/Stop, PCM-WAV-Download und responsive Layouts Desktop/Tablet/Mobil bestanden. Test-Screenshots liegen temporär unter `%TEMP%\cfs-audio-mixer-captures`.
- Verifikation: `node scripts/test-creator-studios.mjs` PASS; `node scripts/test-audio-mixer-browser.mjs` PASS; erweiterter `scripts/test-mobile-guide-overlap.mjs` PASS (12 Fälle einschließlich interner Dashboard-Messungen); `node --check` der geänderten Studio-/Testscripte PASS; vollständiges `npm.cmd run check` PASS einschließlich vorhandener Regressionen und PowerShell-5.1-Parserprüfung (13 Skripte); `git diff --check` PASS. Diese automatisierten Ergebnisse ersetzen weder authentifizierte PG18-Speicherabnahme noch visuelle Prüfung sämtlicher angemeldeter Plattformseiten.
- Die zentrale Designbasis und die bestehenden Studio-/Projekt-/Medienpfade bleiben erhalten. Keine neue Overlay-Anwendung wurde angelegt; vorhandene Overlay-Funktionen bleiben integriert. CFS AI bleibt serverseitig deaktiviert (`410 CFS_AI_DISABLED`); keine KI-Datenübertragung oder Kosten wurden aktiviert. Providerportale, OAuth, Twitch-/TikTok-App-Konfiguration, Launcher-Ausführung, OBS und öffentliche Website-Darstellung wurden in dieser Phase nicht verändert oder praktisch abgenommen.
- Die Änderungen liegen im vorhandenen Branch `codex/platform-design-20261212`, lokal uncommitted; ursprüngliche OneDrive-Arbeitskopie und alle übrigen lokalen Änderungen blieben erhalten. Es gab keinen Commit, Push, PR, Merge, Deployment, Datenbankstart, Migration, Produktionszugriff, Zahlung, Provideraktion oder Stream. Die vorherige getrennte 21-Dateien-Sicherung der Phase 8–9 bleibt erhalten; ein zusätzlicher Phase-10-Quellsnapshot wird getrennt außerhalb des Repositories erstellt und per SHA-256 verifiziert.
- Noch erforderlich: PC-Codex führt die authentifizierte PG18-/Playwright-Abnahme im normalen Windows-Benutzerkonto aus, prüft den Original-Widget-Stacktrace und die verzögerten Widget-/Website-/Cut-/Scene-Speichervorgänge sowie angemeldete Studio-Screenshots. Der Launcher muss im bereits vorbereiteten lokalen Testbuild gestartet werden; dessen frühere AppContainer-Blockade bleibt ohne ACL-/Sandboxänderung zu behandeln. Die allgemeine visuelle Vereinheitlichung der tatsächlichen Admin-/Creator-/Studio-/öffentlichen Ansichten, externe Portal-Konfigurationen und GitHub-Sicherung/Veröffentlichung sind nicht abgeschlossen.

- Sicherungsnachtrag Phase 10: Der lokale Quellsnapshot liegt jetzt unter `%LOCALAPPDATA%\CFS-Zockt\phase7-source-backup-20261213\phase10-source-backup-20261214`. Acht ausdrücklich gelistete Dateien wurden bytegleich kopiert und einzeln per SHA-256 geprüft. SHA-256 des Manifests `SHA256_MANIFEST.json`: `B02E88472CE966CA6E85A86302CA84F5F6CE1A7D8E5F68D80CCB723191AE0590`. Die zuvor bestehenden Sicherungen wurden nicht geändert. GitHub-Sicherung bleibt ausstehend; der Sandbox-Gitindex ist schreibgeschützt.
### BERICHT A – VS CODE – Entwicklungsphase 11: Git-Rückstand und lokale Stabilisierung – 14.12.2026

- **Git-Baseline:** Der VS-Code-Zähler hatte 183 Einträge angezeigt. Die aktuelle vollständige Porzellanaufnahme enthält 187 Datei-Einträge: 51 geänderte getrackte Dateien, 136 ungetrackte Dateien, davon 120 lokale Dateien unter `work/` und 16 neue Dateien außerhalb dieses Ordners. Es gibt 0 Löschungen, 0 gestagte Dateien, 0 Konflikte und 0 lokale Commits vor bzw. 0 Commits hinter dem Upstream. Lokaler Branch und Upstream sind `codex/platform-design-20261212`; HEAD, `origin` und der nach erfolgreichem Fetch aktualisierte Remote-Stand stimmen mit `39dcf5e20d153e489062a5560cbf1f9cabdc351c` überein. Die Differenz zur früheren 183-Anzeige ist ein anderer/älterer VS-Code-Dateistand, kein Commit-Rückstand.
- **Bewertung und Trennung:** Die getrackten Änderungen betreffen Website-Design und Responsivität, Creator-Dashboard, Integrationsübersicht, Widget- und Studio-Speicherpfade, Backend-/Versionsschutz, automatisierte Tests, lokale PG18-/Browser-Teststarter, Launcher-Testbuild und den zentralen Abschlussbericht. Die 120 Dateien in `work/` sind lokale Designaufnahmen, Messmanifeste und Capture-Hilfsskripte; sie bleiben außerhalb von Produktcommits. `docs/operations/DESIGN_SYSTEM_REVIEW_2026-12-12.md` verweist auf diese lokalen Aufnahmen und bleibt als redundanter lokaler Nachweis zurück. `docs/operations/TIKTOK_APP_REVIEW_VIDEO_SCRIPT.md` sowie die geänderten Rechtstextdateien `pages/datenschutz.html`, `pages/nutzungsbedingungen.html` und `pages/tiktok.html` bleiben getrennt und werden nicht veröffentlicht, solange die Rechtstexte nicht freigegeben sind. Es wurden keine Dateien gelöscht. Die beiden bestehenden Stashes bleiben unverändert: `66fa66614cafdad7643cfe9aa55202aeb80d020a` und `b921c208b9c1508e2695262616a97ce2a00f1964` (letzterer enthält den früheren 265-Datei-WIP-Stand). Der .git-Verlauf wurde nicht umgeschrieben.
- **Sicherung:** Alle 187 zum Stand vor der Git-Verarbeitung geänderten/neuen Dateien wurden außerhalb des Repositorys mit relativen Pfaden kopiert und einzeln gegen das Original per SHA-256 verifiziert. Produkt-WIP, separate TikTok-/Rechtstextdateien und `work/` liegen in getrennten Bereichen. Ziel: `%LOCALAPPDATA%\CFS-Zockt\phase11-source-backup-final-20261214`; das überprüfte Manifest `SHA256_MANIFEST.csv` liegt im Zielordner, der vollständige Manifest-Hash ist in der abschließenden Übergabe aufgeführt. Die Sicherung enthält keine erkannten Zugangsdaten, Provider-Tokens oder privaten Schlüssel; die Secret-Mustersuche traf ausschließlich Regex-/synthetische Testfixture-Texte.
- **Tatsächliche Stabilisierung:** Die lokalen Teststarter verweigern geerbte Cloud-/Datenbankverbindungen, verwenden ausschließlich explizit isolierte Loopback-PG18-/Website-Endpunkte und synthetische Konten. Ein gefundener Bereinigungsrandfall wurde korrigiert: Das Wegwerfverzeichnis wird nur noch entfernt, wenn sowohl das Ende des eigenen Website-Prozesses als auch der PostgreSQL-Stop und die Entfernung der Passwortdatei bestätigt wurden. Nicht bestätigte Stopps lassen die Diagnose-/Datenverzeichnisse zur sicheren Prüfung bestehen.
- **Regression:** `npm.cmd run check` vollständig PASS nach der Stabilisierung; darin eingeschlossen sind die neuen Owned-Process-, Teststarter-, Dashboard-Batch-, Mobile-Hilfe-, Widget-, Studio-, Provider- und PowerShell-5.1-Verträge. Zusätzlich: `node scripts/test-integration-filter-browser.mjs` PASS; `node scripts/test-integration-status-concurrency.mjs` PASS; `node scripts/test-public-design-browser.mjs` PASS mit 20 öffentlichen Ansichten, 4 Breiten, 0 axe-core-Verstößen und ohne Browserfehler/Überläufe; `npm.cmd run test:audio-mixer` PASS einschließlich synthetischer Audioverarbeitung und verzögerter Upload-/Übergabeprobe; Launcher `npm.cmd --prefix launcher test` PASS (25/25) und `npm.cmd --prefix launcher run check` PASS (4/4). `git diff --check` meldet keine Whitespacefehler; Git weist nur auf die konfigurierte LF/CRLF-Konvertierung mehrerer bestehender Dateien hin.
- **Grenzen der Abnahme:** In diesem Lauf wurden kein PostgreSQL-Server, keine Migrationen und keine authentifizierte Browser-Suite gestartet. Die isolierte authentifizierte PG18-/Browserabnahme sowie sichtbare Electron-/OBS-Prüfung bleiben dem normalen Windows-Benutzerkontext vorbehalten. Automatisierte Vertragstests werden nicht als Ersatz für diese persönliche Laufzeitabnahme ausgegeben.
- **Release-Stand:** Zu diesem Berichtsnachtrag sind noch keine neuen Commits oder Pushes erfolgt. Der Branch-Workflow `Website checks` ist für Pushes auf `codex/platform-design-20261212` konfiguriert. Production, Render, Neon, Providerportale und TikTok-Review-Konfiguration wurden nicht angesprochen; keine Migration, Zahlung, Veröffentlichung oder Live-Aktion wurde ausgeführt. Nach dem finalen, expliziten Staging der geprüften Produktdateien werden Commit- und CI-Nachweise nachgetragen. `work/`, der redundante lokale Reviewbericht und die vier getrennten TikTok-/Rechtstextdateien bleiben ungestaged.

#### Phase 11 – GitHub-CI-Nachtrag

- Die vier gezielt zusammengestellten Phase-11-Commits wurden auf denselben Branch gepusht: `638bb10`, `560ea60`, `986a82e` und `9c10267` (HEAD `9c10267b76f33af9a85e58b1c5608ade78d40b55`).
- GitHub Actions-Lauf 860 schlug in `npm run check` fehl, weil `scripts/test-mobile-guide-overlap.mjs` Chromium startete, bevor der Workflow den Browser installierte. Das war ein Reihenfolgefehler im Workflow, kein fehlender Testfall.
- `.github/workflows/check.yml` installiert Chromium jetzt unmittelbar nach `npm ci` und vor `npm run check`; die spätere doppelte Installation wurde entfernt. Der erneute lokale Regressionstest und ein neuer GitHub-Lauf stehen noch aus.
- Keine Production-, Render-, Neon-, Provider- oder Datenbankaktion wurde ausgeführt.
- Nach der Workflowkorrektur lief `npm.cmd run check` lokal vollständig mit Exitcode 0 durch. Der Browserfall `scripts/test-mobile-guide-overlap.mjs` bestand mit 12 Fällen; die gesamte eingetragene Regression einschließlich PowerShell-5.1-Prüfung bestand. Die erneute GitHub-CI-Ausführung folgt über den untenstehenden Workflow-Commit.

#### Phase 11 – Korrektur des Website-Studio-Publish-Blockers

- GitHub Actions-Lauf 861 bestätigte die Workflowkorrektur: Chromium-Installation und vollständige `npm run check`-Kette bestanden; auch die isolierten PostgreSQL-Registrierungs-, Recovery-, Backup/Restore- und Audio-Studio-Prüfungen waren erfolgreich.
- Der anschließende Website-Studio-Playwright-Lauf fand einen echten Fehler: Nach gespeichertem Entwurf blieb „Veröffentlichen“ deaktiviert. `assets/js/website-studio.js` markierte noch das eingereichte JSON als Referenz, obwohl der Server das gespeicherte Dokument zurückliefert und normalisieren kann. Der Dirty-Status verwendet jetzt den tatsächlich persistierten Antwortstand; Änderungen, die während des Speicherns entstehen, bleiben weiterhin als ungespeichert erkennbar.
- `scripts/test-website-studio-playwright.mjs` prüft jetzt ausdrücklich, dass nach erfolgreichem Speichern und ohne neuere Bearbeitung die Veröffentlichen-Schaltfläche aktiv ist, bevor der Test die Veröffentlichung ausführt.
- CI 861 endete dadurch beim gezielten Website-Studio-Veröffentlichungsablauf mit Timeout; die nachfolgenden Migrations- und Gesamtbrowserprüfungen liefen nicht. Lokale vollständige Regression war vor dieser neuen Produktkorrektur PASS; erneute Regression und vollständiger PG18-CI-Lauf folgen.
- Nach dieser Produktkorrektur lief `npm.cmd run check` erneut lokal vollständig mit Exitcode 0 durch. Der echte PG18-/Playwright-Veröffentlichungsablauf wird im nächsten GitHub-Lauf ausgeführt; er benötigt die isolierte PostgreSQL-Datenbank aus dem CI-Dienst.

#### Phase 11 – authentifizierte Browsermatrix

- GitHub Actions-Lauf 862 bestand `npm run check`, Beta-Schema-Vertrag, Launcher/OBS-Simulationen, isolierte PG18-Registrierung/Recovery/Readiness, Legacy-/Backup-Restore, Migration-040-Rehearsal, Audio Studio und den kompletten Website-Studio-Veröffentlichungs-/Medienisolationstest.
- Die authentifizierte Browsermatrix erreichte 440 von 456 Fällen. Der letzte Fehler war ein Timeout im Widget-Studio-Startpfad `?platform=obs&open=create&quick=manual`, bevor der manuelle Zähler-Katalog erschien. Der Test meldete bisher zu wenig Seitenzustand für eine sichere Ursachenbestimmung.
- `scripts/test-authenticated-browser.mjs` wartet an diesem konkreten Kaltstart nun bis zu 18 Sekunden und gibt bei weiterem Timeout URL, aktiven View, Typenkatalog, Buttonzustand und UI-Meldung aus. Das ändert keine Berechtigungen oder Produktdaten und schwächt keine fachliche Assertion.
- Der gezielte Syntaxcheck des geänderten Testskripts und `git diff --check` bestanden. Erneute vollständige Regression sowie erneuter PG18-/Browser-CI-Lauf folgen.
- Nach Ergänzung der Timeout-Diagnose bestanden `node --check scripts/test-authenticated-browser.mjs`, `git diff --check` und die vollständige lokale `npm.cmd run check`-Kette erneut mit Exitcode 0. Die PG18-abhängige authentifizierte Browsermatrix ist lokal nicht wiederholbar; der nächste Push führt sie erneut in der isolierten CI-Datenbank aus.

#### Phase 11 – Widget-Studio-Erstellung tatsächlich wiederhergestellt

- CI 863 zeigte im Timeout-Diagnosezustand: URL und `view=create` waren korrekt, der Katalog enthielt `manual_counter`, aber `#wsCreateWidget` existierte nicht. Der derzeitige Renderer verließ sich an dieser Stelle frühzeitig, weil der frühere Template-Grid-Container aus dem HTML entfernt worden war.
- `pages/widget-studio.html` enthält nun eine sichtbare Erstellen-Aktion im vorhandenen Auswahlbereich mit klarer Kennzeichnung „privater Entwurf“ und ohne automatische Veröffentlichung. `assets/js/widget-studio.js` aktiviert sie anhand der Verfügbarkeit des ausgewählten Typs und ruft die bestehende konto-gebundene Entwurfsanlage auf.
- `scripts/test-authenticated-browser.mjs` prüft jetzt zusätzlich, dass die Aktion für den verfügbaren manuellen Zähler aktiviert ist, bevor der Test den Entwurf anlegt und die +5-Steuerung prüft.
- Syntaxprüfung und vollständige lokale Regression folgen; die praktische PG18-/Browsermatrix wird erneut über CI ausgeführt.
- Der Diagnose-Push CI 863 bestätigte schließlich die Ursache: Im Widget Studio waren `view=create` und der manuelle Zähler korrekt sichtbar, aber der Erstellungsbutton fehlte tatsächlich. Diese konkrete Lücke wurde mit dem Button im vorhandenen Auswahlbereich behoben.
- Nach der Produktkorrektur bestanden `node --check` für beide geänderten JavaScript-Dateien, `git diff --check` und `npm.cmd run check` vollständig mit Exitcode 0. Die lokale Regression prüfte außerdem die aktualisierte HTML-Integrität (57 normale Seiten, 2502 eindeutige IDs, keine fehlenden lokalen Assets).
- CI 864 bestätigte, dass der neue Erstellen-Button vorhanden und aktiviert ist; der Browser klickte ihn, erreichte aber den manuellen Editor nicht. Die konkrete Ursache des folgenden Schritts ist noch nicht sicher aus dem bisherigen Log erkennbar. Die Playwright-Prüfung wurde deshalb an genau dieser Stelle um einen begrenzten Wait und UI-Fehlerdiagnose ergänzt (Meldung, aktueller View, Widgetname, Save-State und Sichtbarkeit des Manual-Controls).
- Die angepasste Timeoutdiagnose bestand lokal mit `node --check`, `git diff --check` und vollständigem `npm.cmd run check` (Exitcode 0; PowerShell 5.1: 13 Skripte). Die nächste CI-Ausführung soll die konkrete Antwort des Widget-Erstellungsvorgangs und den daraus resultierenden Editorzustand protokollieren.
- CI 865 bestätigte auch den Widget-Erstellungsablauf: Die Anwendung wechselte in den Editor, speicherte „Manueller Zähler · Entwurf“ und zeigte `#wsManualCounterControl` sichtbar. Der verbleibende Timeout war ausschließlich der unzitierte numerische CSS-Attributselektor im Test (`[data-manual-counter=5]`), der im Browser einen Selektorfehler auslöst. Der Selektor ist jetzt korrekt als `[data-manual-counter="5"]` geschrieben; die +5-Wertänderung bleibt danach weiterhin ausdrücklich geprüft.

#### Phase 11 – abschließender GitHub-CI-Nachweis

- GitHub Actions-Lauf 866 für Commit `efbfef776fe6e5d06f5c9f862a1149d17976542e`: **SUCCESS**. Erfolgreich waren `npm run check`, Beta-Schema-Vertrag, Launcher/OBS-Read-only-Simulationen, sämtliche isolierten PostgreSQL-18-Registrierungs-, Recovery-, Backup/Restore- und Schema-Rehearsals (einschließlich Entwürfe 037–040), Audio Studio, Website Studio, die authentifizierte Browsermatrix sowie Desktop-/Mobile-Lighthouse.
- Damit ist der zuvor fehlende Website-Studio-Publish-Aktivierungsfehler behoben; manuelles Widget-Anlegen, Editoröffnung und +5-UI-Prüfung liefen in der authentifizierten Browsermatrix erfolgreich. Der Browser-Testselektor für den Zahlenwert ist jetzt gültig zitiert.
- Gepushter Stand: Branch `codex/platform-design-20261212`, HEAD `efbfef776fe6e5d06f5c9f862a1149d17976542e`, lokal `0 ahead / 0 behind`. Es wurden weder PR, Merge, Staging-Deployment, Datenbankmigration noch Provider-/Production-Aktion ausgelöst.
- Weiterhin bewusst lokal und ungestaged: vier separate TikTok-/Rechtstextdateien, `work/`-Nachweise und `docs/operations/DESIGN_SYSTEM_REVIEW_2026-12-12.md`. Sie wurden durch die Phase-11-Commits nicht übernommen.

## Phase 12 – Launcher-Paketierung, OAuth-Reviewhost und Staging-Vorbereitung (14.12.2026)

### Tatsächliche Codeänderungen

- `launcher/src/package-assets.js` ergänzt die Paketierungsprüfung. Der freigegebene Markenmaster `codex_handover/brand/cfs-zockt-mark-clean.png` wird bytegleich unter `resources/codex_handover/brand/` abgelegt, wie es der relative Pfad des vorhandenen Launcher-HTML verlangt. Lokale HTML- und CSS-Referenzen werden vor Manifest-Erstellung auf vorhandene Dateien und Paketgrenzen geprüft; fehlende oder aus dem Paket ausbrechende Referenzen lassen den Build fehlschlagen.
- `launcher/scripts/build-local-test.cjs` verwendet diese Prüfung vor dem Erstellen des SHA-256-Manifests und gibt Startdatei, Manifestpfad und Anzahl geprüfter Renderer-Referenzen aus.
- `launcher/test/package-assets.test.mjs` prüft das tatsächliche Renderer-HTML, die Byteidentität des Logos und dass ein fehlendes Logo erkannt wird.
- `launcher/test/electron-smoke.mjs` kann mit `CFS_LAUNCHER_TEST_BUILD_DIR` den gepackten Build selbst starten, prüft vorher alle Manifest-Hashes und verwendet ausschließlich einen synthetischen Loopback-HTTP-Dienst. Das Standard-Smoke-Verhalten bleibt erhalten.
- `src/provider-oauth.js` unterstützt optional eine exakte, kommaseparierte `TWITCH_REDIRECT_URIS`-Liste analog zum bestehenden TikTok-Reviewhost. Der Wert ist standardmäßig leer; HTTPS, der festgelegte Twitch-Callback-Pfad und die passende Anfrage-Origin bleiben Pflicht. `.env.example` und `scripts/test-provider-architecture.mjs` dokumentieren und testen den Zusatzhost sowie Ablehnungen fremder Origins und falscher Pfade.
- Keine Website-/Widget-Speicherlogik, OAuth-Zugangsdaten, Produktion, Datenbanken, DNS, Render- oder Providerkonfiguration geändert.

### Testergebnisse und Launcher-Testbuild

- Baseline vor den Änderungen: `npm.cmd run check` PASS.
- Nach den Änderungen: vollständiges `npm.cmd run check` PASS, Exitcode 0; darin auch OAuth-Origin-/Redirect-Verträge, Sicherheits- und Funktionsregressionen sowie PowerShell 5.1 (13 Skripte).
- `launcher`: `npm.cmd test` PASS, 26/26; `npm.cmd run check` PASS, 5/5. Der neue Paketressourcentest besteht.
- Lokaler reproduzierbarer Testbuild für den Quellstand aus Phase 11 plus den vorstehend beschriebenen Phase-12-Änderungen:
  - Start: `C:\Users\cstau\AppData\Local\Temp\CFS-Zockt-Launcher-Testbuild-efbfef77-phase12\electron.exe`
  - Manifest: `C:\Users\cstau\AppData\Local\Temp\CFS-Zockt-Launcher-Testbuild-efbfef77-phase12\SHA256_MANIFEST.txt` (88 Dateieinträge)
  - SHA-256 Manifestdatei: `F014A7F74C2AECEDB380D3D95D03D25DEA00CF3F33A77C1F185F33CC9F60DC48`
  - SHA-256 `electron.exe`: `231AB12BB3B6DBE647855F969D282920A8544968510F6274311BA06DA406A63D`
  - SHA-256 gepacktes CFS-Logo: `7C504781B2FDA4F9FC66D1C5D596FF013F13CF8DF9C3F2A502823877F8B06509`
  - Der Smoke-Lauf hat alle 88 Manifestdateien erfolgreich verifiziert. Der anschließende Electron-Prozess wurde durch den Windows-Restricted-Token/AppContainer-Zugriff blockiert (fehlender Zugriff des AppContainer auf die Electron-Runtime). Es wurden keine ACLs verändert und keine Sandbox-/Sicherheitsgrenzen umgangen. Der sichtbare Start dieses Builds ist daher **nicht** abgenommen.
- Normaler Windows-Benutzer-Testbefehl, aus der Repositorywurzel; er prüft zuerst alle Manifestdateien und startet dann genau diesen Build gegen einen nur an Loopback gebundenen synthetischen Testdienst:
  ```powershell
  $env:CFS_LAUNCHER_TEST_BUILD_DIR = 'C:\Users\cstau\AppData\Local\Temp\CFS-Zockt-Launcher-Testbuild-efbfef77-phase12'
  npm.cmd --prefix launcher run smoke:build
  if ($LASTEXITCODE -ne 0) { throw 'Launcher-Paket-Smoke fehlgeschlagen' }
  ```

### Render-/Reviewhost-Prüfung (nur lesend)

- Render-Verbindung zeigt `cfs-zockt-staging` (`srv-dbqn7gon74is73cn7umg`), Repository `cstaudy/CFS-zockt-Website-Neu`, Branch `codex/platform-design-20261212`, Frankfurt, Free-Tarif, eine Instanz, `autoDeploy=no`, Render-URL `https://cfs-zockt-staging.onrender.com`; Build- und Startbefehle sind `npm ci --omit=dev --ignore-scripts --no-audit --no-fund` und `npm start`.
- Der aktuelle Live-Deploy ist `dep-dcejkrd9el5s73avs4s0` auf `39dcf5e20d153e489062a5560cbf1f9cabdc351c`. Das bestätigt die gemeldete Abweichung zum gesicherten Quellcommit `efbfef776fe6e5d06f5c9f862a1149d17976542e`. Ein Push allein deployt wegen `autoDeploy=no` nicht automatisch.
- Variablen wurden nur als Namen gelesen. `DATABASE_URL`, `APP_BASE_URL`, `TIKTOK_REDIRECT_URI`, `TWITCH_REDIRECT_URI`, Token-/Session-Schlüssel und weitere Konfigurationsnamen sind im Serviceinventar aufgeführt; Werte, verknüpfte Environment Groups, tatsächlicher Neon-Zielhost, Datenbankisolation und registrierte OAuth-Callbackwerte sind damit **nicht verifiziert**. Keine Secrets ausgelesen.
- Für `review.cfs-zockt.de` unterstützt die Anwendung jetzt die notwendige exakte Zusatz-Origin- und Twitch-Callback-Auswahl; TikTok-Zusatzcallbacks existierten bereits. Vor Nutzung müssen Betreiber die Origin `https://review.cfs-zockt.de`, Twitch-Callback `https://review.cfs-zockt.de/auth/twitch/callback` und TikTok-Callback `https://review.cfs-zockt.de/api/auth/tiktok/callback` ausdrücklich in der ausschließlich dafür vorgesehenen Staging-Konfiguration und den jeweiligen Providerportalen freigeben. TikTok-Akzeptanz bleibt offen. DNS-/Render-Domain, Cookie-Verhalten, CSRF/Origin, OAuth-Rückweg und Datenbankisolation müssen anschließend praktisch geprüft werden. `Secure; SameSite=Lax` ist für die vorhandenen Sessions gesetzt; Sessioncookies haben kein Domainattribut und bleiben daher hostgebunden.
- Deploymentplan: vorab Staging-Datenbankhost/Isolation und Backup-/Restore-Nachweis bestätigen, den genauen Quellcommit samt CI und Konfigurationsfreigabe festhalten, dann nur nach Betreiberfreigabe manuell auf den bestehenden Service deployen. Rollback-Ziel ist der noch aktive Deploy `dep-dcejkrd9el5s73avs4s0` / Commit `39dcf5e…`; danach Readiness, Health und Browser-Kernwege prüfen. Dieser Plan wurde nicht ausgeführt; kein Deployment, keine Migration, DNS- oder Provideraktion fand statt.

### Widget Studio und nächste persönliche Prüfung

- Die Phase-11-Korrektur des manuellen Widget-Erstellungsbuttons bleibt erhalten. CI 866 hatte die authentifizierte Browsermatrix bereits bestanden; diese Phase hat Widget-Produktlogik nicht geändert und behauptet keine neue praktische Widget-Abnahme.
- PC-Codex kann nach Start der isolierten lokalen Website mit dem synthetischen Creator `http://127.0.0.1:10001/pages/widget-studio.html` öffnen: manuellen Zähler als privaten Entwurf erstellen, Titel/Farbe/Animation ändern, speichern, Seite neu laden und Konfiguration kontrollieren, Vorschau öffnen, erst danach ausdrücklich veröffentlichen; mit zweitem Testkonto prüfen, dass der Entwurf verborgen ist; veröffentlichten Zähler erhöhen/zurücksetzen und die UI nach Neuladen gegen den gespeicherten Wert prüfen. Timer separat erstellen und Start/Pause/Reset samt Reloadverhalten kontrollieren. Für Browserquellen nur die im Editor erzeugte URL verwenden und sie vor Veröffentlichung nicht öffentlich teilen.

### Git-/Freigabestand

- Phase-12-Ausgangs-HEAD war `efbfef776fe6e5d06f5c9f862a1149d17976542e`. Die Phase-12-Codeänderungen sind ein getrenntes, gezielt geprüftes Paket; der konkrete GitHub-/CI-Stand wird bei der Übergabe anhand des tatsächlich erreichten Zustands ausgewiesen.
- Das gezielte `git add` der zehn geprüften Phase-12-Dateien wurde von der Workspace-Berechtigung mit `fatal: Unable to create '.git/index.lock': Permission denied` abgewiesen. Es wurde keine Lockdatei entfernt und keine ACL-/Sandboxänderung versucht. Phase-12-Dateien und dieser Nachtrag bleiben uncommitted; Push, PR und CI für diese Änderungen fanden nicht statt.
- Die vier zurückgehaltenen TikTok-/Rechtstextdateien, `work/` und die bestehende Designreview-Datei blieben unangetastet. Dieses Kapitel ergänzt ausschließlich den zentralen Abschlussbericht.

## Phase 13 – Sicherung, gezielte Git-Übernahme und nächste Abnahme (14.12.2026)

### Phase-12-Dateisicherung

- Vor der Git-Übernahme wurden genau die zehn vorgesehenen Dateien einzeln nach `C:\Users\cstau\AppData\Local\CFS-Zockt\phase13-backup-efbfef77-20261214\source\` kopiert und jede Kopie per SHA-256 mit der Arbeitskopie verglichen. Das separate Manifest liegt unter `phase12-source.sha256` im Sicherungsordner.
- Der lokale Launcher-Testbuild wurde zusätzlich von `%TEMP%` in `C:\Users\cstau\AppData\Local\CFS-Zockt\phase13-backup-efbfef77-20261214\launcher-build\` kopiert. Alle 88 Manifestdateien bestanden erneut den Hashvergleich; Manifest-SHA-256 bleibt `F014A7F74C2AECEDB380D3D95D03D25DEA00CF3F33A77C1F185F33CC9F60DC48`. Der Build umfasst 375.932.579 Bytes. Quelle wurde erhalten.

### Commits und Synchronisierung

- `73de26295b5710326d8982d922bef258edc71bd0` – `fix(launcher): package and verify local brand assets` (sechs gezielte Launcher-Dateien).
- `51942e98382b1a467944214356c1c1c2dd220041` – `feat(oauth): allow explicit Twitch review callback` (`.env.example`, Vertragstest und OAuth-Resolver).
- Beide Commits wurden ohne Force-Push auf `codex/platform-design-20261212` übertragen. Lokaler und entfernter HEAD sind `51942e98382b1a467944214356c1c1c2dd220041`, 0 voraus / 0 zurück. GitHub Actions-Lauf 867 für diesen Push ist **SUCCESS**.
- Noch lokal und nicht aufgenommen: `docs/operations/TIKTOK_APP_REVIEW_VIDEO_SCRIPT.md`, `pages/datenschutz.html`, `pages/nutzungsbedingungen.html`, `pages/tiktok.html`, `docs/operations/DESIGN_SYSTEM_REVIEW_2026-12-12.md` und `work/`. Keine Secrets, privaten Testdaten oder Buildartefakte wurden dem Branch hinzugefügt.

### Launcher-Build für PC-Codex

- Dauerhafter Startpfad: `C:\Users\cstau\AppData\Local\CFS-Zockt\phase13-backup-efbfef77-20261214\launcher-build\electron.exe`.
- Manifest: `C:\Users\cstau\AppData\Local\CFS-Zockt\phase13-backup-efbfef77-20261214\launcher-build\SHA256_MANIFEST.txt`; SHA-256 wie oben.
- Smoke-Aufruf aus der Repositorywurzel im normalen Windows-Benutzerkontext:
  ```powershell
  $env:CFS_LAUNCHER_TEST_BUILD_DIR = 'C:\Users\cstau\AppData\Local\CFS-Zockt\phase13-backup-efbfef77-20261214\launcher-build'
  npm.cmd --prefix launcher run smoke:build
  if ($LASTEXITCODE -ne 0) { throw 'Launcher-Paket-Smoke fehlgeschlagen' }
  ```
- Erwartung: Meldung `Packaged launcher manifest PASS: 88 files verified.` gefolgt von `Electron smoke PASS` mit Electron 45.5.0 und erfüllten safeStorage/IPC/Renderer-Prüfungen. Das Testprogramm verwendet ein temporäres Profil und einen Loopback-Simulationsdienst; es fordert keine persönlichen Zugangsdaten, Providerverbindungen oder OBS-Schreibaktionen an. Direktstart ohne Smoke-Test öffnet den Launcher im nicht konfigurierten Zustand. Die verwaltete Restricted-Token-Umgebung konnte das AppContainer-Electron nicht starten; persönliche sichtbare Windows-Abnahme bleibt deshalb offen.

### Qualität und offene Phase-13-Arbeit

- Die lokale vollständige `npm.cmd run check`-Regression, Launcher-Tests (26/26) und Launcher-Check (5/5) waren nach den Phase-12-Codeänderungen erfolgreich; GitHub-CI 867 ist ebenfalls erfolgreich.
- Die nachfolgende vollständige UI-/Designharmonisierung, Dashboard-/Admin-Ausbau und praktische lokale Widget-/Launcher-/OBS-Abnahme sind in dieser Phase noch nicht abgeschlossen. Externe Callbackwerte, Environment Groups und Staging-Datenbankziel bleiben unbestätigt. Es gab kein Render-Deployment, keine DNS-/Provideränderung, keine Migration und keine Produktionsaktion.

### Launcher UI-Fertigstellung – Projektkontext und kleine Fenster

- `launcher/main.js` begrenzt die bereits vorhandenen Projekt-ID- und Projekttitel-Felder aus dem Exportmanifest auf 120 bzw. 160 Zeichen, bevor der Jobzustand an den Renderer geht.
- `launcher/renderer/index.html` und `renderer.js` zeigen Job-ID, Typ, Projekttitel und Projekt-ID an. Nicht zugeordnete Jobs zeigen „Kein Projekt zugeordnet“. Der Projekttitel wird ausschließlich über `textContent` ausgegeben; ein synthetischer HTML-Payload erzeugte keine DOM-Elemente oder Eventhandler.
- `launcher/renderer/styles.css` beseitigt die 760-px-Mindestbreite, ergänzt responsive Fakten-/Projektfelder und stapelt die Marken-Kopfzeile unter 480 px in einem lesbaren Raster. Browseransicht bei 1280 px und 390 px geprüft; letzterer Screenshot wurde nach einer Sichtkontrolle der Titelumbrüche neu erstellt.
- Neue praktische Renderer-Prüfung `scripts/test-launcher-renderer-ui.mjs` lädt die echte lokale Launcher-HTML-/CSS-/JS-Oberfläche in Chromium mit ausschließlich synthetischen Testzuständen. Sie prüft Projektbezug, Textausgabe gegen XSS, Projekt-ID, Konsolenfehler und horizontalen Überlauf und erstellt nur lokale Temp-Screenshots unter `%TEMP%\cfs-launcher-renderer-phase13\`.
- Ergebnisse: `node scripts/test-launcher-renderer-ui.mjs` PASS für Desktop und Smartphone; `npm.cmd --prefix launcher test` PASS, 26/26; `npm.cmd --prefix launcher run check` PASS, 5/5; vollständiges `npm.cmd run check` PASS einschließlich des neuen Renderer-Browserlaufs, 13 PowerShell-Skripte sowie bestehender Projektregressionen. `git diff --check` PASS. Die Anzeige prüft synthetische Daten, nicht den echten sichtbaren Electron-Prozess oder die Website-3-Serververbindung.
- Launcher-Änderung wurde als `4aad7d11547fd0482a2cb2fe6a945927420ad822` (`feat(launcher): surface project context responsively`) auf `codex/platform-design-20261212` gepusht. GitHub Actions-Lauf 868 für diesen Commit: **SUCCESS**; vollständiger Job einschließlich `npm run check`, Launcher-/OBS-Simulation, isolierter PostgreSQL-18-Prüfungen, authentifizierter Browsermatrix und Desktop-/Mobile-Lighthouse erfolgreich. Dies ist ein Feature-Branch-Push, kein PR, Merge oder Deployment.
- Lokale Renderer-Screenshots liegen unter `%TEMP%\cfs-launcher-renderer-phase13\1280x900.png` und `390x844.png`; sie zeigen nur synthetische Testzustände und wurden nicht committed.
- Weiter offen: sichtbarer Windows-Electron-Smoke im normalen Benutzerkontext (die verwaltete Restricted-Token-Umgebung blockierte Electron), reale isolierte Website-/PostgreSQL-Kopplung, OBS-Lesehandshake und Widget-Erstellung/Speicherung/Wiederöffnen/Counter/Timer/Browserquelle. Diese Funktionen sind nicht durch den synthetischen Renderer-Test abgenommen. Die breite individuelle Design- und Funktionsharmonisierung der übrigen Studios sowie Creator Dashboard und Admin Center ist noch nicht abgeschlossen. Externe Callbackwerte, Environment Groups und Staging-Datenbankziel bleiben unbestätigt; kein Deployment, keine DNS-/Provideränderung, Migration oder Produktionsaktion wurde ausgelöst.

## BERICHT A – VS CODE – Entwicklungsphase 14 (14.12.2026)

### Tatsächliche Änderungen

- `assets/css/cfs-reference-system.css`: Das gemeinsame UI-Grundsystem erhält benannte H1–H3-Größen, ein einheitliches Überschriftengewicht und -tracking sowie gemeinsame Typografie für Fließtext, Labels und Tabellenköpfe. Die Regeln gelten nur für die bereits markierten Creator-/Studio-Arbeitsbereiche und erhalten die vorhandenen Speziallayouts.
- `scripts/run-local-codex-session.mjs`: Die isolierte Site erhält einen nur für diesen Prozess im Speicher erzeugten `LAUNCHER_DEVICE_SIGNING_SECRET`. Der interaktive lokale PostgreSQL-Lauf prüft jetzt synthetisch die Registrierung eines ausstehenden Geräts, ausdrückliche Creator-Paarung, kontogetrennte Gerätelisten, signierten Heartbeat und Widerruf samt anschließend abgewiesenem Heartbeat. Credential-Werte werden nicht ausgegeben.
- Derselbe Runner prüft freie Loopback-Ports vor der Anlage temporärer Ordner, entfernt und verifiziert die `initdb`-Passwortdatei direkt nach der Initialisierung und verifiziert nach dem Stop das Entfernen des kompletten Sitzungsordners. Ein erfolgreicher Durchlauf entfernt auch seinen Diagnostikordner; bei einem Fehler bleibt nur die bereinigte Diagnose zur Ursachenklärung erhalten.
- `scripts/test-local-codex-session-contract.mjs` und `scripts/test-cfs-design-system.mjs`: Verträge sichern die isolierte Launcher-Konfiguration, den Paarungs-/Widerrufsablauf, die Passwort- und Ordnerbereinigung, sowie die einmalige versionierte CSS-Einbindung jeder Website-Seite und die neue Typografiebasis ab.

### Tatsächliche Prüfungen

- `npm.cmd run check`: **PASS**. Vollständige lokale Repository-Regression inklusive Projektgrenzen, HTML-/Responsive-Verträgen, Studio-/Launcher-/Provider-Contracts, PowerShell-5.1-Syntax (13 Skripte) sowie vorhandener Browser- und Datenbank-Testverträge. Zwei Bash-spezifische PG18-Backup-Refusal-Prüfungen waren auf diesem Windows-Host mangels `bash` als übersprungen bzw. deferred ausgewiesen.
- Gezielte Syntaxprüfungen, `scripts/test-local-codex-session-contract.mjs`, `scripts/test-cfs-design-system.mjs` und `git diff --check`: **PASS**. Der Designvertrag erfasste 57 öffentliche/Anwendungs-HTML-Seiten und 19 zentrale Tokens. Eine Seite mit bereits zurückgehaltener Rechtstextänderung hat weiterhin die vorhandene Cacheversion `v=4`, während die übrigen Seiten `v=5` laden. Sie wurde nicht verändert; der Test verlangt deshalb eine einzelne versionierte Einbindung je Seite, aber vereinheitlicht nicht eigenmächtig diese zurückgehaltene Rechtstextdatei.
- Tatsächlicher lokaler Browserlauf, datenbankfrei und nur an Loopback: Startseite und Login bei 1440, 768 und 390 CSS-Pixeln, insgesamt **6/6 HTTP 200**, kein horizontaler Überlauf. Die Screenshots liegen uncommitted unter `%TEMP%\cfs-phase14-visual-review\` (`home-1440.png`, `home-768.png`, `home-390.png`, `login-1440.png`, `login-768.png`, `login-390.png`). Externe Browser-Requests wurden blockiert. Der öffentliche Startseiten-/Login-Lauf deckt keine angemeldeten Dashboards ab.
- Der interaktive PG18-Runner wurde tatsächlich gestartet. `initdb` erzeugte den ausschließlich temporären Cluster; `pg_ctl` konnte im verwalteten Restricted-Token keinen Prozess starten (Windows-Fehlercode 87). Damit wurden Launcher-API-Paarung und authentifizierte Studioansichten in dieser Umgebung **nicht** praktisch ausgeführt. Die Diagnose bestätigte: Website nicht gestartet, PostgreSQL-Stoppzustand verifiziert, Bootstrap-Passwort entfernt, Sitzungsordner entfernt, `credentials_or_tokens_included=false`. Vorhandene andere `cfs-codex-interactive-*`-Ordner wurden nicht untersucht oder verändert. Keine externe oder produktive Datenbank wurde angesprochen.

### Implementierungs- und Integrationsmatrix

| Bereich | Tatsächlicher Stand im Quellcode | Callback / benötigte Konfiguration (Werte nicht geprüft) | Noch erforderlicher PC-Codex-Schritt |
|---|---|---|---|
| Twitch | OAuth und öffentliche Helix-Projektion vorhanden; EventSub-Validierung vorhanden, Ingestion standardmäßig aus und erzeugt keine Subscriptions | `/auth/twitch/callback`; `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TWITCH_REDIRECT_URI`, optional `TWITCH_REDIRECT_URIS`, `SESSION_SECRET`, `PROVIDER_TOKEN_KEY`; für EventSub zusätzlich `TWITCH_EVENTSUB_SECRET` und ausdrückliches `TWITCH_EVENTSUB_INGESTION_ENABLED` | Im Twitch-Portal exakt registrierte HTTPS-Callback-URL und Scopes kontrollieren; Testautorisierung nur mit Kontofreigabe |
| TikTok | OAuth, konto-gebundene Leseprojektion und Review-/LIVE-Grenzen implementiert; keine inoffizielle Abfrage | `/api/auth/tiktok/callback`; `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, optional `TIKTOK_REDIRECT_URIS`, `SESSION_SECRET`, `PROVIDER_TOKEN_KEY` | TikTok-App-Review/Freigaben, Callback und genehmigte Scopes im Portal prüfen; keine Einreichung/Autorisierung in dieser Phase |
| YouTube | OAuth-Lesezugriff und offizielles öffentliches Read Model implementiert; kein Upload-/Live-Scope | `/auth/youtube/callback`; `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI`, `SESSION_SECRET`, `PROVIDER_TOKEN_KEY`; öffentlicher Read: `YOUTUBE_API_KEY` plus genau ein Kanal-Selector | Google-Portal-Callback, genehmigte Read-Scopes und tatsächliche Kanalzuordnung persönlich prüfen |
| Instagram | Meta Business Login / konto-gebundener Lesezugriff implementiert; keine Veröffentlichung oder Nachrichten | `/auth/instagram/callback`; `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_REDIRECT_URI`, `SESSION_SECRET`, `PROVIDER_TOKEN_KEY` | Meta-App-Modus, Business-Berechtigungen, Konto-Eignung und Callback bestätigen; persönliche Kontofreigabe |
| Facebook | Getrennte Read-only-Integration im Code vorhanden; Publish-/Stream-Scopes sind ausgeschlossen | `/auth/facebook/callback`; `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_REDIRECT_URI`, `SESSION_SECRET`, `PROVIDER_TOKEN_KEY` | Meta-App-Konfiguration und erforderliche Read-Freigaben kontrollieren; nicht autorisiert |
| Discord | Öffentlicher, konfigurierbarer Community-Widget-Leseweg; Discord-OAuth/Bot-Aktivierung nicht Teil des Flows | `DISCORD_GUILD_ID`, `DISCORD_WIDGET_ENABLED` | Nur öffentliche Widget-Einstellung und Einladung prüfen; keine OAuth-Anmeldung |
| OBS | Status-/WebSocket-Anschluss im Server und Launcher vorhanden; praktischer Handshake hier nicht erreicht | `OBS_WEBSOCKET_URL` oder `OBS_WS_URL`; lokal eingestellte OBS-WebSocket-Adresse/Passwort bleiben persönliche Gerätekonfiguration | OBS-WebSocket lokal aktivieren, Launcher-Handshake im normalen Benutzerkontext prüfen; keine Firewallregel geändert |
| Launcher | Gerätepaarung serverseitig konto-gebunden; neuer Registrierungspfad benötigt den Signaturschlüssel | Server: `LAUNCHER_DEVICE_SIGNING_SECRET`; bestehender Legacy-Bridge-Modus bleibt aus | PC-Codex kann den neuen synthetischen Testablauf im lokalen Wegwerfcluster wiederholen, sobald PG18 im normalen Benutzerkontext startet. Keine Produktivschlüssel aus diesem Test ableiten |
| PayPal | Code hat getrennte Sandbox-/Live-Gates; in der Phase keine Bestellungen oder Provideraufrufe | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`, `PAYPAL_CATALOG_JSON`, `CFS_PAYPAL_SANDBOX_ACCEPTANCE`; Live benötigt separates Gate | Kein Sandbox-Kauf ohne gesonderte Freigabe. Live bleibt gesperrt |
| E-Mail | Resend-Versand implementiert; Verifikation/Reset setzt außerdem eine gültige `APP_BASE_URL` voraus | `RESEND_API_KEY`, `MAIL_FROM`, `APP_BASE_URL` | Absenderdomain und Rücksende-/Verifikationsfluss durch Kontoinhaber prüfen; keine E-Mail versandt |
| PlayStation | Launcher-Import/Synchronisierung vorhanden; Verbindungsstatus ist kein Nachweis einer autorisierten Providerverbindung | `PSN_PROVIDER`, `PSN_CLIENT_ID` (Statuskonfiguration) | Offizielle Portal-/Kontoberechtigung und persönliche Geräteverbindung prüfen; keine Zugangsdaten erhoben |
| Medienablage | Speicheradapter meldet lokale Ablage und unterscheidet bestätigte persistente Mounts | `ASSET_STORAGE_PROVIDER`, `ASSET_UPLOAD_ROOT`, optional `ASSET_STORAGE_BUCKET` | Tatsächliche Render-Persistenz, Limits, Backup/Restore und Deploymentbeständigkeit separat belegen; in dieser Phase nicht bestätigt |

### Abnahmegrenzen und nächste konkrete Schritte

- Die sechs Screenshots belegen nur die öffentliche lokale Startseite und den öffentlichen Login. Für Admin/Creator und Studios sind weiter autorisierte synthetische Konten plus normaler Windows-Benutzerkontext erforderlich.
- Der lokale PG18-Start ist in der aktuellen verwalteten Umgebung durch Restricted-Token-Fehlercode 87 blockiert. PC-Codex soll den interaktiven Einstieg im normalen Benutzerkontext ausführen; der Runner akzeptiert dabei nur Loopback und nutzt Migrationen 001–036. Der synthetische Launcher-Kreislauf läuft innerhalb derselben temporären Datenbank, sobald PG18 startet.
- Die tatsächlichen Render-Variablen, App-Portale, Provider-Autorisierungen, OBS-Verbindung und Medienpersistenz wurden nicht ausgelesen oder verändert. Kein OAuth, keine Zahlung, kein Stream, keine Migration, kein Provider- oder Deployment-Aufruf fand statt.
- Geprüfte Implementierung: exakt `assets/css/cfs-reference-system.css`, `scripts/run-local-codex-session.mjs`, `scripts/test-cfs-design-system.mjs` und `scripts/test-local-codex-session-contract.mjs` wurden nach Diff- und Secretprüfung gezielt committed und auf `codex/platform-design-20261212` gepusht. Commit: `f91e1523830c2208e6fee28490cb74a8aa6a1361`.
- GitHub Actions **Lauf 870: SUCCESS** für genau diesen Commit; Job `check` abgeschlossen. [Lauf 870](https://github.com/cstaudy/CFS-zockt-Website-Neu/actions/runs/49281951930). Kein PR, Merge oder Deployment wurde ausgelöst.
- Der Berichtsnachtrag wurde als gezielte Dokumentationsänderung mit `2dafbc759c0bc1ba6bea415ae932c72bf8a8843c` gesichert; GitHub Actions Lauf 871: **SUCCESS**. Die früher zurückgehaltenen Rechtstext-/TikTok-Änderungen, `work/` und die Designreview-Datei blieben aus beiden Commits ausgeschlossen.
## BERICHT A – VS CODE – Entwicklungsphase 15 (15.12.2026)

### PostgreSQL-Laufzeitdiagnose und interaktiver Einstieg

- `scripts/lib/owned-process.mjs`: optionale, auf die letzten 8.000 Zeichen begrenzte stdout/stderr-Erfassung ergänzt; der bisherige Standard mit geerbter Ausgabe bleibt unverändert. Spawnfehler bewahren ebenfalls vorhandene Teilausgaben und Timeoutstatus.
- `scripts/lib/postgres-process-diagnostic.mjs`: neue getrennte Diagnosedatensätze mit Prozessphase, ausführbarem Programmnamen, Exitcode, Signal, Timeout, bereinigter nativer Ausgabe und Fehlerklasse. `initdb`-Erfolg mit Token-Warnung, `pg_ctl`-Fehler, fehlender Serverstatus, Zeitüberschreitung und Spawnfehler werden unterschieden. Code 87/Restricted-Token wird als vermutete Ausführungsumgebungsbeschränkung markiert; ein generischer Zugriffsfehler bleibt unklassifiziert.
- `scripts/run-local-codex-session.mjs`: PostgreSQL-18.6-Versionsabfrage, Schreib-/Bereinigungsvorprüfung im eigenen Temp-Ordner, native Diagnose für `initdb`, `pg_ctl` und `pg_isready`, System-/Prozesskontext sowie Vorher-/Nachherzustand der ausschließlich eigenen Wegwerfdateien. Diagnoseausgaben redigieren URLs/Tokens und temporäre Benutzerpfade. Externe Datenbankvariablen bleiben verboten; Ports werden vor Ordnererstellung nur auf Loopback geprüft; fremde Prozesse werden nicht beendet.
- Tatsächlicher Lauf im verwalteten Benutzerkontext: PG 18.6 erkannt; Temp-Schreibprüfung bestanden; `initdb` Exit 0 und Cluster erfolgreich initialisiert, jedoch native Restricted-Token-Warnung protokolliert. `pg_ctl start` scheiterte mit Exit 1 und nativer Windows-Fehlercode-87-Meldung; Serverstatus Exit 3 bestätigte, dass kein Server lief. Der Lauf klassifiziert dies als mutmaßliche Ausführungsumgebungsbeschränkung, nicht als PostgreSQL-Schema-/Datenbankfehler. Website und Passwortdatei wurden nicht gestartet/erhalten; temporärer Cluster, Uploadordner und Passwortdatei wurden nachweislich entfernt. Website-/Login-/Launcher-E2E konnte in diesem Durchlauf deshalb nicht starten. Eine bereinigte Diagnose bleibt außerhalb des Repositorys unter `%LOCALAPPDATA%\Temp\cfs-codex-session-diagnostics-*`.
- Historischer Fehlerbefund bleibt getrennt: die ältere PC-Codex-Datei enthielt keine native `initdb`-Ausgabe. Der aktuelle Lauf zeigt, dass `initdb` trotz Warnung erfolgreich enden kann, während der spätere `pg_ctl`-Serverstart scheitert. Daraus wird keine rückwirkende Behauptung über die frühere initdb-Ursache abgeleitet.

### Regulärer Passwort-Login und Launcher-Prüfung

- `scripts/lib/local-password-login-acceptance.mjs`: neuer echter Chromium-/Playwright-Oberflächenablauf nur für Loopback, mit ausschließlich synthetischen Konten und gesperrten externen Browseranfragen. Er prüft falsches Passwort, CSRF-Origin-Abweisung, reguläre Creator-/Admin-Passwortanmeldung und Redirects, HttpOnly-/SameSite-Cookie, erlaubte Creator-Route, verbotenen Creator-Zugriff auf Admin, Admin-Zugriff, Logout mit serverseitigem Sessionwiderruf und erneute Anmeldung.
- `scripts/test-authenticated-browser.mjs`: dieser Ablauf wird zusätzlich zur vorhandenen Cookie-basierten Studio-Browsermatrix ausgeführt; die bestehende Matrix bleibt separater Testumfang. Für den synthetischen Creator wird vor dem Login-Test die Verifikation im isolierten CI-Datensatz gesetzt.
- Der zentrale `npm.cmd run local:interactive`-Einstieg ruft denselben echten Login-Ablauf mit seinen synthetischen Creator-/Admin-Konten auf und verwendet danach die im Browser erworbenen Sitzungen für die vorhandenen Launcher-Paarungs-, Heartbeat-, Kontentrennungs- und Widerrufsprüfungen. Keine Zugangsdaten oder Gerätetokens werden in Diagnoseausgaben geschrieben.
- Die interaktive Browserabnahme wurde hier wegen des reproduzierten `pg_ctl`-Fehlercodes 87 nicht erreicht. E2E-Code wird durch den vorhandenen CI-Schritt „Authenticated platform browser matrix“ ausgeführt; tatsächlichen CI-Nachweis dieses neuen Commits erst nach Push ausweisen.

### Prüfungen und Status

- `node --check` für Prozesshelper, Diagnosedatei, Loginhelper, interaktiven Runner und authentifizierten Browser-Test: PASS.
- `scripts/test-owned-process.mjs`: PASS, einschließlich optionaler begrenzter Ausgabe, Standardverhalten, Spawnfehler und Timeout.
- `scripts/test-local-codex-session-contract.mjs`: PASS, einschließlich getrenntem Diagnosemodell und Bereinigung.
- `scripts/test-local-password-login-contract.mjs`: PASS; Launcher-Claim- und Security-Contracts: PASS.
- PowerShell-5.1-Parserprüfung: 13 Skripte PASS; gezielte Suche nach eigenen `$pid`-Zuweisungen/Parametern in PowerShell-Skripten: keine Treffer.
- `git diff --check`: PASS. Vollständige `npm.cmd run check`: PASS für den vorstehenden Stand; wurde nach der abschließenden Bereinigung/Ergänzung erneut ausgeführt und ist im Terminalnachweis maßgeblich.
- Git-Ausgangscommit bleibt `93fe72d83a6af228e759b2cdf4e44e724ae66329`. Die ursprünglichen zurückgehaltenen Rechtstexte, TikTok-Review-Datei, Designreview und `work/` wurden nicht in diese Änderungen aufgenommen. Kein Datenbankmigrationseintrag, Providerzugriff, Staging-Deployment oder Produktionsaufruf.
- Der normale interaktive Login-Lauf ist im kontrollierten CI-Workflow vorgesehen. Persönlicher regulärer Windows-Test bleibt zusätzlich erforderlich, da die verwaltete Ausführungsumgebung `pg_ctl` nicht starten lässt.

### PC-Codex-Wiederholung

1. Im normalen Windows-Benutzerkonto aus der Repositorywurzel starten: `$env:CFS_LOCAL_INTERACTIVE_ACCEPTANCE = 'yes'; npm.cmd run local:interactive`.
2. Erwartet werden PostgreSQL 18.6, ausschließlich freie Loopback-Ports 64549/10001, dann synthetische Creator-/Admin-Zugangsdaten. Erst wenn die Readiness `/api/ready` verbunden meldet, sind Browser- und Launcherprüfungen verfügbar.
3. An der Login-Oberfläche mit beiden ausgegebenen Testkonten anmelden; Creator-Weiterleitung `/pages/dashboard.html`, Admin-Weiterleitung `/pages/admin.html`; Creator darf `/api/admin/creator-suite/overview` nicht erreichen.
4. Launcher: synthetisches Gerät registrieren, als Creator explizit koppeln, Besitzerliste/Kontentrennung kontrollieren, signierten Heartbeat senden, Gerät widerrufen und danach erwarteten `DEVICE_REVOKED`-Fehler bestätigen. OBS-WebSocket bleibt eine separate persönliche lokale Read-only-Prüfung: OBS-WebSocket auf dem eigenen Gerät aktivieren, die tatsächlich konfigurierte Loopback-Adresse in Launcher/OBS-Einstellungen verwenden, Status/Version/Szenen lesen und keine Schreiboperation ausführen; kein Standardport wird vorausgesetzt und keine Firewallregel geändert.
5. Mit `Ctrl+C` beenden. Erfolgsbedingung ist der bestätigte Stop der eigenen Website-/PostgreSQL-Prozesse sowie Abwesenheit des eigens erzeugten Temp-Ordners und Bootstrap-Passworts. Bei `pg_ctl`-Fehler ausschließlich die neue Datei `session-start-failure.json` im genannten Diagnoseordner verwenden; keine fremden Prozesse beenden oder Temp-Dateien anderer Läufe entfernen.

*Freigabegrenze: Dieser Nachtrag dokumentiert ausschließlich Phase 15. Er ist keine Staging- oder Produktionsfreigabe. Der normale lokale PostgreSQL-/Browserlauf bleibt wegen des nachgewiesenen pg_ctl-Fehlercodes 87 offen.*

### Git-Übernahme und CI

- Remote-Branch wurde read-only als exakt derselbe Basiscommit `93fe72d83a6af228e759b2cdf4e44e724ae66329` bestaetigt. Lokales `git fetch` scheiterte beim Schreiben von `.git/FETCH_HEAD`, gezieltes `git add` bei `.git/index.lock` jeweils mit `Permission denied`.
- Keine ACL oder Lockdatei wurde veraendert; nichts wurde staged, committed oder gepusht. Deshalb wurde fuer diesen Stand noch kein GitHub-CI-Lauf ausgeloest.
- Die neun vorgesehenen Quell-/Berichtsdateien sind genau die vorgeschlagene Uebernahme. Zurueckgehaltene Rechtstexte, die 120 `work/`-Dateien, Designreview und Screenshots bleiben ausgeschlossen.

## BERICHT A – VS CODE – Entwicklungsphase 16 (15.12.2026)

### TikTok-Review-Oberfläche und Produktklarheit

- `pages/creator-suite.html`: Seitentitel, Social-Metadaten und sichtbare H1 nennen jetzt exakt **CFS_Zockt Creator Suite**. Der Einführungstext weist ausdrücklich auf die geschlossene Beta und den Zugang nach Freischaltung hin; offene Verfügbarkeit wird nicht behauptet. `noindex,nofollow,noarchive` bleibt bestehen.
- `pages/tiktok.html` und `assets/css/cfs-tiktok-status-v122.css`: die vier tatsächlich angefragten Lese-Scopes werden im vorhandenen Einrichtungsbereich einzeln erklärt: `user.info.basic` für konto-gebundene Identität, `user.info.profile` für verfügbare Profilangaben, `user.info.stats` für gelieferte Profilwerte und `video.list` für eigene Videos/Paginierung. Die Oberfläche grenzt Posting und allgemeinen LIVE-Status explizit aus. Es wurden keine Scopes, OAuth-Aktionen oder Providerkonfigurationen erweitert.
- `assets/css/cfs-reference-home-v1.css`: TikTok-Leerzustand der Startseite hat nun konsistente Innenabstände, lesbare Beschreibung, sichtbaren Profil-Link und Tastaturfokus. Der zuvor reproduzierte Text-am-Kartenrand-Fehler ist im mobilen Screenshot behoben.
- `scripts/test-public-home.mjs`, `scripts/test-tiktok-integration.mjs` und `scripts/test-public-design-browser.mjs`: App-Bezeichnung, Beta-Transparenz, Scope-Aufschlüsselung, Read-only-Grenze und gerenderter mobiler Leerzustand werden überprüft.

### Browser- und Regressionsergebnisse

- `scripts/test-public-design-browser.mjs`: **PASS**, 20 öffentliche Ansichten über 390, 768, 1024 und 1440 CSS-Pixel, HTTP ohne Serverfehler, kein horizontaler Überlauf, keine Browserfehler und **0 axe-core-Verstöße**. Echte Screenshots liegen außerhalb des Repositories unter `%LOCALAPPDATA%\Temp\cfs-public-design-4295c9b6-e6ff-448e-a63e-f9754ef9c9af`; geprüft wurden insbesondere `home-390.png` und `creator-suite-390.png`. Der Creator-Suite-Screenshot zeigt die exakte App-Bezeichnung in einer Zeile und den Beta-Hinweis.
- `scripts/test-public-home.mjs`: **PASS**; echte TikTok-Videos bleiben strikt datengetrieben, Offline-/Leerzustände sind neutral, Discord/Twitch-Verweise und Seitenanker gültig.
- `scripts/test-tiktok-integration.mjs`: **PASS**; bestehende Scope-, Token-, Identitäts-, Pagination-, URL-, Cache- und Read-only-Verträge sowie die neue UI-Aufschlüsselung.
- Vollständiges `npm.cmd run check`: **PASS** einschließlich HTML-/Asset-Prüfung, Website-Sicherheits-/Funktionsverträgen, Launcher-/Studioverträgen und PowerShell-5.1-Parserprüfung (13 Skripte). `git diff --check`: **PASS**.
- Die TikTok-Einstellungen sind zugriffsgeschützt. Ihre neuen vier Erläuterungskarten wurden durch statische Integrationsverträge geprüft; authentifizierte Live-Providerdaten und der normale Windows-PostgreSQL-/Login-Ablauf bleiben hier **nicht praktisch bestätigt**, da `pg_ctl` in der verwalteten Umgebung weiterhin mit Restricted-Token-Fehlercode 87 blockiert ist.

### Review-Blocker, Rechtstexte und Domain

- Die lokal zurückgehaltenen Datenschutz-/Nutzungsbedingungen und das Aufnahme-Skript bleiben außerhalb einer Veröffentlichung. Sie sind Entwürfe, keine rechtlich freigegebenen Texte. Verantwortlicher, Rechtsgrundlage, konkrete Dienstleister/Verarbeitungsorte und Aufbewahrungs-/Backupfristen benötigen weiterhin persönliche bzw. rechtliche Bestätigung; keine solchen Angaben wurden erfunden.
- Der aktuelle Produkttext beschreibt weiter eine geschlossene Beta. Das ist transparent, erfüllt aber nicht den Nachweis einer öffentlich verfügbaren App. TikTok verlangt für die Einreichung eine nicht nur private App, gültige Rechts-URLs und eine Demo, deren Domain zur angegebenen Website passt. Deshalb ist die Einreichung **BLOCKED**, bis Zugang/Verfügbarkeit, genehmigte Rechtsseiten und die akzeptierte übereinstimmende Demo-Domain tatsächlich geklärt sind. [TikTok App Review Guidelines](https://developers.tiktok.com/docs/en/app-review-guidelines), [TikTok Developer Guidelines](https://developers.tiktok.com/docs/en/our-guidelines-developer-guidelines).
- Technische Callback-Route bleibt `/api/auth/tiktok/callback`; `TIKTOK_REDIRECT_URIS` erlaubt ausschließlich ausdrücklich konfigurierte exakte Zusatz-Callbacks. `https://cfs-zockt.de`, der Render-Staging-Host und ein vorgeschlagener Review-Host sind keine austauschbaren Werte. Keine DNS-, Render-, TikTok-Portal-, Cookie-, OAuth- oder Datenbankkonfiguration wurde geändert. Der PC-Codex muss die TikTok-Anforderung zum passenden Host bestätigen; anschließend sind separate Staging-Datenbank, Redirect-URI, Origin/CSRF, Cookies und OAuth-Rückweg nachzuweisen. Kein Same-Origin-Proxy.
- Lokale Rechtstextdateien und bestehender TikTok-Sandbox-Zugang bleiben erhalten. Es gab keine Autorisierung, Synchronisierung, Veröffentlichung, Zahlung, Migration, externe Provideraktion oder Deployment.

### Übergabe für Aufnahme und nächste Schritte

1. Erst nach Freigabe der korrekten Demo-Domain und legalen URLs ein separates autorisiertes Testkonto verwenden; bestehende Sandboxverbindung nicht ersetzen.
2. In der Demo die sichtbaren vier Scope-Erklärungen, TikTok-Zustimmungsseite, getrennt gebundene Profilidentität, verfügbare Profilfelder, Statistiken, Video-Liste/Cover, Pagination sowie Synchronisieren/Trennen zeigen. Fehlende Scopes oder Providerdaten sichtbar als nicht verfügbar kennzeichnen; keine Demo-Daten einsetzen.
3. Vor Aufnahme öffentlich erreichbare Rechtsseiten, genehmigte Scopes und den gesamten Rückweg bis zur Kontoübersicht prüfen. Keine Tokens, Passwörter oder privaten IDs aufnehmen.
4. Vor jeder Domain-/Stagingänderung Zielservice, `DATABASE_URL`-Host, DB-Isolation, Env-Gruppen und Sandboxbestand durch PC-Codex bestätigen lassen; ohne diesen Nachweis keine Freigabe.

### Git- und Freigabestand

- Basisbranch `codex/platform-design-20261212`, HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`. Der Arbeitsbaum enthält weiterhin die Phase-15-Änderungen, die zurückgehaltenen Rechts-/TikTok-Dateien, `work/` und die Designreview-Datei. Geprüfte Phase-16-Dateien wurden nicht gestaged, committed oder gepusht; es gibt dafür keinen neuen CI-Lauf, PR, Merge oder Deployment.
- `.git/FETCH_HEAD` und `.git/index.lock` waren zuvor wegen `Permission denied` nicht schreibbar. Keine Sperrdatei oder ACL wurde geändert. PC-Codex muss den vorgesehenen normalen Git-Schreibweg nutzen und nur die nach Review freigegebenen Dateien übernehmen; Rechtstexte, `work/`, Designreview und temporäre Screenshots ausschließen.
- Kein Produktionszugriff, Staging-Deployment, Datenbankänderung oder TikTok-Einreichung wurde vorgenommen. Die TikTok-Sandbox und die ursprüngliche OneDrive-Arbeitskopie bleiben geschützt.

## BERICHT A – VS CODE – Entwicklungsphase 17 (15.12.2026)

### Änderungen dieser Phase

- `src/registration-policy.js`, `server.js`, `src/auth.js`, `assets/js/page-login.js`, `pages/login.html` und `.env.example`: Registrierung ist standardmäßig unabhängig von `NODE_ENV` geschlossen. Der öffentliche Status wird über `/api/account/registration-status` ohne Geheimnisse ausgegeben. Ein ausdrückliches `CFS_PUBLIC_REGISTRATION_ENABLED=yes` öffnet sie nur, wenn der Mailversand verfügbar ist; dann wird bei Registrierung ein Bestätigungslink angefordert, es gibt keine Session vor Verifikation und Login eines unbestätigten Kontos wird abgewiesen. Ein ausschließlich lokaler Test kann die Anmeldung mit `CFS_LOCAL_INTERACTIVE_ACCEPTANCE=yes` oder `CFS_CI_DATABASE_ACCEPTANCE=yes` plus Loopback-`DATABASE_URL` freischalten. Das setzt keine öffentliche Freigabe und ändert keinen Provider oder Render-Dienst.
- `src/account-deletion.js`, `src/auth.js`, `src/media-file-cleanup.js`: Kontolöschung sammelt die eigenen Medienreferenzen, löscht danach die kaskadierenden Datenbankmetadaten und entfernt anschließend nur unreferenzierte Dateien mit passendem Eigentümer-UUID-Namen. Die erlaubten Dateiendungen entsprechen nun den tatsächlich erzeugten Bild-, Audio- und Video-Uploads. Nicht eindeutig eigene, noch referenzierte oder nicht lesbare Dateien bleiben erhalten. Cleanup-Fehler protokollieren nur einen technischen Fehlercode.
- 14 aktive HTML-Seiten verweisen auf den bestätigten Discord-Einladungslink `https://discord.gg/TGShNfB78`; die zuvor gefundenen abgelaufenen Einladungen wurden aus aktiven Seiten ersetzt. Historische Berichte, Archive und Test-Fixtures blieben unangetastet.
- `scripts/test-registration-policy.mjs`, `scripts/test-account-delete-storage.mjs`, `scripts/test-active-discord-links.mjs` und `package.json`: neue fokussierte Regressionen sind in `npm run check` aufgenommen. Der Medienlöschtest erzeugt zwei synthetische Dateien in einem temporären Verzeichnis und prüft tatsächliches Entfernen beziehungsweise Beibehalten.

### Öffentliche Verfügbarkeit und Sicherheitsbefund

- Der Produkttext bleibt ausdrücklich eine geschlossene Beta. Das öffentliche Signup wurde nicht als allgemeiner Produktstart bezeichnet. Die Registrierung ist in jedem Umfeld standardmäßig geschlossen. Die sichere Öffnung erfordert eine bewusste Betriebsentscheidung, funktionsfähige Resend-/Absender-/APP_BASE_URL-Konfiguration, eine bestätigte Ziel-Datenbank und freigegebene Rechtstexte. Das Setzen der Umgebungsvariable allein ist keine Release-Freigabe.
- Verifikation ist einmalig und zeitlich begrenzt; Bestätigungsanfragen haben im vorhandenen Modul eine konto-bezogene 30-Sekunden-Sperre. Passwort-Wiederherstellung hat vorhandene DB-gestützte Konto-/Quelladresselimits. Der Login-Throttle ist ein leichter prozesslokaler Schutz und für Multi-Instanzbetrieb kein gemeinsamer, dauerhafter Abuse-Schutz. Ein nachhaltiger, instanzübergreifender Registrierungs-/Login-Limiter ist damit nicht nachgewiesen und bleibt vor einer offenen Anmeldung ein Release-Gate. Keine IP- oder Kontosperren wurden neu aktiviert.
- Registrierte Creator erhalten laut bestehendem Schema zunächst die Rolle `creator`; Admin-Zugriff verlangt weiterhin die bestehende Adminfreigabe und verifizierte Admin-Berechtigung. Creator- und Medienendpunkte prüfen Authentifizierung/Eigentümerschaft. Same-Origin-Prüfungen bleiben aktiv. Sessions verwenden HttpOnly, Secure und SameSite=Lax. Externe Callback-, Session-, MFA- und Rollenabläufe wurden in dieser Phase nicht mit einer produktiven Datenbank ausgeführt.
- Kontolöschung entfernt jetzt zusätzlich physische Uploads, soweit die Datei sicher als Eigentum erkannt und kein DB-Verweis mehr vorhanden ist. Betrieblich weiterhin zu bestätigen sind Kopien außerhalb des Upload-Verzeichnisses, providerseitige Daten, Backups und deren konkrete Löschfristen; die Codeänderung behauptet keine sofortige Entfernung aus externen Sicherungen.

### Rechtstextabgleich – Entwurf bleibt gesperrt

- Die lokal vorhandenen Datenschutz- und Nutzungsbedingungen beschreiben jetzt deutlicher den Privat-/Beta-Status, die tatsächlichen TikTok-Scopes `user.info.basic`, `user.info.profile`, `user.info.stats` und `video.list`, die Konto-Zuordnung, lesenden TikTok-Zugriff, verschlüsselte serverseitige Tokenablage, Synchronisierungs-/Cacheverhalten, Trennen/Widerruf und Kontolöschung. Gegenüber den älteren allgemeineren Fassungen ist die Providerverarbeitung damit konkreter abgegrenzt; Posting und LIVE-Auslösung werden nicht versprochen.
- Die Texte sind nicht zur Veröffentlichung freigegeben. Die konkrete Zuordnung der laufenden Render-Dienste zu Neon-Branch/Projekt konnte nicht anhand von URL-Werten bestätigt werden, da Verbindungsgeheimnisse nicht ausgelesen wurden. Damit sind tatsächlicher Datenstandort, exakte Verarbeiter-/Unterauftragsverarbeiterliste, E-Mail-Versanddienst und Speicher-/Backupfristen nicht vollständig belegt. Die lokalen Rechtstexte bleiben gesperrte Entwürfe; personenbezogene Kontaktdaten werden hier nicht wiederholt.
- Persönliche/rechtliche Bestätigung wird benötigt für: verantwortliche Person und Kontaktdaten, Betreiber-/Unternehmensstatus, Rechtsgrundlagen und konkrete Aufbewahrungsfristen, Render-/Neon-Standorte und Vertragsrollen, Resend-Einsatz und Übermittlungsgrundlage, Uploadspeicher inklusive Backup-Löschung, Betroffenenanfragen sowie die TikTok-Demo- und Datenschutz-URLs. Keine nicht belegten Provider oder Rechtsbehauptungen ergänzt.

### Domain- und Callback-Entscheidung

| Option | Bewertung für Review | Voraussetzungen / Status |
| --- | --- | --- |
| A – `https://cfs-zockt.de` | Markenpassende Hauptdomain; darf nicht als Review-Demo ausgegeben werden, solange sie auf Produktionskonfiguration oder Daten zeigt. | Nur nach expliziter Produktions-/DNS-Freigabe, DB-Zielnachweis, Rechtsfreigabe und TikTok-Portalbestätigung. Keine Änderung durchgeführt. |
| B – `https://review.cfs-zockt.de` | Saubere Trennung denkbar, aber derzeit nur ein Vorschlag. | Domain/DNS-Eigentum, Render-Custom-Domain-Kontingent und mögliche Kosten, TLS, exakte OAuth-URIs, Cookie/CSRF-Origin und separate Review-DB müssen zuerst bestätigt werden. Kein DNS-Eintrag und kein kostenpflichtiger Dienst angelegt. |
| C – `https://cfs-zockt-staging.onrender.com` | Kein neuer Domainkauf oder DNS-Eintrag; zunächst die risikoärmste Review-Option, falls TikTok diese exakte Demo-Domain akzeptiert. | Vor Nutzung muss der tatsächlich aktive Render-Deploy-Commit und der `DATABASE_URL`-Zielhost/Neon-Branch im Render-Dashboard sicher bestätigt werden. Der sichtbare Service ist Free und kann schlafen; persistente Uploads sind damit nicht belegt. TikTok muss dieselbe Domain als App-Website/Demo akzeptieren. |

Vorläufige Empfehlung ist C ausschließlich als bedingte Review-Demo, weil sie keine neue Infrastruktur voraussetzt. Bis Ziel-Datenbank, aktueller Deploy-Commit und TikTok-Domainfreigabe bestätigt sind, bleibt auch C gesperrt. Option B ist nur dann geeigneter, wenn Render-/DNS-Kontingent kostenfrei und die Reviewer-Domain vorher bestätigt sind. Option A wird nicht für Sandbox-Review verwendet, solange Produktionsisolation ungeklärt ist.

Grundlagen für diese Bedingungen: [TikTok App Review Guidelines](https://developers.tiktok.com/docs/en/app-review-guidelines), [TikTok Display API Einrichtung](https://developers.tiktok.com/docs/en/display-api-get-started), [TikTok Scopes](https://developers.tiktok.com/docs/en/tiktok-api-scopes), [Render Free Services](https://render.com/docs/free) und [Render Custom Domains](https://render.com/docs/custom-domains). Die Portalanforderungen und aktuelle Kosten/Kontingente sind vor einer Änderung im jeweiligen Konto nochmals persönlich zu bestätigen.

Die gemeinsame OAuth-Implementierung hält den Startursprung, den OAuth-State-Cookie, Session-Cookie und Callback-Request an die Origin-Prüfung gebunden. Die lokale Beispielkonfiguration nennt `APP_BASE_URL=https://cfs-zockt.de`, aber `TIKTOK_REDIRECT_URI=https://cfs-tiktok-backend.onrender.com/api/auth/tiktok/callback`. Diese unterschiedlichen Origins sind ohne passende exakte Zusatzkonfiguration nicht austauschbar; beim Start wird ein Callback nur akzeptiert, wenn dessen Origin zum Request-Origin passt. Auf `.onrender.com` gesetzte host-only Cookies werden nicht an einen anderen `.onrender.com`-Host übertragen. Deshalb ist ein Start auf dem Staging-Host mit Callback auf dem separaten Backend-Host nicht als funktionierend bestätigt. Es ist eine einheitliche Hostarchitektur mit passender exakter TikTok-Callback-URI zu wählen, bevor OAuth versucht wird.

### TikTok-Demoablauf und Ist-Abgrenzung

1. Angemeldeter Creator wählt im Integrationsbereich ausdrücklich „TikTok verbinden“; `GET /api/integrations/tiktok/start` prüft Session und Providerkonfiguration, legt einen zufälligen OAuth-State in der Datenbank ab und setzt ein kurzlebiges State-Cookie.
2. Der Browser wird zu TikTok Login Kit mit den in der Integration festgelegten Leseberechtigungen weitergeleitet. TikTok zeigt die persönliche Freigabe; diese Zustimmung erfolgt ausschließlich manuell.
3. `/api/auth/tiktok/callback` verlangt passenden State-Cookie, gültige Creator-Session und unverbrauchten DB-State. Der Server tauscht den Code beim offiziellen Token-Endpunkt, bindet die Open-ID und verschlüsselt gespeicherte Tokens. Ein erfolgreicher Abschluss führt zur Integrationsseite zurück.
4. Creator-UI ruft `/api/creator/tiktok/status`, `/content`, `/sync` und `/disconnect` auf. Profil, tatsächlich bewilligte Scopes und tatsächlich gelieferte Werte erscheinen; unbekannte Werte bleiben unbekannt. Die öffentliche TikTok-Projektion ist separat allowlist-/sichtbarkeitsgebunden. Es gibt keinen behaupteten offiziellen TikTok-LIVE-Status und keinen Video-Posting-Aufruf.

Dieser Ablauf ist durch Quellcode- und Vertragstests beschrieben, aber in Phase 17 nicht online mit einem TikTok-Konto durchlaufen worden. Aktueller Staging-DB-Zielhost, tatsächliche Review-App-Berechtigungen und Callback-Registrierung sind daher **unbestätigt**. Der bestehende TikTok-Sandbox-Zugang wurde nicht verwendet, geändert oder ersetzt.

### Tests, Git und Freigaben

- `npm.cmd run check`: **PASS** einschließlich der vollständigen vorhandenen Vertrags-/Regressionskette, der neuen Policy-, aktiven Discord-Link- und Medienlöschtests sowie der PowerShell-5.1-Parserprüfung (13 Skripte).
- `scripts/test-public-design-browser.mjs`: **PASS**, 20 echte öffentliche Browseransichten, 0 axe-core-Verstöße; letzter Screenshotlauf liegt außerhalb des Repositories unter `%LOCALAPPDATA%\Temp\cfs-public-design-d8454487-772a-4d8b-aedb-71dc84465e09`.
- Gezielte Syntaxprüfungen für `server.js`, `src/auth.js`, `src/registration-policy.js`, `src/account-deletion.js`, `src/media-file-cleanup.js` und `assets/js/page-login.js`: **PASS**. `git diff --check`: **PASS**.
- PostgreSQL-/authentifizierte Login-E2E wurde nicht wiederholt; der vorhandene Windows-Blocker `pg_ctl` Restricted-Token/Fehlercode 87 bleibt bestehen. Neue Produktions-Env-/SMTP-Verzweigung wurde als Policy-Unit-Test geprüft, nicht durch tatsächliche Providerzustellung oder externe Anmeldung.
- Branch bleibt `codex/platform-design-20261212`, lokaler Basis-HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`. Bestehende Phase-15/16-Änderungen, zurückgehaltene Rechtstexte, TikTok-Aufnahmeskript, `work/` und Designreview-Datei blieben erhalten. Es wurden weder ACLs noch `.git`-Locks verändert. Kein Stage, Commit, Push, PR, CI-Remote, Merge oder Deployment; der bekannte `.git`-Schreibschutz verhindert Git-Übernahme in dieser Umgebung.
- Keine Migration, Datenbankänderung, Providerautorisierung, DNS-/Render-Änderung, Zahlung oder Veröffentlichung ausgeführt. Migrationen 037–040 bleiben unangetastet.

### Noch notwendige persönliche Entscheidungen und Freigaben

1. Geschlossene Beta bestätigen oder später ausdrücklich öffentliche Registrierung freigeben; für eine Öffnung zusätzlich shared/instanzübergreifende Abuse-Limits und Mailzustellung prüfen.
2. Exakten Staging-Deploy-Commit und Render-`DATABASE_URL`-Zielhost im normalen Dashboard bestätigen, ohne URL/Passwort zu kopieren; Neon-Projekt und Branch eindeutig zuordnen.
3. TikTok Review Portal: App-Website-/Demo-Domain, erlaubte Scopes, Redirect-URI und tatsächliches Review-Testkonto persönlich kontrollieren. Für den gewählten einzelnen Host sind `APP_BASE_URL`, `TIKTOK_REDIRECT_URI` und TikTok-Portal-URI exakt abzugleichen.
4. Domainoption und DNS-/Render-Kontingent, TLS und eventuelle Kosten freigeben; keine Konfiguration wurde vorweggenommen.
5. Rechtstexte fachlich und rechtlich bestätigen, einschließlich Hosting-/DB-/E-Mail-/Medienverarbeiter und Speicher-/Backup-Löschfristen.
6. PC-Codex muss im normalen Windows-Benutzerkontext den PostgreSQL-18-Start und regulären Login praktisch prüfen. Erst danach kann die echte E-Mail-Verifikation, Creator-/Admin-Rollen- und TikTok-Sandbox-Abnahme erfolgen.

*Freigabegrenze: Phase 17 bereitet lokale technische Gates vor. Sie ist weder eine Freigabe zur öffentlichen Registrierung noch zur TikTok-Einreichung, DNS-/Render-Änderung, Datenbankmigration oder Produktionsveröffentlichung.*

## BERICHT A – VS CODE – Entwicklungsphase 19 (16.12.2026)

### TikTok-Review-Anforderungen und Freigabezustand

Die aktuellen offiziellen TikTok-Regeln verlangen eine vollständige, extern erreichbare Website statt einer Landing- oder Login-Seite, sichtbare aktive Datenschutz- und Nutzungsbedingungen, eine gültige Web-Redirect-URI sowie ein Demo-Video, das alle ausgewählten Produkte und Scopes auf derselben Website-Domain zeigt. Private/persönliche Apps und Apps, die noch in Entwicklung oder Test sind, werden im regulären Review nicht zugelassen. Die FAQ sieht für unveröffentlichte Apps einen gesonderten Integration-Assessment-Weg vor, dessen Annahme TikTok im Einzelfall entscheidet. Quellen: [App Review Guidelines](https://developers.tiktok.com/docs/en/app-review-guidelines), [App Review FAQ](https://developers.tiktok.com/docs/en/getting-started-faq), [Developer Guidelines](https://developers.tiktok.com/docs/en/our-guidelines-developer-guidelines).

Die vorhandene Creator-Suite präsentiert sich weiterhin als geschlossene Beta. Die lokale Datenschutzerklärung und die Nutzungsbedingungen enthalten noch nicht freigegebene Entwürfe. Damit ist das Projekt **nicht einreichungsbereit für das reguläre TikTok-Review**. Der sichere nächste Weg ist zunächst eine persönliche Entscheidung: regulärer öffentlicher Release nach Legal-/Sicherheitsfreigabe oder Antrag auf TikToks Assessment für eine noch unveröffentlichte App. Keine Registrierung wurde geöffnet und keine TikTok-Einreichung ausgelöst.

Die TikTok-Seite zeigt jetzt alle vier Scope-Bezeichnungen mit ihrem tatsächlichen Zweck und grenzt die Verbindung als lesend ab. Die Login-Oberfläche blendet Registrierung aus, wenn die serverseitige Registrierungspolitik sie nicht freigibt. Öffentliche Kontoerstellung bleibt standardmäßig deaktiviert und verlangt bei expliziter Aktivierung funktionierende E-Mail-Verifizierung. Für aktivierte öffentliche Registrierung wurde ein prozesslokales Limit ergänzt: höchstens 6 Versuche pro Quelladresse und Stunde sowie höchstens 3 je Quelladresse/normalisierter E-Mail pro Stunde; Limit-Schlüssel werden mit einem zufälligen Prozess-Salt gehasht, die Map ist begrenzt. Das schützt nicht instanzübergreifend und ersetzt vor einer Skalierung keinen gemeinsamen Rate-Limit-Speicher. Eine private Quelladresse hinter einem Reverse Proxy wird derzeit nicht vertrauenswürdig aus ungeprüften Forwarded-Headern abgeleitet; Proxy-IP-Auflösung bleibt zu verifizieren.

Kontolöschung sammelt die eigenen Medienreferenzen vor dem Kaskadenlöschen, löscht danach nur eindeutig dem Konto gehörende und nicht mehr referenzierte Dateien und erhält gemeinsam referenzierte Dateien. Fehlgeschlagene Dateibereinigung wird mit neutralem Fehlercode protokolliert und löscht nicht pauschal weitere Dateien.

### Hosting, Zielhost und Callback

Read-only Render-Prüfung am 16.12.2026: Dienst `cfs-zockt-staging` (`srv-dbqn7gon74is73cn7umg`) ist nicht suspendiert, Free, Frankfurt, Auto-Deploy aus, Branch `codex/platform-design-20261212`, Service-URL `https://cfs-zockt-staging.onrender.com`. Der letzte Live-Deploy ist `dep-dcejkrd9el5s73avs4s0` auf Commit `39dcf5e20d153e489062a5560cbf1f9cabdc351c`. Der Remote-Entwicklungsbranch steht aktuell bei `93fe72d83a6af228e759b2cdf4e44e724ae66329`; der separate Branch `security/staging-neon-tls-20261125` steht bei `a03983651e6320793429df97eac650040f3a6d4c`. Die Remote-Entwicklungsrevision ist somit nicht der derzeit live deployte Commit. Direkter HTTP-Abruf des Dienstes war in der verfügbaren Web-Prüfung nicht möglich.

Die DATABASE_URL-Werte wurden nicht gelesen oder ausgegeben; Render-Zieldatenbank, Neon-Projekt/Branch und Isolation des Review-Services sind folglich **unbestätigt**. Der lokale `.env.example`-Stand nennt weiterhin `APP_BASE_URL=https://cfs-zockt.de` und einen TikTok-Callback auf einem anderen Render-Host. Das ist keine bestätigte Render-Laufzeitkonfiguration. Der Quellcode akzeptiert nur exakt zum OAuth-Start-Origin passende Redirect-Origins; host-only Cookies eines anderen Render-Hosts werden nicht übertragen. Daher keine TikTok-Autorisierung mit dieser nicht abgeglichenen Hostkonfiguration.

Bevorzugte Architektur ist ein einziger dedizierter Review-Origin für Website und OAuth-Callback, gebunden an eine nachweislich isolierte Neon-Review-Datenbank und an dieselbe Domain, die im TikTok-Portal und Demo-Video steht. `https://cfs-zockt-staging.onrender.com` ist nur ein **Kandidat**, bis Render-DB-Host/Neon-Branch, produktive Provider-Konfiguration, TLS, TikTok-Website-Verifizierung, eingetragene Callback-URI und tatsächliche Seitenerreichbarkeit bestätigt sind. `cfs-zockt.de` darf nicht verwendet werden, solange Produktionsdaten-Isolation nicht belegt ist. Keine DNS-, Provider-, Render- oder Neon-Änderung durchgeführt.

### Umsetzung, Prüfung und GitHub-Sicherung

- TikTok-UI erläutert `user.info.basic`, `user.info.profile`, `user.info.stats` und `video.list`; Profilwerte, Statistiken und Videos bleiben an die tatsächlichen Providerantworten gebunden. Die bisher vom PC-Codex gemeldete Synchronisierung von 6 auf 12 Videos wird als fremder praktischer Nachweis geführt und hier nicht erneut als selbst getestet ausgegeben.
- Neuer Registrierungs-Limiter und Vertragstest ergänzt; Begrenzung auf ausdrücklich aktivierte öffentliche Registrierung. Lokaler Abschlusscheck bestätigt diese Richtlinie und die vorhandene CSRF-/Login-/Rollen-/Weiterleitungs-Vertragsabdeckung.
- `npm.cmd run check`: **PASS** nach der neuen Änderung, vollständige lokale Kette. Bash-/Docker-spezifische Backup-Verweigerung wurde auf diesem Windows-Host weiter als CI-only/skip ausgewiesen; kein realer PostgreSQL-Start oder echtes TikTok-OAuth durch diesen Lauf.
- `node scripts/test-public-design-browser.mjs`: **PASS**, 20 echte öffentliche Browseransichten, 0 axe-Verstöße, 0 schwerwiegende/kritische Verstöße. Screenshots liegen außerhalb des Repositories unter `%LOCALAPPDATA%\Temp\cfs-public-design-b159c252-dcad-4714-99c6-2c7537e4af0d`.
- GitHub-Draft-PR [#160](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/160), Branch `codex/phase19-tiktok-readiness-20261216`, aktueller Stand `fc0e6a36848ea4189c76e1085abae4eea76089dd`, Zielbranch `codex/platform-design-20261212`. Der erste Übertragungsversuch war unvollständig; er wurde vor einer Freigabe durch einen normalisierten Commit auf demselben Draft-PR ersetzt. Der ältere CI-Lauf 873 schlug auf dem verworfenen unvollständigen Stand fehl. Korrigierter GitHub-CI-Lauf **874: SUCCESS**, alle 27 Schritte abgeschlossen, keine fehlgeschlagenen Schritte.
- Der PR enthält 17 geprüfte Quell-/Testdateien. Credential-Musterprüfung der vorgesehenen Dateien: **PASS**. Legalentwürfe, Impressum, Supportkontakt, zentraler Bericht, Video-Skript, Screenshots und `work/` wurden nicht in den PR aufgenommen. Es erfolgte kein Merge oder Deployment.

Die automatische Veröffentlichungsprüfung lehnte die Übernahme von `pages/impressum.html` ab, weil die lokale Fassung eine private Wohnanschrift und persönliche E-Mail-Adresse enthält. Die Datei wurde daraufhin vollständig aus dem Paket ausgeschlossen; kein Umweg und kein alternativer Upload wurden versucht. Die lokale Fassung bleibt unverändert erhalten.

Zusatzprüfung am 16.12.2026 nach Erweiterung von `scripts/test-public-design-browser.mjs`: **PASS**, 30 öffentliche Seiten-/Viewportkombinationen (5 Seiten × 320, 390, 768, 1024, 1440 und 2560 CSS-Pixel), kein horizontaler Überlauf/Browserfehler, 0 axe-Verstöße. Screenshots: `%LOCALAPPDATA%\Temp\cfs-public-design-39cdffd8-8fd5-489c-a70d-726a6dae6110`. Die Breiten-Erweiterung ist lokal und noch nicht Teil von PR #160.

Visueller Vergleich der echten Desktop-Screenshots mit den sechs freigegebenen Referenzen: Navy/Cyan/Weiß, CFS-Emblem, matte Karten und neutrale Datenzustände sind erkennbar erhalten. Startseite zeigt nicht bestätigte TikTok-/Twitch-/YouTube-/PlayStation-Daten neutral statt mit Mockup-Zahlen; Login zeigt die geschlossene Registrierung sichtbar. Die öffentliche Creator-Suite bleibt jedoch ein kompakter Werkzeugkatalog und entspricht nicht der in Referenz 04 gezeigten angemeldeten Workspace-/Studiooberfläche. Die globale Designharmonisierung und authentifizierte visuelle Abnahme sind damit **nicht abgeschlossen**; Browser-/axe-PASS bedeutet hier keine vollständige Designfreigabe.

CI 874 führte für den PR-Stand eine synthetische lokale Lighthouse-Messung gegen Loopback aus: Desktop Performance 96, Accessibility/Best Practices/SEO je 100, LCP 1.070 ms, CLS 0; Mobile Performance 100, Accessibility/Best Practices/SEO je 100, LCP 1.065 ms, CLS 0. Das sind reproduzierte CI-Werte der lokalen Testinstanz, keine Messung des öffentlichen Render-Deploys.

Scope-zu-UI-Zuordnung: `user.info.basic` bindet die von TikTok gelieferte Identität an das angemeldete CFS-Konto; `user.info.profile` und `user.info.stats` werden über die TikTok-Profil-Info-Abfrage dargestellt; `video.list` lädt die eigene Videoliste samt cursorbasierter Pagination in die Videoübersicht. Die Seite erklärt die jeweils sichtbaren Daten. Provider-Vertragsprüfungen bestätigen Allowlist, Account-Bindung und Pagination; eine neue Live-OAuth-Sitzung wurde nicht durchgeführt.

### Reproduzierbarer TikTok-Demoablauf für PC-Codex

Der Ablauf ist vorbereitet, aber bis zur bestätigten Review-URL, isolierten Datenbank, passender Callback-URI, freigegebenen Rechtstexten und verfügbaren TikTok-Testberechtigung **nicht praktisch auf Staging auszuführen**. Vor der Aufnahme muss PC-Codex zuerst verifizieren, dass Live-Deployment-Commit, Review-Datenbank und TikTok-Portal denselben freigegebenen Origin verwenden. Ausschließlich ein eigens dafür autorisiertes Testkonto und synthetische CFS-Kontodaten verwenden; keine privaten Creator-Daten oder Tokens im Video zeigen.

1. Öffne die bestätigte Review-Website und melde dich regulär mit dem freigegebenen Test-Creator-Konto an. Zeige den Login und die Kontotrennung, aber verdecke Zugangsdaten und persönliche Angaben.
2. Öffne **Verbindungen / Integration Center** und wähle **TIKTOK HUB ÖFFNEN**. Zeige, dass vor der Verknüpfung kein TikTok-Profil oder Video als verbunden dargestellt wird.
3. Öffne `/pages/tiktok.html`, erläutere vor der Zustimmung die vier sichtbaren Scopes und wähle **TIKTOK VERBINDEN**. Auf dem offiziellen TikTok-Zustimmungsbildschirm müssen exakt die im Portal genehmigten Produkte/Scopes und der freigegebene Redirect-Origin erscheinen; bei Abweichung Aufnahme abbrechen.
4. Nach Rückkehr zur selben Website-Domain zeige den Verbindungsstatus und die aus der Providerantwort stammenden Felder. `user.info.basic` belegt die Kontoidentität intern und bindet sie an dieses CFS-Konto; `user.info.profile` füllt verfügbare Profilangaben; `user.info.stats` füllt ausschließlich tatsächlich gelieferte Profilstatistiken.
5. Zeige im Videoabschnitt die eigenen verfügbaren Videos, offizielle TikTok-Links und gelieferte Vorschaubilder. `video.list` ist der Scope; nutze **JETZT SYNCHRONISIEREN** und die Pagination, falls die Testantwort mehr als eine Seite liefert. Keine Anzahl oder Statistik ergänzen, die TikTok nicht zurückgibt.
6. Weise durch Abmeldung und Anmeldung mit einem zweiten eigens autorisierten Test-Creator (oder durch isolierte, freigegebene Testdatensätze) nach, dass Profil und Videos nicht zwischen CFS-Konten wechseln. Ohne zweites autorisiertes Testkonto diesen Schritt als **nicht abgenommen** kennzeichnen, nicht simulieren.
7. Wähle **VERBINDUNG TRENNEN** und zeige den getrennten Status. Tokenwiderruf und lokale Zuordnung nur soweit tatsächlich von der Providerantwort bestätigt als erfolgreich bezeichnen.
8. Beende mit der sichtbaren Datenschutz-/Nutzungsbedingungen-Verknüpfung sowie dem Hinweis, dass die Display-API-Integration lesend ist und keinen allgemeinen LIVE-Status oder Posting bereitstellt.

| Scope | Sichtbare Stelle | Nachweis in der Aufnahme |
| --- | --- | --- |
| `user.info.basic` | TikTok-Kontostatus / Konto-Verbindung | Provider-identifiziertes Konto ist nur dem aktuell angemeldeten CFS-Konto zugeordnet. |
| `user.info.profile` | Profilbereich im TikTok-Hub | Nur vom TikTok-Endpunkt tatsächlich gelieferte Profilfelder werden angezeigt. |
| `user.info.stats` | Statistik-Karten im Profilbereich | Tatsächlich gelieferte Follower-/Profilwerte erscheinen; nicht verfügbare Felder bleiben leer/als nicht verfügbar markiert. |
| `video.list` | Eigene Videoübersicht und Synchronisierung | Eigene Videolinks/Cover und weitere Ergebnisse über den Provider-Cursor; keine fremden oder erfundenen Inhalte. |

Die UI-Texte und Provider-Vertragstests belegen die Zuordnung, aber nicht eine erfolgreiche aktuelle Live-OAuth-Verbindung. Diese Aufnahme darf erst nach der persönlichen Portal-/Umgebungsfreigabe als tatsächliche Integrationsabnahme gelten.

### Noch offene Voraussetzungen und persönliche Aktionen

Für die nächste Freigaberunde kann der Auftraggeber diese **eine** Vorlage vervollständigen. Keine Passwörter, OAuth-Tokens oder vollständigen Datenbank-URLs eintragen:

```text
TikTok-Review-Weg: [öffentlicher Release / unreleased-app assessment anfragen]
Öffentlich erreichbare Review-Website (ein Origin): [________________________________]
Website-URL im TikTok-Portal: [________________________________]
OAuth-Redirect-URI im TikTok-Portal: [________________________________]
Render-Review-Service und aktueller Deploy-Commit: [________________________________]
Neon-Projekt-/Branchname für Review (nur Name, keine URL): [________________________________]
Freigegebene TikTok-Produkte und Scopes: [Login Kit / Display API / user.info.basic / user.info.profile / user.info.stats / video.list]
Review-Konto/Testzugang und Löschdatum: [________________________________]
Rechtlich Verantwortliche Stelle und veröffentlichungsgeeignete Geschäftsanschrift: [________________________________]
Öffentliche Datenschutz-/Supportkontaktadresse: [________________________________]
Bestätigte Hosting-, Datenbank-, E-Mail- und Medienanbieter/Standorte: [________________________________]
Aufbewahrungs-/Backupfristen und Löschung bei Account-Trennung: [________________________________]
Geschlossene Beta beibehalten oder öffentliche Registrierung nach Sicherheitsfreigabe öffnen: [________________________________]
```

1. Nach Abschluss von CI 874 den PR-Diff und Remote-Checks prüfen; der Draft ist noch nicht gemergt.
2. Persönlich entscheiden, ob geschlossene Beta bestehen bleibt oder ein regulärer öffentlicher Release beziehungsweise TikTok-Unreleased-App-Assessment verfolgt wird.
3. Datenschutzerklärung, Nutzungsbedingungen und Impressum mit korrekten Verantwortlichen-, Kontakt-, Hosting-, Neon-, E-Mail-, Medien-, Speicher- und Löschangaben juristisch prüfen und freigeben. Die vorhandenen privaten Kontaktdaten nicht öffentlich übernehmen, bevor der Auftraggeber eine veröffentlichungsgeeignete Geschäftsadresse festgelegt hat.
4. Im normalen Render-/Neon-Dashboard Zielhost und Neon-Branch des Review-Dienstes ohne Ausgabe von Zugangsdaten belegen. Die TikTok-Portal-Website-URL, Domainverifizierung, Redirect-URI, ausgewählten Produkte/Scopes und Sandbox-Zielkonto mit dem einen freigegebenen Origin abgleichen.
5. Proxy-IP-Weitergabe, Rate-Limit-Verhalten über Prozessneustart und instanzübergreifenden Abuse-Schutz vor öffentlicher Registrierung klären.
6. Regulären Windows-PostgreSQL-Start, echte Passwortanmeldung, E-Mail-Verifizierung und authentifizierten TikTok-Sandbox-Ablauf weiter durch PC-Codex bestätigen lassen.

*Freigabegrenze Phase 19: Kein öffentliches Registrierungs-Opt-in, keine TikTok-OAuth-Aktion, keine Migration, keine DNS-/Provider-/Render-/Neon-Änderung, kein Merge und kein Deployment wurde durchgeführt. PR #160 bleibt Draft und ist weder TikTok-, Legal- noch Produktionsfreigabe.*

## BERICHT A – VS CODE – TIKTOK SUPPORT UMSETZUNG (16.12.2026)

### Supportvorgabe und technische Entscheidung

Die neue TikTok-Supportantwort priorisiert einen Pfad unter dem bestehenden Production-Host und ein vollständig getrenntes Testbackend. Die Antwort ist als Reviewvorgabe berücksichtigt. Ein Pfad `/review/` ist im aktuellen Repository jedoch nicht vorhanden: Der Node-Server bedient die Anwendung als einen Ursprung, statische Ressourcen und APIs liegen in den Root-Pfaden, und es gibt keine vorhandene Review-Reverse-Proxyroute oder separate Proxykonfiguration.

Der aktuelle Auth-Code setzt das Creator-Session-Cookie `cfs_session` mit `Path=/`. TikTok OAuth verwendet den festen Callbackpfad `/api/auth/tiktok/callback`; das OAuth-State-Cookie gilt ebenfalls für `/`. `redirectUri()` weist andere TikTok-Callbackpfade zurück. Eine unveränderte Weiterleitung oder ein Präfix `/review` funktioniert deshalb nicht. Eine Proxyimplementierung müsste zusätzlich URLs, HTTP-Redirects, Callbackpfad, Cookiepfade/-namen, CSRF/Origin-Regeln, Uploads, CSP, Fehlerantworten und alle API-/Asset-Referenzen konsistent umschreiben.

Entscheidend ist die Browsergrenze: `https://cfs-zockt.de/review/` und `https://cfs-zockt.de/` sind derselbe Origin. `Path=/review` trennt zwar, welche HTTP-Anfragen ein Cookie automatisch mitsenden, verhindert aber nicht, dass andere JavaScript-Seiten derselben Origin Review-URLs anfragen oder Browser-Speicher derselben Origin lesen. Die Website verwendet `localStorage` und `sessionStorage` an mehreren Stellen. Der vorhandene globale Security-Header setzt X-Frame-Options und weitere Header, aber keinen Content-Security-Policy-Header; die Review-Seite kann daher aktuell auch keine engere CSP erben. CSP kann das Verhalten einzelner Dokumente begrenzen, ersetzt bei identischem Origin jedoch keine voneinander unabhängige Browser-Sicherheitsgrenze.

Damit kann ein Reverse Proxy auf dem Production-Origin mit isolierter Review-Datenbank die **Backend-Datenhaltung** trennen, aber unter den aktuellen Bedingungen nicht nachweisen, dass Review-JavaScript keinen Zugriff auf Production-APIs, Production-Cookies oder Origin-Speicher erhält. Eine solche Proxyroute wird nicht implementiert oder auf Production bereitgestellt, solange diese Sicherheitsanforderung offen ist.

### Vorhandene Render-Ressourcen und Geheimnisschutz

Die Render-Lesekontrolle zeigt einen bestehenden Service `CFS-TikTok-Backend` auf `https://cfs-tiktok-backend.onrender.com`, Branch `security/production-neon-tls-20261125`, Free-Tarif, Auto-Deploy aus. Variablennamen für `DATABASE_URL`, `SESSION_SECRET`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` und `TIKTOK_REDIRECT_URI` sind vorhanden. Diese Metadaten belegen **keine** getrennte Datenbank, getrennte Token oder einen geeigneten Review-Datenbestand; die Werte wurden nicht gelesen. Der Staging-Service ist ein eigener Host. Es erfolgte weder eine DB-Zielprüfung anhand von Zugangsdaten noch eine HTTP-/OAuth-Anfrage.

`tiktok-consent-proposal.patch` ist weder in der Projektwurzel noch unter den bereitgestellten Anhängen auffindbar. Daher konnte dieser konkrete Patch nicht geprüft oder angewendet werden. Die vorhandene OAuth-Implementierung fordert weiterhin die vier Scopes `user.info.basic`, `user.info.profile`, `user.info.stats` und `video.list` an; es wurde keine neue Zustimmungs- oder Provideraktion ausgelöst.

### Sichere nächste Architektur

Die technisch sichere Alternative ist eine vollständig eigenständige Review-Origin-Umgebung mit eigener Datenbank, Session-/Token-Schlüsseln, TikTok-Testkonfiguration, Testkonten, Uploadspeicher und Projekten. TikTok hatte zuvor die Annahme eines abweichenden Hostnamens nicht garantiert. PC-Codex muss deshalb vor jeder Einrichtung eine schriftliche Bestätigung einholen, ob die vollständige, funktionsfähige Review-App auf `https://cfs-zockt-staging.onrender.com` oder einer isolierten Review-Subdomain als Website-/Demo-Origin akzeptiert wird, während der registrierte Markenauftritt `cfs-zockt.de` bleibt. Das Demo-Video muss dann den von TikTok bestätigten Origin durchgehend zeigen.

Falls TikTok ausschließlich den Production-Origin verlangt, ist vor Implementierung ein konkretes Security-Design für den Reverse Proxy erforderlich. Es muss nachweisen, wie produktive API-Zugriffe und Sessions technisch ausgeschlossen werden; eine bloße Pfadtrennung, Cookie-Path-Regel oder ein weiterer Redirect erfüllt diese Bedingung nicht. Vorhandene `CFS-TikTok-Backend`-Ressourcen gelten erst nach zielbezogenem Nachweis von Branch, Datenbankprojekt/-branch, Token-Schlüsseln, Medienpfad und Callback als Kandidat.

### Änderungen, Prüfung und Freigabegrenzen

- Ausschließlich dieser zentrale Abschlussbericht wurde in diesem Nachtrag geändert. `git diff --check`: **PASS**. Kein Laufzeittest, keine Proxyimplementierung und kein OAuth-Test wurden als durchgeführt ausgegeben.
- PR #160 bleibt Draft auf Branch `codex/phase19-tiktok-readiness-20261216`, Head `fc0e6a36848ea4189c76e1085abae4eea76089dd`; der zugehörige CI-Lauf 874 ist **SUCCESS**. Es erfolgten kein Merge, Push dieses Nachtrags oder Deployment.
- Keine Production-Route, DNS-, Render-, Neon-, Cookie-, CSP- oder OAuth-Einstellung wurde verändert. Keine Datenbankmigration und keine TikTok-Zustimmung wurde ausgeführt.

Für die Fortsetzung wird benötigt: (1) TikToks schriftliche Entscheidung zum isolierten vollständigen Review-Origin oder zur konkreten Proxyarchitektur, (2) im normalen Render-/Neon-Dashboard bestätigte Zielnamen und getrennte Laufzeitkonfiguration, ohne Zugangsdaten weiterzugeben, (3) Freigabe und Prüfung der Rechtstexte sowie des öffentlichen Kontakts, (4) falls ein Subpfad zwingend ist, eine ausdrückliche Sicherheitsentscheidung zur verbleibenden Same-Origin-Vertrauensgrenze. Bis dahin bleibt die geschlossene Beta aktiv.

## BERICHT A – VS CODE – REVIEW ARCHITEKTUR UND PLATTFORM (17.12.2026)

### Arbeitsstand und PR-Abgleich

Lokaler Branch: `codex/platform-design-20261212`, HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`; kein Branchwechsel und kein Commit. `git status --short` zeigt aktuell 51 Einträge; der ältere Bericht nannte 47. Alle aktuell sichtbaren Einträge blieben erhalten. Die frühere uncommitted Momentaufnahme ist nicht aus einem Commit rekonstruierbar; es wurde nichts zurückgesetzt. `work/` erscheint in der normalen Statusansicht aggregiert, enthält bei `--untracked-files=all` zahlreiche lokale Screenshots und Prüfdateien.

PR [#160](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/160) bleibt offen, Draft und mergefähig. HEAD `fc0e6a36848ea4189c76e1085abae4eea76089dd`, Basis `93fe72d83a6af228e759b2cdf4e44e724ae66329`; GitHub Actions-Lauf 874 auf diesem HEAD: `success`. Enthaltene 17 Pfade:

```text
assets/css/cfs-tiktok-status-v122.css
assets/js/page-login.js
package.json
pages/creator-suite.html
pages/login.html
pages/tiktok.html
scripts/test-account-delete-storage.mjs
scripts/test-registration-policy.mjs
scripts/test-registration-throttle.mjs
scripts/test-static-boundary.mjs
scripts/test-tiktok-integration.mjs
server.js
src/account-deletion.js
src/auth.js
src/media-file-cleanup.js
src/registration-policy.js
src/registration-throttle.js
```

Die übrigen 34 Status-Einträge sind lokal und nicht in PR #160: `.env.example`, `assets/css/cfs-reference-home-v1.css`, `docs/operations/GENERALAUFTRAG_66_80_ABSCHLUSSBERICHT.md`, `docs/operations/TIKTOK_APP_REVIEW_VIDEO_SCRIPT.md`, `docs/operations/DESIGN_SYSTEM_REVIEW_2026-12-12.md`, `pages/cfson-lab.html`, `pages/datenschutz.html`, `pages/forgot-password.html`, `pages/impressum.html`, `pages/launcher-download.html`, `pages/merch.html`, `pages/nutzungsbedingungen.html`, `pages/plans.html`, `pages/reset-password.html`, `pages/roadmap.html`, `pages/security.html`, `pages/support.html`, `pages/verify-email.html`, `scripts/lib/owned-process.mjs`, `scripts/lib/local-password-login-acceptance.mjs`, `scripts/lib/postgres-process-diagnostic.mjs`, `scripts/run-local-codex-session.mjs`, `scripts/test-authenticated-browser.mjs`, `scripts/test-local-codex-session-contract.mjs`, `scripts/test-owned-process.mjs`, `scripts/test-public-design-browser.mjs`, `scripts/test-public-home.mjs`, `scripts/test-active-discord-links.mjs`, `scripts/test-local-password-login-contract.mjs`, `scripts/test-review-security.mjs`, `src/provider-oauth.js`, `src/tiktok.js`, `src/http-security-headers.js` und `work/`. Pfadüberschneidung bedeutet nicht, dass die lokalen uncommitted Inhalte mit dem PR-Blob identisch sind; dieser Checkout ist nicht der PR-HEAD.

Rechtstexte, interne Berichte und visuelle Belege sind nicht in PR #160. Die automatische Freigabeprüfung wies die lokale Impressum-Fassung wegen privater Kontaktangaben zurück; sie blieb lokal. Diese Sperre wurde nicht umgangen.

### Review-Origin und ausführbare Zielvorlage

Render-Lesekontrolle: Service `cfs-zockt-staging`, Free, öffentlich unter `https://cfs-zockt-staging.onrender.com`, Branch `codex/platform-design-20261212`, Auto-Deploy aus. Render-Variablen gelten für den ganzen Service statt je Custom Domain. Ein DNS-Alias auf diesem Service isoliert somit weder Datenbank noch Session-/Provider-Schlüssel. Der tatsächliche `DATABASE_URL`-Zielhost wurde nicht verifiziert; keine Zugangsdaten gelesen oder ausgegeben.

Neon-Lesekontrolle: kein Branch `review`. `staging-isolated-test` (`br-plain-thunder-baw1h5fi`) ist `ready`, Kind des Default-Branches `production` (`br-patient-wind-baf5d6mx`) und stammt aus `parent-data`. Er ist kein nachgewiesen leerer/bereinigter Review-Datenbestand und wird nicht verwendet. Kein Branch und keine DB wurden erstellt/geändert.

Render unterstützt Custom Domains und TLS auch für Free Web Services. Die Domainquote hängt vom Workspace ab: Hobby enthält zwei Domains, darüber hinaus nennt Render 0,25 US-Dollar je Domain/Monat. Verfügbare Domain-Slots und DNS-Anbieterkosten sind nicht verifiziert. Domain zuerst beim Zielservice in Render hinzufügen; nur die dort angezeigten DNS-Werte verwenden. Für Subdomains ist üblicherweise ein CNAME auf den angezeigten `onrender.com`-Host nötig; TLS wird nach Verifikation automatisch ausgestellt/erneuert. Quellen: [Custom Domains](https://render.com/docs/custom-domains), [DNS](https://render.com/docs/configure-other-dns), [TLS](https://render.com/docs/tls), [Free Services](https://render.com/docs/free).

**Vorlage, nicht aktiviert:** separater Render-Service `cfs-zockt-review` auf einem ausdrücklich freigegebenen Entwicklungscommit, statt die Review-Subdomain an den bestehenden Staging-Service zu hängen. Eigene leere oder nachweislich synthetische Review-DB, unabhängige Schlüssel und OAuth-Konfiguration. Free-Compute, Domainquote, Limits und Neon-Kosten vor Einrichtung im Dashboard bestätigen. Keine Ressource wurde angelegt.

```dotenv
NODE_ENV=production
HOST=0.0.0.0
PORT=<Render-intern-vorgegeben>
APP_BASE_URL=https://review.cfs-zockt.de
APP_ALLOWED_ORIGINS=https://review.cfs-zockt.de
DATABASE_SSL=true
DATABASE_URL=<nur separat erzeugte leere/synthetische Review-DB; nie in Bericht/Git eintragen>
SESSION_SECRET=<neu, ausschließlich Review>
PROVIDER_TOKEN_KEY=<neu, ausschließlich Review>
CFS_TIKTOK_REVIEW_MODE=yes
CFS_REVIEW_HOST_COOKIE_PREFIX=yes
CFS_PUBLIC_REGISTRATION_ENABLED=no
TIKTOK_CLIENT_KEY=<bestehende autorisierte App nur nach Portal-Freigabe>
TIKTOK_CLIENT_SECRET=<direkt und separat im Render-Dashboard setzen>
TIKTOK_REDIRECT_URI=https://review.cfs-zockt.de/api/auth/tiktok/callback
TIKTOK_REDIRECT_URIS=https://review.cfs-zockt.de/api/auth/tiktok/callback
ASSET_STORAGE_PROVIDER=local
ASSET_UPLOAD_ROOT=/tmp/cfs-review-uploads
```

Der einzige implementierte Uploadadapter ist `local`. Render-Free-Dateien sind flüchtig; `/tmp/cfs-review-uploads` ist nicht neustart-/deploymentbeständig. Es gibt keine nachgewiesene dauerhafte Review-Medienablage. `ASSET_STORAGE_BUCKET` nicht setzen: Nicht-Local-Provider werden vom Code abgewiesen. Persistente Ablage bleibt ein separater Infrastrukturentscheid.

Freigegebene Reihenfolge: (1) Render-/Neon-Kosten und Domainquote prüfen; (2) leere/synthetische Review-DB anlegen und Parent/Inhalt nachweisen; (3) separaten Render-Service mit getrennten Variablen/Secrets konfigurieren; (4) Subdomain an genau diesen Service binden und nur vom Dashboard angezeigte DNS-Einträge setzen; (5) Domain und TLS verifizieren; (6) Host, DB-Ziel, Health/Readiness, Cookies, CSP, geschlossene Registrierung und Upload prüfen; (7) Website und denselben HTTPS-Callback im TikTok-Portal eintragen; (8) erst nach persönlicher Freigabe echten OAuth-Test mit dem bestehenden Konto durchführen. TikTok verlangt für Web den registrierten absoluten HTTPS-Redirect und Portal-Konfiguration ([Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web), [Overview](https://developers.tiktok.com/docs/en/login-kit-overview)).

Rollback: Review-Redirect im TikTok-Portal deaktivieren/entfernen, Review-CNAME entfernen, Domain vom Review-Service lösen; Service und synthetische DB erst nach separater Entscheidung beenden. Review-Secrets widerrufen/rotieren; keine Staging-/Produktionswerte überschreiben.

### Same-Origin-Proxy und Sicherheitsgrenzen

`https://cfs-zockt.de/review/` wird verworfen. Das ist derselbe Browser-Origin wie Produktion; Cookie-`Path` verhindert nicht, dass gleich-origin JavaScript Review-Endpunkte anspricht oder denselben Origin-Speicher nutzt. Die Anwendung nutzt Web Storage, besitzt keine Review-Proxy-/Pfadumschreibung, und OAuth-/API-Pfade liegen im Root. Eine getrennte Backend-DB beweist keine Browser- oder Sitzungsisolation. Keine Proxyroute wurde gebaut.

Lokal implementiert ist eine zusätzliche standardmäßig ausgeschaltete Option. Nur `CFS_TIKTOK_REVIEW_MODE=yes` aktiviert die CSP; Standard-/Produktionsantworten bleiben unverändert. Nur `CFS_REVIEW_HOST_COOKIE_PREFIX=yes` benennt Session- und OAuth-State-Cookies in `__Host-` um; geprüft werden `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` und kein `Domain`. Aktivierung nur auf eigenem HTTPS-Host. Die CSP ist noch keine strikte XSS-Abwehr: bestehende Seiten brauchen `'unsafe-inline'` und die Policy erlaubt breite HTTPS-/Blob-Quellen. CSP-Berichtsendpoint/-speicher fehlen; Admin-Telemetrie muss „nicht verfügbar“ melden. Kein Service Worker gefunden; Web-Storage-Inhalte wurden nicht gelöscht oder verschoben.

### TikTok Login Kit Patch

Die angegebene `tiktok-consent-proposal.patch` war am mitgeteilten persönlichen Pfad erreichbar und wurde geprüft. `src/tiktok.js` setzt die Option benutzergesteuert um: Nur `?show_consent=1` ergänzt TikToks offiziellen Parameter `disable_auto_auth=1`; Normalfluss, Scope-Liste, `state`, bestehende CFS-Kontobindung und Callback bleiben unverändert. Keine zweite TikTok-Verbindung wird verlangt. TikTok-Vertragsprüfungen bestehen; keine echte OAuth-Sitzung oder Provideraktion durchgeführt.

### Rechtstexte und Konten

PR #160 enthält Registrierung standardmäßig geschlossen, explizite Aktivierung mit E-Mail-Verifizierung, begrenzte Registrierungsversuche sowie kontoisolierte Medienbereinigung beim Löschen. Lokale Vertragschecks umfassen Login/CSRF/Rollen/Weiterleitungen/Logout. Das IP-/E-Mail-Limit ist pro Prozess, nicht instanzübergreifend; öffentliche Mehrinstanz-Registrierung braucht einen gemeinsamen Limiter. Kein echter Mail-/Providerablauf lief. Aktualisierte Datenschutz-/Nutzungsbedingungen und Impressum bleiben unveröffentlicht und brauchen juristische/persönliche Freigabe. Registrierung ist deaktiviert; in diesem Nachtrag kein Konto angelegt oder gelöscht.

### Tatsächliche Prüfungen

- `npm.cmd run check`: **PASS**, Exitcode 0; vollständige lokale Kette einschließlich TikTok, Registrierung, Kontolöschung, CSP-/Cookie-, Creator-/Studio-/Launcher-Verträge und PowerShell 5.1 Parser (13 Skripte). Bash/Docker-abhängige PG18-Refusal-Prüfung wurde auf Windows lokal übersprungen; dies ist kein realer DB-Start/Restore-Nachweis.
- Browserlauf mit beiden Review-Flags: **PASS**, 30 öffentliche Ansichten, 0 axe-Verstöße, 0 schwerwiegende/kritische Verstöße; Health-Antwort enthielt erwartete CSP. Screenshots: `C:\Users\cstau\AppData\Local\Temp\cfs-public-design-86b514e5-c296-4006-87c9-60c69b63c714`, nicht in Git übernommen.
- `node scripts/test-review-security.mjs`, `node scripts/test-tiktok-integration.mjs`, Syntaxprüfungen und `git diff --check`: **PASS**. Kein Netzwerk-/OAuth-Test und keine Anmeldung auf Render.
- Die sechs freigegebenen Designreferenzen wurden eingesehen. Das ist keine Abnahme einer vollständigen Designüberarbeitung.

### Eine persönliche Freigabevorlage

```text
1. TikTok bestätigt schriftlich https://review.cfs-zockt.de als Website-/Demo-Origin: [ja/nein; Nachweis]
2. Separater Render-Free-Service und separate synthetische Review-DB freigegeben; Kosten/Quoten geprüft: [ja/nein; Namen]
3. DNS-Eigentümer kann den von Render angezeigten Review-CNAME setzen: [ja/nein]
4. Domain im Render-Workspace kostenlos verfügbar; weitere DNS-Kosten: [Betrag/keine; geprüft durch]
5. Datenschutz, Nutzungsbedingungen, Impressum und öffentliche Kontaktangaben juristisch geprüft/freigegeben: [ja/nein]
6. TikTok-App, erforderliche Produkte/Scopes und Review-Callback im Portal freigegeben: [ja/nein]
7. Echter OAuth-Test mit bestehendem autorisiertem CFS-Konto freigegeben: [ja/nein]
8. Öffentliche Registrierung bleibt bis zum gemeinsamen Rate-Limit-Speicher deaktiviert: [bestätigen]
9. Medien: [flüchtige synthetische Testmedien / separat genehmigte persistente Lösung]
```

**Status:** PR #160 bleibt Draft; CI 874 grün; kein Merge, Push, DNS-, Render-, Neon-, Portal- oder Deploymentvorgang. Lokaler Branch bleibt auf `93fe72d`; lokale Statuszeilen und `work/`-Belege erhalten. Neue Review-Sicherheitsänderungen sind lokal und nicht in PR #160. Veröffentlichung erfordert ein separat geprüftes Security-PR und danach die ausdrücklich genehmigte Review-Infrastruktur.

## BERICHT A – VS CODE – ENTWICKLUNGSPHASE 20 (17.12.2026)

### Bestandsschutz und reproduzierbare Sicherung

Der ursprüngliche Arbeitsbaum blieb auf Branch `codex/platform-design-20261212`, HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`. Es gab keinen Reset, Clean, Branchwechsel oder Löschvorgang. Der zuletzt gemessene Status umfasst 54 zusammengefasste Statuszeilen beziehungsweise 173 geänderte/ungetrackte Dateipfade bei vollständiger Auflösung; `work/` enthält lokale Screenshot- und Prüfartefakte und wurde nicht veröffentlicht. Der Inhalt wurde mit einem zweiten außerhalb des Repositories gespeicherten Snapshot unter `%LOCALAPPDATA%\Temp\CFS-Zockt-phase20-worktree-backup-refresh-20261217` gesichert. Für alle 173 Dateien wurden Quell- und Ziel-SHA-256 verglichen; insgesamt 57.857.179 Bytes. Ein JSON-Dateimanifest sowie binäre Arbeits- und Index-Patches liegen daneben. Das Verzeichnis liegt in `%LOCALAPPDATA%\Temp` und ist daher eine kurzfristige Wiederherstellungskopie, kein dauerhaftes Archiv.

Der Abgleich der 17 PR-#160-Pfade gegen den exakten PR-Head `fc0e6a36848ea4189c76e1085abae4eea76089dd` ergab 13 identische Git-Blobs und vier inhaltlich abweichende Pfade: `package.json`, `scripts/test-tiktok-integration.mjs`, `server.js` und `src/auth.js`. Daher ist dieser Checkout nicht identisch mit PR #160; die Abweichungen wurden nicht pauschal in den PR kopiert. PR #160 bleibt offen und Draft, Basis `codex/platform-design-20261212`, Head `fc0e6a3`; CI-Lauf 874 ist weiterhin erfolgreich. Die 54 Statuszeilen werden vollständig erhalten.

### Review-Datenbank-Sperre und GitHub-Arbeitspaket

Implementiert wurde eine optionale, standardmäßig inaktive Zielprüfung in `src/review-db-target.js`, eingebunden in `src/db.js`. Nur bei `CFS_TIKTOK_REVIEW_MODE=yes` akzeptiert sie eine PostgreSQL-Verbindung zu Neon, den exakt konfigurierten Host und Datenbanknamen, erfordert `DATABASE_SSL=true` und lehnt einen als Production konfigurierten Host ab. Fehlercodes enthalten keine Verbindungsdaten. Neue synthetische Negativprüfungen liegen in `scripts/test-review-db-target.mjs` und sind in `npm run check` aufgenommen. Ohne Review-Modus bleibt der bisherige Pfad unverändert.

Das Vier-Dateien-Arbeitspaket wurde als gestapelter Draft-PR [#161](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/161) erstellt, basierend auf PR-#160-Head `fc0e6a3`, damit dessen Änderungen nicht dupliziert werden. Branch `codex/phase20-review-db-target-20261217`, Commit `00063fc52d3c9819c68b45dc4807482f5a460246`; Dateien: `src/db.js`, `src/review-db-target.js`, `scripts/test-review-db-target.mjs`, `package.json`. Beim letzten Prüfschritt lief GitHub Actions-Lauf 875 („Website checks“); ein fertiges CI-Ergebnis lag noch nicht vor. PR #161 ist Draft und wurde nicht gemergt.

Wichtige Grenze: Die Prüfung bestätigt nur, dass die konfigurierte URL der erwarteten Host-/Datenbankkennung entspricht. Sie beweist weder, dass ein live vorhandenes Neon-Ziel leer oder parentlos ist, noch dass Render tatsächlich diese Konfiguration verwendet. Es wurde kein Datenbankhost kontaktiert, keine Review-Datenbank erstellt und kein Migrationslauf ausgeführt. Eine echte Isolation muss vor Cloud-Nutzung unabhängig über den Neon-Branch/Projekt und den Render-Environment-Eintrag belegt werden.

### Anbieterquoten, Origin und persönliche Portal-Konfiguration

Die zuvor direkt ermittelten Render-Metadaten bleiben maßgeblich: Der bestehende Staging-Service ist Free in Frankfurt, Auto-Deploy ist ausgeschaltet und Render-Variablen gelten für den gesamten Dienst. Deshalb würde das Hinzufügen von `review.cfs-zockt.de` zu genau diesem Service keine Konfigurations- oder Datenbankisolation schaffen. Der Host der tatsächlich hinterlegten `DATABASE_URL` wurde weiterhin nicht ausgegeben oder verglichen.

Neon Free veröffentlicht als Richtwerte 100 Projekte, 10 Branches je Projekt, 100 CU-Stunden und 1 GB Speicher je Projekt sowie 5 GB Egress; aktuelle Kontorestwerte und Abrechnungseinstellungen waren nicht über die angeschlossene Kontoschnittstelle sichtbar. Render Free teilt 750 Instanzstunden pro Monat im Workspace, verwendet flüchtigen lokalen Speicher und versetzt inaktive Free-Webdienste nach 15 Minuten in den Schlaf. Der aktuelle Verbrauch und die tatsächlich verfügbare Domainquote konnten nicht festgestellt werden. Die Tarif- und Funktionsgrenzen sind anhand der Anbieterunterlagen dokumentiert, aber kein Live-Quota-Nachweis. Es wurde keine zusätzliche kostenpflichtige oder kostenlose Cloud-Ressource angelegt.

Sicherer nächster Weg: erst TikToks schriftliche Annahme eines getrennten Review-Origins bestätigen; danach im normalen Dashboard Kosten/Quoten, einen leeren oder synthetisch befüllten eigenen Neon-Zweig/-Projekt, getrennte Render-Secrets, Session-/Provider-Schlüssel, Callback, Speicher und Domain nachweisen. Nur wenn das Konto die Einrichtung kostenlos trägt, die Domain am dedizierten Review-Service konfigurieren. Die bestehende Review-Subdomain darf nicht an den produktiv genutzten Staging-Service gebunden werden. TikTok-OAuth und persönliche Portaländerungen benötigen die Kontoinhaberfreigabe.

Die Same-Origin-Variante `/review/` bleibt verworfen: gleiche Origin teilt Browser-Vertrauensgrenzen und Origin-Speicher; die App besitzt keine geprüfte Proxy-/Pfadumschreibung. Eine isolierte Server-Datenbank allein behebt das nicht. Die konkrete Domain- und TikTok-Portalentscheidung bleibt persönlich.

### TikTok, Kontoschutz, Recht und Medien

Der bereitgestellte Login-Kit-Patch war erreichbar und geprüft. `?show_consent=1` ergänzt in `src/tiktok.js` den offiziellen Parameter `disable_auto_auth=1`; ohne diese ausdrückliche Nutzeraktion bleibt der normale bestehende Ablauf bestehen. Scope-Liste, State, Callback und Kontobindung bleiben erhalten. TikTok-Dokumentation bestätigt, dass dieser Parameter den Zustimmungsdialog erzwingt. Keine reale OAuth-Autorisierung, kein Provideraufruf und keine zweite TikTok-Verbindung wurden ausgeführt.

Die Standard-CSP ist unverändert. Die optionale Review-CSP bleibt aufgrund von Inline-Skripten und breiten HTTPS-/Blob-Quellen eine zusätzliche Begrenzung, keine strikte XSS-Policy. Hostgebundene `__Host-`-Cookies sind nur über die dokumentierten, standardmäßig ausgeschalteten Review-Flags vorgesehen. Es wurden kein Service Worker, keine Browserdaten und keine Produktionssession verändert.

Registrierung bleibt geschlossen, solange sie nicht ausdrücklich aktiviert wird. Die bereits in PR #160 vorbereitete Registrierungsdrosselung ist pro Prozess und schützt deshalb Mehrinstanzbetrieb nicht ausreichend; hierfür wird ein gemeinsamer Rate-Limit-Speicher benötigt. E-Mail-Verifizierung, Passwortwiederherstellung und Löschung benötigen zusätzlich den persönlichen Test mit tatsächlicher Mailkonfiguration. Rechtstextentwürfe und die lokale Impressumsdatei mit privaten Kontaktangaben blieben aus GitHub und öffentlicher Veröffentlichung ausgeschlossen; juristische Freigabe und eine freigegebene Geschäfts-/Kontaktadresse fehlen. Es gibt nur den lokalen Uploadadapter; Render-Free-Dateien sind nicht dauerhaft. `ASSET_STORAGE_BUCKET` wird nicht unterstützt. Keine Medienablage wurde extern konfiguriert.

### Tatsächliche Prüfungen und Ergebnisstand

- `npm.cmd run check`: **PASS**, Exitcode 0 im lokalen Arbeitsbaum; vollständige vorhandene Testkette einschließlich Review-Security, Review-DB-Target, Plattformverträgen und PowerShell-5.1-Syntaxprüfungen.
- `node scripts/test-review-db-target.mjs`: **PASS**; Zielhost, Datenbankname, TLS, Production-Host und Loopback-Negativfälle fail-closed geprüft.
- `node --check src/review-db-target.js`, `node --check src/db.js`, `git diff --check`: **PASS**. Git meldet ausschließlich dokumentierte LF/CRLF-Hinweise.
- Browserlauf mit Review-Flags: **PASS**, 30 öffentliche Ansichten und 0 axe-Verstöße im geprüften Umfang. Keine authentifizierte Live-Website und kein TikTok-Portal getestet.
- GitHub PR #160: offen, Draft, CI 874 erfolgreich. PR #161: offen, Draft, CI-Lauf 875 (**PASS**) auf Commit `00063fc52d3c9819c68b45dc4807482f5a460246`. CI 875 schloss `npm run check`, PostgreSQL-18-Registrierungs-/Creator-End-to-End, Recovery, Baseline-/Migrations-/Dump-Restore-Rehearsals, Website-Studio-Medienisolation, authentifizierte Browsermatrix und Lighthouse-Schritte erfolgreich ab. Die in CI geprüften Migrationen liefen auf isolierten CI-Datenbanken; dies ist keine Freigabe für Neon- oder Render-Datenbanken. Kein Merge, Deployment, DNS-Wechsel, Anbieteraktion, dauerhafte Migration oder echte OAuth-Zustimmung.
- Der Bash-/Docker-abhängige PostgreSQL-18-Lauf war in der Windows-Umgebung lokal nicht ausführbar. Anders als beim lokalen Lauf wurden PostgreSQL-18-Start und isolierte Rehearsals in CI 875 tatsächlich ausgeführt und bestanden. Eine tatsächliche leere Review-Neon-DB oder deren Parent-Isolation wurde nicht erstellt oder nachgewiesen.

### Noch benötigte persönliche Aktionen

1. TikToks schriftliche Bestätigung für den getrennten Review-Origin und die konkrete OAuth-Portalfreigabe bereitstellen.
2. Im Render-/Neon-Dashboard Zielbranch, Parent, tatsächlichen Render-Datenbankhost, Quoten und Kosten getrennt prüfen; keine Zugangsdaten übermitteln. Erst danach eine persönlich freigegebene leere/synthetische Review-Datenbank anlegen.
3. Die private Impressums-/Datenschutz-/Nutzungsbedingungenfassung mit verantwortlicher Stelle, öffentlicher Anschrift, Supportkontakt und tatsächlichen Anbietern juristisch prüfen lassen.
4. Einen instanzübergreifenden Rate-Limit-Speicher und eine dauerhafte Medienablage vor öffentlicher Registrierung beziehungsweise Uploadbetrieb freigeben.
5. PR #160 und den darauf gestapelten PR #161 nach vollständiger CI-/Review-Prüfung getrennt freigeben. PR #161 darf erst nach PR #160 in den Entwicklungs-/Staging-Zweig gelangen; Staging bleibt bis zum separaten Ziel- und Sicherheitsnachweis gesperrt.

**Abschlussstatus Phase 20:** Der lokale Arbeitsstand ist inhaltlich gesichert und Review-DB-Verwechslungen werden im Review-Modus fail-closed blockiert. Die Plattform wurde weder öffentlich freigeschaltet noch an TikTok, Render oder Neon geändert. CI 875, Providerfreigabe, Quoten, leere Datenbankisolation, juristische Freigaben, Multi-Instance-Limiter und persistenter Medienspeicher bleiben offen.

## BERICHT A – VS CODE – ENTWICKLUNGSPHASE 21

### Sicherung und Git-Abgleich

- Ausgangspunkt bleibt Branch `codex/platform-design-20261212`, HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`. Die ursprüngliche Arbeitskopie wurde weder zurückgesetzt noch bereinigt.
- Das bisherige Phase-20-Archiv mit 173 Dateien / 57.857.179 Bytes wurde in den Phase-21-Archivordner mitgenommen und erneut gegen sein internes SHA-256-Manifest geprüft: 0 Abweichungen.
- Zusätzlich wurde der Phase-21-Arbeitsstand mit 183 geänderten/unversionierten Dateien und 57.925.449 Bytes einschließlich Arbeitsdiffs, Status und SHA-256-Dateimanifest außerhalb des Checkouts abgelegt. Das Manifest hat SHA-256 `43E5994C7C27730E077A9C5A16405A3D2F9CC8267773AD0E7375BED134A105E5`; Kopierprüfung: 0 Abweichungen. Ablage: `Dokumente/CFS-Zockt-Archive/Phase21-2026-12-17`. Der Windows-Dateieigentümer ist das vorhandene Benutzerkonto; ACL-Vererbung blieb eingeschaltet, es wurden keine Rechte geändert.
- Wiederherstellbarkeit wurde durch Rückkopie der 183 Dateien sowie beider Diff-Dateien in einen separaten Temp-Ordner geprüft: 0 SHA-256-Abweichungen. Die bestehende Arbeitskopie blieb dabei unberührt; ein Git-Checkout/Anwendungs-Restore wurde nicht ausgeführt.
- Im lokalen Arbeitsstand waren `.env.example` und der SQL-Entwurf 041 die einzigen Dateien mit Secret-/SQL-artigen Dateinamen; der private Impressumsinhalt und sonstige unveröffentlichte Rechtstexte wurden nicht als GitHub-Dateien vorbereitet. Das Phase-21-Archiv bleibt privat und ist nicht für GitHub bestimmt.
- GitHub PR #160 bleibt offen/Draft (17 Dateien, Head `fc0e6a36848ea4189c76e1085abae4eea76089dd`, CI 874 laut PR). PR #161 bleibt offen/Draft (4 Dateien, Head `00063fc52d3c9819c68b45dc4807482f5a460246`, CI 875 laut PR) und weiterhin auf #160 gestapelt. Keine PR-Änderung, kein Commit, Push, Merge oder Deployment wurde ausgeführt. Ein gemeinsamer Kandidat ist lokal vorbereitet, aber noch nicht remote vollständig geprüft: die neuen PostgreSQL-18-Prüfungen haben in dieser Sitzung keinen erfolgreichen Lauf.

### Review-Datenbank-Schutz und synthetischer Review-Stand

- `src/review-db-target.js` verlangt im Review-Modus `DATABASE_URL`, explizites TLS und vollständige Review- und Produktionsidentitäten (Projekt, Branch, Endpoint, direkter Host, Datenbankname und Rolle). Exakte Host-/Endpoint-Zuordnung, direkte Endpunkte und voneinander getrennte Branch-, Endpoint-, Host- und Rollenidentitäten werden fail-closed geprüft; Pooler, Aliasabweichungen, fehlende Werte und ungültige Moduswerte werden abgewiesen.
- `src/db.js` ruft die Zielprüfung auch bei fehlender URL auf und erzwingt im Review-Modus Zertifikatsprüfung (`rejectUnauthorized: true`). `scripts/verify-review-db-isolation.mjs` prüft mit TLS in einer `READ ONLY`-Transaktion die verbundene Identität, Rollenprivilegien und leere Nutzerschemata; das Skript verbindet sich nur nach ausdrücklichem Opt-in und verändert keine Daten.
- `node scripts/test-review-db-target.mjs` und die Negativtests des Verifiers bestehen. Keine Neon- oder Produktionsdatenbank wurde kontaktiert.
- Es ist weiterhin kein leeres Review-Neon-Ziel nachgewiesen. Der bekannte Branch `staging-isolated-test` stammt vom Produktionsbranch; er ist daher kein synthetisch leerer Review-Zweig. Der Verifier kann die tatsächliche Review-Isolation erst nach Einrichtung eines eigenen Zieles belegen. Kein Branch, Endpoint, Schlüssel oder Dienst wurde angelegt.

### Gemeinsamer Missbrauchsschutz

- `migrations/041_shared_rate_limit_store.sql` ist ein Entwurf und bleibt aus `src/migrations.js` ausgeschlossen. Er speichert HMAC-Schlüsselhashes statt IP-Adressen, E-Mail-Adressen oder Tokens.
- `src/shared-rate-limit.js` reserviert begrenzte Zeitfenster transaktional und mit geordneten Advisory Locks; der vorbereitete isolierte Test verwendet zwei getrennte PostgreSQL-Pools (kein tatsächlicher Prozessneustart), Ablauf und begrenzte Bereinigung. Der dedizierte `CFS_RATE_LIMIT_HMAC_SECRET` muss auf allen Instanzen identisch und mindestens 32 Zeichen lang sein.
- `server.js` kann bei ausdrücklich aktiviertem Flag gemeinsame Limits für API-Anfragen, Registrierung samt Identitätspaar, Login samt Identitätspaar, Passwortreset, E-Mail-Verifizierung, OAuth-Start und Uploads erzwingen. Fehlende Schema-, Datenbank-, TLS- oder Proxykonfiguration führt zu HTTP 503; ein stiller Rückfall auf Prozesslimits ist ausgeschlossen. Abgelaufene Einträge werden bei aktivierter Funktion alle 15 Minuten in begrenzten Batches bereinigt.
- Client-IP-Weiterleitung ist standardmäßig nicht konfiguriert. `X-Forwarded-For` wird nur mit ausdrücklich festgelegter Quelle und Hop-Anzahl verwendet; der konkrete Render-Proxy-Vertrag muss vor Aktivierung persönlich anhand des tatsächlichen Laufzeitverhaltens geprüft werden.
- Öffentliche Registrierung benötigt zusätzlich `CFS_SHARED_RATE_LIMITS_ENABLED=yes` und funktionsfähige E-Mail-Verifizierung. Standardmäßig bleibt sie geschlossen. Migration 041 wurde weder registriert noch angewendet.
- Unit-/Kontrakttests für Proxy-Fail-Closed, Routenabdeckung, Geheimnisanforderung, geschlossene Registrierung und unregistrierte Migration bestehen. Der echte PG18-Test ist dem CI-Workflow hinzugefügt, wurde hier aber nicht ausgeführt. Der lokale Port 5432 war erreichbar; die nur für `cfs_ci` vorgesehene synthetische Anmeldung schlug mit PostgreSQL-Code `28P01` fehl. Es gab keine Datenbankänderung. Konkurrenz-, Mehrpool- und Rollenprüfungen bleiben bis zu einem erfolgreichen isolierten CI-Lauf `BLOCKED`.

### Medienablage, TikTok, Recht und mobile Korrektur

- Der aktuelle Uploadpfad ist weiterhin ausschließlich lokal. Render-Free-Dateien gelten nicht als persistent; weder Adapter noch Bucket wurden extern aktiviert. `ASSET_STORAGE_BUCKET` bleibt nicht unterstützt.
- Kostenfreie Kontingente sind keine Kostenobergrenze: Cloudflare R2 nennt für Standard 10 GB-Monat, 1 Mio. Class-A- und 10 Mio. Class-B-Operationen sowie freien Egress; Nutzung darüber wird berechnet. EU-Jurisdiktion ist verfügbar, muss beim Erstellen gewählt werden und ist danach nicht änderbar. Backblaze B2 nennt 10 GB frei und kostenlosen Egress bis zum Dreifachen des mittleren gespeicherten Volumens; überschüssiger Egress außerhalb bestimmter Partner kostet. Keine Registrierung, Bucket-Erstellung oder Provideränderung erfolgte. Quellen: [R2-Preise](https://developers.cloudflare.com/r2/pricing/), [R2-Datenstandort](https://developers.cloudflare.com/r2/reference/data-location/), [B2-Preise](https://www.backblaze.com/cloud-storage/pricing).
- Vorhandene TikTok-Login-Kit-Korrektur und vier Scopes blieben unverändert. Die vollständige vorhandene TikTok-Integrationsprüfung in `npm run check` besteht; kein OAuth-Aufruf, Sandboxwechsel oder Portalzugriff erfolgte.
- Unveröffentlichte Rechtstexte und private Kontaktangaben blieben lokal. Eine gemeinsame persönliche Freigabe und juristische Prüfung durch die verantwortliche Person sind weiterhin erforderlich; es wurden keine Angaben erfunden oder veröffentlicht.
- `assets/css/cfs-guide-v5.css` und der Responsive-Test verhindern abgeschnittene Guide-Texte durch flexible Mindestbreiten und Umbruchregeln. Der Browserlauf testete 16 Fälle auf 320, 390, 768 und 1440 Pixeln, einschließlich langer ungeteilter Wörter: PASS, keine horizontale Überbreite und keine Browserfehler. Bereits vorher vorhandene Screenshotnachweise wurden nicht neu erzeugt.

### Tatsächliche Prüfungen und offene Abnahme

- `npm.cmd run check`: **PASS**, Exitcode 0 für den aktuellen uncommitteten lokalen Arbeitsstand; der Lauf schloss die bestehende Projektregression, Browserprüfung des Guides, statische Projekt-/Assetprüfungen, TikTok-/Providerverträge, Review-Security, Review-DB-Target, PowerShell-5.1-Syntax und die neuen Rate-Limit-Verträge ein.
- `node scripts/test-shared-rate-limit-contract.mjs`, `node scripts/test-registration-policy.mjs`, `node scripts/test-registration-throttle.mjs`, `node scripts/test-review-db-target.mjs`, `node scripts/test-mobile-guide-overlap.mjs`, `node --check` der geänderten Server-/DB-Module und `git diff --check`: **PASS**.
- Nicht nachgewiesen: isolierter PG18-Lauf der Migration 041, authentifizierte vollständige Browsermatrix, Lighthouse-Messungen und persistenter Medien-Upload/Restore. Vorherige CI-Ergebnisse 874/875 gehören zu den alten PR-Heads und gelten nicht für diesen lokalen Stand.
- Keine dauerhafte Migration, Produktionsänderung, Neon-/Render-Änderung, OAuth-Zustimmung, Providerregistrierung, Gebühr, Merge oder Deployment erfolgte.

### Nächste konkrete Freigaben und Eingriffe

1. PC-Codex muss einen eindeutig isolierten PostgreSQL-18-CI-Lauf für Migration 041 samt Zwei-Pool-Konkurrenz, Ablaufbereinigung und eingeschränkter Rolle erfolgreich abschließen. Der lokale PostgreSQL-Port ist mit bekannten synthetischen Testzugangsdaten nicht authentifizierbar.
2. Der Betreiber muss nach schriftlicher TikTok-Antwort und Kontingentprüfung ein tatsächlich leeres, synthetisches Review-Ziel samt getrennten Zugangsdaten/Schlüsseln bereitstellen; erst danach darf der read-only Isolationsverifier ausgeführt werden.
3. Vor Aktivierung des gemeinsamen Limiters sind der tatsächliche Render-Proxy-Header und Hop-Vertrag sowie ein stabiler gemeinsamer HMAC-Schlüssel im normalen Benutzer-/Dienstkontext zu verifizieren. Öffentliche Registrierung bleibt bis dahin aus.
4. Für dauerhafte Medienablage muss der Kontoinhaber einen Anbieter und eine feste Kostenobergrenze auswählen und die Datenresidenz-/Datenschutzbedingungen freigeben. Ein kostenloses Kontingent ist kein zugesicherter kostenfreier Betrieb.
5. Verantwortliche Anschrift, Supportkontakt und Rechtstexte müssen persönlich/juristisch geprüft werden.
6. PR #160 und #161 müssen nach vollständiger Prüfung als eine Integrationsfolge behandelt werden; für Phase 21 wurde noch nichts gepusht. Kein Staging-Deployment ist freigegeben.

**Abschlussstatus Entwicklungsphase 21:** Sicherung erstellt und geprüft, Review-Zielschutz verstärkt, gemeinsame Rate-Limit-Implementierung vorbereitet und an sensible API-Wege gebunden, mobile Guide-Abschneidung behoben und lokale Vollregression bestanden. PG18-Mehrinstanznachweis, echtes leeres Review-Ziel, freigegebene Medienablage, TikTok-Bestätigung, juristische Freigabe sowie konsolidierte GitHub-CI bleiben offen.

## BERICHT A - VS CODE - ENTWICKLUNGSPHASE 21 - TECHNISCHER NACHTRAG (17.12.2026)

Dieser Nachtrag dokumentiert zusaetzliche lokale Aenderungen nach dem oben beschriebenen Phase-21-Archiv. Er aktualisiert insbesondere die fruehere Medienadapter-Aussage: Ein Adapter ist nun im Code vorbereitet; ein externer Bucket wurde weder konfiguriert noch praktisch als persistent nachgewiesen.

### Implementierte Aenderungen

- `src/studio-adapter.js` liefert der Szenenbibliothek ausschliesslich veroeffentlichte Widget-Projekte desselben Kontos als bereinigte, begrenzte Widget-Daten. Private Entwuerfe und fremde Konten werden ausgeschlossen. Der Creator-Flow-Test enthaelt zusaetzliche DB-End-to-End-Pruefungen fuer Sichtbarkeit, Kontoisolation sowie Speichern und Wiederoeffnen einer Szene; mangels authentifizierbarer isolierter Testdatenbank wurde dieser DB-Teil hier nicht ausgefuehrt. `scripts/test-widget-scene-library.mjs` ergaenzt einen ausfuehrbaren Vertragstest und ist in `npm run check` eingebunden.
- `src/upload-storage.js` stellt einen austauschbaren lokalen beziehungsweise optionalen S3-kompatiblen Speicheradapter bereit. Die S3-Kommunikation signiert SigV4-Anfragen, begrenzt Objektgroesse und Laufzeit, verwendet HTTPS fuer entfernte Ziele und behandelt Loopback-HTTP nur fuer Tests. Upload, Integritaetsmetadaten, Abruf, Loeschen und Ruecknahme des eigenen fehlgeschlagenen Schreibvorgangs sind an Medien-/Quota-Pfade angebunden. Render-Free-Dateien gelten weiterhin als fluechtig. Es wurde kein Anbieter, Bucket oder externer Speicher aktiviert.
- `src/storage-access.js` und die zugehoerigen Routen geben nach Kontopruefung kurzlebige, objektgebundene HMAC-Zugriffstoken aus. Token sind zeitlich begrenzt und werden bei jedem Abruf erneut gegen die Datenbankreferenz geprueft. Die Bucket-Adresse wird nicht an Clients ausgegeben. `src/media-converter.js` verarbeitet Quelldateien ueber den Adapter und legt Ergebnisse ueber denselben Pfad ab; ein nativer Export ueber einen real konfigurierten Remote-Bucket wurde nicht ausgefuehrt.
- Medienquoten werden fuer Asset- und User-Media-Schreibvorgaenge gemeinsam unter Kontosperre geprueft. Begrenzungen und Aufraeum-/Rollbackverhalten wurden in synthetischen Testfaellen ergaenzt.
- Der mobile Guide-Regressionstest prueft jetzt die Breiten 320, 360, 390, 430, 768, 1024 und 1440 Pixel einschliesslich Onboarding.
- `.env.example` beschreibt die optionale Speicher- und Zugriffstoken-Konfiguration, ohne Zugangsdaten einzutragen. `server.js` meldet den konfigurierten Speicherzustand, liefert private Medien ueber den Adapter aus und verwendet geeignete Cache-/Referrer-Header.

### Tatsaechliche lokale Pruefergebnisse

- `npm.cmd run check`: **PASS**, Exitcode 0 auf dem aktuellen lokalen Arbeitsbaum.
- `scripts/test-widget-scene-library.mjs`: **PASS** (Vertragstest; Datenbank-End-to-End-Pfad nicht ausgefuehrt).
- Mobile Playwright-Pruefung: **PASS**, 28 Faelle ueber die Breiten 320-1440 Pixel, drei gepruefte Seiten, keine gemeldeten Ueberlaeufe, Ueberdeckungen oder Browserfehler.
- Lokaler S3-kompatibler Testserver: **PASS** fuer kryptographische SigV4-Pruefung, CRUD, bedingtes Anlegen, gezielten Rollback und Integritaetsfehler. Der Testserver lief ausschliesslich lokal auf Loopback und stellt keinen Provider-/Persistenznachweis dar.
- Speicherzugriffstoken, Upload-/Dateibereinigung, Account-Loeschung, Asset-/Medienquoten, Medienkonverter-Vertrag, statische Sicherheitsgrenze, Review-DB-Zielvertraege und `git diff --check`: **PASS**.
- Der volle Check uebersprang den Bash-/Docker-abhaengigen PG18-Schritt unter Windows. Keine Datenbankmigration wurde angewendet; Migration 041 bleibt unregistrierter Entwurf. Keine Datenbank, Render-/Neon-Konfiguration, OAuth-Verbindung, Providerressource oder externe Medienablage wurde veraendert.

### Aktueller Git- und Abnahmestatus

- Branch `codex/platform-design-20261212`, HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`.
- Der Arbeitsbaum hat nach den Arbeiten 82 Statuszeilen; die Aenderungen umfassen neben den hier beschriebenen Teilen auch vorhandene Phase-20/21-Arbeiten und private beziehungsweise separat zurueckzuhaltende Dateien. Es wurde nichts gestaged, committet oder gepusht. PR #160 und #161 bleiben wie zuvor offen und Draft; es wurden keine neuen CI-Laeufe fuer diesen Arbeitsbaum ausgeloest.
- Das vorhandene Phase-21-Archiv wurde in diesem Nachtrag nicht veraendert. Es enthaelt diese nachfolgenden lokalen Aenderungen nicht; die externe Archivablage konnte aus dieser eingeschraenkten Schreibumgebung nicht aktualisiert werden. Der aktuelle Stand ist daher lokal getestet, aber noch nicht zusaetzlich dauerhaft archiviert oder fuer eine sichere selektive PR-Uebernahme bereinigt.
- Nicht nachgewiesen bleiben: authentifizierte DB-End-to-End-Pruefung, PostgreSQL-18-/Migration-041-Mehrpoollauf, echter Remote-Speicher nach Neustart/Deployment samt Restore, Lighthouse fuer diesen lokalen Stand, neuer GitHub-CI-Lauf sowie TikTok-Portal-/OAuth-Abnahme. Die erfolgreichen aelteren CI-Laeufe 874/875 beziehen sich nicht auf diesen Arbeitsbaum.

Keine Migration, Produktionsaenderung, Zahlung, OAuth-Zustimmung, Provideraktion, Commit, Push, Merge oder Deployment wurde durch diesen Nachtrag ausgefuehrt.

## BERICHT A - VS CODE - ENTWICKLUNGSPHASE 23 (17.12.2026)

### Sicherungsnachweis

- Vor weiterer Integrationsarbeit wurde ein neues privates Archiv ausserhalb des Repositorys erstellt: `C:\Users\cstau\OneDrive\Dokumente\CFS-Zockt-Archive\Phase23-2026-12-17`.
- Es enthaelt alle 201 im Git-Status aufgefuehrten geaenderten oder unversionierten Dateien (56 geaenderte tracked Dateien und 145 untracked Dateien), einschliesslich `work/`-Screenshots, Tests, Migration 041 als nicht registriertem Entwurf und lokalem Bericht. Keine dieser Dateien wurde aus dem Checkout verschoben oder entfernt.
- SHA-256 des finalen Datei-Manifests steht im Sidecar `files-manifest.sha256`; der Bericht selbst ist als eine der 201 Dateien im Manifest enthalten. Kopiervergleich: 201 Dateien, 0 Abweichungen.
- Wiederherstellungsprobe in einem separaten temporaeren Verzeichnis: 201 Dateien kopiert und anhand des Manifests geprueft, 0 Abweichungen. Das ist eine dateibasierte Restore-Probe, kein Anwendungs-, Datenbank- oder Git-Restore.
- Nach diesem Berichtsnachtrag wird die Berichtskopie im Archiv samt Manifest aktualisiert und erneut geprueft.

### GitHub-Konsolidierung

- Lokaler Branch `codex/platform-design-20261212`, HEAD `93fe72d83a6af228e759b2cdf4e44e724ae66329`; 0 staged Dateien. Vollstaendige Bestandsaufnahme mit `--untracked-files=all`: 56 geaenderte tracked Dateien und 145 untracked Dateien.
- PR #160 ist offen, Draft, 17 Dateien, Head `fc0e6a36848ea4189c76e1085abae4eea76089dd`; PR #161 ist offen, Draft, 4 Dateien, Head `00063fc52d3c9819c68b45dc4807482f5a460246`. Beide sind laut aktuellem PR-Abruf mergeable; die bisherigen CI-Ergebnisse 874/875 beziehen sich ausschliesslich auf diese alten PR-Heads. Der aktuelle CI-Statusabgleich lieferte ueber den Connector keine einzelnen Statuszeilen.
- Kein neuer Integrationsbranch, Commit, Push, PR, CI-Lauf, Merge oder Deployment wurde erstellt. Der lokale Diff umfasst gemeinsam veraenderte Produkt-/Sicherheitsdateien, unabhaengige private Rechtstextdateien, interne Berichte sowie zahlreiche unversionierte Screenshot-/Arbeitsdateien. Ein selektiver Kandidat, der gleichzeitig die in PR #160/#161 enthaltenen Inhalte korrekt integriert, laesst sich aus diesem gemischten Checkout nicht sicher ableiten, ohne die exakten PR-Basisdateien erneut in einer getrennten, sauberen Arbeitskopie abzugleichen. Die Originalarbeitskopie blieb unangetastet; es wurde nichts pauschal gestaged.
- Vorhandene lokale Tests bestaetigen Teilbereiche, aber es gibt fuer den konsolidierten HEAD keinen neuen GitHub-CI-Lauf. Daher keine Behauptung einer Release-Bereitschaft.

### Technische Abnahmegrenzen

- Die lokalen Phase-21-Nachweise zu Widget/Scene-Vertrag, SigV4-Testserver, Storage-Zugriffstoken, Medienquoten und mobilem Guide bleiben gueltig fuer den damaligen uncommitteten Quellstand. Sie ersetzen keine authentifizierte PostgreSQL-End-to-End- oder Multi-Instanzpruefung.
- PostgreSQL 18, Migration 041 inklusive Mehrpool-/Konkurrenzlauf, Backup/Restore der Datenbank, echte persistente Objektspeicherung mit Restart/Restore und Lighthouse fuer einen konsolidierten Commit sind weiterhin **BLOCKED / nicht nachgewiesen**. Der lokale PG-Zugang war im vorherigen Testlauf nicht authentifizierbar; Bash/Docker war lokal nicht verfuegbar. Keine externe oder produktive Datenbank wurde kontaktiert.
- S3-kompatible Tests liefen ausschliesslich gegen einen lokalen Loopback-Testserver. Sie pruefen SigV4 und Adapterverhalten, belegen aber weder Anbieterkompatibilitaet noch dauerhafte Speicherung oder Kostenfreiheit. Anbieterseitige Speicher-, Request-, Egress- und Restore-Kosten bleiben bei spaeterer Konfiguration separat zu pruefen.
- Die vorhandenen Token-Negativtests pruefen Signatur, Bindung und Ablauf im lokalen Vertragstest. Keine Provider- oder Deployment-Umgebung wurde fuer Widerrufstests verwendet.
- Der Widget/Scene-Test prueft den lokalen Adaptervertrag. Der erweiterte synthetische DB-End-to-End-Test fuer Widget publizieren/auswaehlen/platzieren/aendern/speichern/wiedereroeffnen sowie Widerruf/Loeschung und Kontentrennung wurde in diesem Lauf nicht ausgefuehrt. Keine Testanforderung wurde abgeschwaecht.

### Schutzgrenzen und naechster erforderlicher Schritt

- Migration 041 bleibt unregistriert und unangewendet. TikTok-Scopes und Login-Kit-Korrektur wurden nicht geaendert. Keine Sandbox-Verbindung, Providerkonfiguration, Medienablage, Render-/Neon-Ressource, Produktion oder Zahlung wurde veraendert.
- Vor einem Integrationscommit braucht es eine saubere Arbeitskopie auf einer eindeutig festgelegten PR-Basis (PR #160, danach #161 oder ein explizit konsolidierter Nachfolger), einen exakten Pfadvergleich gegen beide PR-Heads und eine Allowlist, die private Rechtstexte, vertrauliche Kontaktangaben, `work/`-Artefakte und vertrauliche Dateien ausschliesst. Danach kann die vollstaendige CI fuer den Kandidaten gestartet und dessen SHA eindeutig dokumentiert werden.
- TikTok-Supportantwort, persoenliche Portalfreigabe, rechtliche Freigabe und sichere Review-Datenbankidentitaet bleiben offen. Es erfolgte keine TikTok-Einreichung.

### Gezielte Nachpruefung nach dem Archivlauf

Am 17.12.2026 erneut ausgefuehrt: `scripts/test-storage-access.mjs` PASS (Konten-/Objektbindung, TTL-Obergrenze, Ablauf und Manipulation); `scripts/test-upload-storage-s3.mjs` PASS gegen einen lokalen Fake-Endpunkt (SigV4, CRUD, conditional create und Integritaetsfehler, ohne Cloud); `scripts/test-asset-quota.mjs` und `scripts/test-media-quota.mjs` PASS fuer Vertrags-/Serialisierungs-, Grenzwert-, Rollback- und Fehlerisolation; `scripts/test-widget-scene-library.mjs` PASS fuer Adaptervertrag und vorhandene PostgreSQL-E2E-Testabdeckung. Diese Tests sind keine echte PostgreSQL-18-Mehrinstanz- oder authentifizierte Browserausfuehrung. `git diff --check` PASS; ausgegeben wurden nur bekannte LF/CRLF-Hinweise.
## BERICHT A – VS CODE – ENTWICKLUNGSPHASE 35 (2026-12-18)

### Lokaler Entwicklungsstand

- Ausgangscommit: `9bbe693e3870080e9145a4dcff6e26595a5af491`; Arbeitszweig: `codex/phase35-design-workspace-20261218`.
- Lokaler Codecommit: `4634f78dece655cca37829e2912489d3abec3134` (`Build embedded shared design workspace`). Er enthält ausschließlich 11 gezielt geprüfte Website-, CSS-, JavaScript-, Paket- und Regressionstestdateien.
- Die ursprüngliche OneDrive-Arbeitskopie wurde nicht für Codeänderungen, Stage, Commit oder Reset verwendet. Der bestehende zentrale Bericht wurde um diesen Nachtrag ergänzt.
- Der Commit wurde zusätzlich in das vorhandene private lokale Bare-Backup importiert: `refs/heads/codex/phase35-design-workspace-20261218`. SHA-Abgleich ergab denselben Commit; `git fsck --connectivity-only` war erfolgreich. Es gab keinen GitHub-Push, PR, Merge oder Deployment.

### Umgesetzte Funktionen und Fehlerkorrekturen

- Der Universal Builder bettet den vorhandenen Widget-Studio-Editor direkt im Bundle-Arbeitsbereich ein. Er verwendet weiterhin dieselbe Widget-Projekt-API, Sitzung, Renderer und Speicherroutine; es wurde keine dritte Editor-Engine erstellt. Neue Widgets werden angelegt, dem Bundle zugeordnet und im eingebetteten Editor geöffnet. Referenzen außerhalb des aktuellen Bundles oder nicht verfügbare Widgets werden nicht zur Bearbeitung freigegeben.
- Nach bestätigtem Speichern meldet der eingebettete Editor die Widget-ID ausschließlich an sein Elternfenster. Der Empfänger prüft exakten Origin, `contentWindow`, aktive Widget-ID und aktuelle Bundle-Zuordnung, bevor er die Widgetliste aktualisiert. Das Speichern der Bundle-Änderung bleibt eine ausdrückliche separate Aktion.
- Der Widget-Editor blendet im eingebetteten Modus die doppelte globale Seitennavigation aus und nutzt den verfügbaren Arbeitsbereich. CSS-Cacheversionen für die beteiligten Widget- und Builder-Seiten wurden aktualisiert.
- Das mobile Dock kann „Widgets“ in seiner Schaltflächenzelle umbrechen. Bei sehr schmaler effektiver CSS-Breite wechselt es zu drei Spalten, damit die fünf Ziele bei 200-%-Zoom bedienbar bleiben.
- Die sechs Inspector-Schritte verwenden in der schmalen rechten Seitenleiste zwei Spalten und bei sehr geringer Containerbreite eine Spalte. Schritttexte, Schrittsteuerung und „Meine Marke“ dürfen umbrechen und bleiben innerhalb ihrer Bedienelemente.
- „twitch_chat“ bleibt wie zuvor als nicht verfügbar gekennzeichnet. Es wurden weder Chatdaten simuliert noch Providerzugriffe ergänzt.

### Tatsächliche Prüfungen

- `npm.cmd run check`: **PASS**, Exitcode 0. Der Lauf enthielt die Phase-35-Prüfung sowie die vollständige bestehende Projektregression. Die Windows-Ausgabe kennzeichnete einzelne Bash-/Docker-spezifische PG18-Prüfungen erwartungsgemäß als lokal übersprungen.
- `scripts/test-phase35-design-workspace.mjs`: **PASS**, 11 Chromium-Fälle. Geprüft wurden Dock-Touchziele und Text innerhalb der Viewports 320, 360, 390, 414, 768 und 1440 px, 125-%-/200-%-Zoom bei 320 px CSS-Ausgangsbreite, Inspector-/Markenbeschriftungen sowie Bearbeiten, Erstellen, Schließen und die sichere Behandlung von Speicherbenachrichtigungen im eingebetteten Arbeitsbereich.
- `scripts/test-phase24-responsive-controls.mjs`: **PASS**, 15 vorhandene Browserfälle.
- `scripts/test-creator-studios.mjs`: **PASS**, bestehende Studio-/Bundle-Verträge und neue Same-Origin-Einbettungsverträge.
- JavaScript-Syntaxprüfungen, `package.json`-JSON-Prüfung und `git diff --check`: **PASS**.
- Der neue Browserworkflow wurde mit synthetischen Builder-Daten geprüft. Keine authentifizierte PostgreSQL-End-to-End-Speicherung oder echte lokale Website-Sitzung wurde in dieser Umgebung ausgeführt. Die bisherigen, im PC-Bericht bestätigten Datenbanktests betreffen die vorangegangene Baseline und sind kein Nachweis für eine neue authentifizierte Bearbeitung dieses iframe-Pfads. Ein Screenshot einer laufenden, angemeldeten Website wurde nicht erstellt.

### Noch offene Teile und Schutzgrenzen

- Markenprofile sind weiterhin über die vorhandenen kontogebundenen Studioeinstellungen synchronisiert. Die geforderte Profilversionierung mit erweiterten Feldern und expliziter Erhaltung individueller Elementüberschreibungen wurde in dieser Phase nicht erweitert.
- Panel-Set-Backend und bestehender Panel Builder blieben unverändert; eine direkte Panel-Set-Bearbeitung im gemeinsamen Arbeitsbereich, Panel-Projekt-/Bundle-Adapter und gemeinsame Exporte sind offen.
- Bundle-Modi/Vorlagen, vollständige gemeinsame Layer-/Eigenschaftsbearbeitung und die Anwendung eines Markenprofils auf mindestens fünf Elementtypen sind noch nicht vollständig umgesetzt.
- Die lokale CFS-AI-Schnittstelle für Qwen/llama.cpp wurde nicht erweitert. S3-Multipart, produktiv persistenter Objektspeicher, Storage-Neustartwiederherstellung und kombinierter Datenbank-/Objekt-Backup bleiben getrennte offene Arbeitspakete; das Uploadlimit bleibt 16 MiB.
- Authentifizierte Benutzerabnahme auf PostgreSQL 18 sowie Screenshots der echten Arbeitsoberfläche sind für den normalen Windows-Benutzerkontext noch erforderlich. Der frühere Prozessstart-/Restricted-Token-Blocker wurde nicht umgangen oder erneut ausgeführt.
- Die 15 historischen Gitleaks-Treffer bleiben unklassifiziert. Es wurden keine Secrets ausgegeben, keine Schlüssel rotiert und keine Git-Historie umgeschrieben. Wegen des weiterhin offenen Secret-Scan-Gates wurde nichts nach GitHub übertragen.
- Es wurden keine Migrationen registriert oder angewendet; keine Produktions- oder Provideränderung, Zahlung, Veröffentlichung, zusätzlicher Dienst, Merge oder Deployment ausgeführt.

### Übergabe an PC-Codex

1. Den lokalen Commit `4634f78dece655cca37829e2912489d3abec3134` aus dem privaten Backupzweig gezielt in eine saubere, zulässige Website-Arbeitskopie übernehmen.
2. Mit der freigegebenen isolierten PostgreSQL-18-Testdatenbank und synthetischen Creator-Konten Bundle anlegen, Widget im eingebetteten Editor verändern, speichern, Browser neu laden, Bundle und Widget erneut öffnen, weiterbearbeiten und die Übergabe an Scene Studio kontrollieren.
3. Auf Windows bei 320/360/390/414/768/1440 px sowie 125-%-/200-%-Zoom die echte Oberfläche und Touchbedienung prüfen; Screenshots lokal im vorgesehenen privaten Nachweisordner ablegen.
4. Erst nach privater Gitleaks-Klassifizierung, authentifizierter DB-Abnahme und sauberem Zielbranch eine mögliche PR-Übernahme entscheiden. Bis dahin bleibt dieser Stand lokal.
## BERICHT A – WEBSITE 1.0 – RELEASE CANDIDATE (2026-12-18)

### Abgrenzung und Sicherung

- Aus der sauberen lokalen Sicherung `ed4257c3181fab460813921096a9d36144a91a6c` wurde ausschließlich in `work/website-1.0-rc-20261218` der lokale Branch `release/website-1.0-rc-20261218` angelegt. Der RC enthält den bereits geprüften Code-Commit `4634f78dece655cca37829e2912489d3abec3134` und dessen Berichtsnachtrag `ed4257c…`. Die ursprüngliche OneDrive-Kopie blieb unangetastet; ihr Status mit 45 Statuszeilen wurde nicht verändert.
- Dieser RC ist ein lokaler Prüfstand. Es gab keinen Push, PR, Merge, DNS-/Provideränderung, Datenbankänderung, Migration oder Deployment.
- Die nachfolgende Prüfung verengt den Releaseumfang auf bestehende Website- und TikTok-Funktionen. Weitere Studio- oder KI-Erweiterungen sind zurückgestellt.

### Abnahmematrix

| Bereich | Ergebnis | Nachweis und Grenze |
|---|---|---|
| Öffentliche Seiten und Navigation | PASS, statischer Vertrag | `scripts/test-static-boundary.mjs`: 51 HTML-Seitenrouten erreichbar; interne Dateien und geschützte Uploads korrekt gesperrt; Cross-Origin-Mutationen abgewiesen. Das ist keine Live-HTTP- oder visuelle Browserabnahme. |
| Öffentliche Startseite und echte Daten | PASS, statischer Vertrag | `scripts/test-public-home.mjs`: eindeutige IDs/Anker, Links, echte eindeutige Videos und neutrale Daten-Fallbacks. |
| Login-/Kontoschutz | PASS, synthetische Verträge | E-Mail-Verifizierung inklusive paralleler Requests, sichere Weiterleitungsziele, Passwortregeln, neutrale Recovery-Antworten/Rate Limits, MFA-Setup-Schutz und Registrierungsrichtlinie bestanden. Registrierung bleibt standardmäßig geschlossen. Kein aktueller authentifizierter End-to-End-Login mit realem Browserkonto. |
| Creator-/Medienfunktionen | PASS, bisherige CI plus gezielte Verträge | Vorherige vollständige `npm.cmd run check` auf dem Code-Commit `4634f78…` war PASS; diese Phase wiederholte sie nicht. Die aktuellen Tests decken hier weder eine angemeldete PostgreSQL-End-to-End-Sitzung noch jede Funktion aller Creator-Editoren ab. |
| Providerarchitektur | PASS, synthetische Verträge | `scripts/test-provider-configuration.mjs` und `scripts/test-provider-architecture.mjs`: Kontobindung, Berechtigungsmetadaten, Token-Grenzen, sichere Projektionen und Refresh-Verträge. Keine echte Providerautorisierung oder Live-Datenabfrage. |
| TikTok Login Kit/Display API | Vorherige Sandbox-Abnahme PASS laut Auftraggeber; RC/Review-Abnahme BLOCKED | Frühere echte TikTok-Sandbox-Prüfung mit Profilinformationen, Statistiken, Cover-Abfragen, allen vier Scopes und Pagination bleibt als gültiger Nachweis erhalten und wurde nicht wiederholt. Zusätzlich PASS in dieser Phase: Code-/Vertragsprüfung für Ablauf/Rotation, `open_id`-Bindung, sichere URLs, Rate Limits, Cache-/Kontogrenzen und Public-Allowlist. Nur der neue RC und die endgültige Review-Umgebung müssen noch praktisch abgenommen werden; TikTok-Production-Genehmigung ist ein separater Meilenstein. |
| Review-Datenbank | BLOCKED | Fail-closed Zielprüfung und read-only Isolationsprüfungsverträge bestanden. Es existiert kein nachgewiesener leerer, eigener Review-Zweig mit separaten Zugangsdaten. Vorhandener `staging-isolated-test`-Zweig ist vom Neon-Produktionszweig abgeleitet und wird nicht als isolierte Review-DB verwendet. Keine Datenbank erstellt oder abgefragt. |
| Review-Domain/Callback | BLOCKED | Render-Read-only-Abfrage zeigt die vorhandenen Dienste `cfs-zockt-staging` (Branch `codex/platform-design-20261212`, Free, Auto-Deploy aus; LIVE-Deployment `dep-dchonc1ksfps739v44b0` auf `8f94d3fec49e0cb1c183d3c2897874ce4af35b67`) und `CFS-TikTok-Backend` (Branch `security/production-neon-tls-20261125`). Keiner ist als isolierter Review-Dienst ausgewiesen; kein Review-Custom-Domain-Eintrag wurde festgestellt. Der Code verwendet als effektiven Callback `/api/auth/tiktok/callback`; `TIKTOK_REDIRECT_URI` und `APP_BASE_URL` sind als Render-Variablen vorhanden, ihre Werte können über die verfügbare Render-Leseverbindung nicht ausgelesen werden. Ein exakter Abgleich des Live-Backends und des TikTok-Developer-Portals ist daher noch offen. `review.cfs-zockt.de` war über den verfügbaren öffentlichen Browserabruf nicht erreichbar; damit ist DNS/TLS nicht nachgewiesen. Render-Service-Variablennamen enthalten für diese Dienste keine Review-Modus-/Review-DB-Host-/Review-DB-Namen-Variablen. Geheimniswerte wurden nicht gelesen. |
| Impressum, Datenschutz, Nutzungsbedingungen | OWNER/LEGAL REVIEW REQUIRED | Alle drei Seiten und ihre Links sind vorhanden. Inhalt ist noch nicht persönlich/rechtlich freigegeben; tatsächliche Anbieter-, Kontakt-, Zweck-, Speicher- und Dienstleisterangaben müssen vom Betreiber geprüft werden. Keine privaten Kontaktdaten in diesen Bericht übernommen. |
| Gitleaks-Historie | BLOCKED, höchste Sicherheitspriorität | Im bisherigen Bericht stehen 15 historische Treffer, weiterhin ohne private Klassifizierung. PC-Codex hat Gitleaks v8.30.1 bereits installiert; die persönliche Klassifizierung steht noch aus. In dieser Sandbox ist die ausführbare Datei nicht verfügbar; es wurde keine Installation wiederholt. Keine Trefferwerte, Secrets oder Quellzeilen wurden geöffnet oder ausgegeben. Lokale Windows-Helfer sind ungetrackte Änderungen in der ursprünglichen Kopie und wurden nicht in den RC übernommen. |
| Öffentliche Website/Video-/TikTok-App-Review | BLOCKED | Render meldet das bestehende Staging als LIVE; tatsächliche HTTP-/Browser-Erreichbarkeit und vollständige öffentliche Review-Website konnten in diesem Lauf nicht bestätigt werden. Der aktive Staging-Code ist `8f94d3f…`, nicht der neuere lokale RC. |

### Tatsächlich ausgeführte Prüfungen in diesem RC

- PASS: `scripts/test-tiktok-integration.mjs`, `scripts/test-registration-policy.mjs`, `scripts/test-registration-throttle.mjs`, `scripts/test-account-delete-storage.mjs`, `scripts/test-static-boundary.mjs`, `scripts/test-review-db-target.mjs`.
- PASS: `scripts/test-email-verification-contract.mjs`, `scripts/test-login-destination.mjs`, `scripts/test-password-policy.mjs`, `scripts/test-password-recovery-contract.mjs`, `scripts/test-mfa-setup-guard.mjs`, `scripts/test-public-home.mjs`, `scripts/test-provider-configuration.mjs`, `scripts/test-provider-architecture.mjs`.
- PASS: `node --check` auf `server.js`, `src/tiktok.js`, `src/auth.js`, `src/db.js` und `src/review-db-target.js`.
- Diese Prüfungen sind synthetische lokale Tests. Keine Testdatenbank, kein echter TikTok-Account und keine externen Zugangsdaten wurden verwendet.

### PR #160 und #161

| PR | Tatsächlicher Stand | RC-Abgleich | Entscheidung |
|---|---|---|---|
| #160 – TikTok-Scopes, geschlossene Registrierung, Kontolebenszyklus | Offen, Draft, GitHub `mergeable=false`; CI-Lauf 874 erfolgreich; keine Reviews oder Review-Threads | Von 17 geänderten Dateien sind 7 bytegleich zum RC. 10 Dateien divergieren; darunter `server.js`, `src/auth.js`, Registrierungs-/Cleanup-Code und Tests. Die zugehörigen lokalen Verträge laufen PASS, ersetzen aber keinen vollständigen Patch-Review. | Nicht mergen. Vor einer Übernahme erst die 10 Abweichungen einzeln gegen RC-Verhalten prüfen und nur noch fehlende Änderungen gezielt übernehmen. |
| #161 – Review-DB-Zielschutz | Offen, Draft, auf #160 gestapelt; GitHub `mergeable=true`; CI-Lauf 875 erfolgreich; keine Reviews oder Review-Threads | Alle 4 Dateien unterscheiden sich blobseitig vom RC. Der RC hat bereits strengere lokale Review-Ziel-/Isolationsprüfungen, die in `test-review-db-target.mjs` PASS liefen; Live-Zielidentität ist weiterhin nicht bewiesen. | Nicht mergen oder deployen, bis #160 geklärt und eine echte, leere, getrennte Review-DB nachgewiesen ist. Den RC-Guard nicht durch den engeren PR-Patch abschwächen. |

### TikTok-Review-Infrastruktur: erforderliche Konfiguration

- Exakte Web-Callback-URI aus dem aktuellen Codepfad: `https://review.cfs-zockt.de/api/auth/tiktok/callback` (statisch, HTTPS, ohne Query oder Fragment); dieselbe URI muss im TikTok Developer Portal registriert sein. `APP_BASE_URL` und `TIKTOK_REDIRECT_URI` müssen exakt dazu passen.
- Review-Laufzeit benötigt getrennte Werte für `DATABASE_URL`, `DATABASE_SSL`, `SESSION_SECRET`, `PROVIDER_TOKEN_KEY`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `APP_BASE_URL`, Review-DB-Identität und `CFS_TIKTOK_REVIEW_MODE=yes`. `CFS_REVIEW_HOST_COOKIE_PREFIX=yes` muss die hostgebundenen `__Host-`-OAuth-Cookies aktivieren. Nur Variablennamen/Presence wurden eingesehen, niemals Secretwerte. Die tatsächliche Callback-URI im Render-Backend und die registrierte URI im TikTok Developer Portal sind nicht lesbar zugänglich und dürfen nicht als übereinstimmend gemeldet werden.
- Das Neon-Ziel muss ein separat bestätigter, leerer, nicht aus Production abgeleiteter Review-Datensatz sein. Die im RC vorhandene Prüffunktion allein beweist weder Leere noch Herkunft eines Remote-Ziels.
- Render kann laut aktueller Dokumentation Custom Domains und gemanagtes TLS auf unterstützten Webdiensten bereitstellen. Hobby enthält zwei Domains; jede zusätzliche Domain kostet laut Dokumentation 0,25 USD/Monat. Das aktuelle Kontingent ist nicht bekannt. Vor irgendeiner Einrichtung muss der Betreiber die freie Domainquote, DNS-Zugriff, Compute-/Bandbreitenverbrauch und mögliche Überziehungen im Dashboard prüfen. Keine Ressource oder Domain wurde eingerichtet. Die Annahme der Review-Domain `review.cfs-zockt.de` durch TikTok ist unbestätigt; weder DNS- noch Domainänderung ohne Eignungsnachweis und persönliche Freigabe.
- Render-Free-Dateisystem ist flüchtig und der Webdienst fährt nach Inaktivität herunter. Review-Uploads dürfen nicht als dauerhaft behandelt werden; nur synthetische Medien verwenden und Uploads bis zu einem getrennten persistierenden Speicher-/Backup-Nachweis deaktiviert lassen.

### TikTok-Videoaufnahme und Einreichung – Übergabe an PC-Codex

1. Erst nach Freigabe den vollständig funktionsfähigen, öffentlich erreichbaren Review-Stand auf `https://review.cfs-zockt.de` bereitstellen. Die im Developer Portal eingetragene Website-URL, der im Video sichtbare Host und die registrierte Callback-Domain müssen zusammenpassen.
2. Mit dem genehmigten TikTok-Sandbox-Konto auf der Review-Website normal anmelden; dort ausdrücklich „TikTok verbinden“ anklicken. Den TikTok-Login, die Consent-Anzeige mit genau den vier vorhandenen Scopes, den Rücksprung zum exakt registrierten Callback, den echten Verbindungsstatus und einen tatsächlichen Profil-/Statistik-/Videoabruf in der Website zeigen.
3. Die Kontotrennung durch ein zweites freigegebenes synthetisches Website-Konto oder ein vom Portal erlaubtes zweites Sandbox-Konto prüfen, ohne fremde Profildaten zu zeigen. Anschließend die Verbindung trennen und die lokale Bereinigung bestätigen. Keine Mock-Antworten als Providererfolg vorführen.
4. Kein Secret, Token, Recovery-Code, private E-Mail-Adresse, Datenbankwert oder nicht freigegebener Nutzerinhalt im Bild. Keine öffentliche Veröffentlichung und keinen Livestream starten.
5. Vor Upload App-Name/Icon, Produktbeschreibung, Website-URL, sichtbare und aktive Datenschutz-/Nutzungsbedingungen, registrierten Web-Callback und ausgewählte Scopes im Portal prüfen. Demo auf den tatsächlichen Integrationsablauf begrenzen; TikTok nennt maximal fünf Demo-Videos und 50 MB je Video. Für die erste Review ist im Developer Portal eine Sandbox zu verwenden. Die Rechtstexte und die öffentliche Verfügbarkeit müssen vorher persönlich freigegeben werden.

### Getrennte Freigabemeilensteine

- Die Website 1.0 kann nach bestandener eigener Sicherheits-, Rechts-, Browser- und Staging-Abnahme freigegeben werden; sie muss nicht auf TikToks spätere Production-Genehmigung warten. Bis zur TikTok-Abnahme bleibt die Integration ehrlich als nicht verbunden/nicht verfügbar gekennzeichnet oder deaktiviert.
- TikTok-Einreichung bleibt gesperrt, bis Domain-Eignung, exakter Callback-Abgleich, isolierte Review-DB, Sandbox-Ende-zu-Ende-Abnahme und persönlicher Portal-/Rechtsnachweis vorliegen.

### Deployment- und Rücknahmeplan (nur nach separater Freigabe)

1. Release-Gates erfüllen: private Gitleaks-Klassifizierung/erforderliche Rotationen; persönliche Rechtsfreigabe; Review-Domain/TLS; leerer separater Review-Datensatz plus getestetes Backup/Restore; TikTok-Portalberechtigungen und echtes Sandbox-Ende-zu-Ende-Ergebnis.
2. RC-Commit/Tree mit CI-Commit vergleichen; nur diesen festgelegten SHA in den getrennten Review-Service deployen. Auto-Deploy bleibt aus. Keine Migrationen 037–040 und keine Produktions-DB verwenden.
3. Danach öffentliche HTTP-/TLS-/Callback-Prüfung, Login, Consent, echten read-only API-Abruf, Kontentrennung und Disconnect prüfen. Review-Website, Login, TikTok-Aktion und die drei Legal-Links im tatsächlichen Browser dokumentieren.
4. Bei Fehler: Review-Service auf den vorigen erfolgreichen Commit zurückrollen; Review-Datenbank unverändert sichern, nicht auf Production restaurieren; Review-Tokens widerrufen/löschen und nur Review-Schlüssel rotieren. DNS erst nach Prüfung zurücknehmen. Kein Rollback durch Löschen oder Zurücksetzen irgendeiner bestehenden Datenbank.
5. Staging oder Production bleiben von diesem Review-Plan unberührt. Es erfolgte kein Deployment.

### Offene persönliche Schritte / Freigabeblocker

1. Im normalen Windows-Benutzerkonto die bestehende Gitleaks-Installation 8.30.1 nutzen und die vorhandene DPAPI-Klassifizierung lokal ausführen; eine erneute Installation ist nicht erforderlich. Jeden der 15 Treffer privat anhand Commit/Datei/Zeile klassifizieren. Aktive oder zweifelhafte Zugangsdaten beim jeweiligen Anbieter widerrufen/rotieren; nur aggregierte Klassifizierungen mitteilen, keine Werte oder Inhalte.
2. Anbieter/Rechtsinhaber prüfen und Datenschutz, Nutzungsbedingungen, Impressum sowie den öffentlichen Beta-/Registrierungsstatus ausdrücklich freigeben. TikTok erklärt, dass Website-Apps im Entwicklungs-/Testzustand nicht reviewfähig sind; die aktuelle Kennzeichnung „geschlossene Beta“ muss daher vor Einreichung geklärt werden.
3. Render-Dashboard: Domainquote und Free-Service-Usage ohne Upgrade bestätigen; TikTok-Developer-Portal: Sandbox, erlaubte Produkte/Scopes, Website, App-Details und Callback vorbereiten. Keine Zustimmung automatisch erteilen.
4. Einen separaten leeren Review-Datenbankzweig mit eigener Rolle/Zugangsdaten nur nach persönlicher Freigabe bereitstellen und dessen tatsächlichen Host/DB/Rollenstatus privat bestätigen. Keine Verbindungszeichenfolge senden.
5. PC-Codex benötigt danach ausschließlich den freigegebenen Review-Host, die genehmigten Testkonten und den normalen Browserzugriff zum Aufnehmen; Credentials bleiben in ihren jeweiligen Secret-Managern.

### Inhaltliche Prüfung PR #160/#161 – Ergebnis

- PR #160: Die sieben bytegleichen Dateien benötigen keine Übernahme. In den zehn abweichenden Dateien sind alle releasekritischen Verhaltensbausteine bereits im RC vorhanden: Statusroute und geschlossene Registrierungsprüfung in `server.js`, E-Mail-Verifizierung im Login, kontogebundene Accountlöschung, synthetische Tests sowie Scope-/Read-only-Hinweis. Das RC-`registration-policy.js` verlangt zusätzlich einen verfügbaren gemeinsamen Rate-Limit-Speicher für öffentliche Mehrinstanz-Registrierung; das ist strenger als der process-lokale PR-Drossler. RC-`media-file-cleanup.js` nutzt die vorhandene Storage-Abstraktion, berücksichtigt Creator-Assets und user-media mit den Bild-/Audio-/Videoformaten und löscht nur nach expliziter No-Reference-Bestätigung. Diese Verträge wurden lokal PASS ausgeführt. Es wurde kein zusätzlich notwendiger Code-Patch identifiziert; PR #160 nicht mergen.
- PR #161: Der PR-Guard prüft URL-Host, DB-Name, TLS und Production-Host. Der RC besitzt bereits die strengere Prüfung der erwarteten Projekt-/Branch-/Endpoint-/Rollenidentität sowie direkte Neon-TLS-Verbindungen ohne Pooler/Alias und read-only Isolationsprüfung; `test-review-db-target.mjs` PASS. Das beweist kein tatsächliches leeres Remote Review-Ziel. PR #161 nicht übernehmen/mergen, solange die tatsächliche Review-DB nicht separat bestätigt wurde.

### Quellenstand

- TikTok Login Kit Web: https://developers.tiktok.com/docs/en/login-kit-web
- TikTok Display API: https://developers.tiktok.com/docs/en/display-api-overview
- TikTok Scopes Reference: https://developers.tiktok.com/docs/en/tiktok-api-scopes
- TikTok App Review Guidelines: https://developers.tiktok.com/docs/en/app-review-guidelines
- Render Custom Domains: https://render.com/docs/custom-domains
- Render Free: https://render.com/docs/free
#### Konkreter Windows-Befehl für die private Gitleaks-Prüfung

In einer normalen PowerShell-Sitzung des Projektinhabers, ohne Administratorrechte und ohne ExecutionPolicy-Umgehung. Der Scan gegen die ursprüngliche Projektwurzel erfasst die bereits dokumentierten historischen Treffer über deren Git-Refs; die OneDrive-Dateien werden dabei nicht geändert. Die gemeldete Reachability bezieht sich auf den HEAD dieser Projektwurzel.

```powershell
$env:PATH = (Join-Path $env:LOCALAPPDATA "Programs\CFS-Zockt\Gitleaks\8.30.1") + [IO.Path]::PathSeparator + $env:PATH
& "C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu\scripts\inspect-gitleaks-private.ps1" -Repository "C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu"
$encryptedReport = Read-Host "Pfad der privaten DPAPI-Datei aus der Ausgabe"
powershell.exe -NoProfile -File "C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu\scripts\classify-gitleaks-private.ps1" -EncryptedReport $encryptedReport
```

Gitleaks v8.30.1 ist bereits installiert. Der Scan gibt nur Trefferanzahl und Pfad der verschlüsselten Datei aus. Für eine zusätzliche RC-spezifische Reichweitenprüfung muss PC-Codex die im privaten Bericht aufgeführten Commit-IDs gegen den RC-HEAD prüfen; niemals Werte oder Rohberichte weitergeben. Die zweite Eingabe öffnet die lokale redigierte Klassifizierung; weder Secretwerte noch Freitextkommentare werden angezeigt/gespeichert. Die DPAPI-Datei bleibt an dasselbe Windows-Benutzerkonto gebunden. Bei einer durch PowerShell-Richtlinie abgewiesenen Skriptausführung nicht die Richtlinie umgehen; der normale Windows-Administrator muss die signierte/zugelassene Ausführung erlauben.
### Private Git-Sicherung des Release Candidates

- Finaler Branch-HEAD nach dem Abnahmebericht: `release/website-1.0-rc-20261218` bei `8fb919168f98a4fa1b4adedbf672f75d56f739a6`; der Berichtsnachtrag `96ea66a…` liegt in seiner Historie.
- Im vorhandenen privaten Bare-Backup `C:\Users\cstau\.codex\backups\cfs-phase35-9bbe693e.git` wurde ausschließlich derselbe Branchref angelegt/aktualisiert. Vorhandene abweichende Refs wurden nicht überschrieben; es gab keine Git-Konfigurations-, Ownership- oder ACL-Änderung.
- Der finale Branch-HEAD wurde per Fast-Forward aus einem vollständigen Git-Bundle ins Bare-Backup übernommen. `git bundle verify`, `cat-file` auf dem Backup-Commit und `fsck --connectivity-only --no-dangling`: PASS. SHA-256 des finalen Bundles: `A3106451009514C01BBFFCD5E0D533081EB717E627EDCE91F8C256E7B27DF002`; Backup-Ref zeigte danach auf denselben HEAD.
- Der Bundle-Export enthält Git-Historie und wird nach dem finalen Abgleich aus dem Projektarbeitsbereich entfernt. Die dauerhafte Sicherung liegt ausschließlich im privaten lokalen Bare-Repository, nicht in GitHub.
## BERICHT A – WEBSITE 1.0 – P0 RELEASEKORREKTUREN (2026-12-18)

### Widget API: Ursache und Korrektur

- Ursache in `src/widget-adapter.js`, `listWidgets()`: die erfolgreiche authentifizierte Antwort enthielt `widgets`, `registry`, Limits, Entitlements und Statusfelder, aber nicht `ok: true`. Der Universal Builder prüft erfolgreiche API-Antworten zentral über `CFSApiResponseContract.validSuccess()` und verlangt dieses Kennzeichen. Nach Änderungen im eingebetteten Widget-Editor schlug dadurch die Widget-Neuladung fehl; der gespeicherte Bundle-Überblick konnte nicht zuverlässig aktualisiert werden.
- Korrektur: ausschließlich die erfolgreiche Listenantwort ergänzt `ok: true`. Alle bestehenden Nutzdaten bleiben unverändert. Nicht authentifizierte Aufrufe liefern weiterhin einen 401-Fehler ohne Erfolgskennzeichen.
- Regression: `scripts/test-widget-scene-library.mjs` prüft den Erfolgsvertrag, den Erhalt der Antwortfelder und dass die Authentifizierungsfehler nicht als Erfolg markiert werden. `scripts/test-account-creator-flow.mjs` prüft zusätzlich mit einer echten lokalen Testdatenbank die erfolgreiche Owner-Aktualisierung, Liste/Registry/Limits und dass ein zweites Konto das Widget nicht in seiner Liste sieht.
- Ähnliche Aufrufpfade: `builderState()` hat bereits `ok: true`; die Widgetlisten-Antwort war die abweichende Form. Die separate Stream-Studio-Antwort wird von ihrem eigenen Adapter zusammengesetzt und wurde nicht unnötig geändert.

### Tatsächliche Prüfungen dieses RC-Arbeitsschritts

- PASS: vollständige `npm.cmd run check`-Prüfkette im sauberen RC-Worktree; inklusive Responsive-/Chromium-Workspace- und Zoomprüfungen, Projektgrenze, Sicherheitsverträgen, Migration-/Target-Guards, Medien- und Studio-Verträgen sowie PowerShell-5.1-Parser für 13 Skripte.
- PASS: `node scripts/test-widget-scene-library.mjs` mit neuer Erfolgsantwort- und Fehlerklassifizierungsregression.
- PASS: `node --check scripts/test-account-creator-flow.mjs` und `git diff --check`.
- BLOCKED: echter authentifizierter Widget-/Universal-Builder-API-Lauf und Browserpersistenztest. `DATABASE_URL` ist in dieser Ausführungsumgebung nicht gesetzt; `CFS_CI_DATABASE_ACCEPTANCE=yes` und `CFS_BROWSER_ACCEPTANCE=yes` allein führten zu den erwarteten fail-closed Vorbedingungen. Es wurde keine Datenbankverbindung versucht, keine Testdatenbank erzeugt und kein Konto angelegt. Der bestehende E2E-Test wurde um die benötigten konkreten Assertions erweitert, kann aber erst mit der ausdrücklich isolierten lokalen Wegwerf-PostgreSQL-Datenbank ausgeführt werden.
- BLOCKED: die vom PC-Codex erwähnten Dateien `navigation-320.png`, `embedded-mobile-390.png`, `embedded-desktop.png`, `browser-zoom-200.png` und `outputs/website1-rc-2026-12-18/BERICHT-B-WEBSITE-1.0.md` liegen nicht in der bereitgestellten Arbeitskopie. Der Worktree enthält kein `outputs/`-Verzeichnis. Daher wurde kein unbelegter Smartphone-Layoutpatch vorgenommen. Vorhandene Phase-35 Zoom-, Dock- und Inspector-Korrekturen bleiben unverändert; die automatisierten 320–1440-Pixel-/Zoomverträge in `npm run check` bestanden.

### Review-Infrastruktur: aktuelle lesende Kontrollen

- Render-Kontingent laut letztem vom PC-Codex bestätigten Dashboard-Snapshot: Hobby/Free, 163,18 von 750 Web-Service-Stunden verbraucht (586,82 verbleibend), ein von zwei inkludierten Domainplätzen belegt, Frankfurt; Auto-Deploy bleibt aus. Diese Werte wurden in diesem Durchlauf nicht erneut aus Render abgerufen. Eine weitere kostenpflichtige Domain, ein Upgrade oder ein Service wurde nicht angelegt.
- Neon Free: lesende Neon-Abfrage bestätigt Organisation Free und vier aktive Projekte. Die offizielle Planseite vom 18.12.2026 nennt 100 Projekte, 10 Branches/Projekt, 100 CU-Stunden/Projekt/Monat, 1 GB Postgres-Speicher/Projekt, 20 GB Postgres-Speicher kontoweit, 5 GB Object Storage/Projekt und 5 GB Netzwerktransfer/Projekt. Damit sind rechnerisch 96 Projektplätze frei. `cfs-zockt-render-migration` (PostgreSQL 18, Frankfurt) weist für 2026-12-01 bis 2027-01-01 46.993 Compute-Sekunden (rund 13,05 CU-Stunden) und 4.830.667 Bytes Netzwerktransfer aus. Ein neues Review-Projekt hätte bei Erstellung ein separates Free-Kontingent; seine Verbrauchswerte beginnen erst nach Anlage. Kein Projekt wurde erzeugt. Es gibt keinen Datenpunkt zum gesamten noch verfügbaren Account-Speicher; die projektbezogene S3-/Egress-Nutzung muss nach Freigabe separat überwacht werden. Die vorhandenen produktionsabgeleiteten Branches werden nicht als Review-Ziel verwendet.
- Render-Dokumentation bestätigt Free-Web-Service mit Custom Domain und Managed TLS, ephemeres lokales Dateisystem sowie 750 kostenlose Service-Stunden je Workspace und Kalendermonat. TikTok hat die Eignung von `review.cfs-zockt.de` nicht bestätigt. Kein Render-/Neon-Schreibzugriff, DNS-Eintrag, OAuth-Portal oder Deployment wurde ausgeführt.

### Unmittelbar ausführbare Freigabe- und Einrichtungsblatt-Vorlage

Erst ausführen, wenn alle Kästchen persönlich mit **JA** bestätigt und der Domain-/Review-Host von TikTok als zulässig bestätigt sind. Dies ist eine manuelle Provider-Checkliste, keine bereits erfolgte Konfiguration.

```text
FREIGABE REVIEW-UMGEBUNG – Website 1.0 / TikTok Sandbox

[ ] JA – Einen separaten Render Free Web Service in Frankfurt aus dem festgelegten RC-Commit anlegen.
[ ] JA – Ein neues, leeres Neon-Free-Projekt in AWS Frankfurt ohne Produktions-/Staging-Elternbranch anlegen; keine Produktionsdaten kopieren. Im neuen Root-Branch einen privaten `cfs-review-media`-Bucket anlegen (innerhalb der 5-GB-Free-Grenze).
[ ] JA – Render-DNS für review.cfs-zockt.de setzen, sobald Render den exakten Zielhost liefert; Render-TLS erst nach DNS-Verifikation prüfen.
[ ] JA – review.cfs-zockt.de wurde für die TikTok-Sandbox-/Review-Konfiguration bestätigt.
[ ] JA – Separates Sandbox-Clientpaar und Callback im TikTok Developer Portal verwenden; bestehende Sandbox-Verbindung bleibt getrennt und unangetastet.
[ ] JA – Migrationsrunner ausschließlich gegen die neue leere Review-Datenbank ausführen; erwarteten Ledger und Schema vor/nach Lauf belegen.
[ ] JA – Den privaten Neon Object Storage Bucket dieses neuen Review-Projekts mit eigener branch-gebundener `storage:read`/`storage:write`-Zugangsdatenvergabe nutzen; Upload, Download und Restore mit synthetischen Testdateien prüfen.
[ ] JA – Gesamtkosten bleiben 0 EUR/USD; wenn eine Dashboardwarnung, ein Upgrade oder eine Überschreitung erscheint: abbrechen.

Release-Candidate-Commit: ______________________________
Freigegebener TikTok-Review-Host: _______________________
Freigegebener Betreiber: ________________________________
Datum und Uhrzeit (Europe/Berlin): ______________________
Bestätigung der Domainakzeptanz / Portalnachweis: ________
Freigabe der isolierten Neon-Projektanlage: ______________
Freigabe der Render-Free-Serviceanlage: _________________
Freigabe des DNS- und TLS-Schritts: ______________________
Freigabe der Migrationen nur auf leerer Review-DB: _______
```

Nach Freigabe folgende Render-Servicewerte setzen. Secrets ausschließlich im Render Secret-Environment eingeben; niemals in Git, URL, Bericht oder Chat:

```text
Service: neuer Web Service, Frankfurt, Free, Auto-Deploy disabled
Repository: cstaudy/CFS-zockt-Website-Neu
Branch/Commit: ausschließlich der gesondert freigegebene RC-Branch und Commit
Build: npm ci
Start: npm start
Health check: /api/health
Custom domain: review.cfs-zockt.de (DNS-Ziel erst nach Render-Ausgabe übernehmen)
NODE_ENV=production
APP_BASE_URL=https://review.cfs-zockt.de
CFS_TIKTOK_REVIEW_MODE=yes
CFS_REVIEW_HOST_COOKIE_PREFIX=yes
DATABASE_SSL=true
DATABASE_URL=<neues separates Review-Projekt, direkter Neon-Host ohne -pooler>
CFS_REVIEW_DATABASE_PROJECT_ID=<neues Review-Projekt>
CFS_REVIEW_DATABASE_BRANCH_ID=<neuer Review-Branch>
CFS_REVIEW_DATABASE_ENDPOINT_ID=<Review-Endpoint>
CFS_REVIEW_DATABASE_HOST=<exakter direkter Review-Host>
CFS_REVIEW_DATABASE_ROLE=<Review-Rolle>
CFS_REVIEW_DATABASE_NAME=<Review-Datenbank>
CFS_PRODUCTION_DATABASE_PROJECT_ID=<bekannte Produktionsidentität, nur Metadaten>
CFS_PRODUCTION_DATABASE_BRANCH_ID=<bekannte Produktionsidentität, nur Metadaten>
CFS_PRODUCTION_DATABASE_ENDPOINT_ID=<bekannte Produktionsidentität, nur Metadaten>
CFS_PRODUCTION_DATABASE_HOST=<bekannte Produktionsidentität, nur Hostname>
CFS_PRODUCTION_DATABASE_ROLE=<bekannte Produktionsrolle>
CFS_PRODUCTION_DATABASE_NAME=<bekannter Produktionsdatenbankname>
SESSION_SECRET=<eigener zufälliger Review-Schlüssel>
PROVIDER_TOKEN_KEY=<anderer zufälliger Review-Schlüssel>
TIKTOK_CLIENT_KEY=<freigegebene TikTok-Sandbox-Client-ID>
TIKTOK_CLIENT_SECRET=<freigegebenes TikTok-Sandbox-Secret>
TIKTOK_REDIRECT_URI=https://review.cfs-zockt.de/api/auth/tiktok/callback
ASSET_STORAGE_PROVIDER=s3
ASSET_STORAGE_ENDPOINT=<AWS_ENDPOINT_URL_S3 aus dem neuen Review-Branch>
ASSET_STORAGE_BUCKET=cfs-review-media
ASSET_STORAGE_REGION=<AWS_REGION aus dem neuen Review-Branch>
ASSET_STORAGE_ACCESS_KEY_ID=<AWS_ACCESS_KEY_ID/token_id, nur Render Secret-Environment>
ASSET_STORAGE_SECRET_ACCESS_KEY=<AWS_SECRET_ACCESS_KEY/s3_secret_access_key, nur Render Secret-Environment>
ASSET_STORAGE_SERVICE=s3
ASSET_STORAGE_MAX_OBJECT_MB=256
```

Render Free besitzt kein persistentes Dateisystem. Die Website 3 S3-kompatible Storage-Abstraktion kann stattdessen den privaten Neon Object Storage Bucket auf dem neuen Review-Projekt verwenden. Neon dokumentiert Frankfurt (`aws-eu-central-1`) als unterstützte Region sowie 5 GB Object Storage und 5 GB Netzwerktransfer je Free-Projekt. Die Credentials sind branchgebunden; sie müssen ausschließlich als Render Secrets gesetzt werden. Im Neon- und Render-Dashboard Verbrauch überwachen und vor Erreichen der Inklusivgrenze Uploads stoppen; keine kostenpflichtige Fortsetzung freigeben. Der OAuth-Callback muss an diesen drei Stellen exakt gleich lauten: Codepfad `src/provider-oauth.js` (`/api/auth/tiktok/callback`), Render-Variable `TIKTOK_REDIRECT_URI` und TikTok-Portal-Web-Callback `https://review.cfs-zockt.de/api/auth/tiktok/callback`. Vor Ausführung im Live-Portal ist der tatsächliche OAuth-Rücksprung auf dem RC noch persönlich zu bestätigen. Review-CSP wird durch den Review-Modus aktiviert; OAuth-/Session-Cookies erhalten den `__Host-`-Präfix. Diese Vorlagenwerte ersetzen weder ein separates Sandbox-App-Secret noch den geschützten Zielidentitätsnachweis. `ASSET_STORAGE_PROVIDER=s3` darf erst gesetzt werden, nachdem der separate vorhandene Review-Bucket und sein kostenfreies Kontingent bestätigt wurden; bis dahin bleibt die Review-Serviceanlage gesperrt.

### Sicherheits-/Release-Gates bleiben offen

- Gitleaks v8.30.1 ist bereits installiert. Die 15 historischen Treffer sind weiterhin nicht persönlich klassifiziert; keine Trefferwerte geöffnet, keine Ausnahmen ergänzt und keine Schlüssel rotiert. Ein potenziell aktives Google-OAuth-Secret darf nur der Kontoinhaber beim Provider rotieren.
- TikTok-Sandbox-Nachweise zu Profilinformationen, Statistiken, Cover-Abfragen, allen vier bestehenden Scopes und Pagination bleiben als frühere reale Nachweise erhalten. Die Release-Candidate- und Review-Host-Abnahme fehlt weiterhin; keine Sandbox-Verbindung getrennt.
- Rechtstexte sind noch persönlich/rechtlich zu prüfen. Website-Release und TikTok-Einreichung sind getrennte Freigabemeilensteine.
- Kein Push, PR, Merge, DNS-/Provideränderung, Datenbankanlage, Migration, Deployment oder Produktionseingriff in diesem Arbeitsschritt.

### Aktuelle Quelländerungen und lokaler RC-Stand

- Geändert: `src/widget-adapter.js`, `scripts/test-account-creator-flow.mjs`, `scripts/test-widget-scene-library.mjs` sowie dieser zentrale Bericht.
- Der RC-Worktree bleibt `work/website-1.0-rc-20261218`, Branch `release/website-1.0-rc-20261218`. Geprüfte Allowlist: genau die vier oben genannten Dateien; keine privaten oder generierten Dateien wurden gestaged. Diff-Secretmusterprüfung: 0 Treffer. `git diff --check`: PASS. Der ursprüngliche OneDrive-Arbeitsbaum steht weiterhin bei 45 Statuszeilen.
- Lokaler Commit erstellt, ohne Push: `fix: align widget list success contract for universal builder`. Der private Bare-Backup-Branch wurde über ein vollständiges Git-Bundle ausschließlich per Fast-Forward aktualisiert; Bundle-Prüfung, Commitobjekt und `git fsck --connectivity-only --no-dangling`: PASS. Nach der finalen Berichtskonsolidierung wird die Backup-Ref nochmals auf den endgültigen RC-HEAD abgeglichen. Temporäres Bundle nach diesem Abgleich entfernen.

### Abschlussstatus dieses P0-Schritts

- Erfolgreich: vollständige `npm.cmd run check`-Prüfkette, gezielter Widget-/Scene-API-Vertrag, Chromium-Prüfung des tatsächlichen Shared-Response-Vertrags (`ok:true` akzeptiert; alte Antwortform ohne Marker abgewiesen), 13 PowerShell-Skripte, Diff-/Allowlist-/lokaler Secretmuster-Review.
- BLOCKED: echter authentifizierter POST/PUT/GET-Widget- und Universal-Builder-Speicher-/Wiederöffnungsablauf, da in dieser Sandbox keine lokale Wegwerf-PostgreSQL-Verbindung konfiguriert ist. Kein Netzwerkziel oder vorhandenes Datenbankschema wurde ausprobiert.
- BLOCKED: manuelle Responsive-Nachprüfung der vier vom PC-Codex genannten Screenshots, da Dateien und deren Berichtsordner in dieser Arbeitskopie fehlen. Automatisierte Chromium-Responsive-/Zoomregressionen bestanden.
- BLOCKED: persönliche Klassifizierung der 15 Gitleaks-Treffer, Providerrotation falls erforderlich, TikTok-Domainakzeptanz/Portalcallback, Rechtstextfreigabe und Erstellung der neuen Review-Umgebung. Kein Push, PR, Merge, DNS-/Portalvorgang, Migration, Cloud-Ressource oder Deployment wurde ausgeführt.

### Quellen

- [Neon Plans](https://neon.com/docs/introduction/plans) (aktualisiert 18.12.2026; Free-Projekt-, Speicher-, Compute- und Netzwerkgrenzen)
- [Neon Object Storage Quickstart](https://neon.com/docs/storage/get-started) (Frankfurt, private Buckets und branchgebundene AWS-Variablen)
- [Neon S3 Compatibility](https://neon.com/docs/storage/s3-compatibility) (Path-Style/SigV4 und unterstützte CRUD-Operationen)
- [Render Free](https://render.com/docs/free)
- [Render Custom Domains](https://render.com/docs/custom-domains)
- [TikTok Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web)
- [TikTok App Review Guidelines](https://developers.tiktok.com/docs/en/app-review-guidelines)

## WEBSITE 1.0 RC – P0 Nachtrag, 18.12.2026

### Veraltete Speicherrückmeldung im gemeinsamen Studio

- Befund: Nach einem erfolgreichen eingebetteten Widget-Speichern blieb dessen positive Meldung im gemeinsamen Arbeitsbereich stehen, während der spätere, getrennte Bundle-Speichervorgang scheitern konnte. Ein verspäteter Fehler beim Aktualisieren der Widgetliste konnte außerdem einen neueren Bundle-Fehlerstatus überschreiben. Der eigentliche Builder zeigte zwar eine Fehlermeldung, aber die zweite Statusfläche spiegelte den aktuellen Zustand nicht zuverlässig wider.
- Korrektur: `assets/js/universal-builder.js` sendet getrennte Ereignisse für Beginn, Erfolg und Fehlschlag einer Bundle-Speicherung; Validierungsfehler melden ebenfalls einen Fehlschlag. Ein neues, spezifisches Erfolgsereignis enthält nur Bundle-ID und Version. Das bisherige allgemeine Ereignis bleibt unverändert, da es auch bei anderen Zustandsänderungen wie Löschen verwendet wird. `assets/js/cfs-design-studio-integration.js` zeigt passende Statusmeldungen und verhindert per Statusrevision, dass ein verspäteter Widgetlistenfehler den neueren Speichervorgang überlagert. Die Widgetmeldung stellt klar, dass das Bundle separat gespeichert wird. Keine Speicherung, API, Berechtigung oder Datenbank wurde verändert.
- Regression: `scripts/test-phase35-design-workspace.mjs` prüft im Chromium-Lauf Widget gespeichert → Bundle läuft → Fehlschlag → altes allgemeines Ereignis → verspäteter Widgetlistenfehler → erneuter Erfolg. Nur das spezifische Speichern-Erfolgsereignis setzt den Fehlerstatus auf Erfolg.

### Tatsächliche Prüfungen dieses Nachtrags

- PASS: `node scripts/test-phase35-design-workspace.mjs` – 11 Chromium-Viewport-/Zoomfälle und der eingebettete Statusworkflow einschließlich verspäteter Fehlerantwort.
- PASS: `node scripts/test-creator-studios.mjs` – bestehende Studio-, Kontentrennungs- und Bundle-Verträge.
- PASS: `node scripts/test-upload-storage-s3.mjs` – ausschließlich lokaler Fake-S3-Endpunkt: SigV4-Anfrageform, privates Objekt-CRUD, bedingtes Anlegen, Metadaten und Integritätsfehler. Keine Cloud-Verbindung.
- PASS: `node scripts/test-media-persistence-status.mjs` – lokaler Mount und vollständig konfigurierte S3-Ablage sind getrennt; unvollständige Remote-Konfiguration schlägt geschlossen fehl.
- PASS: `node scripts/test-tiktok-integration.mjs` und `node scripts/test-review-security.mjs` – TikTok-Scopes/Token-/Identitätsverträge sowie Review-CSP und hostgebundene Cookies.
- PASS: `node --check` für beide geänderten JavaScript-Dateien und `git diff --check`.
- PASS: `npm.cmd run check` lief nach der Korrektur vollständig durch (Exitcode 0). Die Windows-Umgebung meldete die erwarteten Bash-/Docker-spezifischen PostgreSQL-Backup-Refusal-Tests als lokal übersprungen; die CI-only Prüfung bleibt für diesen Host nicht praktisch nachgewiesen. Authentifizierte Datenbank- und Online-Tests wurden nicht ausgeführt.

### Medienablage: Schnittstellenkompatibilität und Freigabegrenze

- Der vorhandene Backendadapter liest ausschließlich `ASSET_STORAGE_PROVIDER`, `ASSET_STORAGE_BUCKET`, `ASSET_STORAGE_ENDPOINT`, `ASSET_STORAGE_REGION`, `ASSET_STORAGE_ACCESS_KEY_ID`, `ASSET_STORAGE_SECRET_ACCESS_KEY`, `ASSET_STORAGE_SERVICE`, `ASSET_STORAGE_TIMEOUT_MS` und `ASSET_STORAGE_MAX_OBJECT_MB`. Der Standard bleibt `ASSET_STORAGE_PROVIDER=local`; eine Bucket-Angabe allein aktiviert keine Remote-Ablage.
- Der Code verwendet serverseitig signierte SigV4-Path-Style-Anfragen, gestreamte Einzel-PUTs mit Content-Length und SHA-256-Metadaten, HEAD, GET mit Range, Integritätsprüfung und DELETE. Das Neon-Handbuch dokumentiert Path-Style/SigV4 sowie PutObject, HeadObject, Range-GetObject und DeleteObject; die lokale Mock-Suite belegt nur den Adaptervertrag.
- **Remote-Neon-Kompatibilität ist weiterhin BLOCKED, nicht abgenommen:** Der aktuelle Neon-S3-Operationskatalog dokumentiert `If-None-Match: *` für PutObject nicht ausdrücklich, während der Adapter es zur Verhinderung von Schlüsselüberschreibungen zwingend sendet. Der Mock beweist nicht, dass Neon dieses Vorzeichen unterstützt oder atomar durchsetzt. Vor Freigabe ist ein privater synthetischer Test auf einem ausdrücklich isolierten Review-Bucket nötig: gleichzeitige Schlüsselanlage muss genau einen Ersteller zulassen; Konflikt darf das vorhandene Objekt nicht ändern. Kein Bucket wurde erstellt oder verändert.
- Neons aktuelle S3-Dokumentation beschreibt DeleteObject als Soft-Delete und erklärt, dass gespeicherte Versionierung nicht durchgesetzt wird. Damit ist kein unabhängiger Medien-Backup-/Restore-Nachweis erbracht. Medienzugriff bleibt über die authentifizierte Website und kontogebundene Berechtigungsprüfung zu führen; keine öffentlichen Bucket-URLs oder Provider-Credentials an den Browser geben.
- Free-Kontingent laut aktueller Neon-Planseite: 5 GB Object Storage und 5 GB öffentliches Netzwerk pro Projekt; tatsächlicher verfügbarer Gesamtspeicher der Organisation wurde nicht erneut geprüft. Überschreitung und Kostenverhalten müssen im Zielprojekt vor Nutzung persönlich geprüft werden. Keine kostenpflichtige Fortsetzung.

### Release-Entscheidung und offene Tore

- **Website 1.0: NO-GO für Deployment mit diesem Stand**, bis der private Gitleaks-Abgleich, die private Klassifizierung/Widerrufsentscheidung, die konkrete Staging-Zieldatenbank-/Environment-Prüfung, erforderliche persistente Medienverfügbarkeit und die persönliche/juristische Freigabe der Rechtstexte abgeschlossen sind. Das hier korrigierte UI-Statusproblem ist lokal behoben und gezielt getestet.
- **TikTok-Einreichung: NO-GO.** Die früheren realen Sandbox-Nachweise zu Profil, Statistiken, Covers, vier Scopes und Pagination bleiben erhalten; sie belegen keinen neuen RC-Lauf. Die Review-Domainakzeptanz, tatsächliche Review-Service-/DB-Isolation und Übereinstimmung von Code-Callback, Serverwert und TikTok-Portal sind noch persönlich zu bestätigen. Bekannter PC-Bericht nennt als bestehenden Staging-Callback `https://cfs-zockt-staging.onrender.com/api/auth/tiktok/callback`; geplante Review-Callback-URL wird nicht als registriert ausgegeben. Die bestehende Sandbox-Verbindung bleibt unangetastet.
- **Gitleaks-Korrektur zum vorherigen Bericht:** der private PC-Abgleich zählt aktuell 14 Treffer gegenüber 15 historischen Ursprüngen; 6 der 14 sind bearbeitet (je einer tatsächliches Credential, potenziell gültig, widerrufen, synthetisch, False Positive und offen); 8 aktuelle Einträge bleiben unbearbeitet und die Abweichung zum ursprünglichen Zähler ist ungelöst. Es wurde hier kein Trefferinhalt geöffnet. Der Kontoinhaber muss die verbleibenden Befunde vertraulich prüfen und tatsächliche/zweifelhafte Schlüssel beim jeweiligen Anbieter widerrufen beziehungsweise rotieren. Keine Werte, Ausnahmen oder History-Rewrites.
- Rechtstextseiten enthalten bereits Entwürfe für Privat-Beta und optionale, lesende TikTok-Nutzung. Betreiber-/Kontaktangaben, tatsächliche Provider und Aufbewahrung, öffentliche Registrierung sowie Löschabläufe bleiben persönliche und juristische Sachprüfung; der vorhandene Text ersetzt diese Freigabe nicht.
- Staging-Referenz des Auftrags bleibt älter als der RC (`8f94d3f`); Staging wurde in diesem Schritt nicht erneut abgefragt. Keine Zielkonfiguration, Secrets oder Datenbankzuordnung wurden ausgelesen. Kein Push, PR, Merge, DNS-/Portal-Änderung, Datenbankanlage, Migration, Cloud-Ressource oder Deployment wurde vorgenommen.

### Geänderte Dateien, Rücknahme und lokaler Arbeitsstand

- Geändert: `assets/js/universal-builder.js`, `assets/js/cfs-design-studio-integration.js`, `scripts/test-phase35-design-workspace.mjs` sowie dieser zentrale Abschlussbericht.
- Zurücknahme des Codefixes: die Statuslistener aus der Studiointegration, die dedizierten Speichervorgang-Ereignisse aus `saveBundle()` und die zugehörigen Regressionassertions entfernen; die vorangegangene RC-Änderung bleibt unberührt. Keine Datenmigration oder Nutzerdaten-Rücknahme nötig.
- Der RC-Branch war vor diesem Nachtrag sauber auf `1fb108bbb2df7497005a401fa8ef644d01bd1091`. Die vier geprüften Dateien wurden danach lokal committet. Das Aktualisieren der bestehenden privaten Bare-Backup-Referenz wurde von Git wegen des abweichenden Windows-Dateieigentümers abgewiesen; weder `safe.directory` noch ACL-/Eigentümeränderungen wurden vorgenommen. Stattdessen wurde ein vollständiges Git-Bundle des finalen RC-Commits in den vorhandenen privaten Backupordner kopiert. `git bundle verify` bestätigte die vollständige Historie; SHA-256 von Quelle und privater Kopie stimmten überein. Kein Push zum GitHub-Remote. Die OneDrive-Hauptkopie wurde nicht bearbeitet.

## WEBSITE 1.0 – P0 TikTok-Callback und Releaseabsicherung – 18.12.2026

### Geprüfter Stand und Diagnoseergebnis

- Ausgangspunkt: RC 1fb108bbb2df7497005a401fa8ef644d01bd1091 auf release/website-1.0-rc-20261218; dieser Commit ist Vorfahr des lokalen Korrekturcommits d6de33c7d93eef110482e80b8ec2506313e994c0. Der aktive ältere Render-Staging-Deploy bleibt 8f94d3fec49e0cb1c183d3c2897874ce4af35b67. Kein Push, Restart oder Deployment.
- Render-Metadaten zeigen cfs-zockt-staging als live, Free in Frankfurt, nicht suspendiert, Auto-Deploy aus. Render ist auf Branch codex/platform-design-20261212 konfiguriert. In der gefilterten 30-Tage-Abfrage (18.11.–18.12.2026 UTC) gab es keine Request-Logs für /api/auth/tiktok/callback und keine request_failed-App-Logs. Die 24-Stunden-Callback-Metrikabfrage lieferte ebenfalls keine Werte. Das belegt weder einen erfolgreichen noch einen fehlgeschlagenen Callback.
- Die gemeldeten HTTP 503/429 wurden nicht reproduziert. Ein Render-live-Deploy beweist keine erfolgreiche Health-/Readiness-Antwort. Die Web-Prüfoberfläche konnte die Health-/Readiness-Endpunkte nicht abrufen. Kaltstart, Render-Limit, TikTok-Rate-Limit und Datenbankausfall bleiben unbestätigte Erklärungen; keiner davon wird als Ursache behauptet.
- RC und aktiver Staging-Commit enthalten dieselben Dateien src/tiktok.js, src/provider-oauth.js, src/provider-http.js, src/provider-token-crypto.js und src/auth.js. Der Callback-Code selbst wurde für diesen Befund nicht geändert. Die Abweichungen zwischen RC und Staging in server.js liegen nicht im TikTok-Callbackpfad; die neue server.js-Änderung betrifft nur Fehlerprotokollierung.
- Im Render-Dienst sind die Variablennamen APP_BASE_URL, TIKTOK_REDIRECT_URI, TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, SESSION_SECRET und PROVIDER_TOKEN_KEY vorhanden. Ihre Werte wurden weder ausgelesen noch ausgegeben. Der tatsächliche TikTok-Portalwert wurde hier nicht unabhängig verifiziert. PC-Codex hatte den Staging-Callback als registriert gemeldet; das ist kein direkter Portalnachweis. Die exakte Übereinstimmung von APP_BASE_URL, TIKTOK_REDIRECT_URI, Request-Origin und Portal-Callback bleibt offen.

### OAuth-, Cookie-, Datenbank- und Tokenpfad im Quellcode

- src/provider-oauth.js: Callback /api/auth/tiktok/callback. Die primäre Redirect-URI stammt aus TIKTOK_REDIRECT_URI, sonst aus APP_BASE_URL; sie muss HTTPS verwenden, darf keine Query/Fragment/Benutzerinfo enthalten und muss den exakten Callbackpfad haben. Bei Start und Rückkehr wird dieselbe konfigurierte URI verwendet; der Anfrage-Origin muss einer erlaubten URI entsprechen.
- src/tiktok.js: State wird mit 32 zufälligen Bytes erzeugt, nur gehasht kontogebunden in oauth_states gespeichert und nach 600 Sekunden ungültig. Callback-State und HttpOnly-State-Cookie werden konstantzeitlich verglichen; der DB-Eintrag wird einmalig verbraucht. Fehler liefern begrenzte Fehlercodes. Token-Austausch nutzt dieselbe Redirect-URI. Bei vorhandenem Basic-Scope wird open_id geprüft; die Verbindung wird unter account_id gespeichert und Tokens werden versiegelt.
- src/auth.js: Session-Cookie ist HttpOnly; Secure; SameSite=Lax; Path=/, ohne Domain-Attribut. Damit ist es hostgebunden und für eine Top-Level-GET-Rückkehr ausgelegt. Der __Host-Präfix ist durch CFS_REVIEW_HOST_COOKIE_PREFIX=yes schaltbar; ob diese Variable im aktiven Dienst gesetzt ist, wurde nicht ausgelesen. Auch das TikTok-State-Cookie ist kurzlebig und wird nach Callback-Prüfung gelöscht.
- src/provider-token-crypto.js: neue Tokens nutzen AES-256-GCM mit PROVIDER_TOKEN_KEY; Legacy-Einträge können mit SESSION_SECRET gelesen werden. tiktokConfigured() verlangt Client-ID, Secret, valide Redirect-Konfiguration und mindestens einen konfigurierten Token-Schlüssel. Der aktive Laufzeitwert und die tatsächliche DB-Verbindung wurden nicht eingesehen. Wenn DB-State-Verbrauch oder anschließendes Speichern scheitert, ist kein erfolgreicher Abschluss belegt; aktuelle Render-Logs zeigen dafür keinen verwertbaren Callback-Eintrag.
- TikToks offizielle Web-Anleitung verlangt eine registrierte exakte HTTPS-Redirect-URI ohne Parameter oder Fragment und empfiehlt den State-Abgleich gegen CSRF. Der lokale Flow erfüllt diese Quellcodeprüfungen. TikTok Login Kit Web: https://developers.tiktok.com/docs/en/login-kit-web (Dokumentstand 26.11.2026). Das ersetzt weder den Developer-Portal-Abgleich noch einen echten Callback-Nachweis.

### Korrektur vertraulicher Diagnoseausgaben

- Befund: Der allgemeine Request-Catch protokollierte das vollständige Error-Objekt einschließlich Stack; der PostgreSQL-Pool protokollierte error.message. Solche Inhalte können in unerwarteten Provider- oder Treiberfehlern vertrauliche Requestdetails enthalten.
- Änderung in src/runtime-metrics.js und server.js: Requestfehler protokollieren künftig nur allowlist-geprüfte Request-ID, Methode, query-freien Pfad, HTTP-Status sowie Fehlername/-code. Error-Meldung, Stack, Provider-Payload und vollständige Callback-URL werden nicht serialisiert. src/db.js protokolliert bei Poolfehlern nur geprüften Fehlernamen/-code, keine native Meldung. Die bestehende Clientantwort enthält weiterhin begrenzte Fehlercodes.
- Änderung in .env.example: der servicefremde TikTok-Callback-Beispielwert wurde entfernt. TIKTOK_REDIRECT_URI bleibt leer und ist mit dem Hinweis versehen, pro Dienst nur den dort exakt registrierten HTTPS-Callback einzutragen. Es wurde keine aktive Render- oder TikTok-Konfiguration geändert.
- scripts/test-request-id.mjs prüft synthetische Callback-Code-/State-/Tokenwerte gegen die Redaktionsfunktion. scripts/test-runtime-metrics.mjs prüft zusätzlich gegen rohe Request-/DB-Fehlerlogs. Der einmalige reale OAuth-Code aus der Browserdiagnose wurde nicht wiederverwendet, kopiert oder protokolliert.

### Tatsächliche Prüfungen

- PASS: npm.cmd run check, Exitcode 0, vollständige vorhandene Projektprüfkette. Die Bash-/Docker-spezifischen Backup-Refusal-Prüfungen wurden unter Windows entsprechend dem bestehenden Vertrag lokal übersprungen; sie sind dadurch nicht als Windows-Laufzeitnachweis zu werten.
- PASS: gezielt node --check auf server.js, src/runtime-metrics.js und src/db.js; scripts/test-request-id.mjs; scripts/test-runtime-metrics.mjs; scripts/test-tiktok-integration.mjs; scripts/test-provider-configuration.mjs; git diff --check.
- PASS: 1fb108bbb2df7497005a401fa8ef644d01bd1091 ist Vorfahr von d6de33c7d93eef110482e80b8ec2506313e994c0; der RC-Worktree war nach dem Codecommit sauber. Der Berichtsnachtrag wird separat committet und anschließend im privaten lokalen Backup gebündelt.
- BLOCKED: echter authentifizierter TikTok-Rücklauf mit dem bestehenden Sandboxkonto; Portalwertabgleich; Einsicht in vertrauliche Render-Variablen; DB-State-/Tokenpersistenz im aktiven Staging; aktuelle Health-/Readiness-Antwort; Ursache der berichteten 503/429. Die fehlenden Nachweise können nicht aus Vertragstests oder leeren Logs abgeleitet werden. Bestehende Sandbox-Verbindung blieb unangetastet.

### Gitleaks und Rechtstexte

- Die 15 historischen Gitleaks-Treffer, die Abweichung 14/15, ein tatsächlicher und ein potenziell gültiger Schlüssel sowie die nicht bestätigte Rotation bleiben persönlich zu klassifizieren. Keine Secret-Werte wurden geöffnet oder ausgegeben; keine Rotation, Ausnahme oder History-Änderung erfolgte. Die Anbieterzuordnung des möglichen S3-Schlüssels ist weiterhin unbestätigt.
- Die vorhandenen Rechtsseiten sagen weiterhin Privat-Beta. Für eine öffentliche Fassung müssen Betreiber-/Kontaktangaben, tatsächlicher Registrierungsstatus, tatsächliche Render-/Datenbank-/Medienanbieter, Empfänger, Speicherorte, konkrete Aufbewahrungsfristen, Kontolöschungsablauf sowie Rechtsgrundlagen und Widerruf der optionalen TikTok-Verbindung durch den Betreiber und juristisch geprüft werden. Der aktive DATABASE_URL-Zielhost und der Medienprovider sind nicht bestätigt; daher werden diese Angaben nicht erfunden und es wurde kein Rechtstext veröffentlicht.
- Der Review-Host review.cfs-zockt.de, sein DNS/TLS, eine separate Review-Datenbank und die TikTok-Akzeptanz dieser Domain sind nicht hergestellt beziehungsweise nicht bestätigt. Keine DNS-, Provider-, Ressourcen- oder Kontoveränderung vorgenommen.

### Freigabevorlage und Entscheidung

Kontrollierte Staging-Freigabe – noch nicht erteilt:

```text
Ziel: ausschließlich Render-Staging / Dienst cfs-zockt-staging
Freizugebender lokaler Commit: d6de33c7d93eef110482e80b8ec2506313e994c0
Branch: release/website-1.0-rc-20261218
CI: vollständiger lokaler Check PASS; GitHub-CI für diesen Commit noch nicht vorhanden
Datenbank: Zielhost/Projekt/Branch durch autorisierten Betreiber bestätigen; keine Migration ohne eigene Freigabe
TikTok: APP_BASE_URL = tatsächlicher Staging-Origin; TIKTOK_REDIRECT_URI = https://cfs-zockt-staging.onrender.com/api/auth/tiktok/callback
TikTok Developer Portal: dieselbe URI exakt bestätigen; aktive Sandbox-Verbindung erhalten
Secrets: nur Namen/Vorhandensein im Dashboard prüfen; Werte nicht in Tickets, Shellausgaben oder Logs kopieren
Backup/Restore: aktuelles zielbezogenes Backup und isolierter Restore vor Änderungen bestätigen
Health/Readiness: nach Freigabe einmal kontrolliert prüfen; /api/health und /api/ready müssen PASS sein
Rücknahme: Render auf den letzten bekannten Deploy-Commit 8f94d3fec49e0cb1c183d3c2897874ce4af35b67 zurückstellen;
          keine Datenbankrollbackaktion ohne separaten geprüften Plan
Genehmigende Person / Zeitpunkt: ______________________________
Freigabeentscheidung: GO / NO-GO: _____________________________
```

- Website 1.0: NO-GO bis persönliche Gitleaks-Klassifizierung/erforderliche Rotation, bestätigte Speicher- und Datenbankziele, Rechtstextfreigabe und sichere Online-Abnahme erledigt sind.
- TikTok-Review/Einreichung: NO-GO bis exakte Umgebungs- und Portal-Callbackübereinstimmung, akzeptierter isolierter Review-Host, separate Datenbank sowie echter authentifizierter Callback mit Rückleitung zum Creator-Hub nachgewiesen sind. Die vorhandenen älteren Sandbox-Funktionsnachweise bleiben erhalten und wurden nicht unnötig wiederholt.
- Kein Push, PR, Merge, DNS-/Portalvorgang, produktive Änderung, Migration, Deployment oder kostenpflichtige Ressource wurde ausgelöst.
### Privates RC-Backup

- Bundle des Release-Candidate-HEAD 99ffbe499c90a22bea98e4a4777f55bd4c124caf wurde im vorhandenen privaten Backupordner abgelegt: cfs-website-1.0-rc-99ffbe4.bundle.
- git bundle verify bestätigte vollständige Historie. SHA-256 der temporären Quelle und der privaten Kopie stimmen überein: 51FE5617242CE29D68E6FE604E950064538379C4A224B5E954EBA56B71C401A5.
- Das Bundle enthält keine Datenbankdateien oder Zugangsdaten. Die ursprüngliche OneDrive-Projektkopie blieb unangetastet.
### Ursprüngliche OneDrive-Kopie

- Diese Arbeit erfolgte ausschließlich im isolierten RC-Worktree; an der ursprünglichen OneDrive-Kopie wurden keine Schreibbefehle ausgeführt.
- Die abschließende reine Git-Statusabfrage der ursprünglichen Projektwurzel wurde durch Git wegen abweichenden Dateieigentümers („dubious ownership“) blockiert. Es wurde weder safe.directory gesetzt noch Eigentümer/ACL geändert. Die zuvor gemeldeten 45 Statuszeilen konnten in dieser Ausführungsumgebung daher nicht erneut gezählt werden.
## WEBSITE 1.0 – P0 endgültiger technischer Releaseabschluss – 18.12.2026

### RC-Freeze und Stand

- PC-Codex bestätigter Freeze-Baseline-Commit: 886e828b777a132bf0db21d89286894bc810f55c auf release/website-1.0-rc-20261218; die Widget-/Bundle-Speicherabnahme bleibt erhalten. Der Commit ist Vorfahr des aktuellen lokalen, nicht veröffentlichten RC-HEAD 64664d25f8f0b3f583a490170b1b7cd40c7831e3. Dieser enthält ausschließlich die releasekritischen Callback-Logredaktions- und Medien-Persistenz-Gates sowie Berichtsnachträge; keine neuen Creator-Funktionen.
- GitHub-Push, PR, Merge, DNS-/Portaländerung, Ressourcenanlage, Restart, Deployment und produktive Datenbankaktion fanden nicht statt. Der private Backup-Ref backup/website-1.0-rc-886e828 bleibt unverändert. Ein privates Bundle des früheren geprüften RC liegt unter cfs-website-1.0-rc-945a63e.bundle; das neue Medien-Gate und dieser Berichtsnachtrag sind noch nicht in diesem früheren Bundle enthalten und werden vor Übergabe gemeinsam gesichert.

### Callback und Protokollschutz

- Die Ursache des gemeldeten TikTok-Fehlerseiten-Rücklaufs bleibt UNGEKLÄRT. Der tatsächliche Staging-Service war im Render-Metadatenabruf live; die 30-Tage-Callback- und request_failed-Abfragen waren leer. Health/Readiness ließen sich in dieser Umgebung nicht abrufen. 503/429 wurden nicht reproduziert. Das belegt keine erfolgreiche Callbackverarbeitung und unterscheidet nicht zwischen Provider, DB, Kaltstart oder Portal-/Origin-Konfiguration.
- APP_BASE_URL, TIKTOK_REDIRECT_URI und TikTok-Portalwert wurden nicht aus vertraulichen Dashboards ausgelesen. In .env.example war zuvor ein Callback des anderen Dienstes eingetragen; dieser wurde auf einen leeren, ausdrücklich je Umgebung zu setzenden Wert korrigiert. Es gab keinen echten OAuth-Wiederholungsversuch; vorhandene Sandboxverbindung und einmaliger Code blieben unberührt.
- Der Request-Catch und DB-Pool loggen seit lokalen RC-Patches nur geprüfte Fehlerzusammenfassungen statt Error-Nachricht/Stack. Synthetische Code-/State-/Tokenwerte werden in der Regression nicht ausgegeben. Der Quellcodepfad bleibt wie im vorherigen P0-Nachtrag dokumentiert.

### Neon Object Storage: Beleglage und Testfreigabe

- Die App-S3-Implementierung unter src/upload-storage.js unterstützt private serverseitige Objekte mit SigV4/Path-Style, bedingtem PutObject (If-None-Match: *), Metadaten/Hash, Head/Get, Range-Get und Delete. Lokale Fake-S3-Tests belegen nur den Adaptervertrag. Es gab keine Verbindung zu Neon Object Storage.
- Neons aktuelle S3-Kompatibilitätsseite führt PutObject, HeadObject, Range-GetObject und DeleteObject als unterstützt auf, dokumentiert aber die hier benötigte If-None-Match-Bedingung nicht. Sie beschreibt außerdem DeleteObject als Soft-Delete sowie gespeicherte Versionierung als nicht durchgesetzt. Daher sind atomare Konkurrenzanlage und ein eigenständiges Backup/Restore des Neon-Objektbestands offen, nicht PASS. Quelle: https://neon.com/docs/storage/s3-compatibility (aktualisiert 30.11.2026).
- Neon dokumentiert Frankfurt als unterstützte Object-Storage-Region. Der aktuelle Free-Plan führt 5 GB Object Storage je Projekt und 5 GB Netzwerktransfer je Projekt auf. Das sind Planwerte, keine Kontingent- oder Verfügbarkeitsbestätigung für ein konkretes Konto/Projekt; tatsächliche Nutzung ist vor Teststart im Dashboard zu prüfen. Quelle: https://neon.com/docs/storage/get-started und https://neon.com/docs/introduction/plans (Pläne aktualisiert 18.12.2026).
- Freigabevorlage für einen kostenlosen Wegwerf-Test: eigenes leeres Neon-Free-Projekt, Region Frankfurt, neuer isolierter Branch/Endpoint, privater Bucket, keine Production-/Staging-Daten. Erst nach ausdrücklicher Freigabe anlegen. Branchgebundene Read/Write-Credentials nur im lokalen sicheren Benutzerkontext beziehungsweise als Render Secrets verwalten, nie in Git oder Chat. Vor Credentials Projekt/Branch/Endpoint/Host bestätigen; DB-Review-Guard verlangt direkten Neon-Endpoint ohne Pooler und getrennte Identitäten.
- Synthetische Prüfreihenfolge nach Freigabe: (1) zwei parallele PutObject-Aufrufe auf denselben frischen Key mit If-None-Match:*; genau ein Create muss erfolgreich sein, der Verlierer darf das Objekt nicht überschreiben; (2) gestreamter Upload über den App-Adapter; (3) Head-Größe und SHA-256-Metadaten; (4) Range-Download bytegenau; (5) ausschließlich über zwei synthetische App-Konten kontogebundener Abruf und negatives Fremdkonto; (6) App-Neustart und frischer Prozessabruf; (7) kontrollierter Delete/Soft-Delete-Nachweis; (8) Manifest-Export aller Testobjekte, Wiederherstellung in separaten leeren Test-Bucket/Branch und Hashvergleich; (9) Quoten-/Stopgrenzen im Dashboard prüfen. Keine echten Medien oder produktiven Referenzen verwenden.
- Render Free speichert lokale Dateisystemänderungen nicht über Spin-down, Restart oder Redeploy; sein Free-Webdienst schläft nach 15 Minuten Inaktivität ein und kann erst nach ungefähr einer Minute wieder bereit sein. Render warnt, Free-Instanzen nicht für Produktionsanwendungen zu nutzen. Kostenlose Webdienste können Custom Domains/TLS unterstützen, aber aktueller Domain-Slot und Workspace-Nutzung müssen im Dashboard bestätigt werden. Quelle: https://render.com/docs/free und https://render.com/docs/custom-domains.

### Umgesetztes Medien-Release-Gate

- Änderung: src/upload-storage.js berechnet nun storageProviderStatus.uploadsEnabled. Im Release-Modus CFS_RELEASE_MODE=yes sind Uploads nur aktiv, wenn CFS_MEDIA_UPLOADS_ENABLED=true, persistent konfigurierter Speicher vorhanden und ASSET_STORAGE_PERSISTENCE_VERIFIED=yes gesetzt ist. Die drei Bedingungen sind getrennt; eine Bucket-Angabe allein reicht nicht. Außerhalb des Release-Modus bleibt der lokale Entwicklungsstandard verfügbar, mit optionalem explizitem CFS_MEDIA_UPLOADS_ENABLED=false.
- Änderung: server.js weist Upload-Bodyannahme, neue Upload-Sessions und Finalisierung bei geschlossenem Gate mit HTTP 503 MEDIA_UPLOADS_DISABLED ab, bevor Medienbytes gespeichert beziehungsweise neue DB-Teile angenommen werden. Lesen und Auflisten bestehender Medien wird nicht durch dieses Gate deaktiviert; Löschen bleibt eine separate vorhandene Aktion und wurde nicht ausgeführt.
- Release-Einstellung solange Neon-Kompatibilität/Restore ungeprüft ist: CFS_RELEASE_MODE=yes; CFS_MEDIA_UPLOADS_ENABLED=false; ASSET_STORAGE_PERSISTENCE_VERIFIED=no; ASSET_STORAGE_PROVIDER=local. Das verhindert neue Uploads, aber macht vorhandene lokale Render-Dateien nicht dauerhaft und kann verlorene Dateien nicht wiederherstellen.
- Aktivierung nach erfolgreichem Test ausschließlich mit bestätigter Zielkonfiguration: private S3-Konfiguration über ASSET_STORAGE_PROVIDER=s3, ASSET_STORAGE_BUCKET, ASSET_STORAGE_ENDPOINT, ASSET_STORAGE_REGION, ASSET_STORAGE_ACCESS_KEY_ID, ASSET_STORAGE_SECRET_ACCESS_KEY und ASSET_STORAGE_SERVICE=s3; zusätzlich erst nach isoliertem Beleg ASSET_STORAGE_PERSISTENCE_VERIFIED=yes und CFS_MEDIA_UPLOADS_ENABLED=true. Keine Credentials in Bericht/Repository. Kein S3-Multipart wurde ergänzt.
- Testnachweis: scripts/test-media-persistence-status.mjs deckt lokalen Entwicklungsstandard, ausdrückliche Sperre, Release-Modus ohne persistenten Mount, fehlende Bestätigung und freigabefähigen bestätigten Mount ab. Integriert in npm.cmd run check; vollständige Regression bestand mit Exitcode 0. Das ist Konfigurations-/Vertragstest, kein echter Neon-End-to-End- oder Restoretest.

### Konkrete Review-Konfiguration zur späteren Freigabe

Ziel bleibt optional review.cfs-zockt.de mit Callback https://review.cfs-zockt.de/api/auth/tiktok/callback. TikTok-Akzeptanz der Subdomain und aktueller Render-Domain-Slot sind unbestätigt. Keine Ressource, DNS-Zone oder Portaloption wurde angelegt/geändert.

Nach persönlicher Freigabe in Render/Neon manuell konfigurieren; keine Werte aus Platzhaltern direkt einsetzen:

```text
Render: neuer Node-Webdienst, Frankfurt, Free nur für Review, eigener Branch/Service, Auto-Deploy aus bis zur geprüften Freigabe
Build: npm ci
Start: npm start
APP_BASE_URL=https://review.cfs-zockt.de
DATABASE_SSL=true
CFS_TIKTOK_REVIEW_MODE=yes
CFS_REVIEW_HOST_COOKIE_PREFIX=yes
CFS_REVIEW_DATABASE_PROJECT_ID=<neues leeres Review-Projekt>
CFS_REVIEW_DATABASE_BRANCH_ID=<neuer Review-Branch>
CFS_REVIEW_DATABASE_ENDPOINT_ID=<direkter Review-Endpoint>
CFS_REVIEW_DATABASE_HOST=<zum Endpoint passender direkter Host, kein Pooler>
CFS_REVIEW_DATABASE_ROLE=<eigene minimale Review-Rolle>
CFS_REVIEW_DATABASE_NAME=<Review-Datenbank>
CFS_PRODUCTION_DATABASE_PROJECT_ID=<nur bestätigte Produktionsidentität>
CFS_PRODUCTION_DATABASE_BRANCH_ID=<nur bestätigte Produktionsidentität>
CFS_PRODUCTION_DATABASE_ENDPOINT_ID=<nur bestätigte Produktionsidentität>
CFS_PRODUCTION_DATABASE_HOST=<nur bestätigter Hostname>
CFS_PRODUCTION_DATABASE_ROLE=<nur Rollenname>
CFS_PRODUCTION_DATABASE_NAME=<nur Datenbankname>
DATABASE_URL=<separate Review-Rolle am direkten Review-Host; Secret Store>
SESSION_SECRET=<neuer zufälliger Review-Secretwert; Secret Store>
PROVIDER_TOKEN_KEY=<anderer neuer Review-Secretwert; Secret Store>
TIKTOK_CLIENT_KEY=<freigegebene Sandbox-App; Secret Store>
TIKTOK_CLIENT_SECRET=<freigegebene Sandbox-App; Secret Store>
TIKTOK_REDIRECT_URI=https://review.cfs-zockt.de/api/auth/tiktok/callback
CFS_RELEASE_MODE=yes
CFS_MEDIA_UPLOADS_ENABLED=false
ASSET_STORAGE_PERSISTENCE_VERIFIED=no
ASSET_STORAGE_PROVIDER=local
```

Vor Betrieb: Render-/Neon-Free-Verbrauch und allfällige Domain-Slots ablesen; getrennte Review-Datenbankidentität mit scripts/verify-review-db-isolation.mjs read-only verifizieren; keine Produktions-IDs/Secrets wiederverwenden; zunächst nur synthetisches Konto; Domain erst im Render-Dashboard hinzufügen und DNS nach persönlicher Freigabe setzen; Managed TLS abwarten; exakt denselben statischen HTTPS-Callback in TikTok Portal eintragen und dortige Zulässigkeit bestätigen; Review-CSP, Host-Cookies, Health/Readiness und echte Anmeldung prüfen. Render Free ist nur Review/Staging, nicht als Produktionshosting freigeben.

Rücknahme: Auto-Deploy aus lassen; bei Fehler Review-Service stoppen oder Domainzuordnung zurücknehmen nach separater Freigabe; keine produktive DNS-/DB-Aktion. Testobjekte ausschließlich im Wegwerfprojekt löschen und vorher Backupmanifest/Hash verifizieren; keine fremden Branches löschen.

### Rechtstext-Arbeitsfassung und persönliche Freigaben

Keine öffentlichen Rechtstexte geändert oder veröffentlicht. Die aktuelle Privat-Beta-Aussage darf bis zur geklärten öffentlichen Verfügbarkeit nicht stillschweigend entfernt werden. Für die spätere redaktionelle Fassung sind im Impressum Betreibername/Rechtsform, ladungsfähige Anschrift und Kontakt durch den Betreiber zu bestätigen. Datenschutz benötigt tatsächlichen öffentlichen Registrierungsstatus, tatsächliche Datenbank-/Medienziele und Anbieter, Zwecke/Datenfelder, Empfänger/Verarbeitung, Speicherort, konkrete Aufbewahrungs-/Löschfristen, Kontolöschungsablauf sowie optionale TikTok-Scopes, Synchronisierung, Tokenbehandlung, Rechtsgrundlage und Widerruf. Nutzungsbedingungen benötigen tatsächliche Verfügbarkeit, kostenfreie/entgeltliche Leistung, zulässige Nutzung, Nutzerinhalte, Sperrung/Kündigung, Support und Haftungs-/Gewährleistungsprüfung.

Offen markierte Fakten: aktive Render-DATABASE_URL-Zielidentität, tatsächlicher Storage-Provider und Nutzung, tatsächliche Registrierungsöffnung, konkrete Retention, öffentliche Empfänger und Betreiberfreigabe. Diese Felder brauchen Betreiber-/juristische Prüfung; keine Rechtsgrundlagen oder Fristen wurden erfunden.

### Secret-Status und Releaseentscheidung

- Nach jüngstem PC-Codex-Stand: 14 Treffer im privaten Bericht gegenüber ursprünglich 15; 5 vorläufige Einstufungen, 9 ungeklärte Treffer; Rotation und Widerruf nicht bestätigt. Keine Werte wurden geöffnet, ausgegeben oder geändert. Keine Scanner-Ausnahme, History-Rewrite oder Force-Push. Die Abweichung bleibt BLOCKED; persönliche Providerprüfung und Widerruf/Rotation falls nötig.
- Website 1.0 Production: NO-GO. Gründe: Gitleaks-Klassifikation/Rotation offen, Rechtstextfreigabe offen, Provider-/Datenbank-/Storage-Ziele und authentifizierte Online-Abnahme fehlen; zusätzlich rät Render ausdrücklich von Free-Instanzen für Produktion ab.
- TikTok-Review/Einreichung: NO-GO bis exakte Umgebungs-/Portal-URI, akzeptierter isolierter Review-Host und echter autorisierter Callback mit Rückleitung bestätigt sind. Kein neuer OAuth-Versuch ist Teil dieser Arbeit.
- Staging-Konfiguration nach Freigabe: ausschließlich Review-/Staging-Ziel, separater Datenbank- und Session-/Token-Schlüsselraum, Migration nur bei eigener Freigabe und aktueller Zielprüfung, Mediengate zunächst geschlossen, Backup/Restore- und Health/Readiness-Nachweis vor Online-Abnahme. Produktionsfreigabe ist separates späteres GO.

### Tatsächliche Änderungen, Checks und Rollback

- Codeänderung: src/upload-storage.js, server.js, scripts/test-media-persistence-status.mjs, .env.example. Kein produktiver Datensatz oder Medium verändert. Test: gezielte Syntax- und Mediengate-Prüfung PASS; npm.cmd run check PASS, Exitcode 0; git diff --check PASS.
- Rücknahme des Medien-Gates: nur die neu hinzugefügte Gate-Berechnung, Checks und Release-Umgebungsvariablen entfernen. Keine Schemaänderung und kein Nutzerdaten-Rollback erforderlich. Bei Release kann CFS_MEDIA_UPLOADS_ENABLED=false die Schreibsperre sofort halten, ohne Cloud- oder DB-Daten anzufassen.
- Verbindlicher PC-Codex-Stand 886e828 bleibt im Branchverlauf enthalten; neuester lokaler RC 64664d25f8f0b3f583a490170b1b7cd40c7831e3. Der vollständige Regressionstest lief nach den Codeänderungen vor dem reinen Berichtsnachtrag. Kein Push, PR, Merge oder Deployment.

## WEBSITE 1.0 – Betriebs- und Veröffentlichungsentscheidung – 18.12.2026

### Release-Candidate- und Kopienabgleich

- Als RC-Basis wurde der vom Auftrag vorgegebene Commit `ac474f04312b4b502bd05b2cc35cb900300e6c30` im Branch `release/website-1.0-rc-20261218` bestätigt. Dieser Worktree ist sauber. Die von PC-Codex gemeldeten 17/17 Medien-Gate-Prüfungen werden als dessen Ergebnis übernommen, hier nicht unabhängig nachgestellt.
- Die ursprüngliche OneDrive-Projektkopie blieb schreibgeschützt. Git verweigerte dort wegen des abweichenden Windows-Dateieigentümers weiterhin Status-/History-Zugriff; weder `safe.directory` noch ACL oder Eigentümer wurden geändert. Eine Statuszählung 47 statt 45 kann daher hier nicht aus Git rekonstruiert werden.
- Ein inhaltsbasierter Vergleich zeigt: `.env.example` in der OneDrive-Kopie stimmt byte-normalisiert mit dem Zwischenstand `1f19ec04` des Callback-Logschutzes überein, nicht mit dem aktuellen RC. Die aktuelle RC-Fassung enthält zusätzlich die Variablen des Medien-Release-Gates. `scripts/test-runtime-metrics.mjs` in der OneDrive-Kopie enthält den Funktionsnamen und synthetische Redaktionsprüfungen, stimmt aber mit keinem der geprüften RC-Commits exakt überein. Das ist Inhaltsüberschneidung, kein Beleg dafür, wann oder durch wen die Dateien kopiert/geändert wurden. Nichts wurde übertragen oder überschrieben.
- Das private Bundle des RC `ac474f0` bleibt die Integritätssicherung; SHA-256: `2D5B92F7E0893A5F6CF33EBA0CDC9FD1E1B8AB3AD1F54C080E232C0297015A44`. Keine vertrauliche Sicherung wurde in GitHub gelegt.

### Hosting und Domain: tatsächliche Befunde

- Lesender Render-Metadatenabruf: Service `cfs-zockt-staging` (`srv-dbqn7gon74is73cn7umg`) ist ein Free-Webdienst in Frankfurt, nicht suspendiert, Auto-Deploy aus. Sein eingestellter Repository-Branch ist `codex/platform-design-20261212`; das ist nicht der Release-Branch. Er darf deshalb nicht als Deployment des RC `ac474f0` ausgegeben werden.
- Separater Dienst `CFS-TikTok-Backend` (`srv-da5dhsmk1f9s738bf9a0`) hängt am Branch `security/production-neon-tls-20261125`, ist ebenfalls Free, Frankfurt und Auto-Deploy aus. Er ist nicht als Website-Produktionsdienst bestätigt.
- DNS-Auflösung: `cfs-zockt.de A -> 216.24.57.1`, `www.cfs-zockt.de CNAME -> cfs-zockt.de`. Die Render-Dokumentation identifiziert `216.24.57.1` als Render-Load-Balancer-IP; dies beweist die Render-DNS-Zielplattform, aber nicht die Zuordnung zur konkreten Render-Service-ID. Die verfügbaren Service-Metadaten zeigen keine Custom-Domain-Zuordnung. Exakter Dienst/Host-Routing und öffentliches HTTPS-Verhalten bleiben daher BLOCKED und müssen im Render-Dashboard unter Custom Domains samt HTTP/HTTPS-Aufruf durch den Kontoinhaber verifiziert werden.
- Die Render-Free-Beschreibung untersagt den Einsatz von Free-Instanzen für Produktionsanwendungen; Free-Dienste können schlafen und Render-Dateisystemdaten sind nicht dauerhaft. Free ist für Review/Test geeignet, nicht als zuverlässige Website-1.0-Produktion. Quellen: [Render Free](https://render.com/docs/free), [Render Custom Domains](https://render.com/docs/custom-domains), [Render FAQ zu Domains und Limits](https://render.com/docs/faq).

### Betriebsoptionen und Kostenrahmen – nichts aktiviert

| Option | Umfang | veröffentlichter Kostenrahmen | Entscheidung/Limit |
|---|---|---|---|
| A – vorhandenes kostenloses Hosting | Bestehenden Free-Dienst nur für Review oder eingeschränkte, schreibgeschützte Vorschau nutzen; Medienuploads bleiben aus. | Keine zusätzlichen Compute-Kosten, sofern Konto-/Bandbreiten-/Buildlimits reichen. | Kein verlässlicher Produktionsbetrieb; Domain-Servicezuordnung und Slot sind unbestätigt. Für öffentlich beworbene Website 1.0 nicht empfohlen. |
| B – öffentliche, eingeschränkte Oberfläche plus isoliertes Review | Öffentliche Inhalte mit ausdrücklich beschränkten Creator-Schreibfunktionen; separater Review-Dienst, eigener Sandbox-/Review-Datenbankzweig, eigene Session-/Token-Secrets und getrennte Medienablage. | Kann innerhalb vorhandener Free-Kontingente $0 zusätzliche Kosten haben. | Nur eingeschränkte Vorschau/Test; Verfügbarkeit und Medienpersistenz damit nicht zugesichert. Review-Host muss TikTok-seitig akzeptiert sein. Keine Custom-Domain-/DB-/Portaländerung wurde vorgenommen. |
| C – vollständige, zuverlässige Produktion | Render Pro-Workspace plus dedizierter bezahlter Webdienst, getrennte Produktionsdatenbank und persistenter privater Medienspeicher; Uploads erst nach Backup-/Restore-Abnahme einschalten. | Render Workspace Pro: $25/Monat; Compute zusätzlich, veröffentlicht ab $7/Monat für 0,5 CPU/512 MB oder $25/Monat für 1 CPU/2 GB. Neon Launch ohne Grundgebühr: $0.106 je aktiver CU-Stunde, $0.35 je GB Postgres-Speicher/Monat; Neon Object Storage $0.023 je GB/Monat. Ein Beispiel mit dauerhaft 1 CU (730 Stunden) und 1 GB je DB-/Objektspeicher ergibt etwa $102.75/Monat vor Render-Compute, Netzwerküberschreitungen, Backups, Steuern und sonstiger Nutzung; bei Skalierung auf null ist DB-Compute geringer. | Beispiel ist Rechenmodell, kein verbindliches Angebot. Workspace-Kontingente, Storage, Traffic, tatsächliche Last und erforderliche Servicegröße im Konto prüfen. Vor Beauftragung schriftliche Kostenobergrenze und Freigabe erforderlich. |

Preisquellen, Stand der Online-Abfrage 18.12.2026: [Render-Preise](https://render.com/pricing), [Neon Launch-Preismodell](https://neon.com/guides/neon-launch-plan-vs-cloudflare-d1-workers-paid). Das Konto, Domainkontingent, Nutzung und konkrete Billing-Schwellen wurden nicht gelesen. Es wurde kein Tarif, Zahlungsmittel, Dienst oder Speicher gebucht.

### Medienfreigabe und Nutzerhinweis

- Serverseitiges Gate bleibt fail-closed. Im Release müssen `CFS_RELEASE_MODE=yes`, `CFS_MEDIA_UPLOADS_ENABLED=false`, `ASSET_STORAGE_PERSISTENCE_VERIFIED=no` und der lokale/nicht verifizierte Storage-Zustand Uploads sperren. Der API-Status enthält `integrations.storage.uploadsEnabled`; Uploadversuche liefern HTTP 503 mit `MEDIA_UPLOADS_DISABLED` und `DURABLE_MEDIA_STORAGE_NOT_VERIFIED`.
- Das schützt vorhandene Medien vor neuen, flüchtig gespeicherten Uploads. Im Frontend wurde in diesem Schritt keine neue sichtbare Bannernachricht ergänzt; die tatsächliche, gut sichtbare Darstellung ist noch nicht praktisch abgenommen. Bis dies im RC sichtbar bestätigt ist, entweder Creator-Upload-Einstiege klar als vorübergehend deaktiviert kennzeichnen oder die betreffenden Schreibfunktionen nicht freigeben. Vorhandene Medien weder löschen noch verändern.
- Ein separates Neon-Testprojekt/-branch für Object Storage bleibt persönliche Freigabe erforderlich. Vor Test müssen Region Frankfurt, leeres Wegwerfprojekt, Kosten-/Quotenanzeige, Bucket-Privatsphäre und direkter Endpoint bestätigt sein. Danach synthetischer Upload/Download, Kontotrennung, Restart und Restore in getrennte leere Testablage; erst nach Nachweis Mediengate aktivierbar.

### TikTok-Review nach einem freigegebenen Staging-Deploy

- Die frühere Sandboxprüfung (echte Profilinfos, Statistiken, Cover-Abfragen, vier Scopes, Pagination) bleibt erhalten. Der neue RC und die endgültige Review-Infrastruktur sind damit nicht abgenommen.
- Keine alten OAuth-Codes verwenden oder loggen. Nach bestätigtem Staging-Commit, Host, Ziel-DB und identischem statischem Callback in App/Server/Portal: mit der bestehenden Sandboxverbindung verbunden bleiben; einen frischen ausdrücklichen OAuth-Connect-Versuch nur nach persönlicher Freigabe starten; Callback-Zeit und Request-ID protokollieren, niemals Callback-Query, Code, State, Token oder vollständige URL. Erfolg nur bei erfolgreicher serverseitiger Verarbeitung, Rückleitung zum Creator-Hub, statusbezogener Verbindung des richtigen synthetischen Kontos und erfolgreichem Profil-/Videodatenabruf bestätigen. Bei Fehler ausschließlich bereinigte Request-ID/Fehlerklasse korrelieren. Verbindung nicht trennen.
- `review.cfs-zockt.de` ist weiterhin weder TikTok-seitig akzeptiert noch eingerichtet. Die Domain-Draft-Kongruenz zur Root-Website muss vom TikTok-Kontoinhaber schriftlich bestätigt werden. Kein DNS-, Render- oder Developer-Portal-Eintrag wurde verändert.

### Konkreter freizugebender Staging-Ablauf und Rollback

Vor Ausführung durch Kontoinhaber/PC-Codex für genau `ac474f04312b4b502bd05b2cc35cb900300e6c30`:

1. Privates Secret-Review abschließen: alle 15 historischen Gitleaks-Treffer einzeln klassifizieren; Abweichung 14/15 erklären; tatsächliche/potenzielle Schlüssel in ihren Anbieterportalen persönlich prüfen und bei bestätigtem Risiko rotieren/widerrufen. Keine Werte in Tickets, Bericht oder Chat.
2. Im Render-Dashboard richtigen Dienst, Repository, Zielbranch und Commit prüfen; wegen Metadatenbranch-Mismatch zunächst keinen Service umstellen. Domain `cfs-zockt.de` dem Dienst eindeutig zuordnen und Produktions-/Reviewdienst trennen.
3. Eigentümer bestätigt Render-Service, Neon-Projekt/Branch/Endpoint/Host/Rolle/DB und den `DATABASE_URL`-Zielhost über getrennte vertrauliche Kontrollen. Keine URL oder Secret teilen. Vor Migration/Schemaänderung aktuelles zielbezogenes Backup erstellen und in einer getrennten isolierten Datenbank wiederherstellen und prüfen. Für diesen RC ist kein nicht freigegebener Migrationslauf vorgesehen.
4. Persistente Medienentscheidung umsetzen: solange kein isolierter Storage-/Restore-Nachweis vorliegt, Gate geschlossen lassen; nachweislich benötigte vorhandene Medien vorher sichern. Keine Produktionsmedien kopieren/löschen.
5. In freigegebenem GitHub-Fluss nur den geprüften RC veröffentlichen; Commit-SHA und Branch auf PR prüfen, komplette verpflichtende CI abwarten, keine Checks umgehen. Vor Merge Staging-Konfiguration/DB-Isolation und TikTok-Sandbox-Schutz bestätigen.
6. Staging-Deploy kontrolliert auslösen. Danach einmalig Health und Readiness, exakte Commit-Anzeige, DB-Verbindung und Mediengate prüfen; anschließend Browser-/Login-/Creator-/Rechtstext-/TikTok-Callback-Abnahme durch PC-Codex mit synthetischem Konto. Kein TikTok-LIVE, Posting, Produktivzugriff oder echte Zahlung.
7. Rollback: bei Fehler Deployment auf vorherigen bekannten Staging-Commit zurücksetzen; DB nicht zurücksetzen, löschen oder durch Schema-Rollback beschädigen. Falls eine freigegebene Migration stattgefunden hat, nur anhand des vorher verifizierten Backups mit separater Freigabe wiederherstellen. Medienobjekte unverändert erhalten. Verbindungen nicht widerrufen.

### Rechtstext-Fakten und Freigaben

- Öffentliche Rechtstextänderungen wurden nicht vorgenommen. Aussagen über „geschlossene Privat-Beta“, Registrierung, Hosting, Anbieter/Empfänger, Medienablage, Speicherorte, Speicherdauer, Kontolöschung und TikTok müssen den tatsächlich freigegebenen Betrieb abbilden. Unbekannte Betreiber-, Anschrifts-, Kontakt-, Frist-, Empfänger- und Rechtsgrundlagenangaben bleiben offen und dürfen nicht erfunden werden.
- Vor Veröffentlichung Betreiber/Anschrift/Kontakt, öffentlichen oder eingeschränkten Registrierungsstatus, tatsächliche Render-/Neon-/Speicheranbieter und Auftragsverarbeitung, Datenfelder/Scopes, Zwecke/Empfänger, Lösch- und Retentionsprozess, Token-/Widerrufsverhalten sowie Support-/Vertragsdetails mit Betreiber und Rechtsberatung bestätigen. Danach jede Seite per Desktop/Smartphone lesen und mit Formularen, Auth-Flows und tatsächlicher Konfiguration abgleichen. Erst schriftliche Freigabe veröffentlichen.

### Sofort notwendige persönliche Entscheidungen

1. Betriebsmodell wählen: A nur eingeschränktes Review/Vorschau, B eingeschränkte öffentliche Website mit separatem Review, oder C zuverlässiger bezahlter Produktionsbetrieb. Für C vorab eine konkrete monatliche Obergrenze einschließlich Nutzung/Steuern genehmigen oder ablehnen.
2. Im Render-Dashboard nur lesend bestätigen, welchem Service `cfs-zockt.de` und `www.cfs-zockt.de` zugeordnet sind und welche Domain-Slots/Kontingente frei sind. Keine Änderung allein aus DNS-IP ableiten.
3. Den tatsächlichen freigegebenen Produktionsdatenbankhost, Projekt/Branch und Wiederherstellungspunkt intern bestätigen; Secrets ausschließlich direkt im Provider-/Secret-Manager verwalten.
4. Separates leeres Neon-Storage-Testprojekt und dessen Quoten/Kosten für isolierte Tests freigeben oder ablehnen.
5. Die 15 Gitleaks-Treffer persönlich klassifizieren und gegebenenfalls Rotation/Widerruf bestätigen.
6. TikTok-Supportbestätigung für die Review-Domain sowie Zeitpunkt und synthetisches Konto für einen frischen OAuth-Test freigeben; die aktuelle Sandboxverbindung bleibt bestehen.
7. Rechtstexte, tatsächlichen Registrierungsstatus und finale Website-Abnahme persönlich beziehungsweise juristisch freigeben.

### Releaseentscheidung und Änderungen dieses Nachtrags

- Website-1.0-Staging: NO-GO bis Domain-/Service-/DB-Ziel eindeutig, RC-Branch/Commit kontrolliert bereitgestellt, Medienhinweis sichtbar, Secret-Klassifikation/Behandlung geklärt und Online-Abnahme erfolgt.
- Website 1.0 Production: NO-GO bis Option C oder eine vom Betreiber ausdrücklich verantwortete geeignete Architektur eingerichtet, Datenbank-/Medienbackup wiederherstellbar, Rechtstexte freigegeben und reale Sicherheits-/Login-Abnahme bestanden.
- TikTok-Submission: separater NO-GO bis TikTok-Hosteignung, endgültige Review-Isolation, übereinstimmender Callback, echter RC-Callback und rechtlich freigegebene öffentliche Produktseite nachgewiesen sind. Eine spätere TikTok-Production-Genehmigung ist kein Vorbedingung für einen separat freigegebenen Website-Release.
- Nur dieser Abschlussbericht wurde nachgetragen. Kein Sourcecode, keine Git-Konfiguration, keine Datenbank, kein Provider, keine Domain, keine Secrets und keine Rechtstexte geändert. Keine Tests erneut ausgeführt, weil keine Codeänderung erfolgte. Kein Commit, Push, PR, Merge oder Deployment.

## WEBSITE 1.0 – Kostenoptimierte Betriebsfreigabe – Nachtrag 18.12.2026

### Kostenkorrektur: Render Compute und Workspace-Plan sind getrennt

Die vorherige Tabelle stellte Render Pro zu pauschal als Teil der bezahlten Produktionsoption dar. **Ein bezahlter Render-Webdienst benötigt nicht automatisch einen Pro-Workspace.** Render Hobby kostet $0 pro Workspace; compute wird pro Dienst abgerechnet. Pro ist nur für benötigte Plattformfunktionen wie Autoscaling, vollständige Preview-Umgebungen, bessere Request-/Latency-Beobachtung, Audit-Logs oder höhere Limits zu erwägen. Pro allein ist keine Verfügbarkeitsgarantie; Render nennt vertragliche Uptime-SLAs erst für Scale/Enterprise. Quellen: [Render Preise](https://render.com/pricing), [Render Planfunktionen](https://render.com/docs/platform-features-by-plan).

| Variante | Render | Neon | Konkrete Eignung / Grenze |
|---|---|---|---|
| A – Hobby + Free-Service + Free DB | $0 Workspace und $0 Compute; Free-Webdienst 512 MB RAM/0,1 CPU, gemeinsames Kontingent von 750 Free-Instanzstunden/Workspace, Schlaf nach 15 Minuten, ungefähr einminütiges Aufwachen, flüchtiges Dateisystem. | $0; je Projekt 100 CU-Stunden/Monat, 1 GB Postgres (bis 20 GB je Konto), 5 GB öffentliche Übertragung, 5 GB Object Storage; DB-Compute skaliert nach 5 Minuten auf null. | Günstigste zulässige Variante für gekennzeichnete Vorschau/Review mit geschlossener Registrierung und Uploads aus. Kein vollständiger zuverlässiger Produktionsbetrieb. Vorhandene Free-Dienste teilen Stunden/Bandbreite. |
| B – Hobby + Starter-Service + Free DB | $0 Workspace + $7/Monat pro Webdienst; 0,5 CPU/512 MB, kein Free-Idle-Spin-down. Render Hobby hat 5 GB/Monat öffentliche Bandbreite, 2 enthaltene Domains und 25 Services; mögliche Übermengen beachten. | Wie A; Überschreiten von Neon-Free-Egress unterbricht Projekt-Compute bis Reset/Upgrade. | Eher reaktionsschnelle Review-/kleine Beta-Variante als A, aber weiterhin kein SLA, nur 512 MB und begrenzte Free-DB-Quota. Nicht ohne Last-/Speicherprüfung für die Suite freigeben. |
| C – Hobby + Starter + Launch | $7/Monat pro Starter-Webdienst; $0 Workspace. Hobby-Bandbreite 5 GB, danach $0.15/GB; Domainkontingent 2. | Keine Grundgebühr; $0.106/CU-Stunde, $0.35/GB Postgres/Monat, $0.023/GB Object Storage/Monat; nach 500 GB Netzwerktransfer/Projekt $0.09/GB. Default Scale-to-zero nach 5 Minuten; 100 kostenlose manuelle Snapshots, Speicherung $0.09/GB-Monat, Instant-Restore-Historie $0.20/GB-Monat. | Kostenoptimierte kleine Paid-Compute-Architektur mit variablen DB-Kosten. Kein Render Pro erforderlich; weiterhin ohne Pro-Observability/Autoscaling und ohne zugesicherte Verfügbarkeit. Medien erst nach Persistenz-/Restoretest. |
| D – Pro nur bei benötigter Workspace-Funktion | $25/Monat Pro-Workspace **zuzüglich** Dienst-Compute ab $7/Monat; Pro enthält 25 GB Bandbreite, 15 Domains und operative Funktionen. | Launch wie C oder Neon Scale ($0.222/CU-Stunde, Scale-Funktionen/SLA) nur bei konkretem Bedarf. | Pro wählen, falls Autoscaling, Full-Stack-Preview, längere Metrik-/Log-Aufbewahrung, Team-/Audit-/Limits gebraucht werden. Für Einzelbetrieb ohne solche Anforderungen nicht als Pflicht setzen. Render Scale kostet $499/Monat und wäre nur bei dessen höheren Governance-/SLA-Anforderungen zu erwägen. |

### Belastungsszenarien – Schätzung, keine Verbrauchsmessung

Die folgenden Modelle zeigen mögliche Größenordnungen, nicht tatsächliche Render-/Neon-Nutzung. Annahmen: bezahlter Starter-Webdienst; Neon Launch; Compute-Zeit nach Scale-to-zero; Postgres-/Objektdatenmenge wie angegeben; kein Snapshot-/Backup-Aufpreis in der Summe; Render-Hobby 5 GB Egress; Neon Launch 500 GB Projekt-Egress. Der tatsächliche Traffic, Datenbestand und die Kontingente des Kundenkontos wurden nicht gelesen.

| Szenario | Neon-Modell | Render-Hobby Bandbreite | Variante C Gesamt | Variante D Gesamt mit Pro |
|---|---|---:|---:|---:|
| Gering | 0,25 CU × 40 h = 10 CU-h; 1 GB DB; 0,5 GB Objektablage; 5 GB Neon-Egress: ca. $1.42 Neon | 5 GB | ca. **$8.42/Monat** | ca. **$33.42/Monat** |
| Mittel | 0,25 CU × 200 h = 50 CU-h; 3 GB DB; 5 GB Objektablage; 50 GB Neon-Egress: ca. $6.47 Neon | 25 GB Render-Egress, davon 20 GB über Hobby inklusive = $3 | ca. **$16.47/Monat** | ca. **$38.47/Monat** |
| Höher | 0,5 CU × 600 h = 300 CU-h; 10 GB DB; 25 GB Objektablage; 600 GB Neon-Egress: ca. $44.88 Neon inkl. 100 GB Egress-Übermenge | 50 GB Render-Egress, davon 45 GB über Hobby = $6.75 | ca. **$58.63/Monat** | ca. **$80.63/Monat** |

Nicht enthalten: Render-Build-Minuten über Kontingent, Zusatzdomains, weitere Render-Services, Datenbank-Wiederherstellungshistorie/Snapshot-Speicher, Backup-Export, Steuern, Zahlungsgebühren oder andere Ressourcen. Render Starter ab $7/Monat und 1 CPU/2 GB ab $25/Monat sind Compute-Preise je Dienst; höhere Stufen kosten mehr. Quellen: [Render Free-Grenzen](https://render.com/docs/free), [Render Preise](https://render.com/pricing), [Neon Plan-/Compute-/Storage-/Egress-Kontingente](https://neon.com/docs/introduction/plans). Neon Free-Egress-Überschreitung führt zur Compute-Sperre; Render-Free-Bandbreitenüberschreitung kann je nach Zahlungsmittel Kosten oder Sperre auslösen. Keine Kostenobergrenze/Usage-Benachrichtigung für ein konkretes Kundenkonto wurde eingerichtet.

### Tatsächliche Anwendungskapazität und Messgrenzen

- `src/db.js` setzt standardmäßig höchstens 5 Poolverbindungen pro Webprozess, 5 Sekunden Verbindungs-Timeout, 30 Sekunden Idle-Timeout und standardmäßig 3 Sekunden Query-/Statement-Timeout (konfigurierbar, gedeckelt bei 10 Sekunden). Bei mehreren Webinstanzen multipliziert sich die theoretische Poolobergrenze pro Instanz; wie viele Instanzen/Verbindungen tatsächlich aktiv sind, ist nicht gemessen.
- Die Website nutzt Node.js >=20. Die aktuell gelesenen Render-Metadaten belegen Free-Service, aber keine gemessene Prozess-RSS, Spitzenlast, HTTP-Bandbreite, DB-Größe, DB-CU-Stunden, reale Connection-Auslastung oder Neon-Usage. Vertrauliche Environment-Variablen/DATABASE_URL wurden nicht gelesen. Starter mit 512 MB wird daher nicht als ausreichend bestätigt.
- Medienkonvertierung startet FFmpeg nur bei gesetztem `CFS_FFMPEG_PATH` und FFprobe; serverseitige Video-/Audioverarbeitung belegt damit CPU/RAM im Webdienst. Die CI-/Vertragsprüfungen sind kein Render-Lasttest. Medienuploads bleiben bis Storage-Persistenz und Restore-Nachweis deaktiviert. Für Variante A/B dürfen lokale Render-Dateien nicht als dauerhaft behandelt werden.
- Geringe/mittlere/höhere Modelle oben sind rein parametrisierte Szenarien. Vor einer kostenpflichtigen Freigabe müssen PC-Codex/Kontoinhaber reale, nicht vertrauliche Dashboardwerte für RAM-Spitze, CPU, aktive DB-CU-Stunden, Datenbankgröße, Pool Connections, Render-/Neon-Egress, Build-Minuten und Backup-Speicher über mindestens einen repräsentativen Zeitraum ablesen. Dann $7- und $25-Compute-Stufe mit derselben synthetischen Testlast vergleichen. Keine produktive Stresslast ausführen.

### Kostenlose Betriebsalternative unter der verbindlichen $0-Grenze

Variante A bleibt die einzige der vier Optionen mit garantierter zusätzlicher Kostenfreiheit. Sie ist nur als **„Vorschau/Beta – eingeschränkte Verfügbarkeit, keine dauerhafte Medienablage“** vorzubereiten. Dafür: öffentliche Informationsseiten, Registrierung geschlossen, Creator-Schreibpfade nur für autorisierte Testkonten, Medienuploads fail-closed, vorhandene Medien nur lesen, Provider-LIVE-/Publishing- und Zahlungen aus. Staging muss eine eigene Branch-/DB-/Secret-Identität haben; das ist für den vorhandenen Renderdienst noch nicht bestätigt. Domainbindung, Free-Kontingente und Dienst-/Branch-Mismatch bleiben vor Freigabe zu prüfen. Kostenlos heißt nicht vollständiger Produktionsbetrieb. Variante B/C/D benötigen zusätzliche bzw. verbrauchsabhängige Kosten und bleiben bis zu einer ausdrücklichen Budgetfreigabe deaktiviert.

### Umsetzung des sichtbaren Medienhinweises

- Neu: `assets/js/media-upload-status.js` liest `GET /api/health` same-origin ohne Cache und wertet ausschließlich das boolesche `integrations.storage.uploadsEnabled` aus. Bei `false` zeigt es im Studio eine Statusmeldung, dass Mediathek-Uploads deaktiviert sind; vorhandene erreichbare Medien sowie lokale Dateiauswahl/Vorschau können weiter verwendet werden, eine lokale Auswahl ist aber kein Upload und gilt nicht als gespeichert. Bei fehlendem/unerreichbarem Status erscheint eine neutrale Warnung; bei explizit aktiviertem Serverstatus wird der Hinweis entfernt.
- Neu: `assets/css/media-upload-status.css` zeichnet den responsiven kontrastreichen Hinweis ohne externe Schrift, Inline-Style oder Infrastruktur-/Secretangabe. Eingebundene Uploadbereiche: `audio-studio.html`, `cut-studio.html`, `media-converter.html`, `shop-admin.html`, `stream-maker.html`, `stream-studio.html`, `universal-builder.html`, `website-studio.html`, `widget-studio.html`. Serverseitige 503-Sperre und Success-Bestätigung bleiben unverändert.
- Neu: `scripts/test-media-upload-notice.mjs`, integriert in `npm run check`. Geprüft: neun Seiteneinbindungen, deaktiviert/aktiv/unbekannt, Offline-Fallback, lokale Nutzungshinweise und zugängliche Statusrolle. Ergebnis PASS. `node --check assets/js/media-upload-status.js`, `node scripts/test-media-upload-notice.mjs`, `node scripts/test-html-integrity.mjs` (63 Seiten, 2504 IDs, 94 lokale Anker, 1156 lokale Seitenlinks, 1684 lokale Assets) und vollständiges `npm.cmd run check` bestanden. Im vollen Check bestand die bestehende Mediengate-Prüfung erneut; ein Testpfad für Bash wurde lokal weiterhin als SKIPPED gemeldet, da Bash auf dieser Windows-Umgebung nicht verfügbar ist. Kein echter Online-/Browser-Screenshot, Upload, Storage-Provider oder Neon-Test in dieser Phase.
- Kein Studio-Redesign. Rücknahme: nur die neun Cache-versionierten CSS-/JS-Verweise, `media-upload-status.js`, `media-upload-status.css`, den Test samt npm-check-Eintrag zurücknehmen. Serverseitiges Gate bleibt unabhängig unverändert.

### Persönliche Render-Domainprüfung – nur lesen

PC-Codex im normalen Browserkontext: Render Dashboard → zuvor bestätigtes Workspace → jeden der drei Dienstnamen/IDs `CFS-TikTok-Backend` (`srv-da5dhsmk1f9s738bf9a0`), `cfs-zockt-staging` (`srv-dbqn7gon74is73cn7umg`) und `CFS-Widget-Studio` (`srv-dael5g1t0dsc73amgiug`) einzeln öffnen → Settings → Custom Domains sowie Events/Deploys ansehen. Nur dokumentieren, welcher konkrete Dienst `cfs-zockt.de` und `www.cfs-zockt.de` aufführt, Zertifikatstatus, konfigurierten Repository-Branch und live deployten Commit. Anschließend die vorhandenen Root-/www-Adressen im privaten Browserfenster aufrufen und Host/HTTPS/Redirect-/Seitentitel vergleichen. Keine Schaltflächen zum Hinzufügen/Entfernen, DNS ändern oder Deploy/Restart auslösen. Falls keine der Dienstlisten die Domain zeigt, Zuordnung offen lassen und Screenshot nur mit redaktierten Kontoinformationen weitergeben. Diese persönliche Browserprüfung ist noch erforderlich.

### Neon-Object-Storage-Testfreigabe – keine Ressource erstellt

Zur ausdrücklichen Freigabe wird genau diese temporäre isolierte Ressource vorgeschlagen: **ein neues leeres Neon Free Projekt in Frankfurt**, Projektname `cfs-zockt-media-acceptance-20261218`; eine Testdatenbank mit synthetischem Schema/Creator, ein privater Bucket `cfs-media-acceptance`, eigener Test-DB-User sowie ausschließlich Wegwerfschlüssel. Kein Render-Service und keine Verbindung zu Production, TikTok-Review, Neon-Staging oder vorhandenen Medien. Die Namen sind Vorschläge und noch nicht angelegt.

- Kostenloses dokumentiertes Projektkontingent: 100 CU-Stunden/Monat, 1 GB Postgres je Projekt (20 GB Accountsumme), 5 GB öffentliche Übertragung je Projekt, 5 GB Object Storage je Projekt, bis 10 Branches/Projekt; Free-Compute skaliert nach 5 Minuten auf null. Die konkrete freie Quote/Nutzung im Neon-Konto und die Object-Storage-Berechtigung/-Region müssen vor Freigabe im Dashboard bestätigt werden. Quelle: [Neon Plans](https://neon.com/docs/introduction/plans).
- Erwarteter isolierter Testverbrauch wird auf weniger als 100 MB synthetische Dateien, 10 MB Test-DB und unter 2 CU-Stunden begrenzt; Egress höchstens 100 MB. Ein einziger Prozess mit begrenzten Wiederholungen; keine lange Dauerlast, keine echten Nutzer-/Medienkopien. Kostenschätzung $0 nur, wenn Dashboard die Free-Limits bestätigt und keine kostenpflichtige Überschreitung/Upgrade ausgelöst wird.
- Ablauf: private Bucket-/Rollenprüfung; zweimal konkurrierendes `PutObject If-None-Match: *` auf denselben frischen Testschlüssel (genau ein Create, zweiter darf Objekt nicht überschreiben); `HeadObject` Größe/Hash-Metadaten; vollständiger und Range-`GetObject` gegen Byte-/SHA-256-Manifest; negativer Zugriff eines zweiten synthetischen Kontos; App-Prozessneustart und erneuter GET; separater PostgreSQL-Dump plus synthetische Objektmanifest-Sicherung; Restore in ein weiteres leeres Testziel und erneuter Hashvergleich. Neons Dokumentation listet S3-Operationen, garantiert aber die konkrete `If-None-Match`-Semantik nicht; deren Erfolg muss real gemessen werden.
- Rücknahme: alle Testobjekte ausschließlich über ihren eindeutigen Run-Präfix entfernen und Lösch-/Soft-Delete-Zustand prüfen; DB-Dump/Manifest lokal außerhalb des Repositories verifizieren und anschließend nach Testende nach gesonderter Freigabe Testprojekt/Bucket schließen. Keine Produktions-, Staging- oder TikTok-Daten löschen. Ohne explizite Freigabe werden Projekt, Bucket, User und Schlüssel nicht angelegt.

### RC-, Git- und TikTok-Status

- Teständerung basiert auf RC `ac474f04312b4b502bd05b2cc35cb900300e6c30`, Branch `release/website-1.0-rc-20261218`. Geprüfter Quellcode/Test und Bericht wurden lokal gezielt committet: `c9f4ae38390168e43609ecbb36f0ba7589733bf4`. Privates Git-Bundle unter `C:\Users\cstau\.codex\backups\cfs-website-1.0-rc-c9f4ae3.bundle` verifiziert; vollständige Branchhistorie bestätigt, SHA-256 `7321C33CCCEA428E699CBD5B66820E583C6063EFBEA45DECD057DC7641008690`. Kein Push, PR, Merge oder Deployment.
- Die neue UI liest keinen OAuth-Callback und ändert kein Providerverhalten. Für TikTok nach einem genehmigten Staging-Deploy: aktuellen Sandboxzustand erhalten; neuen ausdrücklich freigegebenen Connect-Ablauf mit frischem Code starten; Request-ID/Zeitpunkt erfassen, nie Code/State/Token/Query-URL; serverseitige Verarbeitung, Rückleitung zum Creator-Hub, richtige Konto-/Scope-Bindung und echte Profil-/Videodaten abnehmen. Kein Disconnect, keine neue App, kein simuliertes Erfolgsresultat. `review.cfs-zockt.de` bleibt bis schriftlicher TikTok-Zulässigkeit und Isolation unfreigegeben.

### Entscheidung / erforderliche Freigaben

- Empfohlener Jetzt-Zustand innerhalb der verbindlichen $0-Grenze: A als klar gekennzeichnete private/eingeschränkte Vorschau, Registrierung geschlossen, Uploads gesperrt. Kein öffentlicher Production-Release.
- B benötigt ausdrückliche $7/Monat Starter-Freigabe plus Kontingent-/Domainprüfung; C braucht dieselbe Starterfreigabe plus variable Neon-Launch-Ausgaben mit monatlichem Budgetlimit; D nur mit konkreter Begründung der Pro-Funktionen und zusätzlich $25/Monat. Kein Tarifwechsel oder Payment method wurde aktiviert.
- Persönliche Schritte: (1) Render-Domain/Branch/Deploy visuell wie oben prüfen; (2) Neon Free-Quota und Testressource/-verbrauch ausdrücklich freigeben oder ablehnen; (3) bei Abweichung von $0 die monatliche Obergrenze für B/C/D bestimmen; (4) TikTok-Reviewhost-Eignung und OAuth-Zeitpunkt/Account freigeben; (5) Rechtstexte und Sicherheits-/Gitleaks-Klassifikation freigeben.
- Das Bundle für `ac474f0` bleibt als vorherige Sicherung erhalten; das neue Bundle schützt zusätzlich den geprüften Uploadhinweis-Commit samt vollständiger erreichbarer Branchhistorie. Es wurde ausschließlich der gezielte lokale RC-Branch gesichert. Kein Push, PR, Merge, Deployment, DNS, echter Providerabruf, produktive DB-/Migrationsaktion oder Kosten wurden ausgelöst.

## BERICHT A – Website 1.0 – finale Medienstatus-Korrektur (18.12.2026)

Dieser Nachtrag ersetzt für den Medienhinweis die frühere Beschreibung, nach der `/api/health` den Uploadstatus liefern sollte.

- **Ursache:** `/api/health` ist ein allgemeiner Health-Endpunkt und liefert keinen Storage-Uploadstatus. Zusätzlich enthielt der vorherige Integrationsstatus öffentliche Provider-/Konfigurationsindikatoren. Der UI-Hinweis konnte deshalb weder den tatsächlichen Uploadzustand verlässlich bestimmen noch sollte dieser umfassendere Integrationsstatus öffentlich bleiben.
- **Backendvertrag:** `GET /api/integrations/status` benötigt eine gültige Sitzung. Ohne Anmeldung antwortet der echte lokale Server mit HTTP 401 und `{ error: "AUTHENTICATION_REQUIRED" }`. Nach erfolgreicher Anmeldung liefert die Route ausschließlich `{ ok: true, integrations: { storage: { uploadsEnabled: boolean } } }`; der boolesche Wert wird direkt aus dem vorhandenen `mediaUploadsEnabled`-Sicherheitszustand gebildet. Unbekannte Werte werden serverseitig abgewiesen. Das bestehende Upload-Gate blieb unverändert.
- **UI-Verhalten:** Alle neun Uploadbereiche fragen same-origin mit Sitzungscookies und `cache: no-store` ab. `false` zeigt, dass lokale Vorschau keine dauerhafte Speicherung ist; `true` entfernt den Deaktivierungshinweis. 401/403 fordert erneute Anmeldung an. Fehlende/ungültige Felder, sonstige HTTP-Fehler, Timeout und Netzwerkfehler bleiben „unbekannt“ und behaupten keinen Speichererfolg. Eine Datei gilt weiterhin erst nach der ausdrücklichen Upload-Erfolgsantwort als gespeichert.
- **Geänderte Bereiche:** serverseitige Statusroute und gemeinsamer Payload-Builder; gemeinsames UI-Skript; Cacheversion der Einbindung auf Audio Studio, Cut Studio, Media Converter, Shop Studio, Stream Maker, Stream Studio, Universal Builder, Website Studio und Widget Studio; Regressionen für den tatsächlichen Payload-Builder, Authentifizierung und Fehlerzustände. Die lokalen PowerShell-/Stabilitätsprüfpfade wurden an die nun sitzungsgebundene Statusroute angepasst. Keine Authentifizierungsregel wurde gelockert.
- **Prüfstatus:** Zielgerichteter Medienstatus-Test PASS, inklusive echter anonymer HTTP-401-Antwort des isoliert gestarteten lokalen Servers, Health-Endpunkt, Payloadformen für aktiviert/deaktiviert, ungültigem Status, 401/403/500, ungültigem JSON und Offline-Fallback. Provider-Contract-Regression und PowerShell-Syntaxprüfung PASS. Ein zusätzlicher 60-Sekunden-Loopback-Stabilitätslauf mit 49 Samples/196 Requests hatte null Fehler; er verwendete keinen externen Dienst und keine Datenbank. Das vollständige `npm.cmd run check` endete mit Exitcode 0 (PASS); Bash-abhängige Altprüfungen meldeten wie vorgesehen SKIPPED, weil Bash auf diesem Windows-Host nicht verfügbar ist. Eine authentifizierte HTTP-200-Antwort und tatsächliche Browserabnahme mit persönlichem Testkonto sind noch durch PC-Codex auszuführen.
- **Sicherheits-/TikTok-Nachtrag laut bestätigter persönlicher Prüfung:** 15 historische Gitleaks-Treffer abgeglichen; 14 frühere Fundkennungen stimmen überein, ein zusätzlicher Fund wurde identifiziert. Die dauerhafte persönliche Klassifizierung ist offen; Schlüsselrotation oder Widerruf sind nicht bestätigt. Keine Werte wurden übernommen. TikTok-Sandbox-Konfiguration und vier Scopes sind bestätigt; der Staging-Callback befindet sich im Sandbox-Draft. Diese Befunde ersetzen keine persönliche Gitleaks-Klassifizierung und keine Callback-Laufzeitabnahme.
- **Releasezustand:** Arbeitsbasis `aa825e7a0ebc0b43a3cccce7ef2a04afc1a3a04f`, Branch `release/website-1.0-rc-20261218`. Geprüfter lokaler Commit erstellt; vollständige Branchhistorie mit `git bundle verify` bestätigt. Die private Kopie wurde bytegleich per SHA-256 mit dem geprüften Bundle verglichen. Commit, Bundlepfad und Prüfsumme sind im Übergabebericht dieses Laufs festgehalten. Keine Pushes, PRs, Merges, Deployments, DNS-Änderungen, Produktionsdatenbankaktionen oder Migrationen wurden vorgenommen.

### Gezielte Abnahme durch PC-Codex

Mit dem persönlichen lokalen Testkonto anmelden und je eine der neun oben genannten Studioseiten öffnen. Im authentifizierten Kontext muss `GET /api/integrations/status` entweder das exakte boolesche Feld unter `integrations.storage.uploadsEnabled` liefern oder verständlich fehlschlagen. Bei `false` müssen Hinweis und lokale-vs.-dauerhafte-Speichererklärung sichtbar sein; bei `true` darf der Deaktivierungshinweis nicht erscheinen. Sitzung abmelden/ablaufen lassen und 401/403, Serverfehler sowie Offlinezustand prüfen: es darf kein erfolgreicher Speichervorgang behauptet werden. Die bestehende serverseitige Uploadsperre separat unverändert lassen. OAuth-Codes, Tokens und vollständige Callback-URLs weder protokollieren noch in Screenshots aufnehmen.




## BERICHT A – P0 Neon-SigV4- und Upload-Session-Migrationskorrektur (19.12.2026)

- **SigV4-Korrektur:** Die Canonical-Headers-Zeile endet nun mit dem von SigV4 geforderten LF. Der Adapter signiert dadurch exakt den kanonischen Headerblock. Endpoint, Region `eu-central-1`, Service `s3`, Path-Style und TLS-Verhalten wurden nicht geändert. Ein fester synthetischer Testvektor prüft Canonical Request, SHA-256 und Authorization-Signatur; der lokale Fake-S3-Test prüft außerdem Pfad-Encoding, Content-Length, signierte Metadaten, Range-GET, bedingtes Anlegen und Objektintegrität. Kein Cloud-Dienst wurde angesprochen.
- **Upload-Session-Schema:** Der bekannte SQLSTATE `42P01` beim Aufruf von `createUploadSession` ist mit der im bisherigen Ledger 001–036 fehlenden Relation `creator_upload_sessions` vereinbar; spätere Sessionoperationen benötigen zusätzlich `creator_upload_session_parts`. Beide Namen werden vom Quellcode referenziert und von der neuen Migration angelegt. Eine reale PostgreSQL-Reproduktion konnte in dieser Umgebung nicht erfolgen. Der additive Entwurf wurde als `migrations/037_resumable_upload_sessions.sql` in den Quellcode-Migrationsrunner aufgenommen. SHA-256: `FC5352543860F7D2A348E3BDB1DB689BD1B9881E50F81FC623E5ED8D58997893`. Er enthält zwei accountgebundene Tabellen mit Kaskadenlöschung, Owner-FK, Constraints und Indizes; keine Datenübernahme oder Rechteänderung. Die bisherigen drei Feature-Entwürfe sind in der Vorbereitung als 038–040 bezeichnet. `041_shared_rate_limit_store.sql` blieb unberührt und unregistriert.
- **Migrationsgrenze:** Migration 037 ist ausschließlich im Repository-Manifest registriert. Sie wurde in dieser Ausführungsumgebung auf keiner Datenbank angewandt. Insbesondere vor einem Start gegen eine dauerhafte Datenbank oder einem Deployment muss die reguläre Migrationsausführung separat freigegeben werden; keine Freigabe für Neon, Render oder Produktion ist erteilt. Die Beta-Sessions-Vorlage trägt weiterhin den historischen Dateinamen 040, während der gemeinsame Rehearsal-Test sie logisch als Kandidat 041 führt; diese künftige Nummerierung benötigt vor ihrer Registrierung eine gesonderte Konsolidierung.
- **Tests:** Gezielte S3-SigV4-, Migration-Runner-, Vorbereitungsmanifest-, additive-Paket- und HTTP-Fehlervertragstests PASS. Legacy-Baseline-Vertrag nach Korrektur der erwarteten registrierten Liste PASS; die Baseline selbst bleibt 001–021. Der vollständige `npm.cmd run check` endete mit Exitcode 0; PowerShell 5.1 Parser: 14 Skripte PASS. Der isolierte PostgreSQL-Rehearsal-Lauf wurde **nicht** bestanden oder behauptet: Loopback-Port `127.0.0.1:64549` war nicht erreichbar, und der isolierte Runner übersprang den DB-Test ohne ausdrücklich übergebene lokale Wartungs-URL. Dadurch sind tatsächliche Migration, 036→037-Upgrade, parallele Finalisierung, Persistenz über Prozessneustart und verifizierte Wegwerf-DB-Bereinigung hier noch nicht nachgewiesen.
- **Normalbenutzer-Abnahme:** `scripts/test-upload-sessions-normal-user.ps1` / `docs/operations/UPLOAD_SESSION_ISOLATED_TEST.md` nutzen ausschließlich den bereits laufenden PostgreSQL-18-Loopback-Server, fragen das lokale Passwort verdeckt ab, sperren konfigurierte externe Datenbankziele, erzeugen zufällig benannte Testdatenbanken, führen den Upload-Session-Test aus und prüfen anschließend die Entfernung. Das Skript startet oder beendet keinen PostgreSQL-Prozess. Ausführung im RC-Verzeichnis: `powershell.exe -NoProfile -File scripts/test-upload-sessions-normal-user.ps1`.
- **Arbeitsgrenzen:** Keine Neon-/Render-/Produktionsverbindung, keine Providerzugriffe, keine Migration auf einer Datenbank, kein Push, Merge oder Deployment. Ursprüngliche OneDrive-Projektkopie unverändert. Die private RC-Sicherung wurde nach dem gezielten lokalen Commit separat bytegleich geprüft; Commit, Sicherungspfad und Hash werden in der Abschlussmeldung genannt.

## BERICHT A – WEBSITE 1.0 – ABSTURZSICHERE MEDIENABLAGE (19.12.2026)

### Umsetzung

- Creator-Assets, Mediathek und Media-Converter-Ausgaben erstellen vor dem Storage-PUT eine eindeutige persistente DB-Reservierung. Der Status `uploading` wird vor dem PUT committet und während langer Uploads per begrenzter DB-Lease erneuert. Asset-/Media-Datensatz und Wechsel zu `registered` werden atomar in derselben PostgreSQL-Transaktion gespeichert. Aktive und ungeklärte Reservierungen zählen kontoisoliert gegen Quoten.
- Der S3-Adapter behält pro Upload einen neuen physischen Objektschlüssel; der Datenbank-Unique-Constraint weist erzwungene Wiederverwendung ab. Eine SigV4-signierte `x-amz-meta-cfs-write-id`-Kennung, Größe und SHA-256 müssen bei der Bereinigung zu Journal und tatsächlichem gestreamten Objektinhalt passen.
- Der Cleanup läuft optional im bestehenden Serverprozess, kein neuer Dienst. Standardmäßig aus. `CFS_UPLOAD_OBJECT_CLEANUP_ENABLED=yes` aktiviert zunächst nur Dry-Run; Löschungen brauchen zusätzlich `CFS_UPLOAD_OBJECT_CLEANUP_APPLY=yes`. Batch maximal 10, Intervall 15 Minuten, 24-Stunden-Sicherheitsfrist, DB-Leases und `SKIP LOCKED`, erneute Referenzprüfung unter Sperre, exponentielle begrenzte Wiederholungen. Fremde, aktive, referenzierte oder nicht verifizierbare Objekte bleiben erhalten; unbekannte Objekte werden quarantänisiert. Logs enthalten nur Status-/Fehlercodes und Zähler.
- Additiver SQL-Entwurf: `migrations/drafts/upload_object_lifecycle.sql`, SHA-256 `605621BD6F607500414A2161C65E234365F5A0F7ED68982DC331E4E05E05333D`. Nicht im regulären Migrationsregister, nicht registriert und nicht auf einer dauerhaften Datenbank angewandt. Migration 037 und historische Ledger unverändert; vorgesehene Drafts 038–040 und 041 nicht verändert.

### Testergebnisse

- `npm.cmd run check`: PASS. Gezielte Upload-Write-, Quota-, S3-SigV4-/Storage- und Objektlebenszyklus-Vertragsprüfungen: PASS. Node-Syntaxprüfungen: PASS. Der PowerShell-5.1-Parser der Repositoryskripte meldete PASS.
- Der isolierte PostgreSQL-18-E2E-Test wurde erweitert um Crash vor/nach PUT, unvollständige/fremde Metadaten, Schutz aktiver/registrierter Objekte, Dry-Run, erzwungene Schlüsselwiederverwendung, parallele Cleanup-Prozesse, Retry/Backoff, Owner-Isolation, Quotenbelegung/Freigabe und sichere DB-Bereinigung. **Nicht lokal ausgeführt:** `127.0.0.1:64549` war in dieser verwalteten Umgebung nicht erreichbar. Daher kein behaupteter Datenbank-Laufzeit-PASS für den neuen Entwurf. Keine Provider-/Neon-/Render-Verbindung.

### Normalbenutzer-Abnahme für PC-Codex

1. Im normalen Windows-Benutzerkonto den bestehenden PostgreSQL-18-Server auf Loopback-Port `64549` starten; bestehende Cluster/Prozesse nicht ersetzen.
2. Im RC-Verzeichnis `powershell.exe -NoProfile -File scripts/test-upload-sessions-normal-user.ps1 -HostAddress 127.0.0.1 -Port 64549` ausführen. Das Skript fragt den lokalen Datenbankbenutzer und ein Passwort verdeckt ab, verweigert externe Ziele, pinnt die Testablage im Kindprozess auf temporären lokalen Speicher, wendet den Entwurf ausschließlich isoliert an und verifiziert, dass die Wegwerf-Datenbanken entfernt wurden. Es startet oder beendet PostgreSQL nicht.
3. Bei PASS den bereinigten Testbericht/Exitcode an VS-Code-Codex übergeben. Bei Fehler keine Wiederholung gegen Neon, Render oder Production.

### Sicherung und Blocker

- Nur der isolierte RC-Worktree wurde geändert. Keine Provideraktionen, Pushes, PRs, Merges, Deployments oder dauerhaften Migrationen. Ursprüngliche OneDrive-Projektkopie blieb unangetastet.
- Der gezielte lokale RC-Commit und das private Git-Bundle sichern genau diesen geprüften Stand. Commit-SHA, Bundle-Datei und Bundle-SHA-256 sind in der Übergabe ausgewiesen.
- **Abnahme BLOCKED** bis der obige normale Windows-Benutzer-Test mit PostgreSQL 18 PASS bestätigt ist. Das Medien-Sicherheitsgate bleibt unverändert geschlossen.

## BERICHT A - WEBSITE 1.0 - FINALE OBJEKTJOURNAL-KORREKTUR (19.12.2026)

### Nachgewiesene Ursache und Korrektur

- Der vorherige Cleanup markierte einen nicht registrierten Journaleintrag nach einem einzelnen fehlenden HEAD oder erfolgreichen DELETE sofort als terminal `deleted`. Ein PUT, das nach diesem Schritt fertig wurde, konnte damit ein Objekt hinterlassen, fuer das die Routine keinen weiteren pruefbaren Zustand hatte.
- Das Journal hat jetzt die getrennten Zustaende `reserved -> uploading -> put_complete -> registered` sowie `cleanup_pending -> settling -> deleted`; nicht aufloesbare Eigentums-/Inhaltszustaende bleiben `unknown` und werden nicht geloescht. Medienregistrierung wird nach Cleanup-Beginn verweigert.
- Nach absent/DELETE bleibt ein unveraenderlicher Tombstone bestehen und wird waehrend des 24-Stunden-Schreibfensters in kontrollierten 60-Sekunden-Abstaenden erneut geprueft. Ein spaet erfolgreicher PUT-Callback oeffnet denselben Eintrag erneut zur Bereinigung. Die Datenbank-Lease und `SKIP LOCKED` koordinieren Prozesse; physische Schluessel bleiben eindeutig. Providerfehler nutzen die begrenzten Wiederholungen und enden bei Unklarheit in `unknown`.

### Migration und Harness

- Die Journal-DDL wurde von `migrations/drafts/upload_object_lifecycle.sql` in `migrations/042_upload_object_lifecycle.sql` ueberfuehrt und in `src/migrations.js` registriert. Migration 001-037 und deren Dateien blieben unveraendert. 038-040 sowie 041 bleiben ausserhalb des Manifests. SHA-256: `BE7178BFBBAEA4E4702EE907D1E0F9B0B45DB982FDEB6290E9FC57271538F2E0`.
- Der Runner erlaubt nun explizit aufsteigende Migrationsnummern mit absichtlichen Luecken; Ledger muessen weiterhin exakt ein Praefix des Manifests bilden. Damit kann 042 folgen, ohne unfreigegebene Entwuerfe 038-041 zu aktivieren. Empty-schema, Prefix-, Checksum-, unbekannte Eintraege- und Wiederholungsvertraege wurden angepasst.
- Das Windows-5.1-Harness laeuft nun unabhaengig vom aufrufenden Arbeitsverzeichnis aus dem Projektordner. Fehlertexte sind ASCII-sicher. Die Wegwerf-Datenbankpruefung und bestaetigte Entfernung bleiben Bestandteil des Node-Harnesses. Die von PC-Codex genannten Detaildateien waren im RC-Worktree nicht vorhanden; der bereinigte Originalfehler und die relevanten Probe-Ergebnisse wurden angefordert. Bis diese vorliegen, wird keine konkrete Ursache fuer dessen vorherigen Harness-Fehler behauptet.

### Testergebnisse und Grenzen

- `npm.cmd run check`: PASS, Exitcode 0; einschliesslich Migration-Runner/Legacy-Baseline, S3-Adapter, Objektjournal-Vertrag, Regressionen und PowerShell-5.1-Parser (14 Skripte).
- Zielgerichtet PASS: Upload-Write, Fake-S3-SigV4 mit simulierten Netzwerkabbruechen bei PUT und DELETE, Objektjournal-Vertrag, Migration-Runner, Legacy-Baseline und additive Migrationsvertraege; geaenderte Node-Skripte syntaktisch geprueft.
- **Nicht ausgefuehrt:** der echte PostgreSQL-18.6-Integrationstest fuer leere Datenbank, Upgrade 036 -> 037/042, Prozessneustart und verifizierte Wegwerf-DB-Bereinigung. Port 64549 war nicht erreichbar. Port 5432 meldete zwar einen lokalen PostgreSQL-Endpunkt, aber die verwaltete Ausfuehrung konnte sich dort nicht authentifizieren; weder Serverversion noch Zielrolle wurden daher bestaetigt und keine Testdatenbank angelegt.
- Keine Neon-, Render-, S3-Cloud- oder produktiven DB-Verbindungen. Migration 042 wurde nirgends angewendet; keine Provideraktionen, Pushes, Merges, Deployments, DNS-Aenderungen oder Kosten.

### Freigabestatus

- RC bleibt `release/website-1.0-rc-20261218`. Commit und privates Bundle werden nach finaler lokaler Pruefung in der Abschlussuebergabe ausgewiesen.
- Gezielte Abnahme: im normalen Windows-Benutzerkonto mit bestaetigtem PostgreSQL 18.6 und ausschliesslich Loopback-Ziel `powershell.exe -NoProfile -File scripts/test-upload-sessions-normal-user.ps1 -HostAddress 127.0.0.1 -Port <bestaetigter-port>` ausfuehren. Der Test erzeugt und entfernt eigene Wegwerf-Datenbanken; er startet oder stoppt keinen PostgreSQL-Prozess.
- Der genaue Fehler aus PC-Codex bleibt bis zur Uebergabe der angeforderten bereinigten Diagnose BLOCKED. Das globale Medien-Sicherheitsgate bleibt geschlossen.

## BERICHT A - WEBSITE 1.0 - DAUERHAFTE OBJEKTJOURNAL-KORREKTUR (19.12.2026, Ergaenzung)

### Harness-Reparatur

- Die von PC-Codex bestaetigte Ursache war ein API-Vertragsfehler im Test: `createUploadSession` und `abortUploadSession` erwarten einen `pg.Pool` und rufen darin selbst `connect()` auf. Der Upgrade-Test gab stattdessen einen bereits verbundenen `pg.Client` weiter; dadurch entstand `Client has already been connected. You cannot reuse a client.` vor dem eigentlichen SQL-Aufruf und verdeckte den erwarteten SQLSTATE `42P01` des Altschemas.
- `scripts/test-upload-sessions-isolated.mjs` erzeugt jetzt einen eigenen begrenzten Pool fuer die Upgrade-Datenbank und verwendet diesen fuer beide Anwendungsfunktionen. Der Pool wird vor dem Wartungs-Client geschlossen und in `finally` auch bei Fehlern beendet. Die Fehlerbehandlung und Transaktionsfunktion der Anwendung wurden nicht veraendert. Der Vertragspruefer kontrolliert Pool-Erzeugung, betroffene Aufrufe und Pool-Ende.

### Dauerhafte Reconciliation ohne Callback

- Ein Objektjournal-Eintrag geht nach erfolgreicher Abwesenheitspruefung oder verifiziertem DELETE dauerhaft in `settling`; `deleted` ist kein terminaler Endzustand mehr fuer einen PUT, der spaeter noch sichtbar werden kann. `put_deadline_at` bleibt Audit-/Fristinformation, aber nicht mehr die Grundlage, den Datensatz oder die Nachpruefung zu vergessen. Der bereits vorhandene erfolgreiche Late-PUT-Callback oeffnet denselben Eintrag weiterhin sofort wieder.
- Jede erfolgreiche Reconciliation setzt `cleanup_after` und `next_attempt_at` auf den naechsten Tageszeitpunkt. Der bestehende Worker waehlt nur faellige Zeilen in begrenzten Batches mit `FOR UPDATE SKIP LOCKED`; DB-Leases koordinieren mehrere Worker. Jedes Objekt wird vor einer Loeschung erneut auf registrierte Referenzen, Eigentumskennung, erwartete Groesse und SHA-256 geprueft. Registrierte/referenzierte Medien bleiben geschuetzt; `unknown`-Objekte werden nicht automatisch geloescht. Wiederholte Storagefehler erhalten begrenzten Backoff; nach sechs fehlgeschlagenen Versuchen geht der Eintrag in `unknown` zur manuellen Pruefung.
- Es wurde keine Provider-Garantie gefunden oder angenommen, die eine beliebig spaete PUT-Fertigstellung ausschliesst. Deshalb bleiben Tombstones und eindeutige physische Schluessel dauerhaft erhalten. Ressourcengrenze: Tombstone-Journalbestand waechst mit der Zahl abgeschlossener Schreibversuche. Bei aktivierter Loeschung verursacht jeder faellige Tombstone mindestens eine HEAD-Anfrage pro Tag; ein wieder auftauchendes Objekt zusaetzlich einen vollstaendigen Integritaets-GET und DELETE. Der bestehende Serverworker bleibt aus; `CFS_UPLOAD_OBJECT_CLEANUP_ENABLED=yes` startet Dry-Run, tatsaechliche Loeschung erfordert separat `CFS_UPLOAD_OBJECT_CLEANUP_APPLY=yes`. Server-Batch bleibt 10 je Lauf, Laufintervall 15 Minuten, Verarbeitung je Lauf sequenziell. Keine Kontingent-/Kostenfreigabe fuer einen Provider wurde behauptet.

### Schema, Tests und Grenzen

- Keine neue Migration war erforderlich: Migration 042 enthaelt bereits `settling`, `cleanup_after`, `next_attempt_at`, `attempt_count` sowie den passenden partiellen Journalindex. Migration 042 blieb unveraendert (SHA-256 `BE7178BFBBAEA4E4702EE907D1E0F9B0B45DB982FDEB6290E9FC57271538F2E0`); 038-041 bleiben unregistriert. Migration 042 wurde in dieser Ausfuehrung auf keiner Datenbank angewandt.
- Hinzugefuegte isolierte Regressionen modellieren verspaetete Objekte nach 24 Stunden, 7 Tagen und 30 Tagen ohne Callback, mit synthetischen PostgreSQL-Zeitstempeln und frischem Kindprozess; wiederholtes Wiederauftauchen desselben eindeutigen Schluessels, begrenzte Batchverarbeitung und fehlgeschlagene HEAD-Pruefung mit erfolgreichem Retry sind ebenfalls enthalten. Der Testvertrag kontrolliert zusaetzlich den Pool-Vertrag des Harnesses.
- Zielgerichtet PASS: `npm.cmd run test:upload-sessions`-Vertragsanteil, Objektjournal-Vertrag, Node-Syntaxpruefungen und `git diff --check`. Der PostgreSQL-E2E-Anteil meldete **SKIPPED**, weil keine explizite Wegwerf-Loopback-URL konfiguriert war; `127.0.0.1:64549` gab keine Antwort. `127.0.0.1:5432` nahm TCP-Verbindungen an, wurde aber nicht als isoliertes Testziel verwendet. Damit sind die neuen Zeitreise-/Restart-Pruefungen hier nicht als Datenbanklaufzeit-PASS bestaetigt.
- Vollstaendiges `npm.cmd run check`: PASS, Exitcode 0; einschliesslich PowerShell-5.1-Parser (14 Skripte), Objektjournal-Vertrag, Uploadtests, Migrations-/Projektgrenzen und vorhandener Gesamtsuite. Die Secret-Mustersuche ueber alle drei geaenderten Quell-/Testdateien fand keine hochspezifischen Zugangsdatenmuster.
- PC-Codex-Abnahme im normalen Benutzerkontext: PostgreSQL 18.6 auf einem bestaetigten Loopback-Port verfuegbar machen; dann `powershell.exe -NoProfile -File scripts/test-upload-sessions-normal-user.ps1 -HostAddress 127.0.0.1 -Port <bestaetigter-port>` ausfuehren. Das Harness prueft die echte alte Schemaantwort `42P01`, leeres Schema sowie Upgrade 036->037/042, Pool-Schliessung, die synthetischen Zeitreisen, konkurrierende Bereiniger und den nachweislich entfernten Wegwerfbestand. Es startet oder beendet keinen PostgreSQL-Prozess und verweigert konfigurierte externe Datenbankziele.
- Aenderungen in diesem Nachtrag: `src/upload-object-lifecycle.js`, `scripts/test-upload-sessions-isolated.mjs`, `scripts/test-upload-object-lifecycle-contract.mjs` und dieser zentrale Bericht. Keine Pushes, Deployments, Produktions-/Providerzugriffe oder dauerhaften Schemaaenderungen. Medien-Sicherheitsgate bleibt geschlossen.

## BERICHT A - WEBSITE 1.0 - STORAGE-BETRIEBSABSCHLUSS (19.12.2026)

### Harness und kontrolliertes unknown-Recheck

- Das Originalharness verwendet den echten Modulvertrag aus `src/upload-storage.js`: `uploadStorage.provider` fuer die lokale Adapterpruefung und separat exportiertes `uploadRoot` fuer die ausschliesslich temporaere Testablage. Alle bisherigen Aufrufe von `storage.*` im Isoliertest wurden auf `uploadStorage.*` umgestellt. Kein produktives Storage-Modul wurde geaendert.
- Neu: `scripts/manage-upload-object-cleanup.mjs` bietet lokale Read-only-Statusmetriken und `recheck <UUID>` als Dry-Run. Nur das ausdrueckliche `--apply` nimmt genau diesen einen `unknown`-Datensatz mit Zeilensperre und Lease wieder auf und ruft dieselbe Referenz-, Eigentums-, Groessen- und SHA-256-Pruefung wie der Cleanup auf. Das Adminskript loescht selbst nichts; erfolgreiche Pruefung stellt die Zeile nur zur regulaeren Bereinigung zurueck, deren separater APPLY-Schalter unveraendert erforderlich bleibt. Unverifizierte Objekte bleiben erhalten/unknown; es gibt keine Bucket-Suche. Der Helfer verlangt eine explizite Loopback-URL und verweigert Produktions-/Releasemodus sowie externe DB-Konfiguration. Er zeigt weder Objektpfade noch Kontodaten oder URL/Secrets.
- Bedienung und PowerShell-Abfolge stehen in `docs/operations/UPLOAD_OBJECT_CLEANUP_OPERATIONS.md`. Keine Dashboard-Funktion und kein neuer Dienst.

### Betrieb, Kapazitaet und Grenzen

- Die Kandidatenauswahl fuer einen realen Lauf ist in einen indexfreundlichen, fair geordneten `WITH candidates ... FOR UPDATE SKIP LOCKED`-Batchclaim mit einem `UPDATE ... RETURNING` zusammengefasst. Gegenueber der vorherigen Auswahl plus einem Claim-UPDATE je Element entfallen bei drei Kandidaten drei SQL-Statements; der vom Betreiber genannte Messwert 21 waere unter sonst gleichen Ablaufergebnissen rechnerisch 18, wurde in dieser Umgebung aber **nicht neu gemessen**. Die drei HEAD-, ein Integritaets-GET und ein DELETE bleiben unveraendert.
- Statusmetriken liefern Zustandsanzahl, faellige Kandidaten, Alter des aeltesten Faelligkeitsrueckstands, Anzahl/Alter der `unknown`-Eintraege, Fehlerkategorien und kuerzliche erfolgreiche `settling`-Aktualisierungen. Das ist eine aktuelle Datenbankaufnahme; `settling`-Aktualisierungen sind kein dauerhaftes Ereignisjournal. Der Cleanup protokolliert je Lauf weiterhin die tatsaechlichen Ergebniszaehler.
- Serververhalten aus vorhandenem Code: bei expliziter Aktivierung sofort ein Lauf nach `listen`, danach alle 15 Minuten; maximal 10 Kandidaten, sequenziell. Damit theoretisch 960 Kandidaten/24 h pro Prozess; Free-Schlafzeiten, Storage-Ausfaelle und DB-Konkurrenz mindern den realen Wert. Neustart startet einen begrenzten Nachholpass; kein zusaetzlicher Dauerprozess, keine unbegrenzte Drain-Schleife. Jeder Tombstone wird taeglich faellig. 100.000 Tombstones benoetigen theoretisch mindestens 104 Tage fuer eine komplette Runde.
- Konservative Empfehlung fuer geschlossene Beta: hoechstens 400 `settling`-Tombstones, Warnschwelle 200, faellige Rueckstaende unter 100, aeltesten Faelligkeitsrueckstand taeglich pruefen; `unknown` taeglich einzeln behandeln und keine unbehandelten Eintraege tolerieren. Das ist eine Vorsichtsgrenze, keine gemessene Free-Kapazitaetsgarantie.

### Nachweise und Freigabegrenzen

- Vertrags-/Unit-Regressionspruefungen decken den tatsaechlichen Storage-Export, Ops-Metrikprojektion ohne Objekt-/Kontoinformationen, exakte UUID-Vorschau ohne DB-Mutation, verweigerte fehlende Zielkonfiguration, Einzelauswahl, indexgestuetzte faire Sortierung, `SKIP LOCKED`, Startup-Nachholpass und begrenzte Batches ab. Die bestehende PC-Codex-Abnahme der 14 Objektjournal-Zusatzpruefungen wird als bereits abgeschlossen uebernommen; nicht erneut als unser eigener Lauf ausgegeben.
- Neu erweiterter PostgreSQL-E2E deckt Unknown-Dry-Run, Erhalt von nicht passendem Eigentum, sechs wiederholte Storagefehler und ausdrueckliches Recheck nach Wiederherstellung ab. **Hier nicht praktisch ausgefuehrt:** keine `UPLOAD_SESSION_SCHEMA_TEST_DATABASE_URL`; 64549 nicht erreichbar. Daher kein PostgreSQL-Laufzeitnachweis fuer neue Ops-Metriken/unknown-Requeue und kein neuer Statementzaehler.
- Migration 042 bleibt byteunveraendert; ihr Hash bleibt `BE7178BFBBAEA4E4702EE907D1E0F9B0B45DB982FDEB6290E9FC57271538F2E0`. Keine neue Migration; 038-041 bleiben unregistriert. Upload-Sicherheitsgate standardmaessig geschlossen; keine Provideraktionen, Pushes, Deployments, dauerhaften DB-Aenderungen oder Kosten.
## BERICHT A – WEBSITE 1.0 – ABSCHLIESSENDE STORAGE-BETRIEBSKORREKTUREN (19.12.2026)

Ausgangscommit `da1c284e51c8685c783a37e71314e907a0e7288b`, Branch `release/website-1.0-rc-20261218`.

- Harness: Der Zustand `reserved` bleibt vor `beginUploadObjectWrite()` korrekt. Nach dem Aufruf ist der Journaleintrag `uploading`; die Harness-Erwartung an der anschließenden synthetischen PUT-Stelle wurde darauf korrigiert und eine eigene Statusassertion ergänzt. Keine produktiven Übergänge oder Sicherheitsprüfungen geändert.
- Altersmetriken: Die bisherige SQL verwendete `least(cleanup_after,next_attempt_at)`. Bei einem alten Cleanup-Termin, aber erst seit 60 Sekunden fälligen Retry konnte sie dadurch rund 10 Tage anzeigen. Rückstandsalter verwendet jetzt den zustandsabhängigen tatsächlichen Eligibility-Zeitpunkt: bei `registered` `greatest(cleanup_after,lease_until)`, sonst `greatest(cleanup_after,next_attempt_at,lease_until)`. Unknown-Dauer verwendet `updated_at` bei `state='unknown'` (alle Eintrittsstellen setzen dies, innerhalb des Zustands gibt es keine Mutation); Journalalter wird separat von `created_at` berechnet. Namen sind `oldestDueBacklogAgeSeconds`, `oldestUnknownStateAgeSeconds` und `oldestUnknownJournalAgeSeconds`. Kandidaten werden ebenfalls nach dem tatsächlichen Eligibility-Zeitpunkt geordnet.
- Wiederaufnahme: CLI unterstützt weiter Loopback-Lokalbetrieb und zusätzlich einen ausdrücklich bestätigten `neon-staging`-Zielpfad mit exakt gebundener Neon-Datenbank-Host-/Name- und S3-Endpoint-/Bucket-/Region-Konfiguration, TLS, `current_database()`-Identitätsprüfung und interaktiver Mapping-Hash-Bestätigung. Cloud-Ausführung verwendet den direkten S3-Adapter ohne Legacy-Local-Fallback. Default bleibt Dry-Run; `--apply` für eine UUID führt nur die bestehende Owner-/Referenz-/Größen-/SHA-256-Prüfung aus und markiert zur späteren regulären Bereinigung. Es wird durch das CLI nicht gelöscht. Es wurden keine echten Cloud-Zugänge oder externen Verbindungen verwendet.
- Regression: Altersdaten unterscheiden 60 Sekunden Zustand/Rückstand von 10 Tagen Journaleintrag. Tests prüfen Kandidatenordnung, Zielzuordnungsabweichung, fehlende Bestätigung, Production-Modus-Ablehnung sowie simulierten SigV4-HEAD/GET über Loopback mit Integritätsprüfung und ohne DELETE.
- Tatsächlich ausgeführt: `npm.cmd run check` PASS (Exitcode 0; darin PowerShell-5.1-Syntaxprüfung 14 Skripte PASS); `scripts/test-upload-object-cleanup-ops.mjs` PASS für Loopback-lokale und simulierte S3-Wiederaufnahme, Mapping-Sperren und Dry-Run; `scripts/test-upload-object-lifecycle-contract.mjs` PASS; `scripts/test-upload-session-contract.mjs` PASS; `git diff --check` PASS. `npm.cmd run test:upload-sessions`: Schema-/Vertragsprüfung PASS, isolierter PostgreSQL-E2E-Lauf SKIPPED, weil keine explizite Loopback-Wegwerf-DB-URL bereitgestellt ist. Der neue SQL-Zeitstempel-E2E-Fall ist vorhanden, aber mangels Test-PostgreSQL nicht ausgeführt.
- Sicherheitsgrenzen: Migration 042 unverändert; 038–041 unregistriert. Kein Providerzugriff, kein Upload, kein Löschen, kein Deployment.
- Folgeabnahme durch PC-Codex: das originale `npm.cmd run test:upload-sessions` mit isoliertem PostgreSQL 18 ausführen; anschließend synthetische Alterszeilen mit verschiedenem `created_at`, `updated_at`, `cleanup_after`, `next_attempt_at` und Lease auslesen. Für den Neon-Pfad nur nach unabhängiger Provider-Zielbestätigung die Anleitung `docs/operations/UPLOAD_OBJECT_CLEANUP_OPERATIONS.md` befolgen. Dieser Code-Patch selbst testet den S3-Adapter ausschließlich über synthetische Loopback-Antworten.
## BERICHT A – WEBSITE 1.0 – ENDGÜLTIGE HARNESS-BEREINIGUNG (19.12.2026)

Ausgangscommit `fa473249a124a63f6c3c4bb163174e79bd56e5c9`, Branch `release/website-1.0-rc-20261218`.

- Harness-Zustand: neue Zeile prüft `reserved` unmittelbar nach Reservierung, `uploading` nach `beginUploadObjectWrite()` und bewahrt `uploading` während eines Dry-Runs.
- Metriken: entfernte Eigenschaft `oldestUnknownAgeSeconds` vollständig aus der betroffenen Assertion entfernt. Beide aktuellen Werte `oldestUnknownStateAgeSeconds` und `oldestUnknownJournalAgeSeconds` werden separat auf endliche, nicht negative Werte geprüft. Der synthetische Altersfall prüft Zustands-/Rückstandsalter um 60 Sekunden und Journalalter um 864.000 Sekunden (mit kleiner Rundungstoleranz).
- Gesamtharness abgeglichen: Storage-Exports `uploadStorage`/`uploadRoot`, pg `Client`/`Pool`-Benutzung, Zustände, Metrikfelder, Migrationfolge `037` danach `042`, Dry-Run-/Bereinigungsrückgaben. Keine weiteren veralteten Harness-Erwartungen gefunden. Migration 042 und Migrationsmanifest unverändert; Entwürfe 038–041 bleiben ausgeschlossen.
- Geänderte Dateien in diesem Nachtrag: `scripts/test-upload-sessions-isolated.mjs` und dieser Bericht. Kein produktiver Storage-Code und keine Migration geändert.
- Tatsächlich ausgeführt: `node --check scripts/test-upload-sessions-isolated.mjs`, Upload-Session-Vertrag, Objektlebenszyklusvertrag, Cleanup-Operationssimulation lokal/S3 und `git diff --check` PASS. Vollständiges `npm.cmd run check` PASS, Exitcode 0; PowerShell-5.1-Prüfung 14 Skripte PASS.
- PostgreSQL: die 19 unabhängigen Prüfungen sind als persönliche PC-Codex-Ergebnisse bestätigt; in dieser verwalteten Ausführung wurde kein erneuter Datenbankstart versucht. Der vollständige isolierte Harness bleibt daher hier nicht neu ausgeführt.
## BERICHT A – WEBSITE 1.0 – ABSCHLIESSENDE HARNESS-ZEITKORREKTUR (19.12.2026)

Ausgangscommit `b4fed53074026c64fc12bad3ce5a4a3a4f473b9c`, Branch `release/website-1.0-rc-20261218`.

- Neustart-Late-PUT-Test: vor dem isolierten Bereinigungsworker werden nun sowohl `cleanup_after` als auch `next_attempt_at` auf fällig gesetzt; zuvor wurde nur `next_attempt_at` geändert.
- Vollständige Zeitprüfung fand dieselbe unvollständige Fälligkeitsvorbereitung in drei Storage-Retryfällen (HEAD-Retry, DELETE-Retry und Unknown-Wiederaufnahme). Alle setzen jetzt beide Eligibility-Zeitpunkte fällig.
- Andere zeitabhängige Fälle abgeglichen: Grace-/Tombstone-Termine, `put_deadline_at`, `created_at`/`updated_at`, Lease-Ablauf, bounded candidate count sowie Unknown-/Tombstone-Nachprüfungen. Negativfälle für aktive Leases und zukünftige Termine bleiben erhalten.
- Geänderte Testdateien: `scripts/test-upload-sessions-isolated.mjs` (nur SQL-Testdaten) und `scripts/test-upload-object-lifecycle-contract.mjs` (statische Regression für doppelte Fälligkeitsbedingungen). Produktiver Anwendungscode, Storage-Architektur und Migrationsmanifest bleiben unverändert. Migration 042 SHA-256: `BE7178BFBBAEA4E4702EE907D1E0F9B0B45DB982FDEB6290E9FC57271538F2E0`; Entwürfe 038–041 bleiben inaktiv.
- Tatsächlich ausgeführt: `npm.cmd run check` PASS, Exitcode 0; gezielte Upload-Session-, Lifecycle- und Cleanup-Contracts PASS; Node-Syntaxprüfung, `git diff --check` und Geheimnismustersuche PASS. Der PostgreSQL-E2E-Harness wurde nicht erneut gestartet. Die 19 PostgreSQL-Prüfungen sind vorherige PC-Codex-Bestätigung, keine neue Laufzeitausführung dieses Nachtrags.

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
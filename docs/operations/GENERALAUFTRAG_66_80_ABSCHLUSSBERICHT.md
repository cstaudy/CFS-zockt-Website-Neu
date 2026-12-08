# Generalauftrag 66â€“80 â€“ konsolidierter Abschlussbericht

Stand: 2026-12-08, Europe/Berlin. Gesamtstatus: **BLOCKED fÃ¼r Produktion; Staging technisch live**.

Der Auftrag ist technisch weitgehend vorbereitet. Die lokale persÃ¶nliche
Laufzeit wurde am 07.12.2026 zunÃ¤chst erfolgreich hergestellt und geprÃ¼ft:
PostgreSQL-PID `18040` akzeptierte Verbindungen auf `127.0.0.1:64549`, die
Website-PID `18508` lief und `/api/ready` lieferte HTTP 200 mit
`database.connected=true`. WÃ¤hrend der anschlieÃŸenden Regression endete der
PostgreSQL-Prozess jedoch mit dem Windows-Control-Event `0xC000013A`; danach
war die Website zwar noch erreichbar, aber nicht mehr Readiness-bereit. Die
Ursache ist klassifiziert, eine Startentkopplung ist vorbereitet, aber im
Restricted-Token-Kontext noch nicht erneut bestÃ¤tigt. Eine praktische
Produktionsfreigabe ist auÃŸerdem wegen des fehlenden Render-Dumps, Migration
026 und der absichtlich unregistrierten Migrationen 037â€“039 nicht zulÃ¤ssig.

## Zentrale FortschrittsÃ¼bersicht der acht Abschlussphasen

| Phase | Implementiert / vorhanden | Technisch nachgewiesen | PersÃ¶nlich / produktiv | Offener Blocker |
|---|---|---|---|---|
| 1 Datensicherung und Infrastruktur | Neon-/Render-Zuordnung, Snapshot- und Restore-Referenzen, sichere Exportwege | Schema-Diff leer; Restore-Branch SQL-erreichbar, 25/26 InhaltsprÃ¼fsummen identisch | Render-Dump und Betreiber-Backup offen | Render-Ablauf 09.12.2026; kein externer Schreibzugriff |
| 2 Lokale Laufzeit und Datenbank | PostgreSQL-/Website-Startweg, Readiness, isolierte 037â€“039-PrÃ¼fung | Studio-/Shop-Persistenz und Recovery PASS; Control-Event klassifiziert | Startkorrektur im normalen Windows-Benutzerkontext offen | Restricted Token; Migration 026; 037â€“039 nicht freigegeben |
| 3 Website-Grundstruktur | Ã¶ffentliche Bereiche, Konten, Admin/Creator, Shop und gemeinsames Designsystem vorhanden | Hauptregression, HTML-/Responsive-/Boundary-VertrÃ¤ge PASS | persÃ¶nliche Bedienabnahme offen | lokale Runtime aktuell nicht bereit |
| 4 Creator-Werkzeuge | Medien, Renderer, Launcher, Studios, Widgets, OBS read-only vorhanden | Launcher 21/21, Native-Renderer-VertrÃ¤ge und Creator-VertrÃ¤ge PASS | vollstÃ¤ndige persÃ¶nliche Export-/GerÃ¤teabnahme offen | native reale Medienausgabe und GerÃ¤tezugriff |
| 5 Plattformintegrationen | zulÃ¤ssige Twitch-, TikTok-, YouTube-, Instagram-, Facebook- und PlayStation-Pfade; Discord ohne OAuth | Provider-, Scope-, Token- und Read-Model-VertrÃ¤ge PASS | OAuth-/Providerfreigaben und echte Events offen | keine automatischen Zustimmungen oder VerÃ¶ffentlichungen |
| 6 SystemÃ¼bergreifende Integration | gemeinsame Projekt-/Medien-/Job-/Output-Pfade vorhanden | isolierter Studio-/Shop-/Recovery-Fluss PASS | vollstÃ¤ndiger persÃ¶nlicher End-to-End-Fluss offen | Plattform-, OBS- und GerÃ¤tefreigaben |
| 7 Premium-QualitÃ¤t | responsives Design, Accessibility-/SEO-/Security-VertrÃ¤ge und Monitoring-Konzept | axe/browser quality PASS; Regression PASS | Lighthouse-Normalbenutzerlauf offen | Restricted Token; historische Werte bleiben unverÃ¤ndert |
| 8 Release und Gesamtabnahme | Freigabepaket, Rollback- und persÃ¶nliche Ablaufunterlagen vorhanden | Paket-/Sidecar-Abgleich und Regression PASS | keine Produktionsfreigabe erteilt | Render-Backup, Migration 026, 037â€“039, persÃ¶nliche Abnahmen |

â€žTechnisch nachgewiesenâ€œ bedeutet hier ausschlieÃŸlich lokale oder isolierte
Tests. Es bedeutet nicht persÃ¶nliche Abnahme, Providerfreigabe oder produktive
VerfÃ¼gbarkeit.

## 1. Bestandsschutz und Arbeitsstand

- Master bleibt ausschlieÃŸlich dieses Repository.
- Lokaler HEAD vor diesem uncommitted Berichtsnachtrag:
  `4a13189ff9862c334291c2a667aa801821e5019b`; der freigegebene Staging-
  Merge liegt als `73737a243c1198eac3b6645f3d687c415a56596c` im Zielbranch.
- Bestehende ArbeitsbaumÃ¤nderungen bleiben erhalten. Der ausdrÃ¼cklich
  freigegebene Staging-Schritt wurde selektiv committed, gemergt und deployed;
  Produktion blieb unverÃ¤ndert. Ungetrackte AltbestÃ¤nde wurden nicht pauschal
  aufgenommen.
- Keine Secrets, Tokens, Dumps, privaten Browserdaten oder Datenbankdateien
  wurden in das Freigabepaket aufgenommen.
- Die neun Merch-Konzepte mit alter Wortmarke bleiben unverÃ¶ffentlicht.
- Commerce, Billing, CFS AI und derzeit deaktivierte Passkeys bleiben aus.

## 2. Infrastruktur â€“ tatsÃ¤chlicher Read-only-Stand

| Ebene | Nachweis | Bewertung |
|---|---|---|
| Neon-Projekt | `cfs-zockt-render-migration` / `divine-rain-75133547`, `aws-eu-central-1`, PostgreSQL 18 | aktiv relevant |
| Neon Production | `br-patient-wind-baf5d6mx`, `ready`, ca. 33,5 MB, primÃ¤r/default | strukturierter Legacy-Bestand |
| Neon Production DB | `cfs_zockt_render_import`, Owner `cfs_zockt_render_import_owner` | 26 Tabellen, kein sichtbarer `schema_migrations`-Ledger |
| Neon Snapshot | `cfs-render-safety-backup-2026-11-24`, Snapshot-ID `snap-twilight-king-bago34d4` | manuell, Ablauf laut Read-only-Nachweis 24.12.2026 23:59 UTC |
| Neon Restore-Branch | `snapshot-restore-validation-20261124`, `ready`, ca. 42,9 MB, zweite DB vorhanden | technischer Restore-Hinweis, aktuelle Abnahme fehlt |
| Neon Safety-Branch | `cfs-production-safety-2026-12-06`, `ready` gemeldet | Tabellenabfrage leer; kein Restore-Nachweis |
| Neon Production Backup 2026-12-07 | `cfs-production-backup-2026-12-07` / `br-shiny-hall-baqdue5w`, READY, Parent `br-patient-wind-baf5d6mx` | Sicherungsreferenz direkt bestÃ¤tigt; kein Compute-Endpunkt, daher noch kein SQL-Restore-Nachweis |
| Neon Clean-Validation | `clean-migration-validation-20261124`, `ready`, 26 Legacy-Tabellen | isolierter Vergleichsstand |
| Render DB | `cfs-zockt-db` / `dpg-dbp1583m8hqs73dqovs0-a`, Frankfurt, PostgreSQL 18, Free | verfÃ¼gbar, Ablauf 09.12.2026 19:36:16 MEZ |
| Render DB-Schutz | kein Pooler, keine HA, keine Read Replicas, externe Allowlist `0.0.0.0/0` | Sicherheits-/Betriebsrisiko offen |
| Render Staging | Service `cfs-zockt-staging`, Branch `security/staging-neon-tls-20261125`, Auto-Deploy aus, aktueller Deploy live | Ziel-Datenbank nicht anhand eines Secretwerts bestÃ¤tigt |
| TikTok Backend | Service `CFS-TikTok-Backend`, Branch `security/production-neon-tls-20261125`, Auto-Deploy aus | nur Zuordnung, kein Provider-Schreibzugriff |
| separates Widget Studio | Service `CFS-Widget-Studio`, Repository `CFS-Widget-Studio`, Branch `main`, Auto-Deploy an | nicht verÃ¤ndert |

Der tatsÃ¤chliche Wert von `DATABASE_URL` wurde nicht gelesen oder ausgegeben.
Die Existenz eines KonfigurationsschlÃ¼ssels beweist daher keine Zielzuordnung.
Render und Neon wurden in diesem PrÃ¼fschritt nur lesend geprÃ¼ft. Der bereits
gemeldete Neon-Sicherungsbranch wurde direkt bestÃ¤tigt; in diesem PrÃ¼fschritt
wurde keine weitere Ressource erstellt, gelÃ¶scht, restauriert, geÃ¤ndert oder
deployed.

Der aktuelle read-only-Datenvergleich bestÃ¤tigt fÃ¼r Render und Neon jeweils
26 Tabellen und 199 Spalten. Render weist 4, Neon 5 geschÃ¤tzte DatensÃ¤tze in
den geprÃ¼ften Anwendungstabellen aus. `creator_game_state` enthÃ¤lt jeweils
einen Datensatz, aber unterschiedliche nicht rÃ¼ckfÃ¼hrbare InhaltsprÃ¼fsummen.
`sessions` enthÃ¤lt Render 2 und Neon 3 DatensÃ¤tze und ebenfalls unterschiedliche
nicht rÃ¼ckfÃ¼hrbare InhaltsprÃ¼fsummen. Diese Tabellen bleiben bis zur
fachlichen Zuordnung getrennt; es wird nichts blind zusammengefÃ¼hrt.

## 3. Lokale Laufzeit

| PrÃ¼fung | Ergebnis |
|---|---|
| `npm.cmd run check` | PASS |
| PowerShell-5.1-Syntax | PASS, 11 Skripte |
| PID-Zuweisungsscan | PASS, keine `$pid`/`$Pid`/`$PID`-Zuweisung |
| PostgreSQL `127.0.0.1:64549` | nach einem echten Laufzeitabbruch aktuell BLOCKED; PID 18040 erhielt laut PostgreSQL-Log `0xC000013A` und eine Fast-Shutdown-Anforderung |
| Website `http://127.0.0.1:10001/api/ready` | nach dem Datenbankabbruch HTTP 503; Website-Prozess blieb bestehen, Readiness meldet die Datenbank nicht bereit |
| Normalbenutzer-Start | BLOCKED im Restricted-Token-Kontext (`pg_ctl` Exit 3 / restricted token); keine ACL-/Sandbox-Umgehung |
| DB-loser lokaler Smoke | PASS, ehrlicher Datenbank-unavailable-Zustand |
| BrowserqualitÃ¤t/axe-core | PASS, aktueller Lauf gegen die laufende Website: 6 lokale Seiten-/Viewport-LÃ¤ufe, HTTP 200, 0 axe-VerstÃ¶ÃŸe, 0 ÃœberlÃ¤ufe |
| Lighthouse-Normalbenutzerlauf | BLOCKED, Browser-WebSocket unter Restricted Token nicht erreichbar; keine Messwerte erfunden |
| Fehlgeschlagene `pg_ctl`-Controllerbereinigung | BLOCKED durch Windows-Zugriffsschutz; zwei ausschlieÃŸlich fÃ¼r die fehlgeschlagenen Retests gestartete Controller blieben ohne Listener zurÃ¼ck, kein ACL-Bypass und kein PostgreSQL-/Fremdprozess beendet |

Der geprÃ¼fte persÃ¶nliche Startweg bleibt:

```powershell
Set-Location 'C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\auftrag-14-16-start.ps1 -StartPostgres -StartWebsite -ShowStatus
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local-runtime-normal-user.ps1 -LaunchExistingPostgres
```

Dieser Ablauf benÃ¶tigt eine normale persÃ¶nliche Windows-PowerShell. Im
erfolgreichen Vorlauf wurden keine Umgehungsflags, ACL-Ã„nderungen oder fremden
Prozessbeendigungen verwendet. Der anschlieÃŸende StabilitÃ¤tsabbruch wurde
konkret im PostgreSQL-Log als Windows-Control-Event `0xC000013A` klassifiziert.
Die Startverwaltung wurde danach auf einen versteckten, entkoppelten
`pg_ctl`-Controller umgestellt; die erneute BestÃ¤tigung ist hier wegen des
Restricted-Token-Blocks noch offen.

## 4. Werkzeug- und Website-Matrix

| Bereich | TatsÃ¤chlicher Stand | Abnahmezustand |
|---|---|---|
| Ã–ffentliche Website | vorhandene Seiten, Brand-Assets, Social-Fallbacks, responsive VertrÃ¤ge | lokal/automatisiert PASS; aktuelle Runtime persÃ¶nlich offen |
| Creator Control Center | Status-, Projekt-, Medien-, Export- und Provider-Projektionen | technisch/isoliert PASS; echte Konten und Berechtigungen offen |
| Admin Control Center | account-scoped Read-Modelle und step-up-geschÃ¼tzte Operationen | VertrÃ¤ge PASS; persÃ¶nliche Bedienabnahme offen |
| Website Studio | Bearbeiten, Draft-Versionen, WiederÃ¶ffnen, Publish-/Restore-VertrÃ¤ge, sichere Komponenten | aktueller isolierter PostgreSQL-/Browserlauf PASS: Auswahl, Text, Medien, Design, Abschnitte, Navigation, Header/Footer, Vorschau, Persistenz, Neustart und Wiederherstellung |
| Creator Shop/Merch Shop | gemeinsame Produktverwaltung, Kategorien/Varianten/Bilder-VertrÃ¤ge, getrennte Ansichten | isoliert PASS; Commerce/Billing bewusst deaktiviert |
| Cut Studio | Projekt-/Clip-/Revision-/Exportplanung und atomare Browser-VertrÃ¤ge | Kernvertrag PASS; native Ausgabe und persÃ¶nliche Bedienabnahme offen |
| Audio Studio | Projektzustand, Import-/Exportpfad und UI-VertrÃ¤ge | technisch vorhanden/isoliert; echte Medienabnahme offen |
| Stream Studio | versionierter Einzelzustand, Szenen-/Profil-/OBS-Read-only-VertrÃ¤ge | Vertrag PASS; keine OBS-Schreibabnahme |
| Widget Studio | integrierte sichere Widgets/Scenes plus separates Render-Widget-Studio | integrierte VertrÃ¤ge PASS; Doppelpflege/Providerfreigabe offen |
| Stream Maker | validierte Vorlagen, Ausgabe-URL und signierte OBS-Ausgabe | Vertrag PASS; keine Live-/OBS-Schreibaktion |
| Universal Builder | atomare Bundle-Revisionen und sichere Module | Vertrag PASS; Vollabnahme im Browser offen |
| Medienverwaltung | Uploadschutz, MIME-/Quota-/Ownership-/Cleanup-Guards | lokal PASS; dauerhafte externe Ablage nicht nachgewiesen |
| Launcher | GerÃ¤tebindung, Jobs, Heartbeat und SicherheitsvertrÃ¤ge | lokal/isoliert PASS; echte GerÃ¤teprÃ¼fung offen |
| OBS | read-only Preflight und sichere Ã¶ffentliche Ausgaben | PASS read-only; kein OBS-Schreibzugriff |

Eine OberflÃ¤che wird nicht als produktiv fertig bewertet, wenn der zugrunde
liegende Export, Providerzugriff, dauerhafte Speicherpfad oder persÃ¶nliche
Handshake fehlt.

## 5. Social-Media-Matrix

| Plattform | Implementierung | Externer/ persÃ¶nlicher Status |
|---|---|---|
| Twitch | OAuth-/Status-/Sync-Grundlagen, Scope-/Token-/EventSub-VertrÃ¤ge, Ã¶ffentliche Read-Modelle | OAuth, Scopes, EventSub-Registrierung und echte Events nicht freigegeben |
| PlayStation | vorhandene Launcher-/Projektionspfade und ehrliche Offline-/Stale-Darstellung | keine allgemeine offizielle PSN-API vorausgesetzt; offizielle Partnerfreigabe/Quelle offen |
| Discord | Ã¶ffentliche Community-Verlinkung und allowlisted Read-Modelle | kein Discord-OAuth-Login, kein Bot, keine Nachrichten/Rollenaktionen |
| TikTok | OAuth-/Callback-/Status-/Sync- und eigenes Backend, safe public read contracts | App-Review, Scopes, Publishing und LIVE-Funktionen offen; keine LIVE-API angenommen |
| Instagram | additive Read-/Projection-Grundlagen und Migration 036 im lokalen Bestand | Meta-App-/Business-/Creator-Freigaben und Publishing offen |
| YouTube | OAuth state/PKCE, read projection, quota/cache contracts, Upload als autorisierter Pfad vorbereitet | Google-OAuth, Quota, Uploadfreigabe und ausdrÃ¼ckliche VerÃ¶ffentlichungsbestÃ¤tigung offen |

Keine erfolgreiche externe Verbindung, kein LIVE-Event und keine verÃ¶ffentlichte
Plattformaktion wird behauptet.

## 6. Datenbank, Migrationen und Medien

- Migrationen 001â€“036 sind als lokaler Baseline-/Vertragsstand geprÃ¼ft.
- Migration 026 bleibt Produktionsfreigabeblocker; der externe Legacy-Bestand
  liefert keinen sicheren Ledger-Provenienzpfad.
- Migrationen 037â€“039 bleiben vorbereitete EntwÃ¼rfe mit PrÃ¼fsummen,
  AbhÃ¤ngigkeiten, Constraints, Indizes, Berechtigungs- und LÃ¶schregeln. Sie
  sind nicht als regulÃ¤re Dateien registriert und nicht angewendet.
- Website-Studio-/Shop-Erweiterungen dÃ¼rfen daher nicht als auf Neon oder
  Render produktiv vorhanden ausgegeben werden.
- Lokale Uploads sind geschÃ¼tzt und Pfad-/Quota-/LÃ¶schregeln sind geprÃ¼ft.
  Eine dauerhafte Render-Ablage oder ein bestÃ¤tigter Object-Storage-Bucket ist
  nicht nachgewiesen. Backup/Restore muss Datenbank und Medien getrennt, aber
  gemeinsam nachvollziehbar sichern.
- Neuer Meilenstein-1-Nachweis: Der Neon-Sicherungsbranch hat keinen
  eingetragenen Ablauf und besitzt gegenÃ¼ber Produktion keinen Schema-Diff.
  Der bestehende Restore-Branch ist SQL-erreichbar; beide darin geprÃ¼ften
  Datenbanken enthalten 26 Anwendungstabellen und jeweils 4 DatensÃ¤tze. Im
  Vergleich mit Render sind 25 von 26 TabellenprÃ¼fsummen identisch.
  `creator_game_state` stimmt Ã¼berein; ausschlieÃŸlich `sessions` weicht ab.
  Sessions werden nicht zusammengefÃ¼hrt oder Ã¼berschrieben.

## 7. Performance, Sicherheit und QualitÃ¤t

- Historische echte Lighthouse-Werte: Desktop 59, Mobile 72, LCP ca. 6 s.
  Der aktuelle Normalbenutzer-Lighthouse-Lauf ist Restricted-Token-blockiert;
  keine 90+- oder 2,5-s-Verbesserung wird erfunden.
- Aktuelle BrowserqualitÃ¤t: sechs lokale Desktop-/Mobile-LÃ¤ufe gegen die
  laufende Website, HTTP 200, axe 0 und kein horizontaler Ãœberlauf.
- Aktueller isolierter Website-Studio-/Shop-Lauf: PASS. Migrationen 001â€“036
  wurden nur in einer Wegwerf-Datenbank ergÃ¤nzt um die drei 037â€“039-EntwÃ¼rfe
  geprÃ¼ft; acht Studio-Tabellen waren vorhanden. Authentifizierte BrowserflÃ¼sse
  fÃ¼r Seitenwahl, Textrevision, Desktop/Mobile, HintergrÃ¼nde, Medienupload und
  -ersatz, Abschnitte, Design, Navigation, Header/Footer, Vorlagen,
  Komponenten, Reload, Neustart-WiederÃ¶ffnung und Wiederherstellung bestanden.
  Creator- und Merch-Shop nutzten den gemeinsamen Katalog; Kategorien,
  Varianten, Bildersatz und Beschreibungen bestanden. Commerce und Billing
  blieben deaktiviert.
- Aktueller kontrollierter Neustart-/Recovery-Lauf: PASS. Ein gespeicherter
  Auftrag und Medienbestand blieben erhalten; der Auftrag wurde nach dem
  Neustart bis `completed` fortgefÃ¼hrt (lokaler Mock-Prozessor).
- Der allgemeine authentifizierte Browser-Harness verweigerte den direkten
  Lauf gegen den unverÃ¤nderten Baseline-Stand 001â€“036 korrekt mit
  `AUTHENTICATED_BROWSER_SCHEMA_REQUIRED`; dabei wurde keine Migration
  angewendet. Der isolierte Wrapper mit den drei unregistrierten EntwÃ¼rfen ist
  der maÃŸgebliche Studio-/Shop-Nachweis und ist PASS.
- `npm.cmd run check`: PASS. Enthalten sind Sicherheits-, Upload-, Auth-,
  Provider-, Creator-, Studio-, Shop-, Launcher-, OBS-, Migration- und
  Release-Readiness-VertrÃ¤ge.
- `npm.cmd --prefix launcher test`: PASS, 21 Tests fÃ¼r GerÃ¤tebindung,
  verschlÃ¼sselten Credential-Speicher, Origin-/Timeout-Grenzen, OBS-read-only
  und Electron-IPC.
- `npm.cmd --prefix launcher run check`: PASS, SyntaxprÃ¼fung und Native-
  Renderer-VertrÃ¤ge bestanden.
- Keine Secrets im aktuellen Paketscan; keine privaten SchlÃ¼ssel, Tokens,
  Dumps oder Browserprofile im Paket.
- Render-Allowlist `0.0.0.0/0` ist ein offener Infrastruktur-Fund und wurde
  nicht eigenmÃ¤chtig geÃ¤ndert.

## 8. TatsÃ¤chliche Ã„nderungen dieses Auftragsschritts

- Read-only Neon-/Render-Abgleich auf 2026-12-07 aktualisiert.
- Neue direkte Neon-Nachweise Ã¼bernommen: Sicherungsbranch ohne Ablaufdatum,
  leerer Schema-Diff, SQL-erreichbarer Restore-Branch mit zwei Datenbanken,
  26 Tabellen je Datenbank, 4 DatensÃ¤tze je geprÃ¼fter Datenbank und 25/26
  identische InhaltsprÃ¼fsummen gegenÃ¼ber Render; `sessions` bleibt die einzige
  dokumentierte Inhaltsabweichung.
- Den Neon-Sicherungsbranch `cfs-production-backup-2026-12-07` /
  `br-shiny-hall-baqdue5w` direkt als READY bestÃ¤tigt; kein weiterer
  Sicherungsbranch wurde erstellt.
- Render/Neon read-only erneut verglichen: jeweils 26 Tabellen und 199
  Spalten; Render 4 und Neon 5 geschÃ¤tzte AnwendungsdatensÃ¤tze. Die
  InhaltsprÃ¼fsummen und Datensatzanzahlen von `creator_game_state` und
  `sessions` weichen ab; keine ZusammenfÃ¼hrung oder Ãœberschreibung erfolgte.
- `scripts/export-render-postgres-safe.ps1` geprÃ¼ft: Render-Host-Allowlist,
  Ausgabe auÃŸerhalb des Repositories, interaktive Passwortabfrage, `pg_dump`
  im Custom-Format, `pg_restore --list`, SHA-256 und getrennte Fehlerklassen
  sind vorhanden. Ein persÃ¶nlicher Export wurde noch nicht bereitgestellt.
- WidersprÃ¼chliche Render-Versionsangabe in der Zuordnung auf PostgreSQL 18
  korrigiert.
- Safety-Branch ohne Tabellen ausdrÃ¼cklich als nicht ausreichenden
  Restore-Nachweis klassifiziert.
- `server.js`: PlayStation wird im Integrationsstatus jetzt auch dann als
  technisch vorbereitet erkannt, wenn die zulÃ¤ssige Launcher-Signaturquelle
  konfiguriert ist; eine PSN-Live- oder OAuth-Verbindung wird dadurch nicht
  behauptet.
- `scripts/test-provider-capabilities.mjs`: Regressionstest fÃ¼r diese
  Launcher-basierte PlayStation-Konfiguration ergÃ¤nzt.
- `pages/roadmap.html`: veraltete Aussage zu nicht implementiertem YouTube-
  OAuth und Discord-Read-Model korrigiert.
- Launcher- und Native-Renderer-Suite zusÃ¤tzlich auÃŸerhalb der Hauptregression
  ausgefÃ¼hrt; keine neue externe Aktion erforderlich.
- Lokaler Runtime-Start und anschlieÃŸende Readiness-/`pg_isready`-PrÃ¼fung
  tatsÃ¤chlich ausgefÃ¼hrt; Website und Datenbank blieben dabei erreichbar.
- BrowserqualitÃ¤tslauf, isolierter Website-Studio-/Shop-Lauf und kontrollierter
  Neustart-/Recovery-Lauf tatsÃ¤chlich ausgefÃ¼hrt; Lighthouse korrekt als
  Restricted-Token-blockiert klassifiziert.
- Nach dem fehlgeschlagenen Start-Retest sind keine Listener auf den verwalteten
  Ports 10001/64549 vorhanden; zwei zugehÃ¶rige `pg_ctl`-Hilfsprozesse konnten
  aus dieser Sitzung wegen Zugriffsschutz nicht beendet werden. Sie wurden
  nicht als PostgreSQL- oder Fremdprozesse behandelt und nicht per ACL- oder
  Sandbox-Umgehung bereinigt.
- `scripts/auftrag-14-16-start.ps1`, Funktion `Start-ExistingLocalPostgres`:
  den `pg_ctl`-Start von einem direkten Konsolenaufruf auf einen versteckten,
  Ã¼berwachten und korrekt quotierten `Start-Process`-Controller umgestellt.
  Anlass war der im Log nachgewiesene Control-Event `0xC000013A`; der Controller
  wird nach Readiness/Exitcode geprÃ¼ft und bleibt auf das verifizierte lokale
  Datenverzeichnis begrenzt. Die lokale Restricted-Token-Umgebung blockierte
  die erneute AusfÃ¼hrung mit `pg_ctl` Exit 3; deshalb wird die Ã„nderung nicht
  als praktisch bestÃ¤tigt ausgegeben.
- `scripts/test-auftrag-14-16-start.mjs`: VertragsprÃ¼fung an die entkoppelte
  Windows-PowerShell-5.1-Startlogik angepasst; Parser- und Entry-Point-Test
  PASS.
- Bestehende Gesamtstatus-, QualitÃ¤ts-, Integrations- und Funktionsmatrix um
  den konsolidierten 66â€“80-Nachtrag ergÃ¤nzt.
- Dieser Bericht wird in das vorhandene lokale Freigabepaket aufgenommen.
- Keine Provider-, Datenbank- oder Git-Remote-Ã„nderung.

### Nachtrag: Arbeitspaket 1/2 â€“ Ã¶ffentliche IntegritÃ¤t und Integrationsstatus

- `scripts/test-html-integrity.mjs` prÃ¼ft jetzt zusÃ¤tzlich seitenÃ¼bergreifende
  lokale HTML-Links und Hash-Ziele sowie lokale CSS-, JavaScript-, Bild-,
  Video- und Audio-Ressourcen. Query- und Hash-Anteile werden normalisiert;
  externe URLs, API-Pfade und dynamische Laufzeitinhalte bleiben getrennt.
  Der Test lief mit 60 Seiten, 1.088 lokalen Seitenlinks und 1.603 lokalen
  Ressourcen erfolgreich durch.
- `pages/merch.html` enthÃ¤lt keine veralteten `#about-me`-Ziele mehr. Die
  fehlenden Runtime-Ressourcen von `games/runtime.html` und
  `widgets/follower-goal.html` wurden auf vorhandene bzw. ehrliche aktuelle
  Runtime-VertrÃ¤ge korrigiert. Der Ã¶ffentliche Game Runtime zeigt ohne
  verifizierten Backend-State ausdrÃ¼cklich keinen erfundenen Live-Inhalt.
- `assets/js/cfs-home-tiktok.js`, Funktion `init`: TikTok-Videoabfrage hat
  jetzt ein 5-Sekunden-Abbruchsignal und lÃ¶scht den Timer zuverlÃ¤ssig. Die
  vorhandene leere/Fehler-Fallbackdarstellung bleibt aktiv; Erfolg, leerer
  Bestand, ungÃ¼ltige URLs, Netzwerkfehler und Timeout sind in
  `scripts/test-public-home.mjs` abgedeckt.
- `assets/js/page-integrations.js`: fehlende DOM-Referenzen fÃ¼r TikTok und OBS
  ergÃ¤nzt; Twitch, TikTok, YouTube, Instagram, Facebook und
  IntegrationsfÃ¤higkeiten starten ihre Statusabfragen unabhÃ¤ngig mit
  begrenztem 8-Sekunden-Timeout. PlayStation- und Discord-Anzeigenamen bleiben
  korrekt abgebildet; Discord-OAuth wurde nicht hinzugefÃ¼gt.
- `scripts/test-provider-capabilities.mjs` und die vollstÃ¤ndige
  `npm.cmd run check`-Regression liefen erfolgreich. ZusÃ¤tzlich bestanden
  `node --check` fÃ¼r die geÃ¤nderten JavaScript-Dateien und `git diff --check`.
  Diese Nachweise sind lokale Vertrags-/RegressionsprÃ¼fungen und ersetzen
  nicht die weiterhin blockierte persÃ¶nliche PostgreSQL-/Website-Laufzeit.

### Nachtrag: Arbeitspakete 3â€“5 â€“ Admin, Creator-Projekte und Medienbibliothek

- `server.js`, Route `/api/admin/control-center/summary`: die bisherige
  DreifachzÃ¤hlung wurde durch account-, Projekt-, Website-, Shop- und
  Asset-Projektionen ersetzt. Nicht vorhandene optionale Tabellen werden als
  unbekannt (`null`) ausgegeben; die Admin-OberflÃ¤che stellt daraus keine
  erfundenen Nullen her. `/api/admin/accounts` meldet bei fehlender lokaler
  Datenbank kontrolliert `DATABASE_NOT_CONFIGURED`.
- `assets/js/admin-control-center-v181.js`, `assets/js/admin-creators.js` und
  `assets/js/page-admin-v197.js`: fehlende Werte bleiben als `â€“` sichtbar;
  Assets werden ehrlich als accountgebundener Gesamtbestand bezeichnet, weil
  `creator_assets` keinen Rechte-/Freigabestatus speichert. Bestehende
  Elevation-, Session- und Admin-Mutationsschutzpfade wurden nicht gelockert.
- `src/assets.js` und `server.js`: Video-Uploads verwenden die vorhandene
  SignaturprÃ¼fung und accountgebundene Speicherpfade. PATCH-Kategorisierung
  und DELETE sind jetzt an den tatsÃ¤chlichen Asset-Routen verdrahtet. Die
  LÃ¶schung prÃ¼ft aktive Creator-Projekt- und optionale Website-Medienreferenzen
  und entfernt physische Dateien nur Ã¼ber den bestehenden fail-closed Cleanup.
  Keine Migration und kein neues Datenmodell wurde angelegt.
- `pages/widget-studio.html`, `assets/js/cfs-asset-download.js` und
  `assets/css/cfs-asset-download.css`: die bestehende Medienbibliothek hat
  jetzt einen sichtbaren Downloadpfad fÃ¼r das jeweils accountgebundene Asset;
  die URL wird erst nach einer authentifizierten Bibliotheksabfrage verwendet.
- `pages/dashboard.html`, `assets/js/cfs-project-overview.js` und
  `assets/css/cfs-project-overview.css`: zentrale, responsive Creator-
  ProjektÃ¼bersicht ergÃ¤nzt. Sie lÃ¤dt vorhandene Projekte, zeigt Art, Status,
  letzte Ã„nderung, nur tatsÃ¤chlich ableitbare Medien-/Exportwerte und Ã¶ffnet
  das zugehÃ¶rige vorhandene Werkzeug. Neue Projekte werden ausschlieÃŸlich
  Ã¼ber die bestehende `/api/creator/projects`-API gespeichert; Cut-/spezielle
  Stream-Projekte bleiben den vorhandenen Spezial-APIs vorbehalten.
- Neue fokussierte Nachweise `scripts/test-admin-control-center.mjs`,
  `scripts/test-creator-project-overview.mjs` und
  `scripts/test-creator-media-library.mjs`: PASS. ZusÃ¤tzlich bestanden die
  Admin-, Asset-, HTML- und vollstÃ¤ndige `npm.cmd run check`-Regression sowie
  die PowerShell-5.1-PrÃ¼fung. Das sind lokale Quell-/Vertrags- und
  Regressionsnachweise; die persÃ¶nliche Runtime-Abnahme bleibt wegen des
  Restricted-Token-/PostgreSQL-Blocks offen.

### Nachtrag: Arbeitspakete 6â€“8 â€“ Launcher, Native Renderer, Cut und Audio

- `launcher/src/native-renderer.js`: lokale FFmpeg-/FFprobe-Aufrufe bleiben
  ohne Shell-Interpolation, mit begrenzten Prozesszeiten, Abbruchpfad und
  Fortschrittsbeobachtung. Videoausgaben werden standardmÃ¤ÃŸig per FFprobe
  validiert, bevor ein Job als erfolgreich gelten darf. ZusÃ¤tzlich wurde ein
  lokaler Audioexport fÃ¼r WAV, MP3, M4A und OGG mit begrenzten Zeitgrenzen,
  Audio-StreamprÃ¼fung und sicherem AusgabeprÃ¤fix ergÃ¤nzt.
- `launcher/main.js`: der Exportjob wird vor dem nativen Aufruf als
  `processing` gemeldet und erst nach vorhandener, per FFprobe validierter
  Ausgabe als abgeschlossen gemeldet. Die Pfade kÃ¶nnen weiterhin Ã¼ber die
  vorhandenen lokalen `CFS_FFMPEG_PATH`-/`CFS_FFPROBE_PATH`-Variablen gesetzt
  werden; es wurde keine externe Installation vorgenommen.
- `pages/audio-studio.html` und `assets/js/audio-sample-studio-v32062.js`:
  die vorhandene lokale Samplebearbeitung bleibt erhalten. Ein erzeugtes WAV
  kann nach Anmeldung ausdrÃ¼cklich in die bestehende accountgebundene
  Creator-Medienbibliothek gespeichert werden. Es wurde kein Schema und kein
  Live-Mixer hinzugefÃ¼gt.
- Die tatsÃ¤chlich gefundenen nativen Werkzeuge unter
  `C:\Users\cstau\Desktop\CFS_Zockt HUD Studio\resources\video-studio\bin\ffmpeg\`
  wurden fÃ¼r synthetische lokale Abnahmedateien wiederverwendet. Der Video-
  E2E-Test erzeugte zwei validierte H.264/AAC-Ausgaben mit 1080x1920 und
  1,520 Sekunden. Der Audio-E2E-Test erzeugte einen validierten MP3-Trim von
  1,000 Sekunden, 25.388 Bytes, SHA-256
  `dfc37540afef4801fb08b6969c008e13aa152d513c1d292e756ea83a41d45aca`.
- `launcher/test/native-renderer.test.mjs`, die Launcher-Vertragstests und
  `launcher`-Regression: PASS, 22/22 Tests. Die Audio-BibliotheksprÃ¼fung und
  die JavaScript-SyntaxprÃ¼fungen: PASS. Die bestehenden Cut-Studio-
  Projekt-, Timeline-, Job- und MedienvertrÃ¤ge blieben PASS; ein vollstÃ¤ndiger
  authentifizierter Website-/PostgreSQL-/Launcher-End-to-End-Lauf war wegen
  des bekannten Restricted-Token-/lokalen Datenbankblocks nicht mÃ¶glich.
- Damit sind die Pakete 6â€“8 technisch weiter abgesichert, aber nicht als
  vollstÃ¤ndige persÃ¶nliche Abnahme abgeschlossen: die Launcher-GerÃ¤teprÃ¼fung,
  der echte Cut-Job Ã¼ber Website und Launcher sowie dauerhafte Audio-
  Projektwiederaufnahme und direkte Cut-Studio-AudioÃ¼bergabe bleiben offen.
  Migration 026 sowie die noch nicht freigegebenen Migrationen 037â€“039
  bleiben unverÃ¤ndert Produktionsfreigabeblocker.

### Nachtrag: Arbeitspakete 9â€“12 â€“ Widget, Scene, Stream Maker, Stream Studio und Builder

- Die vorhandenen integrierten Widget-/Scene-Studios, signierten Ã¶ffentlichen
  Ausgaben, Renderer, Stream-Maker-Bundles, Stream-Studio-ZustÃ¤nde und
  Universal-Builder-Bundles wurden weiterverwendet. Es wurde keine zweite
  Widget-Architektur und kein separates Hosting verÃ¤ndert.
- Die vorhandenen Schutzgrenzen bleiben wirksam: EntwÃ¼rfe sind privat,
  verÃ¶ffentlichte Ausgaben nutzen signierte URLs, Token werden nicht in
  Ã¶ffentlichen Projektdaten ausgegeben, OBS bleibt read-only und echte
  Plattform-/LIVE-ZustÃ¤nde werden nicht behauptet.
- `src/modules.js`: Audio-Projekte speichern jetzt zusÃ¤tzlich eine validierte
  Editierbeschreibung (`sample`) mit Dauer, Auswahlgrenzen, Fades, Pegel,
  Peak-Limit und optionaler eigener Asset-ID. Die bestehende Audio-Preset-
  Revision und Optimistic-Concurrency-PrÃ¼fung bleibt erhalten; keine Migration
  wurde angelegt.
- `assets/js/audio-sample-studio-v32062.js` und
  `pages/audio-studio.html`: gespeicherte WAV-Assets und die Editierauswahl
  kÃ¶nnen nach einem Neustart wieder geladen werden. Der explizite Ãœbergang
  nach Cut Studio wird erst nach einer accountgebundenen Bibliotheksspeicherung
  freigegeben; ein Konflikt der Projektversion wird einmalig neu gelesen und
  sicher erneut versucht.
- `assets/js/cfs-cut-audio-library.js` und `pages/cut-studio.html`: Cut Studio
  bietet fÃ¼r Musik und Voiceover eine Auswahl aus derselben geschÃ¼tzten
  Creator-Medienbibliothek. Die ausgewÃ¤hlte Asset-URL wird erst durch das
  normale Speichern in der bestehenden Projektstruktur referenziert; dadurch
  greifen die vorhandenen Eigentums- und LÃ¶schschutzprÃ¼fungen. Der URL-Parameter
  `audio_asset` dient nur der vorbereiteten Auswahl und speichert nicht
  automatisch.
- TatsÃ¤chliche Vertragsnachweise: Widget-Element- und Scene-Validierung,
  Widget-Publishing, Widget-/Scene-Renderer, Ã¶ffentliche Ausgaben, Stream
  Maker, signierte Maker-Ausgabe, Stream Studio, Universal Builder, Cut Studio
  und Audio-Cut-Handoff: PASS. Root-Regression und JavaScript-PrÃ¼fungen:
  PASS. HTML-IntegritÃ¤t: 60 Seiten, 2.432 IDs, 1.089 lokale Seitenlinks und
  1.608 lokale Ressourcen.
- Die Arbeitspakete 9â€“12 bleiben fÃ¼r die persÃ¶nliche Browser-/OBS-Abnahme
  offen. Nicht nachgewiesen sind ein authentifizierter Studio-End-to-End-Lauf,
  produktive OBS-Schreibaktionen, echte Plattformverbindungen, ein echter
  Launcher-Export aus Cut Studio und ein bestÃ¤tigter LIVE-Status. Diese Grenzen
  sind keine Erfolgsbehauptung und wurden nicht durch Vertragstests ersetzt.

### Nachtrag: Arbeitspakete 13â€“14 â€“ OBS-Read-only, Game-Runtime und Providergrenzen

- `launcher/src/obs-readonly-controller.js` und die bestehende Launcher-Suite wurden
  erneut geprÃ¼ft. Die lokale OBS-URL wird validiert, Auth-Challenges werden
  verarbeitet, Version/Szenen/aktuelle Szene/Inputs/Browserquellen werden gelesen,
  Timeouts und Disconnects werden begrenzt behandelt, ein begrenzter manueller
  Reconnect ist verfÃ¼gbar und PasswÃ¶rter werden aus Diagnosen entfernt.
  Nicht-Leseanforderungen bleiben technisch abgewiesen.
- `src/games.js`: Die vorhandene `creator_game_state`-JSONB-Runtime unterstÃ¼tzt
  jetzt zusÃ¤tzlich Teilnehmer, Ranglisten, begrenzte Trefferhistorie,
  Event-Deduplizierung, Pause/Fortsetzen, nÃ¤chste Runde sowie explizite
  Test-Event-Aktionen. Die vorhandenen Konfigurationen und Tabellen bleiben
  erhalten; es wurde keine Migration angelegt.
- `src/twitch-eventsub-ingestion.js`: Verifizierte offizielle Twitch-Events
  (`channel.follow`, `channel.chat.message`, `channel.subscribe` und
  `channel.cheer`) werden nach der bestehenden eindeutigen EventSub-LedgerprÃ¼fung
  accountgebunden an die Game-Regeln weitergeleitet. Bereits verarbeitete
  Event-IDs werden nicht erneut gewertet. Nicht unterstÃ¼tzte oder nicht
  verifizierte Eventtypen werden nicht kÃ¼nstlich ergÃ¤nzt.
- `server.js`, `assets/js/games.js`, `games/runtime.html` und
  `assets/js/cfs-game-runtime.js` stellen einen widerrufbaren, zufÃ¤lligen
  Bearer-Output bereit. Der Token wird nur gehasht in der bestehenden JSONB-
  Runtime gespeichert; die Ã¶ffentliche Projektion enthÃ¤lt nur Titel, Teams,
  Punkte, Rangliste und begrenzte Treffer-Metadaten. Account-IDs, Event-IDs,
  Token-Hashes und Providerdaten werden nicht ausgegeben. Aktivierung und
  Widerruf bleiben ausdrÃ¼ckliche Creator-Aktionen.
- `scripts/test-game-runtime-events.mjs`: Reale Regelprojektion im isolierten
  Funktionspfad, Teilnehmer-/Ranglistenwerte, Runden-/Deduplizierungslogik und
  Twitch-Event-Mapping sowie Ã¶ffentliche Projektion ohne Token-/Account-Leak:
  PASS. EventSub-Ingestion, Launcher-Adapter und OBS-Read-only-Tests: PASS.
  Die Provider-Module bleiben read-only bzw. opt-in;
  keine OAuth-Zustimmung, externe Provider-VerÃ¶ffentlichung, OBS-Schreibaktion
  oder LIVE-Verbindung wurde ausgelÃ¶st.
- Instagram- und YouTube-Implementierungen waren bereits vorhanden und wurden
  durch die bestehenden Scope-, Token-, OAuth-, Read-Model-, Cache- und
  IntegrationsvertrÃ¤ge erneut in der Root-Regression bestÃ¤tigt. Es wurde kein
  erfundener Providerpfad ergÃ¤nzt.
- Der vorhandene Lighthouse-Normalbenutzerlauf wurde tatsÃ¤chlich gestartet;
  Ergebnis: `BLOCKED`, weil `http://127.0.0.1:10001/api/ready` in der aktuellen
  Umgebung keine erreichbare Datenbank-Readiness lieferte. Daher wurden keine
  Lighthouse-, LCP- oder CLS-Messwerte als neue Ergebnisse ausgegeben.

### Nachtrag: praktische Laufzeit- und AbnahmeprÃ¼fung â€“ 08.12.2026

- Gegen die bereits laufende normale Windows-Instanz wurden tatsÃ¤chlich
  `GET /api/health`, `GET /api/ready`, `GET /` und `/api/public/status` geprÃ¼ft:
  HTTP 200, `healthy`, `ready`, `database.connected=true`, verwalteter
  Website-Prozess PID 18508 weiterhin erreichbar und antwortend. Die Logs
  bestÃ¤tigen PostgreSQL 18.6 sowie den unverÃ¤nderten Ledgerstand 001â€“036.
- `npm.cmd run test:browser-quality` wurde gegen diese laufende Instanz
  ausgefÃ¼hrt: Startseite, Anmeldung und Passwort-Wiederherstellung jeweils
  Desktop/Mobile HTTP 200, kein horizontaler Ãœberlauf, axe-core 0 VerstÃ¶ÃŸe.
  Der Test bleibt auf Ã¶ffentliche Seiten begrenzt und ist kein persÃ¶nlicher
  Login-/MFA-Nachweis.
- `test-website-studio-existing-pg.mjs` lief mit einer temporÃ¤ren lokalen
  PostgreSQL-Datenbank und den EntwÃ¼rfen vollstÃ¤ndig durch: Website Studio
  bestehende Seite, Textrevision, Desktop/Mobile-Vorschau, Hintergrund,
  Abschnitte, globale Gestaltung, Navigation, Header/Footer, Vorlagen,
  Komponenten, Medienupload/-ersatz, Neustart-Wiederaufnahme und beide Shops
  mit Kategorien, Varianten, Beschreibungen und Bildern: PASS. Commerce und
  Billing blieben deaktiviert; die temporÃ¤re Datenbank wurde entfernt.
- Native Video-/Audioabnahme mit den vorhandenen lokalen FFmpeg-/FFprobe-
  BinÃ¤rdateien: zwei H.264/AAC-Videoausgaben 1080x1920 mit je 1,52 s sowie
  MP3-Ausgabe 1,00 s, 25.388 Bytes, SHA-256
  `dfc37540afef4801fb08b6969c008e13aa152d513c1d292e756ea83a41d45aca`: PASS.
  Die temporÃ¤ren Ausgabedateien wurden durch die Tests bereinigt.
- Der synthetische breite Auth-/Admin-Browserlauf wurde zunÃ¤chst gegen eine
  isolierte 001â€“036-Datenbank mit den drei EntwÃ¼rfen gestartet und scheiterte
  im alten manuellen Edge-CDP-Adapter bei `Page.enable` nach 15 Sekunden.
  Dieser historische Edge-CDP-Lauf bleibt BLOCKED; er wird nicht als
  Funktions-PASS gewertet.
- Lighthouse wurde nach hergestellter Readiness erneut gestartet, scheiterte
  konkret am Chromium-WebSocket-Endpunkt (`/json/version`, Fetch failed).
  Deshalb bleiben Desktop-/Mobile-Scores, LCP und CLS ungemessen.
- Der konfigurierte lokale Integrationsstatus wurde ohne Secrets gelesen:
  Twitch ist konfiguriert; EventSub-Ingestion, TikTok, YouTube, Instagram,
  Discord, Facebook, Launcher, OBS, E-Mail, PayPal und PlayStation sind im
  persÃ¶nlichen Lauf nicht konfiguriert bzw. nicht verbunden. Der Uploadpfad
  ist lokal, ein dauerhafter Mount ist nicht bestÃ¤tigt. Diese ZustÃ¤nde wurden
  weder durch erfundene Zugangsdaten noch durch externe Aktionen verÃ¤ndert.

### Nachtrag: native Browserabnahme und verbleibende Mess-/Integrationspunkte â€“ 08.12.2026

- `scripts/test-authenticated-browser.mjs` verwendet standardmÃ¤ÃŸig einen
  nativen Playwright-Kontext mit eigenem temporÃ¤rem Profil. Der manuelle Edge-
  CDP-Pfad bleibt nur Ã¼ber `CFS_BROWSER_ENGINE=edge-cdp` als Diagnosepfad
  auswÃ¤hlbar. Es werden weder bestehende Browserprofile verwendet noch
  Sandbox-/ACL-Umgehungsflags gesetzt.
- Der persÃ¶nlich ausfÃ¼hrbare Einstieg
  `scripts/test-authenticated-browser-normal-user.ps1` akzeptiert nur die
  lokale Zielinstanz `127.0.0.1:64549/postgres`, Ã¼bernimmt bei fehlender
  Prozessvariable die vorhandene lokale Passwortdatei ohne Ausgabe des
  Geheimnisses, setzt die ausdrÃ¼ckliche Testfreigabe und erstellt/verwirft
  nur eine isolierte Testdatenbank. ZusÃ¤tzlich stehen die npm-Einstiege
  `npm.cmd run test:browser-auth-normal-user` und
  `npm.cmd run measure:lighthouse-normal-user` bereit.
- Browserdiagnose: Playwright `1.65.2`, gebundeltes Chromium
  `159.0.8154.6` unter dem Playwright-Cache, Microsoft Edge
  `158.0.4370.61`. Ein neu gestartetes Edge-Testprofil stellte
  `http://127.0.0.1:<temporÃ¤rer-Port>/json/version` mit Protokoll 1.3 und
  `webSocketDebuggerUrl` bereit. Der konkrete Fehler liegt damit nicht bei
  der Loopback-Erreichbarkeit, sondern im alten `Page.enable`-Handshake;
  native Playwright ist der nachgewiesene funktionierende Pfad.
- Der native Lauf wurde tatsÃ¤chlich mit einer isolierten Datenbank und
  Migrationen 001â€“036 plus den drei Additiv-EntwÃ¼rfen ausgefÃ¼hrt:
  54 Seiten Ã— 4 Viewports Ã— 2 synthetische Konten = 432 Ergebnisse,
  `error_records=0`, `accessibility_errors=0`,
  `layout_overflow_records=0`. Website Studio und Shops blieben PASS.
  ZusÃ¤tzlich PASS: Audio-Preset speichern/erneut laden, Audio-zu-Cut-
  Projekt/Clip-Handoff und Persistenz, Widget speichern/verÃ¶ffentlichen,
  Scene speichern/verÃ¶ffentlichen, Stream-Maker-Bundle speichern,
  Universal-Builder-Bundle speichern sowie Game-Ausgabe aktivieren,
  anonym abrufen und widerrufen. Alle diese Daten entstanden und vergingen
  nur in der isolierten Testdatenbank; Provider-VerÃ¶ffentlichung, Commerce
  und Billing blieben deaktiviert.
- Die MP3-PrÃ¼fsumme wurde erneut direkt aus der erzeugten Datei gelesen:
  25.388 Bytes, 1,000 s, Codec `mp3`, SHA-256
  `dfc37540afef4801fb08b6969c008e13aa152d513c1d292e756ea83a41d45aca`.
- Lighthouse wurde nach Readiness erneut Ã¼ber den vorbereiteten normalen
  PowerShell-Einstieg gestartet. Das Ergebnis ist weiterhin konkret
  `BLOCKED`: Chromium/Lighthouse konnte den lokalen DevTools-WebSocket unter
  `/json/version` im aktuellen Restricted-Token-Kontext nicht erreichen.
  Es wurden keine Desktop-/Mobile-Scores, LCP- oder CLS-Werte erfunden;
  Performanceziele bleiben ungemessen und damit offen.
- Medienablage: der aktive Adapter ist weiterhin lokale Ablage; der
  Integrationsstatus bestÃ¤tigt keinen persistenten Mount. Ein Neustart-/
  Deployment-Erhalt von Dateien ist deshalb nicht als PASS behauptet.
  Render bleibt als Hosting vorgesehen, Neon als PostgreSQL; eine kosten-
  pflichtige oder externe SpeicherÃ¤nderung wurde nicht vorgenommen.

### Nachtrag: korrigierter 30-Minuten-StabilitÃ¤tslauf und lokales Backup â€“ 08.12.2026

- Der erste 30-Minuten-Lauf war diagnostisch verwertbar fÃ¼r HTTP/DB, aber nicht
  fÃ¼r den Website-Prozess: die lokalisierte Windows-Ausgabe verwendete
  `ABHÃ–REN` statt `LISTENING`, wodurch die PID-Erkennung als `Idle` endete.
  Dieser Lauf wird nicht als vollstÃ¤ndige Prozessabnahme gewertet.
- Korrektur in `scripts/test-local-30m-stability.mjs` und
  `scripts/test-local-30m-stability-normal-user.ps1`: ungÃ¼ltige PIDs werden
  nicht mehr als PID 0 gelesen; die `netstat`-Erkennung ist unabhÃ¤ngig von der
  lokalisierten Statusbezeichnung und Ã¼bergibt die tatsÃ¤chliche Website-PID.
- Der korrigierte Lauf gegen die bereits laufende Website
  `http://127.0.0.1:10001` war tatsÃ¤chlich PASS: 30,00 Minuten, 360
  Iterationen, 3.600 Requests, Fehlerquote 0, Median 21,87 ms, P95
  116,38 ms, `process_monitoring=PASS`, Website PID 18508 als `node`,
  Handle-Delta 0, RSS-Delta +9.302.016 Bytes, maximale DB-Verbindungen 6,
  Pool-Warteschlange 0, 2 native FFmpeg-PublisherlÃ¤ufe und 29 isolierte
  Multistream-LÃ¤ufe. PostgreSQL PID 17084 blieb 18.6/ready; die Website
  wurde nicht beendet. Nach Abschluss und Bereinigung blieb `/api/ready`
  weiterhin erfolgreich.
- Der lokale Backup-Lauf gegen `127.0.0.1:64549/postgres` prÃ¼fte die Quelle
  read-only und erstellte ein PostgreSQL-Custom-Backup mit 152.096 Bytes und
  SHA-256 `BD5CA98BE73A63CC93E50D10D630F7009E0CE07A957DD52948C72D3DD8A295A2`.
  Quelle, Daten und Ledger blieben unverÃ¤ndert; der lokale Uploadbestand war
  leer, daher wurde kein Medienarchiv erzeugt.
- Der isolierte Restore ist nicht als PASS auszugeben: `RESTORE_INITDB` wurde
  durch den Windows-Restricted-Token-Fehler `could not create restricted
  token (error code 87)` blockiert. Das vorhandene PowerShell-Skript bleibt
  der normale Benutzerpfad; keine Sandbox-, ACL- oder Administratorumgehung
  wurde vorgenommen. Render-Dump und persÃ¶nliche Zugangsdaten stehen weiterhin
  aus.

### Verbleibende persÃ¶nliche Einstellungen je Integration

| Integration | Fehlende Einstellung / Ort | PersÃ¶nliche Freigabe | Erfolgsnachweis |
|---|---|---|---|
| Launcher | GerÃ¤t im Launcher-/GerÃ¤tebereich registrieren; lokaler Endpoint | GerÃ¤te- und LAN-Freigabe | GerÃ¤t online, Heartbeat und Read-only-Status |
| Native Renderer | Portable FFmpeg/FFprobe-Pfade im lokalen Setup; keine festen Produktionspfade | Lokale PfadbestÃ¤tigung | verifizierte H.264/AAC- und MP3-Ausgabe |
| OBS | `OBS_WEBSOCKET_URL`/lokaler Read-only-Handshake im Setup | OBS Read-only-Freigabe; keine Schreibaktionen | Version/Szenen/Quellen lesbar |
| Twitch/EventSub | Client-/Webhook-Konfiguration im Plattformassistenten | OAuth und EventSub-Scopes | Verbindung plus signiertes EventSub-Ereignis |
| PlayStation | Provider-/Client-Konfiguration im Launcher/Plattformassistenten | gesonderte Konto-/LAN-Freigabe | read-only Profil-/Spielstatus |
| TikTok | Client-ID, Redirect-URL und Scopes im Plattformassistenten | OAuth-Freigabe | verbundener Kanalstatus ohne VerÃ¶ffentlichung |
| Instagram | App-/Redirect-Konfiguration im Plattformassistenten | OAuth-Freigabe | read-only Account-/Medienstatus |
| YouTube | OAuth-Client und Redirect-URL im Plattformassistenten | OAuth-Freigabe | Kanal-/Uploadstatus read-only |
| E-Mail | Mail-Provider, Absender und verifizierte Domain im lokalen/Provider-Setup | Provider- und Domainfreigabe | Testversand erst nach ausdrÃ¼cklicher Freigabe |
| PayPal | Sandbox Client-ID/Secret im Billing-Setup | Sandbox-Konto und ausdrÃ¼ckliche Zahlungsfreigabe | nur Sandbox-Order; produktive Zahlungen bleiben gesperrt |
| Dauerhafte Medienablage | bestÃ¤tigter persistenter Mount/Object-Storage-Adapter im Render-Setup | Kosten-/Providerfreigabe | Datei nach Neustart und Deployment wieder lesbar |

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
  `ea54afe05243d6771eae95f726d429fcc2483f07`. Es wurde kein Deploy ausgelÃ¶st.
- Der Staging-Service besitzt die KonfigurationsschlÃ¼ssel
  `DATABASE_URL`, `DATABASE_SSL`, `NODE_ENV` und `ASSET_UPLOAD_ROOT`; Secretwerte
  wurden nicht gelesen oder protokolliert.
- Neon wurde read-only verifiziert: Projekt `divine-rain-75133547`, Branch
  `staging-isolated-test` (`br-plain-thunder-baw1h5fi`), Datenbank
  `cfs_zockt_render_import`, PostgreSQL 18, Zustand `ready`. Der Ledger enthÃ¤lt
  aktuell nur `001-025`; der lokale Startweg importiert bei gesetzter
  `DATABASE_URL` automatisch `scripts/migrate.js`. Deshalb bleiben Merge,
  Render-Deploy und jeder Schema-Write bis zur ausdrÃ¼cklichen KlÃ¤rung von
  Migration 026 und der fehlenden Zielstufen 027-036 gesperrt. Migrationen
  037-039 bleiben unregistriert und unangewendet.
- Der Arbeitsbaum wurde selektiv auf einem lokalen Branch
  `codex/integration-staging-20261208` vorbereitet: 111 geprÃ¼fte Pfade im
  Index, darunter Quellcode, Tests, Betriebs-Skripte und dieser zentrale
  Bericht. Browsercaptures, ZIPs, Backups, Dumps, Logs und private
  Laufzeitdaten blieben ausgeschlossen. Der Secret-/Privatdatei-Scan fand nur
  synthetische CI-/Testplatzhalter, keine echten Zugangsdaten.
- Die Root-Regression `npm.cmd run check` ist erneut PASS; PowerShell 5.1
  meldet 13 Skripte PASS. Der externe Sicherheitsstand liegt auÃŸerhalb des
  Repositories unter `%TEMP%\cfs-zockt-git-safety-20261208-111907`.

- Der erste GitHub-Workflow-Lauf war wegen zweier fehlender, im Arbeitsbaum
  bereits vorhandener Testreferenzen unvollstÃ¤ndig. Die referenzierte
  Schemafreigabe sowie der 037-039-Vorbereitungsstand und die erforderlichen
  gesperrten Operator-Gate-Dokumente wurden selektiv aufgenommen. Danach
  liefen alle fachlichen Schritte bis zum letzten Host-Schritt PASS.
- Der letzte CI-Fehler war ausschlieÃŸlich der Windows-Aufruf
  `powershell.exe` auf Ubuntu (`exit 127`). `package.json` verwendet nun den
  lokalen Wrapper `scripts/run-powershell-syntax-check.mjs`: unter Windows
  wird zuerst PowerShell 5.1 genutzt, unter Linux der vorhandene `pwsh`-Host;
  es werden keine Sandbox- oder Sicherheitsflags ergÃ¤nzt.

- Danach wurden zwei echte Linux-Testfixture-Fehler selektiv behoben:
  `launcher/test/native-renderer.test.mjs` und
  `launcher/test/adapter.test.mjs` verwenden nun hostplattformneutrale
  absolute Testpfade. Der lokale Launcher-Test bleibt `23/23 PASS`.
- Der veraltete Erwartungswert im Legacy-Dump/Restore-Rehearsal wurde auf die
  aktuelle vollstÃ¤ndige Kette `migrationFiles.length` korrigiert; der Test
  prÃ¼ft damit die isolierte Anwendung `022-036`, ohne die Legacy-Quelle zu
  verÃ¤ndern. Lokales Docker war nicht vorhanden; GitHub Actions Run `745`
  bestand den vollstÃ¤ndigen Workflow einschlieÃŸlich PostgreSQL-18-Dump,
  isoliertem Restore und Restore-Akzeptanz (`success`).
- Dieser Absatz beschreibt ausschlieÃŸlich den historischen Vorbereitungsstand
  vor der spÃ¤ter ausdrÃ¼cklich freigegebenen Staging-Anwendung. Der aktuelle
  Merge-, Schema- und Deploy-Nachweis folgt unmittelbar unten.

### Nachtrag: freigegebene Staging-Schemaanwendung und Online-Abnahme â€“ 08.12.2026

- PR `#126` wurde nach der selektiven Artefaktbereinigung mit dem erwarteten
  Head `4a13189ff9862c334291c2a667aa801821e5019b` in den ausdrÃ¼cklich
  freigegebenen Branch `security/staging-neon-tls-20261125` gemergt.
  Merge-Commit: `73737a243c1198eac3b6645f3d687c415a56596c`. Produktion,
  Produktionsbranch und nicht freigegebene externe Aktionen blieben unverÃ¤ndert.
- Die ursprÃ¼ngliche PR-DiffgrÃ¶ÃŸe von 1.100 Pfaden wurde vor dem Merge auf
  999 fachlich zugehÃ¶rige Pfade bereinigt. 99 Browser-Captures, ein generiertes
  SHA-Sidecar und ein historisches ZIP wurden nur aus dem Git-Index entfernt;
  lokale Dateien blieben erhalten. Secrets, Backups, Dumps und private
  Browserdaten wurden nicht aufgenommen.
- Ziel der einmaligen Schemaanwendung war ausschlieÃŸlich der Neon-Branch
  `staging-isolated-test` (`br-plain-thunder-baw1h5fi`), Datenbank
  `cfs_zockt_render_import`, PostgreSQL 18. Die bestehenden Ledger- und
  Migrationsdateien 001â€“025 stimmten vorab mit den committed Git-Blobs Ã¼berein.
  Migrationen 026â€“036 wurden einzeln und jeweils transaktional angewendet;
  Migrationen 037â€“039 wurden nicht registriert und nicht angewendet.
- Nachweis auf dem Staging-Branch: Ledger 36/36, 43 Anwendungstabellen,
  Checksummen 36/36 gegen die committed Migrationsblobs, `accounts=1`,
  `sessions=1`, Migration-026-Tabelle und Migration-036-Tabelle vorhanden,
  keine Migration-037-Tabelle. Es wurden keine Sitzungsdaten zusammengefÃ¼hrt
  oder Ã¼berschrieben.
- Ein Snapshot direkt auf dem Neon-Nicht-Root-Branch wurde vor dem Write
  angefordert, aber von Neon mit `not allowed to snapshot non-root branch`
  abgewiesen. Es wurde dadurch kein zusÃ¤tzlicher Branch erzeugt und kein
  bestehender Snapshot verÃ¤ndert. Der vorhandene Produktionssnapshot bleibt
  die separat bestÃ¤tigte Sicherungsreferenz.
- Der ausdrÃ¼cklich freigegebene Render-Staging-Deploy ist
  `dep-dcbusfdg1s2s73aqhbkg`, Commit `73737a243c1198eac3b6645f3d687c415a56596c`,
  Status `live`; `autoDeploy` blieb aus. Die Staging-URL ist
  `https://cfs-zockt-staging.onrender.com`.
- TatsÃ¤chliche Online-Smokes gegen diese URL: `/`, `/api/health`,
  `/api/ready` und `/api/public/status` jeweils HTTP 200; Readiness meldete
  `ok=true`, `database.connected=true`, `status=ready`. ZusÃ¤tzlich wurden
  59 Ã¶ffentliche Seiten-/Widget-/Game-Routen per HTTPS-GET geprÃ¼ft: 59/59
  HTTP 200, keine fehlerhaften Routen.
- Der schreibfreie anonyme Schutztest bestÃ¤tigte `/api/account/me` ohne
  Sitzung sowie 401 fÃ¼r Admin-Status, Admin-Ãœbersicht, Website-Studio-
  Workspace, Creator-Projekte, Planner, Analytics, Cut Studio, Widget Studio,
  Creator Shop, Stream Studio, Universal Builder und Creator-Module. Damit
  wurde keine Authentifizierung simuliert und keine Schreibaktion ausgelÃ¶st.
- CI-Lauf 747 fÃ¼r den bereinigten Head war erfolgreich. Der aktuelle
  Staging-Online-Nachweis ist damit von den frÃ¼heren lokalen/isolierten
  Vertragsnachweisen getrennt. Authentifizierte persÃ¶nliche Staging-Bedienung,
  Lighthouse-Scores, Render-Dump/Restore und produktive Freigaben bleiben offen.

### Nachtrag: Online-Design- und Lighthouse-Abnahme â€“ 08.12.2026

- Die verÃ¶ffentlichte Staging-Startseite wurde im Edge-Fenster tatsÃ¤chlich
  visuell geprÃ¼ft. Markenlogo, `cfs_zockt`-Wortmarke, Marineblau/Cyan,
  Hero-Bereich, Hauptnavigation, CTA-SchaltflÃ¤chen, Community-Karten und
  responsiv angelegte Creator-Einstiege waren sichtbar; ein neuer sichtbarer
  Designfehler oder horizontaler SeitenÃ¼berlauf wurde dabei nicht festgestellt.
- Creator Shop und Creator Suite wurden ebenfalls tatsÃ¤chlich geÃ¶ffnet. Der
  Shop zeigt ehrlich den leeren eigenen Katalog, deaktivierten Checkout und
  die fehlenden technischen Freigaben. Die Creator Suite zeigt den vorgesehenen
  Werkzeugpfad und verlangt fÃ¼r die Werkzeuge eine Anmeldung; keine Produkte,
  Preise oder VerÃ¶ffentlichungen wurden erzeugt.
- Website Studio ist online erreichbar, meldet aber sichtbar
  `WEBSITE_STUDIO_SCHEMA_REQUIRED`; Seitenliste und bestehende Seiten bleiben
  deshalb leer, mutierende SteuerflÃ¤chen sind deaktiviert. Das ist kein
  behobener Designfehler, sondern der erwartete Produktionsschutz fÃ¼r die noch
  nicht registrierten Migrationen 037â€“039. Es wurde keine Migration ohne
  Freigabe angewendet.
- Eine echte Lighthouse-Messung gegen
  `https://cfs-zockt-staging.onrender.com/` mit dem vorhandenen Chromium ergab:
  Desktop Performance `84`, Accessibility `100`, Best Practices `100`, SEO
  `100`, LCP `2.258 s`, CLS `0`; Mobile Performance `98`, Accessibility `100`,
  Best Practices `100`, SEO `100`, LCP `2.243 s`, CLS `0`. Eine zweite konkrete
  Desktop-Ursachenmessung lag beim LCP bei `2.779 s`; die Schwankung wurde als
  echte Laufzeitvarianz dokumentiert, nicht geglÃ¤ttet.
- Die Ursachenmessung wies 44 Requests und 378.420 Bytes Transfer aus.
  `styles.css` beanspruchte 217.971 Bytes RohgrÃ¶ÃŸe/45.581 Bytes Transfer;
  Lighthouse meldete hierfÃ¼r rund 43 KiB mÃ¶gliches ungenutztes CSS. Das
  Hero-Hintergrundbild lag bei 100.734 Bytes RohgrÃ¶ÃŸe/100.979 Bytes Transfer
  und war bereits per Preload priorisiert. Es wurde keine unsichere CSS-
  Abspaltung oder visuelle Regression direkt auf Staging vorgenommen.
- Der native Browserzugriff des Computer-Use-Hosts war zunÃ¤chst nicht
  verfÃ¼gbar; die tatsÃ¤chliche Edge-Abnahme der Ã¶ffentlichen Seiten und die
  Lighthouse-Messung Ã¼ber das vorhandene Chromium waren dennoch mÃ¶glich.
  Eine authentifizierte Online-Abnahme mit Testkonten wurde nicht simuliert,
  da keine ausdrÃ¼cklich bereitgestellten Staging-TestzugÃ¤nge vorlagen.

## 9. Einmalige persÃ¶nliche Restaufgaben in PrioritÃ¤tsreihenfolge

1. **Sofort Render sichern:** Im Render-Dashboard `cfs-zockt-db` bestÃ¤tigen,
   Host/Port/DB/User ablesen, auÃŸerhalb des Repositories einen geschÃ¼tzten
   Ordner wÃ¤hlen und `scripts/export-render-postgres-safe.ps1` mit
   `-ConfirmTarget cfs-zockt-db` ausfÃ¼hren. Passwort nur interaktiv eingeben.
2. **Lokale Runtime:** Der korrigierte Normalbenutzer-Einstieg
   `scripts/test-local-30m-stability-normal-user.ps1` ist mit der bereits
   laufenden Website auszufÃ¼hren, wenn ein persÃ¶nlicher Wiederholungsnachweis
   gewÃ¼nscht ist; der korrigierte 30-Minuten-Lauf ist technisch PASS.
3. **Lokale Datenbank:** Das Backup gegen `127.0.0.1:64549/postgres` ist PASS
   und die Quelle blieb unverÃ¤ndert. Der isolierte Restore muss in einer
   normalen Benutzerumgebung erneut ausgefÃ¼hrt werden, weil `initdb` hier am
   Restricted-Token-Fehler 87 blockiert wurde; keine fremden Prozesse beenden.
4. **Studio/Shop:** Website Studio, Creator Shop und Merch Shop selbst Ã¶ffnen,
   bearbeiten, speichern, lokal Ã¼bernehmen und wiederherstellen. Keine Preise
   oder Produkte verÃ¶ffentlichen.
5. **Provider:** Twitch, YouTube, TikTok, Instagram, Discord und PlayStation
   nur mit eigener Freigabe und minimalen Scopes verbinden; OAuth-Zustimmungen
   und VerÃ¶ffentlichungen nicht automatisieren.
6. **Launcher/OBS/iPhone:** Launcher-GerÃ¤t prÃ¼fen, OBS-read-only-Handshake
   durchfÃ¼hren und iPhone/Safari erst nach gesonderter LAN-Freigabe testen.
7. **Schemafreigabe:** Migration 026 zuerst klÃ¤ren; 037â€“039 nur nach expliziter
   Einzelgenehmigung registrieren/anwenden.

## 10. Freigabepaket und Rollback

Das vorhandene Paket wird nach Aufnahme dieses Berichts durch den bestehenden
Generator neu erzeugt. Dateiliste, Dateihashes, ZIP-GrÃ¶ÃŸe und ZIP-SHA-256
stehen im benachbarten `.sha256`-Sidecar; dieses Sidecar ist die maÃŸgebliche
nicht-zirkulÃ¤re Quelle fÃ¼r die PaketprÃ¼fsumme. Der Bericht selbst enthÃ¤lt
bewusst keine sich selbst referenzierende ZIP-PrÃ¼fsumme.

Rollback: Nur die lokalen ArbeitsbaumÃ¤nderungen dieses Schritts gezielt
zurÃ¼cknehmen, ohne `git reset --hard` oder pauschales Checkout. Externe
Ressourcen bleiben unverÃ¤ndert; bei fehlerhaftem Export wird ausschlieÃŸlich
der konkrete Exportvorgang klassifiziert und abgebrochen.

## 11. Schlussurteil

**BLOCKED** bleibt der einzig zulÃ¤ssige Gesamtstatus. BrowserqualitÃ¤t, der
native isolierte Auth-/Admin-/Creator-Flow, Website Studio, beide Shops, die
kontrollierte lokale Readiness und der korrigierte 30-Minuten-StabilitÃ¤tslauf
sind tatsÃ¤chlich bestanden. Der historische Edge-CDP-Handshake ist als
Diagnosefehler dokumentiert und wird durch den nachgewiesenen nativen
Playwright-Pfad umgangen, ohne Sandbox- oder ACL-Umgehung. Offen bleiben der
zeitkritische Render-Export, der isolierte Restore in der normalen
Benutzerumgebung, die echte Provider-/GerÃ¤teabnahme, der
Lighthouse-Normalbenutzerlauf mit echten Scores, Migration 026 sowie die nicht
freigegebenen Migrationen 037â€“039. Eine VerÃ¶ffentlichung oder
Produktionsfreigabe wÃ¤re mit dem aktuellen Nachweisstand nicht zulÃ¤ssig.
### Nachtrag: Online-Designkorrektur und Website-Studio-Fertigstellung - 08.12.2026

Die aktuelle Korrektur betrifft ausschliesslich sichtbare Studio-/Guide-Oberflaechen und den sicheren Umgang mit dem weiterhin fehlenden Additivschema. Interne API-, Datenbank- und Migrationsschluessel blieben unveraendert.

- `pages/website-studio.html`: sichtbare Admin-Markenbezeichnung auf `cfs_zockt` vereinheitlicht, `PROPERTIES` in `EIGENSCHAFTEN` und `Brand & Layout` in `Design & Marke` umbenannt; Design, Navigation, Medien und Status sind als klare Bereiche verlinkt.
- `assets/js/website-studio.js`: interne Komponentenschluessel bleiben erhalten, erhalten aber deutsche sichtbare Bezeichnungen und gruppierte Kataloge. `setEditorAvailability` sperrt mutierende Studiofelder, solange das Schema nicht verfuegbar ist. `userFacingError` uebersetzt `WEBSITE_STUDIO_SCHEMA_REQUIRED` in einen verstaendlichen Freigabehinweis; kein erfolgreicher Speichervorgang wird vorgetaeuscht.
- `assets/css/website-studio.css`: die bisherige Katalog-Ausblendung unter 1050 px wird gezielt aufgehoben; Seitenliste, Vorschau und Eigenschaften werden responsiv getrennt, die Vorschau vergroessert und der Katalog auch auf Tablet und Smartphone gruppiert sichtbar gehalten. Bei geoeffnetem Guide wird zusaetzlicher Arbeitsraum reserviert.
- `assets/js/cfs-ui-v18.js`, `assets/js/cfs-guide-v5.js`, `assets/js/cfs-help-v6.js`, `pages/settings.html`, `pages/cfs-ai.html`: sichtbare `CFS Guide`-Beschriftungen auf `cfs_zockt Guide` vereinheitlicht; technische IDs und Dateinamen blieben unveraendert. Der geoeffnete Guide setzt nur eine lokale Layoutklasse.

Nachweis: `node --check` fuer die vier geaenderten JavaScript-Dateien und `npm.cmd run check` vollstaendig PASS. Die Regression meldete weiterhin Website-Studio-Vertrag PASS, Additiv-Migrationsschutz PASS, HTML-Integritaet PASS, Responsive-Vertrag PASS und PowerShell-5.1-Pruefung PASS (13 Skripte). Migrationen 037-039 wurden nicht registriert oder angewendet; die separate Entscheidungsunterlage bleibt `docs/operations/MIGRATION_037_039_FREIGABEPLAN.md`. Der Online-Staging-Nachweis kann erst nach kontrollierter Uebernahme/Deployment dieser lokalen Aenderungen aktualisiert werden. Der Gesamtstatus bleibt BLOCKED.
### Nachtrag: PR #127 Restkorrekturen - 08.12.2026

Der lokale Korrekturstand entspricht dem bestehenden Branch `fix/branding-website-studio-20261208` und basiert auf `fa84da588526aec4663164c7496a1501b5fbaf46`. Fuer PR #127 wurden nur die drei betroffenen Quelldateien weitergeaendert:

- `assets/css/website-studio.css`: finales Smartphone-Einspaltenlayout, korrekter Selektor `main[data-studio-available]` und sichtbare Wortmarke neben dem Logo.
- `assets/js/website-studio.js`: `applyControlState` kombiniert Schema-, Seiten-, Auswahl- und Historienzustand; fachlich nicht verfuegbare Editoraktionen bleiben deaktiviert.
- `pages/website-studio.html`: sichtbare Wortmarke `cfs_zockt` und Cache-Version `14.17.1` fuer die beiden geaenderten Studio-Assets.

`npm.cmd run check`, JavaScript-Syntaxpruefungen, gezielte PR-Assertions, Diff-Check und Secret-Scan waren PASS. Der lokale authentifizierte Browserlauf war in dieser Sandbox mangels ausdruecklich gesetzter lokaler Testdatenbank nicht ausfuehrbar; er bleibt fuer GitHub-CI bzw. den normalen Windows-Benutzer vorgesehen. Migrationen 037-039 und produktive Daten bleiben unveraendert.

Der Commit/Push ist in dieser Codex-Sitzung weiterhin wegen der Workspace-ACL auf `.git/index` blockiert. Die drei Quelldateien muessen deshalb im normalen Windows-Benutzerkontext gezielt gestaged, committed und gepusht werden; der Bericht und alle ungetrackten Altartefakte duerfen nicht mitgestaged werden.

### Nachtrag: Website-Studio-Publikation und Schemafreigabevorbereitung - 08.12.2026

Die neue Korrektur betrifft die Trennung von Entwurf und VerÃ¶ffentlichung im Website Studio:

- `src/website-studio.js`: Speichern und Wiederherstellen eines Seitenentwurfs Ã¤ndert den Status einer bereits verÃ¶ffentlichten Seite nicht mehr. Die Ã¶ffentliche Ausgabe verknÃ¼pft die verÃ¶ffentlichte Seitenfassung zusÃ¤tzlich Ã¼ber `account_id` und liest globale Design-/Navigationsdaten ausschlieÃŸlich aus verÃ¶ffentlichten Snapshots desselben Kontos.
- `server.js`: neue geschÃ¼tzte Admin-Aktion `/api/admin/website-studio/workspace/publish`.
- `assets/js/website-studio.js` und `pages/website-studio.html`: ausdrÃ¼ckliche SchaltflÃ¤che fÃ¼r die atomare lokale VerÃ¶ffentlichung von Design und Navigation; sie bleibt bis zu einem gespeicherten Entwurf deaktiviert.
- `docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`: Migration-039-Entwurf um getrennte `published_revision`-/`published_document`-Snapshots fÃ¼r globale Designs und Navigation ergÃ¤nzt. Keine Registrierung, kein Ledger-Eintrag, keine Anwendung.
- `docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json`: SHA-256 fÃ¼r Migration 039 auf `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA` aktualisiert; geprÃ¼fte Check-Anzahl 26.
- `scripts/test-website-studio.mjs`: Regression fÃ¼r VerÃ¶ffentlichungsroute, Snapshot-Spalten, Kontobindung und Erhalt des verÃ¶ffentlichten Seitenstatus ergÃ¤nzt.

Nachweis dieses Schritts: `node --check` fÃ¼r Server, Backend und Studio-JavaScript, Website-Studio-Vertragstest, Schema-Bundle-Test und vorbereitete-Migrationen-Test PASS. Der isolierte PostgreSQL-Test wurde mangels ausdrÃ¼cklich gesetzter lokaler `DATABASE_URL` nicht ausgefÃ¼hrt und hat keine Datenbank kontaktiert. Online-Staging und authentifizierte Bedienung dieser neuen Korrektur sind bis zur kontrollierten Ãœbernahme auf einen neuen Korrekturbranch offen; PR #127 und dessen Merge werden nicht erneut bearbeitet.


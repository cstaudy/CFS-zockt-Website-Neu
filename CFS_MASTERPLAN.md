# CFS_Zockt Creator Suite – Masterplan

Stand 20.12.2026 · Konsolidierte Übergabefassung für VS Code

## Ziel und Grenzen

Die Suite unterstützt kleinere Creator und Communitys mit verbundenen, verständlichen Werkzeugen. Sicherheit, Stabilität und Bedienbarkeit haben Vorrang. Bestehende Implementierungen weiterverwenden. Zusätzliche Kosten bleiben bei 0 Euro. CFScord bleibt separat.

Keine eigenmächtigen Deployments, Produktionsänderungen, öffentlichen Testveröffentlichungen oder Anbieter-Reviews. Keine Öffnung des Medien-Sicherheitsgates ohne ausdrückliche Betriebsfreigabe. Commerce und zusätzliche KI-Dienste bleiben zurückgestellt.

## Nachweisbasis

- Lokaler geprüfter RC `3588bd4835c21a96fe46a71e0c1dcf355795bf40`, privates Bundle und isolierte PostgreSQL-/Neon-Abnahme gemäß `outputs/neon-final-3588bd4/BERICHT-B-NEON-STORAGE-ABSCHLUSS.md`.
- Staging läuft laut Render-Deployment auf `8f94d3fec49e0cb1c183d3c2897874ce4af35b67`, Branch `codex/platform-design-20261212`. Der RC ist damit noch nicht auf diesem Host abgenommen.
- Website-Inventar und 56-Seiten-Matrix in `outputs/website-analysis-20261219/`. Die damalige HTTP-Prüfung fand 52/60 Ziele auf der offiziellen Domain und 60/60 auf Staging. Die acht 404-Ziele sind historische Befunde und müssen am freigegebenen Zielstand erneut geprüft werden.
- YouTube-Staging wurde mit OAuth-Variablen neu bereitgestellt. Beide Google-Testkonten sind in der Zielgruppe sichtbar. Zwei frische Autorisierungen scheiterten mit `YOUTUBE_OAUTH_STATE_INVALID`. Ein erfolgreicher Kanalabruf ist nicht nachgewiesen.
- Bisherige Fachpläne in `docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md` und `docs/operations/GESAMTABNAHME_MASTERPLAN.md` bleiben erhalten. Ihre älteren Statusangaben werden durch neuere datierte Nachweise präzisiert.

## Statusregeln

`BESTANDEN` gilt nur für den genannten Test und die genannte Umgebung. `TEILWEISE` bezeichnet vorhandenen Code mit offenen Nachweisen. `OFFEN` bezeichnet eine ausstehende Aufgabe, `GEPLANT` eine noch nicht abgenommene Erweiterung und `PAUSIERT` eine bewusst nicht freigegebene Funktion. Gespeicherte Zugangskonfigurationen allein belegen keine erfolgreiche Provider-Verbindung.

## Priorisierte Aufgaben

| ID | Phase / Status | Aufgabe und Abnahmekriterium | Nachweis / Abhängigkeit |
|---|---|---|---|
| P1-01 | 1 · BESTANDEN lokal | RC und Sicherung erhalten. Originalharness und gezielte Storage-Prüfungen nicht ohne relevante Änderungen wiederholen. | Neon-Abschlussbericht, RC `3588bd4`; Storage-GO nur für begrenzte geschlossene Beta. |
| P1-02 | 1 · OFFEN | Zielhost und RC eindeutig zuordnen. Nach gesonderter Deployment-Freigabe Commit, Migrationen, Rollback, Health/Readiness und alle 56 Seiten prüfen. Acht frühere 404-Ziele gezielt nachprüfen. | `VOLLSTAENDIGE-GESAMTANALYSE.md`, `public-http.json`; keine ungeprüfte Produktionsmigration. |
| P1-03 | 1 · TEILWEISE | Sicherheitsklassifizierung, betroffene Schlüsselrotationen und Rechtsfreigaben mit Betreiber dokumentieren. Geschlossene Registrierung und deaktivierte Uploads für eingeschränkte Vorschau nachweisen. | Betreiberfreigaben erforderlich; Mediengate bleibt geschlossen. |
| P1-04 | 1 · TEILWEISE | Authentifizierte Staging-Abnahme mit synthetischen Konten, Rollen, Kontentrennung, mobilen Ansichten und Projekt-Persistenz. Testwerkzeugfehler getrennt erfassen. | Lokale Vertragsprüfungen im Gesamtbericht; Zielhost-Abnahme nach Freigabe. |
| P2-01 | 2 · TEILWEISE | Rollen, MFA, Sitzungen, Recovery, Sperren, Einladungen und Quoten serverseitig abnehmen. Fremde Konten dürfen keine privaten Ressourcen lesen oder ändern. | Lokale MFA-/Recovery-Verträge; echte Zustellung und Zielhost noch gesondert prüfen. |
| P2-02 | 2 · GEPLANT | Zentrale Administration mit Funktionsschaltern, Audit, Moderation, Support, Monitoring und datenschutzgerechter Nutzungserfassung vervollständigen. Notabschaltung und Rücknahme testen. | P2-01, Betreiberentscheidungen. |
| P3-01 | 3 · TEILWEISE | YouTube-OAuth-State gezielt beheben. Startantwort, Cookie-Präsenz bei Callback, PKCE und einmaligen DB-Verbrauch ohne geheime Werte prüfen. Zwei Konten und Fehlerfälle testen, danach realen Kanal lesend synchronisieren. | `src/youtube.js` `startYouTube`/`finishYouTube`, `src/provider-oauth.js`, `src/auth.js`; Google-Testnutzer bestätigt, State-Fehler zweimal reproduziert. Keine Schutzprüfung abschalten. |
| P3-02 | 3 · TEILWEISE | Twitch, TikTok, Discord und Meta einzeln abnehmen. Scopes, Refresh, Trennung, reale Daten und Berechtigungsfehler belegen. EventSub, Discord-Bot und Publishing separat freigeben. | Vorhandene Provider-Adapter und frühere Sandbox-Nachweise; TikTok-Review separat, keine Einreichung. |
| P3-03 | 3 · TEILWEISE | PlayStation nur aus autorisierter Launcher-/Importquelle; OBS lokal authentifiziert und netzbegrenzt; E-Mail-Zustellung und Launcher-Gerätebindung praktisch prüfen. | Bestehende Verträge; keine unautorisierte PSN-Direktabfrage oder Streamstarts. |
| P3-04 | 3 · GEPLANT | Integration Center vereinheitlichen. Verbinden, Trennen, letzte Synchronisierung, Scopes, Fehler und Kontingente mit belegten Providerzuständen anzeigen. | P3-01 bis P3-03; öffentliche Projektion separat freigeben. |
| P4-01 | 4 · TEILWEISE | Dashboard, Projektverwaltung und Navigation vereinheitlichen. Erstellen, Speichern, Neuladen und Wiederöffnen mit Eigentümerprüfung abnehmen. | P1-04, P2-01; bestehende Creator-Vertragstests. |
| P5-01 | 5 · TEILWEISE | Widget Studio, Universal Builder und Overlay-Funktionen im Design Studio zusammenführen. Referenzen, Ebenen, Speicherung, Vorschau, Veröffentlichung und Löschung prüfen. | Frühere Widget-/Scene-Verträge und Design-Studio-Abnahme; Rückfall auf bestehende Editoren erhalten. |
| P6-01 | 6 · TEILWEISE | Cut, Audio und Converter als Media Studio verbinden. Eigene Assets, Timeline, Export und dekodierbare Ergebnisse prüfen. | Bestehender Audio-zu-Cut-Pfad; Speicherfreigabe und lokale FFmpeg-Laufzeit erforderlich. Raster-Overlays sind nicht dynamisch. |
| P7-01 | 7 · TEILWEISE | Stream Maker, Scene/Stream Studio, Launcher, OBS und Multistream koordinieren. Lokalen Preflight, Szenen und sichere Gerätebindung nachweisen. | P3-03, isoliertes OBS-Profil; keine öffentlichen Teststreams. |
| P8-01 | 8 · GEPLANT | Creator Planner, Multi-Publisher und Historie verbinden. Zielkonten, Vorschau, explizite Bestätigung, idempotente Aufträge und Wiederaufnahme abnehmen. | P3-04 und separate Anbieterfreigaben; bei fehlender offizieller API manueller Export. Keine Testveröffentlichungen. |
| P9-01 | 9 · TEILWEISE | Video Analyzer und datenschutzgerechte Website-Analytics auf belegte Daten begrenzen. Fehlende Kennzahlen leer lassen. Lokale Videoanalyse mit FFmpeg prüfen. | P3-04, P6-01; zusätzliche Analytics-Scopes gesondert freigeben. |
| P10-01 | 10 · PAUSIERT | CFS AI und Website Analyzer erst nach eigenem Nutzen-, Datenschutz- und Kostenentscheid aktivieren. Lokale Vorschläge überprüfbar kennzeichnen. | Kein eigenes großes Sprachmodell; keine erfundenen Analysewerte. |
| P11-01 | 11 · GEPLANT | Mobile Administration responsiv und barrierearm abnehmen. Rollen, Sicherheitsstatus und Notabschaltung auch mobil prüfen. | P2-02; serverseitige Rechte unverändert. Keine nativen Apps geplant. |
| P12-01 | 12 · PAUSIERT | Weitere offiziell unterstützte Provider nur bei belegtem Nutzen aufnehmen. Kick, Custom RTMP und manuelle Alternativen bewerten. | Einzelne Freigaben, kostenlose Kontingente und Sicherheitsprüfung. |

## Bewusst zurückgestellt

Eigenes Videoportal, soziales Netzwerk, Cloud-Streaming, professionelle Schnitt-/Tonstudio-Konkurrenz, großes eigenes KI-Modell, native Mobil-Apps und eigenes Zahlungssystem sind derzeit außerhalb des Umfangs. Shop/Commerce, PayPal-Zahlungen, zusätzliche Publishing- und Live-Rechte bleiben geplante Einzelentscheidungen. Vorhandene Funktionen bleiben erhalten.

## Aktueller kompakter Plan für Phase 1

1. **B** bestätigt bestehende Sicherheits- und Rechtsnachweise mit dem Betreiber und hält den RC geschützt. Keine erneute Storage-Abnahme ohne Änderung.
2. **A** übernimmt diesen Plan in den zentralen Projektstand, klärt den YouTube-State-Fehler mit gezieltem Regressionstest und benennt den exakten Zielcommit samt Rückfallstand. Keine Cookie- oder Tokenwerte protokollieren.
3. **Betreiber** entscheidet über konkretes Staging-Deployment und dessen Konfiguration. Production und öffentliche Medien bleiben gesperrt.
4. **B** prüft nach Freigabe die Zielversion, Seiten, Anmeldung, Kontentrennung, Kernflüsse und den YouTube-Callback mit einem autorisierten Testkonto. Erst danach weitere Phasen priorisieren.

## Übergabe des YouTube-Befunds

`YOUTUBE_OAUTH_STATE_INVALID` entsteht vor dem Datenbankverbrauch im Vergleich des Callback-States mit dem Cookie. Der Start setzt zwei Secure-/HttpOnly-/SameSite=Lax-Cookies und antwortet mit 302. Der tatsächliche Empfang und die Weitergabe der beiden Set-Cookie-Header auf Render sind noch ungeklärt. Prüfen, ob Start und Callback denselben Host und Browserkontext verwenden, ob ein weiterer Start den Cookie überschreibt und ob die Header getrennt ausgeliefert werden. Diagnose nur als Präsenz-/Vergleichsstatus. State, PKCE, Accountbindung und Einmalverbrauch bleiben verpflichtend. Keine weiteren Autorisierungsversuche bis zur gezielten Diagnose.

## Persönliche Entscheidungen

Nur erforderliche Sicherheits-/Rechtsfreigaben, konkrete Staging- und spätere Betriebsfreigabe sowie einzelne zusätzliche Provider-Berechtigungen oder Veröffentlichungen. Keine automatische Freigabe durch diesen Plan.

## Fortschrittsnachtrag – 20.12.2026

### Phase 1 – Website-Grundlage

- **PC-Codex-Prüfung nach Releasevorbereitung:** PC-Codex meldet den Stand `153970c380f8225280a5b629d6f3fe5850971fd7` wiederhergestellt und PostgreSQL, Release-Layout-Test sowie Render-Konfiguration praktisch geprüft. Diese Punkte werden nicht erneut ausgeführt. Die Online-Bereitstellung und öffentliche Zielhostabnahme bleiben getrennte Schritte.
- **Release-Abstammung geprüft:** Staging `8f94d3fec49e0cb1c183d3c2897874ce4af35b67` ist Vorfahr des RC-Zweigs. Der vollständige lokale Stand enthält RC `3588bd4835c21a96fe46a71e0c1dcf355795bf40`, YouTube-Korrektur `0f832c0405dda93f507830857d88305ad06b675c` und Masterplan-Stand `7a9e70aa487e17535460229ca48b6c78d2dcdc56`. Der bisherige Staging-Stand bleibt der Rollback-Punkt. Kein Deployment erfolgt.
- **YouTube-URI-Vertrag geprüft:** Für Staging explizit setzen: `YOUTUBE_REDIRECT_URI=https://cfs-zockt-staging.onrender.com/auth/youtube/callback`. Start-URL, OAuth-Callback-Diagnose und Google-Tokenaustausch beziehen die URI jeweils aus `youtubeRedirectUri()`, welches `YOUTUBE_REDIRECT_URI` über den gemeinsamen Redirect-URI-Validator liest. Die Codeprüfung bestätigt den Vertrag; eine erneute unabhängige Render-Variablenabfrage ist hier nicht erfolgt.
- **Gitleaks-Abgleich – exakt verifiziert:** Die PC-Übergabedatei bestand den angegebenen SHA-256. Sie nannte `f776b8a` als Ziel, hatte aber `requested_commit_verified=false` und tatsächlich `153970c` gescannt. In der lokalen Arbeitskopie wurde `f776b8adfb9271b7d6a2cdd3ce935153b9089f1c` mit Gitleaks 8.30.1 und unveränderten Workflow-Optionen (`git --log-opts=--all --redact --no-banner --log-level=fatal`, exit 1 bei Findings) neu gescannt. Vor den Ausnahmen: 20/20 Fingerprints der Übergabe exakt vorhanden, 0 zusätzliche und 0 fehlende Befunde. Die 8 zusätzlichen gegenüber dem alten 15er Stand liegen als UUID-Literale in synthetischen Testfixtures (4 in `scripts/test-upload-storage-s3.mjs`, 4 in `scripts/test-upload-object-cleanup-ops.mjs`); PC-Evidenz bestätigt lokale Fixtures ohne Provider-Zugangsdaten, und die Fundzeilen enthalten keine externe URL. Die 3 früheren Findings haben weiterhin Git-Objekte, sind aber von keinem mit `--all` gescannten Ref erreichbar; das erklärt ihre Nichtbeobachtung im aktuellen Ref-Scan. Der 20er Satz umfasst 13 belegte synthetische Testwerte und 7 bestätigte Fehlalarme (öffentliche Discord-Kennung/CSS-Selektoren). `.gitleaksignore` enthält ausschließlich diese 20 exakten Fingerprints, keine Datei- oder Regelpauschalen. Nach Eintrag ergab derselbe lokale Full-history-Scan 0 Findings / Exit 0. Das GitHub-Workflow-YAML pinnt weiterhin v8.30.1 und scannt alle erreichbaren Refs; der Staging-Trigger ist ergänzt, aber für diesen Commit noch nicht remote gelaufen. Native GitHub Secret Scanning bleibt separat und hier nicht abrufbar. Google-Secret-Rotation/Widerruf des alten Secrets bleiben bis zum erfolgreichen Funktionstest offen.
- **Gezielte Testwerkzeug-Befunde:** Inventarprüfung `scripts/test-inventory-reconciliation.mjs` bestanden (67 HTML-Dateien, 57 reguläre Seiten und 10 technische Endpunkte). Die YouTube-OAuth- und State/PKCE-Regressionen bestanden. `scripts/test-release-layout.mjs` ist syntaktisch gültig, wurde aber nicht praktisch ausgeführt: verlangt explizites Opt-in und isolierte lokale PostgreSQL-Datenbank; in dieser Umgebung sind weder `DATABASE_URL` noch das Opt-in gesetzt. Keine externe DB verwendet.
- **Release-Veröffentlichung:** Der vorgesehene Stand bleibt lokal, bis Secret-Scan-Status und erforderliche Freigaben geklärt sind. Nach Freigabe den kompletten Commit-Stand, nicht nur den letzten Dokumentationscommit, deployen; zuerst Staging-Health/Readiness und die acht historischen 404-Seiten prüfen. Bei Fehlern auf `8f94d3fec49e0cb1c183d3c2897874ce4af35b67` zurückrollen.

- **P1-01 – BESTANDEN lokal:** RC `3588bd4835c21a96fe46a71e0c1dcf355795bf40` bleibt durch den lokalen Tag `website-1.0-rc-pg-pass-3588bd4` und privates Bundle gesichert. PC-Codex bestätigte das vollständige unveränderte PostgreSQL-Originalharness; dieser Nachweis wird nicht erneut ausgeführt.
- **P1-02 – OFFEN:** PC-Codex bestätigte die Render-Konfiguration und den bisherigen Staging-/Rollback-Commit `8f94d3fec49e0cb1c183d3c2897874ce4af35b67`. Der vollständige Release-Stand ist noch nicht deployed. Nach geklärtem Secret-Scan und ausdrücklicher Deployment-Freigabe Health/Readiness und die acht historischen 404-Routen online prüfen.
- Die acht am 19.12. gemeldeten offiziellen 404-Routen (`/pages/analytics.html`, `/pages/creator-planner.html`, `/pages/instagram.html`, `/pages/media-converter.html`, `/pages/shop-admin.html`, `/pages/social.html`, `/pages/website-studio.html`, `/pages/youtube.html`) existieren sämtlich im geprüften RC. Der lokale HTML-/Static-Boundary-Check bestand. Das spricht für eine Bereitstellungsstandabweichung, beweist sie aber nicht; HTTP auf dem Zielhost bleibt offen.
- **P1-03 – TEILWEISE:** 20/20 aktuelle Gitleaks-Fingerprints sind lokal abgeglichen und mit exakten Einträgen behandelt; unveränderte Full-history-Regression bestand mit 0 Findings. Der konkrete GitHub-Action-Lauf und native GitHub Secret Scanning sind noch nicht remote bestätigt. Google-Secret-Rotation/Widerruf und Rechtsfreigaben bleiben offen. Uploads bleiben deaktiviert.
- **P1-04 – TEILWEISE:** Lokale Vertrags- und Gesamttests bestehen; authentifizierte Staging-Prüfung mit Testkonten und Projektpersistenz ist noch nicht erfolgt.

### YouTube-OAuth – lokale Korrektur, Zielhost noch offen

- Codevergleich `8f94d3f` ↔ RC `3588bd4`: `src/youtube.js`, `src/provider-oauth.js` und `src/auth.js` waren in den relevanten Bereichen unverändert.
- Bestätigte Implementierungslücken: ein globales Cookiepaar für alle YouTube-Versuche erlaubte Überschreiben paralleler Flows; `startYouTube()` prüfte nicht, ob der besuchte Website-Origin zum Callback-Origin passt. Cookieattribute und das Setzen eines `Set-Cookie`-Arrays sind im Anwendungscode korrekt; tatsächliche Render-Auslieferung der Header ist nicht nachgewiesen.
- Die vorherige PC-Meldung nennt `/api/auth/youtube/callback`; der OAuth-Helper erzeugt und validiert `/auth/youtube/callback`, während der Server beide Pfade routet. Diese Abweichung muss mit der tatsächlichen Laufzeitkonfiguration und dem Google-Portal abgeglichen werden. Der Pfadunterschied allein erklärt keinen Ausfall eines Cookies mit `Path=/`.
- Auf Branch `fix/youtube-oauth-state-20261220`, Commit `0f832c0405dda93f507830857d88305ad06b675c`: State-/PKCE-Cookies sind pro Versuch getrennt; abweichender Start-Origin wird fail-closed abgelehnt. Die Callbackdiagnose enthält nur Request-ID, boolesche Präsenz-/Vergleichswerte, Originstatus und Pfade. State, PKCE, Ablauf, Einmalverbrauch und Kontobindung bleiben aktiv.
- **Testergebnis:** gezielte YouTube-OAuth-, Provider-, Request-ID- und Logschutztests bestanden; `npm.cmd run check` Exitcode 0. Kein echter Google-Aufruf und keine Stagingbereitstellung.
- Andere Provider besitzen teils dieselbe statische Cookie-Struktur und könnten parallele gleichartige Flows überschreiben. Sie blieben unverändert, weil für sie kein Fehlernachweis vorliegt.

### Übergabe an PC-Codex – praktische YouTube-Abnahme

1. Vor dem Test den tatsächlich laufenden Staging-Commit und den genehmigten Dienst bestätigen; diesen lokalen Commit nicht als bereitgestellt annehmen.
2. Ohne Werte offenzulegen bestätigen, dass `APP_BASE_URL`, `YOUTUBE_REDIRECT_URI` und der öffentliche Start-/Callbackhost denselben Origin verwenden. Der exakte Google-Portal-Rückruf muss dem vom Server erzeugten Pfad `/auth/youtube/callback` entsprechen. Die bisher beobachtete `/api/auth/youtube/callback`-Adresse vorab auflösen.
3. Nach gesonderter Freigabe mit einem bestätigten synthetischen Testkonto starten. Je Flow zwei getrennte `Set-Cookie`-Header, host-only/secure/lax-Attribute und Rückkehr zum Integrationsbereich prüfen. Request-ID und bereinigte Diagnosekorrelation sichern; niemals Cookies, State, Code, Token oder vollständige Callback-URL exportieren.
4. Zweites bestätigtes Testkonto separat prüfen; danach State-Manipulation, fehlenden PKCE-Verifier und Replay nur in der isolierten Testumgebung abnehmen. Echte Google-Autorisierung und Kanalabruf bleiben bis zur Stagingfreigabe offen.

### Staging- und Rollbackstatus

Kein Push oder Deployment wurde ausgeführt. Vor einer späteren ausdrücklichen Stagingfreigabe den aktuellen Live-Commit/Deploy als Rücknahmepunkt festhalten, nur den Integrationsbranch per PR samt vollständiger CI prüfen, Datenbankmigrationen ausschließen und anschließend Health, Readiness, geschlossene Registrierung, deaktivierte Uploads sowie die betroffenen Routen prüfen. Das Rollbackziel ist der unmittelbar zuvor bestätigte Live-Deploy, nicht eine vermutete lokale Referenz.

## GitHub-/Staging-Abnahme – 20.12.2026 (PR #166)

- Release-Branch: release/website-1.0-rc-github-ready-20261220; geprüfter Head zum Zeitpunkt dieses Nachtrags: 53ab423701eab8d880be0fbd1c3074f7e6e516a1. Der Draft-PR #166 zielt auf codex/platform-design-20261212, weil Render-Service cfs-zockt-staging auf diesen Branch konfiguriert ist. Live-/Rollback-Commit laut Render-Konfiguration: 8f94d3fec49e0cb1c183d3c2897874ce4af35b67. security/staging-neon-tls-20261125 ist nicht der Service-Branch. PR-Änderungsumfang zum Abruf: 69 Commits / 112 Dateien.
- CI am Head: Media storage integration #57 PASS (beide Jobs); Secret scanning #28 PASS (vollständige erreichbare Historie; exakt begrenzte Allowlist bleibt aktiv); Website checks #914 FAIL. Die Website-Prüfung bestand npm check, Renderer-, Upload-Session-, Launcher-/OBS- und mehrere gezielte Regressionen, scheiterte danach im PostgreSQL-Registrierungs-/Creator-End-to-End-Test.
- Offener Fehler: scripts/test-account-creator-flow.mjs timed out beim authentifizierten chunked Upload von 16 MiB + 1 Byte (Chunked upload response timed out, 60 s). Der isolierte 33-Byte-Überlaufstest für receiveRawToTemp in Website CI bestand. Damit ist der Fehler im großen End-to-End-/HTTP-Pfad weiterhin nicht lokalisiert. Produktänderungen und Timeoutanpassungen im PR haben den Fehler nicht behoben. Keine weitere Zeitverlängerung oder Sicherheitsabschwächung als Ersatz; bis zur Ursachenklärung bleibt Website CI NO-GO.
- Migrationen/Releaseumfang: PR enthält vorgeschlagene Migrationen 037 und 042; sie wurden ausschließlich in isolierten CI-Datenbanken geprüft. Migrationen 038–041 sind nicht Teil des PR. Vor Merge oder Deployment ist gesonderte Prüfung/Freigabe des tatsächlichen Staging-Datenbankziels und beider Migrationen erforderlich. Es wurde keine dauerhafte Datenbank verändert.
- Entscheidung: Draft bleibt offen. Kein Merge und kein Deployment. Storage CI und Secret Scan sind PASS, aber Gesamtfreigabe für Staging ist NO-GO, bis Website CI vollständig PASS ist und Migrations-/Rollback-Freigaben vorliegen.

## Website-CI- und Staging-Vorbereitung – 20.12.2026 (PR #166)

- **Geprüfter Code-Commit:** 473ddcfcc5bf1f79b9f4a562601eacf9d1c03e4a. Draft PR #166 bleibt offen gegen den tatsächlich von Render konfigurierten Branch codex/platform-design-20261212; dokumentierter Live-/Rollback-Commit ist 8f94d3fec49e0cb1c183d3c2897874ce4af35b67.
- **Chunked-upload-Ursache und Korrektur:** Nach vollständig empfangenem chunked Request kann Node den Requeststream regulär als destroyed kennzeichnen. Der Server verwarf fälschlich die anschließende PAYLOAD_TOO_LARGE-Antwort. Die Fehlerbehandlung ignoriert nun echte Abbrüche (aborted/incomplete) und zerstörte Responses, lässt aber vollständige Requests zur 413-Antwort durch. 16-MiB-Grenze bleibt unverändert. Website CI bestätigt 16 MiB als Inhaltsvalidierung und 16 MiB + 1 Byte als HTTP 413; danach erfolgreiche reguläre Uploads und keine persistenten Uploadartefakte für den Oversize-Fall.
- **Registrierungsfehler-Testvertrag:** Bei absichtlich fehlschlagendem DB-Insert weist der Test nun den echten Objektjournal-Vertrag nach: cleanup_pending, keine Medienmetadaten, geschützter 404-Zugriff; danach entfernt das isolierte Harness genau sein synthetisches Objekt. Produktiver Journal-/Cleanup-Code und Sicherheitsgrenzen wurden hierfür nicht abgeschwächt.
- **Migrationstest-Korrekturen:** Backup-Quellen starten im isolierten PostgreSQL-18-Rehearsal ausdrücklich bei Ledger 001–037, danach werden Entwürfe 038–041 und registrierte Migration 042 in der Zielkopie angewandt. Isolierter Combined-Rehearsal verifiziert 42 Ledger-Einträge, 19 neue Tabellen, Checksummen, Restore, unveränderte Bestandsdaten, Wiederholung ohne Änderungen und Fehler-Rollback. CI-Rehearsals bestehen; keine Migration wurde auf Neon oder einer anderen dauerhaften DB ausgeführt.
- **CI am Code-Commit:** Website checks #920 PASS (Job check und alle enthaltenen Schritte, einschließlich PostgreSQL-E2E, Backup-/Restore-/Migration-Rehearsals, Browsermatrix und Lighthouse); Media storage integration #63 PASS (s3mock-streaming und loopback-http-resource); Secret scanning #34 PASS. Keine pauschale Scanabschaltung.
- **Staging-Ziel-DB:** Render-Service und Branch sind bestätigt; die Umgebungsvariablenliste weist DATABASE_URL aus, aber Render-Schnittstelle gibt den Verbindungswert bewusst nicht zurück. Damit sind Neon-Projekt/Branch-Zuordnung, Live-Ledger, Zieldatenfingerprints und zielbezogener Restore/Backup über diese Verbindung nicht verifiziert. Die bestandenen CI-Restoretests sind synthetische isolierte Prüfungen und ersetzen diese Zielprüfung nicht. Keine Verbindung zu einer geratenen Neon-Datenbank.
- **Entscheidung:** Technische CI-Bereitschaft für den geprüften Code: PASS. Merge/Deployment bleibt ausstehend und Staging-Migrationen NO-GO, bis der Betreiber den tatsächlichen Neon-Zweig samt isolationssicherem Backup/Restore und Ledgerprüfung bestätigt und die konkrete Migration-/Deploymentfreigabe erteilt. PR bleibt Draft; kein Merge und kein Deployment.


## Staging-Bereitstellung – Abschlussnachtrag (20.12.2026)

- **Freigabenachweis:** `STAGING_DEPLOYMENT_FREIGABE.json` wurde lokal gegen SHA-256 `C5EDAADFBC9E7A0F8427059A556EFD18B62C94C16270302916084932165B88CF` geprüft; die Prüfsumme stimmt. Der Nachweis bestätigt Render-Zielzuordnung zu Neon `cfs-zockt-render-migration / staging-isolated-test`, die dedizierte Nicht-Superuser-Rolle mit den erforderlichen Rechten sowie einen isolierten Restore von 44 Tabellen ohne Digest-Abweichungen.
- **Sicherung:** Die DPAPI-geschützte Backup-Datei war vorhanden; ihr tatsächlicher SHA-256 stimmt mit dem im Nachweis genannten Wert `9933757936138e4f7903a8c583adbc1e0e149b227020c8caa2c774e80606568f` überein. Kein neues Backup wurde erstellt.
- **Merge/Deployment:** PR #166 wurde nach erneuter Head- und CI-Prüfung in `codex/platform-design-20261212` gemergt. Geprüfter PR-Head: `09fb6fa02b421117c5ab100c90ce6f862f382a83`. Merge-Commit: `ddd59556210ae56569f38649283fa5603c3d6ce5`. Render-Service `cfs-zockt-staging` meldete Deployment `dep-dck47rt6e07s73epgoag` als `live` auf genau diesem Commit; Render-Event `deploy_ended` meldete Erfolg.
- **CI:** PR-Head Website checks #921, Media storage integration #64 und Secret scanning #35 bestanden. Post-merge Website checks #922, Media storage integration #65 und Secret scanning #36 bestanden.
- **Migrationen:** Auf dem bestätigten Neon-Branch wurden 38 unterschiedliche Ledger-Einträge festgestellt. Migration `037_resumable_upload_sessions.sql` hat SHA-256 `cdf2544570dd385e8b96f45183a49f18455e916d94457d51a59781ee047cb875`; Migration `042_upload_object_lifecycle.sql` hat SHA-256 `be7178bfbbaea4e4702ee907d1e0f9b0b45db982fdeb6290e9fc57271538f2e0`. Beide Werte stimmen mit den Dateien im Merge-Commit überein. Die Ledger-Zeitstempel liegen beim Deployment; 038–041 sind nicht registriert. Die beiden Migrationen sind additiv; der öffentliche Tabellenbestand stieg von 44 auf 47.
- **Online-Abnahme – teilweise BLOCKED:** Render bestätigt Deploymentstatus `live`; die App-Protokollabfrage zeigte einen Startmarker und keinen erkannten Datenbankfehler. Direkte HTTP-Aufrufe aus der verwalteten Ausführungsumgebung wurden durch deren Socket-Berechtigung blockiert (`System.Net.Sockets.SocketException`, Zugriff auf Zielport 443 unzulässig). Der In-App-Browser-Zugriffshost war ebenfalls nicht verfügbar. Deshalb sind Health, Readiness, Login, die acht zuvor fehlerhaften Seiten, Registrierungs-/Upload-Schalter, geschützte Integrationsendpunkte und YouTube-Callback-Erreichbarkeit online nicht unabhängig bestätigt. Für die abgefragten App-Protokolle wurden keine üblichen Token-/Secret-Muster erkannt; dies ist keine vollständige Protokoll-Sicherheitszertifizierung.
- **Nächster Abnahmeschritt:** PC-Codex prüft die genannten HTTP-Routen im normalen Windows-Benutzerkontext und bestätigt die sichtbaren Betriebsflags. Es ist kein weiterer Deploy nötig, solange kein konkreter Fehler oder Codeänderungsbedarf festgestellt wird.

## Nachtrag – Beta-Sitzungsschema (21.12.2026)

- Ursache des Laufzeitfehlers `BETA_SESSION_SCHEMA_NOT_APPLIED`: Der bestehende Beta-Sitzungs- und Schrittcode ist vorhanden, aber die Tabellen waren nur in `docs/operations/BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql` vorbereitet und nicht im regulären Migrationsmanifest registriert.
- Für die gezielte Korrektur ist daraus die additive reguläre Migration `migrations/043_beta_test_sessions.sql` erstellt und im Feature-Branch `fix/beta-session-schema-043-20261221` nach Migration 042 registriert. Die Entwurfsdatei 040, Migrationen 001–037, 042 und deren Ledger-Prüfsummen bleiben unangetastet; Entwürfe 038–041 werden nicht aktiviert.
- **Isolierte Prüfung bestanden:** GitHub Website-CI #934 führte den regulären Runner von Ledger 001–037 plus 042 (38 Einträge) auf 39 mit ausschließlich Migration 043. Geprüft wurden Tabellen, Fremdschlüssel-/Löschregeln, Indizes, Trigger, wiederholte Ausführung, Bestandskonten und Kohortenmitgliedschaft sowie Admin-Liste/-Detail mit synthetischen Sitzungen; anonym 401, Creator 403, Admin Zugriff. Website-CI #934 und Secret Scan #48: **PASS**.
- **Staging-Blocker vor Anwendung:** Die lesende Berechtigungsprüfung der dedizierten Staging-Rolle ergab `REFERENCES` auf `public.beta_cohorts` = false. Die Migration 043 definiert dort einen Fremdschlüssel mit `ON DELETE RESTRICT`; die Rolle benötigt daher vor der Anwendung explizit `REFERENCES` auf `public.beta_cohorts`. Keine Rechte wurden geändert und keine Migration wurde auf Neon angewendet.
- Deployment-/Anwendungsstatus: nicht freigegeben und nicht ausgeführt. Erforderlich sind bestandene PR-CI und eine separat bestätigte, zielbezogene Berechtigungsvoraussetzung. Keine Provider- oder Produktionsänderung vorgenommen.
## YouTube OAuth release candidate

The YouTube handler now uses short-lived encrypted server-side transactions
bound to the authenticated account and session. Migration 044 follows the
independently deployable admin migration 043. PostgreSQL acceptance uses a
synthetic provider; real Google authorization and refresh require an approved
staging deployment and operator consent. See
`docs/operations/YOUTUBE_OAUTH_TRANSACTION_RELEASE.md` for rollout, rollback
and the diagnostic-output incident. TikTok review remains after YouTube acceptance.

## Phase 3 – Plattformabnahme, 22.12.2026

- TikTok: PR #171 enthält den getrennten Review-Pfad und Migration 045. Website CI #946, Media CI #74 und Secret Scan #59 bestanden am Implementierungsstand. Der isolierte PostgreSQL-Test verwendet einen simulierten Anbieter. Echte Autorisierung und die vier Scopes sind für diesen Pfad noch nachzuweisen. Separate Review-Zugangsdaten und Kontozuordnung fehlen im Zielsystem.
- Rollback: PR #172 erhält Migration 045 im Manifest und nimmt den Review-Pfad zurück. Secret Scan #62 und Media CI #75 bestanden; Website CI #949 war beim letzten Abruf noch aktiv.
- Production: Ein neues verschlüsseltes Backup wurde isoliert mit PostgreSQL 18.7 wiederhergestellt. 50 Tabellen und Zeilenzahlen stimmen überein. Für Migration 045 fehlen der geprüften Migrationsrolle CREATE im Schema und REFERENCES auf accounts(id). Die temporären Rechte und der DML-Zugriff der Laufzeitrolle auf die neue Tabelle sind vor dem Rollout gezielt freizugeben. Es wurden keine Rechte geändert.
- Twitch: separate Production-App mit korrektem Callback registriert. Secret-Übernahme und echte Autorisierung stehen aus. Staging bleibt erhalten.
- Instagram: Creator-Profil eingerichtet; der vorhandene Adapter unterstützt Instagram Login ohne Facebook-Seite. Entwickler-App und echte Verbindung stehen aus. Facebook wurde auf Wunsch des Betreibers nicht eingerichtet.
- Discord: öffentliche Einladung bestätigt, Widget nicht freigegeben. Vorhandene Entwickler-App im Portal gesichtet; Bot-/OAuth-Zuordnung und minimale Berechtigungen bleiben zu klären. CFScord bleibt separat.
- Launcher: 26 lokale Tests und 5 Syntax-/Renderer-Prüfungen bestanden. OBS-Port 4455 ist nicht erreichbar; die aktiven Firewall-Ausnahmen konnten mangels Leserechten nicht vollständig geprüft werden. Keine Firewall- oder OBS-Freigabe geändert. PlayStation-Import benötigt ein autorisiertes Geräte-Pairing.
- Production, bestehende Verbindungen und Daten wurden nicht verändert. Öffentliche Registrierung und Medienuploads bleiben geschlossen. Der alte Neon-Zugang bleibt bis zur gesonderten Freigabe und vollständigen Verbraucherprüfung aktiv.

## Fortschrittsnachtrag – Pre-Beta-Navigation, 25.12.2026

- **Priorität:** Die frühere Freigabe zum Start der geschlossenen Einladungsphase ist zurückgestellt. Es werden keine Einladungen verschickt und keine externen Creator freigeschaltet. Öffentliche Registrierung, Medienuploads und Live-Zahlungen bleiben geschlossen.
- **Arbeitszweig:** Navigation wird getrennt auf Basis des aktuellen Remote-Production-Branches `security/production-neon-tls-20261125` (`dd1cc2b3d63f1748bdb47625f60ed580356ed1ac`) bearbeitet. Der kanonische Branch, Production und ältere Arbeitskopien bleiben unverändert.
- **Navigation lokal umgesetzt:** Die gemeinsame Creator-Shell ist jetzt auch in Creator Planner, Analytics und Medien-Konverter eingebunden. Die Desktop-Seitenleiste bietet direkte Ziele für Dashboard, Meine Tools, Planung/Analytics, Stream Studio, Plattformen/Geräte sowie Konto und Einstellungen. Die Handy-Navigation bietet sechs kurze Ziele und bleibt bei 390 px in einer Reihe.
- **Lokale Browserprüfung:** Dashboard, Creator Planner, Analytics und Medien-Konverter zeigen die gemeinsame Navigation. Die Vorschau verwendet einen statischen lokalen Server ohne Backend; Konto-, Projekt- und Providerdaten konnten deshalb nicht geprüft werden und werden nicht als funktionsfähig behauptet. Keine Einladung oder externe Veröffentlichung wurde ausgelöst.
- **Gezielte Prüfungen am Arbeitszweig:** `node --check` für geänderte JavaScript-Dateien, `node scripts/test-cfs-design-system.mjs`, `node scripts/test-responsive-contract.mjs` und `node scripts/test-html-integrity.mjs` bestanden. Die Tests bestätigen Designvertrag, Responsive-Breakpoints, Seiten-/Ressourcenreferenzen und die gemeinsamen Navigationsziele.
- **Nächster technischer Block:** Die restliche Seitenvereinheitlichung sowie praktische Funktions- und Persistenzabnahme der vorhandenen Werkzeuge sind noch offen. Twitch-Secret-Rotation und anschließende echte Verbindungsprüfung, aktuelle Backup-/Restore-Nachweise und weitere Sicherheitsaufgaben sind ebenfalls nicht durch diese Navigationänderung erledigt. Keine Deployments oder Anbieteränderungen vorgenommen.

## Fortschrittsnachtrag – Designsystem und Seitennavigation, 25.12.2026

- **Gemeinsame Hülle:** PlayStation nutzt jetzt dieselbe Creator-Shell für Markendarstellung, Skip-Link, aktive Navigation und Mobile-Dock; die bestehende Import-/Katalogoberfläche bleibt fachlich eigenständig. Das mobile Dock weist die Launcher-, Plattform-, Konto-, System- und Planseiten genau einem aktiven Bereich zu. Öffentliche Marketingseiten erhalten weiterhin nur ihre öffentliche Navigation.
- **Korrigierter Layoutfehler:** Der dynamische Uploadstatus konnte mit seiner langen Anmeldehinweiszeile bei 1024 px die Seite um 46 px verbreitern. Die Statuskarte hat jetzt eine feste Icon-Spalte und umbruchfähige Textspalten. Stream Maker wurde bei 320, 390, 768, 1024 und 1440 px ohne horizontalen Überlauf geprüft.
- **Browser-Gesamtlauf bestanden:** Alle 58 HTML-Seiten (Startseite plus 57 Seiten) wurden lokal im Chromium bei 390, 768 und 1440 px geprüft: 174 Ansichten, kein horizontaler Überlauf und keine uncaught Browserfehler. Für die fünf öffentlichen Einstiegspunkte wurden zehn Axe-Ansichten geprüft; keine Verstöße. Screenshots und Maschinenbericht liegen nur im lokalen Temp-Verzeichnis, nicht im Repository.
- **Gezielte Verträge bestanden:** `test-cfs-design-system.mjs`, `test-html-integrity.mjs`, `test-responsive-contract.mjs`, `test-phase24-responsive-controls.mjs` und `test-phase35-design-workspace.mjs` bestanden. PlayStation wird im Designvertrag als Creator-Seite mit genau einer gemeinsamen Shell erfasst.
- **Noch nicht abgenommen:** Browserläufe verwendeten einen lokalen Server mit leerer `DATABASE_URL`; Anmeldung, produktive Sitzungen, Admin-Berechtigungen, providerseitige Statusabfragen und Creator-Projekt-Speicherung/Wiederöffnung wurden nicht ausgeführt. Diese Funktionen sind damit weder als PASS noch als Fehler bewertet. Für sie ist eine ausdrücklich bestätigte isolierte lokale Datenbank und synthetischer Testzugang erforderlich; Production und Staging wurden nicht verwendet.
- **Twitch-Sicherheit:** Render listet die Namen `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` und `TWITCH_REDIRECT_URI` sowohl für Production als auch Staging. Die Schnittstelle gibt keine Secret-Werte zurück; Anbieterrotation und anschließender echter Token-/Verbindungstest sind in dieser Arbeit nicht erfolgt. Kein Secret wurde verändert und kein Deployment ausgelöst.
- **Betriebsgrenzen:** Einladungsphase bleibt zurückgestellt; keine Einladungen oder externen Creator wurden aktiviert. Öffentliche Registrierung, Medienuploads und Live-Zahlungen bleiben geschlossen. Es gab keine GitHub-Änderung, kein Merge und kein Deployment.

## Fortschrittsnachtrag – Production-Navigation und Creator-Werkzeugabnahme, 25.12.2026

- **Gemeinsame Navigation live:** PR #186 wurde nach bestandener Website-CI und Secret-Scan in `security/production-neon-tls-20261125` zusammengeführt. Merge-Commit `2ed9d54314f9f4173407b3fa58699dc8d73cc4c0`. Der bestehende Render-Dienst `srv-da5dhsmk1f9s738bf9a0` hatte Auto-Deploy aus; genau dieser Commit wurde manuell bereitgestellt und von Render als `live` bestätigt. Es gab keine Migrationen oder Umgebungsvariablenänderungen.
- **Online-Smoke-Check:** `/api/health`, `/api/ready`, Startseite, Dashboard, Werkzeugverzeichnis, Creator Planner, Analytics, Stream Studio, Integration Center und PlayStation antworteten jeweils mit HTTP 200. Das bestätigt nur Erreichbarkeit und öffentliche HTML-Antworten, nicht die authentifizierten Aktionen.
- **CI:** Website checks und Secret scanning auf dem PR-Head bestanden. Die Website-CI umfasste außerdem die isolierte PostgreSQL-18-Registrierungs-/Creator-End-to-End-Prüfung, Plattform-Browsermatrix und Lighthouse-Schritte. Der frühere Release-Layout-Testfehler war eine veraltete Erwartung von fünf statt sechs mobilen Zielen; der erwartete Wert wurde aktualisiert und die erneute vollständige CI bestand.
- **Phase 4 / Projektverwaltung:** `test-creator-project-overview.mjs` und `test-dashboard-status-batch.mjs` bestanden lokal. Die vollständige CI-Registrierungs-/Creator-E2E-Prüfung bestätigte synthetisches Konto, Sitzung, Creator-CRUD und Eigentümergrenzen. Eine echte Eigentümer-/Admin-Sitzung auf Production sowie Neuladen und Wiederöffnung mit einem Betreiberkonto wurden nicht geprüft.
- **Lokale Testumgebung:** Ein lokaler Testlauf erzeugte eine isolierte PostgreSQL-18-Instanz mit synthetischen Testdaten. Der interaktive Abschluss wurde unterbrochen; der Lauf wurde daher nicht als lokaler PASS gewertet. PostgreSQL und Website-Prozess sind beendet, die Bootstrap-Passwortdatei ist entfernt. Die automatische Approval-Prüfung blockierte die rekursive Löschung des exakt erzeugten Temp-Ordners; der inaktive Ordner enthält nur die lokale PostgreSQL-Datenbank, synthetische Uploads und PostgreSQL-Startlog. Er wurde nicht weiter verändert.
- **Twitch:** Im Production-Dienst sind die Variablennamen für Client-ID, Secret und Callback vorhanden; Render liefert in dieser Ansicht keine Werte. Das Twitch-Secret wurde nicht rotiert und die echte Twitch-Verbindung ist nicht verifiziert. Für den Austausch muss das neue Secret ohne Offenlegung direkt in Render eingegeben werden; andernfalls bleibt die Rotation offen.
- **Nächste Arbeit:** Vor einer geschützten Login-/Admin-Abnahme ist ein verfügbarer persönlicher Browser-Login erforderlich. Danach Phase 4 Projektverwaltung abschließen und die existierenden PR-Pakete #173/#174/#183 gegen den nun aktualisierten Production-Branch prüfen. Die Beta-Freigabe bleibt zurückgestellt; Registrierung, Einladungen, Uploads und Live-Zahlungen bleiben geschlossen.
## Verbindliche Qualitäts- und Betriebsanforderungen – 24.12.2026

Dieser Abschnitt erweitert diesen Masterplan; er ersetzt keine vorhandenen Nachweise und legt keinen zweiten Plan an. Neuere Prüfungen aktualisieren ältere Statusangaben. Ein vorhandener Adapter, ein gespeicherter Schlüssel, ein Mock-Test oder eine offene PR ist für sich allein kein Nachweis einer funktionierenden Live-Verbindung.

### P0 – Website/Werkzeuge, Sicherheit und Plattformverbindungen

- Die Website und vorhandenen Creator-Werkzeuge zuerst praktisch fertigstellen: Anmeldung, Projekte, Speichern/Wiederöffnung, Vorschau/Export, Kontentrennung und Rechte in einer isolierten synthetischen Testumgebung abnehmen. Die Beta-Freigabe erfolgt erst nach der vollständigen Gesamtabnahme.
- TikTok-Supportticket `95f4dd67b5de9051` und zulässigen Einreichungsweg berücksichtigen. Vorhandenes Review-Video und Nachweise erhalten. Antrag und tatsächliche Zielgruppe/Zugangsform wahrheitsgemäß darstellen. Endgültige Einreichung nur nach erfüllten TikTok-Voraussetzungen und persönlicher Endfreigabe.

### P1 – Gemeinsames Designsystem

- Bestehende Seiten und Tools auf gemeinsame Farb-/Typografievariablen, Abstände, Karten, Formulare, Buttons, Icons, Statusanzeigen, Tabellen, Dialoge, Header, Navigation, Lade-/Fehlerzustände und responsive Darstellung prüfen.
- Layoutwechsel bei Ladezuständen, Statusänderungen, Navigation und dynamischen Inhalten vermeiden. Gemeinsame Komponenten/Variablen verwenden; keine parallelen CSS-Einzellösungen.
- Desktop und schmale Smartphone-Ansichten praktisch prüfen; echte Screenshots und konkrete Darstellungsnachweise dokumentieren. Freigegebene Markenassets und Designreferenzen aus `codex_handover/` bleiben maßgeblich.

### P2 – Navigation und Gesamtstruktur

- Eine konsistente Navigation mit Dashboard, Integration Center, Design-, Media- und Stream Studio, Content Center, Analytics, Konto/Einstellungen und berechtigter Administration sicherstellen.
- Aktiven Bereich deutlich markieren; doppelte Navigation und unübersichtliche Weiterleitungen bereinigen. Bestehende URLs, Projekte und wichtige Links erhalten.

### P3 – Administration und Betreiberübersicht

- Admin Control Center mit Benutzer/Rollen, Einladungen/Gruppen, Beta-Freigaben, Nutzeraktivität, datenschutzgerechter Besucherstatistik, belegtem Projekt-/Speicherverbrauch, Provider- und E-Mail-Status, Server-/Datenbankstatus, Sicherheitsereignissen, Support, Fehlermeldungen, Funktionsfreigaben und Notabschaltung konsolidieren.
- Zahlen ausschließlich aus tatsächlichen Quellen anzeigen; unbekannt von null unterscheiden. Admin-Schutz, Sitzungen, MFA, CSRF, Kontentrennung und Audit erhalten. Individuelle Rechte serverseitig durchsetzen.

### P4 – Anmeldung, Einladungen und E-Mail

- Einladungs- und Nutzerabläufe praktisch abnehmen: Verifizierung, Registrierung über Einladung, Login/Logout, Recovery, Sitzungen, MFA, Sperren, Erneuerung/Widerruf, individuelle Berechtigungen, Export und Kontolöschung.
- Resend mit ausdrücklich autorisierten Testempfängern prüfen: Zustellung, Fehler, Wiederholung, Kontingent und Missbrauchsschutz. Keine Produktionsmails an nicht ausgewählte Empfänger senden.

### P5 – Plattformverbindungen

- Jeden implementierten Adapter einzeln anhand offizieller Autorisierung, Scopes, realer Daten, Synchronisierung/Refresh, Wiederverbindung, Fehlerbehandlung, Kontentrennung, Trennung und Löschung abnehmen. Anbieterfreigaben und nicht verfügbare APIs als blockiert/ungetestet melden.
- YouTube, Twitch, TikTok, Instagram, Discord, PlayStation, OBS und Launcher abdecken. Facebook bleibt unangetastet. Discord-OAuth-Login, Publishing, EventSub/Bot, Live-Rechte und weitere sensitive Scopes nicht stillschweigend aktivieren.

### P6 – OBS und Stream Studio

- OBS lokal authentifiziert und netzbegrenzt prüfen: Erkennung, Szenen/Quellen, Vorschau, Verbindungsstatus, Wiederverbindung und Fehler. OBS-Passwort bleibt lokal geschützt.
- Eigenes Stream Studio mit Erstellen/Bearbeiten, Quellen, Einstellungen, Vorschau, Projektpersistenz, Wiederöffnung nach Reload/erneuter Anmeldung und lokaler OBS-/Launcher-Integration abnehmen. Keine öffentlichen Teststreams.

### P7 – Werkzeugmatrix

- Jedes vorhandene Werkzeug in einer zentralen Matrix mit Zweck, Umfang, Entwicklungsstand, praktisch bestandenen/fehlenden Funktionen, Bedienung, Speicherung, Export, Zusammenarbeit, Ressourcen und Sicherheit dokumentieren. Reifegrad: 0 nicht funktionsfähig, 1 Prototyp, 2 Grundfunktionen, 3 stabil nutzbar, 4 vollständig abgenommen.
- Öffentlich angebotene Tools müssen vor Freigabe mindestens Reifegrad 3 erreichen; Kernfunktionen zielen auf 4. Überschneidungen durch Verbesserung bestehender Funktionen lösen; Projekte und Daten erhalten.

### P8 – Kapazität und Infrastruktur

- Tatsächliche Render-, Neon-, Speicher- und Resend-Konfiguration, Limits und Verbraucher feststellen: CPU/RAM, DB-Größe, Speicher, Traffic, Verbindungen, Mail-/Providerkontingente, Backups, Parallelität, Einladungen, Projekte und Medien.
- Belastung nur kontrolliert und isoliert ausführen. Realistische Beta-Kontingente dokumentieren und aktuelle Messwerte samt Warnungen anzeigen. Keine kostenpflichtige Ressource ohne separate Freigabe.

### P9 – PayPal/Finanzen

- Vorhandene PayPal-Sandbox anhand sicherer Zuordnung, serverseitiger Bestätigung, verifizierter Webhooks, Idempotenz, Status, Gebühren, Rückerstattungen und Transaktionshistorie prüfen.
- Keine Kreditkartendaten speichern. Livezahlungen, Abonnements und kostenpflichtige Funktionen bleiben bis zu gesonderter Rechts- und Betriebsfreigabe deaktiviert.

### P10 – Sicherheit und Betrieb

- Sicherheitsvorfälle gezielt abschließen; aktuelle Backups und isolierten Restore, minimale DB-Rechte, Secret-Schutz, Daten-/Projekttrennung, Lösch- und Aufbewahrungsregeln sowie Abgleich der Rechtstexte mit der echten Verarbeitung nachweisen.
- Keine unbeabsichtigte öffentliche Registrierung, Uploads, Zahlungen oder Veröffentlichung aktivieren. Keine Schutzmechanismen umgehen.

### P11 – Gesamtabnahme

- Freigabe erst nach einheitlicher und stabiler Desktop-/Mobilbedienung, sicherer Navigation, praktischer Anmeldung/Einladung/E-Mail/Admin-Abnahme, nutzbaren angebotenen Tools, dauerhafter Speicherung/Wiederöffnung, OBS/Stream-Abnahme, bekannten Ressourcenlimits, bestandener PayPal-Sandbox-Prüfung, aktuellem Restore-Nachweis und ohne offene kritische Sicherheitsfehler.
- Pro Nachweis immer Commit, Umgebung, Testdatenart und Ergebnis nennen. Bestehende bestandene Tests nur nach relevanter Änderung wiederholen; Testwerkzeugfehler und Produktfehler getrennt halten.

### Arbeitsreihenfolge und Freigabegrenzen

1. Website, Navigation, Creator-Werkzeuge und Admin-Grundfunktionen zuerst mit isolierten synthetischen Konten praktisch abnehmen.
2. Sicherheitsarbeiten und Plattformverbindungen parallel abschließen; echte Provider-Aktionen nur mit gültigen Betreiberzugängen und den jeweils nötigen Freigaben.
3. Danach Infrastruktur, Resend, PayPal-Sandbox, Kapazitätsgrenzen und Ressourcenübersicht vervollständigen.
4. Beta samt Einladungen erst nach einer dokumentierten Gesamtabnahme erneut zur ausdrücklichen Betreiberfreigabe vorlegen. Öffentliche Registrierung, Medienuploads und Live-Zahlungen bleiben bis dahin geschlossen.

Historische Integrationsnachweise bleiben in den Abschnitten darunter dokumentiert. Keine Migration, Merge, Production-Änderung, Anbieter-Einreichung oder kostenpflichtige Nutzung ohne die jeweils erforderliche Zielprüfung und Freigabe. Alte Arbeitskopien, Rollbacks und Sicherungen bleiben erhalten.

### Praktischer Status – 24.12.2026 (historisch; durch den aktuellen Stand unten ergänzt)

- Öffentliche Admin-Seite `cfs-zockt.de/pages/admin-creators.html`: Die Ansicht meldet den privilegierten Schutz als gesperrt; die sichtbare Creator-Statuskarte meldet TikTok als nicht verbunden. Es wurde keine Admin-Schreibaktion ausgelöst und keine Einladung versendet. Diese Browserbeobachtung ist kein Nachweis des Render- oder Neon-Live-Deployments.
- Render-Read-only-Abfrage: `cfs-zockt-staging` ist auf `codex/platform-design-20261212` konfiguriert, Free, `autoDeploy=no`; der separate Dienst `CFS-TikTok-Backend` folgt `security/production-neon-tls-20261125`, ebenfalls Free und `autoDeploy=no`. In der abgefragten Render-Workspace-Liste war kein eigener Dienst für `cfs-zockt.de` sichtbar. Die tatsächliche Domainzuordnung und das Deployment von Migration 047 sind damit nicht bestätigt.
- TikTok-Developer-Portal: Die Benachrichtigungsliste zeigt App-Review-Ereignisse mit Freigabe am 31.08.2026 sowie Ablehnungen am 28.08.2026 und 15.09.2026. Auf der Support-Seite war keine Ticket-Historie mit `95f4dd67b5de9051` sichtbar. Die gezielte Gmail-Suche nach dieser Kennung fand keine Nachricht. Der fachliche Supportstatus bleibt ungeklärt; es wurde keine Supportanfrage abgesendet.
- Weiterarbeit: vor praktischer Einladungsabnahme die aktuelle Production-/Domainzuordnung und Migration 047 verifizieren; für Schreibaktionen muss der Betreiber den Admin-Schutz selbst im Browser entsperren. TikTok-Unterlagen erst anhand des tatsächlichen Ticket-/Reviewstatus fortführen. Keine Veröffentlichung, Migration oder Anbieter-Einreichung aus diesen Beobachtungen ableiten.

## Phase 3–5 – Umsetzung 23.12.2026

- Integration Center: Kontoname, bekannte erteilte Lese-Berechtigungen und bereinigte Fehler werden aus bestehenden geschützten Statusantworten ergänzt. Bestehende Verwaltungsaktionen bleiben verlinkt. Provider-Status bleibt bei Fehlern unbekannt.
- Creator Dashboard: Projektübersicht lädt weitere Seiten. Widgets, Szenen und Universal-Bundles lassen sich über ihre kontogebundenen Editorpfade öffnen. Für andere Werkzeugtypen bleibt der Einstieg zum Werkzeug erhalten.
- Design Studio: Der bestehende Universal Builder und eingebettete Widget-Editor bleiben erhalten. Kontogebundene Markenprofile speichern Farben und Schrift über die vorhandenen Creator-Einstellungen. Einzelne Eigenschaften lassen sich ausdrücklich auswählen; Änderungen an Bundles erfolgen erst beim Speichern. Versionskonflikte werden abgelehnt.
- Neue Tests prüfen erlaubte Datenfelder, Profilvalidierung, Kontentrennung und Versionskonflikte mit einem synthetischen Speicheradapter. `npm run check` bestand im separaten Arbeitsbaum. Echte authentifizierte Browserabnahme und Deployment stehen aus.
- Discord: Optionaler, standardmäßig gesperrter Bot-Leseweg für genau `DISCORD_GUILD_ID` ergänzt. `DISCORD_BOT_TOKEN` und `DISCORD_BOT_READ_ENABLED=yes` sind für eine spätere genehmigte Einrichtung erforderlich. Nur Admins können den Zugriff aktiv prüfen; der öffentliche Widget-Pfad bleibt unverändert. Keine Nachrichten, Mitgliederlisten oder Schreibrechte werden genutzt. Der echte Bot-Zugriff ist noch nicht bestätigt.

## Praktische Abnahme 23.12.2026

- Render Production wurde nach Freigabe mit `fbcc9dd` neu bereitgestellt. Health und Readiness liefern HTTP 200. Der Twitch-Start meldet `invalid client`. Die im Render-Dienst gespeicherte Client-ID weicht von der Production-App ab. Korrektur und erneutes Konfigurationsdeployment benötigen die geschützte Eingabe und eine gesonderte Deployment-Freigabe. Die Secret-Zuordnung bleibt bis zum Token-Austausch unbestätigt.
- PR #171 und #172 haben bestandene Website-, Storage- und Secret-CI. PR #173 baut auf #171 auf und hat dieselben Prüfungen bestanden, einschließlich PostgreSQL-Profiltests. Authentifizierte Browserabnahme und separate Staging-/Production-Freigabe stehen aus.
- Im Neon-Snapshot nutzten vier Production-Verbindungen die neue Laufzeitrolle. Der alte Eigentümer hatte in den abgefragten Branches keine sichtbare Client-Verbindung, besitzt aber weiterhin Objekte. Ein Momentbild belegt keine vollständige Verbraucherfreiheit. Vor einem Widerruf geplante Jobs, Backups und weitere Dienste einzeln bestätigen.
- Im Staging-Branch wurden keine offenen YouTube-OAuth-Transaktionen gefunden. Die letzte gespeicherte Verbindungsänderung lag vor dem gemeldeten Browser-Inventurvorfall. Ohne Korrelationsnachweis lässt sich ein früherer Token-Austausch für genau diesen Vorgang nicht ausschließen.

## Phase 6–9 – gezielte Korrekturen 23.12.2026

- Medienkonverter: geschlossener Upload-Schutz gilt auch für konvertierte Ausgaben. Eigene vorhandene Audio- und Videodateien können als Quellen gewählt werden. Die Video-/Clipliste zeigt je Bereich die neuesten 100 Einträge. Native Ende-zu-Ende-Prüfung benötigt lokal PostgreSQL, FFmpeg und FFprobe.
- Stream Studio: Server-Preflight zeigt die einzelnen Prüfungen der gespeicherten Konfiguration. Der Check startet keinen Stream und schreibt nicht in OBS.
- Content Center: Planner zeigt eigene Publisher-Entwürfe mit Zielstatus und ermöglicht versionsgeprüfte Archivierung. Externe Veröffentlichung bleibt gesperrt.
- Analytics: fehlende und unbestätigte Werte bleiben leer. Echte bestätigte Nullwerte bleiben sichtbar. Instagram-Aggregate erzeugen keine künstlichen Nullwerte oder doppelten Medienzahlen.
- Twitch: öffentliche Client-ID für die Production-App in der Render-Konfiguration gespeichert, ohne Deployment. Die Zuordnung des gespeicherten Secrets muss beim echten Token-Austausch bestätigt werden. Der bisherige laufende Dienst verwendet die alte Konfiguration bis zum freigegebenen Deployment.
- TikTok: Migration 045 und Rollback bleiben separat freigabepflichtig. Vorher aktuelles verschlüsseltes Backup prüfen. Migration erhält vorübergehend CREATE im Schema und REFERENCES auf accounts(id), die Laufzeitrolle ausschließlich SELECT/INSERT/UPDATE/DELETE auf der neuen Review-Tabelle. Temporäre Rechte anschließend entfernen.
- Keine Production-Bereitstellung für Phase 4–9, keine öffentlichen Streams oder Posts. Instagram ohne Facebook beibehalten. Alte Neon-Rolle besitzt weiterhin Objekte; fehlende aktive Sitzungen belegen keine vollständige Verbraucherfreiheit. Google-Vorfall ohne eindeutige Transaktionskorrelation dokumentiert.

## Fortschrittsnachtrag – Launcher, Resend, PayPal und Website Studio, 25.12.2026

- **Launcher Production-Konfiguration:** Im laufenden Production-Dienst ist `LAUNCHER_BRIDGE_SECRET` vorhanden; `LAUNCHER_DEVICE_SIGNING_SECRET` fehlt. Im Render-Dashboard waren keine Environment Groups zum Verknüpfen verfügbar. Ein Pairing-Versuch endete mit `LAUNCHER_NOT_CONFIGURED`; es wurde keine Geräte-ID bestätigt und kein Geräteschreibvorgang nachgewiesen. Beim Prüfen des Render-Generators erschien ein nicht gespeicherter Testwert in der Tool-Accessibility-Ausgabe; der Entwurf wurde sofort abgebrochen, nicht gespeichert und nie deployed. OBS bleibt im Launcher pausiert, da das lokale Passwortfeld leer blieb.
- **Resend:** Lokal ergänzt wurde ein Admin-Mutationsendpunkt mit Origin-Prüfung, bestehender 10-Minuten-Admin-Elevation, festem Empfänger `cstaudy@googlemail.com`, Transaktionssperre gegen Doppelversand und Audit-Eintrag. Der Betreiber hat genau eine Testmail autorisiert, aber sie wurde noch nicht gesendet: die Änderung ist nicht deployed und es gab keinen Provider-Aufruf. Die synthetische Schutzprüfung bestand; Provider-Annahme/Zustellung ist offen.
- **PayPal:** Sandbox-/Live-Konfiguration wertet nun `PAYPAL_ENV` und `PAYPAL_MODE` gemeinsam fail-closed aus; widersprüchliche oder unbekannte Werte sperren den Checkout, `disabled` sperrt Bestellungen. Der lokale Konfigurationsvertrag bestand. Dies belegt weder eine Sandbox-Zahlung noch Refunds, Webhook-Signaturprüfung, Idempotenz oder eine vollständige Finanzverwaltung; diese Funktionen bleiben offen. Keine Zahlungen ausgelöst und keine DB geändert.
- **Website Studio und Datenbank:** Der Production-Datenbankendpunkt wurde in dieser Arbeit nicht sichtbar gemacht; die tatsächliche Production-DB-Identität ist daher unbestätigt. Der bekannte Neon-Kandidat ist kein Beleg für die laufende Produktionszuordnung. Die Website-Studio-Draft-Migration wurde weder registriert noch angewendet; keine Migration oder Berechtigungsänderung erfolgte.
- **Render-Kapazitätsmomentaufnahme:** Die lesenden Production-Metriken für den vorhandenen Dienst lieferten im erfassten kurzen Fenster Speicherwerte von 46,6–57,8 MB (44,6–55,1 MiB) und einen einzelnen Bandbreitenwert von 0,64 MB. CPU-Samples waren sehr niedrig, aber die API lieferte weder Request-Zähler noch Instanzzählung. Diese dünne Momentaufnahme ist kein Lasttest und begründet keine sicheren Creator-/Projektkontingente.
- **Lokale Prüfung:** `test:admin-resend-mail`, `test-paypal-safety` und `git diff --check` bestanden. `npm run check` lief durch zahlreiche Verträge, brach jedoch beim Chromium-Layoutlauf wegen zerstörtem Ausführungskontext während einer Seitennavigation ab. Der isolierte Wiederholungslauf `test-public-design-browser.mjs` bestand anschließend: 58 HTML-Seiten, 174 Ansichten, null Axe-Verstöße. Das ist kein vollständiger erfolgreicher `npm run check`-Durchlauf und keine Production-Abnahme.
- **Freigabestand:** Keine Render-Variable geändert, kein Deployment, keine E-Mail gesendet, keine PayPal-Transaktion, keine Datenbankänderung und keine OBS-Verbindung. Beta, Einladungen, öffentliche Registrierung, Medienuploads und Live-Zahlungen bleiben geschlossen.

## Verbindlicher aktueller Stand – 25.12.2026

### Priorität

1. Website und Creator-Werkzeuge fertigstellen und praktisch abnehmen.
2. Sicherheitsarbeit und Plattformverbindungen parallel abschließen.
3. Administration, Resend, PayPal-Sandbox, Kapazität und Ressourcenübersicht vervollständigen.
4. Eine Beta samt Einladungsphase erst nach vollständiger Gesamtabnahme gesondert freigeben lassen. Die frühere Freigabe zur Einladungsphase ist zurückgestellt; keine Einladungen versenden und keine externen Creator freischalten. Öffentliche Registrierung, Medienuploads und Live-Zahlungen bleiben geschlossen.

### Production- und CI-Nachweis

- PR #186 / Navigation: Merge-Commit `2ed9d54314f9f4173407b3fa58699dc8d73cc4c0` wurde auf dem vorhandenen Render-Free-Dienst `srv-da5dhsmk1f9s738bf9a0` live bereitgestellt.
- PR #183 / Phasen 3–9: Head `5abf121c6e14447418f14ea00cbb6285b59b4f64`, zusammengeführt als `8a71a30e40394a3514c9f0aab90735c19248835f` und auf demselben Dienst live bereitgestellt. Das PR-Diff gegenüber `2ed9d54` änderte 29 Dateien, ohne Migrationen oder Umgebungsvariablen. Website checks #988, Secret scanning #97 und Media storage integration #99 bestanden.
- Deployment-Smoke: Health, Readiness und öffentliche Tool-Seiten antworteten 200. Der anonyme Browserlauf prüfte Titel, Navigation und Browserfehler, nicht angemeldete Aktionen.
- Der PR-CI-Persistenztest verwendete ein isoliertes PostgreSQL 18 mit synthetischen Daten. Der lokale Vollcheck bestand; lokaler Einladungstest benötigte ein ausdrücklich isoliertes Opt-in-Ziel, Bash/Docker-Refusal wurde unter Windows übersprungen.

### Reifegrad – technische Evidenz, keine Live-Account-Freigabe

Reifegrad 0–4 bleibt nach bestehender Definition. Der lokale authentifizierte Browserlauf mit synthetischen Creator- und Admin-Konten ist inzwischen bestanden. Für die in den Flows abgedeckten Werkzeuge gilt Reifegrad 3 für die isolierte praktische Funktionsabnahme; echte Production-Konten, Providerautorisierungen und Live-Betriebsfreigaben sind davon getrennt und nicht bestätigt.

| Bereich | Reifegrad | Nachweis und offene Abnahme |
| --- | ---: | --- |
| Creator Dashboard / Projektverwaltung | 3 | Angemeldeter synthetischer Creator-Flow, Projektanlage, Rollen-/Eigentümergrenzen, Abmeldung/Neuanmeldung und Wiederöffnung im Browser bestanden. |
| Design Studio / Universal Builder | 3 | Bundle-/Widget-Handoff und kontogebundene Markenprofil-/Bundle-Speicherung mit Wiederöffnung und Konfliktschutz praktisch geprüft. |
| Widget Studio | 3 | Browserflow für Erstellen, Speichern, Publikationswert, Reload, Konflikt- und Kontentrennung bestanden; Providerdatenquelle bleibt absichtlich deaktiviert, wo nicht autorisiert. |
| Audio Studio | 3 | Mixdown erstellt, in die synthetische Medienbibliothek gespeichert, heruntergeladen und an Cut Studio übergeben; native MP3-Ausgabe geprüft. |
| Cut Studio | 3 | Authentifizierter Projekt-/Clip-Speicherflow, Bearbeitung während eines Save und explizites erneutes Speichern geprüft. |
| Media Converter | 3 | Synthetisches Video lokal mit FFmpeg in H.264/AAC konvertiert und im isolierten Account persistiert; keine Production-Uploads verwendet. |
| Stream Studio | 2 | Preflight, Revisionen und sichere Speicherung geprüft; authentifizierte Wiederöffnung und OBS-Verbindung offen. |
| Scene Studio / Stream Maker | 3 | Browserflow für Duplizieren, Gruppieren/Ausrichten/Verschieben/Sperren, privates Speichern, Wiederöffnung und Bundle-Kopie bestanden. |
| OBS / CFS Launcher | 1 | Sicherheits-/Renderer-Verträge bestanden; lokaler OBS-Port und echtes Geräte-Pairing nicht abgenommen. Keine öffentlichen Streams. |
| Content Center / Creator Planner | 2 | Entwurfs-, Versions-, Archivierungs- und Zeitplanverträge geprüft; Konto-Wiederöffnung im Browser offen. |
| Analytics / Integration Center | 2 | Konto-gebundene Projektionen, Status und synthetische Kennzahlen geprüft; echte Providerdaten und Synchronisierung offen. |
| Admin / Rechte | 3 | Synthetischer Admin-Login, Adminroute und Session-Wiederanmeldung im isolierten Browser bestanden. Kein Production-Owner-Zugriff oder Admin-Schreibvorgang ausgeführt. |
| Resend | 2 | Production meldet Verifizierungs-/Recovery-Mail verfügbar; tatsächliche Zustellung an autorisierten Testempfänger nicht geprüft. |
| PayPal-Sandbox | 1 | Sicherheits-/Disabled-Billing-Verträge bestanden; echte Sandbox-Bestellung/Erfassung nicht durchgeführt. |

### Betrieb und Sicherheit

- Render blieb im Free-Tarif mit einer konfigurierten Instanz. Beobachtete Speicherwerte lagen in wenigen Samples etwa bei 51–97 MB; CPU-Limits waren 0,15 vCPU. HTTP-Latenz-/Requestmetriken und Instance-Count-Metrik waren leer. Diese dünne Stichprobe reicht nicht für belastbare Kontingente oder Lastfreigabe.
- Production-Variablennamen für Resend, PayPal, Twitch, TikTok und Datenbankzugang sind vorhanden; das belegt weder gültige Werte noch erfolgreiche Providerautorisierung. Keine Variablen wurden bei PR #183 geändert.
- Twitch-Secret-Rotation und echter Token-Refresh bleiben offen. Betreiber muss das neue Secret direkt in Render speichern; kein Wert in Chat/Logs. Deployment nach Speicherung nur mit gesonderter Freigabe.
- Separate lokale Testinstanz: der loopback-only PostgreSQL-18.6-Cluster auf Port 63247 wurde für den nachfolgenden praktischen Testlauf bereitgestellt; Details und Status stehen im neuesten Abschnitt unten.

### Praktische Werkzeugabnahme – isolierter Lauf 25.12.2026

- Bereitgestellt wurde ein separater PostgreSQL-18.6-Cluster ausschließlich auf Loopback-Port `63247` mit der Wegwerfdatenbank `cfs_ci`. Die registrierte Migrationstabelle enthält 43 Einträge bis zur im Arbeitsstand registrierten Migration 047. Keine Staging- oder Production-Datenbank wurde angesprochen.
- `scripts/test-authenticated-browser.mjs` bestand mit synthetischen Creator- und Admin-Konten: 58 Website-Seiten, vier Viewports (Desktop, Laptop, Tablet, Smartphone), 464 Browserchecks. Login, CSRF-/Passwortablehnung, Rollen, Logout/Neuanmeldung, Website-Studio-Entwurf und Wiederöffnung, Audio→Cut-Handoff, Cut-Speicher-Rennen, Widget-Werte, Szenengruppen/Duplikate, Stream-Maker-Bundles, Universal Builder, private Entwürfe/Kontentrennung und geschlossene Checkout-/Einladungsaktionen waren enthalten. Keine Shop-/Creator-Veröffentlichung, Zahlung oder Einladung wurde ausgelöst.
- Die ersten Browserlauf-Startversuche stoppten kontrolliert wegen fehlender Website-Studio-Zusatzschema-Tabellen. Die drei bereits vorhandenen Draft-SQL-Dateien wurden danach nur in `cfs_ci` angewendet; der unveränderte Browsertest lief anschließend durch. Das war ein Testumgebungs-Vorbedingungsfehler, kein Produktfehler.
- Native synthetische Exportläufe bestanden: Audio als MP3; Clip-Export zweimal mit H.264/AAC, 1080×1920; Timeline-Ausgabe mit Video, Audio und Overlay-Prüfung; erneuter Export überschreibt bestehende Dateien nicht und Abbruch/fehlende Quelle werden behandelt. Der Medienkonverter erzeugte ein synthetisches Quellvideo, konvertierte es lokal und speicherte das Ergebnis in der isolierten Testbibliothek. Uploadpfad war lokal und getrennt.
- In der Produktionsarbeitskopie liegen noch 12 kleine Dateien aus einem früheren synthetischen Cleanup-Test unter `assets/uploads/`, alle mit derselben synthetischen Account-ID. Ein genau begrenzter Löschversuch für diese 12 Dateien wurde durch die automatische Sicherheitsprüfung blockiert. Keine andere Datei wurde entfernt; diese Artefakte sind untracked und müssen vor einem Commit manuell geprüft/bereinigt werden.
- OBS/Launcher-Hardware-Pairing, echter Twitch-Token-Refresh, Resend-Zustellung an einen ausdrücklich freigegebenen Testempfänger, PayPal-Sandbox-Transaktion sowie belastbare Last-/Kapazitätsgrenzen sind weiterhin offen. Für den lokalen OBS-Port wird keine Firewalländerung vorgenommen. Keine echten Provideraktionen oder Production-Schreibvorgänge erfolgten.
- Die Daten des lokalen Testclusters bleiben für reproduzierbare Folgeprüfungen erhalten; der PostgreSQL-Prozess wurde nach Abschluss kontrolliert gestoppt. Das Cluster enthält ausschließlich synthetische Testdaten.
- Lokale No-DB-Lastprobe bestand bei 1/10/25/50 parallelen synthetischen Nutzern; keine HTTP-Fehler, erwartete 401-Antworten auf geschützte Integrationsdaten. Bei 50 Nutzern lag der p95 der öffentlichen Seitenantworten bei ca. 196 ms. Eine separate 60-Sekunden-Stabilitätsprobe bestand mit 228 Requests, 57 Samples, null Fehlern, 82.7 MB maximalem Prozess-RSS und ohne Zunahme von Handles. Das ist eine lokale No-DB-Baseline, keine Kapazitätszusage für Production oder datenbankgestützte Creatoraktionen.
- Datenbankgestützte Loopback-Messung mit einem synthetischen `example.test`-Konto bestand ebenfalls: 58 Seiten p95 ca. 97 ms; 100 Readiness-/Health- und Shopkatalog-Anfragen mit HTTP 200; 100 authentifizierte Integrationsstatus-Abfragen mit HTTP 200 (p95 ca. 19 ms); 100 anonyme Abfragen korrekt mit HTTP 401. Logout widerrief die synthetische Sitzung. Prozess-RSS/CPU wurde in diesem Modus nicht gemessen. Keine Nutzer- oder Projektkontingente lassen sich aus diesen kurzen lokalen Messungen als Production-Kapazitätsgrenze ableiten.

### Launcher-Designsystem und Guide – 25.12.2026

- Arbeitsgrundlage: Production-Commit `0e4de84bf8de047dfdc17874cc6a8b996de27502`, isolierter Branch `feat/launcher-design-system-20261225`. Ältere Arbeitskopien blieben unverändert.
- Die bestehende gemeinsame Referenz-Stylesheet-Struktur wurde beibehalten. Die Launcher-Farbwerte für Navy, Flächen, Cyan, Text und Muted-Ton sind jetzt in den vorhandenen gemeinsamen Tokens abgebildet; vorhandene Studio-Layouts und Werkzeugabläufe wurden nicht ersetzt. Cache-Versionen der geänderten Assets wurden angehoben.
- CFS Guide: Fensterverschiebung per Maus und Pfeiltasten, minimierter Zustand, Schließen/Wiederöffnen, Positionsreset und lokale Persistenz von offen/minimiert/Position ergänzt. Verschieben und Wiederladen begrenzen das Fenster auf den sichtbaren Viewport; Textverläufe und Zugangsdaten werden dabei nicht gespeichert. Die bestehende lokale Deaktivierung bleibt erhalten.
- Verifikation: `npm ci --ignore-scripts` ohne gemeldete Schwachstellen. Die lokale `npm run check`-Kette lief bis zum erfolgreichen Abschluss. Danach erneut gezielt geprüft: 58 Website-Seiten / 174 Browseransichten, null Axe-Verstöße, 35 Guide-Fälle, 15 responsive Control-Fälle und 11 Phase-35-Workspace-Fälle. Screenshots und Bericht wurden lokal außerhalb des Repositories erzeugt. Keine Live-Website, Datenbank oder Produktionskonfiguration geändert.
- Status: PR #190 wurde nach erfolgreicher Website-CI und Secret-Scan zusammengeführt und auf dem bestehenden Render-Production-Dienst bereitgestellt. Live-Commit `c5281633bc7e1762b833da403f527cba5e43b766`; Health und Readiness antworteten mit HTTP 200. Der PR-190-Livecheck blieb anonym; geschützte Admin-/Creator-Aktionen wurden nicht als live abgenommen.

### Verständlichkeit und mobile Guide-Korrektur – Folgearbeit 25.12.2026

- Die Live-Visualprüfung von PR #190 fand einen konkreten mobilen UX-Fehler: Der geöffnete CFS Guide lag als festes Overlay über Seiteninhalten. Im isolierten Folgebranch `feat/website-user-copy-20261225` liegt der Guide auf Smartphones jetzt im Dokumentfluss; das Touch-Verschieben verschiebt nur den Guide innerhalb seines eigenen Bereichs. Desktop-Maus-/Tastaturbewegung und bestehende Zustandsspeicherung bleiben erhalten.
- Auf der Startseite sind Social-, YouTube-, Instagram- und TikTok-Links unter dem klaren Menüpunkt „Kanäle“ gruppiert. Shop, Creator Suite, Live und Community bleiben direkt erreichbar. Die Mobile-Menüabstände wurden gegen die tatsächlich kaskadierenden Home-Styles korrigiert.
- Bestehende Guide-Cache-Versionen wurden auf v7 angehoben. Geänderte Bereiche: `assets/css/cfs-guide-v5.css`, `assets/js/cfs-guide-v5.js`, `assets/css/cfs-r104-home.css`, `index.html`, betroffene Seitenreferenzen und die Regressionstests.
- Nachweis: `scripts/test-mobile-guide-overlap.mjs` PASS (37 Fälle, Login/Support/Account bei 320/360/390/430/768/1024/1440 px, Guide-Touchdrag ohne Überdeckung, Desktopdrag/Tastatur, Minimize/Close/Reset/Wiederöffnung und Navigation, Mobile-Menü). Zusätzlich `test-public-home`, `test-cfs-design-system`, `test-html-integrity` und `test-responsive-contract` PASS. Lokale Vorher-/Nachherbilder liegen außerhalb des Repositories im Temp-Ordner; anonyme Tests enthalten keine privaten Kontodaten.
- Status: Folgearbeit ist lokal geprüft, noch nicht gepusht oder bereitgestellt. Einziger geöffneter Scope ist diese UX-Korrektur; Dashboard- und Admin-Produktionsscreenshots benötigen eine autorisierte Sitzung und wurden in diesem anonymen Lauf nicht erzeugt. Beta, Einladungen, öffentliche Registrierung, Medienuploads und Live-Zahlungen bleiben geschlossen.

### Prioritätenwechsel und Creator-Navigation – 28.12.2026

- Arbeitszweig: `feat/website-nav-admin-mobile-20261228`, frischer Worktree auf dem bestätigten Production-Commit `c0a4faf9ce09f51e3a931a72049f124c04ae4734`. Andere Arbeitskopien blieben unverändert.
- Navigation lokal vereinfacht: Auf Standardseiten der Creator Suite wird die vorhandene globale Seitenleiste zur einzigen primären Routenavigation. Das zuvor doppelte, umfangreiche Header-Menü samt funktionslosem separatem Mobile-Menüknopf wird aus visueller und Tastaturnavigation genommen; Logout bleibt im Kopfbereich erreichbar. Seitenleiste gruppiert jetzt Dashboard, Meine Tools, Stream Studio, Verbindungen und Account/Einstellungen. Spezialisierte Editor-Navigationen bleiben unberührt.
- CFS Guide und Launcher-Design wurden nicht geändert. Die 496 Designhintergründe und PR #195 wurden nicht in diesen Branch übernommen oder verändert. Die unfertige Elementbibliothek und ihre 17.856 erzeugten Grafikdateien blieben in der alten Arbeitskopie unangetastet und nicht gestagt.
- Verifikation im frischen Worktree: `test-compact-creator-navigation.mjs` PASS (9 Browserfälle: Dashboard, Account, Launcher bei 390/768/1440 px; eine Navigation, aktives Ziel, sichtbarer Logout, kein horizontaler Überlauf, keine Browserfehler). `test-mobile-guide-overlap.mjs` PASS (37 Fälle); `test-html-integrity.mjs` PASS (64 Seiten, 1.162 lokale Seitenlinks, 1.699 lokale Ressourcen); `test-responsive-contract.mjs` PASS (68 Seiten, Breakpoints 980/760/520); `test-cfs-design-system.mjs` und `test-creator-module-catalog.mjs` PASS.
- Das Creator-Navigations-Browsertest-Fixture nutzt absichtlich synthetisches Markup für den Shell-Vertrag; es ist keine authentifizierte Produktionsabnahme. Geschützte Dashboard-/Admin-Inhalte konnten ohne Betreiberanmeldung nicht live geprüft werden. Keine Provider-Autorisierung, Secret-Rotation, Migration, Einladung, Zahlung, Push, Merge oder Deployment wurde ausgeführt.
- Nächster Schritt: vollständige Site-/Linkabnahme im sauberen Branch fortsetzen, danach authentifizierte Mobilabnahme des Admin-Bereichs. Twitch-Secret-Rotation bleibt ein gesonderter Sicherheitsvorgang und benötigt sichere Eingabe im Provider-/Render-Dialog; keine Werte in Chat oder Protokoll.

### Konkrete Korrekturen – Navigation, Markenschreibweise und Admin-Mobilmenü – 28.12.2026

- Creator Planner, Analytics und Medien-Konverter sind der primären Fläche „Meine Tools“ zugeordnet. Die Navigation markiert diese Ziele nun korrekt; der Regressionstest prüft alle fünf Hauptziele und sechs Beispielrouten bei 390, 768 und 1440 px (18 Fälle bestanden).
- Sichtbare Markenvarianten wurden in 61 HTML-Dateien, der Launcher-Oberfläche, Mailbetreff/-texten sowie tatsächlich ausgegebenen Widget-, Game-, Publisher- und Produkttexten auf `cfs_zockt` vereinheitlicht. Technische Stream-Deck-Produktmetadaten und URL-/DB-Bezeichner blieben unangetastet. Der gemeinsame Wordmark-Stil nutzt keine CSS-Transformation.
- Admin Control und Admin Creator Control teilen jetzt eine responsive, tastaturbedienbare Mobile-Navigation mit sichtbarem Menüschalter, Menüstatus und erreichbar bleibendem Logout. Der authentifizierte Login-/Navigation-/Logout-Flow mit synthetischem Admin PASS in GitHub CI mit isolierter PostgreSQL-18-Testdatenbank.
- Vollständiges lokales `npm run check` PASS; öffentliche Browsermatrix PASS (58 Seiten / 174 Ansichten, null Axe-Verstöße); Markenvertrag PASS (61 HTML-Dateien plus generierte Markentexte); HTML-/Ressourcenintegrität PASS (64 Seiten, 1.162 Links, 1.702 Ressourcen); Creator-Navigation PASS (18 Fälle); Admin-E-Mail-Vertrag, Publisher-Preview und Creator-Studio-Verträge PASS. GitHub Website checks run 1025 und Secret Scan run 132 PASS. Der authentifizierte CI-Test zeigte zunächst, dass das gemeinsame R14-Stylesheet den Admin-Kopfbereich versteckt; eine nur auf die zwei Admin-Seiten begrenzte CSS-Regel behob den Fehler.
- PR #196 bleibt auf dem Production-Zielbranch geöffnet, ungemergt und ohne Deployment. PR #195 sowie die 496 Hintergrundvarianten wurden nicht verändert. Der lokale Browserpfad war nicht nutzbar; die geschützte Admin-Abnahme erfolgte über die vorhandene authentifizierte GitHub-CI-Matrix, nicht über künstlich erzeugte HTML-Seiten. Kein reales Konto abgemeldet, keine Providerverbindung autorisiert und keine Produktionskonfiguration geändert.

### Ergänzung – Markenschreibweise und Vorlagenqualität – 28.12.2026

- Verbindliche sichtbare Markenschreibweise: `cfs_zockt` (klein, zusammenhängend, mit Unterstrich). Sichtbare Website-, Launcher-, Studio-, Navigations-, Titel-, Footer- und E-Mail-Texte sowie Branding-Elemente prüfen. Technische IDs, URLs, Datenbankschlüssel und externe Plattformnamen unverändert lassen, sofern keine konkrete technische Notwendigkeit belegt ist. Keine CSS-Großschreibung für den Markennamen.
- Priorität bleibt: Website und Navigation fertigstellen, Plattformanbindungen und Sicherheit parallel abnehmen, danach mobile Administration. Die Vorlagen- und Designbibliotheksabnahme folgt anschließend; bis dahin keine umfangreichen Asset-Builds.
- Bei der späteren Vorlagenabnahme alle bestehenden Vorlagen in Universal Builder, Design Studio, Stream Maker, Widget Studio, Scene Studio, Stream Studio und Website Studio praktisch öffnen. Grafische Qualität, Transparenz, Zuschnitt, Ausrichtung, Ebenen und Varianten prüfen; Fehler gezielt korrigieren.
- Die 31 bestehenden Designfamilien mit 16 Varianten je Familie (496 Kombinationen) gegen Originalmotive und vorhandene Paletten prüfen. Vorschau, gespeicherte Projektvariante, gerenderte Arbeitsfläche und echter Export müssen übereinstimmen. Keine erzwungenen Logos/Schriftzüge und keine erfundenen Varianten. Originaldateien und Benutzerprojekte schützen.
- Vorlagen modular aus Hintergründen, Rahmen, Overlays, Panels, Logos, Texten und Widgets aufbauen. Auswahl, Position, Skalierung, Ausrichtung, Reihenfolge, Sperren, Sichtbarkeit, Farbe, Austausch und Entfernung getrennt prüfen. Geeignete OBS-Browserquellen ohne öffentlichen Stream abnehmen.
- Für jede Vorlagenart speichern, schließen/neu anmelden, wiederöffnen und Exportdatei tatsächlich öffnen. Repräsentative Vorher-/Nachher-Bilder und Exportnachweise lokal bereithalten. Bibliothek, Suche, Kategorien und Filter nur anhand vorhandener Originaldateien vervollständigen; Speicherbedarf vor jedem größeren Build prüfen.
- Keine Vorlagen- oder Werkzeugfunktion als fertig melden, solange tatsächliche Bedienung und Projektpersistenz/Export nicht belegt sind. Migrationen 048 und 049 getrennt behandeln; Rehearsals und Rollbacks erhalten, aber keine Produktionsmigration ohne Backup und gesonderte Freigabe. Beta, Einladungen, öffentliche Registrierung, Production-Uploads und Live-Zahlungen bleiben gesperrt.
- Status dieses Nachtrags: Anforderungen und Reihenfolge dokumentiert; Markenschreibweise und Vorlagenfamilien noch nicht seitenweit visuell abgenommen. Keine Designassets oder bestehenden Projekte wurden geändert.

### Navigation Production und Admin-PWA – 29.12.2026

- PR #196 wurde nach erfolgreicher Website-CI und Secret Scan in den bestehenden Production-Zielbranch gemergt. Merge-Commit `5235c1256d4a979226c126617a5a27baee8de789` wurde kontrolliert auf dem vorhandenen Render-Service bereitgestellt. `/api/health` und `/api/ready` antworteten mit HTTP 200 und meldeten diesen Commit.
- Live-Browserprüfung der öffentlichen Start- und Loginseiten auf 1365px und 390px: HTTP 200, sichtbare Schreibweise `cfs_zockt`, keine horizontale Überbreite und keine Browserfehler. Der Live-Check war anonym; geschützte Admin-Aktionen wurden dadurch nicht abgenommen.
- Nach PR #196 wurde ein isolierter Folge-Worktree auf dem Production-Merge angelegt. Dort ist eine Admin-PWA-Grundlage vorbereitet: eigenes Manifest und Installationsprompt für Admin-Seiten, ein neutrales Offline-Fallback und ein eng begrenzter Service Worker. Das generische Offline-Fallback kommt direkt aus dem Worker-Code; Cache Storage wird nicht verwendet und Admin-HTML, Sitzungen sowie `/api/`-Antworten werden nicht gespeichert.
- Lokale Browserprüfung mit einer frischen, nicht authentifizierten Chromium-Sitzung: Admin-Zugriff blieb auf Login beschränkt, Manifest und Worker wurden ausgeliefert, Viewport 390px ohne horizontale Überbreite, Offline-Navigation zeigte nur den neutralen Hinweis. Vertrags-, Admin-Readiness- und Assetprüfungen bestanden.
- Der PWA-Folgebranch ist noch nicht gemergt oder bereitgestellt. Vollständige mobil-authentifizierte Verwaltungsabläufe und Installation auf einem realen Smartphone sind noch nicht abgenommen. Keine Admin-Anmeldung, Secret-Rotation, Providerautorisierung, Datenbankmigration, Einladung, Zahlung oder Produktionskonfigurationsänderung erfolgte in diesem Folgebranch.
- Folgebranch: `feat/mobile-admin-pwa-20261229`, latest code commit `d8f039ebae98db36c59f94b12031f8a1ee3aa3ce`. Die Website-CI (1032), Secret Scan (139) und Media Storage Integration (117) sind erfolgreich abgeschlossen. Der erste Website-CI-Versuch schlug ausschließlich wegen eines nicht portablen Node-/Pfadstarts im neuen Browsercheck fehl; der Test wurde auf `fileURLToPath` und PATH-Auflösung umgestellt und besteht jetzt lokal sowie in CI. PR #198 bleibt Draft, bis angemeldete mobile CRUD-Abläufe und ein reales Smartphone abgenommen sind. Rücknahme vor Merge: Branchänderungen verwerfen; der Production-Merge-Commit bleibt davon unberührt.

### Ecosystem-Integration – lokale Identity- und Music-Feedback-Spikes – 29.12.2026

- Getrennte Worktrees auf den passenden aktuellen Basen erstellt; die alten schmutzigen Website-, CFScord- und CFS-AI-Worktrees blieben unverändert. Website-PR #203 (`2109678`) zielt auf `security/production-neon-tls-20261125`; CFScord-PR #4 (`a6fcea8`) zielt auf `develop/phase-7-production`. Beide PRs sind Draft, ungemergt und ohne Bereitstellung.
- Website-zu-CFScord-Codeprotokoll: Ed25519-signierter Autorisierungscode, 120-Sekunden-Ablauf, einmalige atomare Einlösung, exakte Client-/Produkt-/Callbackbindung, PKCE S256, bestätigte E-Mail und bindende aktive Website-Session. CFScord prüft Callback-State, PKCE, Assertion-Signatur und Ablauf, verlangt für die erste Verknüpfung ein bereits angemeldetes CFScord-Zielkonto und weist eine Identität ab, die einem anderen CFScord-Konto gehört. Rollen und Anbieterrechte werden nicht übertragen. Beide Anwendungen verweigern das lokale Protokoll in Production.
- Nachweis: lokale Protokolltests bestanden; die Website-Draft-Codetabelle wurde auf isoliertem PostgreSQL 18 in einem temporären Schema mit zwei synthetischen Konten geprüft. PKCE, Zielbindung, Replay-Abweisung und Widerruf der Website-Session bestanden. Der authentifizierte Website-18-Lauf prüfte 59 Seiten in vier Viewports, einschließlich des neuen Music-Feedback-Bereichs, und meldete 0 Accessibility-Befunde. Das ist noch kein vollständiger interaktiver Website→CFScord-Browser-Login mit beiden CFScord-Konten; diese Abnahme bleibt offen. Der Website-SQL-Entwurf und CFScord-ExternalIdentity-SQL sind nicht im Migrationsmanifest und wurden nicht auf dauerhafte Datenbanken angewendet.
- CI-Status bei Erstellung: Website checks und Secret scanning liefen; Media storage integration bestand. CFScord `npm test` bestand mit 338 Tests und `npm run build` bestand lokal. PR #4 zielt auf `develop/phase-7-production`, während die vorhandene CFScord-CI nur Pull Requests gegen `main` auslöst; für diesen Zielbranch liegt deshalb noch kein GitHub-CI-Lauf vor.
- Lokaler CFS Compute-Validator bestand 392 Tests. Kein Ollama-/Modelldienst oder lokaler Modellbestand war vorhanden; keine Inferenz wurde ausgeführt und kein Modell heruntergeladen. CFS-AI-Befehle im Music-Feedback-Entwurf sind regelbasiert und ausdrücklich nicht als Modell-KI ausgewiesen.
- Music Feedback Studio ist ein lokaler Browser-Prototyp: synthetische Audiodatei, Zeitmarken-Notiz, IndexedDB-Speichern/Wiederöffnen und JSON-Notizexport bestanden. Kein serverseitiges, konto-gebundenes oder an CFScord-Mitglieder freigegebenes Musikarchiv; gemeinsames Review, echte Community-Bewertungen, Zusammenfassung realer Bewertungen und KI-Verbesserungsvorschläge sind offen.
- Nächste Schritte: vollständige lokale Browser-Autorisierung mit zwei synthetischen Konten und Consent-/Abbruch-/Ablauf-/Replay-/Falschkonto-/Sessionwiderruf-Flows; danach Produktberechtigungen und Kontentrennung praktisch belegen. Separat klären, wie CFScord-CI für den Zielbranch ausgeführt wird. Für echte Modellinferenz ein bereits verfügbares lokales Modell nachweisen, sonst bis zu einer ausdrücklichen Download-/Ressourcenfreigabe keine große Installation starten. Music Feedback erst nach Sicherheits-, Schema- und Kontotrennungsdesign um konto-gebundene Speicherung und Freigabe erweitern.

### Fortschritt – lokale KI-Bridge und CFScord-CI-Fehler – 29.12.2026

- Ursache von CFScord Run 52590009284: beide Jobs wurden von GitHub vor dem Start wegen Account-Billing/Spending-Limit abgelehnt. Die Annotations weisen keinen Quellcode-Testfehler aus. 341 CFScord-Unit-Tests und Prisma/TypeScript `typecheck` bestehen lokal mit einer Loopback-Test-DATABASE_URL. CFScord-CI bleibt remote blockiert, bis GitHub den Runner wieder zulässt; Sicherheitsprüfungen bleiben unverändert.
- Lokale Modellprüfung (Experiment, kein Produktbestandteil): CPU-/integrierte Radeon-Umgebung, 15,4 GiB RAM, 5,2 GiB frei, 22,6 GiB freier Systemdatenträger. `llama.cpp` b13793 (MIT, von ggml.org; Winget-Paket-Hash verifiziert) und `ggml-org/Qwen3-1.7B-GGUF:Q4_K_M` (1,28 GB, Apache-2.0) sind lokal installiert. Tatsächliche CLI-Inferenz auf CPU ergab ca. 20 Tokens/s. Modellserver-Tests banden nur an 127.0.0.1 und verwendeten einen temporären API-Key; der Server und Key wurden nach dem Test beendet/entfernt. Die installierten Dateien bleiben erhalten.
- Lokale Modell-Testadapter bleiben deaktiviert und getrennt im `scripts/experiments/`- beziehungsweise CFScord-`experiments/`-Pfad. Sie sind nicht in Website- oder CFScord-Laufzeitrouten eingebunden. Production-, Provider- und Modellverbindungen bleiben aus. Die isolierten Adaptertests prüfen weiterhin ausschließlich fail-closed-Konfiguration, begrenzte Anfragen und neutrale Fehler.
- Realer Loopback-Experimentnachweis: das Modell antwortete über die getrennten Testadapter; je eine synthetische Review-Frage, keine Kontodaten. Qwen3-Reasoning wurde mit `chat_template_kwargs.enable_thinking=false` deaktiviert, damit die kurze Testantwort nicht vom Reasoning-Tokenbudget aufgebraucht wird. Dieser Nachweis autorisiert keine Produktintegration.
- Website `npm run check` bestand nach den Adapter-/UI-Änderungen. Vollständiger interaktiver Website→CFScord-Login mit zwei isolierten, eingeloggten Konten sowie Consent/Abbruch/Ablauf/Falschkonto/Widerruf ist weiterhin offen; vorhandene PG-Prüfung deckt nur Issuer-Code/PKCE/Replay/Sitzungswiderruf ab. Keine dauerhafte DB-Migration oder Production-Bereitstellung.
- Music Feedback bleibt vorerst lokaler Browser-Prototyp; serverseitige kontogebundene Bibliothek, CFScord Music World, Freigaben, echte Reviews und KI-Auswertung sind offene nächste Entwicklungsaufgaben.
- Korrektur gemäß Ecosystem-Dauerauftrag 1: keine fremden vortrainierten Modelle oder KI-APIs als Produktintegration. Website-CFS-AI-Seite bleibt pausiert; der Testadapter und Testcode wurden in experimentelle Ordner verschoben. Keine Modell- oder Installationsdateien gelöscht.

### Ecosystem-Entwicklungsauftrag 2 – Stand 30.12.2026

- Tatsächliche Draft-Heads geprüft: Website PR #203 `206502d` (`feat/ecosystem-identity-spike-20261230`), CFScord PR #4 `18c937e0f8b11d3ed7462c997eb63ffae33b001d` auf `develop/phase-7-production`, CFS AI PR #19 `f5e344eb20f830f115554aa1a8fd1fc85902a8f3`. Alle drei bleiben Drafts, ungemergt und ohne Bereitstellung. Das im Auftrag genannte Website-Ausgangs-Commit war beim ersten lokalen Abgleich nicht aktuell; der Remote-Branch wurde anschließend sicher auf `37c320d` aktualisiert. `docs/operations/ECOSYSTEM_MEDIA_LIBRARY_DRAFT.md` ist jetzt vorhanden und wurde als lokale-only, fail-closed Medienfreigabevorgabe berücksichtigt.
- Website → CFScord: vollständiger lokaler Browserablauf mit zwei synthetischen Konten und getrennten PostgreSQL-18-Datenbanken bestanden. Consent, Cancel, Session-Widerruf vor Consent, explizite Verknüpfung, erneute Anmeldung, Fremdkonto-Sperre und Verknüpfungswiderruf geprüft. CFS Knowledge v1 wird von beiden authentifizierten Anwendungen lokal über getrennte HMAC-Produktschlüssel genutzt. Kein privater Profilkontext wird an die Knowledge Engine gesendet.
- Music Feedback Phase B/C – lokaler Entwicklungsumfang: Music Feedback kann vorhandene eigene Audio-Assets suchen und auswählen; neue Uploads gehen ausschließlich über die bestehende sichere Upload-Schnittstelle samt Gate und Quoten. Kontogebundene Projekte referenzieren Audio-Asset-IDs; Titel, Reihenfolge und zeitmarkierte Notizen werden mit Optimistic Version Check gespeichert. Projektlöschung erhält die Bibliotheksdateien. Referenzierte Assets können nicht gelöscht werden. Lokaler PostgreSQL-18/Browserablauf mit zwei Konten bestand einschließlich Upload, Auswahl, Speichern, Neuladen/Wiederöffnen, Fremdkonto-Zugriff, konkurrierendem Update und referenzgeschütztem Löschen.
- Der additive SQL-Entwurf liegt unter `docs/operations/ECOSYSTEM_MUSIC_FEEDBACK_DRAFT.sql`, ist absichtlich nicht im Migrationsmanifest und wurde nur auf der temporären lokalen Testdatenbank angewendet. `CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED=local` funktioniert nur bei Loopback, in Nicht-Production und ohne Render. Production bleibt deaktiviert.
- CFS Knowledge bleibt deterministische, quellenbelegte Retrieval-/Antwortverarbeitung; keine fremden Modelle oder KI-APIs verwendet. CFS AI-Knowledge-Erweiterung: Unicode/Deutsch-Englisch, Stoppwörter, Ambiguität, Widerspruchssuche ohne Ergebnislimit, Quellenprüfung/Freigabe und SQLite-Wiederöffnung sind in PR #19 dokumentiert und lokal getestet. PostgreSQL bleibt ein nicht registrierter Entwurf.
- Website `npm run check` auf dem um Music Feedback erweiterten Stand durchlief die vorhandenen Vertrags-, HTML-, Responsive- und Browserchecks ohne angezeigten Fehlschlag; die isolierte PostgreSQL-18-Wiederholung stoppte zunächst korrekt am stale source fingerprint des CFS-AI-Bundles. Secret Scan des vorherigen Heads bestanden. CFScord-Unit-Tests (343), Typecheck und Build bestanden lokal. GitHub Actions für den neueren CFScord-Head endete vor dem ersten Workflow-Schritt; Logs sind nicht verfügbar. CFS AI lokaler unittest-Lauf: 133 Tests, 90 bestanden und 43 durch bestehende Umgebungswachen übersprungen; kein Guard wurde verändert. Website CI am Commit `206502d` schlug wegen eines 5-Sekunden-Wartefensters beim Guide-Zustand nach Seitenwechsel fehl; das Wartefenster wurde auf 15 Sekunden erhöht und der lokale 37-Fälle-Lauf bestand. Neue GitHub-CI steht aus. Keine Spending-Limits oder Sicherheitsprüfungen umgangen.
- Fehlerbehebung im abschließenden E2E: PostgreSQL `RESTRICT` konnte die Audio-Asset-Löschung mit SQLSTATE 23001 abweisen, obwohl der Vorab-Referenzcheck keine Zeile fand. `deleteAsset` bildet den FK-Schutz jetzt konsistent auf `ASSET_IN_USE`/409 ab; der erneute PostgreSQL-18-/Browserlauf bestand einschließlich Löschen des Projekts und danach des unreferenzierten synthetischen Assets.
- Noch offen: produktübergreifende Medienfreigaben und versionierte Media API, CFScord Music World, widerrufsfeste Medienübertragung, parallele Feedback-Reviews/Community-Bewertungen, echte Bewertungsaggregation, quellengebundene CFS-AI-Feedbackanalyse, UI für Track-Entfernen/Sortieren, Geräte-/Zugriffsmatrix sowie vollständige CI auf aktuellen Heads. Keine externen Konten oder öffentlichen Uploads verwendet.
- Browserrunner materialisiert für die CFS-AI-Quellprüfung die expliziten Git-Commit-Dateien, prüft deren Digest und das zitierte Evidence-Excerpt und schreibt keine Arbeitsdateien als Beweis um. CFS AI PR #19 aktualisierte die veralteten Pins; der aktuelle vollständige isolierte PostgreSQL-18-/Browserlauf bestand.

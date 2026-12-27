# CFS Zockt – Masterplanergänzung: CFS AI Website Intelligence

**Stand:** 26.12.2026  
**Basis:** `cstaudy/CFS-zockt-Website-Neu` `main` bei `1419719f1b6812a2add5f267b179d5a24cf43237`  
**Branch:** `codex/cfs-ai-website-intelligence`  
**Status:** Implementierte Teilstufen auf dem Feature-Branch; nicht live deployed.

## Ziel und Grenzen

CFS AI soll vorhandene Website-Funktionen über eine sichere, deutschsprachige Command Engine auffindbar und bedienbar machen. Der Website-Browser ist die Ausführungsgrenze. Bestehende APIs, Session- und Rollenprüfungen bleiben maßgeblich. Kein beliebiges Shell-, SQL- oder Code-Interface. Eine optionale lokale KI darf später nur strukturierte Vorschläge an dieselbe feste Aktionsliste liefern.

Diese Ergänzung betrifft ausschließlich CFS-zockt-Website-Neu und unmittelbar nötige, strukturierte Schnittstellen. CFS Compute bleibt ein separat gestarteter, loopback-gebundener Prozess. Kein kostenpflichtiger KI-Dienst, Produktionsdeploy, Datenbankmigration, Freischalten öffentlicher Registrierung, Uploads oder Live-Zahlungen ist Teil dieser Arbeit.

## Bestandsaufnahme

| Bereich | Aktueller Befund | Konsequenz |
| --- | --- | --- |
| Website-Basis | `main` ist Commit `1419719`; vorhandene lokale PR-Arbeitskopien sind kein Produktionsstand. | Feature-Branch basiert direkt auf dem frisch abgerufenen `origin/main`. |
| CFS Guide | Der gemeinsame Shell lädt `assets/js/cfs-ui-v18.js` (konsolidierter Guide); ausgewählte Studios laden außerdem `cfs-guide-v5.js`, das wegen der bestehenden Root-Erkennung nicht doppelt rendert. `cfs-guide-journeys.js` ergänzt geführte Aufgaben. | Aktive Shell-/Guide-Fassung erweitern und Cacheversion anheben, keinen zweiten Guide bauen. |
| CFS AI | `pages/cfs-ai.html` und `page-cfs-ai.js` bedienen den bestehenden geschützten Admin-Bereich mit Templates, Chat, Proposals, Roadmap und Bridge. Das ist eine getrennte Projekt-/Admin-KI-Anbindung, keine Website-Command-Engine. | Admin-Architektur nicht in den öffentlichen Guide kopieren; bestehende Freigabe- und Proposal-Grenzen bewahren. |
| Audio Studio / Player | Lokaler Sample-Editor und serverseitige Presets sind vorhanden; Live-Mixer, Soundboard und Widget-Alert-Anbindung fehlen weiterhin. Kein freigegebener gemeinsamer Musikkatalog ist vorhanden. | Ein separater Browser-Player verwendet ausschließlich vom Nutzer explizit ausgewählte lokale Audiodateien. Er ändert weder Video-Uploads noch Creator-Medien-APIs. |
| Medienbibliothek | Creator-Medien arbeiten mit bestehenden privaten API-Routen und Upload-/Zugangsgrenzen. Es ist keine freigegebene gemeinsame Musikbibliothek oder Musiklizenzquelle nachgewiesen. | Vor Player-Implementierung muss eine autorisierte Quelle feststehen; niemals private Creator-Dateien global exponieren. |
| CFS Compute | Privates separates Projekt; README dokumentiert lokale, loopback-gebundene Inferenz und einen offenen v0.4 Bridge-PR. | Nur späterer optionaler strukturierter Adapter; keine Abhängigkeit für feste Befehle und keine öffentliche Ollama-/Compute-Verbindung. |
| Masterplanquelle | `CFS_MASTERPLAN.md` fehlt im aktuellen `main`; offene Website-PR #194 enthält eine neuere Fassung. | Diese scoped Ergänzung wird auf dem Feature-Branch geführt. Beim späteren PR-Review mit #194 zusammenführen; weder #194 noch seine Migration 049 wird hier übernommen. |

## Integrationsplan und Abnahmekriterien

| Phase | Status | Umsetzung und Abnahme |
| --- | --- | --- |
| 1. Bestandsaufnahme und Architektur | TEILWEISE | Website-3-Stand, Guide, CFS-AI-Adminbereich und Audio Studio inventarisiert. Offene Website-PRs #168, #189, #194 und #195 geprüft. Ältere Archivdateien sind in dieser Arbeitskopie nicht vorhanden und werden nicht spekulativ portiert. Vollständiges API-/Seiten-/Rolleninventar bleibt offen. |
| 2. Command Engine | TEILWEISE | Deterministischer Parser und allowlistete Website-Navigation bleiben aktiv. Musikbefehle werden über einen geprüften BroadcastChannel-Vertrag an den separaten Player gesendet. Daten-/Admin-Aktionen werden nicht ausgeführt. Rollen-/Berechtigungsprüfung und Bestätigungsablauf für spätere Schreibaktionen bleiben offen. Kein Code-, SQL- oder Shell-Interpreter. |
| 3. Music Engine | TEILWEISE | Separates Fenster mit lokal ausgewählten Dateien, Queue, Pause/Stop/Resume, Lautstärke, Skip, Repeat, Shuffle und browserlokalen gespeicherten Playlists (max. 50 Titel/100 MB je Playlist). Dateien werden nicht hochgeladen. Browser-Autoplay-Regeln bleiben maßgeblich; erster Start muss im Player direkt geklickt werden. System-/Browserabnahme der tatsächlichen Wiedergabe steht noch aus. Keine gemeinsame Website-Medienbibliothek, kein Stream-Intro-/SFX-Katalog. |
| 4. Website Intelligence | TEILWEISE | 49 eindeutige lokale Wissenseinträge decken aktive Websitebereiche, technische Zustände und Sicherheitsgrenzen ab. Der gemeinsame Katalog ist die einzige FAQ-Quelle; doppelte normalisierte Suchbegriffe werden getestet. Vorhandene Schnellhilfe wird wiederverwendet, wenn sie auf der Seite geladen ist. Öffentlicher Status wird über `/api/public/status` gelesen; weitere persönliche Daten bleiben an bestehende autorisierte Website-Ansichten gebunden. |
| 5. Support und Administration | TEILWEISE | Supportticket-Befehl öffnet den Supportbereich der bestehenden Adminoberfläche. Ticketlisten werden nicht vom Guide geladen; der vorhandene Admin-API-Zugriff bleibt serverseitig geschützt. Keine Ticketanalyse oder Schreibaktion im Guide. PR #168 bleibt separat zu berücksichtigen. |
| 6. Sprache | OPTIONAL | Push-to-talk nach Text-Engine; sichtbarer Mikrofonstatus, aktivierbar/deaktivierbar, keine Daueraufnahme. Browser- oder lokale Spracherkennung erst nach Datenschutz- und Browserprüfung. |
| 7. Lokale KI | OPTIONAL | CFS Compute nur als strukturierter Vorschlagsanbieter. Bei Timeout/Offline funktionieren deterministische Befehle weiterhin. Keine Providerkosten oder Cloud-API. |
| 8. Oberfläche | TEILWEISE | Der Guide nutzt jetzt einen gemeinsamen lokalen Wissenskatalog mit Seitenquellen statt doppelter FAQ-Listen. Antworten verweisen auf bestehende Website-Abläufe. Mobile/Accessibility-Abnahme und dynamische Wissensaktualisierung bleiben offen. |

## Abhängigkeiten und Sicherheitsgrenzen

- Es gibt weiterhin keinen freigegebenen gemeinsamen Website-Musikkatalog oder Stream-Intro-/SFX-Katalog. Der Player verarbeitet lokale Dateien, die der Nutzer selbst auswählt; die Seite lädt sie nicht hoch. Gespeicherte Browser-Playlists enthalten die ausgewählten Audiodaten ausschließlich im lokalen IndexedDB-Speicher.
- CFS-AI-/Compute-Checkouts sind keine Bestandteile der Website. Es gibt keine nachgewiesene aktuelle CFS-Compute-Integration im Browser.
- Die Website-PRs #189 und #194 enthalten nicht zusammengeführte Migrationen 048/049. Sie werden weder registriert noch angewendet. PR #195 betrifft Creator-Designassets und ist separat.
- PR #168 ist offen; seine bestehenden Support-Regressionen und Grenzen bleiben relevant. Kein Live-Supportticket wurde gesucht oder verändert.
- Keine Produktionsdatenbank, echten Providerkonten, geheimen Variablen oder produktiven Aktionen wurden verwendet.

## Baseline und Testergebnisse

- `npm ci`: PASS, 14 Pakete installiert, 0 gemeldete Schwachstellen.
- Früher Teil von `npm run check`: PASS bis einschließlich `scripts/test-legacy-baseline.mjs`; 51 HTML-Seiten und lokale Assets sowie Auth-/Upload-/MFA-/Public-Home-Verträge geprüft.
- Erster voller `npm run check`: stoppte, weil Git Bash nicht im PATH lag. Danach wurde Git Bash nur für den Testprozess zum PATH ergänzt.
- `test-operator-release-gates.mjs` hatte zusätzlich eine Windows-CRLF-Annahme. Der Test normalisiert jetzt CRLF vor seinen Markdown-Zeilenprüfungen; das ändert keine Freigabebedingung.
- Voller `npm run check`: PASS nach der PATH-Korrektur und CRLF-Normalisierung. Admin-Readiness, Release-Readiness, Backup-Refusal und Operator-Gates liefen durch.
- In der Baseline wurde ausschließlich `scripts/test-operator-release-gates.mjs` für CRLF-normalisierte Dokumentprüfungen geändert. Keine Produktfunktion oder Audio-Wiedergabe wird damit behauptet.

## Nächste Schritte

1. Seiten-, API-, Aktions- und Rollenmatrix aus `server.js`, `BACKEND-README.md` und den 51 HTML-Seiten erstellen.
2. Command Engine als isolierte, deterministische und getestete Komponente in den vorhandenen Guide integrieren.
3. Echte Browser-Wiedergabe mit einem kurzlebigen lokalen Testton abnehmen und anschließend die Cross-Page-Command-Steuerung testen; keine Testdatei einchecken.
4. Nach jeder Phase Funktions-/Berechtigungsfälle testen und echte Desktop-/Mobileansichten für die geänderten Seiten erfassen.

## Rücknahme

Diese Stufe enthält Dokumentation, eine lokale Guide-Erweiterung und Tests auf dem Branch `codex/cfs-ai-website-intelligence`. Zur Rücknahme die Branchänderungen verwerfen. Es wurden keine Server-, Provider-, Datenbank- oder Produktionszustände geändert.

## Implementierte Teilstufe – 26.12.2026

- `assets/js/cfs-ai-command-engine.js`: eingeführter fester Parser für freigegebene Website-Routen sowie strukturierte Musikabsichten. Navigation bleibt auf Website-Ziele begrenzt; externe URLs und frei erzeugte Befehle werden nicht ausgeführt.
- `assets/js/cfs-ui-v18.js` und `assets/js/cfs-guide-v5.js`: beide vorhandenen Guide-Einstiege nutzen den Parser. Seitenbefehle zeigen sichere Linkaktionen. Musikbefehle nennen den fehlenden Player, statt Wiedergabe zu simulieren.
- Öffentlicher Status: „Status“ und passende Prüfvarianten fragen `/api/public/status` ab und zeigen ausschließlich `status` und `message`; interne Felder werden nicht ausgegeben. Ein Fehler führt zu einer neutralen Nichtverfügbarkeitsmeldung.
- Supportnavigation: „Supporttickets“ öffnet `admin-creators.html#adminSupportPanel`. Der Guide ruft die Admin-Ticket-API nicht auf. Die statischen Tests prüfen Zielseite und Fragment.
- Wissensbasis: 49 kuratierte Einträge liegen in `assets/js/cfs-guide-knowledge.js`, jeweils mit eindeutiger ID, eindeutigen normalisierten Aliasbegriffen, Antwort, lokaler Quellseite und sicheren Folgeaktionen. Aktiver Guide und V5-Fallback greifen auf denselben Katalog zu. Bei vorhandener `CFSHelpV6`-Schnellhilfe nutzt der Guide deren detaillierte Schritte; der Katalog bleibt als Fallback. Der Katalog deckt jetzt auch Creator Dashboard, Werkzeugbereiche, Widget-/Szenen-Veröffentlichung, Designbibliothek, Provider, PlayStation, Readiness, technische Statusgrenzen, Recht/Datenschutz und noch nicht verfügbare Module ab. Der Matcher arbeitet lokal und deterministisch; es gibt keine Cloud-Abfrage oder frei generierte Fakten. Die vollständige Seiten-/API-Quellenkarte steht in `docs/operations/CFS_AI_WEBSITE_KNOWLEDGE_MAP.md`.
- `assets/js/cfs-shell-v3.js` und 47 HTML-Seiten: Cacheversion für den gemeinsamen UI-Shell aktualisiert, damit die aktive Guide-Fassung geladen wird.
- `scripts/test-cfs-ai-command-engine.mjs`: 27 Kommandofälle sowie 37 Wissensabfragen inkl. unbekannter Frage, bestehender Schnellhilfe-Verbindung, eindeutiger IDs und Aliase, vorhandenen Quellseiten und sicheren Aktionszielen.
- `package.json`: Parservertrag sowie Syntaxchecks für beide Guide-Skripte und den Shell-Loader zur lokalen `npm run check`-Kette hinzugefügt.
- `scripts/test-operator-release-gates.mjs`: CRLF-Normalisierung im bestehenden Markdown-Sicherheitstest, damit der Baseline-Test unter Windows dieselben 27 Tabellenzeilen prüft.
- Desktopbrowser-Interaktion mit Navigation, Musikmeldung, öffentlichem Status (degraded ohne lokale Datenbank), Supportlink und erster Guide-Antwort aus dem Wissenskatalog wurde lokal bestätigt. Der neue Account-/Schnellhilfe-Browsertest wurde zum Login umgeleitet; die Verbindung ist durch Parser-/Katalogtests abgedeckt. Audio-Abnahme, Mobile-/Accessibility-Prüfung und Überprüfung jedes Wissenseintrags gegen Produktänderungen bleiben offen; keine Audio-Wiedergabe oder Admin-Ticketdaten wurden aufgerufen.

## Implementierte Teilstufe – 27.12.2026: lokale Music Engine

- `pages/music-player.html` und `assets/js/cfs-music-player.js` liefern einen separaten Player, damit normale Website-Navigation die laufende Wiedergabe nicht beendet. Der Nutzer wählt Audio-Dateien über den lokalen Dateidialog aus; keine Upload-Route wird verwendet.
- Queue, Play/Pause, Stop/Resume, nächster/vorheriger Titel, Lautstärke, Shuffle und Repeat sind enthalten. Gespeicherte Playlists liegen ausschließlich in IndexedDB des aktuellen Browsers; maximal 50 Titel und 100 MB je Playlist. Der Nutzer kann Playlists dort öffnen oder löschen.
- `assets/js/cfs-ai-music-bridge.js` begrenzt Nachrichten auf eine feste Aktionsliste und integer-Lautstärke 0–100. Der vorhandene CFS Guide sendet Befehle nur an ein geöffnetes gleich-origin Playerfenster. Fremde URLs, Upload-API und beliebige Aktionen werden nicht akzeptiert.
- Browser-Autoplay bleibt aktiv: zuerst muss der Nutzer im Player selbst auf Wiedergabe drücken. Der Guide benennt fehlende Queue-Inhalte und erforderliche Nutzeraktionen verständlich.
- `pages/audio-studio.html` verlinkt auf den Player; lokaler Sample-Editor und Preset-Logik bleiben separat erhalten. Audio-Wiedergabe wurde wegen ausgefallenem Windows-Computer-Use-Kernel noch nicht praktisch abgenommen; JS-/Vertragstests sind lokal ausführbar. Das Statusdokument muss diese Grenze weiter ausweisen.
- `scripts/test-cfs-ai-music-player.mjs` prüft den nur-lokalen Dateigrenzwert, Begrenzungen, Guide-Anbindung und sichere BroadcastChannel-Aktionen. Die neuen Command Engine Fälle decken „öffne meine Playlist“ ab.

## Wissensabdeckung – 27.12.2026

- Die bestehende Wissensdatei wurde auf 49 Einträge erweitert, statt eine zweite FAQ- oder Website-API-Kopie anzulegen. Die neue Quellenkarte ordnet alle 51 Dateien unter `pages/` sowie technische Server-/Sicherheitsquellen ein.
- Drei vorher doppelt belegte allgemeine Schlüssel (`funktioniert nicht`, `fehler`, `problem`) wurden auf den Supporteintrag konzentriert. Ein Test verhindert künftig doppelte normalisierte Schlüssel und doppelte Eintrags-IDs.
- Technische Antworten unterscheiden öffentliche Readiness, geschützte Creator-Daten und Admin-Daten. Der Guide liest weiterhin keine privaten Supporttickets, Kontolisten oder Finanzdaten und führt keine Adminaktionen aus.
- Nicht vorhandene Funktionen (eigener Creator Planner, Content Center, Analytics und Sprachsteuerung) werden ausdrücklich als nicht im geprüften Stand vorhanden markiert; offene PRs werden nicht als ausgelieferte Funktionen behandelt.

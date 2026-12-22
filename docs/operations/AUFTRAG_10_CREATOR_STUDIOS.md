# Auftrag 10 – Technische Fertigstellung der Creator-Studios

Stand: 29.11.2026
Repository: `cstaudy/CFS-zockt-Website-Neu`
Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD: `fde79cbc4ab7d0fea49f84630c19c2bf70804f22`

## Ergebnis

Die vorhandenen Studio- und Editorpfade wurden nicht dupliziert, sondern an
den nachgewiesenen Persistenzluecken gehaertet. Audio-Presets werden in einer
accountgebundenen Zeile versioniert aktualisiert, Universal-Builder-Bundles
und generische Projekt-Fallbacks verwenden atomare Compare-and-Swap-
Pruefungen, und die Modulgrenzen bleiben ehrlich als lokal getestet oder
extern offen ausgewiesen.

Die Website-3-Codebasis bleibt die einzige Masterimplementierung. Es wurden
keine Migrationen, Providerzugänge, OBS-Schreibfunktionen, Produktionsdaten,
Staging-Datenbanken oder geschuetzten Remote-Referenzen veraendert.

## Behobene technische Luecken

### Audio Studio

- `GET /api/creator/modules/audio_studio/state` liefert Zustand, `version`,
  `updated_at` und den unveraenderten `preset_only`-Status.
- `PUT` verlangt einen vollstaendigen kanonischen Zustand und
  `expected_version`; `null` ist nur bei der ersten Anlage erlaubt.
- Der Account-Datensatz wird zuerst `FOR UPDATE` gesperrt. Parallele
  Initialspeicherungen koennen dadurch keine doppelten Audiozeilen anlegen.
- Bestehende Zeilen werden mit Versionspraedikat und `version + 1`
  aktualisiert. Stale oder konkurrierende Anfragen erhalten HTTP 409 und
  ueberschreiben keine juengere Konfiguration.
- Die alte lokale Feldform (`microphone`, `alerts`) wird nur beim Lesen
  kompatibel abgebildet. Gespeichert und an die aktuelle UI geliefert wird
  die kanonische Form `master`, `voice`, `game`, `soundboard`.
- Der Browser sendet die vom Server bestaetigte Version zurueck.

### Universal Builder

- Bundle-Konfigurationen werden serverseitig auf bekannte Designs und
  Plattformen, eindeutige Element-IDs, zulaessige Elementplattformen,
  endliche Geometriewerte, lokale `source_url`-Pfade und 512 KiB geprueft.
- Update, Umbenennen und Archivieren verlangen eine gueltige Version und
  wiederholen die Version im SQL-`WHERE`. Ein Rennen endet mit 409 statt mit
  stillem Ueberschreiben.
- UUID- und Namensgrenzen sowie der bestehende accountgebundene Besitzfilter
  bleiben aktiv. Der bestehende lokale Vorschau-/ZIP-Pfad bleibt fail-closed.

### Gemeinsame Projekt-Fallbacks

- `src/tool-projects.js` verlangt fuer bestehende Stream-Projekte eine
  erwartete Version; Speichern und Archivieren verwenden atomare
  Versionspraedikate. Der Stream-DELETE-Handler liest den JSON-Body.
- `src/projects.js` liefert Versionen in Listen-/Anlageantworten und verlangt
  sie nun auch fuer generische PATCH-/DELETE-Aktionen. Payloads sind auf 512 KiB
  begrenzt. Spezialpfade fuer Stream Studio, Stream Maker und Cut bleiben
  erhalten.
- Versionskonflikte werden von den generischen Fallbacks als
  `PROJECT_VERSION_CONFLICT` mit HTTP 409 gemeldet.

## Modulstatus

Die vollstaendige zeilenbasierte Matrix steht in
`docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv`.

| Modul | Technischer Stand | Automatisierter Nachweis | Externe Abnahme | Bewusst pausiert / nicht behauptet |
|---|---|---|---|---|
| Stream Studio | IMPLEMENTIERT | Versionsvertrag und Root-Check | BLOCKIERT | keine Live-Engine, kein Multi-Publisher |
| Widget Studio | IMPLEMENTIERT | Validator-, Publication-, Renderer- und Output-Vertraege | BLOCKIERT | keine Provider-Livedaten, kein OBS-Schreiben |
| Scene Studio | IMPLEMENTIERT | Validierung, Output und Runtime | BLOCKIERT | keine laufende OBS-Steuerung |
| Cut Studio | IMPLEMENTIERT | atomarer Save-/Clip-Vertrag, Medienquoten | BLOCKIERT | native Rendering-/Exportengine fehlt |
| Audio Studio | IMPLEMENTIERT fuer Preset und lokalen Sample-Editor | neuer Creator-Studio-Vertrag, Root-Check | BLOCKIERT | Live-Mixer und Cloud-Audioverarbeitung |
| Stream Maker | IMPLEMENTIERT | Validierung und signierter Public Output | BLOCKIERT | Shop, Billing, Multi-Publisher |
| Universal Builder | IMPLEMENTIERT | neuer Config-/CAS-Vertrag, Root-Check | BLOCKIERT | nativer/providergebundener Renderer |
| Creator Editor | IMPLEMENTIERT | bestehende Widget-Vertraege und Root-Check | OFFEN | kein zweites Editor-Framework |
| Design-/Asset-Bibliothek | IMPLEMENTIERT | Asset-/Upload-Quoten und Pfadschutz | BLOCKIERT | vollstaendige animierte Originalbibliothek nicht nachgewiesen |
| Creator Games | IMPLEMENTIERT | Modul-/Root-Vertraege | BLOCKIERT | keine erfundenen Live-Trigger |
| Projektverwaltung | GETESTET | neuer CAS-Vertrag plus bestehende Studiovertraege | BLOCKIERT | PG18-End-to-End-Lauf fehlt lokal |
| Export-/Launcher-Anbindung | GETESTET | Launcher-Claim-/Security-Vertraege | BLOCKIERT | Windows-/OBS-Realabnahme, kein Installer/Renderer |

`GETESTET` bedeutet einen erfolgreichen lokalen automatisierten Nachweis.
Es ist nicht gleichbedeutend mit einer authentifizierten Browser-, PG18-,
Windows-, OBS- oder Provider-Realabnahme.

## Tests und Nachweise

Erfolgreich ausgefuehrt:

- `npm.cmd run check` – PASS. Die vollstaendige Kette erreichte auch den
  neuen Creator-Studio-Vertrag. Die lokale PG18-Bash/Docker-Verweigerung blieb
  wie vorgesehen SKIPPED, weil Bash auf diesem Windows-Host nicht verfuegbar
  ist.
- `npm.cmd --prefix launcher run check` – PASS.
- `npm.cmd --prefix launcher test` – PASS, 19/19 Tests.
- `npm.cmd run test:creator-studios` – PASS.
- Syntaxchecks fuer `server.js`, `src/projects.js`, `src/tool-projects.js`,
  `src/modules.js`, `src/universal-builder.js` und
  `assets/js/page-audio-studio.js` – PASS.
- Die im Root-Check enthaltenen Widget-, Scene-, Cut-, Stream-Studio-,
  Stream-Maker-, Asset-, Medien-, Auth-, Admin-, TLS-, Provider- und
  Launcher-Vertraege – PASS.
- `git diff --check` – PASS; CSV-Spalten und Website-Funktionsinventar – PASS.
- Secret-/Schluessel-/Dump-Scan des Arbeitsstands – PASS fuer echte
  Geheimnis-/Dump-Muster; `.env.example` und dokumentierte Platzhalter sind
  erwartete, nicht-sensitive Beispiele.

Nicht in diesem Auftrag erfolgreich ausgefuehrt und deshalb nicht als PASS
markiert:

- authentifizierte Browser- und Screenshot-Abnahme der geschuetzten Studios;
- isolierter PostgreSQL-18-HTTP-End-to-End-Lauf mit synthetischen Konten;
- echter OBS-WebSocket-Lauf, Windows-Electron-GUI- und Launcher-Exportlauf;
- externe Twitch-, TikTok-, YouTube-, PlayStation- oder Discord-Abnahme.

## Provider- und Exportgrenzen

Die Studio-Module konsumieren die vorhandenen accountgebundenen
Capability-/Readiness-Vertraege. Sie uebernehmen keine Provider-Secrets in den
Browser und erzeugen keine Live-, Follower-, Chat- oder Streamwerte ohne
verifizierte Quelle. Exporte bleiben auf lokale Vorschauen, dokumentierte
Downloadpfade, signierte Browserausgaben und vorbereitete Jobs begrenzt. Ein
fehlender nativer Renderer wird als fehlend angezeigt; es werden keine
erfundenen Dateien oder Fortschrittswerte ausgegeben.

## Sicherheits- und Datenbankgrenzen

- Keine Migration wurde angelegt, geaendert oder ausgefuehrt.
- Migration 026 bleibt ein Release-Blocker.
- Es gab keinen Zugriff auf Produktions- oder Staging-Datenbanken.
- Account- und Asset-Filter bleiben in SQL erhalten; kein Fremdobjekt wird
  durch eine Versionspruefung zugaenglich.
- Keine TLS-, Authentifizierungs-, IPC- oder OBS-Read-only-Pruefung wurde
  abgeschwaecht.
- Keine Passwoerter, Tokens, Dumps, Providerantworten oder Schluessel wurden
  ausgegeben oder gespeichert.

## Rollback

Die Aenderungen dieses Arbeitspakets sind lokal nachvollziehbar committet. Bei
Bedarf ist ein nicht-destruktiver Code-Rollback mit
`git revert <Auftrag-10-Commit-SHA>` moeglich. Datenbank- und
Produktionsrollback sind davon unabhaengig und wurden nicht ausgefuehrt.

## Empfehlung fuer Auftrag 11

Zuerst die fehlenden isolierten PG18- und authentifizierten Browsernachweise
ausfuehren. Danach die Providerintegrationen einzeln und read-only erweitern:
Twitch/TikTok-Projektionen, anschliessend YouTube und Discord nur mit einer
freigegebenen offiziellen Quelle. OBS bleibt bis zum echten lokalen
Read-only-Handschlag ohne Schreibbefehle. Migration 026 und die
Produktionsfreigabe bleiben separate Gates.

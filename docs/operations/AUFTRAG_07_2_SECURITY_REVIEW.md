# Auftrag 07.2 - Unabhaengiges Sicherheitsreview

Stand: 2026-11-29
Repository: `CFS-zockt-Website-Neu`
Branch: `security/staging-neon-tls-20261125`
Review-Basis: `df7bd19b5730f559bb650250bb34a3e53906ade8`

## Ergebnis und Grenzen

Die lokale Review-Nachbesserung ist fuer den betroffenen Launcher-Adapter
`IMPLEMENTIERT` und `GETESTET`. Es wurden keine Migrationen, produktiven
Datenbanken, Produktionsdienste oder geschuetzten Referenzen veraendert.
Die praktische Windows-/Electron-, echte OBS- und PostgreSQL-18-Abnahme bleibt
`BLOCKIERT`, weil dafuer die jeweiligen isolierten Laufzeiten nicht vorhanden
sind.

P0: keine offenen oder neu gefundenen Befunde.
P1: die unten genannten Netzwerk-, Job- und OBS-Lebenszyklusbefunde wurden
behoben und regressionsgetestet.
P2: URL-, Konfigurationsstatus- und Response-Vertragsbefunde wurden fail-closed
behoben.
P3: Dokumentation und Umgebungsbeispiele wurden an die dedizierte
Geraete-Signaturkonfiguration angepasst.

## Befunde und Korrekturen

| Bereich | Befund | Korrektur / Nachweis | Status |
|---|---|---|---|
| HTTP-Response | Ein gestreamter oder haengender Response-Body war nicht vollstaendig durch Groesse und Timeout begrenzt. | Reader-Bytes werden bei 256 KiB abgebrochen; Body-Lesen ist an das AbortSignal gebunden; `redirect: error` und Response-Origin-Pruefung bleiben aktiv. | GETESTET |
| Exportjobs | Zwei parallele lokale Claims konnten die einzelne lokale Claim-ID ueberschreiben. | Mutex ueber `claimInFlight` und `claimedJobId`; paralleler zweiter Claim wird mit `JOB_ALREADY_CLAIMED` abgewiesen. | GETESTET |
| OBS-Lebenszyklus | Disconnect, Transportfehler, stale sockets und Identify vor Hello konnten Status oder Handshake inkonsistent hinterlassen. | Generation-/Socket-Bindung, Handshake-Abbruch, Listener-Cleanup, fail-closed Status und Hello-Reihenfolge. | GETESTET |
| Verifizierungslink | Remote-HTTP konnte als Basis fuer einen Launcher-Link dienen. | Nur HTTPS fuer entfernte Ziele; HTTP ist ausschliesslich fuer localhost-Testziele erlaubt. Query-/Origin-Pruefung bleibt strikt. | GETESTET |
| Launcher-Konfiguration | Der Status zaehlte nur den alten Bridge-Schluessel und konnte den dedizierten Signierschluessel falsch als unkonfiguriert melden. | Gemeinsame `launcherConfigured()`-Projektion; Legacy bleibt nur mit explizitem Rolloutflag aktiv. | GETESTET |
| Dokumentation | Umgebungsbeispiele unterschieden Signier- und Legacy-Schluessel nicht klar genug. | `.env.example`, Render-Checklisten und Abnahmehinweise aktualisiert. | IMPLEMENTIERT |

Die OBS-Allowlist wurde nicht erweitert. Es existieren weiterhin keine
schreibenden OBS-Steuerungsfunktionen im Review-Scope und keine automatische
Ausfuehrung unbekannter Auftraege.

## Geaenderte Dateien

- `launcher/src/website3-client.js`
- `launcher/src/obs-readonly-controller.js`
- `launcher/test/adapter.test.mjs`
- `src/launcher-auth.js`
- `src/launcher.js`
- `server.js`
- `scripts/test-launcher-auth-playstation.mjs`
- `scripts/test-launcher-claim-contract.mjs`
- `scripts/test-launcher-security-contract.mjs`
- `package.json`
- `.env.example`
- `RENDER-ENV-SETUP.md`
- `RENDER-ENV-CHECKLIST.md`
- `docs/RENDER_ABNAHME.md`
- `docs/DEVELOPMENT_OVERVIEW.md`
- `codex_handover/FEATURE_ENTSCHEIDUNGSMATRIX.csv`
- diese Review-Dokumentation

Keine Datei unter `migrations/` wurde geaendert. PR 124 und der Zwischenrelease
01 bleiben ausserhalb dieses Arbeitsstands.

## Tests

Die lokale Pruefkette ist erfolgreich durchgelaufen:

- `npm ci --no-audit --no-fund` mit separatem beschreibbarem Temp-Cache:
  PASS (Baseline vor den Review-Aenderungen)
- `npm.cmd run check` einschliesslich des neuen URL-Sicherheitstests: PASS
- `npm.cmd --prefix launcher run check`: PASS
- `npm.cmd --prefix launcher test`: PASS, 10/10 Tests
- `node scripts/test-launcher-auth-playstation.mjs`: PASS
- `node scripts/test-launcher-claim-contract.mjs`: PASS
- `node scripts/test-launcher-security-contract.mjs`: PASS
- `git diff --check`: PASS

Die Tests verwenden keine echten Konten, Zugangsdaten, Datenbanken oder OBS-
Instanzen. Ein isolierter PostgreSQL-18-Lauf mit parallelen HTTP-/DB-
Transaktionen ist weiterhin nicht lokal nachgewiesen.

## Offene Abnahmen und Risiken

- Electron `safeStorage`, `contextIsolation`, `nodeIntegration=false`,
  `sandbox`, IPC-Allowlist und atomare Dateispeicherung brauchen einen echten
  Windows-/Electron-Lauf. Der aktuelle Checkout enthaelt keine Electron-
  Laufzeit.
- Ein echter OBS-WebSocket-v5-Server, Netzwerkfehler und lokale
  Konfigurationsabnahme fehlen; die Fake-WebSocket-Tests ersetzen diese
  Abnahme nicht.
- PostgreSQL-18-Paralleltests fuer Pairing, Widerruf, Claim und Statusupdate
  bleiben CI-/isolierte-DB-Abnahme. Die Migration 026 bleibt unveraendert
  Release-Blocker.
- Eine externe Staging-Abnahme der neuen Konfigurationsprojektion ist offen.

## Geschuetzte Referenzen und Rollback

Es gab keinen Push, Merge, Deploy oder Produktionszugriff. Die geschuetzten
Remote-Referenzen wurden nicht beschrieben. Ein Rueckfall dieses lokalen
Review-Commits erfolgt nach der Commit-Erstellung ausschliesslich per normalem
`git revert <lokaler-review-commit>`; Migrationen und Daten bleiben davon
unberuehrt.

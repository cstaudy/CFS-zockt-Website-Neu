# Auftrag 08 – Website-3-Funktionsvollständigkeit und technische Fertigstellung

Stand: 29.11.2026

Repository: `CFS-zockt-Website-Neu`
Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD: `ae274b5243b7e6e64e4aabd6c74190378e9be44e`

## Gesamtstatus

**Technische Umsetzung: PASS für die behobenen lokalen Vertragsabweichungen.**
**Website-Gesamtfertigstellung: BLOCKIERT.**

Der Auftrag folgt dem festgelegten Ablauf: technische Entwicklung und
automatisierte Tests werden fortgesetzt; externe Provider-, OBS-, PG18- und
Browser-Realabnahmen werden nicht vorgezogen und nicht als PASS ausgegeben.

## Inventar

Die maschinenlesbare Quelle ist
`docs/WEBSITE_FUNKTIONSINVENTAR.csv`.

- 60 von 60 vorhandenen HTML-Dateien inventarisiert.
- 23 wesentliche Benutzerabläufe mit Seite, Aktion, Handler, API,
  Berechtigung, Persistenz, Ergebnis und Testnachweis zugeordnet.
- 236 unterschiedliche `/api/...`-Literale in HTML-, JavaScript- und
  Testquellen bei der Rohinventur erkannt; Duplikate und Testdaten sind in der
  Flow-Matrix nicht als zusätzliche Produktfunktionen gezählt.
- Die Inventarstruktur wird durch `scripts/test-website-function-inventory.mjs`
  gegen alle HTML-Dateien und erlaubte Statuswerte geprüft.

## Konkrete Befunde und Korrekturen

### P1 – authentifizierte Launcher-Release-Policy fehlte

`pages/dashboard.html` und `pages/system-check.html` fragten
`/api/creator/launcher/releases` ab. Der Server stellte bisher nur
`/api/public/launcher/releases` bereit; der Creator-Aufruf fiel damit in den
allgemeinen 501-API-Fallback.

Behoben:

- accountgebundene GET-Route `/api/creator/launcher/releases` ergänzt;
- Geräte- und Versionsnachweis kommt ausschließlich über
  `readLauncherEvidence(account.id)`;
- `src/launcher-release-policy.js` erzeugt einen gemeinsamen, fail-closed
  Vertrag;
- eine konfigurierte Zielversion wird nicht als veröffentlichter Release
  ausgegeben;
- `compatible`, `live_allowed` und `release` bleiben ohne Release-Metadaten
  neutral;
- Versionsabweichungen werden als `update_required` gemeldet;
- Systemcheck unterscheidet nun `RELEASE OFFEN` von `TARGET DRIFT`.

### P2 – veralteter Launcher-Fallback entfernte Statuswahrheit

Die öffentliche Downloadseite zeigte bei einem Fehler im Release-API-Aufruf
fest `0.47.30`. Dieser Wert war kein aktueller, geprüfter Release-Nachweis.
Der Fallback ist entfernt; bei fehlendem Katalog erscheint jetzt ein neutraler
Status ohne Downloadfreigabe oder erfundene Version.

### Bewusst nicht als fertig ausgegeben

`admin-creators.html` und `admin-creators.js` enthalten umfangreiche
Creator-/Beta-/Release-/Shop-Oberflächen. Mehrere dieser Funktionen rufen
Backendpfade auf, die im aktuellen Website-3-Server noch nicht implementiert
sind, etwa Creator-Suite-Overview, Release-Operations und Teile der Shop-
Factory. Diese Oberfläche wird daher im Inventar als **UNVOLLSTÄNDIG** geführt.
Es wurden keine Schein-APIs und keine falschen Erfolgszustände ergänzt.

Ebenso bleiben kostenpflichtiges Billing, öffentliche Launcher-Releases,
Provider-Livezugänge, OBS-Schreibfunktionen und die fehlenden Original-
Streamdesign-Assets bewusst pausiert oder offen.

## Navigation, Interaktionen und Zustände

Die vorhandene HTML-/Link-Regression prüft alle lokalen Ziele, IDs und Assets.
Die Website verwendet für die korrigierte Launcher-Policy nun einen
Frontend-/Backend-Vertrag. Bestehende URLs wurden nicht entfernt und keine
zweite Navigation eingeführt.

Für offene oder deaktivierte Funktionen gelten die Zustände
`unconfigured`, `unknown`, `unavailable`, `not published`, `401/403` oder
`501` mit verständlicher Meldung. Ein API-Fehler darf nicht als verbunden,
aktiv, live oder veröffentlicht erscheinen.

## Sicherheitsprüfung

- Creator-Release-Policy verlangt eine gültige Account-Session.
- Geräteinformationen werden accountgebunden aus der Datenbank gelesen.
- Keine Credentials, Tokens oder personenbezogenen Zusatzdaten werden in die
  neue Policy projiziert.
- Keine TLS-, Auth-, CSRF-, Origin- oder Admin-Grenze wurde abgeschwächt.
- Keine Migration, Datenbank, Produktionsumgebung, PR #124 oder Zwischenrelease
  01 wurde verändert.
- OBS bleibt ausschließlich lesend.

## Tests

- `npm.cmd run test:website-inventory`: PASS, 60 HTML-Seiten und 23 Flows.
- `npm.cmd run test:launcher-release-policy`: PASS.
- `node --check server.js`: PASS.
- `node --check assets/js/page-system-check.js`: PASS.
- `node --check assets/js/page-launcher-download-v159.js`: PASS.
- Die vollständige bestehende Root- und Launcher-Testkette wird nach Abschluss
  der Dokumentationsänderungen erneut ausgeführt.

Weitere externe Abnahmen bleiben zurückgestellt: Windows-GUI/Lifecycle, echter
OBS-WebSocket, PostgreSQL 18, authentifizierte Browser-/Screenshot-Serie,
Providerverbindungen, Accessibility-Vollprüfung und Migration 026.

## Rollback

Die Änderungen dieses Arbeitspakets sind mit `git revert <Commit-SHA>` einzeln
rücknehmbar. Es gab keinen Push, Merge, Deployment, Datenbankzugriff oder
Produktionswechsel.

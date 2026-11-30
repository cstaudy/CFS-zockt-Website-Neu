# Browserabnahme – 2026-11-30

## Umfang

Die Aufnahmen stammen aus der tatsächlich laufenden Website 3 unter
`http://127.0.0.1:10000/`, nicht aus einer HTML-Designvorschau. Verwendet
wurde ein isolierter headless Edge-Prozess mit temporärem Profil und ohne
Konto, Providerzugriff, Datenbank oder externe URL.

## Nachweise

| Ansicht | Laufzeitbefund | Artefakt |
|---|---|---|
| Startseite, 390 × 844 | Viewport und Content-Breite 390 px; mobiles Menü sichtbar und per Klick geöffnet | [home-390.png](browser-captures/20261130/home-390.png) |
| Startseite, 1280 × 900 | echte CFS-Startseite, Branding, Navigation und dunkles Responsive-Layout geladen | [home-1280.png](browser-captures/20261130/home-1280.png) |
| Login, 1280 × 900 | echte Accountseite; Login-/Registrierungs-Tabs bestanden den vorhandenen CDP-Test | [login-1280.png](browser-captures/20261130/login-1280.png) |
| Shop/Admin ohne Session | Schutzverhalten: Weiterleitung auf `/pages/login.html`; keine privaten Daten sichtbar | kein Screenshot als Shop-Ansicht ausgegeben |

## Vorher-Nachher-Abgleich

| Punkt | Vorheriger belastbarer Status | Aktueller Nachweis |
|---|---|---|
| Öffentliche responsive Ansicht | Automatisierte Verträge vorhanden; neue Screenshotserie nicht verifiziert | Desktop- und Mobile-Aufnahme der laufenden Website gespeichert |
| Mobile Navigation | Vertragsprüfung vorhanden | tatsächlicher Klick auf das mobile Menü erfolgreich |
| Geschützte Seiten | Ohne isoliertes Testkonto offen/blockiert | fail-closed Weiterleitung ohne Session reproduziert; authentifizierte Gesamtabnahme bleibt offen |
| Shop | Backend-/HTML-Verträge vorhanden | HTML wird ausgeliefert, anonyme Laufzeit schützt den Bereich korrekt |

Ein visueller Vorher-Screenshot der früheren Version ist im aktuellen
Arbeitsbaum nicht als verlässliches Artefakt vorhanden. Daher wird kein
erfundener Pixelvergleich behauptet. Die geschützte Browserabnahme mit einem
synthetischen Konto bleibt wegen fehlender isolierter PostgreSQL-18-Session
offen.

## Ausführung

- `node scripts/capture-local-page.mjs http://127.0.0.1:10000/ ... 390 844` – PASS, mobiles Menü – PASS
- `node scripts/capture-local-page.mjs http://127.0.0.1:10000/ ... 1280 900` – PASS
- `node scripts/capture-local-page.mjs http://127.0.0.1:10000/pages/login.html ... 1280 900` – PASS, Auth-Tabs – PASS
- `node scripts/test-local-runtime-smoke.mjs` – PASS

Keine Zugangsdaten, Finanzdaten, Provideraktionen, Uploads, Zahlungen oder
Datenbankzugriffe wurden verwendet.

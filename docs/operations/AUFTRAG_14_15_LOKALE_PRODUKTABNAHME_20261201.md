# Gesamtauftrag 14.15 - Lokale Produkt- und Designabnahme

## Ausgangslage

Ausgangscommit war `9fc2bdfecf76a44e5d63c928ee22633c3e32a6af`.

Die lokale Website 3 bleibt der einzige Quellstand. Es wurden keine bestehenden Migrationen, Ledger-Eintraege, PRs, Produktionsdatenbanken oder Providerverbindungen veraendert.

## Baseline und Markenabgleich

- 51 reguläre HTML-Seiten im aktuellen Inventar.
- 51 vorhandene authentifizierte Desktop-/Mobil-Screenshots aus dem vorherigen Abnahmepaket.
- 9 vorhandene Merch-Assets unter `assets/img/brand/merch/`.
- Aktives Logo: `assets/img/brand/cfs-zockt-mark-clean.png`, das runde CFS-Zeichen.
- Aktiver Website-Hintergrund gemaess CSS: `assets/img/brand/cfs-site-background-r110.webp`.
- Effektive UI-Schriftfamilie in der letzten globalen Kaskade: `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`; Monospace-Ausgaben verwenden `SFMono-Regular, Consolas, "Liberation Mono", monospace`.
- Die Gestaltung bleibt bei Marineblau, Cyan und Weiss mit reduzierten matten Oberflaechen, klaren Fokuszustaenden und responsiven Breakpoints.

## Gezielt behobener visueller Fehler

Der Creator-Shop konnte bei Desktopbreiten mit sichtbarer 240px-Sidebar breiter als der verbleibende Viewport werden. Dadurch erschien ein horizontaler Scrollbalken. In `assets/css/cfs-suite-v203.css` wird die Shop-Hauptflaeche jetzt bei aktiver Sidebar auf `calc(100% - Sidebar - 48px)` begrenzt; zusaetzlich sind `min-width:0` und `overflow-x:clip` gesetzt. Mobile Regeln bleiben unveraendert.

Es wurde keine neue Navigations- oder Produktfunktion entwickelt und kein Designsystem ersetzt.

## Creator Suite

Die vorhandenen Werkzeuge bleiben ueber die bestehende Creator-Navigation erreichbar: Stream Studio, Stream Maker, Cut Studio, Audio Studio, Widget Studio, Scene Studio, Universal Builder, Creator Editor, Games, Planner, Analytics, Preflight, Medien-Konverter, Publisher, Multistreaming, Mediathek und Projektverwaltung. Die bestehenden Vertrags- und Integrationspruefungen sind weiterhin PASS.

## Creator Shop und Merch Shop

Der Creator Shop zeigt weiterhin nur den technischen Katalog, eigene Creator-Produkte und sichere Vorschauen. Entfernte vorgefertigte Streamdesignpakete werden nicht wiederhergestellt. Commerce, Billing und Checkout bleiben deaktiviert.

Der Merch Shop verwendet die neun vorhandenen Bildassets ausschliesslich als unveroeffentlichte Konzepte. Die vorhandenen Konzepte wurden nicht als verfuegbare Produkte, Preise, Bestaende, Materialien oder Lieferangaben ausgegeben. Die vorhandenen Konzeptgrafiken werden nicht stillschweigend zu aktiven Markenassets umgewidmet; das runde CFS-Logo der Website bleibt unveraendert.

## Datenbank und Wiederherstellung

Die beiden Entwuerfe bleiben unregistriert und unveraendert. Der sichere lokale Windows-Test ist bereits vorhanden:

```powershell
$env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
npm.cmd run test:pg18-windows
```

Das Skript erzeugt eine temporaere PostgreSQL-18-Instanz, wendet den vorgesehenen lokalen Teststand an, prueft Dump, Tamper-Erkennung, Restore, Schema und synthetische Tabellendaten und entfernt die Testinstanz anschliessend. Es akzeptiert keine Produktionsziele. In der Codex-Sandbox war der Lauf wegen des Windows-Restricted-Token-Fehlers blockiert; ACL- oder Sandbox-Umgehung wurde nicht versucht.

## Tests

- `npm.cmd run check`: PASS.
- `npm.cmd run test:local-runtime`: PASS; Startseite, Administration und Shop erreichbar, Readiness/Health und ehrlicher DB-loser Katalogstatus geprueft.
- HTML-Integritaet: 58 Seiten, 2.372 IDs und 87 lokale Anker ohne Fehler.
- Responsive Contract: PASS bei 980, 760 und 520 Pixeln.
- Creator-, Shop-, Medien-, Plattform-, Auth-, Sicherheits-, Launcher- und OBS-read-only-Vertraege: PASS.
- PostgreSQL-18-Dump/Restore: statischer Vertrag PASS; echter Windows-Lauf in der verwalteten Sandbox blockiert.

## Browser- und Screenshotstatus

Die vorhandenen 51 Screenshots bleiben erhalten. Eine neue Live-Browserabnahme konnte in dieser Ausfuehrung nicht gestartet werden, weil der Browserzugriffshost und der lokale CDP-Port 9222 nicht verfuegbar waren. Der lokale HTTP-Server selbst war auf `127.0.0.1:10001` erreichbar und meldete Readiness mit verbundener isolierter Datenbank. Die erneute Desktop-/Mobil-Screenshotrunde ist daher ein klar abgegrenzter Umgebungsnachweis, kein Funktions- oder Datenbankfehler.

## Verbleibende Entscheidungen und Schutzgrenzen

- Persoenliche iPhone-Pruefung und lokaler Netzwerkzugriff benoetigen die gesonderte Zustimmung des Auftraggebers.
- Echte OAuth-Autorisierungen, externe Veroeffentlichungen, LIVE-Streams und OBS-Schreibaktionen bleiben aus.
- Passkeys bleiben deaktiviert, bis eine vollstaendige sichere WebAuthn-Implementierung freigegeben ist.
- CFS AI bleibt deaktiviert; CFS Guide bleibt freiwillig und standardmaessig geschlossen.
- Migration 026 bleibt Produktionsfreigabeblocker.

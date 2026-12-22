# Auftrag 14.8.1 – Originaldesign-Umsetzung und Freigabeprüfung

Stand: 01.12.2026
Geprüfter Ausgangscommit: `a5f15e24a72ea573cb56468783c4122eb927b4fa`
Bewertung: visuelle Umsetzung geprüft; keine Produktions- oder unabhängige Freigabe.

## Ergebnis in einem Satz

Die sechs verbindlichen Referenzbilder wurden einzeln betrachtet und mit dem aktuellen lokalen Stand verglichen. Die gemeinsame Navy-/Cyan-/Weiß-Richtung ist erkennbar, eine verbindliche visuelle Übereinstimmung ist jedoch nicht nachweisbar, weil die Referenzbilder eine andere Berg-/See-Hintergrundwelt, eine andere Wortmarke und eine nicht im Projekt enthaltene Typografie zeigen.

Es wurde keine Ersatzgrafik erfunden, keine externe Schrift geladen und kein Produktcode geändert.

## Verbindliche Vorlagen

Alle sechs Dateien liegen unverändert unter `codex_handover/referenzbilder/` und haben jeweils `1448 × 1086` Pixel:

| Referenz | Zielbereich | Direktbefund |
|---|---|---|
| `01_startseite.png` | öffentliche Startseite | Berg-/See-Hero, rundes CFS-Markenmotiv, Wortmarke `cfs_zockt`, kompakte horizontale Navigation, Karten für Über mich, letzte drei Spiele und Community-Statistiken |
| `02_anmeldung.png` | Anmeldung | derselbe Berg-/See-Hintergrund, zentrierter Creator-Suite-Loginrahmen, rundes Markenzeichen und `CFS_ZOCKT`-Lockup |
| `03_creator_dashboard.png` | Creator Dashboard | Header mit Wortmarke, linke Sidebar, Kartenraster und atmosphärischer Berg-/See-Hintergrund |
| `04_creator_suite_streaming_setup.png` | Creator Suite | linke Werkzeugsuite-Navigation, vier Studio-Karten, aktives Projekt und Setup-Liste |
| `05_account_einstellungen.png` | Account | öffentliche Kopfzeile, Account-Sidebar, Profilkarte, persönliche Daten, Konten, Sicherheit und Status |
| `06_admin_bereich.png` | Admin | Admin-Sidebar, Benutzerverwaltung, Kennzahlen, Schnellaktionen, Inhalte und Einstellungen |

Der vollständige Einzelvergleich ist in `docs/WEBSITE3_VISUELLER_VORLAGENVERGLEICH.csv` und `docs/operations/AUFTRAG_14_8_1_BILDVERGLEICH.md` hinterlegt.

## Asset- und Schriftprüfung

Die freigegebenen Markenassets in `codex_handover/brand/` wurden einzeln angesehen und mit den laufend eingebundenen Dateien verglichen. Die Kopien unter `assets/img/brand/` sind byte-identisch:

| Asset | SHA-256 | Befund |
|---|---|---|
| `cfs-site-background-r110.webp` | `B68B8321B63010743E83C758A3B6CBF30A2BFFDEB167138D96FDAC7230F09534` | vorhandene abstrakte CFS-Hintergrundszene; nicht die Berg-/See-Szene der Referenzen |
| `cfs-zockt-mark-clean.png` | `7C504781B2FDA4F9FC66D1C5D596FF013F13CF8DF9C3F2A502823877F8B06509` | vorhandenes rundes Markenzeichen |
| `cfs-zockt-wordmark-transparent.png` | `C4FA499A9BA66A12527480D9B9F662A577D7FD23E24F4EE9A3C81A9D9371F7FB` | vorhandene transparente Wortmarke |

Im Projekt wurden keine lokalen `.woff`, `.woff2`, `.ttf` oder `.otf`-Dateien gefunden. Die CSS-Definitionen verwenden System-/Browserfallbacks wie `Segoe UI`, `Inter`, `Roboto` und `Arial`; die in der Referenz erkennbare Originalschrift ist damit nicht reproduzierbar nachgewiesen. Die Brand-Inventare der Website und des Handovers verwenden dieselben drei zentralen Assets, es wurde keine alternative passende Berg-/See-Datei im Projektbestand gefunden.

## Umsetzungentscheidung

Es gab in diesem Auftrag keine sichere, kleine Codekorrektur, die eine echte Übereinstimmung herstellen könnte. Eine der folgenden Maßnahmen wäre eine unzulässige Scheinlösung:

- Einbettung eines vollständigen Referenz-Screenshots als Website-Hintergrund.
- Ersetzung durch eine neu gesuchte oder generierte Berg-/See-Grafik.
- Nachzeichnung oder Umgestaltung des Logos.
- Bezug einer externen Schrift ohne freigegebene Herkunft und Lizenznachweis.
- Verbergen der bestehenden Produktfunktionen zugunsten eines statischen Mockups.

Daher bleibt der Entwicklungsstand unverändert. Die bestehende Funktionalität, Responsivität, Accessibility, der geschlossene Guide, die deaktivierte CFS-AI und die Entfernung vorgefertigter Streamdesignpakete werden nicht angerührt.

## Tests und Nachweise

`npm.cmd run check` wurde auf dem geprüften Stand vollständig ausgeführt und beendet sich erfolgreich. Dabei wurden unter anderem Assetintegrität, Original-Design-Evidence, statische Projektgrenzen, HTML-Integrität, Responsive-Verträge, Providerverträge, Creator-Studios, PlayStation-Projektion, Widget-/Scene-Ausgaben, Launcher-Sicherheitsverträge und Release-Readiness geprüft.

Vorhandene lokale Browser-Screenshots aus Auftrag 14.8 dienen als **Vorher-/aktueller Laufzeitnachweis**, nicht als Nachweis der Referenzkonformität:

- `codex_handover/screenshots/auftrag-14-8/startseite-desktop.png`
- `codex_handover/screenshots/auftrag-14-8/startseite-guide-open-desktop.png`
- `codex_handover/screenshots/auftrag-14-8/support-desktop.png`
- `codex_handover/screenshots/auftrag-14-8/cfs-ai-paused-desktop.png`
- `codex_handover/screenshots/auftrag-14-8/integrations-auth-redirect-login-desktop.png`
- `codex_handover/screenshots/auftrag-14-8/shop-auth-redirect-login-desktop.png`
- `codex_handover/screenshots/auftrag-14-8/technical-status-auth-redirect-login-desktop.png`

Neue **Nachher**-Screenshots mit behaupteter Originaldesign-Übereinstimmung wurden bewusst nicht erzeugt, weil die hierfür nötigen freigegebenen Originaldateien fehlen. Die konkrete Gegenüberstellung steht in `AUFTRAG_14_8_1_BILDVERGLEICH.md`.

## Freigabeblocker und nächster Schritt

Technischer visueller Freigabeblocker: Es fehlen die freigegebene Berg-/See-Hintergrunddatei, die zur Referenz passende Original-Wortmarke bzw. deren verbindliche Variante und die Originalschrift oder ein belastbarer Font-/Lizenznachweis. Zusätzlich muss festgelegt werden, ob die sechs Mockups verbindliche Layoutziele oder nur Illustrationen sind, wenn ihre eingebrannten Daten und Motive nicht als Produktdaten übernommen werden dürfen.

Erforderlicher nächster Schritt: Auftraggeber stellt die tatsächlich freigegebenen Originaldateien oder eine schriftliche Entscheidung über die vorhandenen Brandassets und Fonts bereit. Erst danach ist eine belastbare visuelle Umsetzung mit Vorher-/Nachher-Screenshots und Pixelvergleich möglich. Auftrag 15 wird nicht gestartet.

## Schutzgrenzen

Kein Push, Merge, Deployment, PR-Änderung, Produktionsdatenbankzugriff, Migrationseingriff, Haushalts-App-Bestandteil, Providerkonto, KI-Aufruf, OBS-Schreibzugriff, ACL-Änderung, Multi-Publisher, Billing, Commerce oder eigenständige Freigabe.

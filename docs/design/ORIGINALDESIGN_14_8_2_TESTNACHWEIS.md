# Auftrag 14.8.2 – Testnachweis

Ausgangscommit: `35ce236b9ae84cea0ccd57067f9c6aa1d6805370`

## Umgesetzt

- Neue letzte gemeinsame Designschicht: `assets/css/cfs-original-reference-v1.css`.
- Sichere Einbindung nach Brand- und Creator-Suite-Schichten in `assets/js/cfs-shell-v3.js`.
- Öffentliche Navigation, Hero-Abstände, Buttongradient, Kartenrahmen, Creator-Sidebar, aktive Zustände und Fokusdarstellung an eindeutig erkennbare Referenzmerkmale angenähert.
- Keine Landschafts- oder Schriftdatei erfunden.
- Lokale Schriftproben unter `docs/design/ORIGINALDESIGN_FONT_PROBEN.html` erstellt.
- Asset-/Grafikspezifikation unter `docs/design/CFS_ZOCKT_ORIGINALDESIGN_ASSET_SPEZIFIKATION.md` erstellt.

## Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `node --check assets/js/cfs-shell-v3.js` | PASS |
| `node scripts/check-local-assets.js` | PASS – 49 HTML-Seiten, 0 fehlende lokale Assets |
| `node scripts/test-html-integrity.mjs` | PASS – 55 Seiten, 2303 IDs, 87 Anker |
| `node scripts/test-responsive-contract.mjs` | PASS – 59 Seiten, Breakpoints 980/760/520 |
| `node scripts/test-local-runtime-smoke.mjs` | PASS – Home/Admin/Shop lokal geladen, DB-less Katalog neutral |
| `npm.cmd run check` | PASS – vollständige Root-Regressionskette |
| `git diff --check` | PASS |

## Screenshotstatus

Ein aktueller Nachher-Screenshot wurde versucht, aber nicht erzeugt: Ein isolierter eigener Edge-Headless-Prozess mit temporärem Profil und lokalem Server konnte den CDP-Port zunächst öffnen, wurde beim anschließenden `Page.enable`/Targetzugriff jedoch mit `ECONNRESET` beendet; ein alternativer eigener CDP-Port blieb ebenfalls nicht verfügbar. Vorhandene Edge-Prozesse wurden nicht beendet oder verändert. Es wurden keine vorhandenen Browserprofile und keine Browser-Sicherheitsmechanismen angefasst.

Die vorhandenen aktuellen Laufzeitbilder aus Auftrag 14.8 bleiben deshalb unverändert und werden nicht als Nachherbilder des 14.8.2-CSS-Standes ausgegeben. Die echte visuelle Nachherabnahme bleibt offen.

## Offene technische Entscheidungen

- Berg-/See-Original als `assets/img/brand/cfs-site-background-original.webp` und Mobilezuschnitt als `...-mobile.webp` bereitstellen.
- Originalschrift oder konkret freigegebene lizenzierte Alternative bereitstellen.
- Danach Referenzauflösung `1448 × 1086` für Startseite, Anmeldung, Creator Dashboard, Creator Suite, Account und Admin aufnehmen.

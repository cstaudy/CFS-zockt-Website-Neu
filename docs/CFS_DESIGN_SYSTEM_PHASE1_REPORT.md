# CFS_Zockt Creator Suite – Phase 1: gemeinsames Designfundament

Stand: 2026-12-12  
Branch: `codex/platform-design-20261212`

## Umsetzung

- `assets/css/cfs-reference-system.css` ist der gemeinsame Stil-Layer für alle 57 regulären Website-Seiten (Startseite plus `pages/*.html`). Die bisher ausgelassenen Seiten `pages/cfs-ai.html` und `pages/shop-admin.html` laden ihn nun ebenfalls.
- Das Stylesheet enthält 15 kanonische Farb-, Schrift-, Abstands-, Radius-, Größen-, Fokus- und Bewegungs-Tokens. Sie verweisen auf die bereits etablierte CFS-Palette; bestehende Legacy-Farbvariablen werden dabei nicht umdefiniert.
- Gemeinsame Workspace-Regeln nutzen die Tokens für Typografie, Bedienelemente, Karten und Status-Badges. Vorhandene Fokus- und Reduced-Motion-Regeln bleiben erhalten.
- `scripts/test-cfs-design-system.mjs` prüft die Einbindung auf allen 57 Seiten, Pflicht-Tokens, bestehende Akzentfarbe, sichtbare Fokuszustände und Reduced Motion. Der Test ist in `npm run check` aufgenommen.

## Browserabnahme

Der lokale Server lief für die Layoutprüfung ohne Datenbankverbindung und ohne Creator-Session. Playwright prüfte 57 HTML-Seiten bei tatsächlichem `window.innerWidth` von 360, 390, 430, 768, 1024, 1280, 1440, 1920 und 2560 Pixeln: insgesamt 513 Viewport-Prüfungen.

Ergebnis: alle Seiten antworteten mit HTTP 200; bei allen Prüfungen entsprach `window.innerWidth` der Sollbreite. Es wurden weder horizontale Überläufe noch Navigations-/Ladefehler festgestellt. 26 geschützte Seiten leiteten ohne Anmeldung erwartungsgemäß zur Anmeldung weiter. Deren angemeldete Workspace-Ansichten konnten ohne Creator-Testsession nicht visuell geprüft werden.

Vorher-/Nachher-Bilder für sechs repräsentative Routen (`/`, Login, CFS AI, Creator Suite, Datenschutz, Shop-Verwaltung) bei 390 und 1440 Pixeln liegen zusammen mit `browser-metrics.json` in `work/design-system/`. Die Vorherbilder verwenden den CSS-Stand von `HEAD`; sonstige bereits vorhandene Arbeitskopieänderungen bleiben in beiden Aufnahmen gleich.

## Tests

- `node scripts/test-cfs-design-system.mjs` – bestanden.
- `node scripts/test-html-integrity.mjs` – bestanden: 63 HTML-Dateien, Links, IDs und Assets geprüft.
- `node scripts/test-responsive-contract.mjs` – bestanden.
- `npm run check` – bestanden. Die PG18 Bash/Docker-Verweigerungsprobe ist lokal auf Windows CI-only, wie der vorhandene Test ausweist.
- Keine Datenbank verbunden, keine Daten verändert, keine TikTok-Autorisierung erneut durchgeführt.

## Grenzen dieser Phase

Dies ist das gemeinsame visuelle Fundament, keine vollständige Design- und Funktionsüberarbeitung der Plattform. Es wurden keine Workspace-/Providerfunktionen geändert. Eine vollständige visuelle Abnahme angemeldeter Rollen sowie systematische Tests aller interaktiven Aktionen benötigen gültige lokale Testaccounts; diese wurden hier nicht verwendet. TikTok-Sandbox und unveröffentlichte Rechtstexte wurden nicht verändert.
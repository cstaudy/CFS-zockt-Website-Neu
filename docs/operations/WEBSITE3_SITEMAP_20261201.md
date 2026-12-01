# Website 3 – vollständige Sitemap und Navigationsprüfung

Stand: 2026-12-01  
Quelle: aktueller Arbeitsbaum, `rg --files -g '*.html'`, HTML-Integritäts- und Website-Inventar-Checks.

## Ergebnis

Der aktuelle Arbeitsbaum enthält 59 HTML-Dateien. Davon sind 49 reguläre Website-Seiten (`index.html` plus `pages/*.html`) und 10 technische Endpunkte. Zusätzlich sind 26 Kernflüsse im Funktionsinventar erfasst. Die Sitemap trennt bewusst öffentlich navigierbare Seiten, geschützte Creator-/Admin-Bereiche und technische Endpunkte. Technische Endpunkte werden nicht zusätzlich in die Hauptnavigation aufgenommen.

## Primäre Navigation

### Öffentlich

- `/` – Startseite, Live-/Community-/TikTok-/Shop-/Creator-Suite-Einstieg
- `/pages/login.html` – Anmeldung und Registrierung
- `/pages/forgot-password.html` – Passwort-Recovery starten
- `/pages/reset-password.html` – neues Passwort setzen
- `/pages/verify-email.html` – E-Mail-Verifizierung
- `/pages/shop.html` – technischer Creator-Shop, Commerce deaktiviert
- `/pages/shop-product.html` – technische Produktdetails
- `/pages/plans.html` – aktuelle und geplante Pläne mit ehrlichen Statusangaben
- `/pages/merch.html` – Merch, geplant/deaktiviert
- `/pages/roadmap.html` – Produktstatus und nächste Schritte
- `/pages/support.html` – Hilfe, Sicherheitsmeldung und Problemweg
- `/pages/tiktok.html` – TikTok-Status und öffentliche Verweise
- `/pages/playstation.html` – private PlayStation-/Launcher-Projektion
- `/pages/games.html` – Games-Projektion

### Creator Suite und zentrale Verwaltung

- `/pages/dashboard.html` – zentrale Creator-Startseite und Projekt-/Medien-Einstieg
- `/pages/account.html` – Profil und Sicherheit
- `/pages/settings.html` – Kontoeinstellungen und Integrations-Einstieg
- `/pages/setup.html` – Creator-Grundsetup
- `/pages/integrations.html` – zentrale Plattform-/Launcher-Übersicht
- `/pages/launcher.html` – Launcher-Verwaltung
- `/pages/launcher-connect.html` – Gerät koppeln
- `/pages/launcher-provider-connect.html` – Provider über den Launcher anbinden
- `/pages/launcher-download.html` – Windows-Launcher-Information/Download
- `/pages/obs-setup.html` – eigene OBS-Browserquellen einrichten
- `/pages/technical-status.html` – technischer Betriebs-/Integrationsstatus
- `/pages/stream-studio.html` – Stream- und Session-Übersicht
- `/pages/creator-suite.html` – Studio-Übersicht und gruppierte Werkzeuge

### Creator-Werkzeuge

- `/pages/editor.html` – Creator Editor und TikTok-Widget-Studio
- `/pages/cut-studio.html` – Cut-Projekte, Clips, Vorschau und Exportauftrag
- `/pages/audio-studio.html` – Audio-Presets und Versionen
- `/pages/stream-maker.html` – eigene Stream-Layouts und OBS-Ausgabe
- `/pages/widget-studio.html` – eigene Widgets und Live-Elemente
- `/pages/scene-studio.html` – eigene Szenen und veröffentlichte Layouts
- `/pages/universal-builder.html` – eigene Design-Bundles aus Medien, Widgets und Szenen
- `/pages/cfson-lab.html` – CFSON-Labor mit HOLD/NO-GO-Grenzen
- `/pages/website-abnahme.html` – Website-/OBS-Abnahmecheckliste
- `/pages/branding-test.html` – lokaler Branding-Widget-Test
- `/pages/system-check.html` – lokaler Systemcheck

### Admin und Beta

- `/pages/admin.html` – Admin-Übersicht
- `/pages/admin-creators.html` – geschützte Creator-, Katalog- und Betriebsverwaltung
- `/pages/beta-acceptance.html` – Beta-Freigabe/Abnahme
- `/pages/beta-feedback.html` – Beta-Feedback

### Recht, Fehler und bewusst deaktivierte Bereiche

- `/pages/impressum.html` – Impressum
- `/pages/datenschutz.html` – Datenschutz
- `/pages/nutzungsbedingungen.html` – Nutzungsbedingungen
- `/pages/security.html` – Sicherheit
- `/pages/error.html` – technischer Fehlerzustand
- `/pages/not-found.html` – 404-Zustand
- `/pages/cfs-ai.html` – CFS AI bewusst pausiert/deaktiviert

## Technische, nicht primär navigierte Seiten

- `/auth/tiktok/callback.html` – OAuth-Callback
- `/games/runtime.html` – Games-Runtime
- `/launcher/renderer/index.html` – Launcher-Renderer
- `/assets/cfson/obs-probequelle.html` – lokale OBS-Probequelle
- `/docs/design/ORIGINALDESIGN_FONT_PROBEN.html` – lokale Font-/Design-Proben
- `/widgets/follower-goal.html` – Follower-Goal-Widget
- `/widgets/output.html` – Universal-Output
- `/widgets/scene.html` – Scene-Runtime
- `/widgets/stream-maker.html` – Stream-Maker-OBS-Ausgabe
- `/widgets/studio.html` – Widget-Runtime

## Navigationsregeln

- Öffentliche Navigation bleibt auf Start, Live, Community, TikTok, Shop und Creator Suite begrenzt; Discord bleibt als Community-Link sichtbar, aber ohne Discord-OAuth-Login.
- Die Creator-Navigation bündelt Dashboard, Streams & Content, Account & Einstellungen und Grundsetup. Werkzeuge werden zentral über Creator Suite und Dashboard erreicht.
- Admin verwendet eine eigene Übersicht mit Seitennavigation für Einnahmen/Stripe, Creator, Finanzbericht, Support, Produkte/Betrieb, Systemstatus und Sicherheit.
- Provider-, Launcher- und OBS-Seiten sind über die zentrale Integrationsübersicht bzw. Creator Suite erreichbar; technische Outputs bleiben direkte Browserquellen statt redundante Hauptmenüs.
- Login/Recovery/Verifizierung bilden einen abgeschlossenen Account-Lifecycle ohne Sackgasse; geschützte Direktaufrufe leiten ohne Session fail-closed zum Login.
- Keine vorgefertigten Streamdesign-Kataloge oder Importangebote sind in dieser Sitemap als aktive Produktseiten enthalten.

## Nachweise

- `npm.cmd run test:website-inventory` – 59 HTML-Seiten und 26 Kernflüsse gemappt.
- `node scripts/test-html-integrity.mjs` – 55 navigierbare/prüfbare HTML-Seiten, 2.303 IDs, 87 lokale Anker, keine Duplikate oder defekten Same-Page-Links.
- `node scripts/test-responsive-contract.mjs` – 59 Seiten, Breakpoints 980/760/520 bestanden.
- `npm.cmd run test:inventory-reconciliation` – 59 Gesamtdateien = 49 reguläre Seiten + 10 technische Endpunkte, alle im Inventar enthalten.
- PG18.6-Browsermatrix – 49 Seiten, vier Viewports, Creator- und Admin-Session, keine Layout-/Label-/Alt-Text-Fehler.
- Screenshotpaket: `docs/operations/browser-captures/20261201-authenticated/`.

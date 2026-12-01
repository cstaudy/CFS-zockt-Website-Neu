# Auftrag 14.8.4 – finaler Produktabschluss

Stand: 2026-12-01  
Projekt: CFS Zockt Website 3  
Ausgangsstand: `ee22ca6afa4e1189b3e71c614ce9cfc9c11947c1`  
Finaler Commit: vollständige SHA wird bei der Übergabe aus `git rev-parse HEAD` ausgewiesen.

## Abschlussstatus

Die Website 3 ist lokal strukturell, visuell und mit der isolierten PostgreSQL-18.6-Testumgebung abgenommen. Es wurden keine Produktionsdatenbanken, externen Konten, Provider-Schreibaktionen, Deployments, Merges oder Pushes verwendet. Migration 026 bleibt der ausdrücklich dokumentierte Produktionsfreigabeblocker.

## Visueller Abschluss

- Das runde CFS-Zockt-Markenbild `assets/img/brand/cfs-zockt-mark-clean.png` ist die einzige aktive Markenquelle; die WebP-Datei ist nur dieselbe Marke als Auslieferungsformat.
- Die aktive Website nutzt `assets/img/brand/cfs-site-background-reconstruction-v1.png`. Das Bild ist eine textfreie Rekonstruktion aus dem freigegebenen Stilziel, kein behauptetes Original.
- Historische aktive Dateien `cfs-zockt-logo.png`, `cfs-zockt-mark-original.png`, `cfs-zockt-mark.png`, `cfs-zockt-wordmark-transparent.png` und `cfs-site-background-r110.webp` wurden aus `assets/img/brand/` entfernt. Die read-only Referenzkopien unter `codex_handover/brand/` bleiben erhalten.
- Reguläre Seiten verwenden den gemeinsamen Stack `"Segoe UI", Inter, ui-sans-serif, system-ui, -apple-system, Roboto, "Noto Sans", Arial, sans-serif`. Auf Windows wird deshalb primär Segoe UI verwendet; Code-/URL-Felder nutzen bewusst eine Monospace-Schrift.
- Die Referenzen zeigen eine geometrische, kräftige Sans-Serif mit enger Überschriftenführung. Ohne eingebettete Fontmetadaten oder lokale Fontdateien wird keine Originalschrift behauptet; der Stack nähert Gewicht, x-Höhe, Kontrast und matte Lesbarkeit an.
- CFS Guide bleibt dezent; CFS AI bleibt pausiert; keine neuen Banner, Streamdesignpakete oder erfundenen Motive wurden eingeführt.

## Navigation und Website-Struktur

Die vollständige Sitemap liegt in [WEBSITE3_SITEMAP_20261201.md](WEBSITE3_SITEMAP_20261201.md). Sie erfasst alle 59 HTML-Seiten und trennt öffentliche Navigation, Creator Suite, Creator-Werkzeuge, Admin/Beta, Recht/Fehler und technische Endpunkte.

Nachgewiesen:

- verständliche öffentliche Hauptnavigation mit Start, Live, Community, TikTok, Shop, Creator Suite, Discord und Login;
- zentrale Creator-Navigation über Dashboard, Streams & Content, Account & Einstellungen und Grundsetup;
- zentrale Integrationsübersicht für Provider, Launcher und OBS;
- gruppierte Creator Suite mit Widget, Scene, Stream, Audio, Cut, Universal Builder und eigenen Medien/Projekten;
- eigene Admin-Navigation mit Übersicht, Creator, Support, Produkte/Betrieb, Systemstatus und Sicherheit;
- geschützte Direktaufrufe ohne Session fail-closed zum Login;
- keine defekten Same-Page-Links, doppelten IDs oder horizontalen Overflow-Zustände in der getesteten Matrix.

## Screenshot- und Browsernachweise

Aktuelle Nachweise liegen unter `docs/operations/browser-captures/20261201-authenticated/`:

- `anonymous-login-desktop.png` und `anonymous-login-mobile.png` – echter anonymer Login/Registrierung-Zustand;
- `synthetic-creator-home-*.png` – Startseite;
- `synthetic-creator-dashboard-*.png` – Creator Dashboard;
- `synthetic-creator-creator-suite-*.png` – Creator Suite;
- `synthetic-creator-account-*.png` – Account/Einstellungen;
- `synthetic-admin-admin-*.png` – Admin-Bereich;
- weitere Creator-/Admin-Nachweise für Cut Studio, Audio Studio, Stream Maker, Universal Builder, PlayStation und Shop;
- `authenticated-browser-results.json` – 49 Seiten × 4 Viewports × 2 Sessions, DOM-/Layout-/Formlabel-Prüfung.

Die Serie enthält 26 PNGs, verwendet ausschließlich synthetische `example.test`-Konten und projiziert keine echten Providerdaten.

## Integrationen – lokaler Nachweis und externe Grenze

| System | Lokal nachgewiesen | Externe Grenze |
|---|---|---|
| Twitch | Backend-/OAuth-/Token-/Status-/VOD-/Clip-/EventSub-Verträge, Integrationsseite, Creator-/öffentliche Projektion, neutrale Fallbacks | echtes OAuth-Testkonto, aktuelle Providerdaten und EventSub-Aktivierung bleiben BLOCKED |
| TikTok | OAuth-/Scope-/Refresh-/Persistenz-/Video-Readmodel, Integrationsseite, Creator-/öffentliche Projektion, LIVE-Grenze | echtes Testkonto und Providerfreigabe bleiben BLOCKED; TikTok LIVE wird nicht behauptet |
| YouTube | OAuth State/PKCE, verschlüsselte Tokens, Kanal-/Video-Readmodel, Integrationsseite und neutrale Fehlerzustände | echtes Google-/YouTube-Testkonto und Quota-Prüfung bleiben BLOCKED |
| Discord | öffentliche allowlist-basierte Widget-Projektion, Cache, sichere Einladung und neutraler Fallback | kein Discord-OAuth, kein Bot-Token, keine private Mitgliederliste; öffentliche Quelle muss extern bestätigt werden |
| PlayStation | versionierter Launcher-Import, Persistenz, Validierung, Deduplication, Stale/Offline/Current-Status, Dashboard-/Games-/öffentliche Projektion | echter Windows-Launcher und bestätigter Importdatensatz bleiben BLOCKED |
| Windows Launcher | Claim-/Gerätebindung-/Heartbeat-/Job-/HTTPS-Verträge und Creator-/PlayStation-E2E | native GUI-/ACL-Abnahme bleibt extern BLOCKED; keine Sandbox-Umgehung |
| OBS | read-only Browserquellen, Renderer, sichere URLs, Draft-/Publish-/Revocation-Verträge und OBS-Setup-Flows | echte installierte OBS-WebSocket-Leseabnahme bleibt extern BLOCKED; keine OBS-Schreibaktionen |

Die ausführbaren Einrichtungsschritte für spätere echte Kontoverbindungen stehen in [WEBSITE3_PLATTFORM_EINRICHTUNGSPLAN.md](WEBSITE3_PLATTFORM_EINRICHTUNGSPLAN.md). Sie beginnen jeweils mit einem getrennten Testkonto und einer ausdrücklichen Autorisierung durch den Auftraggeber; Zugangsdaten gehören nicht in diesen Chat.

## Creator-Suite-Abläufe

Mit dem isolierten PG18.6-Lauf und synthetischen Konten wurden tatsächliche Abläufe geprüft: Registrierung/Login, Rollenisolierung, Projekt-/Asset-/Widget-/Scene-/Audio-/Universal-Builder-Persistenz, Wiederöffnen, Versionenkonflikte, Cut-Projekt- und Clip-Änderungen, PlayStation-/Launcher-Sync, Revocation, Dashboard-/Account-/Creator-Suite-/Admin-Ansichten sowie neutrale Offline-/Stale-Zustände. Die Creator-Studio-Verträge für atomare Audio-Upserts und Universal-Builder-Bundle-Versionen bestanden.

Native Medienausgabe wurde nicht als bestanden behauptet: `ffmpeg.exe`/`ffprobe.exe` sind in der Umgebung nicht installiert, daher bleibt der native Render-E2E-Test BLOCKED.

## Tests

Bestanden:

- `npm.cmd run check`
- `npm.cmd run test:website-inventory` – 59 HTML-Seiten, 26 Kernflüsse
- `node scripts/test-html-integrity.mjs` – 55 prüfbare Seiten, 2.303 IDs, 87 lokale Anker
- `node scripts/test-responsive-contract.mjs` – 59 Seiten, Breakpoints 980/760/520
- Providerregressionen: Twitch, TikTok-Persistenz, YouTube, YouTube-OAuth, Discord, Twitch EventSub
- `npm.cmd run test:creator-studios`
- `npm.cmd run test:local-runtime`
- `npm.cmd run test:pg18-windows` außerhalb der Sandbox mit lokalem PostgreSQL 18.6: Legacy-Upgrade, Migrationen 001–035, Auth-Concurrency, Creator-E2E, Browsermatrix, Dump-Tamper-/Restore-/Schema-/Tabellendigest-Prüfung
- finaler Browserlauf: 392 Zustände, 26 Screenshots, 0 Accessibility-, Layout- und Screenshotfehler
- `git diff --check`

Blocked/hostbedingt:

- `test-native-render-e2e`: kein ffmpeg/ffprobe vorhanden;
- Bash-/Docker-PG18-Backup-Refusal bleibt auf Windows CI-only;
- echte Providerkonten, OAuth, Windows-Launcher-GUI und installierte OBS-Leseabnahme erfordern die spätere gemeinsame externe Einrichtung;
- Migration 026 bleibt Produktionsfreigabeblocker.

## Rollback und Schutzgrenzen

Der Rollback erfolgt über den Abschlusscommit: geänderte CSS-/HTML-/JavaScript-/Test-/Dokumentdateien und die zwei neuen Rekonstruktionskopien können gezielt auf den Ausgangscommit zurückgeführt werden. Es wurden keine Migrationen verändert, keine Haushalts-App-Bestandteile übernommen, keine Secrets eingecheckt und kein Push, Merge oder Deployment ausgeführt.

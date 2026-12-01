# Auftrag 14.13 – reale Systemintegration und Testvorbereitung

Stand: 01.12.2026  
Ausgangscommit: `0dd17c305e6be0a13d47a7a46c5a8b4b4b8c0071`

Dieses Dokument beschreibt den lokalen Vorbereitungsstand. Es startet keine
OAuth-Autorisierung, keine Provider-Schreibaktion, keinen Stream und keine
OBS-Schreiboperation. Secrets werden weder ausgegeben noch in diesem Dokument
gespeichert.

## Zentrale lokale Konfiguration

Der einzige Einrichtungsassistent ist:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\configure-local-platforms.ps1 -NoBrowser
```

Der Assistent verarbeitet in einem Lauf Twitch, YouTube, TikTok, Instagram,
Discord, Facebook, PlayStation, Launcher, OBS und E-Mail. Vorhandene Werte aus
`%LOCALAPPDATA%\CFS-Zockt\platform-config.xml` werden per DPAPI wiederverwendet.
Neue Session- und Provider-Schluessel werden nur erzeugt, wenn kein gueltiger
Wert vorhanden ist.

Die Eingabe-/Umgebungsnamen sind:

| Bereich | lokale Angaben | Ergebnis |
|---|---|---|
| Twitch | `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | OAuth-Read-Pfad; kein EventSub, kein Chat, kein Schreiben |
| YouTube | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, optional `YOUTUBE_API_KEY` | OAuth/oeffentliche Read-Daten; kein Upload oder Livestart |
| TikTok | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | Display-Read-Pfad; LIVE/Encoder nicht automatisch angenommen |
| Instagram | `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | Meta Business-Login/Read-Pfad; externe App-Freigaben bleiben erforderlich |
| Discord | `DISCORD_GUILD_ID` | oeffentliches Widget; kein OAuth-Login und kein Bot-Secret |
| PlayStation | vorhandene `PSN_PROVIDER`, `PSN_CLIENT_ID` | Launcher-/Import-Anbindung; keine behauptete PSN-Direktverbindung |
| Launcher | vorhandenes `LAUNCHER_DEVICE_SIGNING_SECRET` | lokale Geraetekopplung und Jobs; kein Legacy-Secret wird neu verlangt |
| OBS | optional `OBS_WEBSOCKET_URL` | nur lokaler read-only Vorbereitungsstatus; Passwort bleibt Prozessvariable |
| E-Mail | optional `RESEND_API_KEY`, `MAIL_FROM` | Recovery-/Verifizierungsstatus; der Assistent versendet keine E-Mail |
| Facebook | keine Eingabe | im aktuellen Backend nicht implementiert; bleibt `false` und wird nicht als verbunden dargestellt |

Die Callback-URLs sind implementierungsgebunden:

- Twitch: `http://localhost:10001/auth/twitch/callback`
- YouTube: `http://localhost:10001/auth/youtube/callback`
- Instagram: `http://localhost:10001/auth/instagram/callback`
- TikTok: `http://localhost:10001/api/auth/tiktok/callback`
- Discord, Facebook, PlayStation, Launcher, OBS und E-Mail haben keinen OAuth-Callback in Website 3.

Der Assistent setzt `APP_BASE_URL` auf `http://localhost:10001`, bindet den
lokalen Server weiterhin an `127.0.0.1`, deaktiviert Publishing, Streaming,
EventSub und `OBS_WRITE_ENABLED` und prueft `/api/ready` sowie den
Integrationsstatus. Mobile LAN wird niemals implizit aktiviert. Der optionale
Schalter `-ShowMobileLanPreparation` gibt nur den persoenlichen naechsten
Schritt aus und aendert weder Firewall noch Host-Bindung.

## Integrationsmatrix und externe Freigaben

| Integration | Lokaler Nachweis | Reale persoenliche Abnahme |
|---|---|---|
| Twitch | Konfiguration, Status, Token-/Sync-Vertraege und oeffentliche Projektionen | getrenntes Creator-Testkonto autorisieren; Kanal, Avatar, Follower, Live-Status, Titel/Spiel, Videos/Clips lesen |
| YouTube | OAuth-/PKCE-/Read-Vertraege und Kanal-/Video-Projektion | Google-Testkonto und API-Quota bestaetigen; keine Upload- oder Live-Rechte |
| TikTok | OAuth-/Refresh-/Read-Vertraege | Display-API-Freigabe und Testkonto; LIVE nur bei offiziell erteiltem Encoder-Zugang |
| Instagram | Meta-OAuth, verschluesselte Persistenz, Sync und Sichtbarkeit | Business-/Professional-Konto, Scopes und Meta-App-Review bestaetigen |
| Discord | oeffentliches Widget mit neutralem Fallback | Guild-Widget-URL und Aktualitaet bestaetigen; kein Discord-OAuth |
| Facebook | kein Backend-Adapter | keine reale Einrichtung vortaeuschen; gesonderte Produktfreigabe erforderlich |
| PlayStation | versionierter Launcher-Import, Konto-Isolation, Sichtbarkeit | Testgeraet koppeln und Importdaten bestaetigen; keine PSN-Live-API behaupten |
| Launcher | Claim, Heartbeat, Job-Claim, FFmpeg/FFprobe und Exportvertraege | Windows-Geraet koppeln und nativen Export am Testgeraet pruefen |
| OBS | Allowlist, Redaction und read-only WebSocket-Vertrag | OBS 33.0.1 starten, nur Hello/Identify sowie Version/Szenen/Quellen lesen |
| E-Mail | neutrale Recovery-/Verifizierungsvertraege | Relay-Testkonto ausdruecklich freigeben; keine echten Empfaenger ohne Zustimmung |

Lesende, Publishing- und Streaming-Rechte werden getrennt bewertet. Provider-
Tokens duerfen nicht in Chat, Git, Screenshots oder Freigabepakete gelangen.

## Praktische Websitepruefung

Das aktuelle Inventar weist 59 HTML-Dateien aus: 49 regulaere Website-Seiten
und 10 technische Endpunkte. Die 26 Kernfluesse stehen in
`docs/WEBSITE_FUNKTIONSINVENTAR.csv`. Die vollstaendige Seitenzuordnung steht
in `docs/operations/WEBSITE3_SITEMAP_20261201.md`; die Zaehlgrenze ist in
`docs/operations/WEBSITE3_INVENTAR_ABGLEICH_20261201.md` erklaert.

Die Testreihenfolge fuer PC und spaeter fuer ein freigegebenes iPhone lautet:

1. `npm.cmd run test:website-inventory`, `npm.cmd run test:inventory-reconciliation`, `node scripts/test-html-integrity.mjs` und `node scripts/test-responsive-contract.mjs`.
2. Oeffentlich: Startseite, Community/Discord-Widget, Twitch-/TikTok-/YouTube-Projektionen, Games, Shop und Produktdetailseite.
3. Account: Registrierung, Login/MFA, E-Mail-Verifizierung, Recovery, Sessions und Einstellungen.
4. Creator: Dashboard, Mediathek, Stream Studio, Stream Maker, Cut Studio, Audio Studio, Widget Studio, Scene Studio und Universal Builder.
5. Uebergaben: Vorschau, Export, Multi-Publisher-Preview, lokales Multistreaming, Launcher-Claim/Heartbeat, PlayStation-Import und OBS-Read-only.
6. Administration: Admin-Gate, Creator-Uebersicht, Katalog-/Betriebsstatus, Support, Beta und Release-Readiness.

Dafuer stehen insbesondere `npm.cmd run test:creator-studios`,
`npm.cmd run test:publisher-pipeline`, `npm.cmd run test:publisher-routes`,
`npm.cmd run test:local-multistream`, `npm.cmd run test:native-render-e2e`,
`npm.cmd run test:local-runtime`, `npm.cmd run test:playstation-import` und
`npm.cmd run test:discord` bereit. Multi-Publisher und Multistreaming bleiben
lokale Preview-/Loopback-Tests; es werden keine externen Ziele belastet.

## Sichere mobile Vorbereitung

Ein iPhone-Test darf erst nach gesonderter Zustimmung erfolgen. Bis dahin
bleibt die Website auf Loopback gebunden. Der persoenliche Testschritt ist:

1. Auf dem PC die private IPv4-Adresse des aktiven lokalen Netzwerks ablesen.
2. Zustimmung fuer einen zeitlich begrenzten lokalen Test einholen.
3. Nur dann einen kontrollierten Prozess mit `HOST=0.0.0.0` und passender
   lokaler Firewallregel starten.
4. Nach dem Test Prozess, Regel und Zugriff wieder beenden.

Der zentrale Assistent fuehrt diese Aenderungen nicht selbst aus.

## Shop und Schutzgrenzen

Shop-Architektur und technische Katalogpruefung bleiben erhalten. Da keine
autorisierte Produktentscheidung vorliegt, werden keine neuen Produkte,
Preise, Bestaende, Bilder oder Billing-/Commerce-Funktionen erfunden. Alte
Streamdesignpakete bleiben entfernt. Migration 026 bleibt
Produktionsfreigabeblocker; es gibt keinen Push, Merge, Deployment, keine
Produktionsdatenbank, keine echten Veroeffentlichungen, keinen Live-Stream und
keine OBS-Schreibaktion.

## Offene persoenliche Schritte

- Provider-App-Einstellungen und OAuth-Zustimmungen je Anbieter bestaetigen.
- Getrenntes Creator-Testkonto und Browserprofil verwenden.
- OBS-Read-only-Handschlag auf dem lokalen Testgeraet durchfuehren.
- Launcher auf einem freigegebenen Windows-Testgeraet koppeln.
- Sichtbarkeit echter Providerdaten je Bereich separat freigeben.
- Erst danach Token widerrufen oder Testkonto bereinigen.

Bis diese Schritte erfolgt sind, werden reale Providerdaten als `ungetestet`
oder `blockiert` behandelt und nicht durch synthetische Zahlen ersetzt.

## Lokale Nachweise dieses Stands

- `npm.cmd run check`: PASS; 49 HTML-Seiten, Design-/Boundary-/Security-/Provider-/Creator-/Admin-Vertraege bestanden.
- `node scripts/test-local-platform-configurator.mjs`: PASS; DPAPI-/localhost-/Read-only-/Gesamtbereich-Vertrag bestaetigt.
- `node scripts/test-website-function-inventory.mjs`: PASS; 59 Seiten und 26 Kernfluesse.
- `node scripts/test-inventory-reconciliation.mjs`: PASS; 49 regulaere Seiten plus 10 technische Endpunkte.
- `node scripts/test-local-runtime-smoke.mjs`: PASS; lokaler Server, Health, Startseite, Adminseite und Shop erreichbar.
- `node scripts/test-restart-recovery.mjs`: PASS auf isolierter PostgreSQL-18.6; Publisher-Auftrag blieb ueber Neustart erhalten und wurde danach als lokaler Mock abgeschlossen.
- `node scripts/test-native-render-e2e.mjs` mit den bereits vorhandenen lokalen FFmpeg-/FFprobe-Binaerdateien: PASS; zwei echte H.264/AAC-Ausgaben im Hochformat, FFprobe bestaetigt.
- Kurzlebiger DB-gestuetzter Prozess mit dem aktuellen Code: `/api/ready` `ok=true`, Datenbank `true`, Facebook `false`, EventSub `false`; keine OAuth- oder Schreibaktion gestartet.
- Die bereits laufende Instanz auf `http://localhost:10001` antwortete waehrend der Pruefung mit `/api/ready` und verbundener isolierter Datenbank. Sie wurde nicht beendet, weil der fremde Prozessbesitz nicht sicher verifiziert werden konnte.

Die offene reale Abnahme betrifft damit nur persoenliche OAuth-Zustimmungen,
Providerdaten, das freigegebene Windows-Testgeraet, den OBS-Read-only-
Handschlag und eine gesondert erlaubte iPhone-LAN-Pruefung. Sie ist kein
fehlgeschlagener lokaler Vertragstest und wird nicht als erledigt behauptet.

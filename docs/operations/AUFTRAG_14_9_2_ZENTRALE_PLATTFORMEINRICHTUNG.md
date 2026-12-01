# Auftrag 14.9.2 – zentrale Plattformeinrichtung

Stand: 2026-12-01
Lokaler Arbeitsstand: `5e8ae78653722e68a9351cd41760dd26d6e541aa`

## Ergebnis

Der bisherige Twitch-Einzelassistent wurde durch einen zentralen lokalen Einrichtungsassistenten ergänzt:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\configure-local-platforms.ps1
```

Der Assistent:

- übernimmt vorhandene Werte, soweit sie unter dem aktuell angemeldeten Windows-Benutzer per DPAPI entschlüsselbar sind;
- übernimmt die bisherige Twitch-Datei `%TEMP%\cfs-zockt-pg18-local-14-9-runtime\twitch-local-config.xml` einmalig in die dauerhafte benutzergebundene Ablage `%LOCALAPPDATA%\CFS-Zockt\platform-config.xml`;
- fragt fehlende Clientdaten verborgen und nur für die ausgewählten Plattformen ab;
- speichert die Geheimnisse ausschließlich als `SecureString`/DPAPI unter dem Benutzerprofil, nicht im Repository, in Prozessargumenten, Logs oder Ausgaben;
- erhält vorhandene Session- und Provider-Verschlüsselungsschlüssel;
- setzt die lokalen Origins und tatsächlich implementierten Callback-Pfade auf `http://localhost:10001`;
- prüft PostgreSQL auf `127.0.0.1:64549`, `/api/ready` und `/api/integrations/status`;
- startet die Website höchstens einmal neu und beendet nur einen als Website-3-Prozess verifizierten Prozess;
- lässt fremde Portbeleger unangetastet;
- öffnet anschließend die zentrale Integrationsübersicht, ohne OAuth zu starten.

Einzelne Plattformen können für einen späteren Durchlauf übersprungen werden:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\configure-local-platforms.ps1 -SkipPlatforms YouTube,TikTok,Discord
```

Der bisherige Befehl `scripts/configure-local-twitch.ps1` bleibt als Kompatibilitätsaufruf erhalten und delegiert ausschließlich an den zentralen Assistenten.

## Fehlerbefund aus 14.9.1B

Die lokale Fehlerdatei meldete ausschließlich `EADDRINUSE` für `127.0.0.1:10001`. Die gespeicherte `runtime-state.json` verwies auf einen nicht mehr existierenden Server-PID-Eintrag `12368`; deshalb wurde der tatsächlich laufende Website-Prozess nicht beendet und ein zweiter Node-Prozess gestartet. Das ist ein Prozess-/Zustandsfehler des alten Assistenten, kein Datenbank- oder Twitch-Konfigurationsfehler.

Der laufende lokale Stand wurde anschließend ohne Prozessbeendigung geprüft:

| Prüfung | Ergebnis |
|---|---|
| `http://localhost:10001/api/ready` | `200`, `ok=true` |
| Datenbankbereitschaft | verbunden |
| PostgreSQL | 18.6 auf `127.0.0.1:64549` |
| angewendete Migrationen | 35 |
| `http://127.0.0.1:10001/api/ready` | `200`, `ok=true` |
| `http://[::1]:10001/api/ready` | nicht gebunden; Website bindet absichtlich IPv4 `127.0.0.1` |
| `/api/integrations/status` | Twitch `true`, EventSub `false`, keine Schreibaktion |

Der DPAPI-Inhalt wurde nur strukturell geprüft. Eine Entschlüsselung aus der Codex-Sandbox war erwartungsgemäß nicht möglich, weil DPAPI an den Windows-Benutzer gebunden ist; es wurden dabei keine Werte ausgegeben. Der erfolgreiche Lauf des Auftraggebers hat die Werte bereits lokal in den Website-Prozess übernommen, was durch `Twitch=true` bestätigt ist.

## Tatsächliche Implementierungsmatrix

| Plattform | Implementierung im Master | Callback / Konfiguration | Lesender Umfang | Status |
|---|---|---|---|---|
| Twitch | vorhanden: OAuth, PKCE, Helix, Status, Videos, Clips, Refresh, Revoke | `http://localhost:10001/auth/twitch/callback`; `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TWITCH_REDIRECT_URI` | Kanal, Profilbild, Followerzahl mit Scope, Live-/Offline-/Unbekannt-Status, Titel, Spiel, Videos, Clips | technisch vorbereitet; echte Verbindung wartet auf ausdrückliche Browserfreigabe |
| YouTube | vorhanden: OAuth, Refresh, Kanal-, Playlist-, Video- und Live-Lesemodell | `http://localhost:10001/auth/youtube/callback`; `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, optional `YOUTUBE_API_KEY` für öffentliche Daten | Kanal, Statistiken, Uploads-Playlist, Videos, Playlists, Live-Felder | technisch vorbereitet; OAuth und API-Konfiguration offen |
| TikTok | vorhanden: Login Kit/Display API, PKCE, Refresh, Revoke, Profil, Statistiken, Videos | `http://localhost:10001/api/auth/tiktok/callback`; `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI` | Profil, freigegebene Statistiken, Video-Liste und Vorschaubilder | technisch vorbereitet; App-Freigaben und OAuth offen |
| Discord | vorhanden: öffentliches Widget mit Allowlist, Cache und neutralem Fallback | keine OAuth-Callback-URL; `DISCORD_GUILD_ID`, `DISCORD_WIDGET_ENABLED=true` | Servername, Serverbild, öffentliche Widgetwerte; Online-/Mitgliederwerte korrekt als ungefähr bzw. widgetabhängig | technisch vorbereitet; Guild-ID und Widgetfreigabe offen |
| Instagram | im aktuellen Master nicht implementiert | keine Route und daher keine zulässige Callback-URL | keine Daten werden behauptet oder abgerufen | BLOCKIERT; separate Providerimplementierung und voraussichtlich additive Schemafreigabe erforderlich |

Die Statuswerte der Website werden nicht durch die Eingabe allein als „verbunden“ markiert. Eine echte Verbindung entsteht erst nach erfolgreicher Providerautorisierung, Tokenprüfung und accountgebundener Synchronisierung.

## Entwicklerportale und externe Voraussetzungen

### Twitch

- Entwicklerportal: <https://dev.twitch.tv/console/apps>
- Die bereits registrierte lokale URI muss exakt `http://localhost:10001/auth/twitch/callback` bleiben.
- Der aktuelle OAuth-Start fordert nur `moderator:read:followers`; EventSub, Chat, Publishing und Stream-Key bleiben deaktiviert.
- Für den echten Schritt meldet sich ausschließlich der Auftraggeber im Browser an und erteilt die einzelne Zustimmung.

### YouTube / Google

- Google Cloud Credentials: <https://console.cloud.google.com/apis/credentials>
- YouTube Data API v3 muss aktiviert werden.
- Für private Kanalinformationen verwendet die Implementierung ausschließlich `https://www.googleapis.com/auth/youtube.readonly`.
- Die lokale Callback-URI lautet exakt `http://localhost:10001/auth/youtube/callback`; Google erlaubt localhost-Ausnahmen von der HTTPS-Regel.
- Ein API-Key ist nur für die vorhandene öffentliche, unauthentifizierte Kanalprojektion erforderlich und darf restriktiv eingeschränkt werden.
- Upload, Publishing und Streamstart sind nicht Bestandteil.

### TikTok

- Entwicklerportal: <https://developers.tiktok.com/>
- Login Kit und Display API müssen in der App aktiviert sein.
- Die App benötigt die exakt registrierte URI `http://localhost:10001/api/auth/tiktok/callback`.
- Angefordert werden die vorhandenen Scopes `user.info.basic`, `user.info.profile`, `user.info.stats` und `video.list`; zusätzliche Scopes bleiben genehmigungsabhängig.
- Kein Scraping und kein LIVE-Status aus einer nicht offiziell bereitgestellten Quelle.

### Discord

- Server-Widget-Dokumentation: <https://support.discord.com/hc/en-us/articles/228383668-Intro-to-the-Server-Widget>
- Das Server-Widget muss öffentlich aktiviert sein.
- Es wird nur die Guild-ID benötigt; kein Bot-Token und kein Discord-OAuth-Login.
- Öffentliche Werte bleiben als Widgetwerte bzw. ungefähr gekennzeichnet.

### Instagram

- Die offizielle Instagram-API mit Instagram Login ist unter <https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/> dokumentiert.
- Die Website 3 besitzt dafür aktuell keinen Providervertrag, keine OAuth-Route, keine Tokenpersistenz und kein Read-Model.
- Deshalb fragt der zentrale Assistent keine Instagram-Geheimnisse ab, erfindet keine Callback-URL und zeigt keine Instagram-Daten an.
- Eine Umsetzung wäre ein eigener, vorher freizugebender Entwicklungsumfang; dabei wäre eine additive Migration nur als separater SQL-Entwurf vorzulegen. Bestehende Migrationen werden nicht verändert.

## Gemeinsamer Autorisierungsablauf

Nach dem lokalen Lauf öffnet der Assistent `/pages/integrations.html`. Dort werden Serverkonfiguration, Verbindung und Synchronisierung getrennt angezeigt. Die Reihenfolge für eine echte Einrichtung lautet:

1. Der Auftraggeber prüft die jeweilige App-Konfiguration im offiziellen Portal.
2. Der Auftraggeber öffnet die lokale Integrationsübersicht.
3. Der Auftraggeber startet genau eine gewünschte OAuth-Verbindung.
4. Der Auftraggeber meldet sich beim Provider an und bestätigt die angezeigten Leseberechtigungen.
5. Danach prüft die Website Tokenbindung, Kontoidentität, Persistenz, Aktualisierung und neutrale Fehlerzustände.
6. Öffentliche Sichtbarkeit wird separat bestätigt und nicht automatisch aus einer privaten Verbindung abgeleitet.

Bis zu einer ausdrücklichen Zustimmung wurde kein OAuth gestartet, kein Provider-Token erzeugt und keine Provider-Schreibaktion ausgeführt.

## Tests und Nachweise

- `powershell.exe` Parserprüfung für `configure-local-platforms.ps1`: PASS.
- `powershell.exe` Parserprüfung für den Twitch-Kompatibilitätsaufruf: PASS.
- `node --check server.js`: PASS.
- `node scripts/test-local-platform-configurator.mjs`: PASS.
- `node scripts/test-provider-configuration.mjs`: vorheriger Baseline-Nachweis PASS.
- `node scripts/test-twitch-integration.mjs`: vorheriger Baseline-Nachweis PASS.
- `npm.cmd run test:local-runtime`: vorheriger Baseline-Nachweis PASS.
- Lokale Live-Prüfung von `/api/ready`, PostgreSQL 18.6 und 35 Migrationen: PASS.

Nicht als erfolgreich behauptet werden: echte YouTube-, TikTok-, Discord- oder Instagram-Kontoverbindungen, echte Providerdaten, öffentliche Sichtbarkeitsfreigaben, OBS-Realverbindung sowie Launcher-/PlayStation-Realabnahmen.

## Schutzgrenzen und Rollback

Es wurden keine Produktions- oder externen Staging-Datenbanken, Providerkonten, Migrationen, ACL-Umgehungen, PR #124, Deployments, Pushes oder Merges verändert. EventSub und Chat bleiben deaktiviert. Discord-OAuth, OBS-Schreibaktionen, CFS AI, Multi-Publisher, Billing, Commerce und vorgefertigte Streamdesignpakete bleiben deaktiviert bzw. entfernt. Migration 026 bleibt Produktionsfreigabeblocker.

Rollback: den lokalen Commit dieser Änderung zurücknehmen oder den zentralen Assistenten nicht ausführen. Die dauerhafte DPAPI-Datei außerhalb des Repositorys wird nicht automatisch gelöscht; sie kann ausschließlich vom Auftraggeber unter seinem Windows-Benutzer entfernt werden, wenn die lokale Konfiguration bewusst zurückgesetzt werden soll. Die Website und das isolierte PostgreSQL-Runtime-Verzeichnis werden dadurch nicht gelöscht.

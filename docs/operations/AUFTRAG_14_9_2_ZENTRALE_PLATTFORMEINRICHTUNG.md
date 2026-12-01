# Auftrag 14.9.2 – zentrale Plattformeinrichtung

Stand: 2026-12-01
Lokaler Arbeitsstand: siehe den vollständigen lokalen Commit-SHA im Abschlussbericht.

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

Einzelne Plattformen können in einem späteren Durchlauf über den vorhandenen `-SkipPlatforms`-Parameter übersprungen werden; der gemeinsame Abschlusslauf verwendet jedoch alle fünf Plattformen.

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
| Instagram | vorhanden: Business Login, OAuth, DPAPI-Token, Refresh, Profil-/Medien-Lesezugriff, Synchronisierung und Sichtbarkeit | `http://localhost:10001/auth/instagram/callback`; `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_REDIRECT_URI` | professionelles Instagram-Profil, Follower-/Following-/Medienzahl, Beiträge/Reels und offiziell gelieferte Medienkennzahlen; keine Schreibaktionen | Code und UI umgesetzt; echte Persistenz/Synchronisierung wartet auf Freigabe des separaten SQL-Entwurfs 036 und ausdrückliche OAuth-Zustimmung |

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

- Die offizielle Instagram-Dokumentation beschreibt Business Login, den Authorization-Code-Ablauf, die kurz- und langlebige Tokenstufe sowie die Erneuerung langlebiger Tokens: <https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login>.
- Der zentrale Assistent fragt `INSTAGRAM_APP_ID` und `INSTAGRAM_APP_SECRET` verborgen ab und setzt exakt `http://localhost:10001/auth/instagram/callback`. Er verlangt keine Discord-Secrets und startet keinen OAuth-Ablauf selbst.
- Der technische Scope ist bewusst auf `instagram_business_basic` begrenzt. Es werden nur Profil-, Medien- und die von Meta mitgelieferten Kennzahlen gelesen; Publishing, Messaging und Kommentarverwaltung werden nicht angefordert.
- Die Integration ist accountgebunden, verschlüsselt Tokens mit der bestehenden Provider-Kryptografie, unterstützt Refresh, lokale Trennung und eine standardmäßig private öffentliche Projektion. Profilbild- und Medien-URLs werden vor der Ausgabe auf HTTPS-Allowlists geprüft.
- `docs/operations/036_instagram_read_model.sql` ist ausschließlich ein separater SQL-Entwurf. Er ist nicht in `src/migrations.js` registriert und nicht angewendet. Ohne gesonderte Freigabe bleibt Instagram im UI als konfiguriert, aber für echte Persistenz/Synchronisierung als Schema-offen ausgewiesen.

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
- `node --check src/instagram.js`: PASS.
- `node --check assets/js/cfs-home-instagram.js`: PASS.
- `npm.cmd run test:instagram` beziehungsweise `node scripts/test-instagram-integration.mjs`: PASS.
- `node scripts/test-local-platform-configurator.mjs`: PASS.
- `node scripts/test-provider-configuration.mjs`: vorheriger Baseline-Nachweis PASS.
- `node scripts/test-twitch-integration.mjs`: vorheriger Baseline-Nachweis PASS.
- `npm.cmd run test:local-runtime`: vorheriger Baseline-Nachweis PASS.
- Lokale Live-Prüfung von `/api/ready`, PostgreSQL 18.6 und 35 Migrationen: PASS.

Nicht als erfolgreich behauptet werden: echte YouTube-, TikTok-, Discord- oder Instagram-Kontoverbindungen, echte Providerdaten, öffentliche Sichtbarkeitsfreigaben, OBS-Realverbindung sowie Launcher-/PlayStation-Realabnahmen. Für Instagram ist zusätzlich die separate Freigabe des SQL-Entwurfs 036 erforderlich; davor wird keine reale Persistenz vorgetäuscht.

## Schutzgrenzen und Rollback

Es wurden keine Produktions- oder externen Staging-Datenbanken, Providerkonten, Migrationen, ACL-Umgehungen, PR #124, Deployments, Pushes oder Merges verändert. EventSub und Chat bleiben deaktiviert. Discord-OAuth, OBS-Schreibaktionen, CFS AI, Multi-Publisher, Billing, Commerce und vorgefertigte Streamdesignpakete bleiben deaktiviert bzw. entfernt. Migration 026 bleibt Produktionsfreigabeblocker.

Rollback: den lokalen Commit dieser Änderung zurücknehmen oder den zentralen Assistenten nicht ausführen. Die dauerhafte DPAPI-Datei außerhalb des Repositorys wird nicht automatisch gelöscht; sie kann ausschließlich vom Auftraggeber unter seinem Windows-Benutzer entfernt werden, wenn die lokale Konfiguration bewusst zurückgesetzt werden soll. Die Website und das isolierte PostgreSQL-Runtime-Verzeichnis werden dadurch nicht gelöscht.

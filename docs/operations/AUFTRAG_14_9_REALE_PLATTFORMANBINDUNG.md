# Auftrag 14.9 – Reale Plattformanbindung

Stand: 2026-12-01  
Ausgangscommit: `c88f6a6829e3cff4b31d685c3e02f184fa24affd`

## Aktueller lokaler Betriebsstand

Die lokale Prüf­umgebung läuft ausschließlich auf Loopback und verwendet keine externe oder produktive Datenbank:

- Website: `http://127.0.0.1:10001`
- PostgreSQL: `127.0.0.1:64549`, Datenbank `postgres`, PostgreSQL `18.6`
- Datenverzeichnis: `%TEMP%\cfs-zockt-pg18-local-14-9-runtime\data`
- Migrationen angewendet: `35`
- Bereitschaft: `/api/ready` = `true`
- Synthetische Konten: `creator-14-9@example.test`, `admin-14-9@example.test`
- Testdaten und Passwortdatei liegen ausschließlich im temporären lokalen Runtime-Verzeichnis und werden nicht versioniert.

Die Browserprüfung hat die lokale Anmeldung und den Übergang in das Creator Dashboard sichtbar bestätigt. Es wurden keine echten E-Mails versendet.

### Start und Stopp

Für einen erneuten lokalen Start in zwei regulären PowerShell-Fenstern:

```powershell
$runtime = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime'
$pgPassword = (Get-Content (Join-Path $runtime 'initdb-password.txt') -Raw).Trim()
Start-Process -FilePath 'C:\Program Files\PostgreSQL\18\bin\postgres.exe' `
  -ArgumentList @('-D',(Join-Path $runtime 'data'),'-h','127.0.0.1','-p','64549') `
  -WindowStyle Hidden
```

Danach im Projektordner:

```powershell
$env:DATABASE_URL = "postgresql://cfs_local_14_9:$pgPassword@127.0.0.1:64549/postgres"
$env:DATABASE_SSL = 'false'
$env:CFS_CI_DATABASE_ACCEPTANCE = 'yes'
$env:CFS_CI_ADMIN_EMAILS = 'admin-14-9@example.test'
$env:SESSION_SECRET = 'nur-fuer-diesen-lokalen-testlauf'
$env:ASSET_UPLOAD_ROOT = Join-Path $runtime 'uploads'
$env:APP_BASE_URL = 'http://127.0.0.1:10001'
$env:HOST = '127.0.0.1'
$env:PORT = '10001'
npm.cmd run migrate
npm.cmd start
```

Zum Stoppen ohne Datenlöschung:

```powershell
$state = Get-Content (Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime\runtime-state.json') -Raw | ConvertFrom-Json
Stop-Process -Id ([int]$state.server_pid) -Force
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D $state.data_dir -m fast -w stop
```

Das temporäre Cluster darf erst nach Prüfung mit einem expliziten, exakt auf dieses Runtime-Verzeichnis begrenzten `Remove-Item` entfernt werden. Die lokale Testumgebung ist kein Produktions- oder Staging-Ersatz.

## Zentrale Integrationsübersicht

Die Seite `/pages/integrations.html` und die zugehörigen Status-APIs bleiben die zentrale Anlaufstelle. Der lokale API-Stand wurde ohne Secrets geprüft:

| Bereich | Lokaler Status | Nachweis / Bedeutung |
|---|---|---|
| Datenbank | ERREICHBAR | `/api/ready`, PostgreSQL 18.6, 35 Migrationen |
| Twitch | NICHT KONFIGURIERT | Keine Client-ID/-Secret; kein OAuth und kein Datenabruf |
| TikTok | NICHT KONFIGURIERT | Keine Client-Key/-Secret; kein OAuth und kein Datenabruf |
| YouTube | NICHT KONFIGURIERT | Keine OAuth-Clientdaten/API-Key; kein Datenabruf |
| Discord | NICHT KONFIGURIERT | Widget aktiviert, aber keine `DISCORD_GUILD_ID`; keine Statistik behauptet |
| PlayStation | NICHT KONFIGURIERT | Kein Provider-/Client-Eintrag; kein PSN-Zugangsdatenverfahren |
| Windows-Launcher | NICHT KONFIGURIERT | Kein Device-Signing-Secret/Bridge-Secret; keine Gerätekopplung |
| Mail | NICHT KONFIGURIERT | Keine Resend-/Mail-Konfiguration; keine echte Mail versendet |
| Öffentlicher LIVE-Status | UNBEKANNT | `source=unavailable`; keine Fake-Livezahlen |
| Öffentliche Community-Daten | UNVERFÜGBAR | Nur bestätigte Providerdaten werden angezeigt |

## Plattformprotokoll

### Twitch

- Technisch vorbereitet: JA; offizielle OAuth-, PKCE-, Token-Refresh-, Revoke-, Status-, Video-, Clip- und EventSub-Verträge vorhanden.
- Tatsächlich eingerichtet/verbunden: NEIN; lokale Konfiguration fehlt.
- Erforderliche Hauptberechtigung: `moderator:read:followers`.
- Optionaler lesender EventSub-/Chat-Umfang: `moderator:read:followers`, `user:read:chat`.
- Produktions-Callback: `https://cfs-zockt.de/auth/twitch/callback`.
- Lokaler Callback für diesen Lauf: `http://127.0.0.1:10001/auth/twitch/callback`, sofern Twitch eine lokale Callback-URI für die App zulässt.
- Zu prüfen nach Zustimmung: Profil, Profilbild, Follower, LIVE-/Offline-Status, Zuschauer, Spiel, Titel, Videos, Clips, Tokenablauf, Sync und EventSub.
- Noch offen: Twitch-Client-ID/-Secret im sicheren lokalen Umfeld setzen, Callback exakt im Twitch Developer Console registrieren, OAuth gemeinsam durchführen, anschließend Datenprojektionen auf Startseite, Twitch-Seite, Dashboard und geeigneten Tools prüfen.

### TikTok

- Technisch vorbereitet: JA; offizielle OAuth-/Display-API-Anbindung, Persistenz, Refresh und Synchronisierung vorhanden.
- Tatsächlich eingerichtet/verbunden: NEIN; lokale Konfiguration fehlt.
- Erforderliche Scopes: `user.info.basic`, `user.info.profile`, `user.info.stats`, `video.list`.
- Callback muss exakt der im TikTok Developer Portal registrierten URI entsprechen; der vorhandene Produktionswert ist `https://cfs-tiktok-backend.onrender.com/api/auth/tiktok/callback`.
- Datenumfang: Profil, verfügbare Profilstatistiken und Videos. Ein allgemeiner TikTok-LIVE-Status wird nicht behauptet.
- Noch offen: TikTok Client-Key/-Secret und registrierte Callback-URI sicher setzen, OAuth gemeinsam durchführen und Creator-/öffentliche Projektion prüfen.

### YouTube

- Technisch vorbereitet: JA; Google-/YouTube-OAuth, Refresh, Kanal-, Playlist-, Video-, Statistik- und Live-Lesemodell vorhanden.
- Tatsächlich eingerichtet/verbunden: NEIN; lokale Konfiguration fehlt.
- Einziger OAuth-Scope: `https://www.googleapis.com/auth/youtube.readonly`.
- Produktions-Callback: `https://cfs-zockt.de/auth/youtube/callback`.
- Lokaler Callback für diesen Lauf: `http://127.0.0.1:10001/auth/youtube/callback`, sofern Google diese lokale URI in der OAuth-Clientkonfiguration akzeptiert.
- Publishing, Upload und Streamstart bleiben deaktiviert.
- Noch offen: Google OAuth Client-ID/-Secret sicher setzen, Callback registrieren, OAuth gemeinsam durchführen und Kanal-/Content-/Live-Projektionen prüfen.

### Discord

- Technisch vorbereitet: JA; öffentliches Discord-Widget mit Validierung, Cache und neutralen Fehlerzuständen.
- Tatsächlich eingerichtet/verbunden: NEIN; `DISCORD_GUILD_ID` fehlt.
- Kein Discord-OAuth-Login, keine privaten Mitgliederlisten und keine erfundenen Statistiken.
- Einrichtung: Discord-Server-Widget in den Servereinstellungen aktivieren, die öffentliche Guild-ID sicher als Konfiguration setzen und danach `/api/public/discord` sowie die öffentliche Community-Projektion prüfen.
- Noch offen: Zustimmung zur öffentlichen Darstellung und konkrete Guild-ID-Konfiguration.

### PlayStation

- Technisch vorbereitet: JA; validierter Import-/Launcher-Katalog, accountbezogene Sichtbarkeit und öffentliche Spieleprojektion vorhanden.
- Tatsächlich eingerichtet/verbunden: NEIN; keine automatische PSN-Live-Schnittstelle und keine Providerkonfiguration.
- Zulässiger Weg: vorhandene validierte Import-/Launcher-Daten oder manuelle, vom Auftraggeber freigegebene Auswahl.
- Unzulässig: inoffizielle PSN-Zugangsdatenverfahren.
- Noch offen: lokale/Launcher-Quelle mit tatsächlich verfügbaren Daten bereitstellen, Sichtbarkeit freigeben und die letzten drei Spiele nur bei bestätigter Quelle auf der Startseite anzeigen.

### Windows-Launcher

- Technisch vorbereitet: JA; Device-Registration, signierte Gerätezertifikate, Pairing, Heartbeat, Jobs und Widerruf sind implementiert.
- Tatsächlich eingerichtet/verbunden: NEIN; `LAUNCHER_DEVICE_SIGNING_SECRET` und kontrollierte Bridge-Konfiguration fehlen.
- Keine ACL-Änderungen und keine Sandbox-Umgehung.
- Noch offen: Auftraggeber startet die vorhandene Electron-GUI regulär, danach gemeinsame Gerätekopplung und ausschließlich lesende Status-/Jobabnahme.

### FFmpeg/FFprobe

- Technisch vorbereitet: JA; native Medienverarbeitung und Exportpfad sind vorhanden.
- Tatsächlich geprüft: NEIN; `ffmpeg.exe` und `ffprobe.exe` sind in der Umgebung nicht installiert.
- Noch offen: checksum-geprüfte portable Binärdateien in der lokalen Umgebung bereitstellen und danach einen synthetischen Creator-Export ausführen. Keine neue Exportimplementierung erforderlich.

### OBS Studio

- Technisch vorbereitet: JA; Browserquellen, signierte URLs und lesende OBS-Verträge vorhanden.
- Installierte Anwendung erkannt, zum Prüfzeitpunkt nicht gestartet; keine WebSocket-Verbindung konfiguriert.
- Tatsächlich verbunden: NEIN.
- Noch offen: Auftraggeber startet OBS und aktiviert die lesende WebSocket-Konfiguration; anschließend werden Version, Szenen, Programmszene, Quellen und eigene Browserquellen geprüft. Keine Schreibaktion, kein Stream- oder Aufnahmestart.

## Account, Mail und Sicherheit

- Registrierung und Login mit synthetischen lokalen Konten geprüft.
- Passwort-Recovery, E-Mail-Verifizierung, Sessionverwaltung, MFA-/Recovery-Code-Verträge und Account-Isolation bleiben in der vorhandenen Website aktiv.
- Mailzustand lokal: `email_verification_available=false`; daher keine echten Mails und keine positive Zustellung behauptet.
- Passkeys bleiben gemäß bestehender Installation deaktiviert, solange keine WebAuthn-Konfiguration vorhanden ist.
- Synthetische Konten und Testpasswort werden nicht in Git, Bericht oder Chat veröffentlicht.

## Schutzgrenzen und offene externe Schritte

Es wurden keine Produktions- oder externen Staging-Datenbanken, Providerkonten, PR #124, Migrationen oder ACLs verändert. Es gab keine Provider-Schreibaktionen, Käufe, Deployments, Pushes, Merges, Discord-OAuth-Anmeldung oder OBS-Schreibaktion. CFS AI, Multi-Publisher, Billing, Commerce und vorgefertigte Streamdesignpakete bleiben deaktiviert bzw. entfernt. Migration 026 bleibt Produktionsfreigabeblocker.

Für die reale Einrichtung ist als nächster Benutzerinteraktionsschritt jeweils die konkrete Providerfreigabe erforderlich. Dabei werden nur die oben genannten Client-/Callback-/Scope-Einstellungen verwendet; Passwörter, Tokens und API-Secrets werden ausschließlich lokal in einer sicheren Konfiguration gesetzt und niemals im Chat angefordert.

## Nachweise

- Lokaler Statuslauf: PostgreSQL `18.6`, `35` Migrationen, `/api/ready=true`.
- `/api/integrations/status`: Datenbank `true`; Twitch, TikTok, YouTube, PlayStation und Launcher `false`.
- `/api/account/mail/status`: Mailzustellung nicht konfiguriert.
- `/api/public/live-session`: `status=unknown`, `source=unavailable`.
- `/api/public/community-stats`: nur bestätigte Providerdaten werden angezeigt.
- Browser: synthetischer Creator-Login und Dashboard-Übergang sichtbar geprüft.
- Frühere lokale Website-3-Regressions- und PG18-Abnahme aus Auftrag 14.8.4 bleibt gültig; seitdem wurden keine Produktfunktionen oder Migrationen geändert.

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

## Auftrag 14.9.1 – Twitch-Realanbindung vorbereiten

### Lokaler Konfigurationsbefund

- Die laufende Website meldet `ready=true` und die Datenbankverbindung ist aktiv.
- Es gibt keine lokale `.env`-Datei und keine sichtbare Twitch-Client-ID, kein Client-Secret und keinen Provider-Token-Schlüssel in der lokalen Umgebung. Es ist daher keine geeignete Twitch-Developer-Anwendung konfiguriert oder identifizierbar.
- Die vorhandene `.env.example` enthält ausschließlich Konfigurationsnamen und Beispielwerte; daraus wurde kein Secret übernommen.
- Die authentifizierte Creator-Integrationsübersicht meldet:
  - OAuth implementiert: JA
  - Serverkonfiguration: OFFEN
  - Verbindung: `not_connected`
  - Synchronisierung: `not_configured`
  - Tokenstatus: `not_connected`
  - Öffentliche/Creator-Daten: nicht verfügbar
- Es wurde kein Twitch-OAuth-Start und keine Provideranfrage ausgeführt.

### Exakte Callback-URL

Die Implementierung in `src/provider-oauth.js` verwendet für Twitch den Pfad `/auth/twitch/callback`. Sie akzeptiert nur exakt diesen Pfad ohne Query oder Fragment. Mit der laufenden lokalen Adresse lautet die Callback-URL:

```text
http://127.0.0.1:10001/auth/twitch/callback
```

Für die spätere Produktionsumgebung ist der vorhandene Zielwert:

```text
https://cfs-zockt.de/auth/twitch/callback
```

Die Twitch Developer Console muss die tatsächlich verwendete URI exakt registrieren. Die Anwendung erzwingt HTTPS außerhalb von `localhost`/`127.0.0.1` und verwirft abweichende Pfade, Querys oder Fragmente.

### Benötigte lokale Umgebungsvariablen

Die Werte werden ausschließlich lokal in einer sicheren Umgebung gesetzt; sie gehören nicht in Chat, Git, Screenshots oder Freigabepakete:

```text
TWITCH_CLIENT_ID=<Twitch-Developer-App-Client-ID>
TWITCH_CLIENT_SECRET=<Twitch-Developer-App-Client-Secret>
TWITCH_REDIRECT_URI=http://127.0.0.1:10001/auth/twitch/callback
SESSION_SECRET=<bestehender lokaler Session-Schlüssel>
PROVIDER_TOKEN_KEY=<stabiler lokaler Verschlüsselungsschlüssel für Provider-Tokens>
```

Optional und für diesen vorbereitenden Schritt deaktiviert:

```text
TWITCH_EVENTSUB_SECRET=<nur bei später freigegebener lesender EventSub-Ingestion>
TWITCH_EVENTSUB_INGESTION_ENABLED=false
TWITCH_EVENTSUB_CHAT_RETENTION_DAYS=7
```

`PROVIDER_TOKEN_KEY` ist erforderlich, weil Twitch-Tokens verschlüsselt gespeichert werden. Ein Wechsel dieses Schlüssels macht bereits gespeicherte Provider-Tokens unlesbar, sofern keine kontrollierte Schlüsselrotation durchgeführt wird.

### Aktuelle OAuth-Berechtigungen

Der vorhandene Twitch-OAuth-Start fordert derzeit ausschließlich:

```text
moderator:read:followers
```

Damit können nach erfolgreicher Autorisierung Profil-/Kanalinformationen, Streamstatus, Kanalinformationen, Videos und Clips gelesen werden; die Followerzahl ist an die passende Berechtigung gebunden. Es werden keine Stream-Key-, Upload-, Publishing- oder Schreibberechtigungen angefordert.

`user:read:chat` ist im vorhandenen EventSub-Lesevertrag als möglicher späterer Lesescope dokumentiert, wird vom aktuellen OAuth-Start aber nicht angefordert. Es werden keine Chatnachrichten gesendet und keine EventSub-Subscriptions automatisch erstellt.

### Konkreter Einrichtungsschritt für den Auftraggeber

1. In der Twitch Developer Console eine bestehende geeignete Anwendung auswählen oder eine neue Anwendung für `cfs_zockt` anlegen.
2. Als OAuth Redirect URL exakt `http://127.0.0.1:10001/auth/twitch/callback` registrieren. Für die spätere Produktion zusätzlich nur bei Bedarf `https://cfs-zockt.de/auth/twitch/callback` registrieren.
3. Client-ID und Client-Secret ausschließlich in der lokalen sicheren Konfiguration des laufenden Testkontos hinterlegen; nicht im Chat mitteilen.
4. Einen stabilen `PROVIDER_TOKEN_KEY` lokal setzen und während der gesamten Prüfung unverändert lassen.
5. Die Integrationsübersicht als das getrennte lokale Creator-Konto öffnen. Erst wenn dort `BEREIT`/`OAuth ist auf dem Server konfiguriert` erscheint, wird die Schaltfläche `TWITCH VERBINDEN` angeboten.
6. Vor dem Klick auf `TWITCH VERBINDEN` die ausdrückliche Zustimmung des Auftraggebers einholen. Die anschließende Twitch-Browserautorisierung wird vom Auftraggeber regulär im Browser durchgeführt.

Nach Zustimmung werden ausschließlich lesende Prüfungen durchgeführt: Profil, Profilbild, Followerzahl soweit autorisiert, LIVE-/Offline-Status, Streamtitel, aktuelles Spiel, Videos, Clips, Persistenz, Refresh-/Tokenstatus, Fehlerpfade und die geschützte Creator-Projektion. Öffentliche Sichtbarkeit wird separat bestätigt und nicht automatisch aktiviert. Twitch-Schreibaktionen, Chatnachrichten, Streamstarts und EventSub-Schreibaktionen bleiben ausgeschlossen.

## Fortsetzung 14.9.1 – sichere lokale Eingabe

Für die Auftraggeber-Eingabe wurde `scripts/configure-local-twitch.ps1` ergänzt. Das Skript:

- fordert Client-ID und Client-Secret mit verdeckter `Read-Host -AsSecureString`-Eingabe an;
- zeigt keinen eingegebenen Wert an und schreibt ihn nicht in Terminalprotokolle;
- speichert die Werte sowie erzeugte Schlüssel ausschließlich DPAPI-geschützt im temporären Runtime-Verzeichnis;
- erhält bereits gespeicherte `SESSION_SECRET`- und `PROVIDER_TOKEN_KEY`-Werte;
- erzeugt fehlende Schlüssel lokal und stabil;
- setzt `APP_BASE_URL` und `TWITCH_REDIRECT_URI` konsistent auf `http://localhost:10001`;
- startet den lokalen Server nach der Eingabe neu, ohne PostgreSQL oder Migrationen zurückzusetzen;
- lässt `TWITCH_EVENTSUB_INGESTION_ENABLED=false` und startet keine OAuth-Autorisierung.

Ausführung im Projektordner:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/configure-local-twitch.ps1
```

Die Eingabe erfolgt vollständig lokal im geöffneten PowerShell-Fenster. Client-ID und Client-Secret dürfen nicht in diesen Chat kopiert werden. Nach erfolgreichem Lauf muss die Ausgabe `Twitch konfiguriert: True` erscheinen. Erst danach wird die authentifizierte lokale Integrationsübersicht auf `http://localhost:10001/pages/integrations.html` geöffnet und der Auftraggeber entscheidet ausdrücklich über den Klick auf `TWITCH VERBINDEN`.
## Auftrag 14.9.2 – zentrale Multi-Plattform-Einrichtung

### Dauerhafte Startfehlerbehebung

Der Fehler aus 14.9.1B wurde lokal analysiert. `website.stderr.log` enthielt nur den gebundenen Loopback-Portfehler `EADDRINUSE` für `127.0.0.1:10001`. Die `runtime-state.json` verwies auf einen nicht mehr laufenden Server-PID-Eintrag; der alte Assistent konnte deshalb den vorhandenen Website-Prozess nicht gezielt behandeln und startete einen zweiten Node-Prozess. Der vorhandene Server blieb unangetastet.

Der zentrale Assistent `scripts/configure-local-platforms.ps1` erkennt nun einen bereiten lokalen Website-Prozess, prüft den Datenbankzustand und beendet nur einen Prozess, der anhand von PID und Website-3-Startkommando verifiziert ist. Ein fremder Portbeleger führt zu einem sicheren Abbruch. Die lokale Origin und die tatsächlich implementierten Callback-Pfade verwenden `localhost`; der Node-Server bindet weiterhin absichtlich nur auf IPv4 `127.0.0.1`. Eine IPv6-Verbindung über `[::1]` wird nicht behauptet.

Die erfolgreiche lokale Prüfung ergab:

- `http://localhost:10001/api/ready`: `ok=true`, Datenbank verbunden;
- `http://127.0.0.1:10001/api/ready`: `ok=true`;
- PostgreSQL 18.6 auf `127.0.0.1:64549`, 35 angewendete Migrationen;
- `/api/integrations/status`: Twitch `true`, EventSub `false`;
- keine OAuth-Autorisierung und keine Provider-Schreibaktion.

Die bisherige Twitch-DPAPI-Datei wird beim Lauf unter demselben Windows-Benutzer in `%LOCALAPPDATA%\CFS-Zockt\platform-config.xml` übernommen. Die Codex-Sandbox konnte den Inhalt wegen der Benutzerbindung nicht entschlüsseln; Werte wurden nicht ausgegeben. Die vorhandene Konfiguration war im tatsächlichen Website-Prozess bereits wirksam, erkennbar an `Twitch=true`.

### Zentraler Assistent

Der einzige neue Einrichtungseinstieg ist:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\configure-local-platforms.ps1
```

Erfasst werden nur die in der Implementierung vorhandenen Konfigurationsvariablen für Twitch, YouTube, TikTok, Instagram und das öffentliche Discord-Widget. Instagram besitzt nun eine additive Business-Login-Leseintegration mit exakter Callback-Route, DPAPI-Tokenpfad, Refresh, Profil-/Medienprojektion und privater Sichtbarkeitssteuerung. Der separate SQL-Entwurf `docs/operations/036_instagram_read_model.sql` ist nicht registriert oder angewendet; ohne Freigabe werden keine Instagram-Daten als persistent oder öffentlich behauptet. Der frühere Twitch-Befehl bleibt ausschließlich als delegierender Kompatibilitätsaufruf erhalten.

Der vollständige Einrichtungsplan, die Provider-Matrix, exakten Callback-Pfade und externen Voraussetzungen stehen in `docs/operations/AUFTRAG_14_9_2_ZENTRALE_PLATTFORMEINRICHTUNG.md`.

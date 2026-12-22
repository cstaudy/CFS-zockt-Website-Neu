# Auftrag 11.2 – Technische Vervollständigung der Twitch-Anbindung

Stand: 29.11.2026
Branch: security/staging-neon-tls-20261125
Ausgangs-HEAD: 9869e7d791cf5fc72d3e9a06639cc935eddfb70f
Lokaler Abschluss: Der finale lokale Commit wird im Übergabeprotokoll dieser Ausführung mit Hash und Branch ausgewiesen.

## Ergebnis

Die vorhandene Website-3-Providerarchitektur wurde für Twitch technisch
vervollständigt. Es gibt keine zweite Providerarchitektur, keine neue OAuth-
oder Tokenablage und keine neue Migration. Die Umsetzung verwendet den
gemeinsamen HTTPS-Client, OAuth-State-/PKCE-Vertrag, verschlüsselte
Tokenrotation und die vorhandene twitch_connections-Tabelle.

Die lokale Implementierung ist getestet. Eine echte Twitch-Credential-,
Callback-, Rate-Limit-, Refresh-, VOD-/Clip- und LIVE-Abnahme bleibt bewusst
offen, weil in diesem Auftrag keine Providergeheimnisse angefordert oder
verwendet werden.

## Implementierte Flows

| Bereich | Umsetzung | Status |
|---|---|---|
| OAuth | PKCE, accountgebundener State, serverseitiger Code-Tausch, anschließende /validate-Prüfung | lokal getestet |
| Tokenvalidierung | client_id und Twitch-user_id werden an die Anwendung bzw. die gespeicherte Verbindung gebunden; Statuszugriff prüft den Token erneut | lokal getestet; echte Antwort offen |
| Refresh | gemeinsamer withProviderAccess-Lock, FOR UPDATE, Refresh-Token-Rotation und atomare Persistenz | lokal synthetisch getestet |
| Profil/Kanal | Twitch Users und Channel Information, allowlistbasierte Projektion | lokal getestet; echte Antwort offen |
| LIVE | Streams-Abfrage; live, offline und unknown werden getrennt | lokal getestet; echte Antwort offen |
| Follower | Creator-Read-Model mit moderator:read:followers; ohne Scope bleibt der Wert unbekannt | lokal getestet; echte Berechtigung offen |
| Videos/Clips | öffentliche Archive und Clips, bounded first, allowlistbasierte URLs/Metadaten | lokal getestet; echte Antwort offen |
| Disconnect | Provider-Revoke zuerst, lokale Löschung erst nach Erfolg oder bestätigtem redundanten Widerruf | lokal getestet; echte Antwort offen |
| Öffentliche Website | Live-Projektion, VOD-/Clip-Sektion, neutrale Stale-/Unavailable-Zustände | lokal getestet; echte Providerantwort offen |
| Creator Integrationsseite | Token-/Scope-Status, Kanal/LIVE/Follower/VOD/Clip-Ausgabe, keine Token-/E-Mail-Ausgabe | lokal getestet; Browser-Credentials offen |
| EventSub | Vertragsplan, HMAC-/Replay-/Payload-Prüfung und sichere Cleanup-Hilfe | lokal getestet; keine echte Subscription aktiviert |

## HTTP- und Datenverträge

Öffentliche Endpunkte:

- GET /api/public/live-session liefert die Twitch-Projektion. Bei fehlender
  Konfiguration oder Providerfehlern ist status: unknown; es wird kein
  falsches offline, keine Zuschauerzahl 0 und keine alte Live-Aussage
  ausgegeben.
- GET /api/public/creator-state adaptiert dieselbe Projektion in den bereits
  bestehenden Homepage-Vertrag.
- GET /api/public/twitch/media?first=6 liefert nur bestätigte öffentliche
  Videos/Clips und neutrale leere Arrays bei fehlender Verfügbarkeit.
- GET /api/public/community-stats bleibt für Twitch-Follower neutral. Ein
  öffentlicher App-Token ist kein Nachweis einer autorisierten
  moderator:read:followers-Verbindung.

Authentifizierte Endpunkte:

- GET /api/integrations/twitch/start
- GET /auth/twitch/callback und /api/auth/twitch/callback
- GET /api/creator/twitch/status
- GET /api/creator/twitch/content?first=6
- POST /api/creator/twitch/sync
- POST /api/creator/twitch/disconnect

Es gibt in diesem Auftrag absichtlich keinen öffentlichen EventSub-Webhook,
keine POST-Route zur Twitch-Subscription-Erstellung und keine Chat-Ingestion.

## OAuth-Scopes und Sicherheitsgrenzen

Der Website-OAuth-Start fordert nur:

    moderator:read:followers

Kanal-, Stream-, Video- und Clip-Lesewege verwenden die von Twitch
dokumentierte App-/User-Token-Fähigkeit und benötigen dafür keinen
zusätzlichen Stream-Key- oder Publishing-Scope. user:read:email wird nicht
mehr angefordert; ein bereits gespeicherter historischer E-Mail-Wert wird bei
einer Sync-Antwort ohne E-Mail-Feld nicht überschrieben.

Nicht implementiert bzw. nicht angefordert:

- channel:read:stream_key
- Twitch-Publishing- oder Stream-Start-Rechte
- user:read:chat im normalen OAuth-Flow
- Discord-OAuth oder irgendein Ersatz-Login

Für eine spätere, separat freizugebende Chat-Integration ist user:read:chat
als EventSub-Vertrags-Scope dokumentiert. Eine channel.follow-Subscription
benötigt moderator:read:followers.

## EventSub-Vorbereitung

src/twitch-eventsub-verification.js prüft die von Twitch signierten Raw-Bytes
mit HMAC-SHA256, Zeitfenster, Nachrichtentyp, Subscription-Typ/-Version,
Webhook-Transport, Twitch-IDs, Challenges, Revocations und typspezifische
Payload-Felder. Unterstützte Vertragsformen sind:

- channel.follow v2
- stream.online v1 und stream.offline v1
- channel.update v2
- channel.chat.message v1
- user.authorization.revoke v1

createEventSubReplayGuard() ist nur ein prozesslokaler Guard. Für einen
späteren produktiven Webhook braucht es vor Aktivierung einen persistenten
Dedup-/Event-Ledger, eine dedizierte Route, Retry-/Backoff-Regeln und eine
isolierte PG18-Abnahme. Der aktuelle Plan weist ausdrücklich
real_subscriptions_created: false aus.

Die Cleanup-Hilfe nutzt ausschließlich den gemeinsamen Provider-HTTP-Client,
einen App-Token und den festen Twitch-EventSub-Endpunkt. HTTP 404 gilt nicht
als sicherer Löschbeweis für eine fremde oder unbekannte Subscription.

## Cache und Fehlerverhalten

- App-Token: prozesslokaler Cache mit Single-Flight und Ablaufpuffer.
- Öffentlicher Live-Status: 15 Sekunden; öffentliche Videos/Clips und
  Kanalidentität: bis zu 60 Sekunden.
- Authentifiziertes Creator-Content-Read-Model: 30 Sekunden und
  Single-Flight je Account/first.
- Provider-Timeout, Netzwerkfehler, Rate-Limit und 401 werden in neutrale,
  unterscheidbare Zustände übersetzt. Ein Fehler darf den letzten Zustand
  nicht als aktuelle Live-/Offline-Bestätigung ausgeben.
- Es gibt in diesem Auftrag keinen persistenten Sync-Ledger und keine
  additive Content-Cache-Tabelle. Das ist bewusst dokumentiert und kein
  vorgetäuschter Dauer-Cache.

## Konfigurationsleitfaden für einen späteren Betreiberlauf

Serverseitig erforderlich:

    TWITCH_CLIENT_ID
    TWITCH_CLIENT_SECRET
    TWITCH_REDIRECT_URI=https://<host>/auth/twitch/callback
    SESSION_SECRET
    PROVIDER_TOKEN_KEY

Optional:

    APP_BASE_URL                         # Alternative zur Twitch-Redirect-URI
    TWITCH_CHANNEL_LOGIN=cfs_zockt       # öffentliche Kanalabfrage
    TWITCH_EVENTSUB_SECRET               # nur Vorbereitung; aktiviert keine Route

Die Redirect-URI muss exakt in der Twitch-Anwendung registriert sein. Es
werden keine Werte in Logs, UI-Antworten, Dokumentationstests oder Git
ausgegeben. Vor einer echten Abnahme sind außerdem NODE_ENV, HTTPS,
Cookie-Sicherheit, Rate-Limit-Verhalten und Callback-Host gesondert zu
prüfen.

## Offizielle Twitch-Vertragsgrundlagen

- https://dev.twitch.tv/docs/authentication
- https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/
- https://dev.twitch.tv/docs/authentication/validate-tokens/
- https://dev.twitch.tv/docs/authentication/revoke-tokens/
- https://dev.twitch.tv/docs/authentication/scopes/
- https://dev.twitch.tv/docs/api/reference/channels
- https://dev.twitch.tv/docs/api/reference/videos
- https://dev.twitch.tv/docs/api/reference/clips
- https://dev.twitch.tv/docs/api/reference/eventsub
- https://dev.twitch.tv/docs/eventsub/handling-webhook-events/
- https://dev.twitch.tv/docs/eventsub/reference/channel
- https://dev.twitch.tv/docs/eventsub/reference/stream
- https://dev.twitch.tv/docs/eventsub/reference/chat
- https://dev.twitch.tv/docs/eventsub/reference/user

## Lokaler Nachweis

Ausgeführt ohne produktive oder Staging-Datenbank, ohne echte Twitch-
Credentials und ohne Provider-Schreibzugriff:

- npm.cmd run check
- npm.cmd --prefix launcher run check
- npm.cmd --prefix launcher test
- node scripts/test-twitch-integration.mjs
- node scripts/test-twitch-eventsub-verification.mjs
- node scripts/test-twitch-eventsub-provider-revoke.mjs
- node scripts/test-provider-capabilities.mjs
- node scripts/test-public-home.mjs
- node scripts/test-html-integrity.mjs
- node scripts/test-responsive-contract.mjs
- node scripts/test-website-function-inventory.mjs
- git diff --check

Die externe Twitch-Credential-/Callback-/LIVE-/Refresh-/Rate-Limit-Abnahme
ist BLOCKIERT bzw. UNGETESTET, nicht fehlgeschlagen. Eine echte
Browserabnahme der geschützten Integrationsseite benötigt ein autorisiertes
Testkonto und bleibt separat.

## Rollback und nächste Schritte

Der lokale Rollback ist der Commit-Revert des Auftrag-11.2-Commits; dabei
werden nur die in diesem Auftrag geänderten Quell-, Test- und Dokumentations-
dateien zurückgenommen. Es gibt keine Datenbankmigration und daher keinen
Schema-Rollback. Es wurde nichts gepusht, gemergt, deployed oder an einer
produktiven/staging Datenbank geändert.

Nach einer ausdrücklich freigegebenen echten Twitch-Abnahme ist als nächster
technischer Auftrag 11.3 TikTok – persistente Profil-/Video-Projektion zu
empfehlen. EventSub-Webhook/Chat und ein persistenter Event-Ledger bleiben ein
separater Sicherheits- und Datenhaltungsauftrag.

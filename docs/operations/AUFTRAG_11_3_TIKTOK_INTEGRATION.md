# Auftrag 11.3 – technische Vervollständigung der TikTok-Anbindung

Stand: 29.11.2026
Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD: `f6d6428f09c947e1fddcd13b1ad6fe4c6ec44f39`

## Ergebnis

Die vorhandene TikTok-Anbindung wurde innerhalb der gemeinsamen Provider-
Architektur technisch vervollständigt. Implementiert und lokal synthetisch
geprüft sind:

- account- und sessiongebundener OAuth-Start/Callback mit einmaligem,
  gehashtem State, Cookie-Bindung, Ablaufprüfung und Redirect-Allowlist;
- offizielle Login-Kit-Web-Anfrage mit den vier notwendigen Lese-Scopes;
- providerseitige `open_id`-Bindung beim Tokenaustausch, bei Status/Synchronisierung
  und bei Refresh-Rotation;
- verschlüsselte Access-/Refresh-Tokens, tatsächliche `expires_in`- und
  `refresh_expires_in`-Werte, atomare Rotation mit PostgreSQL-Lock und
  stale-write-Prädikat;
- Provider-Revoke vor dem Disconnect, lokale Tokenlöschung auch bei nicht
  bestätigtem Remote-Revoke und eine explizite `remote_status`-Antwort;
- vollständiger `/v2/user/info/`-Read-Contract für Basic-, Profile- und
  Statistikfelder. Unbekannte Zähler bleiben `null`;
- `/v2/video/list/` mit Cursor und maximal 20 Einträgen sowie
  `/v2/video/query/` zur ID-Prüfung und Erneuerung flüchtiger Cover-URLs;
- stabile ID-Deduplizierung, sichere TikTok-/CDN-URLs, Video-Metadaten und
  accountbezogener Single-Flight-Cache mit Stale-/Disconnect-Schutz;
- explizite öffentliche Account-Allowlist über `TIKTOK_PUBLIC_ACCOUNT_ID` oder
  `TIKTOK_PUBLIC_ACCOUNT_EMAIL`. Private Creator-Konten werden nicht automatisch
  veröffentlicht;
- Creator-Status, Integrationsübersicht, TikTok-Hub und öffentliche Startseite
  zeigen bestätigte Daten, Scope-Lücken, Aktualität sowie neutrale Fehler- und
  Leerzustände;
- TikTok-LIVE bleibt als `not_available` markiert. Login Kit und Display API
  sind kein Nachweis für LIVE-Status, Encoder-/RTMP-Zugang, Streamkey oder
  tatsächliche Stream-Aktivität.

Die Umsetzung ist kein Nachweis einer externen TikTok-Abnahme. Es wurden keine
Provider-Credentials angefordert, keine Providerdaten abgerufen, keine Datenbank
zurückgesetzt und keine produktive oder Staging-Umgebung verändert.

## Offizielle Verträge

Verwendete Primärdokumentation:

- [Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web)
- [User Access Token Management](https://developers.tiktok.com/docs/en/oauth-user-access-token-management)
- [Refresh User Access Token](https://developers.tiktok.com/docs/en/oauth-refresh-a-user-access-token)
- [Revoke User Access Token](https://developers.tiktok.com/docs/en/oauth-revoke-a-user-access-token)
- [Get User Info](https://developers.tiktok.com/docs/en/tiktok-api-v2-get-user-info)
- [List Videos](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list)
- [Query Videos](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-query)
- [Video Object](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-object/)
- [Scopes Reference](https://developers.tiktok.com/docs/en/tiktok-api-scopes)
- [Rate Limits](https://developers.tiktok.com/docs/en/tiktok-api-v2-rate-limit/)
- [Display API Overview](https://developers.tiktok.com/docs/en/display-api-overview)

Die offizielle Webdokumentation beschreibt State, exakte HTTPS-Redirect-URIs
und den serverseitigen Code-/Tokenfluss, aber keinen PKCE-Parameter für diesen
Login-Kit-Web-Flow. Deshalb wird kein undokumentierter PKCE-Parameter erfunden.
Die gemeinsame State-/Session-/Accountbindung bleibt verpflichtend; Twitch
verwendet weiterhin seinen offiziell dokumentierten PKCE-Pfad.

## Konfiguration für die spätere Realabnahme

Serverseitig, niemals im Browser:

| Variable | Zweck |
|---|---|
| `TIKTOK_CLIENT_KEY` | TikTok-App Client Key |
| `TIKTOK_CLIENT_SECRET` | TikTok-App Client Secret |
| `TIKTOK_REDIRECT_URI` oder `APP_BASE_URL` | exakt registrierte Callback-URI; standardmäßig `/api/auth/tiktok/callback` |
| `SESSION_SECRET` | bestehende CFS-Sessionbindung |
| `PROVIDER_TOKEN_KEY` | bestehende verschlüsselte Provider-Tokenablage |
| `TIKTOK_PUBLIC_ACCOUNT_ID` oder `TIKTOK_PUBLIC_ACCOUNT_EMAIL` | ausdrücklich freigegebenes CFS-Konto für die öffentliche Website |

In der TikTok Developer App müssen Login Kit Web und Display API freigegeben
sein. Die Redirect-URI muss exakt, statisch, HTTPS und ohne Query/Fragment
registriert werden. Angefordert werden nur:
`user.info.basic`, `user.info.profile`, `user.info.stats` und `video.list`.
Upload-, Publish-, Manage- und LIVE-Schreibrechte werden nicht angefordert.

Die öffentlichen Account-Variablen sind eine bewusste Datenfreigabe. Ohne
explizite Zuordnung liefert `/api/public/tiktok/videos` keinen Accountinhalt.
Eine spätere Umstellung auf eine Datenbank-Allowlist benötigt eine additive,
separat freizugebende Migration.

## Daten- und Cachegrenzen

`migrations/005_tiktok_oauth.sql` wurde nicht geändert. Das bestehende Modell
reicht für verschlüsselte Tokens, `open_id`, Scope und Ablaufzeiten. Profil-,
Statistik-, Video- und Syncdaten werden in diesem Auftrag nicht dauerhaft
gespeichert. Der Cache ist prozesslokal, accountbezogen, maximal 30 Sekunden
frisch und hat einen begrenzten Stale-Fallback. Das ist in API-Antworten als
Cache-/Stale-Zustand sichtbar und wird nicht als persistentes Sync-Ledger
ausgegeben.

Cover-URLs werden nicht als dauerhaft gültige Daten behandelt. `video.query`
erneuert sie providerseitig; bei Stale-Ausgabe werden sie entfernt. Es werden
weder Videos heruntergeladen noch kopiert oder erneut veröffentlicht.

Konkreter späterer additive Schemaentwurf, nicht Bestandteil dieses Commits:

```sql
create table tiktok_profile_snapshots (
  account_id uuid primary key references accounts(id) on delete cascade,
  open_id text not null,
  username text,
  display_name text,
  profile_deep_link text,
  avatar_url text,
  bio_description text,
  is_verified boolean,
  follower_count bigint,
  following_count bigint,
  likes_count bigint,
  video_count bigint,
  fetched_at timestamptz not null,
  last_success_at timestamptz not null
);

create table tiktok_sync_ledger (
  account_id uuid not null references accounts(id) on delete cascade,
  resource text not null,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  freshness_at timestamptz,
  state text not null,
  error_code text,
  primary key (account_id, resource)
);
```

Die Tabellen sind nur ein Vorschlag. Vor Umsetzung müssen Datenminimierung,
Aufbewahrungs-/Löschkonzept, PostgreSQL-18-Test, Rollback und die Freigabe für
Migration 026/Release-Gates separat geklärt werden. Historische Cover-URLs und
Provider-Tokens gehören nicht in eine solche Projektion.

## Tests und Abnahmegrenzen

Neu hinzugefügt wurde `scripts/test-tiktok-integration.mjs`. Es prüft mit
synthetischen Antworten Scopes, Ablaufwerte, Rotation, State-Hash,
Identitätsbindung, unbekannte Statistikwerte, sichere URLs, Pagination,
Deduplizierung, Cover-Refresh-Grenze, TikTok-JSON-429, öffentliche Allowlist
und die LIVE-Grenze. `scripts/test-provider-capabilities.mjs` wurde auf die
neuen TikTok-Read-Funktionen und das deaktivierte Publishing angepasst.

Die lokale Prüfung umfasst außerdem den Root-Check, Provider-/Twitch-
Regressionen, HTML-/Responsive-/Website-Inventar, Creator-Studio-Verträge,
Launcher-Verträge, TLS-/Auth-/Claim-Checks und `git diff --check`. Mock- und
lokale Tests gelten ausdrücklich nicht als TikTok-Realabnahme.

Offen bzw. blockiert bleiben:

- echte TikTok-App-Freigaben, registrierte Callback-URI, synthetisches oder
  freigegebenes Testkonto und Provider-Callback;
- reale Token-Refresh-/Rotation-/Revoke-/429-Abnahme;
- öffentliche Account-Zuordnung in der jeweiligen Zielumgebung;
- authentifizierte Browser-/Responsive-Screenshots des geschützten Hubs;
- offizieller LIVE-/Encoder-/RTMP-Nachweis. Es wird kein inoffizieller
  Connector vorbereitet;
- additive Profil-/Sync-Persistenz und isolierte PostgreSQL-18-Abnahme;
- die bereits offenen Twitch-Arbeiten: persistente EventSub-Deduplizierung,
  Chat-Ingestion und echte EventSub-Subscriptions.

## Rollback und Übergabe

Der Rollback erfolgt lokal durch Revert des Auftrag-11.3-Commits auf den
Ausgangs-HEAD. Es gibt keine neue oder geänderte Migration und deshalb keinen
Schema-Rollback. Ein späteres Hinzufügen der vorgeschlagenen Tabellen muss ein
separater, freigegebener Release sein. Es wurde nichts gepusht, gemergt oder
deployt; geschützte Remote-Referenzen bleiben unverändert.

Als Folgeauftrag 11.4 wird die offizielle YouTube-Integration empfohlen:
zuerst YouTube-OAuth/Data-API-Vertrag, minimale Scopes, Kanal-/Video-/Shorts-
Read-Model, öffentliche Allowlist, Ablauf/Refresh/Revoke und neutrale LIVE-
Zustände in dieselbe Providerarchitektur einordnen. TikTok-LIVE und Twitch-
Chat/EventSub bleiben davon getrennte Freigabepakete.

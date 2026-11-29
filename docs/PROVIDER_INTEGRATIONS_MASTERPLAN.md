# CFS Zockt – Provider-Integrations-Masterplan

Stand: 29.11.2026 – Fortschreibung Auftrag 11.1
Website-3-Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD Auftrag 11.2: `9869e7d791cf5fc72d3e9a06639cc935eddfb70f`
Ausgangs-HEAD Auftrag 11.1: `ea1cf4b090a1fe8dcb14fa3a8b5d0c83c069b1ac`

Dieses Dokument beschreibt den tatsächlich vorhandenen Stand und die
nachfolgenden technischen Arbeitspakete. Ein gespeicherter OAuth-Datensatz,
ein lokaler Launcher-Heartbeat oder eine UI-Karte ist kein Beweis für eine
aktuelle Provider- oder Live-Berechtigung.

## Gemeinsame Zielarchitektur

Die bestehende Website-3-Struktur bleibt die einzige Implementierung:

1. Provider-Verbindung wird accountgebunden und serverseitig aufgebaut.
2. OAuth-State wird kurzlebig, an Session/Account gebunden und nach Nutzung
   atomar entfernt.
3. Access- und Refresh-Tokens bleiben serverseitig verschlüsselt. Renderer,
   öffentliche Projektionen und Admin-Übersichten erhalten weder Tokens noch
   vollständige Providerantworten.
4. Status-APIs unterscheiden mindestens `not_configured`, `not_connected`,
   `record_present_unverified`, `expired`, `stale`, `sync_error` und
   `verified`.
5. Synchronisierungen sind accountisoliert, begrenzt, idempotent und speichern
   nur die für die Website erforderliche Projektion.
6. Öffentliche Daten werden aus einer allowlist-Projektion erzeugt. Private
   IDs, Secrets, Rohantworten und unbestätigte Live-Zahlen bleiben außen vor.
7. Neue Tabellen oder Migrationen werden erst in einem eigenen Arbeitspaket
   mit additive-only SQL, Rollback-Konzept und isoliertem PG18-Test eingeführt.

Die gemeinsame Capability-Basis ist `src/provider-capabilities.js` mit
`/api/creator/integration-capabilities`. Die wiederverwendbaren Verträge
liegen in `src/provider-contracts.js`, `src/provider-oauth.js`,
`src/provider-http.js`, `src/provider-refresh.js` und
`src/provider-token-crypto.js`. Twitch und TikTok behalten ihre vorhandenen
OAuth-Pfade; YouTube, PlayStation, Discord und OBS werden nicht in eine
falsche OAuth-Abstraktion gezwungen.

## Plattformen

### Twitch – vorhanden, externe Verifikation offen

Vorhanden:

- `src/twitch.js`, `src/public-twitch.js` und Integrationsseite.
- OAuth-Start/Callback mit kurzlebigem State und Cookie-Abgleich.
- Accountgebundene Tokenablage in `twitch_connections`, verschlüsselt mit
  dem vorhandenen serverseitigen Session-Schlüssel.
- Profil-Synchronisierung, Disconnect sowie öffentliche Status-/Live-Abfragen.

Lücken und Grenzen:

- Kontrollierte automatische Erneuerung mit Advisory-Lock, `FOR UPDATE`,
  atomarer Speicherung und Rotation ist lokal synthetisch abgedeckt.
- Der gespeicherte Scope und die Tokenlaufzeit werden geprüft, aber eine
  erfolgreiche Providerprüfung ist nicht automatisch ein Live-Nachweis.
- Videos, Clips, EventSub und Chat sind nicht vollständig als produktiver
  End-to-End-Vertrag abgenommen.
- Reaktive 401-Abnahme, Cache-/Rate-Limit-Verhalten und providerseitige
  Widerrufsabläufe benötigen weiterhin eine autorisierte Testverbindung.

Folgeauftrag: `Twitch-Provider-Refresh-and-Read-Model`. Erst Capability-
Vertrag, Refresh-Rollback und Cache-/Rate-Limit-Tests ergänzen, danach die
reale Verbindung abnehmen.

### TikTok – vorhanden, Synchronisierung und Providerabnahme offen

Vorhanden:

- `src/tiktok.js`, `pages/tiktok.html` und öffentliche Video-Projektion.
- OAuth mit State-Cookie, Datenbank-State und serverseitig verschlüsselten
  Tokens in `tiktok_connections`.
- Profilstatus, Disconnect, Sync und öffentliche Videoabfrage.

Lücken und Grenzen:

- `syncTikTok` liest und validiert das Profil; eine dauerhafte
  allowlistbasierte Profilprojektion ist ohne additive Migration weiterhin
  bewusst nicht vorgetäuscht.
- Follower-/LIVE-Daten sind ohne aktuelle Providerantwort unbekannt.
- Scope `video.list`, Tokenablauf, Rate Limits und reale Providerfreigabe sind
  nicht vollständig abgenommen.
- Die neue Admin-Übersicht markiert eine gespeicherte Verbindung deshalb als
  `record_present_unverified`; fehlende Profilwerte bleiben `null`.

Folgeauftrag: `TikTok-Profile-and-Video-Sync`. Persistente, allowlistbasierte
Projektion mit ETag/Backoff, Ablaufbehandlung und Provider-Testadapter.

### YouTube – noch keine Website-3-OAuth-Implementierung

Im Capability-System ist YouTube derzeit nicht als aktive OAuth-Verbindung
freigegeben. Es gibt keinen geprüften OAuth-State-, Token- oder
Kanal-Datenpfad im aktuellen Repository.

Zielumfang für einen eigenen Folgeauftrag:

- Offizieller OAuth-/YouTube-Data-API-Flow mit minimalen Scopes.
- Accountgebundene Kanal-, Video-, Playlist- und Livestream-Projektion.
- Kennzeichnung von Shorts nur bei belastbarer API-Grundlage.
- Ablauf, Refresh, Widerruf, Cache, Rate Limits und öffentliche Allowlist.

Bis dahin zeigt die Integrationsoberfläche keinen aktiven YouTube-
Verbindungsbutton und keine Zahlen.

### PlayStation Network – sichere Launcher-Importquelle vorhanden

Vorhanden:

- `src/playstation.js`, `src/playstation-state.js`,
  `src/playstation-validation.js` und Migration 007.
- Accountisolierte Profile, Spiele, letzte Aktivitäten und Videos.
- Authentifizierter Launcher-Sync über `/api/launcher/playstation/sync`.
- Transaktionale Speicherung, Gerätebindung und sichere öffentliche Projektion.

Technische Lücke:

- Eine autorisierte automatische PSN-Datenbeschaffung ist im aktuellen
  Website-3-Code nicht vorhanden. Die belastbare Quelle ist derzeit der
  validierte Launcher-Import.
- Spielzeiten, Trophäen und Platinfortschritt werden nicht behauptet, solange
  keine zulässige Quelle und kein Datenmodell dafür vorliegen.

Folgeauftrag: `PlayStation-Source-Decision`. Zuerst autorisierte Quelle oder
manuellen Import mit sichtbarem Ursprung, dann additive Datenmodellierung für
Spielzeiten/Trophäen und vollständige Synchronisierungsregression.

### Discord – Community-Link vorhanden, Statistikquelle fehlt

Vorhanden:

- Öffentliche Discord-Verlinkung.
- `/api/public/community-stats` gibt `discord_members: null` aus, wenn keine
  bestätigte Quelle konfiguriert ist.
- Kein Discord-OAuth-Login für die Website.

Fehlt:

- Autorisierte Server-/Bot-Datenquelle, Mitgliederzahl und Online-Projektion.
- Cache, Berechtigungsumfang, Rate Limits und Widerrufsablauf.

Folgeauftrag: `Discord-Community-Read-Model`. Nur eine serverseitig
konfigurierte, minimal berechtigte Bot-/Serverquelle; bis dahin bleiben Werte
neutral unbekannt.

### OBS Studio – lokale Read-only-Integration

Vorhanden:

- Electron-/Launcher-Controller mit lokaler Authentifizierung,
  Verbindungsstatus, Version, Szenen- und Quellen-Lesefunktionen.
- Allowlist, Timeout, Disconnect- und stale-socket-Schutz.

Grenzen:

- Keine Schreiboperationen, keine automatische Aufnahme, keine
  Szenenänderung und keine Live-Veröffentlichung.
- Der echte Windows-/OBS-Lauf bleibt eine spätere Realabnahme.

Folgeauftrag: `OBS-Read-Only-Realacceptance`. Nur isolierte lokale OBS-
Testinstanz, redigierte Logs, keine Produktivkonfiguration.

## Creator-Dashboard und Integrationsstatus

`/api/creator/modules`, `/api/creator/technical-status`,
`/api/creator/stream-ready` und die bestehenden Providerstatus-APIs bleiben
die Quellen für den Creator-Bereich. Sie unterscheiden gespeicherte
Verbindungen von verifizierter Laufzeit.

Für die Admin-Übersicht wurde ein read-only Aggregat ergänzt. Es liest nur
Account-, Projekt-, Launcher-Metadaten und Providerlaufzeiten; Beta-, Live-
und Profilwerte ohne Datenquelle bleiben `null` oder `unknown`. Es werden
keine Fake-Nullen, Providerprofile oder Erfolgszustände erzeugt.

## Datenmodell und Tests

Aktuell genutzte vorhandene Tabellen:

- `accounts`, `creator_projects`, `launcher_devices`
- `tiktok_connections`, `twitch_connections`
- `creator_playstation_profiles`, `creator_playstation_games`,
  `creator_playstation_videos`

Nicht vorhanden und daher nicht simuliert:

- Beta-Feedback-/Session-/Cohort-Ledger
- Release-Acceptance-/Decision-Ledger
- Discord-/YouTube-Verbindungstabellen
- persistente Providerprofil- oder Followerprojektionen für TikTok

Automatisierte Nachweise:

- `scripts/test-provider-configuration.mjs`
- `scripts/test-provider-capabilities.mjs`
- `scripts/test-provider-architecture.mjs`
- `scripts/test-creator-status-evidence.mjs`
- `scripts/test-playstation-state.mjs`
- `scripts/test-playstation-view.mjs`
- `scripts/test-admin-creator-overview.mjs`
- Root- und Launcher-Testketten

Jeder spätere Provider-Folgeauftrag benötigt zusätzlich:

- synthetische Account-Isolationstests;
- ungültige, abgelaufene und widerrufene Tokens;
- parallele Synchronisierungen und Rate Limits;
- neutrale Fehler-/Leerzustände;
- keine echten Credentials in Testlogs;
- autorisierte externe Realabnahme erst am Ende.

## Status und Folgeaufträge

| Plattform | Lokaler Status | Nächster technische Schritt |
|---|---|---|
| Twitch | IMPLEMENTIERT / EXTERNE ABNAHME OFFEN | Refresh, Video/Clip/EventSub-Read-Model |
| TikTok | IMPLEMENTIERT / SYNC OFFEN | persistente Profil-/Video-Projektion |
| YouTube | FEHLEND | eigener offizieller OAuth-Folgeauftrag |
| PlayStation | LAUNCHER-IMPORT IMPLEMENTIERT | Quelle für automatische PSN-Daten klären |
| Discord | LINK IMPLEMENTIERT / STATS OFFEN | autorisierte Community-Quelle |
| OBS | READ-ONLY IMPLEMENTIERT | lokale Realabnahme |

Keine Plattform wird produktiv freigeschaltet, nur weil eine UI-Karte oder ein
gespeicherter Datensatz existiert.

## Creator-Studio-Vertrag aus Auftrag 10

Die Creator-Studios bleiben Konsumenten der gemeinsamen, accountgebundenen
Provider-Capabilities. Sie erhalten keine Provider-Secrets im Browser und
dürfen `unknown`, `not_connected`, `stale` oder `unavailable` nicht als Live-
oder Veröffentlichungsbereitschaft ausgeben.

Die vorhandenen Module liefern nun für ihre lokalen Arbeitsabläufe eine
Versions- und Besitzgrenze: Stream Studio nutzt den bestehenden versionierten
Single-State, Widget und Scene prüfen Entwurf/Veröffentlichung, Cut speichert
Timeline-Snapshots atomar, Audio-Presets verwenden ein kanonisches
Versions-Upsert und der Universal Builder validiert Bundles sowie lokale
Ressourcen serverseitig. Export und Launcher bleiben auf vorbereitete Jobs,
signierte Browserausgabe und OBS-read-only beschränkt.

Die technische Modulmatrix steht in
`docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv`. Provider-Refresh, persistente
Projektionen, echte Browser-/PG18-Abnahmen und eine offizielle YouTube-/Discord-
Quelle sind Folgearbeit aus Auftrag 11; kein Studio simuliert diese Zustände.

## Fortschreibung Auftrag 11.1 – gemeinsame Provider-Architektur

Die gemeinsame Grundlage ist lokal implementiert. `src/provider-contracts.js`
definiert Zustände und Verbindungstypen; `src/provider-capabilities.js` liefert
accountgebundene Projektionen für Twitch, TikTok, YouTube, PlayStation, Discord,
OBS und die bestehenden Kataloganbieter. `src/provider-oauth.js` bindet State an
Account und Provider, validiert HTTPS-Redirects und verbraucht States einmalig.

`src/provider-token-crypto.js` liest das bestehende Legacy-Format weiter und
schreibt mit `PROVIDER_TOKEN_KEY` kontrolliert das versionierte v2-Format.
`src/provider-refresh.js` schützt Refresh-Rotation mit einem PostgreSQL-
Transaktionslock und atomarer Vergleichsspeicherung. `src/provider-http.js`
verwendet ausschließlich feste HTTPS-Endpunkte, begrenzte Antworten,
kontrollierte Redirects und bereinigte Fehlercodes.

Twitch verwendet den PKCE-Verifier verpflichtend im Callback. TikTok verwendet
die offizielle serverseitige Login-Kit-/Display-API-Verbindung mit minimalen
Scopes. Es gibt keine YouTube- oder Discord-OAuth-Freischaltung, keine OBS-
Schreiboperation und keine unautorisierte PSN-Schnittstelle.

Der vollständige Befund, die offenen externen Abnahmen und der Rollback-Pfad
stehen in `docs/operations/AUFTRAG_11_1_PROVIDER_ARCHITEKTUR.md`.

## Fortschreibung Auftrag 11.2 – Twitch Read-Model und Sicherheitsverträge

Der Twitch-Pfad bleibt in der gemeinsamen Providerarchitektur und ist lokal
technisch vervollständigt. src/twitch.js validiert Access-Tokens über Twitch
/validate, bindet Client-ID und User-ID, nutzt die vorhandene Refresh-/Lock-
Grundlage und widerruft Tokens vor dem lokalen Disconnect. Die OAuth-Anfrage
verlangt nur moderator:read:followers; channel:read:stream_key und
user:read:email werden nicht mehr angefordert.

Kanal-, LIVE-, Follower-, VOD- und Clip-Lesewege sind als allowlistbasierte
Projektionen in src/twitch-contracts.js, src/twitch.js und
src/public-twitch.js gebündelt. Die öffentliche Website nutzt dieselbe
Twitch-Projektion für live-session, creator-state und die neue
public/twitch/media-Route. Fehler, Stale-Zustände und fehlende Berechtigungen
bleiben neutral; öffentliche App-Tokens werden nicht als Follower-
Autorisierung ausgegeben.

EventSub ist nur als Vertrag, Replay-Guard, Signaturprüfung und Cleanup-Hilfe
vorbereitet. Es gibt keine aktive Webhook-Route, keine Subscription-Erstellung,
keine Chat-Ingestion und keine neue EventSub-Tabelle. Ein persistenter
Event-/Sync-Ledger ist ein eigener Folgeauftrag.

Der lokale Nachweis steht in
docs/operations/AUFTRAG_11_2_TWITCH_INTEGRATION.md. Die externe Twitch-
Credential-, Callback-, Refresh-, Rate-Limit- und LIVE-Abnahme bleibt offen.
Als nächster fachlicher Auftrag wird 11.3 TikTok – persistente
Profil-/Video-Projektion empfohlen.

### Fortschreibung Auftrag 11.3 – TikTok Read-Model und öffentliche Allowlist

`src/tiktok-contracts.js`, `src/tiktok.js` und `src/provider-http.js` bilden
jetzt den offiziellen TikTok Login-Kit-/Display-API-Pfad ab. Profilfelder sind
nach `user.info.basic`, `user.info.profile` und `user.info.stats` getrennt;
Videos werden über `video.list` paginiert und über `video.query` mit erneuerten
Cover-URLs geprüft. `open_id`, tatsächliche Tokenlaufzeiten, Refresh-Rotation,
Provider-Revoke, 429/JSON-Fehler, Deduplizierung, Safe-URLs und ein
accountgebundener Prozess-Cache sind lokal getestet.

Die bestehende `tiktok_connections`-Tabelle bleibt unverändert. Eine dauerhafte
Profil-/Statistik-/Sync-Projektion ist deshalb weiterhin bewusst nicht
behauptet; der konkrete additive Entwurf steht im Auftrag-11.3-Bericht. Die
öffentliche Website liest ausschließlich das explizit über
`TIKTOK_PUBLIC_ACCOUNT_ID` oder `TIKTOK_PUBLIC_ACCOUNT_EMAIL` zugeordnete
CFS-Konto. TikTok LIVE bleibt mangels offiziellem Display-API-LIVE-Vertrag
`not_available`; es gibt keinen Upload-, Publish-, Streamkey- oder OBS-
Schreibpfad.

Der lokale Nachweis steht in
`docs/operations/AUFTRAG_11_3_TIKTOK_INTEGRATION.md`. Echte TikTok-Credentials,
Callback-/Scope-Freigaben, Refresh-/Revoke-/Rate-Limit-Abnahme und authentifizierte
Browser-Screenshots bleiben offen. Als nächster fachlicher Providerauftrag wird
11.4 YouTube empfohlen. Twitch EventSub-/Chat-Restarbeiten bleiben separat.

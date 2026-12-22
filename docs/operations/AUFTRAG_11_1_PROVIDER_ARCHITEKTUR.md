# Auftrag 11.1 – Gemeinsame Provider-Architektur, OAuth und Synchronisierung

Stand: 29.11.2026  
Branch: `security/staging-neon-tls-20261125`  
Ausgangs-HEAD: `ea1cf4b090a1fe8dcb14fa3a8b5d0c83c069b1ac`

## Ergebnis

Die gemeinsame technische Grundlage ist lokal implementiert und synthetisch
regressionsgetestet. Twitch und TikTok verwenden weiterhin ihre vorhandenen
Verbindungstabellen und OAuth-Routen. Es wurden keine Migrationen geändert,
keine Providerzugänge verwendet und keine geschützten Referenzen verändert.

Ein gespeicherter Datensatz bleibt ausdrücklich von einer verifizierten
Autorisierung, einer erfolgreichen Synchronisierung, einer externen Abnahme
und einer Produktionsfreigabe getrennt.

## Implementierte Bausteine

| Baustein | Quellpfad | Nachweis |
|---|---|---|
| Provider- und Synchronisierungsverträge | `src/provider-contracts.js`, `src/provider-capabilities.js` | Capability-/Architekturtests PASS |
| OAuth-State, Account-/Providerbindung, Redirect-Validierung | `src/provider-oauth.js`, `src/twitch.js`, `src/tiktok.js` | State-Hash, Ablauf, Einmalverbrauch, HTTPS-/Pfadprüfung PASS |
| PKCE für Twitch | `src/twitch.js`, `src/provider-oauth.js` | Verifier wird serverseitig gebunden und bei fehlendem/ungültigem Cookie abgelehnt |
| Token-Verschlüsselung und Übergang | `src/provider-token-crypto.js` | Legacy-`SESSION_SECRET` lesbar; `PROVIDER_TOKEN_KEY` erzeugt v2; Tamper-/Klartext-Fallbacktests PASS |
| Gemeinsamer Provider-HTTP-Client | `src/provider-http.js` | feste HTTPS-Endpunkte, `redirect: manual`, Timeout, Größenlimit, JSON-/Header-/Status-/Rate-Limit-Verträge PASS |
| Refresh und Rotation | `src/provider-refresh.js`, `src/twitch.js`, `src/tiktok.js` | PostgreSQL-Advisory-Lock plus `FOR UPDATE`, atomare Persistenz, Refresh-Expiry, Rotation und Netzwerkfehler PASS |
| Öffentliche Datenprojektion | `src/provider-contracts.js`, `src/public-twitch.js`, `src/tiktok.js` | keine Tokens, Provider-IDs, Rohantworten oder erfundenen Nullwerte |
| Integrationsübersicht | `pages/integrations.html`, `assets/js/page-integrations.js`, `server.js` | Twitch/TikTok-Aktionen erhalten; YouTube/Discord/PSN/OBS neutral bzw. korrekt begrenzt |

## Vertragszustände

Unterstützt werden `not_implemented`, `not_configured`, `not_connected`,
`authorization_required`, `connection_saved`, `verified`, `sync_success`,
`stale`, `temporarily_unavailable`, `rate_limited` und `sync_error`.

Verbindungstypen sind `oauth_user`, `public_authorized_read`, `server_service`,
`launcher_device`, `authorized_import` und `local_obs`. PlayStation bleibt beim
accountgebundenen Launcher-Import; OBS bleibt eine lokale Read-only-Verbindung.

## Providerstatus

- Twitch: OAuth, Profil-/Live-Read und kontrollierte Erneuerung vorhanden; reale
  Provider- und EventSub-/Chat-Abnahme bleibt offen.
- TikTok: OAuth, Profil-/Video-Read und kontrollierte Erneuerung vorhanden;
  Profilwerte werden ohne additive Projektion nicht dauerhaft als neue
  Datenquelle behauptet; reale Freigabe bleibt offen.
- YouTube: bewusst nicht implementiert; kein funktionsloser Verbindungsbutton.
- PlayStation: vorhandener Launcher-Sync und Katalog bleiben maßgeblich; keine
  Sony-Passwörter oder nicht autorisierten PSN-Schnittstellen.
- Discord: Community-Link und neutrale `null`-Statistik bleiben erhalten; keine
  Discord-OAuth-Anmeldung.
- OBS: Launcher-lokal und read-only; keine Schreib-, Aufnahme- oder
  Szenenänderungsfunktion ergänzt.

## Datenmodell und Migrationen

Die Migrationen `005_tiktok_oauth.sql`, `006_twitch_oauth.sql` und
`007_playstation_catalog.sql` wurden nur inventarisiert und nicht verändert.
Für ein später freigegebenes additives Arbeitspaket sind getrennte Tabellen
oder additive Felder für YouTube-Verbindungen, Sync-Versuche, letzte
erfolgreiche Projektionen, öffentliche Sichtbarkeit, PSN-Spielzeiten und
Trophäen vorzusehen. Migration 026 bleibt unverändert Release-Blocker.

## Tests

PASS:

- `npm.cmd run check`
- `npm.cmd --prefix launcher run check`
- `npm.cmd --prefix launcher test`
- `node scripts/test-provider-capabilities.mjs`
- `node scripts/test-provider-architecture.mjs`
- `node scripts/test-provider-configuration.mjs`
- `node scripts/test-twitch-eventsub-verification.mjs`
- `node scripts/test-public-home.mjs`
- `node scripts/test-website-function-inventory.mjs`
- `git diff --check`

Der Root-Check enthält zusätzlich die bestehenden Auth-, TLS-, Migration-,
PlayStation-, Creator-, Launcher-, OBS- und Studio-Regressionen. Der lokale
PG18-/Docker-/Bash-Lauf ist in dieser Windows-Umgebung BLOCKED; der CI-Weg
bleibt erforderlich. Externe Provider- und Browser-Realabnahmen sind bewusst
zurückgestellt.

## Offene Abhängigkeiten und Rollback

Offen bleiben echte Provider-Credentials und Redirect-Freigaben, TikTok-
Zusatzfreigaben, eine zulässige PSN-Datenquelle, eine Discord-Bot-/Serverquelle,
eine YouTube-Entscheidung, lokale OBS-Abnahme, additive Sync-Projektionen,
PG18-Integration sowie Migration 026. Keine davon wird durch Vertragstests als
produktionsbereit ausgegeben.

Rollback erfolgt über `git revert <Auftrag-11.1-Commit>`. Es gibt keinen
Datenbank-Rollback, weil keine Migration und kein Datenbankzugriff ausgeführt
wurde.

## Folgeaufträge

1. 11.2 Twitch: reaktive 401-/Refresh- und bestätigte Read-Model-Abnahme.
2. 11.3 TikTok: persistente allowlistbasierte Profil-/Video-Projektion.
3. 11.4 YouTube: offizieller OAuth-/Data-API-Vertrag.
4. 11.5–11.6 PlayStation: zulässige Quelle, Spielezeiten und Trophäen.
5. 11.7 Discord: serverseitige Community-Read-Quelle.
6. 11.8 zentrale Sync-Orchestrierung und öffentliche Projektionen.

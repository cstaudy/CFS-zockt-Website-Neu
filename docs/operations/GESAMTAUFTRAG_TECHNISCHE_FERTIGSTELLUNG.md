# Gesamtauftrag 11.3A.1 bis 14 – technischer Fortschrittsbericht

Stand: 30.11.2026  
Repository: `CFS-zockt-Website-Neu`  
Branch: `security/staging-neon-tls-20261125`  
Ausgangsstand dieses Gesamtauftrags: `99d1431`  
Arbeitsbaum: Änderungen aus 11.3A sowie der YouTube-Fortschreibung uncommitted,
weil `.git` in dieser Umgebung schreibgeschützt ist.

## Phase 0 – Projektgrenze

Abgeschlossen im lokal möglichen Umfang. Kein Haushalts-App-Fremdcode wurde im
CFS-Checkout gefunden. Der Befund steht in
`docs/operations/PROJEKTGRENZEN_HAUSHALTSAPP.md`; der dauerhafte Test ist
`npm.cmd run test:project-boundaries`.

## Phase 3 – Discord

Implementiert wurde ein begrenzter öffentlicher Widget-Read-Pfad: feste
Discord-Widget-Allowlist auf `discord.com`, `/api/public/discord`, Einbindung
in die Community-Stats, `presence_count` als einzige bestätigte Onlinezahl,
sichere Invite-URL-Prüfung, 128-KiB-Antwortlimit, 30-Sekunden-Cache und
Single-Flight. Gesamtmitgliederzahl, Mitgliederliste, Discord-OAuth und
Bot-Token bleiben bewusst außen vor. Die lokale Prüfung steht in
`scripts/test-discord-integration.mjs`; echte Widgetfreigabe und Browserabnahme
bleiben extern offen.

## Phase 1 – TikTok / Twitch

Ergänzung im aktuellen Arbeitsbaum: Ein erfolgreicher TikTok-`/sync`-Lauf
schreibt bei vorhandenem Additivschema 028 die accountgebundene
Profilprojektion und den gemeinsamen Provider-Sync-Status transaktional. Auf
älteren Schemata bleibt der bisherige Verbindungspfad als markierter Fallback
erhalten; externe Provider- und Browserabnahmen bleiben offen.

TikTok ist im aktuellen HEAD als read-only OAuth-/Profil-/Video-Read-Model
implementiert und synthetisch getestet. Externe Credentials, Callback-,
Scope-, Refresh-, Revoke- und Browserabnahmen bleiben offen. Twitch EventSub-
Subscriptions, Chat-Ingestion und persistente Deduplication bleiben bewusst
separate technische Restarbeiten; sie wurden nicht als erledigt ausgegeben.

## Phase 2 – YouTube

Implementiert wurde der unabhängige öffentliche Read-Only-Pfad:

- offizielle `channels.list`, `playlistItems.list` und `videos.list`-Abfragen;
- explizite Kanal-Allowlist über API-Key plus ID oder Handle;
- begrenzter 60-Sekunden-Cache und Single-Flight;
- Deduplizierung, sichere YouTube-/Thumbnail-URLs und ISO-8601-Dauer;
- unbekannte Statistiken bleiben `null`;
- neutraler Zustand ohne Konfiguration, bei Rate-Limit, Timeout oder Fehler;
- Startseitenabschnitt und `/api/public/youtube`.

Nicht behauptet werden YouTube-OAuth, private Kanalverwaltung, Analytics,
Uploads, Publishing oder Streamstarts. Dafür fehlt im bestehenden Datenmodell
eine freigegebene additive `youtube_connections`-Projektion.

## Phase 4 – PlayStation-Katalog und Metrikgrenze

Ergänzung im aktuellen Arbeitsbaum: Die private Katalogansicht bietet einen
versionierten, accountgeschützten JSON-Import mit Vorschau, Deduplizierung,
geschütztem Merge und atomarem Commit. Spielzeiten, Trophäen, Platin und
Fortschritt stammen ausschließlich aus dem Import; die öffentliche Projektion
bleibt standardmäßig deaktiviert.

Die bestehende accountgebundene Launcher-Quelle bleibt der einzige aktive
PlayStation-Datenpfad. Die private Katalogansicht unterstützt jetzt sichere
Covers sowie Suche, Plattformfilter und Sortierung. Die Startseite behält die
letzten drei bestätigten Spiele. Spielzeiten, Trophäen, Platin und Fortschritt
werden nicht erfunden, weil dafür weiterhin keine zulässige Quelle vorliegt.

Der additive SQL-Entwurf liegt weiterhin in
`docs/operations/PLAYSTATION_ADDITIVE_MIGRATION_DRAFT.sql`. Die neuen
geprüften Migrationen 028–032 wurden zusätzlich in `migrations/` aufgenommen,
aber weder lokal noch auf einem Zielsystem ausgeführt; Migration 026 und alle
bestehenden Migrationen 001–027 bleiben unverändert.

Das gemeinsame additive Freigabepaket steht in
`docs/operations/ADDITIVE_MIGRATIONS_FREIGABEPAKET.md`. Die Pfadgruppen,
Rollbackgrenzen und der sichere manuelle Git-Abschlussweg sind in
`docs/operations/ARBEITSBAUM_SICHERUNG_99d1431.md` festgehalten.

## Phase 5 – lokale Browserprüfung

Der interaktive Desktoppfad meldet weiterhin, dass die native Pipe nicht
verfügbar ist. Über den vorhandenen CDP-Testpfad konnten jedoch echte,
DB-lose öffentliche Laufzeitaufnahmen der Startseite bei 390 px und 1280 px
sowie der Loginseite erstellt werden. Das mobile Menü und die Login-/
Registrierungs-Tabs wurden praktisch bedient. Die Aufnahmen und der
Vorher-Nachher-Abgleich liegen in `docs/operations/BROWSER_ABNAHME_20261130.md`.

Die geschützten Shop-/Adminseiten leiten ohne Session korrekt auf Login um;
eine authentifizierte Screenshot-Gesamtabnahme bleibt wegen fehlender
isolierter PostgreSQL-18-Session offen. Zusätzlich belegt
`scripts/test-local-runtime-smoke.mjs` echte HTTP-Antworten für Startseite,
Admin-Creator-Seite und Shop sowie den ehrlichen DB-losen Katalogstatus `503`.
Provideraktionen, Uploads, Zahlungen und Datenbankzugriffe wurden nicht
ausgelöst.

## Lokale Nachweise

- `npm.cmd run test:youtube`: PASS.
- `node scripts/test-provider-capabilities.mjs`: PASS.
- `node scripts/test-provider-architecture.mjs`: PASS.
- `npm.cmd run check`: PASS nach YouTube- und Discord-Änderung.
- `npm.cmd --prefix launcher run check`: PASS.
- `npm.cmd --prefix launcher test`: 19/19 PASS.
- `node scripts/test-website-function-inventory.mjs`: 60 Seiten / 26 Abläufe.
- PlayStation-Regressionen: Validierung, State, private/public Ansicht und
  öffentliche Spieleprojektion PASS.

## Nächster unabhängiger Schritt

PlayStation bleibt beim vorhandenen accountisolierten Launcher-Import; die
automatische PSN-Quelle und die Realabnahme bleiben blockiert. Die additive
Metrik-/Identitätsschemamigration ist lokal vorbereitet. Als nächste
unabhängige Codearbeit folgen die Provider-Sync-Read-Modelle, Admin-/Beta-
Anbindung und die weitere Konsolidierung von Creator Suite und Shop.

## Nächste unabhängige Restarbeiten

YouTube-OAuth und der opt-in-fähige Twitch-EventSub-/Chat-Leseledger sind im
aktuellen Arbeitsbaum implementiert und synthetisch vertraglich geprüft;
Google-/Twitch-Realabnahmen, Quota-, PG18- und Browser-Realabnahmen bleiben
offen. Admin-/Beta-Anbindung und Shop-CRUD sind technisch implementiert und lokal
vertraglich geprüft. Offen bleiben die isolierte PostgreSQL-18-Abnahme,
und die geschützte Browser-/Screenshot-Gesamtabnahme bleiben offen. Kein
produktiver Provider, keine Datenbank und kein Deployment wurden für diese
Fortschreibung verwendet.

## Nächste unabhängige Restarbeiten – korrigierter Status

Admin-/Beta-Anbindung, Shop-CRUD und der lokale Server-Smoke sind technisch
implementiert und geprüft. Google-/Twitch-Realabnahmen, die isolierte
PostgreSQL-18-Abnahme und die geschützte Browser-/Screenshot-Gesamtabnahme
bleiben offen. Kein produktiver Provider, keine Datenbank und kein Deployment
wurden für diese Fortschreibung verwendet.

## PostgreSQL-18-CI-Nachweis

Die PostgreSQL-18-Abnahme ist in `.github/workflows/check.yml` technisch
verdrahtet. Sie läuft ausschließlich gegen den kurzlebigen `postgres:18`-
CI-Dienst und umfasst Account-/Creator-Regression, Auth-Konkurrenz,
Legacy-Baseline/MFA-Upgrade, Legacy-Dump/Restore sowie den verschlüsselten
Dump-/Restore-/ACL-Probelauf. Die destruktiven Skripte verlangen ein
explizites CI-Opt-in und verweigern andere Datenbankziele.

Lokal wurde dieser Pfad nicht ausgeführt, weil PostgreSQL/Docker/Bash in der
aktuellen Umgebung nicht verfügbar bzw. nicht freigegeben sind. Es wurde keine
lokale, Staging- oder Produktionsdatenbank geöffnet. Der Status ist deshalb
„CI technisch vorbereitet, lokale PG18-Realabnahme ausstehend“.

Die schreibgeschützte GitHub-Prüfung ergab für den Remote-Branch
`security/staging-neon-tls-20261125` den Commit `3f9bd3a`; dafür wurden keine
Workflow-Runs und keine Statuschecks zurückgeliefert. Der lokale Stand
`99d1431` wurde nicht gepusht. Damit ist auch keine erfolgreiche Remote-CI-
Ausführung dieses Arbeitsbaums belegt.

## Schutzgrenzen

Keine bestehende Migration wurde geändert und keine Migration ausgeführt. Es wurden keine Provider-
Credentials verwendet, keine externen Datenbanken geöffnet und kein Push,
Merge oder Deployment ausgeführt. Rollback der Codephase erfolgt über die
Dateiänderungen; ein Git-Commit ist nach Freigabe/Entsperrung des lokalen
`.git`-Verzeichnisses möglich.

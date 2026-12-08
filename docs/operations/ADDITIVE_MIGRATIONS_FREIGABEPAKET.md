# Additives Freigabepaket – CFS Zockt Website 3

Status: Migration 036 lokal geprüft und ausschließlich in der isolierten PG18-Abnahme ausgeführt
Stand: 30.11.2026  
Repository: `CFS-zockt-Website-Neu`  
Aktueller lokaler HEAD: siehe den vollständigen lokalen Commit-SHA im Abschlussbericht.
Migration 026: separater Release-Blocker

Dieses Dokument bündelt die für die technisch noch offenen Funktionen
benötigten additiven Datenbankerweiterungen. Die geprüften Bausteine 028 bis
032 und 033 liegen jetzt als neue Dateien in `migrations/`; sie wurden lokal nicht
ausgeführt und verändern keine bestehende Migration. Die Datenbankausführung
bleibt eine separate Betreiberfreigabe nach isolierter PostgreSQL-18-Prüfung.

Nachtrag Auftrag 14.9.2B: Migration 036 wurde nach der lokalen Backup-/Restore-
Prüfung ausschließlich in der isolierten PostgreSQL-18-Abnahmedatenbank
angewendet; der ältere allgemeine Status dieses historischen Paketteils ist
damit für 036 überholt.

## Sicherheits- und Freigabegrenzen

- Nur die geprüften Migrationen 028 bis 036 sind in `migrations/` aktiviert;
  036 wurde ausschließlich lokal ausgeführt, nicht in ein Zielsystem.
- Keine Produktions- oder bestehende Staging-Datenbank wird geöffnet.
- Keine bestehenden Tabellen, Spalten, Indizes oder Checksums werden in diesem
  Arbeitsstand verändert.
- Access-/Refresh-Tokens bleiben verschlüsselt; öffentliche Projektionen
  enthalten weder Tokens noch Provider-IDs, sofern sie nicht ausdrücklich als
  öffentliche Inhalts-ID erforderlich sind.
- Jede Tabelle erhält Account-/Owner-Isolation oder ist als globale,
  ausschließlich administrative Konfiguration gekennzeichnet.
- Billing, Commerce, Multi-Publisher, Discord-OAuth und OBS-Schreiben bleiben
  deaktiviert.
- Rollback wird nur als freigegebene Vorwärtskorrektur in einer isolierten
  Migration ausgeführt; kein pauschales Löschen produktiver Daten.

## Paketübersicht und Reihenfolge

| Paket | Zweck | Abhängigkeiten | Status |
|---|---|---|---|
| A | Provider-Verbindungen und Synchronisierungsmetadaten | `accounts`, `oauth_states`, bestehende Providerverbindungen | Migration 028 lokal vorbereitet |
| B | Twitch EventSub-Deduplizierung und optionaler Chat | Paket A, Betreiberfreigabe, Retentionentscheidung | Migration 029 lokal vorbereitet; Chat blockiert |
| C | PlayStation-Identitäten und Metriken | bestehender Launcher-Katalog, autorisierte Datenquelle | Migration 029 lokal vorbereitet; Quelle offen |
| D | Öffentliche Sichtbarkeit | Pakete A–C, Datenschutzfreigabe | Migration 030 lokal vorbereitet |
| E | Beta- und Releaseverwaltung | Admin-/Step-up-Verträge, Audit | Migration 031 lokal vorbereitet; Release-Gate |
| F | Technische Shopverwaltung | Produktfreigabe, Billing bleibt deaktiviert | Migration 032 lokal vorbereitet; pausiert |
| G | YouTube-Kanalprojektion | Paket A, YouTube-OAuth-Lesezugriff | Migration 033 lokal vorbereitet; OAuth-/PG18-Abnahme offen |
| H | Admin-Step-up-Elevation | bestehende Sessions, Admin-Rolle, Audit | Migration 035 lokal vorbereitet; PG18-/Browser-Abnahme offen |

Empfohlene Ausführung: A → B/C → D → E/F. Jede Stufe wird separat auf
PostgreSQL 18 mit Restore-/Checksum- und Rollback-Nachweis geprüft.

## Paket A – Providerverbindungen und Sync-Metadaten

### A1 YouTube-OAuth-Verbindungen

Technische Notwendigkeit: Eine persönliche YouTube-Kanalverbindung, private
Playlisten, Analytics oder Uploadverwaltung benötigt persistente, account-
gebundene OAuth-Metadaten. Der aktuelle öffentliche YouTube-Read-Pfad bleibt
davon unabhängig.

Betroffene Funktionen: Integrationsseite, Kanalprofil, private Playlisten,
spätere autorisierte Synchronisierung. Keine Aktivierung von Upload oder
Publishing ohne separate Produktfreigabe.

```sql
create table if not exists youtube_connections (
  account_id uuid primary key references accounts(id) on delete cascade,
  channel_id text not null,
  channel_title text,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  refresh_expires_at timestamptz,
  scope text not null default '',
  verified boolean not null default false,
  authorization_required boolean not null default false,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(channel_id)
);
create index if not exists youtube_connections_expiry_idx
  on youtube_connections(expires_at, refresh_expires_at);
```

Sicherheitsanforderungen: `access_token` und `refresh_token` werden vor dem
Insert mit dem bestehenden Provider-Token-Vertrag verschlüsselt. `channel_id`
ist nur serverseitige Bindungsinformation und darf nicht ungefiltert in eine
öffentliche Projektion gelangen. OAuth-State bleibt kurzlebig, accountgebunden
und einmalig.

Rollback: Verbindungstabelle zunächst leer ausrollen; bei Vorwärtskorrektur
werden nur eigene neue Zeilen revalidiert. Kein Token- oder Account-Löschlauf
als automatisches Rollback.

### A2 TikTok-Profil- und Statistikprojektion

Technische Notwendigkeit: Die bestehende `tiktok_connections`-Tabelle enthält
Verbindungsdaten, aber keine dauerhafte Profil-/Statistikprojektion. Provider-
Antworten bleiben nach Scope getrennt und unbekannte Werte `null`.

```sql
create table if not exists tiktok_profiles (
  account_id uuid primary key references accounts(id) on delete cascade,
  open_id text not null unique,
  display_name text,
  avatar_url text,
  bio_description text,
  follower_count bigint,
  following_count bigint,
  likes_count bigint,
  video_count bigint,
  profile_scope text not null default '',
  stats_scope text not null default '',
  source text not null default 'tiktok_display_api',
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now(),
  check (follower_count is null or follower_count >= 0),
  check (following_count is null or following_count >= 0),
  check (likes_count is null or likes_count >= 0),
  check (video_count is null or video_count >= 0)
);
create index if not exists tiktok_profiles_freshness_idx
  on tiktok_profiles(last_success_at desc nulls last);
```

`open_id` bleibt intern. Avatar-/Cover-URLs werden beim Read-Model erneut
allowlistet. Aufbewahrung: nur die aktuelle Projektion, keine Rohantworten.

### A3 Gemeinsame Provider-Synchronisierung

Technische Notwendigkeit: Einheitliche Status-, Frische- und Fehleranzeige für
Twitch, TikTok, YouTube und spätere autorisierte Quellen.

```sql
create table if not exists provider_sync_states (
  account_id uuid not null references accounts(id) on delete cascade,
  provider text not null,
  state text not null check (state in (
    'not_configured','not_connected','authorization_required','sync_success',
    'stale','temporarily_unavailable','rate_limited','sync_error'
  )),
  source text not null,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  freshness_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now(),
  primary key (account_id, provider)
);
create index if not exists provider_sync_states_freshness_idx
  on provider_sync_states(provider, last_success_at desc nulls last);
```

Keine Payloads, Tokens oder personenbezogenen Providerprofile speichern.
Statusänderungen müssen accountgebunden und auditierbar sein.

## Paket B – Twitch EventSub und Chat

### B1 Persistente EventSub-Deduplizierung

Technische Notwendigkeit: Der vorhandene HMAC-/Replay-Vertrag ist lokal
geprüft, aber ein mehrprozesssicherer Event-Ledger fehlt.

```sql
create table if not exists twitch_eventsub_events (
  event_id text primary key,
  account_id uuid references accounts(id) on delete set null,
  subscription_id text,
  event_type text not null,
  payload_hash text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_state text not null default 'received'
    check (processing_state in ('received','processed','failed','ignored')),
  expires_at timestamptz not null,
  last_error_code text
);
create index if not exists twitch_eventsub_events_expiry_idx
  on twitch_eventsub_events(expires_at);
create index if not exists twitch_eventsub_events_account_time_idx
  on twitch_eventsub_events(account_id, received_at desc);
```

Die Webhook-Transaktion muss `event_id` atomar reservieren. Abgelaufene
Dedup-Einträge werden nur durch einen freigegebenen Retention-Job entfernt;
kein Request darf sie ungeprüft löschen.

### B2 Chat-Persistenz nur optional

Chat wird nicht aktiviert, solange Zweck, Moderationsverantwortung,
Retention, Rechtsgrundlage und Providerfreigabe fehlen. Falls freigegeben,
ist ausschließlich eine minimierte, accountgebundene Moderationsprojektion
zulässig:

```sql
create table if not exists twitch_chat_messages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  event_id text references twitch_eventsub_events(event_id) on delete set null,
  provider_message_id text,
  author_hash text,
  message_text text not null,
  channel_login text not null,
  received_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique(account_id, provider_message_id)
);
create index if not exists twitch_chat_messages_retention_idx
  on twitch_chat_messages(expires_at);
```

Standardstatus: nicht freigegeben. Migration 034 ergänzt diese Projektion
additiv; der Empfänger bleibt bis zur ausdrücklichen Betreiberfreigabe über
`TWITCH_EVENTSUB_INGESTION_ENABLED=false` deaktiviert. Kein Klartext-Chat in
öffentlichen Projektionen und keine dauerhafte Speicherung ohne gesonderte
Freigabe.

## Paket C – PlayStation-Identitäten und Metriken

Der bestehende Entwurf
`docs/operations/PLAYSTATION_ADDITIVE_MIGRATION_DRAFT.sql` deckt optionale
Spielzeit-, Trophäen- und Fortschrittsfelder ab. Für stabile Spieleidentitäten
ist zusätzlich folgende additive Ergänzung erforderlich:

```sql
alter table creator_playstation_games
  add column if not exists external_game_id text,
  add column if not exists identity_source text not null default 'launcher',
  add column if not exists library_state text not null default 'reported'
    check (library_state in ('reported','owned','subscription','played','unknown'));
create unique index if not exists creator_playstation_games_external_identity_idx
  on creator_playstation_games(account_id, identity_source, external_game_id)
  where external_game_id is not null;
```

`library_state` darf nur aus einer passenden Importquelle gesetzt werden. Der
aktuelle Launcher-Import setzt nicht automatisch `owned` oder `subscription`.
Die öffentliche Projektion darf historische Aktivität ausgeben, aber keine
Besitz- oder Livebehauptung daraus ableiten. Der automatische Sony-Datenweg
bleibt blockiert, solange keine zulässige autorisierte Quelle nachgewiesen ist.

## Paket D – Öffentliche Sichtbarkeit

Öffentlichkeit muss explizit und pro Account/Datensatz freigeschaltet werden;
Default ist privat:

```sql
create table if not exists creator_public_visibility (
  account_id uuid primary key references accounts(id) on delete cascade,
  playstation_enabled boolean not null default false,
  tiktok_enabled boolean not null default false,
  twitch_enabled boolean not null default false,
  youtube_enabled boolean not null default false,
  discord_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
```

Die globale Discord-Widgetprojektion bleibt hiervon getrennt, weil sie keine
private Accountverbindung benötigt. Jede öffentliche Route muss die
Allowlist-/Safe-URL-Projektion weiterhin serverseitig erzwingen.

## Paket E – Beta- und Releaseverwaltung

Diese Tabellen sind administrative, globale Konfiguration. Schreibzugriffe
benötigen bestehende Admin-Authentifizierung, Step-up und Audit-Ereignis.

```sql
create table if not exists beta_cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'draft'
    check (status in ('draft','active','paused','closed')),
  feature_key text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists beta_cohort_members (
  cohort_id uuid not null references beta_cohorts(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  status text not null default 'invited'
    check (status in ('invited','active','revoked')),
  added_at timestamptz not null default now(),
  primary key (cohort_id, account_id)
);
```

Ein Release bleibt zunächst ein Read-only-Evidenzobjekt. Eine produktive
Aktivierung benötigt zusätzlich einen separaten Freigabeschritt und darf nicht
aus dieser Migration automatisch erfolgen.

## Paket F – technische Shopverwaltung

Billing bleibt deaktiviert. Ein technischer Katalog darf lediglich Inhalte,
Versionen und Sichtbarkeit verwalten; es dürfen keine Bestellungen oder
Zahlungen ausgelöst werden.

```sql
create table if not exists shop_products (
  product_key text primary key,
  kind text not null check (kind in ('design','template','panel_set','asset')),
  title text not null,
  description text,
  status text not null default 'draft'
    check (status in ('draft','ready','paused','archived')),
  payload jsonb not null default '{}'::jsonb,
  created_by uuid references accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_products_status_idx
  on shop_products(status, kind, updated_at desc);
```

`payload` enthält keine Secrets, Provider-Tokens oder Zahlungsdaten. Die
bestehenden PayPal-/Commerce-Gates bleiben unverändert und liefern weiterhin
einen pausierten Zustand.

## Funktionen ohne neue Migration

Die folgenden Bereiche haben bereits kompatible Tabellen oder benötigen nur
Code-/UI-Arbeit und werden nicht durch neue Tabellen dupliziert:

- Projekte, Versionen und Assets: bestehende `creator_projects`,
  `creator_assets` und `creator_presets`.
- Exportjobs und Launcherclaims: bestehende `tool_jobs` und
  `launcher_devices`.
- MFA, Passkeys, Sessions und Recovery: bestehende Auth-/MFA-Tabellen.
- Discord öffentliches Widget: keine private Verbindungstabelle.
- YouTube öffentlicher Kanal: kein OAuth-Datensatz erforderlich.

## PG18-Testplan je Freigabestufe

1. Isolierte PostgreSQL-18-Datenbank aus aktuellem Schema herstellen.
2. Entwurf auf leerer und bestehender Datenbank mit `ON_ERROR_STOP` prüfen.
3. Vorhandene Zeilen-/Index-/Checksum-Form unverändert verifizieren.
4. Foreign Keys, Unique-Indizes, Check-Constraints und Account-Isolation mit
   synthetischen Konten prüfen.
5. Paralleltests für Provider-Sync, Event-ID-Deduplizierung und eindeutige
   Spieleidentitäten ausführen.
6. Token-/PII-Projektion per Negativtests ausschließen.
7. Stale-, Retention-, Revocation- und Rollback-/Vorwärtskorrektur testen.
8. Backup-/Restore- und Migration-026-Gate ausführen.
9. Erst danach die neuen nummerierten Migrationen separat für ein Zielsystem
   freigeben; Migration 026 bleibt davon unabhängig blockierend.

## Rollback und Übergabe

Der lokale Backup-/Restore-Test vor Migration 036 wurde erfolgreich durchgeführt;
die temporäre Restore-Datenbank wurde entfernt. Für jede Zielsystem-Ausführung müssen
additive Vorwärtskorrekturen, ein isolierter Restorepfad, erwartete Checksums
und ein expliziter Betreiberentscheid dokumentiert werden. Ein lokaler
Der lokale Abschluss wird regulär committed; es erfolgt kein Push, Merge oder
Deployment.

## Auftrag 14.9.2B – lokaler Instagram-Abschluss

Migration `036_instagram_read_model.sql` ist als neue additive Migration
registriert und nur auf der isolierten PostgreSQL-18.6-Testdatenbank angewendet.
Migrationen 001–035 blieben unverändert. Der Backup-Stand vor 036 wurde in
eine temporare lokale Restore-Datenbank eingespielt und anschliessend entfernt;
der Restore enthielt 35 Migrationen und keine 036.

Die Migration umfasst accountgebundene Instagram-Verbindungen, Profile,
Medien, Sichtbarkeit und den Provider-Sync-Status. Synthetische Konten wurden
auf Foreign Keys, Check-Constraints, Account-Isolation, Cascade und Rollback
gepruft. Migration 026 bleibt ein Produktionsfreigabeblocker.

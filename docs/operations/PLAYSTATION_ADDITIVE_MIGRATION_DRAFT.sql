-- ENTWURF – NICHT AUSFÜHREN
--
-- Zweck: optionale, accountgebundene PlayStation-Metriken aus einer künftig
-- freigegebenen autorisierten Quelle oder einem erweiterten Launcher-Import.
-- Dieser Entwurf ist kein aktiver Migrationsstand und wurde nicht angewendet.
-- Migration 026 bleibt unverändert und Release-Blocker.

begin;

alter table creator_playstation_games
  add column if not exists playtime_minutes integer,
  add column if not exists trophies_earned integer,
  add column if not exists trophies_total integer,
  add column if not exists platinum_earned integer,
  add column if not exists platinum_total integer,
  add column if not exists progress_percent numeric(5,2),
  add column if not exists metrics_source text,
  add column if not exists metrics_updated_at timestamptz;

alter table creator_playstation_games
  add constraint creator_playstation_games_playtime_nonnegative
    check (playtime_minutes is null or playtime_minutes >= 0),
  add constraint creator_playstation_games_trophies_nonnegative
    check ((trophies_earned is null or trophies_earned >= 0) and
           (trophies_total is null or trophies_total >= 0) and
           (trophies_earned is null or trophies_total is null or trophies_earned <= trophies_total)),
  add constraint creator_playstation_games_platinum_nonnegative
    check ((platinum_earned is null or platinum_earned >= 0) and
           (platinum_total is null or platinum_total >= 0) and
           (platinum_earned is null or platinum_total is null or platinum_earned <= platinum_total)),
  add constraint creator_playstation_games_progress_range
    check (progress_percent is null or (progress_percent >= 0 and progress_percent <= 100));

create index if not exists creator_playstation_games_metrics_idx
  on creator_playstation_games(account_id, metrics_updated_at desc nulls last);

commit;

-- Rollback planning only; execute only in an isolated approved migration:
-- begin;
-- alter table creator_playstation_games
--   drop constraint if exists creator_playstation_games_playtime_nonnegative,
--   drop constraint if exists creator_playstation_games_trophies_nonnegative,
--   drop constraint if exists creator_playstation_games_platinum_nonnegative,
--   drop constraint if exists creator_playstation_games_progress_range;
-- drop index if exists creator_playstation_games_metrics_idx;
-- alter table creator_playstation_games
--   drop column if exists playtime_minutes,
--   drop column if exists trophies_earned,
--   drop column if exists trophies_total,
--   drop column if exists platinum_earned,
--   drop column if exists platinum_total,
--   drop column if exists progress_percent,
--   drop column if exists metrics_source,
--   drop column if exists metrics_updated_at;
-- commit;

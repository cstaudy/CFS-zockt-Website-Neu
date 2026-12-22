-- Additive Twitch deduplication ledger and PlayStation identity/metrics.
-- Chat persistence remains intentionally unactivated pending retention,
-- moderation, legal and provider approval.

create table if not exists twitch_eventsub_events (
  event_id text primary key,
  account_id uuid references accounts(id) on delete set null,
  subscription_id text,
  event_type text not null,
  payload_hash text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_state text not null default 'received'
    check (processing_state in ('received', 'processed', 'failed', 'ignored')),
  expires_at timestamptz not null,
  last_error_code text
);

create index if not exists twitch_eventsub_events_expiry_idx
  on twitch_eventsub_events(expires_at);

create index if not exists twitch_eventsub_events_account_time_idx
  on twitch_eventsub_events(account_id, received_at desc);

alter table creator_playstation_games
  add column if not exists external_game_id text,
  add column if not exists identity_source text not null default 'launcher',
  add column if not exists library_state text not null default 'reported',
  add column if not exists playtime_minutes bigint,
  add column if not exists trophy_count integer,
  add column if not exists earned_trophy_count integer,
  add column if not exists platinum_count integer,
  add column if not exists progress_percent numeric(5, 2),
  add column if not exists metrics_source text,
  add column if not exists metrics_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'creator_playstation_games_library_state_check'
      and conrelid = 'creator_playstation_games'::regclass
  ) then
    alter table creator_playstation_games
      add constraint creator_playstation_games_library_state_check
      check (library_state in ('reported', 'owned', 'subscription', 'played', 'unknown'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'creator_playstation_games_metrics_nonnegative_check'
      and conrelid = 'creator_playstation_games'::regclass
  ) then
    alter table creator_playstation_games
      add constraint creator_playstation_games_metrics_nonnegative_check
      check (
        (playtime_minutes is null or playtime_minutes >= 0) and
        (trophy_count is null or trophy_count >= 0) and
        (earned_trophy_count is null or earned_trophy_count >= 0) and
        (platinum_count is null or platinum_count >= 0)
      );
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'creator_playstation_games_progress_check'
      and conrelid = 'creator_playstation_games'::regclass
  ) then
    alter table creator_playstation_games
      add constraint creator_playstation_games_progress_check
      check (progress_percent is null or (progress_percent >= 0 and progress_percent <= 100));
  end if;
end $$;

create unique index if not exists creator_playstation_games_external_identity_idx
  on creator_playstation_games(account_id, identity_source, external_game_id)
  where external_game_id is not null;

create index if not exists creator_playstation_games_metrics_idx
  on creator_playstation_games(account_id, metrics_updated_at desc nulls last)
  where metrics_updated_at is not null;

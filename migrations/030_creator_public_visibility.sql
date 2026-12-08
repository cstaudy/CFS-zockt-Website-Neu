-- Explicit per-account public visibility. Defaults are private.

create table if not exists creator_public_visibility (
  account_id uuid primary key references accounts(id) on delete cascade,
  playstation_enabled boolean not null default false,
  tiktok_enabled boolean not null default false,
  twitch_enabled boolean not null default false,
  youtube_enabled boolean not null default false,
  discord_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

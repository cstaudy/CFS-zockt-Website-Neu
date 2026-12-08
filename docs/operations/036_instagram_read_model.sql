-- Approval copy for Auftrag 14.9.2B. The active migration is
-- migrations/036_instagram_read_model.sql; this copy is retained for review.
-- Applied only to the isolated local PostgreSQL-18.6 acceptance database.
-- Instagram Business Login stores the long-lived access token in both token
-- columns because Meta refreshes the same token; no cleartext token is stored.

create table if not exists instagram_connections (
  account_id uuid primary key references accounts(id) on delete cascade,
  instagram_user_id text not null unique,
  username text,
  access_token_ciphertext text not null,
  refresh_token_ciphertext text not null,
  expires_at timestamptz not null,
  scope text not null default '',
  verified boolean not null default false,
  authorization_required boolean not null default false,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists instagram_connections_expiry_idx
  on instagram_connections(expires_at);

create table if not exists instagram_profiles (
  account_id uuid primary key references accounts(id) on delete cascade,
  instagram_user_id text not null unique,
  username text,
  name text,
  biography text,
  profile_picture_url text,
  followers_count bigint,
  follows_count bigint,
  media_count bigint,
  scope text not null default '',
  source text not null default 'instagram_business_login',
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now(),
  check (followers_count is null or followers_count >= 0),
  check (follows_count is null or follows_count >= 0),
  check (media_count is null or media_count >= 0)
);

create index if not exists instagram_profiles_freshness_idx
  on instagram_profiles(last_success_at desc nulls last);

create table if not exists instagram_media (
  account_id uuid not null references accounts(id) on delete cascade,
  media_id text not null,
  media_type text not null,
  media_product_type text,
  caption text,
  media_url text,
  thumbnail_url text,
  permalink text,
  published_at timestamptz,
  like_count bigint,
  comments_count bigint,
  view_count bigint,
  reach bigint,
  total_interactions bigint,
  updated_at timestamptz not null default now(),
  primary key (account_id, media_id),
  check (like_count is null or like_count >= 0),
  check (comments_count is null or comments_count >= 0),
  check (view_count is null or view_count >= 0),
  check (reach is null or reach >= 0),
  check (total_interactions is null or total_interactions >= 0)
);

create index if not exists instagram_media_recent_idx
  on instagram_media(account_id, published_at desc nulls last);

alter table creator_public_visibility
  add column if not exists instagram_enabled boolean not null default false;

alter table provider_sync_states
  drop constraint if exists provider_sync_states_provider_check;
alter table provider_sync_states
  add constraint provider_sync_states_provider_check
  check (provider in ('youtube', 'tiktok', 'twitch', 'playstation', 'instagram'));

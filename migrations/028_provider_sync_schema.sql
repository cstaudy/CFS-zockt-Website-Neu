-- Additive provider persistence for CFS Zockt.
-- Provider tokens are ciphertext produced by the application token contract;
-- this schema never stores raw OAuth tokens or provider response payloads.

create table if not exists youtube_connections (
  account_id uuid primary key references accounts(id) on delete cascade,
  channel_id text not null unique,
  channel_title text,
  access_token_ciphertext text not null,
  refresh_token_ciphertext text not null,
  expires_at timestamptz not null,
  refresh_expires_at timestamptz,
  scope text not null default '',
  verified boolean not null default false,
  authorization_required boolean not null default false,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists youtube_connections_expiry_idx
  on youtube_connections(expires_at, refresh_expires_at);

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

create table if not exists provider_sync_states (
  account_id uuid not null references accounts(id) on delete cascade,
  provider text not null check (provider in ('youtube', 'tiktok', 'twitch', 'playstation')),
  state text not null check (state in (
    'not_configured', 'not_connected', 'authorization_required', 'sync_success',
    'stale', 'temporarily_unavailable', 'rate_limited', 'sync_error'
  )),
  source text not null check (length(trim(source)) > 0),
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  freshness_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now(),
  primary key (account_id, provider)
);

create index if not exists provider_sync_states_freshness_idx
  on provider_sync_states(provider, last_success_at desc nulls last);

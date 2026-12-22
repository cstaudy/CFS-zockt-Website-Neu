-- DRAFT ONLY: not registered, not executed, and not a production migration.
-- Approval is required before adding this file to migrations/.

create table if not exists facebook_connections (
  account_id uuid primary key references accounts(id) on delete cascade,
  facebook_page_id text not null,
  page_name text,
  page_access_token_ciphertext text not null,
  user_access_token_ciphertext text not null,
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

create index if not exists facebook_connections_expiry_idx
  on facebook_connections(expires_at);

create index if not exists facebook_connections_page_idx
  on facebook_connections(facebook_page_id);

create table if not exists facebook_profiles (
  account_id uuid primary key references accounts(id) on delete cascade,
  facebook_page_id text not null,
  page_name text,
  username text,
  link text,
  profile_picture_url text,
  followers_count bigint,
  fan_count bigint,
  scope text not null default '',
  source text not null default 'facebook_graph_api',
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now(),
  check (followers_count is null or followers_count >= 0),
  check (fan_count is null or fan_count >= 0)
);

create table if not exists facebook_posts (
  account_id uuid not null references accounts(id) on delete cascade,
  post_id text not null,
  message text,
  permalink_url text,
  created_at timestamptz,
  reaction_count bigint,
  comment_count bigint,
  share_count bigint,
  media_type text,
  updated_at timestamptz not null default now(),
  primary key (account_id, post_id),
  check (reaction_count is null or reaction_count >= 0),
  check (comment_count is null or comment_count >= 0),
  check (share_count is null or share_count >= 0)
);

create index if not exists facebook_posts_recent_idx
  on facebook_posts(account_id, created_at desc nulls last);

create index if not exists facebook_profiles_page_idx
  on facebook_profiles(facebook_page_id);

create table if not exists facebook_insights (
  account_id uuid not null references accounts(id) on delete cascade,
  metric text not null,
  period text not null,
  value bigint,
  source text not null default 'facebook_page_insights',
  updated_at timestamptz not null default now(),
  primary key (account_id, metric, period),
  check (value is null or value >= 0)
);

alter table creator_public_visibility
  add column if not exists facebook_enabled boolean not null default false;

alter table provider_sync_states
  drop constraint if exists provider_sync_states_provider_check;
alter table provider_sync_states
  add constraint provider_sync_states_provider_check
  check (provider in ('youtube', 'tiktok', 'twitch', 'playstation', 'instagram', 'facebook'));

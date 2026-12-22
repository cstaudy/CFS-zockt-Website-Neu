-- Additive YouTube read projection. OAuth tokens remain in 028 and are
-- encrypted by the application; this table stores only allowlisted metadata.

create table if not exists youtube_channel_profiles (
  account_id uuid primary key references accounts(id) on delete cascade,
  channel_id text not null unique,
  channel_title text,
  channel_description text,
  custom_url text,
  profile_image_url text,
  subscriber_count bigint,
  hidden_subscriber_count boolean not null default false,
  view_count bigint,
  video_count bigint,
  uploads_playlist_id text,
  scope text not null default '',
  source text not null default 'youtube_data_api',
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now(),
  check (subscriber_count is null or subscriber_count >= 0),
  check (view_count is null or view_count >= 0),
  check (video_count is null or video_count >= 0)
);

create index if not exists youtube_channel_profiles_freshness_idx
  on youtube_channel_profiles(last_success_at desc nulls last);

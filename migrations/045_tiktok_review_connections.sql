-- Isolated, opt-in TikTok review credentials. Never used by the live connection.
create table if not exists tiktok_review_connections (
  account_id uuid primary key references accounts(id) on delete cascade,
  open_id text not null,
  encrypted_access text not null,
  encrypted_refresh text not null,
  expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  scope text not null,
  updated_at timestamptz not null default now()
);

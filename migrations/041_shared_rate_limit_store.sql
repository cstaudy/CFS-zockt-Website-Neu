-- Draft only. Keep unregistered in src/migrations.js until separate approval.
-- Stores HMAC-derived identifiers only; never store raw IPs, emails, tokens,
-- provider identifiers, request bodies, or passwords in this table.
create table if not exists shared_rate_limit_buckets (
  key_hash char(64) primary key
    check (key_hash ~ '^[0-9a-f]{64}$'),
  scope text not null
    check (scope ~ '^[a-z][a-z0-9_-]{1,63}$'),
  hit_count integer not null default 1
    check (hit_count between 1 and 1000000),
  window_started_at timestamptz not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  check (expires_at > window_started_at)
);

create index if not exists shared_rate_limit_buckets_expiry_idx
  on shared_rate_limit_buckets (expires_at);

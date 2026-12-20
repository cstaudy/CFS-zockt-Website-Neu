-- Historical pre-registration draft; superseded by migrations/037_resumable_upload_sessions.sql.
-- Stores bounded 256 KiB chunks in PostgreSQL so an application restart does
-- not lose progress. Do not apply this file separately.
create table if not exists creator_upload_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  target_kind text not null check (target_kind in ('asset','media')),
  folder text,
  category text,
  original_name text not null check (length(original_name) between 1 and 120),
  mime_type text not null,
  duration_ms integer check (duration_ms is null or duration_ms between 0 and 2147483647),
  expected_bytes integer not null check (expected_bytes between 1 and 16777216),
  expected_sha256 text not null check (expected_sha256 ~ '^[0-9a-f]{64}$'),
  part_size integer not null default 262144 check (part_size = 262144),
  part_count integer not null check (part_count between 1 and 64),
  reserved_bytes integer not null check (reserved_bytes between 0 and 16777216),
  status text not null default 'open' check (status in ('open','finalizing','completed')),
  finalize_started_at timestamptz,
  final_record_id uuid,
  final_record_kind text check (final_record_kind is null or final_record_kind in ('asset','media')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  completed_at timestamptz,
  check ((target_kind = 'media' and folder in ('videos','clips') and category is null) or
         (target_kind = 'asset' and folder is null and category in ('image','overlay','frame_overlay','background','audio','video'))),
  check ((status = 'completed' and final_record_id is not null and final_record_kind = target_kind and completed_at is not null and reserved_bytes = 0) or
         (status <> 'completed' and final_record_id is null and final_record_kind is null and completed_at is null and reserved_bytes = expected_bytes)),
  check (part_count = (expected_bytes + part_size - 1) / part_size)
);

create index if not exists creator_upload_sessions_owner_state_idx
  on creator_upload_sessions(account_id,status,expires_at);
create index if not exists creator_upload_sessions_expiry_idx
  on creator_upload_sessions(expires_at) where status = 'open';

-- Unique constraint needed by the composite owner-bound part foreign key.
create unique index if not exists creator_upload_sessions_id_owner_uq
  on creator_upload_sessions(id,account_id);

create table if not exists creator_upload_session_parts (
  session_id uuid not null,
  account_id uuid not null,
  part_number integer not null check (part_number between 0 and 63),
  size_bytes integer not null check (size_bytes between 1 and 262144),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  content bytea not null,
  received_at timestamptz not null default now(),
  primary key (session_id,part_number),
  foreign key (session_id,account_id)
    references creator_upload_sessions(id,account_id) on delete cascade,
  check (octet_length(content) = size_bytes)
);

create index if not exists creator_upload_session_parts_owner_idx
  on creator_upload_session_parts(account_id,session_id);

-- Durable journal for object-store writes. A row is committed before PUT and
-- changed to registered in the same transaction as the media/asset row.
create table if not exists creator_upload_object_writes (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references accounts(id) on delete set null,
  owner_id uuid not null,
  object_key text not null unique check (length(object_key) between 1 and 512 and
    object_key !~ '(^/|\.\.|\\|[[:cntrl:]])'),
  target_kind text not null check (target_kind in ('asset','media')),
  target_folder text check (target_folder is null or target_folder in ('videos','clips')),
  expected_bytes integer not null check (expected_bytes between 1 and 268435456),
  expected_sha256 text not null check (expected_sha256 ~ '^[0-9a-f]{64}$'),
  content_type text not null check (length(content_type) between 1 and 127),
  state text not null default 'reserved'
    check (state in ('reserved','uploading','put_complete','cleanup_pending','settling','registered','deleted','unknown')),
  registered_record_kind text check (registered_record_kind is null or registered_record_kind in ('asset','media')),
  registered_record_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cleanup_after timestamptz not null,
  -- Absolute upper window for an in-flight provider write. Cleanup keeps
  -- checking tombstones until this point; later successful PUT callbacks can
  -- reopen the same durable row for another cleanup pass.
  put_deadline_at timestamptz not null default (now()+interval '24 hours'),
  next_attempt_at timestamptz not null default now(),
  lease_token uuid,
  lease_until timestamptz,
  attempt_count integer not null default 0 check (attempt_count between 0 and 1000),
  last_error_code text check (last_error_code is null or last_error_code ~ '^[A-Z0-9_]{1,64}$'),
  deleted_at timestamptz,
  check ((target_kind = 'media' and target_folder in ('videos','clips')) or
         (target_kind = 'asset' and target_folder is null)),
  check ((state = 'registered' and registered_record_kind = target_kind and registered_record_id is not null) or
         (state <> 'registered' and registered_record_kind is null and registered_record_id is null)),
  check ((lease_token is null and lease_until is null) or (lease_token is not null and lease_until is not null)),
  check ((state = 'deleted' and deleted_at is not null) or (state <> 'deleted' and deleted_at is null))
);

create index if not exists creator_upload_object_cleanup_idx
  on creator_upload_object_writes(state, cleanup_after, next_attempt_at, created_at)
  where state in ('reserved','uploading','put_complete','cleanup_pending','settling','registered');
create index if not exists creator_upload_object_owner_idx
  on creator_upload_object_writes(owner_id, state, created_at);

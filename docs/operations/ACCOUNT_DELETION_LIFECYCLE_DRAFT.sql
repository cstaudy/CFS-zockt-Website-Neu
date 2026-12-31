-- DRAFT ONLY. Apply to a newly created disposable PostgreSQL 18 database.
-- Not registered in migrations.js. Production retention and purge rules remain
-- blocked pending separate operator/legal decisions.

create table if not exists account_deletion_jobs (
  deletion_id uuid primary key default gen_random_uuid(),
  -- Kept nullable so the workflow record survives the product account cascade.
  account_id uuid,
  subject_hash text not null check (subject_hash ~ '^[a-f0-9]{64}$'),
  state text not null check (state in (
    'requested','processing','cleanup_pending','retention_review_required','completed','failed'
  )),
  version integer not null check (version >= 1),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  lease_owner text,
  lease_token uuid,
  lease_until timestamptz,
  cleanup_paths jsonb not null default '[]'::jsonb check (jsonb_typeof(cleanup_paths)='array'),
  last_error_code text check (last_error_code is null or last_error_code ~ '^[A-Z0-9_]{1,64}$'),
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  check ((lease_owner is null and lease_token is null and lease_until is null)
      or (lease_owner is not null and lease_token is not null and lease_until is not null)),
  check ((state='completed' and completed_at is not null and account_id is null and cleanup_paths='[]'::jsonb)
      or (state<>'completed' and completed_at is null))
);

create unique index if not exists account_deletion_jobs_one_active_account_uq
  on account_deletion_jobs(account_id) where account_id is not null and state <> 'completed';
create index if not exists account_deletion_jobs_worker_idx
  on account_deletion_jobs(state,lease_until,requested_at,deletion_id)
  where state in ('requested','failed','cleanup_pending');
create index if not exists account_deletion_jobs_subject_idx
  on account_deletion_jobs(subject_hash,version desc);

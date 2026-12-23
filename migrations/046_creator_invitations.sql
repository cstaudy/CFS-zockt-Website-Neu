-- Individually issued, expiring invitations. Only hashes of bearer tokens are stored.
alter table accounts add column if not exists creator_invite_only boolean not null default false;
create table if not exists creator_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  cohort_id uuid not null references beta_cohorts(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references accounts(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists creator_invitations_email_idx on creator_invitations(email,created_at desc);

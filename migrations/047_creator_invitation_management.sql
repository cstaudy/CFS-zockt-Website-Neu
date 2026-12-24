-- Allow a private invitation without a cohort and grant that account bounded
-- creator access directly. The invitation token remains a one-use hash.
alter table creator_invitations alter column cohort_id drop not null;

create table if not exists creator_access_grants (
  account_id uuid primary key references accounts(id) on delete cascade,
  granted_by uuid references accounts(id) on delete set null,
  status text not null default 'active' check (status in ('active','suspended')),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists creator_access_grants_active_idx
  on creator_access_grants(expires_at) where revoked_at is null;

create index if not exists creator_invitations_retention_idx
  on creator_invitations(coalesce(used_at, revoked_at, expires_at));

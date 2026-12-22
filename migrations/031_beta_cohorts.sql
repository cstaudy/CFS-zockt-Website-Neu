-- Administrative beta cohorts. Membership is account-scoped and revocable.
-- No feature is activated by this migration; release gates remain application
-- and operator responsibilities.

create table if not exists beta_cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'paused', 'closed')),
  feature_key text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists beta_cohorts_feature_status_idx
  on beta_cohorts(feature_key, status, starts_at);

create table if not exists beta_cohort_members (
  cohort_id uuid not null references beta_cohorts(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  status text not null default 'invited'
    check (status in ('invited', 'active', 'revoked')),
  added_at timestamptz not null default now(),
  primary key (cohort_id, account_id)
);

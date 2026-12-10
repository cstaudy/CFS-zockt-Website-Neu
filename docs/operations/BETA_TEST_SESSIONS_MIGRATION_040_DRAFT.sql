-- DRAFT ONLY. Not listed in src/migrations.js and must not be registered or
-- applied to staging/production without a separate explicit schema approval.
-- Account/cohort-scoped persistent acceptance sessions and immutable step keys.

create table beta_test_sessions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null,
  account_id uuid not null,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  app_version text not null check (length(app_version) between 1 and 120),
  matrix_version text not null check (length(matrix_version) between 1 and 120),
  environment text not null check (length(environment) between 1 and 120),
  target text not null default '' check (length(target) <= 160),
  tester_label text not null default '' check (length(tester_label) <= 100),
  overall_comment text not null default '' check (length(overall_comment) <= 5000),
  catalog_snapshot jsonb not null default '{}'::jsonb
    check (jsonb_typeof(catalog_snapshot) = 'object'),
  revision integer not null default 1 check (revision > 0),
  reopen_count integer not null default 0 check (reopen_count >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  last_completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint beta_test_sessions_membership_fk
    foreign key (cohort_id, account_id)
    references beta_cohort_members(cohort_id, account_id) on delete cascade,
  constraint beta_test_sessions_completion_ck
    check ((status = 'in_progress' and completed_at is null)
        or (status = 'completed' and completed_at is not null))
);

create index beta_test_sessions_account_recent_idx
  on beta_test_sessions(account_id, updated_at desc);
create index beta_test_sessions_cohort_status_idx
  on beta_test_sessions(cohort_id, status, updated_at desc);

create table beta_test_session_steps (
  session_id uuid not null references beta_test_sessions(id) on delete cascade,
  item_id text not null check (length(item_id) between 1 and 120),
  group_id text not null check (length(group_id) between 1 and 120),
  title text not null check (length(title) between 1 and 300),
  requirement text not null check (requirement in ('required', 'conditional')),
  status text not null default 'pending'
    check (status in ('pending', 'pass', 'fail', 'blocked', 'skip')),
  evidence_ref text not null default '' check (length(evidence_ref) <= 500),
  comment text not null default '' check (length(comment) <= 3000),
  tested_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (session_id, item_id),
  constraint beta_test_session_steps_skip_ck
    check (status <> 'skip' or requirement = 'conditional')
);

create index beta_test_session_steps_status_idx
  on beta_test_session_steps(session_id, status);

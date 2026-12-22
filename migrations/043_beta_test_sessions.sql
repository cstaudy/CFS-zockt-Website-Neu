-- Regular additive migration 043 for persistent account- and cohort-scoped beta acceptance sessions.
-- Depends on migration 031 (beta cohorts) and existing accounts; keep draft 040 unchanged.
-- Account/cohort-scoped persistent acceptance sessions and immutable step keys.

create table beta_test_sessions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references beta_cohorts(id) on delete restrict,
  account_id uuid not null references accounts(id) on delete cascade,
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
  constraint beta_test_sessions_completion_ck
    check ((status = 'in_progress' and completed_at is null)
        or (status = 'completed' and completed_at is not null))
);

-- Historical evidence survives member revocation/removal. Application writes
-- still require active membership; cohort deletion is restricted while
-- evidence exists, and account deletion removes that account's own records.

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

create function beta_test_sessions_require_active_member() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1 from beta_cohort_members m join beta_cohorts c on c.id=m.cohort_id
    where m.cohort_id=new.cohort_id and m.account_id=new.account_id
      and m.status='active' and c.status='active'
      and (c.starts_at is null or c.starts_at<=now())
      and (c.ends_at is null or c.ends_at>now())
  ) then
    raise exception 'An active cohort membership is required for a beta session'
      using errcode='23503', constraint='beta_test_sessions_active_membership';
  end if;
  return new;
end;
$$;

create trigger beta_test_sessions_active_member_trg
  before insert on beta_test_sessions
  for each row execute function beta_test_sessions_require_active_member();

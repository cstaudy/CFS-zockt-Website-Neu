-- Additive, session-bound admin step-up authorization.
-- Existing migrations and applied ledger entries remain untouched.
create table if not exists admin_elevations (
  session_token_hash text primary key references sessions(token_hash) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

create index if not exists admin_elevations_account_idx
  on admin_elevations(account_id, expires_at desc);

create index if not exists admin_elevations_expiry_idx
  on admin_elevations(expires_at);

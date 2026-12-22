create table if not exists youtube_oauth_transactions (
  state_hash text primary key,
  account_id uuid not null references accounts(id) on delete cascade,
  session_hash text not null,
  verifier_ciphertext text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists youtube_oauth_transactions_expiry_idx
  on youtube_oauth_transactions(expires_at);

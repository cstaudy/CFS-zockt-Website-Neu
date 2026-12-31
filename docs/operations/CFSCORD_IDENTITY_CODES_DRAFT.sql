-- DRAFT ONLY — not registered and not applied to any database.
-- Local Website↔CFScord identity handoff proposal. Requires a separate review,
-- isolated PostgreSQL test, migration manifest entry, and production approval.
-- A pending code is tied to one Website account/session, product/client,
-- redirect URI and PKCE challenge. No token or Website session is stored.
create table if not exists cfscord_identity_codes (
  jti_hash text primary key check (jti_hash ~ '^[a-f0-9]{64}$'),
  account_id uuid not null references accounts(id) on delete cascade,
  session_hash text not null check (session_hash ~ '^[a-f0-9]{64}$'),
  client_id text not null check (client_id = 'cfscord-local'),
  product text not null check (product = 'cfscord'),
  redirect_uri text not null check (redirect_uri = 'http://127.0.0.1:3100/api/auth/cfs-identity/callback'),
  code_challenge text not null check (code_challenge ~ '^[A-Za-z0-9_-]{43}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > created_at and expires_at <= created_at + interval '120 seconds')
);
create index if not exists cfscord_identity_codes_expiry_idx on cfscord_identity_codes(expires_at);

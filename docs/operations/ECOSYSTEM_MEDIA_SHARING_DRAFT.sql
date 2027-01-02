-- DRAFT ONLY: local disposable PostgreSQL 18 acceptance only.
-- Not registered in migrations.js; never apply to a persistent database.
-- Website remains the owner of creator_assets, music projects, grant state,
-- revocation, and the private review projection returned to the owner.

create unique index if not exists creator_assets_id_account_share_uq
  on creator_assets(id, account_id);

create table if not exists cfscord_account_links (
  website_account_id uuid not null references accounts(id) on delete cascade,
  cfscord_account_id text not null check (cfscord_account_id ~ '^[A-Za-z0-9_-]{8,128}$'),
  version integer not null check (version >= 1),
  status text not null check (status in ('active','revoked')),
  proof_jti_hash text not null check (proof_jti_hash ~ '^[a-f0-9]{64}$'),
  linked_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (website_account_id, cfscord_account_id, version),
  unique (proof_jti_hash),
  check ((status='active' and revoked_at is null) or (status='revoked' and revoked_at is not null))
);
create unique index if not exists cfscord_account_links_one_active_website_uq
  on cfscord_account_links(website_account_id) where status='active';
create unique index if not exists cfscord_account_links_one_active_cfscord_uq
  on cfscord_account_links(cfscord_account_id) where status='active';

create table if not exists creator_music_share_grants (
  id uuid primary key default gen_random_uuid(),
  owner_account_id uuid not null references accounts(id) on delete cascade,
  recipient_website_account_id uuid not null references accounts(id) on delete cascade,
  recipient_cfscord_account_id text not null check (recipient_cfscord_account_id ~ '^[A-Za-z0-9_-]{8,128}$'),
  link_version integer not null check (link_version >= 1),
  project_id uuid,
  asset_id uuid,
  status text not null default 'active' check (status in ('active','revoked','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  version integer not null default 1 check (version >= 1),
  foreign key (recipient_website_account_id, recipient_cfscord_account_id, link_version)
    references cfscord_account_links(website_account_id, cfscord_account_id, version) on delete restrict,
  foreign key (project_id, owner_account_id)
    references creator_music_feedback_projects(id, account_id) on delete cascade,
  foreign key (asset_id, owner_account_id)
    references creator_assets(id, account_id) on delete restrict,
  check (owner_account_id <> recipient_website_account_id),
  check ((project_id is not null and asset_id is null) or (project_id is null and asset_id is not null)),
  check ((status='active' and revoked_at is null) or (status<>'active' and revoked_at is not null)),
  check (expires_at is null or expires_at > created_at)
);
create index if not exists creator_music_share_grants_recipient_idx
  on creator_music_share_grants(recipient_cfscord_account_id, status, expires_at);
create index if not exists creator_music_share_grants_owner_idx
  on creator_music_share_grants(owner_account_id, created_at desc);
create unique index if not exists creator_music_share_project_active_uq
  on creator_music_share_grants(project_id, recipient_cfscord_account_id)
  where project_id is not null and status='active';
create unique index if not exists creator_music_share_asset_active_uq
  on creator_music_share_grants(asset_id, recipient_cfscord_account_id)
  where asset_id is not null and status='active';

create table if not exists ecosystem_product_request_nonces (
  product text not null check (product='cfscord'),
  nonce_hash text not null check (nonce_hash ~ '^[a-f0-9]{64}$'),
  accepted_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (product, nonce_hash),
  check (expires_at > accepted_at and expires_at <= accepted_at + interval '5 minutes')
);
create index if not exists ecosystem_product_request_nonces_expiry_idx
  on ecosystem_product_request_nonces(expires_at);

create table if not exists creator_music_review_projection (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references creator_music_share_grants(id) on delete cascade,
  project_id uuid,
  asset_id uuid,
  owner_account_id uuid not null,
  reviewer_website_account_id uuid not null references accounts(id) on delete cascade,
  source_review_id uuid not null,
  source_version integer not null check (source_version >= 1),
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  moderation_status text not null check (moderation_status in ('visible','reported','hidden','deleted')),
  ratings jsonb not null default '{}'::jsonb check (jsonb_typeof(ratings)='object'),
  comments jsonb not null default '[]'::jsonb check (jsonb_typeof(comments)='array'),
  source_updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  foreign key (project_id, owner_account_id)
    references creator_music_feedback_projects(id, account_id) on delete cascade,
  foreign key (asset_id, owner_account_id)
    references creator_assets(id, account_id) on delete restrict,
  unique (share_id, source_review_id),
  check ((project_id is not null and asset_id is null) or (project_id is null and asset_id is not null)),
  check (jsonb_array_length(comments) <= 500)
);
create index if not exists creator_music_review_projection_owner_idx
  on creator_music_review_projection(owner_account_id, project_id, synced_at desc);
create index if not exists creator_music_review_projection_reviewer_idx
  on creator_music_review_projection(reviewer_website_account_id, share_id);

create table if not exists creator_music_share_audit (
  id bigint generated always as identity primary key,
  share_id uuid,
  owner_account_id uuid references accounts(id) on delete set null,
  actor_account_id uuid references accounts(id) on delete set null,
  action text not null check (action in ('grant_created','grant_changed','grant_revoked','grant_expired','link_revoked','review_projection_upserted','review_projection_removed')),
  occurred_at timestamptz not null default now(),
  safe_detail jsonb not null default '{}'::jsonb check (jsonb_typeof(safe_detail)='object')
);
create index if not exists creator_music_share_audit_owner_idx
  on creator_music_share_audit(owner_account_id, occurred_at desc);

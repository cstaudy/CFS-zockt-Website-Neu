-- CFS Website Studio migration 049 – additive DDL; not applied to Production.
-- Apply only after explicit Production approval and the verified backup gate.
-- Rollback order: website_studio_audit, website_studio_media,
-- website_studio_navigation, website_studio_designs,
-- website_studio_templates, website_studio_components,
-- website_studio_page_versions, website_studio_pages.

create table if not exists website_studio_pages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  slug text not null,
  title text not null,
  source_path text,
  template_key text not null default 'standard-page',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  revision integer not null default 1 check (revision >= 1),
  published_revision integer check (published_revision is null or published_revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(account_id, slug),
  unique(account_id, source_path),
  unique(id, account_id),
  check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$')
);

create index if not exists website_studio_pages_account_idx
  on website_studio_pages(account_id, status, updated_at desc);

create table if not exists website_studio_page_versions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null,
  account_id uuid not null references accounts(id) on delete cascade,
  revision integer not null check (revision >= 1),
  state text not null default 'draft' check (state in ('draft','published','archived')),
  document jsonb not null default '{}'::jsonb,
  created_by uuid references accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(page_id, revision),
  foreign key (page_id, account_id) references website_studio_pages(id, account_id) on delete cascade,
  check (jsonb_typeof(document) = 'object')
);

create index if not exists website_studio_page_versions_page_idx
  on website_studio_page_versions(page_id, revision desc);
create index if not exists website_studio_page_versions_account_idx
  on website_studio_page_versions(account_id, created_at desc);

create table if not exists website_studio_designs (
  account_id uuid primary key references accounts(id) on delete cascade,
  revision integer not null default 1 check (revision >= 1),
  document jsonb not null default '{}'::jsonb,
  published_revision integer check (published_revision is null or (published_revision >= 1 and published_revision <= revision)),
  published_document jsonb,
  published_at timestamptz,
  updated_by uuid references accounts(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(document) = 'object'),
  check (published_document is null or jsonb_typeof(published_document) = 'object')
);

create table if not exists website_studio_navigation (
  account_id uuid not null references accounts(id) on delete cascade,
  location text not null check (location in ('primary','footer','mobile')),
  revision integer not null default 1 check (revision >= 1),
  document jsonb not null default '[]'::jsonb,
  published_revision integer check (published_revision is null or (published_revision >= 1 and published_revision <= revision)),
  published_document jsonb,
  published_at timestamptz,
  updated_by uuid references accounts(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key(account_id, location),
  check (jsonb_typeof(document) = 'array'),
  check (published_document is null or jsonb_typeof(published_document) = 'array')
);

create index if not exists website_studio_navigation_updated_idx
  on website_studio_navigation(account_id, updated_at desc);

create table if not exists website_studio_templates (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  template_key text not null,
  name text not null,
  document jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  revision integer not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(account_id, template_key),
  check (jsonb_typeof(document) = 'object'),
  check (template_key ~ '^[a-z0-9][a-z0-9-]{0,79}$')
);

create index if not exists website_studio_templates_account_idx
  on website_studio_templates(account_id, status, updated_at desc);

create table if not exists website_studio_components (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  component_key text not null,
  name text not null,
  document jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  revision integer not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(account_id, component_key),
  check (jsonb_typeof(document) = 'object'),
  check (component_key ~ '^[a-z0-9][a-z0-9-]{0,79}$')
);

create index if not exists website_studio_components_account_idx
  on website_studio_components(account_id, status, updated_at desc);

create table if not exists website_studio_media (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  asset_key text not null,
  storage_path text not null,
  mime_type text not null,
  alt_text text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  visibility text not null default 'private' check (visibility in ('private','published')),
  created_at timestamptz not null default now(),
  unique(account_id, asset_key),
  check (storage_path !~ '(^|[\\\\/])\.\.($|[\\\\/])')
);

create index if not exists website_studio_media_account_idx
  on website_studio_media(account_id, visibility, created_at desc);

create table if not exists website_studio_audit (
  id bigserial primary key,
  account_id uuid references accounts(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  revision integer,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists website_studio_audit_account_idx
  on website_studio_audit(account_id, created_at desc);

-- No migration ledger entry is included by design. This draft must be reviewed,
-- backed up, and applied as one additive unit after explicit approval.

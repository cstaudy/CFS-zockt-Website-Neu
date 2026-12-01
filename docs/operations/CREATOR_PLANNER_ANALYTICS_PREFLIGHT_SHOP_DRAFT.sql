-- DRAFT ONLY: not registered, not executed, and not a production migration.
-- Approval is required before adding this file to migrations/.
-- The draft is additive and is designed for the isolated PG18 test fixture.

create table if not exists creator_planner_items (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  description text not null default '',
  kind text not null check (kind in ('content', 'stream', 'recording', 'review', 'publish')),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'ready', 'done', 'canceled')),
  scheduled_at timestamptz,
  timezone text not null default 'Europe/Berlin',
  project_id uuid references creator_projects(id) on delete set null,
  media_id uuid references user_media(id) on delete set null,
  targets jsonb not null default '[]'::jsonb check (jsonb_typeof(targets) = 'array'),
  notes text not null default '',
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists creator_planner_items_account_schedule_idx
  on creator_planner_items(account_id, scheduled_at nulls last, updated_at desc);
create index if not exists creator_planner_items_project_idx
  on creator_planner_items(project_id) where project_id is not null;
create index if not exists creator_planner_items_media_idx
  on creator_planner_items(media_id) where media_id is not null;

create table if not exists creator_analytics_snapshots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  provider text not null check (provider in ('twitch', 'youtube', 'tiktok', 'instagram', 'facebook', 'discord', 'playstation')),
  metric text not null,
  value bigint check (value is null or value >= 0),
  unit text not null default 'count' check (unit in ('count', 'milliseconds', 'percent')),
  period_start timestamptz,
  period_end timestamptz,
  source text not null check (length(trim(source)) > 0),
  verified boolean not null default false,
  public_enabled boolean not null default false,
  collected_at timestamptz not null default now(),
  unique(account_id, provider, metric, period_start, period_end)
);

create index if not exists creator_analytics_snapshots_account_provider_idx
  on creator_analytics_snapshots(account_id, provider, collected_at desc);
create index if not exists creator_analytics_snapshots_public_idx
  on creator_analytics_snapshots(provider, public_enabled, collected_at desc)
  where public_enabled = true;

create table if not exists creator_stream_preflight_runs (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  context text not null default 'stream_studio' check (context in ('dashboard', 'stream_studio', 'publisher')),
  ready boolean not null default false,
  result jsonb not null default '{}'::jsonb check (jsonb_typeof(result) = 'object'),
  external_action_performed boolean not null default false check (external_action_performed = false),
  created_at timestamptz not null default now()
);

create index if not exists creator_stream_preflight_runs_account_idx
  on creator_stream_preflight_runs(account_id, created_at desc);

create table if not exists shop_product_visuals (
  id uuid primary key default gen_random_uuid(),
  product_key text not null references shop_products(product_key) on delete cascade,
  asset_path text not null,
  alt_text text not null default '',
  role text not null default 'gallery' check (role in ('hero', 'gallery', 'detail', 'concept')),
  sort_order integer not null default 0 check (sort_order >= 0),
  status text not null default 'draft' check (status in ('draft', 'ready', 'archived')),
  created_at timestamptz not null default now(),
  unique(product_key, asset_path)
);

create index if not exists shop_product_visuals_product_idx
  on shop_product_visuals(product_key, status, sort_order);

-- Rollback plan for the isolated fixture only, in reverse dependency order:
-- drop table if exists shop_product_visuals;
-- drop table if exists creator_stream_preflight_runs;
-- drop table if exists creator_analytics_snapshots;
-- drop table if exists creator_planner_items;

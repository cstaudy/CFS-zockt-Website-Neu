-- Technical, non-billing catalog. Orders and payments remain separately gated.

create table if not exists shop_products (
  product_key text primary key,
  kind text not null check (kind in ('design', 'template', 'panel_set', 'asset')),
  title text not null,
  description text,
  status text not null default 'draft'
    check (status in ('draft', 'ready', 'paused', 'archived')),
  payload jsonb not null default '{}'::jsonb,
  created_by uuid references accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shop_products_status_idx
  on shop_products(status, kind, updated_at desc);

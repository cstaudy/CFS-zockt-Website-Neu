-- Additive, environment-bound PayPal lifecycle data. This migration is not
-- applied automatically to any remote database by this change.
alter table commerce_orders
  add column if not exists environment text,
  add column if not exists provider_capture_id text,
  add column if not exists fee_cents integer,
  add column if not exists refunded_cents integer not null default 0;

alter table commerce_orders drop constraint if exists commerce_orders_status_check;
alter table commerce_orders add constraint commerce_orders_status_check
  check (status in ('created','approved','captured','partially_refunded','refunded','failed','canceled'));
alter table commerce_orders drop constraint if exists commerce_orders_environment_check;
alter table commerce_orders add constraint commerce_orders_environment_check
  check (environment is null or environment in ('sandbox','live'));
alter table commerce_orders drop constraint if exists commerce_orders_financial_amounts_check;
alter table commerce_orders add constraint commerce_orders_financial_amounts_check
  check (amount_cents > 0 and refunded_cents >= 0 and refunded_cents <= amount_cents and (fee_cents is null or fee_cents >= 0));
create unique index if not exists commerce_orders_paypal_capture_unique
  on commerce_orders(environment,provider_capture_id) where provider='paypal' and provider_capture_id is not null;
create index if not exists commerce_orders_environment_created_idx
  on commerce_orders(environment,created_at desc) where provider='paypal';

create table if not exists commerce_paypal_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references commerce_orders(id) on delete cascade,
  provider_refund_id text,
  request_id text not null unique,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null,
  status text not null check (status in ('requested','pending','completed','failed','unknown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists commerce_paypal_refunds_order_idx
  on commerce_paypal_refunds(order_id,created_at desc);
create unique index if not exists commerce_paypal_refunds_provider_id_unique
  on commerce_paypal_refunds(order_id,provider_refund_id) where provider_refund_id is not null;

create table if not exists commerce_paypal_webhook_events (
  event_id text not null,
  event_type text not null,
  environment text not null check (environment in ('sandbox','live')),
  provider_order_id text,
  provider_capture_id text,
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  processing_state text not null check (processing_state in ('received','processed','unmatched','ignored')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  primary key(environment,event_id)
);
create index if not exists commerce_paypal_webhook_events_received_idx
  on commerce_paypal_webhook_events(received_at desc);

-- Runtime privileges are granted explicitly to the operator-confirmed runtime
-- role after this migration. Do not infer the role from the migration owner.

-- DRAFT ONLY: apply exclusively to a disposable local Website PostgreSQL 18 database.
-- Not registered in migrations/README.md or any runtime migration manifest.
create table if not exists ecosystem_product_event_outbox (
  event_id uuid primary key,
  event_type text not null check (event_type in ('media_share.created','media_share.changed','media_share.revoked','media_share.expired','account.link.version_changed','account.link.unlinked','listening_project.changed','listening_project.deleted','account.deletion.started','account.deletion.completed')),
  recipient_product text not null check (recipient_product='cfscord'),
  object_id text not null check (length(object_id) between 1 and 128),
  object_version bigint not null check (object_version > 0),
  idempotency_key text not null unique check (length(idempotency_key) between 1 and 200),
  envelope jsonb not null,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  lease_owner text,
  lease_token uuid,
  lease_until timestamptz,
  delivered_at timestamptz,
  dead_lettered_at timestamptz,
  last_error_code text check (last_error_code is null or last_error_code ~ '^[A-Za-z0-9_:-]{1,64}$'),
  check ((lease_owner is null and lease_token is null and lease_until is null) or (lease_owner is not null and lease_token is not null and lease_until is not null)),
  check (not (delivered_at is not null and dead_lettered_at is not null)),
  check (envelope->>'event_id'=event_id::text and envelope->>'event_type'=event_type and envelope->>'recipient_product'=recipient_product
    and envelope->>'object_id'=object_id and (envelope->>'object_version')::bigint=object_version)
);
create index if not exists ecosystem_product_event_outbox_claim_idx
  on ecosystem_product_event_outbox(available_at,created_at,event_id)
  where delivered_at is null and dead_lettered_at is null;

-- DRAFT ONLY. Apply only to a newly-created disposable Website PostgreSQL 18 database.
-- Not registered in migrations.js or any production migration manifest.
-- ecosystem_product_request_nonces is defined by ECOSYSTEM_MEDIA_SHARING_DRAFT.sql.
create table if not exists ecosystem_event_inbox (
  event_id uuid primary key,
  contract_version integer not null check (contract_version=1),
  event_type text not null,
  producer_product text not null check (producer_product='cfscord'),
  recipient_product text not null check (recipient_product='website'),
  object_id text not null check (length(object_id) between 1 and 128),
  object_version bigint not null check (object_version>0),
  idempotency_key text not null,
  envelope_digest char(64) not null check (envelope_digest ~ '^[a-f0-9]{64}$'),
  status text not null default 'received' check (status in ('received','applied','stale','failed')),
  outcome_code text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(producer_product,idempotency_key)
);
create table if not exists ecosystem_event_object_versions (
  producer_product text not null,
  aggregate_type text not null,
  object_id text not null,
  object_version bigint not null check (object_version>0),
  terminal boolean not null default false,
  last_event_id uuid not null references ecosystem_event_inbox(event_id) on delete restrict,
  updated_at timestamptz not null default now(),
  primary key(producer_product,aggregate_type,object_id)
);
create index if not exists ecosystem_event_inbox_object_version_idx
  on ecosystem_event_inbox(producer_product,event_type,object_id,object_version desc);

-- The subject is a domain-separated SHA-256 of a CFScord-local account ID.
-- It is only an opaque tombstone key; no Website account is deleted.
create table if not exists ecosystem_account_deletion_fences (
  subject_hash char(64) primary key check (subject_hash ~ '^[a-f0-9]{64}$'),
  object_version bigint not null check (object_version>0),
  status text not null check (status in ('account.deletion.started','account.deletion.completed')),
  last_event_id uuid not null references ecosystem_event_inbox(event_id) on delete restrict,
  updated_at timestamptz not null default now()
);

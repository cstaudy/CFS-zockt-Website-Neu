-- Additive, opt-in Twitch EventSub ingestion metadata.
-- No subscription is created by this migration or by the application.
-- Chat rows are short-lived read projections with an explicit expiry timestamp;
-- payloads and provider tokens are never stored in the event ledger.

create table if not exists twitch_eventsub_subscriptions (
  subscription_id text primary key,
  account_id uuid references accounts(id) on delete set null,
  broadcaster_user_id text,
  subscription_type text not null,
  subscription_version text not null,
  subscription_status text not null default 'verification_pending',
  condition jsonb not null default '{}'::jsonb,
  transport_callback text,
  provider_created_at timestamptz,
  last_event_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (subscription_status in ('verification_pending', 'enabled', 'revoked', 'unknown'))
);

create index if not exists twitch_eventsub_subscriptions_account_idx
  on twitch_eventsub_subscriptions(account_id, updated_at desc);

create index if not exists twitch_eventsub_subscriptions_broadcaster_idx
  on twitch_eventsub_subscriptions(broadcaster_user_id, updated_at desc);

create table if not exists twitch_chat_messages (
  event_id text primary key references twitch_eventsub_events(event_id) on delete cascade,
  account_id uuid references accounts(id) on delete set null,
  broadcaster_user_id text not null,
  chatter_user_id text not null,
  chatter_login text,
  chatter_name text,
  message_text text not null,
  sent_at timestamptz,
  received_at timestamptz not null default now(),
  expires_at timestamptz not null,
  source text not null default 'twitch_eventsub',
  check (length(message_text) between 1 and 10000),
  check (source = 'twitch_eventsub')
);

create index if not exists twitch_chat_messages_account_time_idx
  on twitch_chat_messages(account_id, received_at desc);

create index if not exists twitch_chat_messages_expiry_idx
  on twitch_chat_messages(expires_at);

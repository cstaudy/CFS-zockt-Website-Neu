import { createHash } from "node:crypto";
import { getPool } from "./db.js";
import {
  eventSubConfigured,
  readEventSubBody,
  verifyEventSubMessage
} from "./twitch-eventsub-verification.js";
import { applyGameEventForAccount, normalizeTwitchGameEvent } from "./games.js";

const ENABLED_VALUES = new Set(["true", "1", "yes"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TWITCH_ID = /^[0-9]{1,24}$/;
const DEFAULT_RETENTION_DAYS = 7;
const MAX_RETENTION_DAYS = 30;

function isEnabled(value) {
  return ENABLED_VALUES.has(String(value || "").trim().toLowerCase());
}

function retentionDays(value = process.env.TWITCH_EVENTSUB_CHAT_RETENTION_DAYS) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? Math.max(1, Math.min(MAX_RETENTION_DAYS, parsed)) : DEFAULT_RETENTION_DAYS;
}

export function eventSubIngestionConfigured({ pool = getPool() } = {}) {
  return Boolean(pool && eventSubConfigured() && isEnabled(process.env.TWITCH_EVENTSUB_INGESTION_ENABLED));
}

export function hashEventSubBody(rawBody) {
  if (!Buffer.isBuffer(rawBody)) throw new TypeError("EVENTSUB_BODY_BUFFER_REQUIRED");
  return createHash("sha256").update(rawBody).digest("hex");
}

export function normalizeChatMessage(payload) {
  const event = payload?.event;
  const condition = payload?.subscription?.condition;
  if (!event || typeof event !== "object" || Array.isArray(event) ||
      !TWITCH_ID.test(String(condition?.broadcaster_user_id || "")) ||
      !TWITCH_ID.test(String(event.chatter_user_id || "")) ||
      typeof event.message_id !== "string" || !UUID.test(event.message_id) ||
      typeof event.message?.text !== "string" || !event.message.text.length) return null;
  return {
    event_id: event.message_id,
    broadcaster_user_id: String(condition.broadcaster_user_id),
    chatter_user_id: String(event.chatter_user_id),
    chatter_login: typeof event.chatter_user_login === "string" ? event.chatter_user_login.slice(0, 80) : null,
    chatter_name: typeof event.chatter_user_name === "string" ? event.chatter_user_name.slice(0, 120) : null,
    message_text: event.message.text.slice(0, 10000),
    sent_at: typeof event.sent_at === "string" && Number.isFinite(Date.parse(event.sent_at)) ? new Date(event.sent_at).toISOString() : null
  };
}

function subscriptionStatus(messageType, payload) {
  if (messageType === "revocation") return "revoked";
  if (messageType === "webhook_callback_verification") return "verification_pending";
  return payload?.subscription?.status === "enabled" ? "enabled" : "unknown";
}

async function findAccount(client, broadcasterUserId) {
  if (!TWITCH_ID.test(String(broadcasterUserId || ""))) return null;
  const result = await client.query(
    "select account_id from twitch_connections where twitch_user_id=$1 limit 1",
    [String(broadcasterUserId)]
  );
  return result.rows[0]?.account_id || null;
}

async function upsertSubscription(client, payload, messageType, accountId) {
  const subscription = payload.subscription;
  const condition = subscription.condition || {};
  const broadcasterUserId = typeof condition.broadcaster_user_id === "string" ? condition.broadcaster_user_id : null;
  await client.query(
    `insert into twitch_eventsub_subscriptions
      (subscription_id, account_id, broadcaster_user_id, subscription_type, subscription_version,
       subscription_status, condition, transport_callback, provider_created_at, last_event_at, revoked_at)
     values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11)
     on conflict (subscription_id) do update set
       account_id=coalesce(excluded.account_id, twitch_eventsub_subscriptions.account_id),
       broadcaster_user_id=coalesce(excluded.broadcaster_user_id, twitch_eventsub_subscriptions.broadcaster_user_id),
       subscription_type=excluded.subscription_type,
       subscription_version=excluded.subscription_version,
       subscription_status=excluded.subscription_status,
       condition=excluded.condition,
       transport_callback=excluded.transport_callback,
       provider_created_at=coalesce(excluded.provider_created_at, twitch_eventsub_subscriptions.provider_created_at),
       last_event_at=excluded.last_event_at,
       revoked_at=excluded.revoked_at,
       updated_at=now()`,
    [
      subscription.id,
      accountId,
      broadcasterUserId,
      subscription.type,
      subscription.version,
      subscriptionStatus(messageType, payload),
      JSON.stringify(condition),
      subscription.transport?.callback || null,
      typeof subscription.created_at === "string" && Number.isFinite(Date.parse(subscription.created_at)) ? new Date(subscription.created_at).toISOString() : null,
      new Date().toISOString(),
      messageType === "revocation" ? new Date().toISOString() : null
    ]
  );
  return broadcasterUserId;
}

export async function persistVerifiedEvent({ client, verified, rawBody, now = new Date() }) {
  const payload = verified.payload;
  const subscription = payload.subscription;
  const broadcasterUserId = subscription.condition?.broadcaster_user_id || null;
  const accountId = await findAccount(client, broadcasterUserId);
  await upsertSubscription(client, payload, verified.type, accountId);
  const expiresAt = new Date(now.getTime() + retentionDays() * 86400000).toISOString();
  const inserted = await client.query(
    `insert into twitch_eventsub_events
      (event_id, account_id, subscription_id, event_type, payload_hash, received_at, processed_at, processing_state, expires_at, last_error_code)
     values ($1,$2,$3,$4,$5,$6,$6,'received',$7,null)
     on conflict (event_id) do nothing`,
    [verified.id, accountId, subscription.id, verified.subscription_type, hashEventSubBody(rawBody), now.toISOString(), expiresAt]
  );
  if (!inserted.rowCount) return { duplicate: true, account_id: accountId };

  if (verified.type === "notification" && verified.subscription_type === "channel.chat.message") {
    const chat = normalizeChatMessage(payload);
    if (!chat) throw new Error("EVENTSUB_CHAT_NORMALIZATION_FAILED");
    await client.query(
      `insert into twitch_chat_messages
        (event_id, account_id, broadcaster_user_id, chatter_user_id, chatter_login, chatter_name, message_text, sent_at, expires_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [verified.id, accountId, chat.broadcaster_user_id, chat.chatter_user_id, chat.chatter_login, chat.chatter_name, chat.message_text, chat.sent_at, expiresAt]
    );
  }
  if (verified.type === "notification" && accountId) {
    const gameEvent = normalizeTwitchGameEvent({ payload, verified });
    if (gameEvent) await applyGameEventForAccount({ client, accountId, event: gameEvent, now });
  }
  await client.query(
    "update twitch_eventsub_events set processed_at=$2, processing_state='processed' where event_id=$1",
    [verified.id, now.toISOString()]
  );
  return { duplicate: false, account_id: accountId };
}

export async function receiveTwitchEventSub(req, res) {
  const pool = getPool();
  if (!eventSubIngestionConfigured({ pool })) return { error: "TWITCH_EVENTSUB_INGESTION_NOT_ENABLED", status: 503 };
  let rawBody;
  try {
    rawBody = await readEventSubBody(req);
  } catch (error) {
    return { error: error.message || "INVALID_EVENTSUB_BODY", status: error.status || 400 };
  }
  const verified = verifyEventSubMessage(
    req.headers,
    rawBody,
    process.env.TWITCH_EVENTSUB_SECRET,
    Date.now()
  );
  if (verified.error) return { error: verified.error, status: verified.status };
  if (verified.type === "webhook_callback_verification") {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
    res.end(verified.payload.challenge);
    return null;
  }
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await persistVerifiedEvent({ client, verified, rawBody });
    await client.query("commit");
    return { ok: true, duplicate: result.duplicate, persisted: true };
  } catch (error) {
    try { await client.query("rollback"); } catch {}
    return { error: "TWITCH_EVENTSUB_PERSIST_FAILED", status: 500 };
  } finally {
    client.release();
  }
}

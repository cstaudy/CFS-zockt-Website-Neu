import { createHmac, timingSafeEqual } from "node:crypto";
import { TWITCH_EVENTSUB_READ_SCOPES } from "./twitch-contracts.js";

// Pure, deliberately unmounted EventSub validation helpers. No webhook route,
// database table or Twitch subscription is activated by importing this module.

const TYPES = new Set(["notification", "webhook_callback_verification", "revocation"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TWITCH_ID = /^[0-9]{1,24}$/;
const CLIENT_ID = /^[A-Za-z0-9]{10,80}$/;
const MAX_BODY_BYTES = 64 * 1024;
const WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_REPLAY_MAX = 2048;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

export const TWITCH_EVENTSUB_CONTRACTS = Object.freeze([
  Object.freeze({ type: "channel.follow", version: "2", condition: "broadcaster_user_id + moderator_user_id", scopes: ["moderator:read:followers"] }),
  Object.freeze({ type: "stream.online", version: "1", condition: "broadcaster_user_id", scopes: [] }),
  Object.freeze({ type: "stream.offline", version: "1", condition: "broadcaster_user_id", scopes: [] }),
  Object.freeze({ type: "channel.update", version: "2", condition: "broadcaster_user_id", scopes: [] }),
  Object.freeze({ type: "channel.chat.message", version: "1", condition: "broadcaster_user_id + user_id", scopes: ["user:read:chat"] }),
  Object.freeze({ type: "user.authorization.revoke", version: "1", condition: "client_id", scopes: [] })
]);

const CONTRACTS = new Map(TWITCH_EVENTSUB_CONTRACTS.map(contract => [`${contract.type}:${contract.version}`, contract]));
const REVOCATION_STATUSES = new Set(["authorization_revoked", "user_removed", "version_removed", "notification_failures_exceeded"]);

export function eventSubConfigured() {
  const secret = process.env.TWITCH_EVENTSUB_SECRET;
  return typeof secret === "string" && /^[\x21-\x7e]{32,100}$/.test(secret);
}

export async function readEventSubBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("EVENTSUB_PAYLOAD_TOO_LARGE"), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function createEventSubReplayGuard({ maxEntries = DEFAULT_REPLAY_MAX, windowMs = WINDOW_MS } = {}) {
  const seen = new Map();
  const limit = Number.isSafeInteger(maxEntries) ? Math.max(32, Math.min(100_000, maxEntries)) : DEFAULT_REPLAY_MAX;
  const window = Number.isFinite(windowMs) ? Math.max(1_000, Math.min(60 * 60 * 1000, windowMs)) : WINDOW_MS;
  function prune(now) {
    for (const [id, timestamp] of seen) {
      if (now - timestamp > window) seen.delete(id);
    }
    while (seen.size > limit) seen.delete(seen.keys().next().value);
  }
  return Object.freeze({
    accept(messageId, now = Date.now()) {
      if (typeof messageId !== "string" || !/^[\x21-\x7e]{1,128}$/.test(messageId) || !Number.isFinite(now)) return false;
      prune(now);
      if (seen.has(messageId)) return false;
      seen.set(messageId, now);
      prune(now);
      return true;
    },
    size() { return seen.size; }
  });
}

export function buildTwitchEventSubPlan({ broadcasterId, callbackUrl, secret } = {}) {
  if (!TWITCH_ID.test(String(broadcasterId || ""))) return { ok: false, error: "EVENTSUB_BROADCASTER_ID_INVALID" };
  let callback;
  try {
    callback = new URL(String(callbackUrl || ""));
  } catch { return { ok: false, error: "EVENTSUB_CALLBACK_INVALID" }; }
  if (callback.protocol !== "https:" || callback.username || callback.password || callback.search || callback.hash)
    return { ok: false, error: "EVENTSUB_CALLBACK_INVALID" };
  const secretConfigured = typeof secret === "string" && /^[\x21-\x7e]{32,100}$/.test(secret);
  return {
    ok: true,
    active: false,
    real_subscriptions_created: false,
    transport: { method: "webhook", callback: callback.href, secret_configured: secretConfigured },
    subscriptions: TWITCH_EVENTSUB_CONTRACTS.map(contract => ({
      type: contract.type,
      version: contract.version,
      condition: contract.type === "channel.follow"
        ? { broadcaster_user_id: String(broadcasterId), moderator_user_id: String(broadcasterId) }
        : contract.type === "channel.chat.message"
          ? { broadcaster_user_id: String(broadcasterId), user_id: "<consenting-user-id>" }
          : contract.type === "user.authorization.revoke"
            ? { client_id: "<app-client-id>" }
            : { broadcaster_user_id: String(broadcasterId) },
      required_scopes: [...contract.scopes]
    })),
    required_read_scopes: [...TWITCH_EVENTSUB_READ_SCOPES],
    note: "Nur ein Vertrag/Plan; keine Twitch-Subscription und kein Webhook ist aktiv."
  };
}

function contractFor(subscriptionType, version) {
  return CONTRACTS.get(`${subscriptionType}:${version}`) || null;
}

function validCondition(subscription, contract, expectedClientId) {
  const condition = subscription.condition;
  if (!isObject(condition)) return false;
  if (contract.type === "channel.follow") {
    return TWITCH_ID.test(String(condition.broadcaster_user_id)) &&
      String(condition.moderator_user_id) === String(condition.broadcaster_user_id);
  }
  if (["stream.online", "stream.offline", "channel.update"].includes(contract.type))
    return TWITCH_ID.test(String(condition.broadcaster_user_id));
  if (contract.type === "channel.chat.message")
    return TWITCH_ID.test(String(condition.broadcaster_user_id)) && TWITCH_ID.test(String(condition.user_id));
  if (contract.type === "user.authorization.revoke")
    return typeof condition.client_id === "string" && CLIENT_ID.test(condition.client_id) &&
      (!expectedClientId || condition.client_id === expectedClientId);
  return false;
}

function validTransport(subscription) {
  return subscription.transport === undefined ||
    (isObject(subscription.transport) && subscription.transport.method === "webhook");
}

function validNotificationEvent(subscription, event, contract, now) {
  if (!isObject(event)) return false;
  const broadcasterId = subscription.condition.broadcaster_user_id;
  if (["channel.follow", "stream.online", "stream.offline", "channel.update", "channel.chat.message"].includes(contract.type) &&
      String(event.broadcaster_user_id) !== String(broadcasterId)) return false;
  if (contract.type === "channel.follow") {
    const followed = Date.parse(event.followed_at);
    return TWITCH_ID.test(String(event.user_id)) && typeof event.user_name === "string" &&
      event.user_name.trim() && event.user_name.length <= 100 && Number.isFinite(followed) &&
      followed <= now + 60_000 && followed >= now - 30 * 86400_000;
  }
  if (contract.type === "stream.online") {
    const started = Date.parse(event.started_at);
    return typeof event.started_at === "string" && Number.isFinite(started) && started <= now + 60_000;
  }
  if (contract.type === "stream.offline") return true;
  if (contract.type === "channel.update") {
    return typeof event.title === "string" && event.title.length <= 300 &&
      (event.game_id == null || event.game_id === "" || TWITCH_ID.test(String(event.game_id)));
  }
  if (contract.type === "channel.chat.message") {
    return TWITCH_ID.test(String(event.chatter_user_id)) &&
      typeof event.message_id === "string" && UUID.test(event.message_id) &&
      isObject(event.message) && typeof event.message.text === "string" && event.message.text.length <= 10_000;
  }
  return false;
}

export function verifyEventSubMessage(headers, rawBody, secret, now = Date.now(), { replayGuard = null, expectedClientId = null } = {}) {
  if (typeof secret !== "string" || !/^[\x21-\x7e]{32,100}$/.test(secret))
    return { error: "EVENTSUB_NOT_CONFIGURED", status: 503 };
  if (!Buffer.isBuffer(rawBody) || !rawBody.length || rawBody.length > MAX_BODY_BYTES)
    return { error: "INVALID_EVENTSUB_BODY", status: 400 };
  const id = headers?.["twitch-eventsub-message-id"];
  const timestamp = headers?.["twitch-eventsub-message-timestamp"];
  const signature = headers?.["twitch-eventsub-message-signature"];
  const type = headers?.["twitch-eventsub-message-type"];
  const subscriptionType = headers?.["twitch-eventsub-subscription-type"];
  const version = headers?.["twitch-eventsub-subscription-version"];
  const contract = contractFor(subscriptionType, version);
  const timestampMs = typeof timestamp === "string" ? Date.parse(timestamp) : NaN;
  if (typeof id !== "string" || !/^[\x21-\x7e]{1,128}$/.test(id) ||
      typeof timestamp !== "string" || timestamp.length > 50 || !Number.isFinite(timestampMs) ||
      !Number.isFinite(now) || Math.abs(now - timestampMs) > WINDOW_MS || !TYPES.has(type) ||
      !contract || typeof signature !== "string" || !/^sha256=[0-9a-f]{64}$/i.test(signature))
    return { error: "INVALID_EVENTSUB_HEADERS", status: 403 };
  const expected = "sha256=" + createHmac("sha256", secret)
    .update(id).update(timestamp).update(rawBody).digest("hex");
  if (!timingSafeEqual(Buffer.from(expected, "ascii"), Buffer.from(signature.toLowerCase(), "ascii")))
    return { error: "INVALID_EVENTSUB_SIGNATURE", status: 403 };
  if (replayGuard && (typeof replayGuard.accept !== "function" || !replayGuard.accept(id, now)))
    return { error: "REPLAYED_EVENTSUB_MESSAGE", status: 403 };
  let payload;
  try { payload = JSON.parse(rawBody.toString("utf8")); }
  catch { return { error: "INVALID_EVENTSUB_JSON", status: 400 }; }
  if (!isObject(payload) || !isObject(payload.subscription) ||
      !UUID.test(String(payload.subscription.id)) || payload.subscription.type !== contract.type ||
      payload.subscription.version !== contract.version || !validCondition(payload.subscription, contract, expectedClientId) ||
      !validTransport(payload.subscription))
    return { error: "INVALID_EVENTSUB_SUBSCRIPTION", status: 400 };
  if (type === "webhook_callback_verification" &&
      (typeof payload.challenge !== "string" || !/^[\x20-\x7e]{1,512}$/.test(payload.challenge)))
    return { error: "INVALID_EVENTSUB_CHALLENGE", status: 400 };
  if (type === "revocation" && (!REVOCATION_STATUSES.has(String(payload.subscription_status)) || payload.event !== undefined))
    return { error: "INVALID_EVENTSUB_REVOCATION", status: 400 };
  if (type === "notification" && !validNotificationEvent(payload.subscription, payload.event, contract, now))
    return { error: contract.type === "channel.follow" ? "INVALID_EVENTSUB_FOLLOW" : "INVALID_EVENTSUB_NOTIFICATION", status: 400 };
  if (type === "notification" && contract.type === "user.authorization.revoke")
    return { error: "INVALID_EVENTSUB_NOTIFICATION", status: 400 };
  return { id, type, subscription_type: contract.type, version: contract.version, payload };
}

export { MAX_BODY_BYTES, WINDOW_MS };

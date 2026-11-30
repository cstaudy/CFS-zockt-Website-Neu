import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  eventSubIngestionConfigured,
  hashEventSubBody,
  normalizeChatMessage,
  persistVerifiedEvent
} from "../src/twitch-eventsub-ingestion.js";

assert.equal(eventSubIngestionConfigured({ pool: null }), false);
assert.equal(hashEventSubBody(Buffer.from("event")), createHash("sha256").update("event").digest("hex"));
assert.equal(normalizeChatMessage({ event: {}, subscription: { condition: {} } }), null);
const chat = normalizeChatMessage({
  subscription: { condition: { broadcaster_user_id: "12345" } },
  event: {
    message_id: "11111111-1111-4111-8111-111111111111",
    chatter_user_id: "67890",
    chatter_user_login: "viewer",
    chatter_user_name: "Viewer",
    message: { text: "Hallo CFS" },
    sent_at: "2026-11-30T08:00:00.000Z"
  }
});
assert.deepEqual(chat, {
  event_id: "11111111-1111-4111-8111-111111111111",
  broadcaster_user_id: "12345",
  chatter_user_id: "67890",
  chatter_login: "viewer",
  chatter_name: "Viewer",
  message_text: "Hallo CFS",
  sent_at: "2026-11-30T08:00:00.000Z"
});

const calls = [];
const fakeClient = {
  async query(sql, params) {
    calls.push({ sql, params });
    if (sql.startsWith("select account_id from twitch_connections")) return { rows: [{ account_id: "account-1" }] };
    if (sql.includes("insert into twitch_eventsub_events")) return { rowCount: 1, rows: [] };
    return { rowCount: 1, rows: [] };
  }
};
const result = await persistVerifiedEvent({
  client: fakeClient,
  rawBody: Buffer.from("{}"),
  now: new Date("2026-11-30T08:00:00.000Z"),
  verified: {
    id: "22222222-2222-4222-8222-222222222222",
    type: "notification",
    subscription_type: "channel.chat.message",
    payload: {
      subscription: {
        id: "33333333-3333-4333-8333-333333333333",
        type: "channel.chat.message",
        version: "1",
        condition: { broadcaster_user_id: "12345", user_id: "67890" },
        transport: { callback: "https://example.test/api/webhooks/twitch/eventsub" },
        created_at: "2026-11-30T07:59:00.000Z"
      },
      event: {
        message_id: "11111111-1111-4111-8111-111111111111",
        broadcaster_user_id: "12345",
        chatter_user_id: "67890",
        message: { text: "Hallo CFS" },
        sent_at: "2026-11-30T08:00:00.000Z"
      }
    }
  }
});
assert.equal(result.duplicate, false);
assert.equal(calls.some(call => call.sql.includes("insert into twitch_chat_messages")), true);
assert.equal(calls.some(call => call.sql.includes("update twitch_eventsub_events")), true);
console.log("Twitch EventSub ingestion: opt-in gate, durable-ledger projection, chat retention shape and transactional write contract passed.");

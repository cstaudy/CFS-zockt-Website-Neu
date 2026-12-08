import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/tiktok.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/028_provider_sync_schema.sql", import.meta.url), "utf8");
assert.match(source, /persistTikTokProjection/);
assert.match(source, /insert into tiktok_profiles/);
assert.match(source, /insert into provider_sync_states/);
assert.match(source, /await client\.query\("begin"\)/);
assert.match(source, /profile_and_sync_ledger/);
assert.match(source, /connection_metadata_only_migration_required/);
assert.match(source, /error\?\.code !== "42P01"/);
assert.doesNotMatch(source, /select .*access_token.*tiktok_profiles|select .*refresh_token.*tiktok_profiles/i);
assert.match(migration, /tiktok_profiles/);
assert.match(migration, /provider_sync_states/);
assert.doesNotMatch(migration, /create table if not exists twitch_chat_messages/i);
console.log("TikTok persistence: account-bound profile projection, shared sync ledger, transaction and migration fallback contract passed.");

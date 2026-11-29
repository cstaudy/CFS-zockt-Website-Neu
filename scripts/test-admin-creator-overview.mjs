import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildAdminCreatorOverview, adminCreatorOverviewSql } from "../src/admin-creator-suite.js";

const now = Date.parse("2026-11-29T12:00:00.000Z");
const rows = [
  {
    id: "creator-a",
    email: "a@example.test",
    display_name: "Creator A",
    role: "admin",
    plan: "creator",
    email_verified_at: "2026-11-28T12:00:00.000Z",
    created_at: "2026-11-01T12:00:00.000Z",
    tiktok_account_id: "creator-a",
    tiktok_expires_at: "2026-12-01T12:00:00.000Z",
    tiktok_updated_at: "2026-11-29T11:00:00.000Z",
    machine_name: "Creator-PC",
    client_version: "0.47.31",
    launcher_status: "active",
    obs_connected: true,
    last_seen_at: "2026-11-29T11:59:00.000Z",
    launcher_updated_at: "2026-11-29T11:59:00.000Z",
    widget_total: 2,
    widget_live: 1,
    scene_total: 1,
    scene_live: 1
  },
  {
    id: "creator-b",
    email: "b@example.test",
    display_name: "Creator B",
    role: "creator",
    plan: "free",
    email_verified_at: null,
    created_at: "2026-11-02T12:00:00.000Z",
    tiktok_account_id: null,
    machine_name: "Offline-PC",
    client_version: "0.47.30",
    launcher_status: "active",
    obs_connected: true,
    last_seen_at: "2026-11-20T12:00:00.000Z",
    launcher_updated_at: "2026-11-20T12:00:00.000Z",
    widget_total: 0,
    widget_live: 0,
    scene_total: 0,
    scene_live: 0
  }
];

const result = buildAdminCreatorOverview(rows, now);
assert.equal(result.summary.creators, 2);
assert.equal(result.summary.tiktok_connected, 1);
assert.equal(result.summary.sync_fresh, 1);
assert.equal(result.summary.launcher_online, 1);
assert.equal(result.summary.beta_pending, null);
assert.equal(result.summary.live_now, null);

const first = result.creators[0];
assert.equal(first.tiktok.connection_state, "record_present_unverified");
assert.equal(first.tiktok.sync.key, "fresh");
assert.equal(first.tiktok.followers, null);
assert.equal(first.launcher.connection.key, "online");
assert.equal(first.launcher.obs_connected, true);
assert.equal(first.widgets.live, 1);
assert.equal(first.scenes.live, 1);
assert.equal(first.readiness.score, 100);
assert.equal(first.beta.status, "none");

const second = result.creators[1];
assert.equal(second.tiktok.sync.key, "not_connected");
assert.equal(second.launcher.connection.key, "offline");
assert.equal(second.is_admin, false);
assert.equal(second.readiness.score, 0);

assert.match(adminCreatorOverviewSql, /tiktok_connections/);
assert.doesNotMatch(adminCreatorOverviewSql, /access_token|refresh_token|open_id/);
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(server, /\/api\/admin\/creator-suite\/overview/);
const adminPage = await readFile(new URL("../assets/js/admin-creators.js", import.meta.url), "utf8");
assert.match(adminPage, /beta_pending\?\?null|count=value=>/);
assert.match(adminPage, /followers==null\?"–"/);

console.log("Admin creator overview: account-scoped read model, honest unknown provider/beta/live states and secret-column exclusion passed.");

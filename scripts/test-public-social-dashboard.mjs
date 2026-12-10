import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../assets/js/cfs-social-dashboard.js", import.meta.url), "utf8");
const page = await readFile(new URL("../pages/social.html", import.meta.url), "utf8");
const home = await readFile(new URL("../index.html", import.meta.url), "utf8");
assert.ok(source.includes("/api/public/tiktok/videos") && source.includes("/api/public/live-session") && source.includes("/api/public/twitch/media") && source.includes("/api/public/youtube") && source.includes("/api/public/instagram") && source.includes("/api/public/discord"), "all existing public provider endpoints are consumed");
assert.ok(home.includes('href="/pages/social.html"'), "the home navigation links to the shared social page");
assert.ok(!page.toLowerCase().includes("<iframe") && !page.toLowerCase().includes("discord oauth"), "no automatic third-party player or Discord OAuth is added");
const sandbox = { URL, Date, Intl, globalThis: {} };
runInNewContext(source, sandbox);
const dashboard = sandbox.globalThis.CFSSocialDashboard;
assert.ok(dashboard, "dashboard pure functions are exposed for deterministic contract tests");

const video = { id: "123456789012345", url: "https://www.tiktok.com/@cfs_zockt/video/123456789012345", title: "<img src=x onerror=alert(1)>", published_at: "2026-12-10T12:00:00Z", thumbnail_url: "https://p16-sign.tiktokcdn.com/cover.jpg" };
assert.equal(dashboard.safeExternalUrl("tiktok", video.url), video.url);
assert.equal(dashboard.safeExternalUrl("tiktok", "javascript:alert(1)"), "");
assert.equal(dashboard.safeExternalUrl("instagram", "https://evil.example/p/abc"), "");
assert.equal(dashboard.safeExternalUrl("youtube", "https://www.youtube.com/watch?v=abc123"), "https://www.youtube.com/watch?v=abc123");
assert.equal(dashboard.safeExternalUrl("youtube", "https://www.youtube.com/watch?v=abc123&evil=1"), "");
assert.equal(dashboard.safeInstagramProfile("https://www.instagram.com/cfs_zockt/"), "https://www.instagram.com/cfs_zockt/");
assert.equal(dashboard.safeInstagramProfile("https://www.instagram.com/p/ABC123/"), "");
assert.equal(dashboard.safeExternalUrl("discord", "https://discord.gg/ab"), "https://discord.gg/ab");
assert.equal(dashboard.safeExternalUrl("discord", "https://discord.gg.evil.example/ab"), "");

assert.equal(dashboard.normalizeSocialPayloads({ tiktok: { ok: true, videos: [video] } }).length, 0, "TikTok data without an explicit public projection is not shown");
const items = dashboard.normalizeSocialPayloads({
  tiktok: { ok: true, public: true, videos: [video] },
  twitchMedia: { available: true, videos: [{ id: "1234567", url: "https://www.twitch.tv/videos/1234567", title: "VOD", published_at: "2026-12-09T12:00:00Z" }], clips: [{ id: "clip_01", url: "https://clips.twitch.tv/clip_01", title: "Clip", created_at: "2026-12-08T12:00:00Z" }] },
  youtube: { available: true, videos: [{ id: "abcdefghijk", url: "https://www.youtube.com/watch?v=abcdefghijk", title: "Video", published_at: "2026-12-07T12:00:00Z" }] },
  instagram: { available: true, public: true, media: [{ id: "42", permalink: "https://www.instagram.com/reel/ABC123/", caption: "Reel", timestamp: "2026-12-06T12:00:00Z" }] }
});
assert.deepEqual(Array.from(items, item => item.provider), ["tiktok", "twitch", "twitch", "youtube", "instagram"]);
assert.equal(items[0].title, video.title, "hostile-looking titles remain inert text data");
assert.equal(items[0].thumbnail_url, "https://p16-sign.tiktokcdn.com/cover.jpg");
assert.equal(dashboard.normalizeSocialPayloads({ instagram: { available: true, media: [{ permalink: "https://www.instagram.com/p/ABC123/" }] } }).length, 0, "Instagram content requires explicit public projection");
assert.equal(dashboard.normalizeSocialPayloads({ youtube: { available: true, videos: [{ url: "javascript:alert(1)" }] } }).length, 0, "unsafe media URLs are excluded");
assert.equal(dashboard.normalizeSocialStatuses({ twitchLive: { live: true, status: "live", title: "On Air" } }).twitch.label, "LIVE");
assert.equal(dashboard.normalizeSocialStatuses({ twitchLive: { live: true, status: "unknown" } }).twitch.label, "Unbekannt");
assert.equal(dashboard.normalizeSocialStatuses({discord:{available:false,discord:{invite_source:"configured_public_invite",invite_url:"https://discord.gg/test-invite",online:null}}}).discord.label,"Einladungslink");
assert.notEqual(dashboard.normalizeSocialStatuses({discord:{available:false,discord:{invite_source:"configured_public_invite",invite_url:"https://evil.example/ab"}}}).discord.label,"Einladungslink");
assert.doesNotMatch(dashboard.normalizeSocialStatuses({discord:{available:true,discord:{available:true,online:null,name:"Community"}}}).discord.detail,/0 online/);
assert.ok(home.includes('href="/pages/social.html#discord-community"'));
assert.ok(page.includes('id="discord-community"'));
console.log("Public social dashboard contracts PASS");

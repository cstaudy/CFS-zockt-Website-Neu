import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../assets/js/cfs-social-dashboard.js", import.meta.url), "utf8");
const page = await readFile(new URL("../pages/social.html", import.meta.url), "utf8");
const home = await readFile(new URL("../index.html", import.meta.url), "utf8");
assert.ok(source.includes("/api/public/tiktok/videos") && source.includes("/api/public/live-session") && source.includes("/api/public/twitch/media") && source.includes("/api/public/youtube") && source.includes("/api/public/discord"), "social dashboard consumes the configured providers");
assert.ok(!source.includes("/api/public/instagram"), "Instagram profile display does not depend on an API call");
assert.match(page, /https:\/\/www\.instagram\.com\/cfs_zockt\//);
assert.match(page, /Auf Instagram folgen/);
assert.match(page, /<svg[^>]+aria-hidden="true"/);
assert.match(home, /Auf Instagram folgen/);
assert.ok(home.includes('href="/pages/social.html"'), "the home navigation links to the shared social page");
assert.ok(!page.toLowerCase().includes("<iframe") && !page.toLowerCase().includes("discord oauth"), "no static third-party player or Discord OAuth is added");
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
assert.deepEqual(JSON.parse(JSON.stringify(dashboard.normalizeSocialStatuses({ instagram: { available: false, provider_status: "NOT_CONFIGURED" } }).instagram)), { label: "Profil verfügbar", state: "available", detail: "Öffentliches cfs_zockt-Profil · keine API-Verbindung nötig." });
assert.equal(dashboard.safeInstagramProfile("https://www.instagram.com/p/ABC123/"), "");
assert.equal(dashboard.safeExternalUrl("discord", "https://discord.gg/ab"), "https://discord.gg/ab");
assert.equal(dashboard.safeExternalUrl("discord", "https://discord.gg.evil.example/ab"), "");
assert.equal(dashboard.buildSocialPlayerUrl("tiktok", video.url), "https://www.tiktok.com/player/v1/123456789012345", "TikTok embeds use its official player path");
assert.match(dashboard.buildSocialPlayerUrl("twitch", "https://www.twitch.tv/videos/1234567", "cfs-zockt-staging.onrender.com"), /^https:\/\/player\.twitch\.tv\/\?video=v1234567&parent=cfs-zockt-staging\.onrender\.com&autoplay=false$/);
assert.equal(dashboard.buildSocialPlayerUrl("twitch", "https://clips.twitch.tv/clip_01", "evil.example"), "", "untrusted embed parent domains are rejected");
assert.match(dashboard.buildSocialPlayerUrl("twitch", "https://www.twitch.tv/cfs_zockt/clip/clip_01", "cfs-zockt.de"), /^https:\/\/clips\.twitch\.tv\/embed\?/);
assert.match(dashboard.buildTwitchLivePlayerUrl("cfs-zockt.de"), /channel=cfs_zockt.*parent=cfs-zockt\.de.*autoplay=false/);
assert.match(dashboard.buildTwitchChatUrl("cfs-zockt.de"), /\/embed\/cfs_zockt\/chat\?parent=cfs-zockt\.de/);
assert.equal(dashboard.buildTwitchLivePlayerUrl("attacker.example"), "", "Twitch player rejects an untrusted parent");

assert.equal(dashboard.normalizeSocialPayloads({ tiktok: { ok: true, videos: [video] } }).length, 0, "TikTok data without an explicit public projection is not shown");
const items = dashboard.normalizeSocialPayloads({
  tiktok: { ok: true, public: true, videos: [video] },
  twitchMedia: { available: true, videos: [{ id: "1234567", url: "https://www.twitch.tv/videos/1234567", title: "VOD", published_at: "2026-12-09T12:00:00Z" }], highlights: [{ id: "1234568", url: "https://www.twitch.tv/videos/1234568", title: "Highlight", published_at: "2026-12-08T12:30:00Z" }], clips: [{ id: "clip_01", url: "https://clips.twitch.tv/clip_01", title: "Clip", created_at: "2026-12-08T12:00:00Z" }] },
  youtube: { available: true, videos: [{ id: "abcdefghijk", url: "https://www.youtube.com/watch?v=abcdefghijk", title: "Video", published_at: "2026-12-07T12:00:00Z" }] },
  instagram: { available: true, public: true, media: [{ id: "42", permalink: "https://www.instagram.com/reel/ABC123/", caption: "Reel", timestamp: "2026-12-06T12:00:00Z" }] }
});
assert.deepEqual(Array.from(items, item => item.provider), ["tiktok", "twitch", "twitch", "twitch", "youtube", "instagram"]);
assert.equal(items[0].title, video.title, "hostile-looking titles remain inert text data");
assert.equal(items[0].thumbnail_url, "https://p16-sign.tiktokcdn.com/cover.jpg");
assert.ok(items.some(item => item.kind === "Highlight" && item.id === "1234568"));
assert.equal(dashboard.normalizeSocialPayloads({ instagram: { available: true, media: [{ permalink: "https://www.instagram.com/p/ABC123/" }] } }).length, 0, "Instagram content requires explicit public projection");
assert.equal(dashboard.normalizeSocialPayloads({ youtube: { available: true, videos: [{ url: "javascript:alert(1)" }] } }).length, 0, "unsafe media URLs are excluded");
assert.equal(dashboard.normalizeSocialStatuses({ twitchLive: { live: true, status: "live", title: "On Air" } }).twitch.label, "LIVE");
assert.equal(dashboard.normalizeSocialStatuses({ twitchLive: { live: true, status: "unknown" } }).twitch.label, "Unbekannt");
assert.equal(dashboard.normalizeSocialStatuses({discord:{available:false,discord:{invite_source:"configured_public_invite",invite_url:"https://discord.gg/test-invite",online:null}}}).discord.label,"Einladungslink");
assert.notEqual(dashboard.normalizeSocialStatuses({discord:{available:false,discord:{invite_source:"configured_public_invite",invite_url:"https://evil.example/ab"}}}).discord.label,"Einladungslink");
assert.doesNotMatch(dashboard.normalizeSocialStatuses({discord:{available:true,discord:{available:true,online:null,name:"Community"}}}).discord.detail,/0 online/);
assert.ok(home.includes('href="/pages/social.html#discord-community"'));
assert.ok(page.includes('id="discord-community"'));
assert.match(source, /data-twitch-live-load/);
assert.match(source, /strict-origin-when-cross-origin/);
assert.match(source, /button\.addEventListener\("click", \(\) => toggleFrame/);
assert.doesNotMatch(source, /<iframe/i, "frames are dynamically created after an explicit click");

const domReady = [];
const selectorNodes = new Map();
class FakeElement {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null;
    this.listeners = {}; this.dataset = {}; this.attributes = {}; this.hidden = false;
    this.textContent = ""; this.className = ""; this.disabled = false;
  }
  append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node); } }
  replaceChildren(...nodes) { for (const child of this.children) child.parentElement = null; this.children = []; this.append(...nodes); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  querySelector(selector) {
    for (const child of this.children) {
      if (selector === "iframe" && child.tagName === "IFRAME") return child;
      const nested = child.querySelector(selector); if (nested) return nested;
    }
    return null;
  }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this); }
  click() { for (const callback of this.listeners.click || []) callback({ target: this }); }
}
const selectors = [
  "[data-social-feed]", "[data-social-updated]", "[data-social-thumbnails]", "[data-social-refresh]",
  "[data-provider-status=twitch]", "[data-provider-detail=twitch]",
  "[data-provider-status=tiktok]", "[data-provider-detail=tiktok]",
  "[data-provider-status=youtube]", "[data-provider-detail=youtube]",
  "[data-provider-status=instagram]", "[data-provider-detail=instagram]",
  "[data-provider-status=discord]", "[data-provider-detail=discord]",
  "[data-discord-invite]", '[data-profile-link="instagram"]',
  "[data-twitch-live-status]", "[data-twitch-live-detail]", "[data-twitch-live-player]",
  "[data-twitch-live-chat]", "[data-twitch-live-load]", "[data-twitch-chat-load]",
  ".social-menu-toggle", "#socialNav"
];
for (const selector of selectors) selectorNodes.set(selector, new FakeElement(selector.includes("load") ? "button" : "div"));
const dom = {
  querySelector(selector) { return selectorNodes.get(selector) || null; },
  querySelectorAll(selector) {
    if (selector === "[data-social-filter]") return [];
    if (selector === ".social-item") {
      const out = []; const visit = node => { if (node.className === "social-item") out.push(node); node.children.forEach(visit); };
      visit(selectorNodes.get("[data-social-feed]")); return out;
    }
    return [];
  },
  createElement(tag) { return new FakeElement(tag); },
  addEventListener(name, callback) { if (name === "DOMContentLoaded") domReady.push(callback); }
};
const requestedPaths = [];
const domSandbox = {
  URL, Date, Intl, AbortController, setTimeout, clearTimeout, document: dom,
  location: { hostname: "cfs-zockt-staging.onrender.com" },
  fetch: async path => {
    requestedPaths.push(path);
    const responses = {
      "/api/public/tiktok/videos": { ok: true, public: true, videos: [{ id: "123456789012345", url: video.url, title: "Test TikTok" }] },
      "/api/public/live-session": { ok: true, live: true, status: "live", title: "Test stream", game: "Game" },
      "/api/public/twitch/media": { ok: true, available: true, videos: [{ id: "1234567", url: "https://www.twitch.tv/videos/1234567", title: "Test VOD" }], highlights: [], clips: [] },
      "/api/public/youtube": { available: false, videos: [] },
      "/api/public/discord": { available: false, discord: { available: false } }
    };
    return { ok: true, json: async () => responses[path] };
  }
};
runInNewContext(source, domSandbox);
for (let attempt = 0; attempt < 20 && !selectorNodes.get("[data-social-feed]").children.length; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
const feed = selectorNodes.get("[data-social-feed]");
assert.ok(feed.children.length >= 2, "provider-confirmed TikTok and Twitch content renders");
assert.equal(requestedPaths.includes("/api/public/instagram"), false, "public social page does not query Instagram API");
assert.equal(selectorNodes.get('[data-profile-link="instagram"]').href, "https://www.instagram.com/cfs_zockt/");
assert.equal(feed.querySelector("iframe"), null, "no player iframe is requested before a click");
const playerButtons = [];
const collectButtons = node => { if (node.className.includes("social-player-toggle")) playerButtons.push(node); node.children.forEach(collectButtons); };
collectButtons(feed);
assert.equal(playerButtons.length, 2, "TikTok and Twitch VODs each have an explicit player action");
playerButtons.find(button => button.attributes["aria-label"].includes("TikTok")).click();
assert.equal(feed.querySelector("iframe").src, "https://www.tiktok.com/player/v1/123456789012345");
const liveButton = selectorNodes.get("[data-twitch-live-load]");
liveButton.click();
assert.match(selectorNodes.get("[data-twitch-live-player]").querySelector("iframe").src, /channel=cfs_zockt/);
const chatButton = selectorNodes.get("[data-twitch-chat-load]");
assert.equal(chatButton.hidden, false, "chat becomes available only after requesting the live player");
chatButton.click();
assert.match(selectorNodes.get("[data-twitch-live-chat]").querySelector("iframe").src, /\/chat\?parent=/);
console.log("Public social dashboard contracts PASS");

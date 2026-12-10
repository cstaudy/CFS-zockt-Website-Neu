import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeYoutubePlaylists, normalizeYoutubeVideo } from "../src/youtube-contracts.js";
import { normalizeInstagramMedia } from "../src/instagram-contracts.js";

const youtube = await readFile(new URL("../pages/youtube.html", import.meta.url), "utf8");
const instagram = await readFile(new URL("../pages/instagram.html", import.meta.url), "utf8");
const client = await readFile(new URL("../assets/js/cfs-provider-hubs.js", import.meta.url), "utf8");
const home = await readFile(new URL("../index.html", import.meta.url), "utf8");
const social = await readFile(new URL("../pages/social.html", import.meta.url), "utf8");
const creatorPages = await Promise.all(["dashboard.html","analytics.html","integrations.html","creator-suite.html","admin.html","admin-creators.html"].map(name => readFile(new URL("../pages/"+name, import.meta.url), "utf8")));
const studioPages = await Promise.all(["widget-studio.html","scene-studio.html","stream-studio.html"].map(name => readFile(new URL("../pages/"+name, import.meta.url), "utf8")));
assert.match(youtube, /data-provider-hub="youtube"/);
assert.doesNotMatch(youtube, /youtube-nocookie\.com\/embed/); // no remote player before an explicit click
assert.match(instagram, /data-provider-hub="instagram"/);
assert.match(client, /addEventListener\("click"/);
assert.match(client, /youtube-nocookie\.com\/embed/);
assert.match(client, /cache:"no-store"/);
assert.match(client, /data-hub-filter/);
assert.match(home, /pages\/youtube\.html/);
assert.match(home, /pages\/instagram\.html/);
assert.match(social, /pages\/youtube\.html/);
assert.match(social, /pages\/instagram\.html/);
for (const page of creatorPages) { assert.match(page, /pages\/youtube\.html/); assert.match(page, /pages\/instagram\.html/); }
for (const page of studioPages) assert.match(page, /pages\/analytics\.html/);
const playlists = normalizeYoutubePlaylists({items:[{id:"PL123456",snippet:{title:"Playlist"},contentDetails:{itemCount:"2"}},{id:"bad id"}]});
assert.equal(playlists.length, 1);
assert.equal(playlists[0].item_count, 2);
assert.equal(normalizeYoutubePlaylists({items:[{id:"bad id"}]}).length, 0);
const video = normalizeYoutubeVideo({id:"abc_DEF-123",snippet:{liveBroadcastContent:"upcoming"},contentDetails:{duration:"PT42S"},liveStreamingDetails:{scheduledStartTime:"2026-12-10T10:00:00Z"}});
assert.equal(video.live_status, "upcoming");
assert.equal(video.short_format, true);
assert.equal(video.concurrent_viewers, null);
const carousel = normalizeInstagramMedia({id:"123456",media_type:"CAROUSEL_ALBUM",children:{data:[{id:"1",media_type:"IMAGE",media_url:"https://cdninstagram.com/a.jpg"},{id:"2",media_type:"IMAGE",media_url:"http://evil.example/b.jpg"}]}});
assert.equal(carousel.children.length, 1);
assert.match(carousel.children[0].media_url, /^https:\/\//);
assert.match(client, /instagram\.com/);
assert.match(client, /youtube-nocookie\.com/);
console.log("Provider hubs: safe data normalization, accessible hub routes, explicit player/media loading, filters and public navigation PASS.");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

class Element {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.textContent = ""; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(name, fn) { this.events[name] = fn; }
}
const ids = Object.fromEntries(["ttReviewSection","ttReviewStatus","ttReviewProfile","ttReviewVideos",
  "ttReviewMore","ttReviewRead","ttReviewDisconnect"].map(id => [id, new Element(id)]));
const requests = [];
const data = {
  profile: { display_name: "Test", username: "test", bio_description: "<script>text</script>",
    is_verified: false, profile_deep_link: "https://www.tiktok.com/@test", avatar_url: "https://example.com/avatar.png" },
  stats: { follower_count: 0, following_count: 4, likes_count: null, video_count: 2 },
  videos: [{ title: "Test video", url: "https://www.tiktok.com/@test/video/123" }],
  pagination: { cursor: "123" }
};
const document = { getElementById: id => ids[id], createElement: tag => new Element(tag) };
const fetch = async url => {
  requests.push(url);
  return { ok: true, json: async () => url.endsWith("availability") ? { available: true } :
    url.endsWith("disconnect") ? { disconnected: true } : data };
};
const source = await readFile(new URL("../assets/js/tiktok-review.js", import.meta.url), "utf8");
runInNewContext(source, { document, fetch, URL, confirm: () => true, encodeURIComponent });
await ids.ttReviewRead.events.click();
const profile = ids.ttReviewProfile.children;
assert.equal(profile[0].tag, "img");
const list = profile.find(el => el.tag === "dl").children;
const values = list.map(el => el.textContent);
for (const value of ["Test","test","<script>text</script>","Nein","0","4","2"]) assert.ok(values.includes(value));
assert.ok(!values.includes("Likes"));
assert.equal(profile.find(el => el.tag === "a").href, "https://www.tiktok.com/@test");
assert.equal(ids.ttReviewVideos.children.length, 1);
await ids.ttReviewMore.events.click();
assert.ok(requests.some(url => url.includes("?cursor=123")));
assert.equal(ids.ttReviewVideos.children.length, 2);
data.profile.profile_deep_link = "javascript:alert(1)";
data.profile.avatar_url = "http://example.com/avatar.png";
await ids.ttReviewRead.events.click();
assert.ok(!ids.ttReviewProfile.children.some(el => el.tag === "a" || el.tag === "img"));
await ids.ttReviewDisconnect.events.click();
assert.equal(ids.ttReviewProfile.children.length, 0);
assert.equal(ids.ttReviewVideos.children.length, 0);
console.log("TikTok review UI checks passed");

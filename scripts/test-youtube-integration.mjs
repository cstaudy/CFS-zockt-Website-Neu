import assert from "node:assert/strict";
import {dedupeYoutubeVideos,normalizeYoutubeChannel,normalizeYoutubeThumbnail,parseYoutubeDuration,youtubeVideoUrl} from "../src/youtube-contracts.js";
import {clearYoutubePublicCache,publicYoutube} from "../src/youtube-public.js";
import {readFile} from "node:fs/promises";

assert.equal(parseYoutubeDuration("PT1H2M3S"),3723);
assert.equal(parseYoutubeDuration("invalid"),null);
assert.equal(youtubeVideoUrl("abc_DEF-123"),"https://www.youtube.com/watch?v=abc_DEF-123");
assert.equal(youtubeVideoUrl("bad id"),"");
assert.match(normalizeYoutubeThumbnail("https://i.ytimg.com/vi/abc/maxresdefault.jpg"),/^https:/);
assert.equal(normalizeYoutubeThumbnail("http://evil.example/image.jpg"),"");
const channel=normalizeYoutubeChannel({items:[{id:"UC1234567890123456789012",snippet:{title:"CFS Zockt",thumbnails:{high:{url:"https://yt3.ggpht.com/avatar"}}},contentDetails:{relatedPlaylists:{uploads:"PL1234567890123456789012"}},statistics:{subscriberCount:"120",videoCount:"4"}}]});
assert.equal(channel.title,"CFS Zockt");
assert.equal(channel.subscriber_count,120);
assert.equal(channel.uploads_playlist_id,"PL1234567890123456789012");
const duplicateItems=[{id:{videoId:"abc_DEF-123"},snippet:{title:"Neu",publishedAt:"2026-11-30T10:00:00Z",thumbnails:{high:{url:"https://i.ytimg.com/vi/abc/maxresdefault.jpg"}}},contentDetails:{duration:"PT30S"},statistics:{viewCount:"12"}},{id:{videoId:"abc_DEF-123"},snippet:{title:"Duplikat"}}];
assert.equal(dedupeYoutubeVideos(duplicateItems).length,1);
assert.equal(dedupeYoutubeVideos(duplicateItems)[0].duration_seconds,30);
assert.equal(dedupeYoutubeVideos(duplicateItems)[0].like_count,null);

const oldEnv={...process.env};
const originalFetch=globalThis.fetch;
let calls=0;
process.env.YOUTUBE_API_KEY="synthetic-key";
process.env.YOUTUBE_PUBLIC_CHANNEL_ID="UC1234567890123456789012";
delete process.env.YOUTUBE_PUBLIC_CHANNEL_HANDLE;
globalThis.fetch=async url=>{
  calls+=1;
  const value=String(url);
  if(value.includes("/channels?"))return new Response(JSON.stringify({items:[{id:"UC1234567890123456789012",snippet:{title:"CFS Zockt",thumbnails:{}},contentDetails:{relatedPlaylists:{uploads:"PL1234567890123456789012"}},statistics:{subscriberCount:""}}]}),{status:200});
  if(value.includes("/playlistItems?"))return new Response(JSON.stringify({items:[{contentDetails:{videoId:"abc_DEF-123"}}],nextPageToken:"next"}),{status:200});
  if(value.includes("/videos?"))return new Response(JSON.stringify({items:duplicateItems}),{status:200});
  return new Response(JSON.stringify({error:{code:404}}),{status:404});
};
clearYoutubePublicCache();
const result=await publicYoutube();
assert.equal(result.available,true);
assert.equal(result.channel.subscriber_count,null);
assert.equal(result.videos.length,1);
assert.equal(result.pagination.next_page_token,"next");
assert.equal(result.live.status,"unknown");
assert.equal(JSON.stringify(result).includes("synthetic-key"),false);
assert.equal(calls,3);
Object.assign(process.env,oldEnv);
for(const key of ["YOUTUBE_API_KEY","YOUTUBE_PUBLIC_CHANNEL_ID","YOUTUBE_PUBLIC_CHANNEL_HANDLE"]){if(!(key in oldEnv))delete process.env[key]}
globalThis.fetch=originalFetch;
clearYoutubePublicCache();

const server=await readFile(new URL("../server.js",import.meta.url),"utf8");
assert.match(server,/url\.pathname === "\/api\/public\/youtube"/);
const homepage=await readFile(new URL("../index.html",import.meta.url),"utf8");
assert.match(homepage,/cfs-home-youtube\.js/);
assert.match(homepage,/id="refYoutubeVideos"/);
console.log("YouTube public read model: official channel/uploads/videos projection, safe links, quota-bounded cache and neutral fallback passed.");

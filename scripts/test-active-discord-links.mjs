import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const pages = new URL("../pages/", import.meta.url);
const names = (await readdir(pages)).filter(name => name.endsWith(".html"));
let activeInviteCount = 0;
for (const name of names) {
  const html = await readFile(new URL(name, pages), "utf8");
  assert.equal(html.includes("https://discord.gg/3bfAkcJTp"), false, `${name} retains a stale Discord invite`);
  const inviteLinks = [...html.matchAll(/href=["'](https:\/\/(?:discord\.gg|discord\.com\/invite)\/[^"']+)["']/gi)].map(match => match[1]);
  for (const link of inviteLinks) {
    assert.equal(link, "https://discord.gg/TGShNfB78", `${name} contains a non-approved Discord invite`);
    activeInviteCount += 1;
  }
}
assert(activeInviteCount > 0, "The active public website should retain the approved community invite");
console.log(`Active Discord links: ${activeInviteCount} approved invite(s); stale invite absent from ${names.length} page files.`);

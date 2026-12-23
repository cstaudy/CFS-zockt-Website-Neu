import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

class Element {
  constructor() { this.children = []; this.events = {}; this.textContent = ""; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(name, callback) { this.events[name] = callback; }
}
const elements = Object.fromEntries(["contentDraftList", "contentDraftMessage", "contentDraftRefresh"].map(id => [id, new Element()]));
let ready, archived = false, reject = false, confirm = true;
const calls = [];
const document = { getElementById: id => elements[id], createElement: () => new Element(), addEventListener: (_, fn) => { ready = fn; } };
const CFS = { requireAuth: async () => true, json: async (url, options) => {
  calls.push({ url, options });
  if (options?.method === "POST") {
    if (reject) throw new Error("PUBLISHER_DRAFT_VERSION_CONFLICT");
    assert.equal(JSON.parse(options.body).expected_version, 4);
    archived = true;
    return { ok: true };
  }
  return { drafts: archived ? [] : [{ id: "synthetic-id", version: 4, draft: { title: "Synthetic" }, targets: [{ target: "youtube", state: "blocked" }] }] };
} };
runInNewContext(readFileSync(new URL("../assets/js/content-drafts.js", import.meta.url), "utf8"), { document, CFS, window: { confirm: () => confirm }, encodeURIComponent });
await ready();
assert.equal(elements.contentDraftList.children.length, 1);
let button = elements.contentDraftList.children[0].children[1];
confirm = false;
await button.events.click();
assert.equal(calls.length, 1);
confirm = true; reject = true;
await button.events.click();
assert.match(elements.contentDraftMessage.textContent, /neu laden/);
assert.equal(archived, false);
reject = false;
await button.events.click();
assert.equal(archived, true);
assert.equal(elements.contentDraftList.children.length, 0);
assert(calls.every(call => call.url.startsWith("/api/creator/publisher/drafts")));
console.log("Content drafts UI: account endpoint, confirmation, version conflict and archive passed.");

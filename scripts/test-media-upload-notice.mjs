import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../assets/js/media-upload-status.js", import.meta.url), "utf8");
const pages = [
  "audio-studio.html",
  "cut-studio.html",
  "media-converter.html",
  "shop-admin.html",
  "stream-maker.html",
  "stream-studio.html",
  "universal-builder.html",
  "website-studio.html",
  "widget-studio.html"
];

class Element {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.hidden = false;
    this.textContent = "";
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...nodes) { this.children.push(...nodes); }
  insertBefore(node) { this.children.unshift(node); }
  remove() { this.removed = true; }
}

async function run(payload, { ok = true, reject = false } = {}) {
  const main = new Element("main");
  const doc = {
    querySelector(selector) {
      if (selector === "main") return main;
      return selector === "[data-cfs-media-upload-status]" ? main.children.find(node => node.dataset.cfsMediaUploadStatus !== undefined) || null : null;
    },
    createElement(tag) { return new Element(tag); }
  };
  runInNewContext(source, {
    globalThis: { document: doc, fetch: () => reject ? Promise.reject(new Error("offline")) : Promise.resolve({ ok, json: async () => payload }) },
    Promise,
    module: undefined
  });
  await new Promise(resolve => setImmediate(resolve));
  return main.children.find(node => node.dataset.cfsMediaUploadStatus !== undefined);
}

for (const file of pages) {
  const html = await readFile(new URL(`../pages/${file}`, import.meta.url), "utf8");
  assert.match(html, /\/assets\/css\/media-upload-status\.css\?v=rc1/ , `${file} loads the shared notice styles`);
  assert.match(html, /\/assets\/js\/media-upload-status\.js\?v=rc1/ , `${file} loads the shared status reader`);
}

const disabled = await run({ integrations: { storage: { uploadsEnabled: false } } });
assert.equal(disabled.hidden, false);
assert.equal(disabled.dataset.state, "disabled");
assert.equal(disabled.children[0].textContent, "Medienuploads sind derzeit deaktiviert.");
assert.match(disabled.children[1].textContent, /Lokale Dateiauswahl und Vorschau bleiben möglich/);
assert.equal(disabled.attributes.role, "status");

const enabled = await run({ integrations: { storage: { uploadsEnabled: true } } });
assert.equal(enabled.removed, true, "no warning is shown when the server confirms uploads are enabled");

const unknown = await run({ integrations: { storage: {} } });
assert.equal(unknown.hidden, false);
assert.equal(unknown.dataset.state, "unknown");
const unavailable = await run(null, { reject: true });
assert.equal(unavailable.dataset.state, "unknown", "network failure never presents a false success state");

console.log(`Media upload notice: server-disabled, server-enabled, and unknown states verified across ${pages.length} upload-capable pages.`);

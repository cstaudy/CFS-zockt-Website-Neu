import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { setTimeout as delay } from "node:timers/promises";
import { mediaUploadStatusPayload } from "../src/media-upload-status.js";

const source = await readFile(new URL("../assets/js/media-upload-status.js", import.meta.url), "utf8");
const serverSource = await readFile(new URL("../server.js", import.meta.url), "utf8");
const pages = [
  "audio-studio.html", "cut-studio.html", "media-converter.html", "shop-admin.html",
  "stream-maker.html", "stream-studio.html", "universal-builder.html", "website-studio.html", "widget-studio.html"
];

class Element {
  constructor(tagName) { this.tagName = tagName; this.children = []; this.dataset = {}; this.attributes = {}; this.hidden = false; this.textContent = ""; }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...nodes) { this.children.push(...nodes); }
  insertBefore(node) { this.children.unshift(node); }
  remove() { this.removed = true; }
}

async function run(fetcher) {
  const main = new Element("main");
  const doc = {
    querySelector(selector) {
      if (selector === "main") return main;
      return selector === "[data-cfs-media-upload-status]" ? main.children.find(node => node.dataset.cfsMediaUploadStatus !== undefined) || null : null;
    },
    createElement(tag) { return new Element(tag); }
  };
  const sandbox = { module: { exports: {} }, Promise, AbortController, setTimeout, clearTimeout };
  runInNewContext(source, sandbox);
  sandbox.module.exports.init(doc, fetcher);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  return main.children.find(node => node.dataset.cfsMediaUploadStatus !== undefined);
}

for (const file of pages) {
  const html = await readFile(new URL(`../pages/${file}`, import.meta.url), "utf8");
  assert.match(html, /media-upload-status\.css\?v=rc2/, `${file} loads the current shared notice CSS`);
  assert.match(html, /media-upload-status\.js\?v=rc2/, `${file} loads the current shared status script`);
}

assert.match(serverSource, /if \(url\.pathname === "\/api\/integrations\/status"[\s\S]{0,280}currentAccount\(req\)[\s\S]{0,130}AUTHENTICATION_REQUIRED/,
  "backend upload status must require an account session");
assert.match(serverSource, /mediaUploadStatusPayload\(mediaUploadsEnabled\)/,
  "backend response must use the exact tested status payload builder");
for (const forbidden of ["session_secret", "persistent_upload_path", "twitch:", "paypal:", "provider:"]) {
  assert.doesNotMatch(serverSource.slice(serverSource.indexOf('url.pathname === "/api/integrations/status"'), serverSource.indexOf('url.pathname === "/api/creator/integration-capabilities"')), new RegExp(forbidden),
    `status route must not expose ${forbidden}`);
}

let requestOptions;
const actualDisabledPayload = mediaUploadStatusPayload(false);
const actualEnabledPayload = mediaUploadStatusPayload(true);
assert.deepEqual(actualDisabledPayload, { ok: true, integrations: { storage: { uploadsEnabled: false } } });
assert.deepEqual(actualEnabledPayload, { ok: true, integrations: { storage: { uploadsEnabled: true } } });
assert.throws(() => mediaUploadStatusPayload(undefined), /UPLOAD_STATUS_MUST_BE_BOOLEAN/);
const disabled = await run(async (url, options) => {
  requestOptions = { url, ...options };
  return { ok: true, status: 200, json: async () => actualDisabledPayload };
});
assert.equal(requestOptions.url, "/api/integrations/status", "the UI must query the real status route");
assert.equal(requestOptions.credentials, "same-origin");
assert.equal(requestOptions.cache, "no-store");
assert.ok(requestOptions.signal instanceof AbortSignal, "status request is bounded by an abort timeout");
assert.equal(disabled.dataset.state, "disabled");
assert.match(disabled.children[1].textContent, /speichern aber nichts in der Mediathek/);

const enabled = await run(async () => ({ ok: true, status: 200, json: async () => actualEnabledPayload }));
assert.equal(enabled.removed, true, "enabled uploads hide the notice");

for (const response of [
  { ok: true, status: 200, json: async () => ({ ok: true, integrations: { storage: {} } }) },
  { ok: true, status: 200, json: async () => ({ integrations: { storage: { uploadsEnabled: true } } }) },
  { ok: true, status: 200, json: async () => ({ ok: false, integrations: { storage: { uploadsEnabled: true } } }) },
  { ok: false, status: 401 }, { ok: false, status: 403 }, { ok: false, status: 500 },
  { ok: true, status: 200, json: async () => { throw new Error("invalid_json"); } }
]) {
  const notice = await run(async () => response);
  assert.equal(notice.dataset.state, "unknown", `status ${response.status} or malformed payload must fail closed`);
  assert.equal(notice.removed, undefined, "unknown status must not claim uploads are enabled");
}
const unauthorized = await run(async () => ({ ok: false, status: 401 }));
assert.match(unauthorized.children[0].textContent, /erneut an/);
const forbidden = await run(async () => ({ ok: false, status: 403 }));
assert.match(forbidden.children[0].textContent, /erneut an/);
const offline = await run(async () => { throw new Error("offline"); });
assert.equal(offline.dataset.state, "unknown", "network failure must fail closed");

const port = await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once("error", reject);
  listener.listen(0, "127.0.0.1", () => {
    const selected = listener.address().port;
    listener.close(error => error ? reject(error) : resolve(selected));
  });
});
const childEnv = {
  PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP,
  NODE_ENV: "production", CFS_RELEASE_MODE: "yes", HOST: "127.0.0.1", PORT: String(port)
};
const child = spawn(process.execPath, ["server.js"], { cwd: new URL("../", import.meta.url), env: childEnv, stdio: "ignore", windowsHide: true });
try {
  let actualStatus = null;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      actualStatus = await fetch(`http://127.0.0.1:${port}/api/integrations/status`, { signal: AbortSignal.timeout(1000) });
      break;
    } catch { await delay(100); }
  }
  assert.ok(actualStatus, "isolated local app must start for the backend route check");
  assert.equal(actualStatus.status, 401, "actual backend route rejects anonymous requests");
  assert.deepEqual(await actualStatus.json(), { error: "AUTHENTICATION_REQUIRED" });
  const health = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1000) });
  assert.equal(health.status, 200, "public health remains available without exposing integration status");
} finally {
  child.kill("SIGTERM");
}

console.log(`Media status regression PASS: authenticated backend gate, actual anonymous HTTP 401, safe payload contract, disabled/enabled/unknown, 401/403/500, malformed JSON, offline, timeout options, and all ${pages.length} pages.`);

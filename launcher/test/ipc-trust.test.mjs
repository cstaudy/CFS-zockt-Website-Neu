import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { trustedRendererEvent } = require("../src/ipc-trust.js");
const TRUSTED_URL = "file:///C:/cfs-zockt/launcher/renderer/index.html";

function fixture({
  sender = {},
  senderFrame,
  mainFrame,
  url = TRUSTED_URL,
  frameDestroyed = false,
  senderDestroyed = false
} = {}) {
  const frame = senderFrame === undefined ? {
    url,
    isDestroyed: () => frameDestroyed
  } : senderFrame;
  const webContents = sender;
  if (!Object.prototype.hasOwnProperty.call(webContents, "isDestroyed")) webContents.isDestroyed = () => senderDestroyed;
  if (!Object.prototype.hasOwnProperty.call(webContents, "mainFrame")) webContents.mainFrame = mainFrame || frame;
  return { event: { sender: webContents, senderFrame: frame }, webContents, frame };
}

test("accepts a real WebFrameMain-shaped main frame with string url", () => {
  const value = fixture();
  assert.equal(trustedRendererEvent(value.event, value.webContents, TRUSTED_URL), true);
});

test("rejects frame.url as a function instead of the Electron string property", () => {
  const value = fixture({ senderFrame: { url: () => TRUSTED_URL, isDestroyed: () => false } });
  value.webContents.mainFrame = value.senderFrame;
  assert.equal(trustedRendererEvent(value.event, value.webContents, TRUSTED_URL), false);
});

test("rejects a different WebContents sender", () => {
  const value = fixture();
  assert.equal(trustedRendererEvent({ ...value.event, sender: {} }, value.webContents, TRUSTED_URL), false);
});

test("rejects a child frame even when its URL is trusted", () => {
  const value = fixture({ mainFrame: { url: TRUSTED_URL, isDestroyed: () => false } });
  assert.notEqual(value.event.senderFrame, value.webContents.mainFrame);
  assert.equal(trustedRendererEvent(value.event, value.webContents, TRUSTED_URL), false);
});

test("rejects wrong URLs, missing frames and destroyed objects", () => {
  const wrongUrl = fixture({ url: "file:///C:/untrusted.html" });
  const missingFrame = fixture({ senderFrame: null });
  const destroyedFrame = fixture({ frameDestroyed: true });
  const destroyedSender = fixture({ senderDestroyed: true });
  assert.equal(trustedRendererEvent(wrongUrl.event, wrongUrl.webContents, TRUSTED_URL), false);
  assert.equal(trustedRendererEvent(missingFrame.event, missingFrame.webContents, TRUSTED_URL), false);
  assert.equal(trustedRendererEvent(destroyedFrame.event, destroyedFrame.webContents, TRUSTED_URL), false);
  assert.equal(trustedRendererEvent(destroyedSender.event, destroyedSender.webContents, TRUSTED_URL), false);
});

test("fails closed when frame accessors throw or mainFrame is absent", () => {
  const throwingFrame = { isDestroyed: () => { throw new Error("destroyed"); } };
  const throwing = fixture({ senderFrame: throwingFrame });
  const absentMainFrame = fixture();
  delete absentMainFrame.webContents.mainFrame;
  assert.equal(trustedRendererEvent(throwing.event, throwing.webContents, TRUSTED_URL), false);
  assert.equal(trustedRendererEvent(absentMainFrame.event, absentMainFrame.webContents, TRUSTED_URL), false);
});

console.log("IPC trust contract: real WebFrameMain string URL, main-frame identity and fail-closed sender checks passed.");

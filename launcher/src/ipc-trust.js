"use strict";

function trustedRendererEvent(event, trustedWebContents, trustedRendererUrl) {
  try {
    if (!event || !trustedWebContents || event.sender !== trustedWebContents) return false;
    const sender = event.sender;
    if (typeof sender.isDestroyed !== "function" || sender.isDestroyed()) return false;
    if (typeof trustedRendererUrl !== "string" || trustedRendererUrl.length === 0) return false;

    const frame = event.senderFrame;
    const mainFrame = sender.mainFrame;
    if (!frame || !mainFrame || frame !== mainFrame) return false;
    if (typeof frame.isDestroyed !== "function" || frame.isDestroyed()) return false;
    return typeof frame.url === "string" && frame.url === trustedRendererUrl;
  } catch {
    return false;
  }
}

module.exports = { trustedRendererEvent };

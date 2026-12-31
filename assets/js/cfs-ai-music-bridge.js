const CHANNEL_NAME = "cfs-ai-local-music-v1";
const PLAYER_URL = "/pages/music-player.html";
const ALLOWED_ACTIONS = new Set(["play", "pause", "stop", "resume", "next", "previous", "set_volume", "shuffle", "repeat", "open_playlist"]);

export function dispatchCfsAiMusicCommand(command, { timeoutMs = 1800 } = {}) {
  if (!command || command.type !== "music" || !ALLOWED_ACTIONS.has(command.action)) {
    return Promise.resolve({ ok: false, reason: "invalid_command" });
  }
  if (command.action === "set_volume" && (!Number.isInteger(command.value) || command.value < 0 || command.value > 100)) {
    return Promise.resolve({ ok: false, reason: "invalid_volume" });
  }
  if (typeof BroadcastChannel !== "function") return Promise.resolve({ ok: false, reason: "unsupported" });

  const channel = new BroadcastChannel(CHANNEL_NAME);
  const id = crypto.randomUUID();
  let finished = false;
  return new Promise(resolve => {
    const timer = setTimeout(() => finish({ ok: false, reason: "player_not_open" }), timeoutMs);
    function finish(result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      channel.close();
      resolve(result);
    }
    channel.addEventListener("message", event => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "ready") {
        channel.postMessage({ type: "command", id, action: command.action, value: command.value });
      } else if (data.type === "ack" && data.id === id) {
        finish({ ok: data.ok === true, reason: typeof data.reason === "string" ? data.reason : "unknown" });
      }
    });
    // Existing player windows answer immediately. New ones are opened only by the explicit button.
    channel.postMessage({ type: "probe" });
  });
}

export const cfsAiMusicPlayerUrl = PLAYER_URL;

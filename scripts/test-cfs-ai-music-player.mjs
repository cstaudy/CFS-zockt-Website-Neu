import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dispatchCfsAiMusicCommand } from "../assets/js/cfs-ai-music-bridge.js";

const html = await readFile(new URL("../pages/music-player.html", import.meta.url), "utf8");
const player = await readFile(new URL("../assets/js/cfs-music-player.js", import.meta.url), "utf8");
const bridge = await readFile(new URL("../assets/js/cfs-ai-music-bridge.js", import.meta.url), "utf8");
const guide = await readFile(new URL("../assets/js/cfs-ui-v18.js", import.meta.url), "utf8");

assert.match(html, /type="file"[^>]+accept="audio\/\*[^"]*"[^>]+multiple/u,
  "Player must accept explicit user-selected audio files");
assert.match(html, /id="playPause"/u);
assert.match(html, /id="stopTrack"/u);
assert.match(html, /id="nextTrack"/u);
assert.match(html, /id="previousTrack"/u);
assert.match(html, /id="volumeControl"/u);
assert.match(html, /id="shuffleToggle"/u);
assert.match(html, /id="repeatToggle"/u);
assert.match(html, /id="savePlaylistForm"/u);
assert.match(html, /data-cfs-guide="off"/u, "Separate player window should not inject another Guide");
assert.doesNotMatch(player, /fetch\s*\(/u, "Local player must not upload selected media");
assert.match(player, /indexedDB\.open\(DB_NAME/u, "Playlists must use browser-local storage");
assert.match(player, /MAX_PLAYLIST_BYTES = 100 \* 1024 \* 1024/u);
assert.match(bridge, /ALLOWED_ACTIONS/u, "Bridge actions must be allowlisted");
assert.match(guide, /cfs-ai-music-bridge\.js\?v=20261227-MUSIC1/u);
assert.match(guide, /window\.open\("\/pages\/music-player\.html"/u);

const originalChannel = globalThis.BroadcastChannel;
class TestChannel {
  static channels = new Set();
  constructor(name) { this.name = name; this.listeners = new Set(); TestChannel.channels.add(this); }
  addEventListener(type, handler) { if (type === "message") this.listeners.add(handler); }
  postMessage(data) {
    for (const target of TestChannel.channels) {
      if (target !== this && target.name === this.name) {
        queueMicrotask(() => { for (const handler of target.listeners) handler({ data }); });
      }
    }
  }
  close() { TestChannel.channels.delete(this); }
}
globalThis.BroadcastChannel = TestChannel;
try {
  const playerChannel = new TestChannel("cfs-ai-local-music-v1");
  const received = [];
  playerChannel.addEventListener("message", event => {
    if (event.data?.type === "probe") playerChannel.postMessage({ type: "ready" });
    if (event.data?.type === "command") {
      received.push(event.data);
      playerChannel.postMessage({ type: "ack", id: event.data.id, ok: true, reason: "applied" });
    }
  });
  const result = await dispatchCfsAiMusicCommand({ type: "music", action: "set_volume", value: 30 });
  assert.equal(result.ok, true);
  assert.equal(received[0].action, "set_volume");
  assert.equal(received[0].value, 30);
  assert.deepEqual(await dispatchCfsAiMusicCommand({ type: "music", action: "execute_code" }),
    { ok: false, reason: "invalid_command" });
  assert.deepEqual(await dispatchCfsAiMusicCommand({ type: "music", action: "set_volume", value: 101 }),
    { ok: false, reason: "invalid_volume" });
  playerChannel.close();
} finally {
  if (originalChannel === undefined) delete globalThis.BroadcastChannel;
  else globalThis.BroadcastChannel = originalChannel;
}

console.log("CFS AI music player: local-file boundary, queue controls, playlist storage and command bridge passed.");

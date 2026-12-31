import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(new URL("../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const file = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (file !== root && !file.startsWith(`${root}${sep}`)) throw new Error("PATH_REJECTED");
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const port = server.address().port;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/pages/music-feedback.html`);
  const pcm = Buffer.alloc(8000);
  const wav = Buffer.alloc(44 + pcm.length);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + pcm.length, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(pcm.length, 40); pcm.copy(wav, 44);
  await page.locator("#mfFiles").setInputFiles({ name: "synthetic-test.wav", mimeType: "audio/wav", buffer: wav });
  await page.waitForFunction(() => document.querySelector("#mfAudio")?.readyState >= 1, null, { timeout: 5000 });
  await page.locator("#mfNote").fill("Check the intro transition");
  await page.locator("#mfAddNote").click();
  assert.match(await page.locator("#mfNotes").innerText(), /Check the intro transition/);
  await page.locator("#mfSave").click();
  await page.waitForFunction(() => document.querySelector("#mfSaved")?.options.length === 2);
  await page.reload();
  await page.locator("#mfSaved option:nth-child(2)").waitFor({ state: "attached" });
  await page.locator("#mfSaved").selectOption({ index: 1 });
  await page.locator("#mfOpen").click();
  await page.locator("#mfTracks").getByRole("button", { name: /synthetic-test\.wav/ }).waitFor();
  assert.match(await page.locator("#mfTracks").innerText(), /synthetic-test\.wav/);
  assert.match(await page.locator("#mfNotes").innerText(), /Check the intro transition/);
  await page.locator("#mfRunCommand").click();
  await page.locator("#mfCommand").fill("Musik pausieren");
  await page.locator("#mfRunCommand").click();
  assert.match(await page.locator("#mfCommandStatus").innerText(), /ausgeführt/);
  const bridgeResult = await page.evaluate(async () => {
    const bridge = await import("/assets/js/cfs-ai-music-bridge.js");
    return bridge.dispatchCfsAiMusicCommand({ type: "music", action: "pause" }, { timeoutMs: 800 });
  });
  assert.equal(bridgeResult.ok, true, "The selectively integrated CFS-AI music bridge must reach the local player through the allowlisted channel.");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#mfExport").click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), "cfs_zockt-music-feedback-notes.json");
  assert.deepEqual(errors, [], `Browser errors: ${errors.join(" | ")}`);
  console.log("Music Feedback Studio local browser acceptance: synthetic audio, timestamped note, IndexedDB save/reopen, command bridge and notes export PASS.");
  await context.close();
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

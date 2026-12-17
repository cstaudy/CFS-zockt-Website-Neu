import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { receiveRawToTemp } from "../src/request-raw.js";

const source = Buffer.from("streamed synthetic upload body");
const request = Readable.from([source.subarray(0, 7), source.subarray(7)]);
request.headers = {};
const received = await receiveRawToTemp(request, 1024);
try {
  assert.equal(received.size, source.length);
  assert.equal(received.sha256, createHash("sha256").update(source).digest("hex"));
  assert.deepEqual(received.prefix, source);
  assert.deepEqual(await readFile(received.path), source);
} finally {
  const path = received.path;
  await received.cleanup();
  await assert.rejects(access(path));
}

const largeChunk = Buffer.alloc(1024 * 1024, 0x41);
const largeChunkRequest = Readable.from([largeChunk]);
largeChunkRequest.headers = {};
const largeChunkReceived = await receiveRawToTemp(largeChunkRequest, 2 * 1024 * 1024);
try {
  assert.equal(largeChunkReceived.prefix.length, 64 * 1024);
  assert.notEqual(largeChunkReceived.prefix.buffer, largeChunk.buffer,
    "the signature prefix must not retain an entire large network chunk");
  assert.equal((await stat(largeChunkReceived.path)).size, largeChunk.length,
    "streamed bytes are stored on disk, not accumulated in the prefix");
} finally {
  await largeChunkReceived.cleanup();
}

const profileSize = 16 * 1024 * 1024;
const profileChunk = Buffer.alloc(64 * 1024, 0x33);
const profileHash = createHash("sha256");
async function* profileBody() {
  for (let index = 0; index < profileSize / profileChunk.length; index++) {
    profileHash.update(profileChunk);
    yield profileChunk;
    await new Promise(resolve => setImmediate(resolve));
  }
}
const profileRequest = Readable.from(profileBody());
profileRequest.headers = {};
const rssBefore = process.memoryUsage().rss;
let peakRss = rssBefore;
const rssSampler = setInterval(() => { peakRss = Math.max(peakRss, process.memoryUsage().rss); }, 2);
const profile = await receiveRawToTemp(profileRequest, profileSize);
clearInterval(rssSampler);
try {
  assert.equal(profile.size, profileSize, "the existing 16 MiB request cap accepts an exact-size streamed body");
  assert.equal(profile.sha256, profileHash.digest("hex"));
  assert.equal(profile.prefix.length, 64 * 1024, "signature sampling remains bounded to 64 KiB");
} finally {
  await profile.cleanup();
}

const oversized = Readable.from([Buffer.alloc(5)]);
oversized.headers = {};
await assert.rejects(receiveRawToTemp(oversized, 4), { status: 413, message: "PAYLOAD_TOO_LARGE" });

for (const profileMiB of [64, 256, 512]) {
  const declaredProfile = Readable.from([]);
  declaredProfile.headers = { "content-length": String(profileMiB * 1024 * 1024) };
  await assert.rejects(receiveRawToTemp(declaredProfile), { status: 413, message: "PAYLOAD_TOO_LARGE" });
}

async function* interruptedBody() {
  yield Buffer.from("partial");
  throw new Error("synthetic client disconnect");
}
const interrupted = Readable.from(interruptedBody());
interrupted.headers = {};
await assert.rejects(receiveRawToTemp(interrupted, 1024), /synthetic client disconnect/);

const declaredLarge = Readable.from([]);
declaredLarge.headers = { "content-length": "2048" };
await assert.rejects(receiveRawToTemp(declaredLarge, 1024), { status: 413, message: "PAYLOAD_TOO_LARGE" });

console.log(`Streaming HTTP ingress: chunked body, incremental digest, exact 16 MiB cap, size rejection, client interruption and temporary-file cleanup passed; sampled RSS peak=${peakRss} bytes (delta=${peakRss-rssBefore} bytes).`);


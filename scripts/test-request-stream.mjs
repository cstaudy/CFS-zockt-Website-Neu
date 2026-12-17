import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { cleanupStaleUploadTempDirs, getStreamUploadQueueState, receiveRawToTemp } from "../src/request-raw.js";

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

function heldRequest(gate) {
  const req = Readable.from((async function* () {
    await gate;
    yield Buffer.from("held body");
  })());
  req.headers = {};
  return req;
}
let releaseHeld;
const heldGate = new Promise(resolve => { releaseHeld = resolve; });
const heldA = receiveRawToTemp(heldRequest(heldGate));
const heldB = receiveRawToTemp(heldRequest(heldGate));
await new Promise(resolve => setImmediate(resolve));
assert.deepEqual(getStreamUploadQueueState(), { active: 2, queued: 0 });
const timedQueueReq = Readable.from([]);
timedQueueReq.headers = {};
await assert.rejects(receiveRawToTemp(timedQueueReq, 1024, { queueTimeoutMs: 15 }),
  { status: 429, message: "UPLOAD_QUEUE_TIMEOUT" });
assert.deepEqual(getStreamUploadQueueState(), { active: 2, queued: 0 }, "timed-out waiter leaves no queue entry");
releaseHeld();
const [heldResultA, heldResultB] = await Promise.all([heldA, heldB]);
await Promise.all([heldResultA.cleanup(), heldResultB.cleanup()]);
assert.deepEqual(getStreamUploadQueueState(), { active: 0, queued: 0 }, "active upload slots are released after cleanup");

let releaseForAbort;
const abortGate = new Promise(resolve => { releaseForAbort = resolve; });
const activeForAbort = receiveRawToTemp(heldRequest(abortGate));
const otherActive = receiveRawToTemp(heldRequest(abortGate));
await new Promise(resolve => setImmediate(resolve));
const queuedAbortReq = Readable.from([]);
queuedAbortReq.headers = {};
queuedAbortReq.complete = false;
const queuedAbort = receiveRawToTemp(queuedAbortReq, 1024, { queueTimeoutMs: 1_000 });
queuedAbortReq.destroy();
await assert.rejects(queuedAbort, { status: 499, message: "UPLOAD_CLIENT_ABORTED" });
assert.deepEqual(getStreamUploadQueueState(), { active: 2, queued: 0 }, "disconnected queued request releases its wait state");
releaseForAbort();
const [abortResultA, abortResultB] = await Promise.all([activeForAbort, otherActive]);
await Promise.all([abortResultA.cleanup(), abortResultB.cleanup()]);

const slowReq = Readable.from((async function* () {
  await new Promise(resolve => setTimeout(resolve, 40));
  yield Buffer.from("late");
})());
slowReq.headers = {};
await assert.rejects(receiveRawToTemp(slowReq, 1024, { uploadTimeoutMs: 10 }),
  { status: 408, message: "UPLOAD_TIMEOUT" });
assert.deepEqual(getStreamUploadQueueState(), { active: 0, queued: 0 }, "timed-out stream releases its reservation");

const staleDir = await mkdtemp(join(tmpdir(), "cfs-upload-cleanup-test-"));
try {
  await writeFile(join(staleDir, ".cfs-zockt-owner"), "cfs-zockt-website3\n", { flag: "wx" });
  const old = new Date(Date.now() - 2 * 60 * 60_000);
  await utimes(staleDir, old, old);
  assert(await cleanupStaleUploadTempDirs() >= 1, "stale app-owned directory is removed");
  await assert.rejects(access(staleDir));
} finally { await rm(staleDir, { recursive: true, force: true }); }

console.log(`Streaming HTTP ingress: chunked body, incremental digest, exact 16 MiB cap, size rejection, client interruption, queue timeout/cancellation, upload deadline, stale-temp cleanup and slot release passed; sampled RSS peak=${peakRss} bytes (delta=${peakRss-rssBefore} bytes).`);

import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

// Buffered binary request bodies are subject to the SAME limit with and
// without Content-Length. Counting only after Buffer.concat would allow a
// chunked client to allocate substantially more memory before rejection.
export const maxBufferedUploadBytes = 16 * 1024 * 1024;
const maxConcurrentStreamUploads = 2;
const maxQueuedStreamUploads = 8;
export const maxStreamUploadWaitMs = 15_000;
export const maxStreamUploadDurationMs = 5 * 60_000;
const staleUploadDirectoryAgeMs = 60 * 60_000;
let activeStreamUploads = 0;
const streamUploadQueue = [];

function uploadError(message, status) {
  return Object.assign(new Error(message), { status });
}

function removeQueuedEntry(entry, error) {
  if (entry.settled) return;
  entry.settled = true;
  const index = streamUploadQueue.indexOf(entry);
  if (index >= 0) streamUploadQueue.splice(index, 1);
  clearTimeout(entry.timer);
  entry.req.removeListener("aborted", entry.onAbort);
  entry.req.removeListener("close", entry.onClose);
  entry.req.socket?.removeListener("close", entry.onSocketClose);
  entry.reject(error);
}

function slotRelease() {
  let released = false;
  return () => {
    if (released) return;
    released = true;
    while (streamUploadQueue.length) {
      const next = streamUploadQueue.shift();
      if (next.settled) continue;
      if (next.req.aborted || next.req.destroyed || next.req.socket?.destroyed || (next.req.complete === false && next.req.closed)) {
        removeQueuedEntry(next, uploadError("UPLOAD_CLIENT_ABORTED", 499));
        continue;
      }
      next.settled = true;
      clearTimeout(next.timer);
      next.req.removeListener("aborted", next.onAbort);
      next.req.removeListener("close", next.onClose);
      next.req.socket?.removeListener("close", next.onSocketClose);
      next.resolve(slotRelease());
      return; // Transfer the active reservation directly; no counter race.
    }
    activeStreamUploads = Math.max(0, activeStreamUploads - 1);
  };
}

async function acquireStreamUploadSlot(req, queueTimeoutMs) {
  if (req.aborted || req.destroyed || req.socket?.destroyed) throw uploadError("UPLOAD_CLIENT_ABORTED", 499);
  if (activeStreamUploads < maxConcurrentStreamUploads) {
    activeStreamUploads++;
    return slotRelease();
  }
  if (streamUploadQueue.length >= maxQueuedStreamUploads) {
    throw uploadError("UPLOAD_CONCURRENCY_LIMIT", 429);
  }
  return new Promise((resolve, reject) => {
    const entry = { req, resolve, reject, settled: false, timer: null };
    entry.onAbort = () => removeQueuedEntry(entry, uploadError("UPLOAD_CLIENT_ABORTED", 499));
    entry.onClose = () => { if (req.complete === false) entry.onAbort(); };
    entry.onSocketClose = () => { if (req.complete === false) entry.onAbort(); };
    entry.timer = setTimeout(() => removeQueuedEntry(entry, uploadError("UPLOAD_QUEUE_TIMEOUT", 429)), queueTimeoutMs);
    req.once("aborted", entry.onAbort);
    req.once("close", entry.onClose);
    req.socket?.once("close", entry.onSocketClose);
    streamUploadQueue.push(entry);
  });
}

export function getStreamUploadQueueState() {
  return { active: activeStreamUploads, queued: streamUploadQueue.length };
}

/** Remove only marked, app-owned upload temp directories older than the active-request ceiling. */
export async function cleanupStaleUploadTempDirs({ now = Date.now(), maxAgeMs = staleUploadDirectoryAgeMs } = {}) {
  if (!Number.isSafeInteger(maxAgeMs) || maxAgeMs < maxStreamUploadDurationMs) throw new RangeError("INVALID_UPLOAD_TEMP_CLEANUP_AGE");
  let entries;
  try { entries = await readdir(tmpdir(), { withFileTypes: true }); }
  catch { return 0; }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^cfs-upload-[A-Za-z0-9_-]+$/.test(entry.name)) continue;
    const directory = join(tmpdir(), entry.name);
    const marker = join(directory, ".cfs-zockt-owner");
    try {
      const [owner, info] = await Promise.all([readFile(marker, "utf8"), stat(directory)]);
      if (owner !== "cfs-zockt-website3\n" || now - info.mtimeMs < maxAgeMs) continue;
      await rm(directory, { recursive: true, force: false });
      removed++;
    } catch { /* Missing marker, racing cleanup, or access denial: retain the directory. */ }
  }
  return removed;
}

/** Stream a raw upload request to a private, short-lived file with bounded concurrency. */
export async function receiveRawToTemp(req, maxBytes = maxBufferedUploadBytes, {
  queueTimeoutMs = maxStreamUploadWaitMs,
  uploadTimeoutMs = maxStreamUploadDurationMs
} = {}) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("INVALID_RAW_BODY_LIMIT");
  if (!Number.isSafeInteger(queueTimeoutMs) || queueTimeoutMs < 1 ||
      !Number.isSafeInteger(uploadTimeoutMs) || uploadTimeoutMs < 1) throw new RangeError("INVALID_UPLOAD_TIMEOUT");
  const contentLength = req.headers["content-length"];
  const declared = Number(contentLength);
  if (contentLength !== undefined && Number.isFinite(declared) && declared === 0) {
    throw uploadError("PAYLOAD_EMPTY", 400);
  }
  if (Number.isFinite(declared) && declared > maxBytes) {
    req.resume();
    throw uploadError("PAYLOAD_TOO_LARGE", 413);
  }
  const release = await acquireStreamUploadSlot(req, queueTimeoutMs);
  let directory;
  try { directory = await mkdtemp(join(tmpdir(), "cfs-upload-")); }
  catch (error) { release(); throw error; }
  const path = join(directory, randomUUID());
  const ownerMarker = join(directory, ".cfs-zockt-owner");
  const hash = createHash("sha256");
  const prefixParts = [];
  let prefixSize = 0;
  let size = 0;
  let tooLarge = false;
  let timedOut = false;
  const controller = new AbortController();
  const uploadTimer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, uploadTimeoutMs);
  const meter = new Transform({ transform(chunk, _encoding, callback) {
    if (tooLarge) return callback();
    if (chunk.length > maxBytes - size) {
      tooLarge = true;
      return callback();
    }
    size += chunk.length;
    hash.update(chunk);
    if (prefixSize < 64 * 1024) {
      const sample = Buffer.from(chunk.subarray(0, 64 * 1024 - prefixSize));
      prefixParts.push(sample);
      prefixSize += sample.length;
    }
    callback(null, chunk);
  }});
  try {
    await writeFile(ownerMarker, "cfs-zockt-website3\n", { flag: "wx", mode: 0o600 });
    await pipeline(req, meter, createWriteStream(path, { flags: "wx", mode: 0o600 }), { signal: controller.signal });
    if (tooLarge) throw uploadError("PAYLOAD_TOO_LARGE", 413);
    if (size < 1) throw uploadError("PAYLOAD_EMPTY", 400);
    let cleaned = false;
    return { path, size, sha256: hash.digest("hex"), prefix: Buffer.concat(prefixParts, prefixSize),
      async cleanup() {
        if (cleaned) return;
        cleaned = true;
        clearTimeout(uploadTimer);
        try { await rm(directory, { recursive: true, force: false }); }
        finally { release(); }
      }
    };
  } catch (error) {
    clearTimeout(uploadTimer);
    await rm(directory, { recursive: true, force: true }).catch(() => {});
    release();
    if (timedOut) throw uploadError("UPLOAD_TIMEOUT", 408);
    throw error;
  }
}

export async function readRaw(req, maxBytes = maxBufferedUploadBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError("INVALID_RAW_BODY_LIMIT");
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) {
      throw Object.assign(new Error("PAYLOAD_TOO_LARGE"), { status: 413 });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
}

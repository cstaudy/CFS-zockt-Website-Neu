import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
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
let activeStreamUploads = 0;
const streamUploadQueue = [];

async function acquireStreamUploadSlot() {
  if (activeStreamUploads < maxConcurrentStreamUploads) {
    activeStreamUploads++;
    return releaseStreamUploadSlot;
  }
  if (streamUploadQueue.length >= maxQueuedStreamUploads) {
    throw Object.assign(new Error("UPLOAD_CONCURRENCY_LIMIT"), { status: 429 });
  }
  await new Promise(resolve => streamUploadQueue.push(resolve));
  activeStreamUploads++;
  return releaseStreamUploadSlot;
}

function releaseStreamUploadSlot() {
  activeStreamUploads = Math.max(0, activeStreamUploads - 1);
  streamUploadQueue.shift()?.();
}

/** Stream a raw upload request to a private, short-lived file with bounded concurrency. */
export async function receiveRawToTemp(req, maxBytes = maxBufferedUploadBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("INVALID_RAW_BODY_LIMIT");
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    req.resume();
    throw Object.assign(new Error("PAYLOAD_TOO_LARGE"), { status: 413 });
  }
  const release = await acquireStreamUploadSlot();
  let directory;
  try { directory = await mkdtemp(join(tmpdir(), "cfs-upload-")); }
  catch (error) { release(); throw error; }
  const path = join(directory, randomUUID());
  const hash = createHash("sha256");
  const prefixParts = [];
  let prefixSize = 0;
  let size = 0;
  const meter = new Transform({ transform(chunk, _encoding, callback) {
    size += chunk.length;
    if (size > maxBytes) return callback(Object.assign(new Error("PAYLOAD_TOO_LARGE"), { status: 413 }));
    hash.update(chunk);
    if (prefixSize < 64 * 1024) {
      const sample = Buffer.from(chunk.subarray(0, 64 * 1024 - prefixSize));
      prefixParts.push(sample);
      prefixSize += sample.length;
    }
    callback(null, chunk);
  }});
  try {
    await pipeline(req, meter, createWriteStream(path, { flags: "wx", mode: 0o600 }));
    if (size < 1) throw Object.assign(new Error("PAYLOAD_EMPTY"), { status: 400 });
    let cleaned = false;
    return { path, size, sha256: hash.digest("hex"), prefix: Buffer.concat(prefixParts, prefixSize),
      async cleanup() {
        if (cleaned) return;
        cleaned = true;
        try { await rm(directory, { recursive: true, force: false }); }
        finally { release(); }
      }
    };
  } catch (error) {
    await rm(directory, { recursive: true, force: true }).catch(() => {});
    release();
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


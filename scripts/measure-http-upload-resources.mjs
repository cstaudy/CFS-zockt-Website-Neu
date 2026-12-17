import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createServer, request as httpRequest } from "node:http";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const profilesMiB = [16, 64, 256, 512];
const limitBytes = profilesMiB.at(-1) * 1024 * 1024;
const free = await (await import("node:fs/promises")).statfs(tmpdir());
const availableBytes = free.bavail * free.bsize;
const reserveBytes = 256 * 1024 * 1024;
if (availableBytes < limitBytes * 2 + reserveBytes) throw new Error("HTTP_BENCHMARK_FREE_SPACE_GUARD");

process.env.ASSET_STORAGE_MAX_OBJECT_MB = "512";
const root = await mkdtemp(join(tmpdir(), "cfs-http-resource-benchmark-"));
process.env.ASSET_UPLOAD_ROOT = join(root, "objects");
process.env.ASSET_STORAGE_PROVIDER = "local";
const { receiveRawToTemp, getStreamUploadQueueState } = await import("../src/request-raw.js");
const { createLocalUploadStorage } = await import("../src/upload-storage.js?http-benchmark=phase28");
const storage = createLocalUploadStorage(process.env.ASSET_UPLOAD_ROOT);
const chunk = Buffer.alloc(64 * 1024, 0x5a);
const serverMetrics = { completed: [], aborted: 0 };

function sendJson(res, status, value) {
  if (res.destroyed || res.headersSent) return;
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(value));
}

const server = createServer(async (req, res) => {
  if (req.method !== "PUT" || req.url !== "/isolated-upload") return sendJson(res, 404, { error: "NOT_FOUND" });
  let received;
  let objectKey;
  try {
    received = await receiveRawToTemp(req, limitBytes, { queueTimeoutMs: 15_000, uploadTimeoutMs: 300_000 });
    objectKey = `${randomUUID()}-http.bin`;
    const stored = await storage.putFile(objectKey, received, { contentType: "application/octet-stream" });
    const tempStat = await stat(received.path);
    const storedStat = await stat(join(process.env.ASSET_UPLOAD_ROOT, objectKey));
    const sameInode = tempStat.dev === storedStat.dev && tempStat.ino === storedStat.ino;
    const row = { size: received.size, sha256: received.sha256, stored_sha256: stored.sha256,
      logical_file_bytes: tempStat.size + storedStat.size,
      unique_inode_file_bytes: sameInode ? tempStat.size : tempStat.size + storedStat.size,
      same_inode: sameInode };
    await storage.delete(objectKey);
    await received.cleanup();
    received = null;
    serverMetrics.completed.push(row);
    sendJson(res, 201, row);
  } catch (error) {
    if (received) await received.cleanup().catch(() => {});
    if (objectKey) await storage.delete(objectKey).catch(() => {});
    if (error?.message === "UPLOAD_CLIENT_ABORTED" || req.destroyed || res.destroyed) {
      serverMetrics.aborted++;
      return;
    }
    sendJson(res, error?.status || 500, { error: error?.message || "UPLOAD_FAILED" });
  }
});

await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const address = server.address();
assert(address && typeof address === "object" && address.address === "127.0.0.1");

async function transfer(bytes, { delayMs = 0, concurrency = 1 } = {}) {
  const expected = createHash("sha256");
  const rssStart = process.memoryUsage().rss;
  let rssPeak = rssStart;
  const cpuStart = process.cpuUsage();
  const timeStart = process.hrtime.bigint();
  const sample = setInterval(() => { rssPeak = Math.max(rssPeak, process.memoryUsage().rss); }, 5);
  const request = httpRequest({ hostname: "127.0.0.1", port: address.port, method: "PUT", path: "/isolated-upload",
    headers: { "content-length": String(bytes), "content-type": "application/octet-stream" } });
  const responsePromise = new Promise((resolve, reject) => {
    request.once("error", reject);
    request.once("response", response => {
      const parts = [];
      response.on("data", part => parts.push(part));
      response.once("error", reject);
      response.once("end", () => resolve({ status: response.statusCode, body: Buffer.concat(parts).toString("utf8") }));
    });
  });
  async function* generate() {
    let remaining = bytes;
    while (remaining > 0) {
      const current = chunk.subarray(0, Math.min(chunk.length, remaining));
      expected.update(current);
      yield current;
      remaining -= current.length;
      if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  try {
    await pipeline(Readable.from(generate()), request);
    const response = await responsePromise;
    const row = JSON.parse(response.body);
    assert.equal(response.status, 201, `Loopback upload returned ${response.status}: ${response.body}`);
    assert.equal(row.size, bytes);
    assert.equal(row.sha256, expected.digest("hex"));
    assert.equal(row.stored_sha256, row.sha256);
    const cpu = process.cpuUsage(cpuStart);
    const wallMs = Number(process.hrtime.bigint() - timeStart) / 1e6;
    return { bytes, wall_ms: wallMs, throughput_mib_s: bytes / 1024 / 1024 / (wallMs / 1000),
      cpu_user_ms: cpu.user / 1000, cpu_system_ms: cpu.system / 1000,
      rss_start_bytes: rssStart, rss_peak_sampled_bytes: rssPeak,
      rss_delta_sampled_bytes: Math.max(0, rssPeak - rssStart), concurrency,
      logical_file_bytes: row.logical_file_bytes, unique_inode_file_bytes: row.unique_inode_file_bytes,
      same_inode: row.same_inode, sha256_verified: true };
  } finally { clearInterval(sample); }
}

try {
  const profiles = [];
  for (const mib of profilesMiB) profiles.push(await transfer(mib * 1024 * 1024));

  const slowStart = process.hrtime.bigint();
  const slowResult = await transfer(1024 * 1024, { delayMs: 8 });
  const slowWallMs = Number(process.hrtime.bigint() - slowStart) / 1e6;
  assert(slowWallMs >= 100, "The deliberate slow-client case must remain slow enough to exercise backpressure");

  const concurrentSize = 16 * 1024 * 1024;
  serverMetrics.completed.length = 0;
  const parallel = await Promise.all([transfer(concurrentSize, { concurrency: 2 }), transfer(concurrentSize, { concurrency: 2 })]);
  assert.equal(parallel.length, 2);

  serverMetrics.completed.length = 0;
  const before = new Set((await readdir(tmpdir())).filter(name => /^cfs-upload-[A-Za-z0-9_-]+$/.test(name)));
  const aborted = httpRequest({ hostname: "127.0.0.1", port: address.port, method: "PUT", path: "/isolated-upload",
    headers: { "content-length": String(8 * 1024 * 1024), "content-type": "application/octet-stream" } });
  aborted.on("error", () => {});
  aborted.write(Buffer.alloc(16 * 1024, 0x7a));
  const waitUntil = Date.now() + 5_000;
  let receiving = false;
  while (Date.now() < waitUntil) {
    const current = new Set((await readdir(tmpdir()).catch(() => [])).filter(name => /^cfs-upload-[A-Za-z0-9_-]+$/.test(name)));
    if ([...current].some(name => !before.has(name))) { receiving = true; break; }
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert(receiving, "HTTP server must create its private temp directory before the client disconnects");
  aborted.destroy();
  const abortWaitUntil = Date.now() + 5_000;
  while (serverMetrics.aborted === 0 && Date.now() < abortWaitUntil) await new Promise(resolve => setTimeout(resolve, 20));
  const after = new Set((await readdir(tmpdir()).catch(() => [])).filter(name => /^cfs-upload-[A-Za-z0-9_-]+$/.test(name)));
  assert.equal(serverMetrics.aborted, 1, "Client disconnect must be detected by the real HTTP server");
  assert.deepEqual([...after].filter(name => !before.has(name)), [], "Disconnected HTTP upload must leave no temp directory");
  assert.deepEqual(getStreamUploadQueueState(), { active: 0, queued: 0 }, "all real HTTP upload slots must be released");

  await new Promise(resolve => server.close(resolve));
  await rm(root, { recursive: true, force: false });
  console.log(JSON.stringify({ kind: "loopback-http-upload-resource-measurement", node: process.version,
    address: "127.0.0.1", profiles, slow_client: { bytes: 1024 * 1024, delay_per_64k_ms: 8,
      wall_ms: slowWallMs, sha256_verified: slowResult.sha256_verified },
    concurrent_16_mib_uploads: parallel, client_disconnect_cleanup: "PASS", queue_released: true,
    temp_tree_removed: true, external_services_contacted: false, product_limit_modified: false }, null, 2));
} catch (error) {
  await new Promise(resolve => server.close(resolve)).catch(() => {});
  await rm(root, { recursive: true, force: true }).catch(() => {});
  throw error;
}


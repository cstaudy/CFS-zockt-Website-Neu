import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// Standalone opt-in benchmark. It uses synthetic bytes and a private temp root;
// it never contacts PostgreSQL, S3, or the configured production media adapter.
const profilesMiB = [16, 64, 256, 512];
const maxProfileBytes = profilesMiB.at(-1) * 1024 * 1024;
const reserveBytes = 256 * 1024 * 1024;
const fs = await import("node:fs/promises");
const capacity = await fs.statfs(tmpdir());
const availableBytes = capacity.bavail * capacity.bsize;
const requiredBytes = maxProfileBytes * 2 + reserveBytes;
if (availableBytes < requiredBytes) {
  throw new Error(`RESOURCE_BENCHMARK_SPACE_GUARD: requires ${requiredBytes} free bytes; available ${availableBytes}`);
}

process.env.ASSET_STORAGE_MAX_OBJECT_MB = "512";
const { createLocalUploadStorage } = await import("../src/upload-storage.js?resource-measurement=phase27");
const root = await mkdtemp(join(tmpdir(), "cfs-storage-resource-benchmark-"));
const storage = createLocalUploadStorage(join(root, "objects"));
const chunk = Buffer.alloc(64 * 1024, 0x5a);
const rows = [];
async function treeBytes(directory, seen = new Set()) {
  let logical = 0;
  let allocatedUnique = 0;
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await treeBytes(path, seen);
      logical += nested.logical;
      allocatedUnique += nested.allocatedUnique;
    } else if (entry.isFile()) {
      const info = await stat(path);
      logical += info.size;
      const inodeKey = info.ino ? `${info.dev}:${info.ino}` : null;
      if (!inodeKey || !seen.has(inodeKey)) {
        if (inodeKey) seen.add(inodeKey);
        allocatedUnique += Number.isSafeInteger(info.blocks) && info.blocks > 0 ? info.blocks * 512 : info.size;
      }
    }
  }
  return { logical, allocatedUnique };
}

try {
  for (const profileMiB of profilesMiB) {
    const bytes = profileMiB * 1024 * 1024;
    const sourcePath = join(root, `synthetic-${profileMiB}m.bin`);
    const sourceHash = createHash("sha256");
    async function* generate() {
      for (let offset = 0; offset < bytes; offset += chunk.length) {
        sourceHash.update(chunk);
        yield chunk;
      }
    }
    await pipeline(Readable.from(generate()), createWriteStream(sourcePath, { flags: "wx", mode: 0o600 }));
    const expectedHash = sourceHash.digest("hex");
    assert.equal((await stat(sourcePath)).size, bytes);

    const rssStart = process.memoryUsage().rss;
    let rssPeak = rssStart;
    const diskStart = await treeBytes(root);
    let tempDiskLogicalPeak = diskStart.logical;
    let tempDiskAllocatedPeak = diskStart.allocatedUnique;
    const cpuStart = process.cpuUsage();
    const wallStart = process.hrtime.bigint();
    const sampler = setInterval(() => { rssPeak = Math.max(rssPeak, process.memoryUsage().rss); }, 5);
    const diskSampler = setInterval(() => {
      void treeBytes(root).then(bytesNow => {
        tempDiskLogicalPeak = Math.max(tempDiskLogicalPeak, bytesNow.logical);
        tempDiskAllocatedPeak = Math.max(tempDiskAllocatedPeak, bytesNow.allocatedUnique);
      }).catch(() => {});
    }, 10);
    const key = `${randomUUID()}-${profileMiB}m.bin`;
    try {
      const receipt = await storage.putFile(key, { path: sourcePath, size: bytes, sha256: expectedHash });
      const download = await storage.openRead(key);
      const actualHash = createHash("sha256");
      let downloadedBytes = 0;
      for await (const part of download.stream) { downloadedBytes += part.length; actualHash.update(part); }
      assert.equal(downloadedBytes, bytes);
      assert.equal(actualHash.digest("hex"), expectedHash);
      assert.equal(receipt.sha256, expectedHash);
      const diskNow = await treeBytes(root);
      tempDiskLogicalPeak = Math.max(tempDiskLogicalPeak, diskNow.logical);
      tempDiskAllocatedPeak = Math.max(tempDiskAllocatedPeak, diskNow.allocatedUnique);
      const cpu = process.cpuUsage(cpuStart);
      rows.push({
        size_mib: profileMiB,
        bytes: downloadedBytes,
        wall_ms: Number(process.hrtime.bigint() - wallStart) / 1e6,
        cpu_user_ms: cpu.user / 1000,
        cpu_system_ms: cpu.system / 1000,
        rss_start_bytes: rssStart,
        rss_peak_sampled_bytes: rssPeak,
        rss_delta_sampled_bytes: Math.max(0, rssPeak - rssStart),
        temp_disk_logical_peak_sampled_bytes: tempDiskLogicalPeak,
        temp_disk_unique_inode_peak_sampled_bytes: tempDiskAllocatedPeak,
        concurrency: 1,
        sha256_verified: true
      });
      await storage.delete(key);
    } finally { clearInterval(sampler); clearInterval(diskSampler); }
    await rm(sourcePath, { force: false });
  }

  // Bounded concurrent adapter verification: two independent 16 MiB objects.
  const concurrentSize = 16 * 1024 * 1024;
  const concurrentRows = await Promise.all(Array.from({ length: 2 }, async (_, index) => {
    const sourcePath = join(root, `concurrent-${index}.bin`);
    const digest = createHash("sha256");
    async function* generateConcurrent() {
      for (let offset = 0; offset < concurrentSize; offset += chunk.length) { digest.update(chunk); yield chunk; }
    }
    await pipeline(Readable.from(generateConcurrent()), createWriteStream(sourcePath, { flags: "wx", mode: 0o600 }));
    const key = `${randomUUID()}-parallel-${index}.bin`;
    const receipt = await storage.putFile(key, { path: sourcePath, size: concurrentSize, sha256: digest.digest("hex") });
    await storage.delete(key);
    await rm(sourcePath, { force: false });
    return receipt.size;
  }));
  assert.deepEqual(concurrentRows, [concurrentSize, concurrentSize]);
  await rm(root, { recursive: true, force: false });
  assert.equal(await fs.access(root).then(() => true, () => false), false, "benchmark temp tree is removed");
  console.log(JSON.stringify({ kind: "isolated-local-adapter-resource-measurement", node: process.version,
    temp_root: "system temp (path intentionally omitted)", available_bytes_before: availableBytes,
    reserve_bytes: reserveBytes, profiles: rows, concurrent_16_mib_objects: concurrentRows.length,
    cleanup_verified: true, external_services_contacted: false }, null, 2));
} catch (error) {
  await rm(root, { recursive: true, force: true }).catch(() => {});
  throw error;
}

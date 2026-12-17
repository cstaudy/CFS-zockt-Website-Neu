import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const endpoint = String(process.env.ASSET_STORAGE_ENDPOINT || "");
const required = ["ASSET_STORAGE_PROVIDER", "ASSET_STORAGE_BUCKET", "ASSET_STORAGE_ENDPOINT",
  "ASSET_STORAGE_REGION", "ASSET_STORAGE_ACCESS_KEY_ID", "ASSET_STORAGE_SECRET_ACCESS_KEY"];
for (const name of required) assert.ok(process.env[name], `${name} is required for the isolated S3Mock test`);
assert.equal(new URL(endpoint).hostname, "127.0.0.1", "S3Mock integration test must use loopback");
assert.equal(process.env.NODE_ENV, "test");

const temp = await mkdtemp(join(tmpdir(), "cfs-s3mock-e2e-"));
try {
  const { uploadStorage } = await import(`../src/upload-storage.js?s3mock=${Date.now()}`);
  const largePath = join(temp, "synthetic-64m.bin");
  const hash = createHash("sha256");
  const chunk = Buffer.alloc(64 * 1024, 0x5a);
  async function* generate() {
    for (let index = 0; index < 1024; index++) {
      hash.update(chunk);
      yield chunk;
    }
  }
  await pipeline(Readable.from(generate()), createWriteStream(largePath, { flags: "wx" }));
  const size = (await stat(largePath)).size;
  assert.equal(size, 64 * 1024 * 1024);
  const key = `${randomUUID()}-large.bin`;
  const stored = await uploadStorage.putFile(key, { path: largePath, size, sha256: hash.digest("hex") }, { contentType: "application/octet-stream" });
  assert.equal(stored.size, size);

  const receivedHash = createHash("sha256");
  let receivedSize = 0;
  const download = await uploadStorage.openRead(key);
  for await (const part of download.stream) { receivedSize += part.length; receivedHash.update(part); }
  assert.equal(receivedSize, size);
  assert.equal(receivedHash.digest("hex"), stored.sha256);

  const range = await uploadStorage.openRead(key, { start: 1024 * 1024, end: 1024 * 1024 + 4095 });
  const rangeChunks = [];
  for await (const part of range.stream) rangeChunks.push(part);
  const rangeBytes = Buffer.concat(rangeChunks);
  assert.equal(range.statusCode, 206);
  assert.equal(rangeBytes.length, 4096);
  assert.ok(rangeBytes.every(value => value === 0x5a));

  const concurrent = await Promise.all(Array.from({ length: 3 }, async (_, index) => {
    const bytes = Buffer.alloc(2 * 1024 * 1024, index + 1);
    const path = join(temp, `concurrent-${index}.bin`);
    await writeFile(path, bytes, { flag: "wx" });
    const itemKey = `${randomUUID()}-${index}.bin`;
    const receipt = await uploadStorage.putFile(itemKey, { path, size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex") });
    assert.equal(receipt.size, bytes.length);
    assert.equal((await uploadStorage.head(itemKey)).sha256, receipt.sha256);
    await uploadStorage.delete(itemKey);
    return itemKey;
  }));
  assert.equal(concurrent.length, 3);
  assert.equal(await uploadStorage.delete(key), true);
  await assert.rejects(uploadStorage.head(key), error => error?.status === 404 && error?.message === "UPLOAD_OBJECT_NOT_FOUND");
  console.log("S3Mock integration PASS: actual local HTTP SigV4, 64 MiB streaming upload/download, Range, SHA-256, concurrent objects and deletion. This does not claim S3 multipart or restart persistence.");
} finally {
  await rm(temp, { recursive: true, force: true });
}


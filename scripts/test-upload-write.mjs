import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { storeUploadWithRecord } from "../src/upload-write.js";
import { createLocalUploadStorage } from "../src/upload-storage.js";

const root = await mkdtemp(join(tmpdir(), "cfs-upload-atomic-test-"));
let sameFilesystemPromotion = false;
try {
  const bytes = Buffer.from("CI-ONLY-PRIVATE-BYTES");
  let observedFileDuringRegistration = false;
  const record = { id: "ci-test-record" };
  const result = await storeUploadWithRecord("valid-test.png", bytes, async () => {
    observedFileDuringRegistration = true;
    assert.deepEqual(await readFile(join(root, "valid-test.png")), bytes,
      "Metadata registration must see the newly written bytes");
    return record;
  }, root);
  assert.equal(observedFileDuringRegistration, true);
  assert.equal(result, record, "Successful registration must preserve its return value");
  assert.deepEqual(await readFile(join(root, "valid-test.png")), bytes,
    "A successful database registration must not delete the file");
  const localStorage = createLocalUploadStorage(root);
  const localRead = await localStorage.openRead("valid-test.png");
  const localChunks = [];
  for await (const chunk of localRead.stream) localChunks.push(chunk);
  assert.deepEqual(Buffer.concat(localChunks), bytes, "Local downloads stream and verify the stored digest");
  const localRange = await localStorage.openRead("valid-test.png", { start: 2, end: 5 });
  const rangeChunks = [];
  for await (const chunk of localRange.stream) rangeChunks.push(chunk);
  assert.deepEqual(Buffer.concat(rangeChunks), bytes.subarray(2, 6), "Local storage supports bounded range reads");
  const fileReceipt = await localStorage.putFile("stream-copy.png", {
    path: join(root, "valid-test.png"), size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex")
  }, { contentType: "image/png" });
  assert.equal(fileReceipt.size, bytes.length);
  assert.deepEqual(await readFile(join(root, "stream-copy.png")), bytes, "Local storage accepts a digest-verified file stream");
  const [sourceInfo, destinationInfo] = await Promise.all([
    stat(join(root, "valid-test.png")), stat(join(root, "stream-copy.png"))
  ]);
  sameFilesystemPromotion = sourceInfo.dev === destinationInfo.dev && sourceInfo.ino === destinationInfo.ino;
  if (sameFilesystemPromotion) assert(destinationInfo.nlink >= 2, "Same-filesystem local promotion reuses the upload inode");

  const incomingPath = join(root, "incoming-upload.bin");
  await writeFile(incomingPath, bytes, { flag: "wx" });
  const incoming = { path: incomingPath, size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex") };
  const incomingFailure = new Error("CI simulated metadata transaction failure after streamed promotion");
  await assert.rejects(storeUploadWithRecord("promoted-then-rolled-back.png", incoming, async () => {
    throw incomingFailure;
  }, root), error => error === incomingFailure);
  assert.deepEqual(await readFile(incomingPath), bytes,
    "A failed metadata transaction removes the promoted destination but retains the request temp file for caller cleanup");
  await assert.rejects(readFile(join(root, "promoted-then-rolled-back.png")), { code: "ENOENT" });

  const rejected = new Error("CI simulated PostgreSQL constraint failure");
  let attempted = 0;
  await assert.rejects(
    storeUploadWithRecord("failed-test.mp4", bytes, async () => {
      attempted++;
      throw rejected;
    }, root),
    error => error === rejected,
    "Preserve the exact original database error"
  );
  assert.equal(attempted, 1);
  assert.deepEqual((await readdir(root)).filter(name => !name.startsWith(".")).sort(), ["incoming-upload.bin", "stream-copy.png", "valid-test.png"],
    "Failed metadata registration must remove only its own newly created file");

  // wx must refuse collisions BEFORE entering the compensation catch: otherwise
  // an untrusted repeated filename could delete an existing unrelated upload.
  await writeFile(join(root, "occupied.webp"), Buffer.from("PREEXISTING"));
  let registeredCollision = false;
  await assert.rejects(
    storeUploadWithRecord("occupied.webp", bytes, async () => {
      registeredCollision = true;
    }, root),
    { code: "EEXIST" }
  );
  assert.equal(registeredCollision, false);
  assert.deepEqual(await readFile(join(root, "occupied.webp")),
    Buffer.from("PREEXISTING"), "Never touch or unlink a pre-existing collision");

  for (const name of ["../outside.mp4", "nested/asset.png", "bad.html/other.png",
    ".hidden.png", "a..png", "storage.png?force", ""]) {
    await assert.rejects(
      storeUploadWithRecord(name, bytes, async () => {}, root),
      { message: "INVALID_UPLOAD_STORAGE_REQUEST" }
    );
  }
  assert.deepEqual((await readdir(root)).filter(name => !name.startsWith(".")).sort(), ["incoming-upload.bin", "occupied.webp", "stream-copy.png", "valid-test.png"],
    "Invalid names must not write to disk or call registration");
  await assert.rejects(
    storeUploadWithRecord("invalid.png", "not-bytes", async () => {}, root),
    { message: "INVALID_UPLOAD_STORAGE_REQUEST" }
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log(`Upload compensation: successful writes persist; DB failure removes orphan; wx collision cannot delete previous files; local same-filesystem promotion reused inode=${sameFilesystemPromotion}.`);

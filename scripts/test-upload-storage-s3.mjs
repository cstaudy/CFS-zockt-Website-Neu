import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const objects = new Map();
const observedRequests = [];
let ignoreConditionalWrites = false;
let failNextPutAsNetwork = false;
let failNextDeleteAsNetwork = false;
const digest = value => createHash("sha256").update(value).digest("hex");
const hmac = (key, value, encoding) => createHmac("sha256", key).update(value).digest(encoding);
function validSignature(req, pathname) {
  const match = /^AWS4-HMAC-SHA256 Credential=ci-access\/([^,]+), SignedHeaders=([^,]+), Signature=([a-f0-9]+)$/.exec(req.headers.authorization || "");
  if (!match) return false;
  const [, scope, signed, signature] = match;
  const date = req.headers["x-amz-date"];
  const payloadHash = req.headers["x-amz-content-sha256"];
  const canonicalHeaders = signed.split(";").map(name => `${name}:${String(req.headers[name] || "").trim().replace(/\s+/g, " ")}`).join("\n") + "\n";
  const canonicalRequest = [req.method, pathname, "", canonicalHeaders, signed, payloadHash].join("\n");
  const stringToSign = `AWS4-HMAC-SHA256\n${date}\n${scope}\n${digest(canonicalRequest)}`;
  const [day, region, service] = scope.split("/");
  const dateKey = hmac("AWS4synthetic-ci-only-secret", day);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, service);
  const signingKey = hmac(serviceKey, "aws4_request");
  return signature === hmac(signingKey, stringToSign, "hex");
}
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://127.0.0.1").pathname;
  const key = pathname.replace(/^\/ci-storage\//, "");
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const signedMatch = /SignedHeaders=([^,]+), Signature=/.exec(req.headers.authorization || "");
  observedRequests.push({ method: req.method, key, signedNames: signedMatch?.[1]?.split(";") || [],
    contentLength: req.headers["content-length"], range: req.headers.range,
    metadataHash: req.headers["x-amz-meta-cfs-sha256"], metadataType: req.headers["x-amz-meta-cfs-content-type"],
    metadataWriteId: req.headers["x-amz-meta-cfs-write-id"] });
  if (!validSignature(req, pathname) || req.headers["x-amz-content-sha256"] !== digest(Buffer.concat(chunks))) { res.writeHead(403).end(); return; }
  if (req.method === "PUT") {
    if (req.headers["if-none-match"] !== "*") { res.writeHead(400).end(); return; }
    if (failNextPutAsNetwork) { failNextPutAsNetwork = false; req.socket.destroy(); return; }
    if (objects.has(key) && !ignoreConditionalWrites) { res.writeHead(412).end(); return; }
    objects.set(key, { bytes: Buffer.concat(chunks), sha: req.headers["x-amz-meta-cfs-sha256"], type: req.headers["x-amz-meta-cfs-content-type"], writeId: req.headers["x-amz-meta-cfs-write-id"] });
    res.writeHead(200).end(); return;
  }
  const object = objects.get(key);
  if (!object) { res.writeHead(404).end(); return; }
  if (req.method === "HEAD") {
    res.writeHead(200, { "content-length": object.bytes.length, "x-amz-meta-cfs-sha256": object.sha,
      "x-amz-meta-cfs-content-type": object.type, ...(object.writeId ? { "x-amz-meta-cfs-write-id": object.writeId } : {}) }).end(); return;
  }
  if (req.method === "GET") {
    const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || "");
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(Number(range[2]), object.bytes.length - 1);
      if (start >= object.bytes.length || end < start) { res.writeHead(416).end(); return; }
      const bytes = object.bytes.subarray(start, end + 1);
      res.writeHead(206, { "content-length": bytes.length, "content-range": `bytes ${start}-${end}/${object.bytes.length}` }).end(bytes);
      return;
    }
    res.writeHead(200, { "content-length": object.bytes.length }).end(object.bytes); return;
  }
  if (req.method === "DELETE") {
    if (failNextDeleteAsNetwork) { failNextDeleteAsNetwork = false; req.socket.destroy(); return; }
    objects.delete(key); res.writeHead(204).end(); return;
  }
  res.writeHead(405).end();
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
const keys = ["ASSET_STORAGE_PROVIDER", "ASSET_STORAGE_BUCKET", "ASSET_STORAGE_ENDPOINT",
  "ASSET_STORAGE_REGION", "ASSET_STORAGE_ACCESS_KEY_ID", "ASSET_STORAGE_SECRET_ACCESS_KEY", "NODE_ENV"];
const original = Object.fromEntries(keys.map(key => [key, process.env[key]]));
const tempDir = await mkdtemp(join(tmpdir(), "cfs-s3-stream-test-"));
Object.assign(process.env, {
  ASSET_STORAGE_PROVIDER: "s3", ASSET_STORAGE_BUCKET: "ci-storage",
  ASSET_STORAGE_ENDPOINT: `http://127.0.0.1:${address.port}`,
  ASSET_STORAGE_REGION: "eu-test-1", ASSET_STORAGE_ACCESS_KEY_ID: "ci-access",
  ASSET_STORAGE_SECRET_ACCESS_KEY: "synthetic-ci-only-secret", NODE_ENV: "test"
});
try {
  const { uploadStorage, s3Authorization, encodeS3Path } = await import(`../src/upload-storage.js?storage-ci=${Date.now()}`);
  const { storeUploadWithRecord } = await import(`../src/upload-write.js?storage-write-ci=${Date.now()}`);
  const vectorPayload = Buffer.from("Neon SigV4 vector\n");
  const vectorHash = "febdcec04a3d893d599a72d633a51033e53e1beec251a9efa303d5340e05b298";
  assert.equal(digest(vectorPayload), vectorHash);
  assert.equal(encodeS3Path("a b/!'()*~"), "a%20b/%21%27%28%29%2A~", "RFC-3986 path-segment encoding vector");
  const vectorHeaders = {
    "content-length": "18", "content-type": "application/octet-stream", host: "storage.example.test",
    "if-none-match": "*", "x-amz-content-sha256": vectorHash, "x-amz-date": "20261219T120000Z",
    "x-amz-meta-cfs-content-type": "application/octet-stream", "x-amz-meta-cfs-sha256": vectorHash
  };
  const vector = s3Authorization({ method: "PUT", pathname: "/cfs-test/a%20b/%21%27%28%29%2A.txt", headers: vectorHeaders,
    payloadHash: vectorHash, region: "eu-central-1", accessKey: "AKIDEXAMPLE",
    secretKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY", amzDate: "20261219T120000Z", shortDate: "20261219" });
  const expectedCanonicalRequest = "PUT\n/cfs-test/a%20b/%21%27%28%29%2A.txt\n\ncontent-length:18\ncontent-type:application/octet-stream\nhost:storage.example.test\nif-none-match:*\nx-amz-content-sha256:febdcec04a3d893d599a72d633a51033e53e1beec251a9efa303d5340e05b298\nx-amz-date:20261219T120000Z\nx-amz-meta-cfs-content-type:application/octet-stream\nx-amz-meta-cfs-sha256:febdcec04a3d893d599a72d633a51033e53e1beec251a9efa303d5340e05b298\n\ncontent-length;content-type;host;if-none-match;x-amz-content-sha256;x-amz-date;x-amz-meta-cfs-content-type;x-amz-meta-cfs-sha256\nfebdcec04a3d893d599a72d633a51033e53e1beec251a9efa303d5340e05b298";
  assert.equal(vector.canonicalRequest, expectedCanonicalRequest, "fixed independent AWS SigV4 canonical request vector");
  assert.equal(vector.canonicalRequestHash, "a526122c91238a95e65e760736ed3b8a7bd5ceb2fa789795be874bdb0f1f1144");
  assert.equal(vector.authorization,
    "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20261219/eu-central-1/s3/aws4_request, SignedHeaders=content-length;content-type;host;if-none-match;x-amz-content-sha256;x-amz-date;x-amz-meta-cfs-content-type;x-amz-meta-cfs-sha256, Signature=31bc3b56c627571ef7bf68f7d3b8ac67da657a37b4df24f9df2563a56c0e0e83");
  assert.equal(uploadStorage.provider, "s3");
  const key = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174123.png";
  const bytes = Buffer.from("synthetic object-storage bytes");
  const lifecycleWriteId = "123e4567-e89b-42d3-a456-426614174128";
  const created = await uploadStorage.put(key, bytes, { contentType: "image/png", writeId: lifecycleWriteId });
  assert.equal(created.created, true);
  assert.equal(created.size, bytes.length);
  assert.match(created.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual((await uploadStorage.head(key)).size, bytes.length);
  assert.equal((await uploadStorage.head(key)).writeId, lifecycleWriteId, "S3 ownership metadata survives PUT/HEAD for orphan verification");
  assert(observedRequests.find(item => item.method === "PUT" && item.key.endsWith(key)).signedNames.includes("x-amz-meta-cfs-write-id"),
    "journal ownership metadata is included in the SigV4 signed headers");
  assert.deepEqual((await uploadStorage.get(key)).bytes, bytes);
  const streamBytes = Buffer.alloc(2 * 1024 * 1024, 0x5a);
  const streamPath = join(tempDir, "stream-input.bin");
  await writeFile(streamPath, streamBytes);
  const streamKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174125.png";
  const streamed = await uploadStorage.putFile(streamKey, { path: streamPath, size: streamBytes.length, sha256: digest(streamBytes) }, { contentType: "image/png" });
  assert.equal(streamed.size, streamBytes.length);
  const streamRequest = observedRequests.find(item => item.method === "PUT" && item.key.endsWith(streamKey));
  assert.equal(streamRequest.contentLength, String(streamBytes.length), "stream upload signs exact Content-Length");
  assert(streamRequest.signedNames.includes("content-length"));
  assert(streamRequest.signedNames.includes("x-amz-meta-cfs-sha256"));
  assert(streamRequest.signedNames.includes("x-amz-meta-cfs-content-type"));
  assert.deepEqual((await uploadStorage.get(streamKey)).bytes, streamBytes, "S3 adapter streams file bodies without Buffer API");
  await uploadStorage.delete(streamKey);
  const wholeStream = await uploadStorage.openRead(key);
  const wholeChunks = [];
  for await (const chunk of wholeStream.stream) wholeChunks.push(chunk);
  assert.deepEqual(Buffer.concat(wholeChunks), bytes, "whole-object reads use a verified stream");
  const rangeStream = await uploadStorage.openRead(key, { start: 2, end: 8 });
  const rangeChunks = [];
  for await (const chunk of rangeStream.stream) rangeChunks.push(chunk);
  assert.equal(rangeStream.statusCode, 206);
  assert.deepEqual(Buffer.concat(rangeChunks), bytes.subarray(2, 9));
  const rangeRequest = observedRequests.find(item => item.method === "GET" && item.key.endsWith(key) && item.range);
  assert.equal(rangeRequest.range, "bytes=2-8");
  assert(rangeRequest.signedNames.includes("range"), "Range is included in the signed request");
  await assert.rejects(uploadStorage.openRead(key, { start: bytes.length, end: bytes.length }), { message: "UPLOAD_RANGE_INVALID" });
  await assert.rejects(uploadStorage.put(key, bytes), { message: "UPLOAD_OBJECT_ALREADY_EXISTS" });
  const racedKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174126.png";
  ignoreConditionalWrites = true;
  const [raceOne, raceTwo] = await Promise.all([
    uploadStorage.put(racedKey, Buffer.from("first concurrent body")),
    uploadStorage.put(racedKey, Buffer.from("second concurrent body"))
  ]);
  assert.equal(raceOne.created && raceTwo.created, true,
    "provider-race fixture documents that both same-key conditional PUTs may report success");
  assert(["first concurrent body", "second concurrent body"].includes((await uploadStorage.get(racedKey)).bytes.toString()));
  await uploadStorage.delete(racedKey);

  const preferredKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174127.png";
  const losingBytes = Buffer.from("failed registration body");
  const winningBytes = Buffer.from("successful registration body");
  const failedRegistration = new Error("synthetic metadata transaction failed");
  const [loser, winner] = await Promise.allSettled([
    storeUploadWithRecord(preferredKey, losingBytes, async objectKey => {
      assert.notEqual(objectKey, preferredKey);
      throw failedRegistration;
    }, { allowUnjournaled: true }),
    storeUploadWithRecord(preferredKey, winningBytes, async objectKey => {
      assert.notEqual(objectKey, preferredKey);
      return { objectKey };
    }, { allowUnjournaled: true })
  ]);
  assert.equal(loser.status, "rejected");
  assert.equal(loser.reason, failedRegistration);
  assert.equal(winner.status, "fulfilled");
  assert.notEqual(winner.value.objectKey, preferredKey);
  assert.deepEqual((await uploadStorage.get(winner.value.objectKey)).bytes, winningBytes,
    "compensation for one failed writer cannot delete/replace a concurrent registered object");
  ignoreConditionalWrites = false;
  objects.get(key).bytes = Buffer.from("tampered synthetic bytes");
  await assert.rejects(uploadStorage.get(key), { message: "UPLOAD_INTEGRITY_CHECK_FAILED" });
  const tamperedRead = await uploadStorage.openRead(key);
  await assert.rejects(async () => { for await (const _chunk of tamperedRead.stream) {} }, { message: "UPLOAD_INTEGRITY_CHECK_FAILED" });
  assert.equal(await uploadStorage.delete(key), true);
  assert.equal(await uploadStorage.delete(key), false);
  const rollbackKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174124.png";
  const rollbackReceipt = await uploadStorage.put(rollbackKey, bytes, { contentType: "image/png" });
  assert.equal(await uploadStorage.rollbackPut(rollbackKey, { ...rollbackReceipt, key: "another-object.png" }), false,
    "A rollback receipt cannot delete an object under a different key");
  assert.equal(await uploadStorage.rollbackPut(rollbackKey, rollbackReceipt), true);
  await assert.rejects(uploadStorage.head(rollbackKey), error => error.status === 404 || error.code === "ENOENT");
  const putNetworkKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174128.png";
  failNextPutAsNetwork = true;
  await assert.rejects(uploadStorage.put(putNetworkKey, bytes), error =>
    error.message === "S3_STORAGE_REQUEST_FAILED" && error.causeCode === "NETWORK",
  "network failure during PUT is classified without exposing provider request details");
  const deleteNetworkKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174129.png";
  await uploadStorage.put(deleteNetworkKey, bytes);
  failNextDeleteAsNetwork = true;
  await assert.rejects(uploadStorage.delete(deleteNetworkKey), error =>
    error.message === "S3_STORAGE_REQUEST_FAILED" && error.causeCode === "NETWORK",
  "network failure during DELETE is retryable and does not masquerade as success");
  assert.deepEqual((await uploadStorage.get(deleteNetworkKey)).bytes, bytes,
    "a failed DELETE leaves the object intact for the durable retry worker");
  assert.equal(await uploadStorage.delete(deleteNetworkKey), true);
} finally {
  for (const key of keys) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
  await rm(tempDir, { recursive: true, force: true });
  server.close();
}
console.log("S3-compatible adapter: local fake endpoint verified SigV4 request shape, private object CRUD, conditional create, metadata and integrity failure. No cloud account or service was used.");

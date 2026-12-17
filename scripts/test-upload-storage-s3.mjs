import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";

const objects = new Map();
const digest = value => createHash("sha256").update(value).digest("hex");
const hmac = (key, value, encoding) => createHmac("sha256", key).update(value).digest(encoding);
function validSignature(req, pathname) {
  const match = /^AWS4-HMAC-SHA256 Credential=ci-access\/([^,]+), SignedHeaders=([^,]+), Signature=([a-f0-9]+)$/.exec(req.headers.authorization || "");
  if (!match) return false;
  const [, scope, signed, signature] = match;
  const date = req.headers["x-amz-date"];
  const payloadHash = req.headers["x-amz-content-sha256"];
  const canonicalHeaders = signed.split(";").map(name => `${name}:${String(req.headers[name] || "").trim().replace(/\s+/g, " ")}`).join("\n");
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
  if (!validSignature(req, pathname) || req.headers["x-amz-content-sha256"] !== digest(Buffer.concat(chunks))) { res.writeHead(403).end(); return; }
  if (req.method === "PUT") {
    if (req.headers["if-none-match"] !== "*") { res.writeHead(400).end(); return; }
    if (objects.has(key)) { res.writeHead(412).end(); return; }
    objects.set(key, { bytes: Buffer.concat(chunks), sha: req.headers["x-amz-meta-cfs-sha256"], type: req.headers["x-amz-meta-cfs-content-type"] });
    res.writeHead(200).end(); return;
  }
  const object = objects.get(key);
  if (!object) { res.writeHead(404).end(); return; }
  if (req.method === "HEAD") {
    res.writeHead(200, { "content-length": object.bytes.length, "x-amz-meta-cfs-sha256": object.sha,
      "x-amz-meta-cfs-content-type": object.type }).end(); return;
  }
  if (req.method === "GET") { res.writeHead(200, { "content-length": object.bytes.length }).end(object.bytes); return; }
  if (req.method === "DELETE") { objects.delete(key); res.writeHead(204).end(); return; }
  res.writeHead(405).end();
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
const keys = ["ASSET_STORAGE_PROVIDER", "ASSET_STORAGE_BUCKET", "ASSET_STORAGE_ENDPOINT",
  "ASSET_STORAGE_REGION", "ASSET_STORAGE_ACCESS_KEY_ID", "ASSET_STORAGE_SECRET_ACCESS_KEY", "NODE_ENV"];
const original = Object.fromEntries(keys.map(key => [key, process.env[key]]));
Object.assign(process.env, {
  ASSET_STORAGE_PROVIDER: "s3", ASSET_STORAGE_BUCKET: "ci-storage",
  ASSET_STORAGE_ENDPOINT: `http://127.0.0.1:${address.port}`,
  ASSET_STORAGE_REGION: "eu-test-1", ASSET_STORAGE_ACCESS_KEY_ID: "ci-access",
  ASSET_STORAGE_SECRET_ACCESS_KEY: "synthetic-ci-only-secret", NODE_ENV: "test"
});
try {
  const { uploadStorage } = await import(`../src/upload-storage.js?storage-ci=${Date.now()}`);
  assert.equal(uploadStorage.provider, "s3");
  const key = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174123.png";
  const bytes = Buffer.from("synthetic object-storage bytes");
  const created = await uploadStorage.put(key, bytes, { contentType: "image/png" });
  assert.equal(created.created, true);
  assert.equal(created.size, bytes.length);
  assert.match(created.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual((await uploadStorage.head(key)).size, bytes.length);
  assert.deepEqual((await uploadStorage.get(key)).bytes, bytes);
  await assert.rejects(uploadStorage.put(key, bytes), { message: "UPLOAD_OBJECT_ALREADY_EXISTS" });
  objects.get(key).bytes = Buffer.from("tampered synthetic bytes");
  await assert.rejects(uploadStorage.get(key), { message: "UPLOAD_INTEGRITY_CHECK_FAILED" });
  assert.equal(await uploadStorage.delete(key), true);
  assert.equal(await uploadStorage.delete(key), false);
  const rollbackKey = "123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174124.png";
  const rollbackReceipt = await uploadStorage.put(rollbackKey, bytes, { contentType: "image/png" });
  assert.equal(await uploadStorage.rollbackPut(rollbackKey, { ...rollbackReceipt, key: "another-object.png" }), false,
    "A rollback receipt cannot delete an object under a different key");
  assert.equal(await uploadStorage.rollbackPut(rollbackKey, rollbackReceipt), true);
  await assert.rejects(uploadStorage.head(rollbackKey), error => error.status === 404 || error.code === "ENOENT");
} finally {
  for (const key of keys) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
  server.close();
}
console.log("S3-compatible adapter: local fake endpoint verified SigV4 request shape, private object CRUD, conditional create, metadata and integrity failure. No cloud account or service was used.");

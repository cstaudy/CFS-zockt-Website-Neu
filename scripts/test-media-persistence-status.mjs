import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const source = await readFile(new URL("../src/upload-storage.js", import.meta.url), "utf8");
assert.match(source, /ASSET_UPLOAD_PERSISTENCE_CONFIRMED/);
assert.match(source, /ASSET_STORAGE_PROVIDER/);
assert.match(source, /createS3Adapter|buildS3Adapter/);

const expression = "import { persistentUploadsConfigured } from './src/upload-storage.js'; console.log(persistentUploadsConfigured ? 'true' : 'false');";
const mediaGateExpression = "import { persistentUploadsConfigured, mediaUploadsEnabled } from './src/upload-storage.js'; console.log(JSON.stringify({ persistentUploadsConfigured, mediaUploadsEnabled }));";
const uploadRoot = join(tmpdir(), "cfs-zockt-persistence-status-test");
await mkdir(uploadRoot, { recursive: true });
const baseEnv = { ...process.env, ASSET_UPLOAD_ROOT: uploadRoot, ASSET_STORAGE_PROVIDER: "local" };
delete baseEnv.ASSET_UPLOAD_PERSISTENCE_CONFIRMED;
delete baseEnv.CFS_RELEASE_MODE;
delete baseEnv.CFS_MEDIA_UPLOADS_ENABLED;
delete baseEnv.ASSET_STORAGE_PERSISTENCE_VERIFIED;

const run = env => spawnSync(process.execPath, ["--input-type=module", "-e", expression], {
  cwd: root,
  env,
  encoding: "utf8",
  windowsHide: true
});

const unconfirmed = run(baseEnv);
assert.equal(unconfirmed.status, 0, unconfirmed.stderr);
assert.equal(unconfirmed.stdout.trim(), "false", "a path alone must not claim persistence");

const confirmed = run({ ...baseEnv, ASSET_UPLOAD_PERSISTENCE_CONFIRMED: "YES" });
assert.equal(confirmed.status, 0, confirmed.stderr);
assert.equal(confirmed.stdout.trim(), "true", "explicit operator confirmation must be recognized");

const missingPath = join(tmpdir(), "cfs-zockt-persistence-status-missing");
const missingPathResult = run({ ...baseEnv, ASSET_UPLOAD_ROOT: missingPath, ASSET_UPLOAD_PERSISTENCE_CONFIRMED: "YES" });
assert.equal(missingPathResult.status, 0, missingPathResult.stderr);
assert.equal(missingPathResult.stdout.trim(), "false", "confirmation must not claim a missing directory is persistent");

const incompleteS3 = run({ ...baseEnv, ASSET_STORAGE_PROVIDER: "s3" });
assert.notEqual(incompleteS3.status, 0, "an incomplete S3 provider configuration must fail closed");
assert.match(incompleteS3.stderr, /S3_STORAGE_CONFIGURATION_REQUIRED/);

const bucketCannotSelectS3 = run({ ...baseEnv, ASSET_STORAGE_BUCKET: "configured-but-provider-is-local" });
assert.equal(bucketCannotSelectS3.status, 0, bucketCannotSelectS3.stderr);
assert.equal(bucketCannotSelectS3.stdout.trim(), "false", "a bucket name alone must never activate remote storage");

const gate = env => {
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", mediaGateExpression], {
    cwd: root, env: { ...baseEnv, ...env }, encoding: "utf8", windowsHide: true
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout.trim());
};
assert.deepEqual(gate({ NODE_ENV: "development" }), { persistentUploadsConfigured: false, mediaUploadsEnabled: true },
  "local development keeps the existing local upload workflow");
assert.deepEqual(gate({ NODE_ENV: "development", CFS_MEDIA_UPLOADS_ENABLED: "false" }), { persistentUploadsConfigured: false, mediaUploadsEnabled: false },
  "an explicit disable switch closes local media writes");
assert.deepEqual(gate({ NODE_ENV: "production", CFS_RELEASE_MODE: "yes" }), { persistentUploadsConfigured: false, mediaUploadsEnabled: false },
  "release mode must disable uploads when persistence is not configured");
assert.deepEqual(gate({ NODE_ENV: "production" }), { persistentUploadsConfigured: false, mediaUploadsEnabled: false },
  "production must default to the protected release gate");
assert.deepEqual(gate({ NODE_ENV: "test", RENDER: "true" }), { persistentUploadsConfigured: false, mediaUploadsEnabled: false },
  "hosted services must default to the protected release gate");
assert.deepEqual(gate({ NODE_ENV: "production", CFS_RELEASE_MODE: "yes", CFS_MEDIA_UPLOADS_ENABLED: "true", ASSET_STORAGE_PERSISTENCE_VERIFIED: "yes" }), { persistentUploadsConfigured: false, mediaUploadsEnabled: false },
  "operator flag cannot override an unconfigured storage target");
assert.deepEqual(gate({ NODE_ENV: "production", CFS_RELEASE_MODE: "yes", CFS_MEDIA_UPLOADS_ENABLED: "true", ASSET_STORAGE_PERSISTENCE_VERIFIED: "yes", ASSET_UPLOAD_PERSISTENCE_CONFIRMED: "yes" }), { persistentUploadsConfigured: true, mediaUploadsEnabled: true },
  "release uploads require both configured persistence and explicit verification");

const serverSource = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(serverSource, /if \(!mediaUploadsEnabled\)/);
assert.match(serverSource, /if\(!mediaUploadsEnabled\)return json\(res,503,\{error:"MEDIA_UPLOADS_DISABLED"/);

const s3Contract = spawnSync(process.execPath, ["scripts/test-upload-storage-s3.mjs"], {
  cwd: root, env: process.env, encoding: "utf8", windowsHide: true
});
assert.equal(s3Contract.status, 0, s3Contract.stderr || s3Contract.stdout);
const accessContract = spawnSync(process.execPath, ["scripts/test-storage-access.mjs"], {
  cwd: root, env: process.env, encoding: "utf8", windowsHide: true
});
assert.equal(accessContract.status, 0, accessContract.stderr || accessContract.stdout);

console.log("Media persistence status: local mount confirmation and S3 provider configuration are separate; release uploads fail closed until explicit persistence verification; local dev remains available; bucket name alone never activates remote storage.");

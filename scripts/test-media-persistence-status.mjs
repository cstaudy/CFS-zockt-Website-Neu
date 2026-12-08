import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const source = await readFile(new URL("../src/upload-storage.js", import.meta.url), "utf8");
assert.match(source, /ASSET_UPLOAD_PERSISTENCE_CONFIRMED/);
assert.match(source, /configured && configuredPathIsDirectory && String\(process\.env\.ASSET_UPLOAD_PERSISTENCE_CONFIRMED/);

const expression = "import { persistentUploadsConfigured } from './src/upload-storage.js'; console.log(persistentUploadsConfigured ? 'true' : 'false');";
const uploadRoot = join(tmpdir(), "cfs-zockt-persistence-status-test");
await mkdir(uploadRoot, { recursive: true });
const baseEnv = { ...process.env, ASSET_UPLOAD_ROOT: uploadRoot };
delete baseEnv.ASSET_UPLOAD_PERSISTENCE_CONFIRMED;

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

const unsupportedProvider = run({ ...baseEnv, ASSET_STORAGE_PROVIDER: "s3" });
assert.notEqual(unsupportedProvider.status, 0, "an unimplemented storage provider must fail closed");
assert.match(unsupportedProvider.stderr, /ASSET_STORAGE_PROVIDER_UNSUPPORTED/);

const unsupportedBucket = run({ ...baseEnv, ASSET_STORAGE_BUCKET: "configured-but-not-wired" });
assert.notEqual(unsupportedBucket.status, 0, "a bucket must not silently fall back to local storage");
assert.match(unsupportedBucket.stderr, /ASSET_STORAGE_BUCKET_UNSUPPORTED/);

console.log("Media persistence status: local path and durable-volume confirmation are separated; unsupported provider/bucket configuration fails closed; no provider action performed.");

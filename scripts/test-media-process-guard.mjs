import assert from "node:assert/strict";
import process from "node:process";
import { mediaProcessTimeoutMs, runMediaProcess } from "../src/publisher-pipeline.js";

assert.equal(mediaProcessTimeoutMs(), 15 * 60 * 1000);
process.env.CFS_MEDIA_PROCESS_TIMEOUT_MS = "1";
assert.equal(mediaProcessTimeoutMs(), 1_000, "timeouts must never be configured below one second");
process.env.CFS_MEDIA_PROCESS_TIMEOUT_MS = "999999999";
assert.equal(mediaProcessTimeoutMs(), 30 * 60 * 1000);
delete process.env.CFS_MEDIA_PROCESS_TIMEOUT_MS;

await assert.rejects(
  runMediaProcess(process.execPath, ["-e", "setTimeout(() => {}, 5000)"], undefined, 1_000),
  error => error?.code === "MEDIA_PROCESSOR_TIMEOUT"
);
await assert.rejects(
  runMediaProcess(process.execPath, ["-e", "process.exit(7)"], undefined, 5_000),
  error => error?.code === "MEDIA_PROCESSOR_FAILED" && error?.exitCode === 7
);
console.log("Native media process guard: bounded timeout, termination and non-zero exit handling passed.");

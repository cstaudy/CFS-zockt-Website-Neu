import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { runOwnedProcess } from "./lib/owned-process.mjs";

function fakeChild(pid = 43127) {
  const child = new EventEmitter();
  child.pid = pid;
  child.exitCode = null;
  child.signalCode = null;
  child.killCalls = [];
  child.kill = signal => { child.killCalls.push(signal); return true; };
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  return child;
}

let spawnOptions;
const successfulChild = fakeChild();
const success = await runOwnedProcess("fake-process.exe", ["--safe"], {
  platform: "win32",
  timeoutMs: 1000,
  spawnProcess: (_file, _args, options) => {
    spawnOptions = options;
    queueMicrotask(() => {
      successfulChild.exitCode = 0;
      successfulChild.emit("close", 0, null);
    });
    return successfulChild;
  }
});
assert.deepEqual(success, { code: 0, signal: null, timedOut: false });
assert.equal(spawnOptions.stdio, "inherit", "Inherited streams must not leave captured pipe handles open.");
assert.equal(spawnOptions.detached, false, "Windows processes must not create an untracked process group.");
assert.equal(spawnOptions.windowsHide, true);

const capturedChild = fakeChild();
const captured = await runOwnedProcess("initdb.exe", [], {
  platform: "win32", timeoutMs: 1000, captureOutput: true, maxOutputChars: 256,
  spawnProcess: (_file, _args, options) => {
    spawnOptions = options;
    queueMicrotask(() => {
      capturedChild.stdout.write("stdout diagnostic\n");
      capturedChild.stderr.write("x".repeat(400));
      capturedChild.exitCode = 1;
      capturedChild.emit("close", 1, null);
    });
    return capturedChild;
  }
});
assert.deepEqual(spawnOptions.stdio, ["ignore", "pipe", "pipe"]);
assert.equal(captured.code, 1);
assert.equal(captured.stdout, "stdout diagnostic\n");
assert.equal(captured.stderr.length, 256, "Captured native output must retain only its bounded tail.");

const timedChild = fakeChild();
let terminationCalls = 0;
const timeout = await runOwnedProcess("fake-browser-test.exe", [], {
  platform: "win32",
  timeoutMs: 5,
  spawnProcess: () => timedChild,
  terminateTree: async child => {
    assert.equal(child, timedChild);
    terminationCalls += 1;
    child.signalCode = "SIGTERM";
    child.emit("close", null, "SIGTERM");
    return true;
  }
});
assert.deepEqual(timeout, { code: null, signal: "SIGTERM", timedOut: true });
assert.equal(terminationCalls, 1, "A timeout must terminate the specifically owned child tree.");

const failedChild = fakeChild();
const spawnFailure = new Error("synthetic spawn failure");
await assert.rejects(runOwnedProcess("missing.exe", [], {
  platform: "win32",
  timeoutMs: 1000,
  spawnProcess: () => {
    queueMicrotask(() => failedChild.emit("error", spawnFailure));
    return failedChild;
  }
}), /synthetic spawn failure/);
assert.throws(() => runOwnedProcess("fake", [], { timeoutMs: 0 }), /INVALID_CHILD_TIMEOUT/);

console.log("Owned process runner: inherited output, opt-in bounded capture, close handling, timeout/tree termination and spawn errors passed.");

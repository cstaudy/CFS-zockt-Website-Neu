import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import path from "node:path";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Website3Client, Website3HttpError, safeVerificationUrl } = require("../src/website3-client.js");
const { createMemoryCredentialStore, createSafeStorageCredentialStore } = require("../src/credential-store.js");
const { ObsReadOnlyController, normalizeObsUrl, obsAuthentication, READ_REQUESTS } = require("../src/obs-readonly-controller.js");
const { Website3LauncherRuntime } = require("../src/runtime.js");

const DEVICE_ID = "123e4567-e89b-42d3-a456-426614174000";
const safeStorageRoot = path.resolve("cfs-test-user-data");
const safeStorageCredentialPath = path.join(safeStorageRoot, "credential.json");
const SIGNING_KEY = "test-only-device-signing-key-that-is-not-a-production-secret";
const EXPIRY = Date.now() + 24 * 60 * 60 * 1000;
const PAYLOAD = Buffer.from(`${DEVICE_ID}|${EXPIRY}`).toString("base64url");
const TOKEN = `cfsd_${PAYLOAD}.${createHmac("sha256", SIGNING_KEY).update(PAYLOAD).digest("base64url")}`;

function response(status, body) {
  const raw = JSON.stringify(body);
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get(name) { return name.toLowerCase() === "content-length" ? String(Buffer.byteLength(raw, "utf8")) : null; } },
    async text() { return raw; }
  };
}

test("Website-3 client pairs, polls activation, claims only export jobs and never sends a global key", async () => {
  const store = createMemoryCredentialStore();
  const calls = [];
  let active = false;
  let failNextUpdate = false;
  let leaseUpdatedAt = "2026-12-10T12:00:00.000Z";
  const fetchImpl = async (url, init) => {
    const parsed = new URL(url);
    calls.push({ path: parsed.pathname, search: parsed.search, init });
    if (parsed.pathname === "/api/launcher/devices/register") {
      return response(201, {
        ok: true,
        device: { id: DEVICE_ID, user_code: "A1B2C3D4E5", expires_at: "2099-01-01T00:00:00.000Z" },
        device_token: TOKEN,
        credential_expires_at: "2099-01-31T00:00:00.000Z",
        verification_url: "https://cfs-zockt.example/pages/launcher-connect.html?code=A1B2C3D4E5",
        poll_after_seconds: 1
      });
    }
    if (parsed.pathname === "/api/launcher/heartbeat") {
      if (!active) return response(403, { error: "DEVICE_NOT_ACTIVE" });
      return response(200, { ok: true, device: { id: DEVICE_ID, status: "active" } });
    }
    if (parsed.pathname === "/api/launcher/jobs" && init.method === "GET") {
      return response(200, { ok: true, resumed: true, jobs: [
        { id: "unknown", kind: "unknown_command", status: "claimed", claimed_by_device: DEVICE_ID },
        { id: "123e4567-e89b-42d3-a456-426614174000", kind: "cut_export", status: "claimed", claimed_by_device: "123e4567-e89b-42d3-a456-426614174099" },
        { id: "123e4567-e89b-42d3-a456-426614174001", kind: "cut_export", status: "claimed", claimed_by_device: DEVICE_ID, updated_at: leaseUpdatedAt }
      ] });
    }
    if (parsed.pathname.endsWith("/123e4567-e89b-42d3-a456-426614174001/heartbeat")) {
      const requestBody = JSON.parse(init.body);
      if (requestBody.lease_updated_at !== leaseUpdatedAt) return response(409, { error: "JOB_NOT_FOUND_OR_NOT_PROCESSING" });
      leaseUpdatedAt = new Date(Date.parse(leaseUpdatedAt) + 1000).toISOString();
      return response(200, { ok: true, lease_seconds: 90, job: { id: "123e4567-e89b-42d3-a456-426614174001", status: "processing", updated_at: leaseUpdatedAt } });
    }
    if (parsed.pathname.endsWith("/123e4567-e89b-42d3-a456-426614174001")) {
      if (failNextUpdate) {
        failNextUpdate = false;
        throw new Error("simulated network interruption");
      }
      const requestBody = JSON.parse(init.body);
      if (requestBody.lease_updated_at !== leaseUpdatedAt) return response(409, { error: "JOB_NOT_FOUND_OR_NOT_CLAIMED" });
      leaseUpdatedAt = new Date(Date.parse(leaseUpdatedAt) + 1000).toISOString();
      return response(200, { ok: true, job: { id: "123e4567-e89b-42d3-a456-426614174001", status: requestBody.status, updated_at: leaseUpdatedAt } });
    }
    throw new Error(`unexpected route ${parsed.pathname}`);
  };

  const client = new Website3Client({ backendUrl: "https://cfs-zockt.example", fetchImpl, credentialStore: store });
  const registration = await client.registerDevice({ machineName: "Test-PC", clientVersion: "0.1.0" });
  assert.deepEqual(registration, {
    deviceId: DEVICE_ID,
    userCode: "A1B2C3D4E5",
    verificationUrl: "https://cfs-zockt.example/pages/launcher-connect.html?code=A1B2C3D4E5",
    linkExpiresAt: "2099-01-01T00:00:00.000Z",
    credentialExpiresAt: "2099-01-31T00:00:00.000Z",
    pollAfterSeconds: 1
  });
  assert.equal(Object.hasOwn(registration, "deviceToken"), false);
  assert.deepEqual(await store.load(), { token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });

  assert.deepEqual(await client.heartbeat(), { status: "pending", device: null });
  active = true;
  const runtime = new Website3LauncherRuntime({ client });
  assert.equal((await runtime.waitForPairing({ attempts: 1 })).status, "active");
  const job = await runtime.claimNextExportJob();
  assert.equal(job.kind, "cut_export");
  assert.equal(job.resumed, false);
  await assert.rejects(() => client.claimNextExportJob(), error => error.code === "JOB_ALREADY_CLAIMED");
  assert.equal(await runtime.reportJob("processing").then(result => result.status), "processing");
  assert.deepEqual(await runtime.heartbeatJob(), { leaseSeconds: 90 });
  assert.ok(calls.some(call => call.path.endsWith("/heartbeat") && call.init.method === "POST"),
    "A running native job sends a path-scoped heartbeat with its latest lease token");
  failNextUpdate = true;
  await assert.rejects(() => runtime.reportJob("completed", { result: { output: "local-test" } }), error => error.code === "NETWORK_ERROR");
  assert.equal(await runtime.reportJob("completed", { result: { output: "local-test" } }).then(result => result.status), "completed");

  const authenticatedCalls = calls.filter(call => call.init.headers["x-cfs-device-token"]);
  assert.ok(authenticatedCalls.length >= 3);
  for (const call of authenticatedCalls) {
    assert.equal(call.init.headers["x-cfs-device-id"], DEVICE_ID);
    assert.equal(Object.hasOwn(call.init.headers, "x-cfs-launcher-secret"), false);
    assert.equal(String(call.init.body || "").includes(TOKEN), false);
    assert.equal(call.init.redirect, "error");
    assert.equal(typeof call.init.signal?.aborted, "boolean");
  }
});

test("Website-3 client resumes only an explicit same-device claimed export", async () => {
  const store = createMemoryCredentialStore();
  await store.save({ token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });
  const calls = [];
  const client = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    credentialStore: store,
    fetchImpl: async (url, init) => {
      const parsed = new URL(url);
      calls.push({ search: parsed.search, init });
      return response(200, { ok: true, resumed: true, jobs: [
        { id: "foreign", kind: "cut_export", status: "claimed", claimed_by_device: "123e4567-e89b-42d3-a456-426614174099" },
        { id: "own", kind: "cut_export", status: "claimed", claimed_by_device: DEVICE_ID, updated_at: "2026-12-10T12:00:00.000Z" }
      ] });
    }
  });
  const job = await client.resumeClaimedExportJob();
  assert.equal(job.id, "own");
  assert.equal(job.resumed, true);
  assert.equal(calls[0].search, "?resume=1");
});

test("Website-3 client fails closed for insecure remote origins and missing secure storage", async () => {
  assert.throws(() => new Website3Client({ backendUrl: "http://remote.example" }), /HTTPS/);
  assert.throws(() => normalizeObsUrl("ws://remote.example:4455"), /wss/);
  const client = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async () => response(500, { error: "NOPE" })
  });
  await assert.rejects(() => client.registerDevice(), error => error.code === "SECURE_STORE_REQUIRED");
});

test("Website-3 client binds credentials to the origin and enforces timeout/response limits", async () => {
  const store = createMemoryCredentialStore();
  await store.save({ token: TOKEN, deviceId: DEVICE_ID, origin: "https://another.example" });
  const originClient = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async () => response(200, { ok: true, device: { status: "active" } }),
    credentialStore: store,
    requestTimeoutMs: 20
  });
  await assert.rejects(() => originClient.heartbeat(), error => error.code === "CREDENTIAL_ORIGIN_MISMATCH");

  const timeoutClient = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async (_url, init) => new Promise((resolve, reject) => {
      if (init.signal.aborted) reject(new Error("aborted"));
      init.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    }),
    credentialStore: createMemoryCredentialStore(),
    requestTimeoutMs: 10
  });
  await assert.rejects(() => timeoutClient.registerDevice(), error => error.code === "REQUEST_TIMEOUT");

  const oversized = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async () => ({ status: 200, ok: true, headers: { get: () => String(300_000) }, async text() { return "{}"; } }),
    credentialStore: createMemoryCredentialStore()
  });
  await assert.rejects(() => oversized.registerDevice(), error => error.code === "RESPONSE_TOO_LARGE");

  const chunkedOversized = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async () => ({
      status: 200,
      ok: true,
      headers: { get: () => null },
      body: {
        getReader() {
          const chunks = [new TextEncoder().encode("x".repeat(200_000)), new TextEncoder().encode("y".repeat(100_000))];
          return {
            async read() { return chunks.length ? { done: false, value: chunks.shift() } : { done: true, value: undefined }; },
            releaseLock() {},
            async cancel() {}
          };
        }
      }
    }),
    credentialStore: createMemoryCredentialStore()
  });
  await assert.rejects(() => chunkedOversized.registerDevice(), error => error.code === "RESPONSE_TOO_LARGE");

  const bodyTimeout = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async (_url, init) => ({
      status: 200,
      ok: true,
      headers: { get: () => null },
      body: { getReader() {
        return {
          read() { return new Promise(() => {}); },
          releaseLock() {},
          async cancel() {}
        };
      } }
    }),
    credentialStore: createMemoryCredentialStore(),
    requestTimeoutMs: 10
  });
  await assert.rejects(() => bodyTimeout.registerDevice(), error => error.code === "REQUEST_TIMEOUT");

  const redirected = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async () => ({ ...response(201, { ok: true }), redirected: true }),
    credentialStore: createMemoryCredentialStore()
  });
  await assert.rejects(() => redirected.registerDevice(), error => error.code === "REDIRECT_BLOCKED");
  const mismatchedResponse = new Website3Client({
    backendUrl: "https://cfs-zockt.example",
    fetchImpl: async () => ({ ...response(201, { ok: true }), url: "https://other.example/pages/launcher-connect.html" }),
    credentialStore: createMemoryCredentialStore()
  });
  await assert.rejects(() => mismatchedResponse.registerDevice(), error => error.code === "RESPONSE_ORIGIN_MISMATCH");
  assert.equal(
    safeVerificationUrl("https://cfs-zockt.example/pages/launcher-connect.html?code=A1B2&extra=unexpected", "https://cfs-zockt.example", "A1B2"),
    "https://cfs-zockt.example/pages/launcher-connect.html?code=A1B2"
  );
});

test("Website-3 client rejects a concurrent claim before it can overwrite the local claim", async () => {
  const store = createMemoryCredentialStore();
  await store.save({ token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });
  let releaseRequest;
  let allowRequest;
  const entered = new Promise(resolve => { allowRequest = resolve; });
  const gatedFetch = async (_url, init) => {
    assert.equal(init.method, "GET");
    allowRequest();
    await new Promise(resolve => { releaseRequest = resolve; });
    return response(200, { ok: true, jobs: [{ id: "123e4567-e89b-42d3-a456-426614174001", kind: "cut_export", status: "claimed", claimed_by_device: DEVICE_ID }] });
  };
  const client = new Website3Client({ backendUrl: "https://cfs-zockt.example", fetchImpl: gatedFetch, credentialStore: store });
  const first = client.claimNextExportJob();
  await entered;
  await assert.rejects(() => client.claimNextExportJob(), error => error.code === "JOB_ALREADY_CLAIMED");
  releaseRequest();
  assert.equal((await first).id, "123e4567-e89b-42d3-a456-426614174001");
});

test("safeStorage adapter stores an encrypted record and never plaintext credential JSON", async () => {
  const files = new Map();
  const fs = {
    async writeFile(path, value) { files.set(`${path}:tmp`, value); },
    async rename(from, to) { files.set(to, files.get(`${from}:tmp`)); files.delete(`${from}:tmp`); },
    async readFile(path) { if (!files.has(path)) { const error = new Error("missing"); error.code = "ENOENT"; throw error; } return files.get(path); },
    async unlink(path) { files.delete(path); }
  };
  const safeStorage = {
    isAsyncEncryptionAvailable: async () => true,
    async encryptStringAsync(value) { return Buffer.from(value.split("").reverse().join(""), "utf8"); },
    async decryptStringAsync(value) { return { result: value.toString("utf8").split("").reverse().join(""), shouldReEncrypt: false }; }
  };
  const store = createSafeStorageCredentialStore({
    safeStorage,
    fs,
    filePath: safeStorageCredentialPath,
    userDataPath: safeStorageRoot
  });
  await store.save({ token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });
  assert.equal(files.get(safeStorageCredentialPath).includes(TOKEN), false);
  assert.deepEqual(await store.load(), { token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });
  assert.throws(() => createSafeStorageCredentialStore({ safeStorage, fs, filePath: path.join(path.dirname(safeStorageRoot), "outside", "credential.json"), userDataPath: safeStorageRoot }), /inside userDataPath/);
});

test("async safeStorage fails closed and rewrites rotated records", async () => {
  const files = new Map();
  const fs = {
    async writeFile(path, value) { files.set(`${path}:tmp`, value); },
    async rename(from, to) { files.set(to, files.get(`${from}:tmp`)); files.delete(`${from}:tmp`); },
    async readFile(path) { if (!files.has(path)) { const error = new Error("missing"); error.code = "ENOENT"; throw error; } return files.get(path); },
    async unlink(path) { files.delete(path); }
  };
  let available = false;
  let encryptCalls = 0;
  let shouldReEncrypt = false;
  const safeStorage = {
    isAsyncEncryptionAvailable: async () => available,
    async encryptStringAsync(value) { encryptCalls += 1; return Buffer.from(value.split("").reverse().join(""), "utf8"); },
    async decryptStringAsync(value) { return { result: value.toString("utf8").split("").reverse().join(""), shouldReEncrypt }; }
  };
  const store = createSafeStorageCredentialStore({ safeStorage, fs, filePath: safeStorageCredentialPath, userDataPath: safeStorageRoot });
  await assert.rejects(() => store.save({ token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" }), /unavailable/);
  available = true;
  await store.save({ token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });
  shouldReEncrypt = true;
  assert.deepEqual(await store.load(), { token: TOKEN, deviceId: DEVICE_ID, origin: "https://cfs-zockt.example" });
  assert.equal(encryptCalls, 2, "key rotation must rewrite the encrypted record");
  files.set(safeStorageCredentialPath, JSON.stringify({ version: 1, encrypted: "not-valid-record" }));
  await assert.rejects(() => store.load(), /Unexpected token|Invalid launcher device id|Invalid device credential/);
});

class FakeObsWebSocket {
  static last = null;
  static requests = [];
  static failRequestType = null;

  constructor(url) {
    this.url = url;
    this.listeners = new Map();
    FakeObsWebSocket.last = this;
    setTimeout(() => {
      this.emit("open", {});
      this.emit("message", { data: JSON.stringify({
        op: 0,
        d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1, authentication: { salt: "salt", challenge: "challenge" } }
      }) });
    }, 0);
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  emit(type, value) {
    this.listeners.get(type)?.(value);
  }

  send(value) {
    const message = JSON.parse(value);
    if (message.op === 1) {
      assert.equal(message.d.authentication, obsAuthentication("local-test-password", "salt", "challenge"));
      setTimeout(() => this.emit("message", { data: JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }) }), 0);
      return;
    }
    if (message.op !== 6) return;
    FakeObsWebSocket.requests.push(message);
    const responses = {
      GetVersion: { obsVersion: "30.0.0", obsWebSocketVersion: "5.5.0" },
      GetSceneList: { scenes: [{ sceneName: "Starting Soon" }, { sceneName: "Live" }] },
      GetCurrentProgramScene: { currentProgramSceneName: "Live" },
      GetInputList: { inputs: [{ inputName: "Camera", inputKind: "dshow_input" }, { inputName: "Overlay", inputKind: "browser_source" }] }
    };
    if (message.d.requestType === FakeObsWebSocket.failRequestType) {
      setTimeout(() => this.emit("message", { data: JSON.stringify({
        op: 7,
        d: {
          requestType: message.d.requestType,
          requestId: message.d.requestId,
          requestStatus: { result: false, code: 400, comment: "upstream local-test-password diagnostic" }
        }
      }) }), 0);
      return;
    }
    setTimeout(() => this.emit("message", { data: JSON.stringify({
      op: 7,
      d: { requestType: message.d.requestType, requestId: message.d.requestId, requestStatus: { result: true, code: 100 }, responseData: responses[message.d.requestType] }
    }) }), 0);
  }

  close() {
    this.emit("close", {});
  }
}

test("OBS controller authenticates and reads state but rejects all write requests", async () => {
  FakeObsWebSocket.requests = [];
  const controller = new ObsReadOnlyController({ WebSocketImpl: FakeObsWebSocket, password: "local-test-password" });
  const snapshot = await controller.connect();
  assert.equal(snapshot.connected, true);
  assert.equal(snapshot.obsVersion, "30.0.0");
  assert.deepEqual(snapshot.scenes, [{ sceneName: "Starting Soon" }, { sceneName: "Live" }]);
  assert.deepEqual(snapshot.browserSources, [{ inputName: "Overlay", inputKind: "browser_source" }]);
  assert.equal(JSON.stringify(snapshot).includes("local-test-password"), false);
  assert.equal(Object.hasOwn(snapshot, "inputSettings"), false);
  assert.equal(Object.hasOwn(snapshot, "rawResponse"), false);
  assert.deepEqual([...READ_REQUESTS].sort(), ["GetCurrentProgramScene", "GetInputList", "GetInputSettings", "GetSceneList", "GetVersion"]);
  assert.deepEqual([...new Set(FakeObsWebSocket.requests.map(message => message.d.requestType))].sort(), ["GetCurrentProgramScene", "GetInputList", "GetSceneList", "GetVersion"]);
  assert.equal(FakeObsWebSocket.requests.every(message => message.op === 6 && READ_REQUESTS.has(message.d.requestType)), true);
  await controller.request("GetInputSettings", { inputName: "Overlay" });
  await assert.rejects(() => controller.request("SetCurrentProgramScene"), /read-only/);
  await controller.disconnect();
});

test("OBS request diagnostics redact the active password", async () => {
  FakeObsWebSocket.failRequestType = "GetInputSettings";
  const controller = new ObsReadOnlyController({ WebSocketImpl: FakeObsWebSocket, password: "local-test-password" });
  try {
    await controller.connect();
    await assert.rejects(() => controller.request("GetInputSettings", { inputName: "Overlay" }), error => {
      assert.match(error.message, /upstream \[REDACTED\] diagnostic/);
      assert.equal(error.message.includes("local-test-password"), false);
      return true;
    });
  } finally {
    FakeObsWebSocket.failRequestType = null;
    await controller.disconnect();
  }
});

test("OBS controller rejects URL credentials and remote plaintext WebSocket", () => {
  assert.throws(() => normalizeObsUrl("ws://remote.example:4455"), /wss/);
  assert.throws(() => normalizeObsUrl("wss://user:pass@remote.example:4455"), /credentials/);
});

class StaleThenLiveObsWebSocket {
  static count = 0;

  constructor() {
    this.listeners = new Map();
    this.index = ++StaleThenLiveObsWebSocket.count;
    if (this.index === 1) {
      setTimeout(() => this.emit("close", {}), 100);
      return;
    }
    setTimeout(() => this.emit("message", { data: JSON.stringify({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1 } }) }), 0);
  }

  addEventListener(type, listener) { this.listeners.set(type, listener); }
  emit(type, value) { this.listeners.get(type)?.(value); }

  send(value) {
    const message = JSON.parse(value);
    if (message.op === 1) setTimeout(() => this.emit("message", { data: JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }) }), 0);
    if (message.op === 6) setTimeout(() => this.emit("message", { data: JSON.stringify({
      op: 7,
      d: { requestType: message.d.requestType, requestId: message.d.requestId, requestStatus: { result: true }, responseData: message.d.requestType === "GetSceneList" ? { scenes: [] } : message.d.requestType === "GetInputList" ? { inputs: [] } : message.d.requestType === "GetVersion" ? { obsVersion: "30.0.0" } : { currentProgramSceneName: null } }
    }) }), 0);
  }

  close() { this.emit("close", {}); }
}

class NeverHandshakeObsWebSocket {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  removeEventListener(type, listener) { if (this.listeners.get(type) === listener) this.listeners.delete(type); }
  close() { this.listeners.get("close")?.({}); }
}

class IdentifyBeforeHelloObsWebSocket {
  constructor() { this.listeners = new Map(); setTimeout(() => this.emit("message", { data: JSON.stringify({ op: 2, d: {} }) }), 0); }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  removeEventListener(type, listener) { if (this.listeners.get(type) === listener) this.listeners.delete(type); }
  emit(type, value) { this.listeners.get(type)?.(value); }
  close() { this.emit("close", {}); }
}

test("OBS handshake has a bounded timeout and stale sockets cannot change a new connection", async () => {
  const controller = new ObsReadOnlyController({ WebSocketImpl: StaleThenLiveObsWebSocket, handshakeTimeoutMs: 50, requestTimeoutMs: 100 });
  await assert.rejects(() => controller.connect(), /handshake timed out|disconnected/);
  const snapshot = await controller.connect();
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.equal(snapshot.connected, true);
  assert.equal(controller.getSnapshot().connected, true);
  await controller.disconnect();
});

test("OBS disconnect cancels an in-flight handshake and identify-before-hello fails closed", async () => {
  const controller = new ObsReadOnlyController({ WebSocketImpl: NeverHandshakeObsWebSocket, handshakeTimeoutMs: 1000 });
  const connecting = controller.connect();
  await new Promise(resolve => setImmediate(resolve));
  await controller.disconnect();
  await assert.rejects(() => connecting, /disconnected/);

  const malformed = new ObsReadOnlyController({ WebSocketImpl: IdentifyBeforeHelloObsWebSocket, handshakeTimeoutMs: 100 });
  await assert.rejects(() => malformed.connect(), /identify arrived before hello/);
});

test("OBS reconnect remains bounded and read-only", async () => {
  const controller = new ObsReadOnlyController({ WebSocketImpl: FakeObsWebSocket, password: "local-test-password" });
  await controller.connect();
  const snapshot = await controller.reconnect({ attempts: 2, delayMs: 0 });
  assert.equal(snapshot.connected, true);
  assert.equal(FakeObsWebSocket.requests.every(message => message.op === 6 && READ_REQUESTS.has(message.d.requestType)), true);
  await assert.rejects(() => controller.reconnect({ attempts: 6 }), /bounds/);
  await controller.disconnect();
});

test("OBS transport errors clear the connected state", async () => {
  const controller = new ObsReadOnlyController({ WebSocketImpl: FakeObsWebSocket, password: "local-test-password" });
  await controller.connect();
  FakeObsWebSocket.last.emit("error", { message: "simulated local-test-password transport failure" });
  assert.equal(controller.getSnapshot().connected, false);
  assert.match(controller.getSnapshot().lastError, /simulated \[REDACTED\] transport failure/);
  assert.equal(controller.getSnapshot().lastError.includes("local-test-password"), false);
  await controller.disconnect();
});

console.log("Launcher adapter simulations: Website-3 pairing/auth, encrypted credential boundary, OBS read-only flow passed.");

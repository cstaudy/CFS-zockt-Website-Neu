"use strict";

const { createHash, randomUUID } = require("node:crypto");
const { EventEmitter } = require("node:events");

const READ_REQUESTS = new Set(["GetVersion", "GetSceneList", "GetCurrentProgramScene", "GetInputList", "GetInputSettings"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function normalizeObsUrl(value = "ws://127.0.0.1:4455") {
  const url = new URL(value);
  if (!['ws:', 'wss:'].includes(url.protocol)) throw new TypeError("OBS WebSocket URL must use ws or wss");
  if (url.username || url.password || url.search || url.hash) throw new TypeError("OBS URL must not contain credentials or query data");
  if (url.protocol === "ws:" && !LOCAL_HOSTS.has(url.hostname)) throw new TypeError("Remote OBS connections require wss");
  return url.toString();
}

function obsAuthentication(password, salt, challenge) {
  const secret = createHash("sha256").update(`${password}${salt}`).digest("base64");
  return createHash("sha256").update(`${secret}${challenge}`).digest("base64");
}

function sanitizeComment(comment, secrets = []) {
  if (typeof comment !== "string") return "OBS request failed";
  let sanitized = comment;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length > 0) sanitized = sanitized.split(secret).join("[REDACTED]");
  }
  return sanitized.replace(/[\r\n\t]+/g, " ").slice(0, 240);
}

function sanitizedError(error, secrets) {
  const result = new Error(sanitizeComment(error?.message, secrets));
  if (typeof error?.code === "string") result.code = error.code;
  return result;
}

class ObsReadOnlyController extends EventEmitter {
  constructor({ url = "ws://127.0.0.1:4455", password = "", WebSocketImpl = globalThis.WebSocket, requestTimeoutMs = 5000, handshakeTimeoutMs = 5000 } = {}) {
    super();
    this.url = normalizeObsUrl(url);
    if (typeof password !== "string") throw new TypeError("OBS password must be a string");
    if (typeof WebSocketImpl !== "function") throw new TypeError("A WebSocket implementation is required");
    if (!Number.isSafeInteger(requestTimeoutMs) || requestTimeoutMs <= 0 ||
        !Number.isSafeInteger(handshakeTimeoutMs) || handshakeTimeoutMs <= 0) {
      throw new TypeError("OBS timeouts must be positive");
    }
    this.password = password;
    this.WebSocketImpl = WebSocketImpl;
    this.requestTimeoutMs = requestTimeoutMs;
    this.handshakeTimeoutMs = handshakeTimeoutMs;
    this.socket = null;
    this.socketCleanup = null;
    this.handshakeCancel = null;
    this.generation = 0;
    this.pending = new Map();
    this.state = {
      connected: false,
      url: this.url,
      obsVersion: null,
      obsWebSocketVersion: null,
      scenes: [],
      sources: [],
      browserSources: [],
      currentScene: null,
      lastError: null
    };
  }

  getSnapshot() {
    return JSON.parse(JSON.stringify(this.state));
  }

  async connect() {
    if (this.socket) await this.disconnect();
    const generation = ++this.generation;
    const socket = new this.WebSocketImpl(this.url);
    this.socket = socket;
    const connection = { socket, generation, helloReceived: false };
    let cleanupSocket = () => {};
    let cancelHandshake;
    const identified = new Promise((resolve, reject) => {
      let settled = false;
      let handshakeTimer;
      const resolveIdentified = value => {
        if (settled) return;
        settled = true;
        clearTimeout(handshakeTimer);
        if (this.handshakeCancel === cancelHandshake) this.handshakeCancel = null;
        resolve(value);
      };
      const rejectIdentified = error => {
        if (settled) return;
        settled = true;
        clearTimeout(handshakeTimer);
        if (this.handshakeCancel === cancelHandshake) this.handshakeCancel = null;
        reject(error);
      };
      const onOpen = () => this.emit("transport-open");
      const onMessage = event => this._handleMessage(event, resolveIdentified, rejectIdentified, connection);
      const onError = error => {
        if (this.socket !== socket || this.generation !== generation) return;
        const failure = new Error("OBS WebSocket connection failed");
        if (error && typeof error.message === "string") failure.message = `OBS WebSocket connection failed: ${sanitizeComment(error.message, [this.password])}`;
        this.state.connected = false;
        this.state.lastError = failure.message;
        this._failPending(failure);
        if (!settled) rejectIdentified(failure);
        cleanupSocket();
        this.socketCleanup = null;
        this.emit("status", this.getSnapshot());
      };
      const onClose = () => {
        if (this.socket !== socket || this.generation !== generation) return;
        this.state.connected = false;
        if (!this.state.lastError) this.state.lastError = "OBS WebSocket disconnected";
        cleanupSocket();
        this.socketCleanup = null;
        this._failPending(new Error("OBS WebSocket disconnected"));
        if (!settled) rejectIdentified(new Error("OBS WebSocket disconnected"));
        this.emit("status", this.getSnapshot());
      };
      cancelHandshake = () => rejectIdentified(new Error("OBS WebSocket disconnected"));
      this.handshakeCancel = cancelHandshake;
      handshakeTimer = setTimeout(() => {
        const error = new Error("OBS WebSocket handshake timed out");
        this.state.lastError = error.message;
        rejectIdentified(error);
        if (this.socket === socket && this.generation === generation) {
          this.socket = null;
          this.state.connected = false;
          cleanupSocket();
          this.socketCleanup = null;
          this._failPending(error);
          try { socket.close?.(); } catch { /* already closed */ }
          this.emit("status", this.getSnapshot());
        }
      }, this.handshakeTimeoutMs);
      if (typeof socket.addEventListener === "function") {
        socket.addEventListener("open", onOpen);
        socket.addEventListener("message", onMessage);
        socket.addEventListener("error", onError);
        socket.addEventListener("close", onClose);
      } else if (typeof socket.on === "function") {
        // Node ws-compatible implementations commonly expose EventEmitter APIs.
        socket.on("open", onOpen);
        socket.on("message", onMessage);
        socket.on("error", onError);
        socket.on("close", onClose);
      } else {
        rejectIdentified(new TypeError("WebSocket event API is unavailable"));
      }
      cleanupSocket = () => {
        const remove = typeof socket.removeEventListener === "function"
          ? (type, listener) => socket.removeEventListener(type, listener)
          : typeof socket.off === "function"
            ? (type, listener) => socket.off(type, listener)
            : typeof socket.removeListener === "function"
              ? (type, listener) => socket.removeListener(type, listener)
              : null;
        if (!remove) return;
        remove("open", onOpen);
        remove("message", onMessage);
        remove("error", onError);
        remove("close", onClose);
      };
      this.socketCleanup = cleanupSocket;
    });
    try {
      await identified;
      return await this.refresh();
    } catch (error) {
      const safeFailure = sanitizedError(error, [this.password]);
      if (this.socket === socket && this.generation === generation) {
        this.socket = null;
        this.state.connected = false;
        this.state.lastError = safeFailure.message;
        cleanupSocket();
        this.socketCleanup = null;
        this._failPending(safeFailure);
        try { socket.close?.(); } catch { /* already closed */ }
        this.emit("status", this.getSnapshot());
      }
      throw safeFailure;
    }
  }

  async disconnect() {
    const socket = this.socket;
    this.handshakeCancel?.();
    this.handshakeCancel = null;
    this.generation += 1;
    this.socket = null;
    this.state.connected = false;
    this.socketCleanup?.();
    this.socketCleanup = null;
    this._failPending(new Error("OBS WebSocket disconnected"));
    if (socket?.close) {
      try { socket.close(); } catch { /* already closed */ }
    }
    this.emit("status", this.getSnapshot());
  }

  async reconnect({ attempts = 2, delayMs = 250 } = {}) {
    if (!Number.isSafeInteger(attempts) || attempts < 1 || attempts > 5 ||
        !Number.isSafeInteger(delayMs) || delayMs < 0 || delayMs > 5000) {
      throw new TypeError("OBS reconnect bounds are invalid");
    }
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        await this.disconnect();
        return await this.connect();
      } catch (error) {
        lastError = error;
        if (attempt + 1 < attempts && delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
    throw lastError || new Error("OBS reconnect failed");
  }

  async refresh() {
    if (!this.state.connected) throw new Error("OBS is not connected");
    const [version, sceneList, current, inputList] = await Promise.all([
      this.request("GetVersion"),
      this.request("GetSceneList"),
      this.request("GetCurrentProgramScene"),
      this.request("GetInputList")
    ]);
    this.state.obsVersion = version.obsVersion || null;
    this.state.obsWebSocketVersion = version.obsWebSocketVersion || null;
    this.state.scenes = Array.isArray(sceneList.scenes) ? sceneList.scenes.map(scene => ({
      sceneName: typeof scene.sceneName === "string" ? scene.sceneName : ""
    })).filter(scene => scene.sceneName) : [];
    this.state.currentScene = typeof current.currentProgramSceneName === "string" ? current.currentProgramSceneName : null;
    this.state.sources = Array.isArray(inputList.inputs) ? inputList.inputs.map(input => ({
      inputName: typeof input.inputName === "string" ? input.inputName : "",
      inputKind: typeof input.inputKind === "string" ? input.inputKind : ""
    })).filter(input => input.inputName) : [];
    this.state.browserSources = this.state.sources.filter(input => /browser/i.test(input.inputKind));
    this.state.lastError = null;
    this.emit("status", this.getSnapshot());
    return this.getSnapshot();
  }

  async request(requestType, requestData) {
    if (!READ_REQUESTS.has(requestType)) throw new Error("OBS read-only controller rejected a non-read request");
    if (!this.socket || !this.state.connected) throw new Error("OBS is not connected");
    const socket = this.socket;
    const generation = this.generation;
    const requestId = randomUUID();
    const payload = { op: 6, d: { requestType, requestId } };
    if (requestData !== undefined) payload.d.requestData = requestData;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`OBS request timed out: ${requestType}`));
      }, this.requestTimeoutMs);
      this.pending.set(requestId, { resolve, reject, timer, requestType });
      try {
        if (this.socket !== socket || this.generation !== generation) throw new Error("OBS connection changed");
        socket.send(JSON.stringify(payload));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(sanitizedError(error, [this.password]));
      }
    });
  }

  _handleMessage(event, identifyResolve, identifyReject, connection) {
    const { socket, generation } = connection;
    if (this.socket !== socket || this.generation !== generation) return;
    let message;
    try {
      const raw = typeof event === "string" || Buffer.isBuffer(event) ? event : event?.data;
      message = JSON.parse(Buffer.isBuffer(raw) ? raw.toString("utf8") : raw);
    } catch {
      const error = new Error("OBS returned invalid WebSocket data");
      this.state.lastError = error.message;
      identifyReject?.(error);
      this.state.connected = false;
      this._failPending(error);
      try { socket.close?.(); } catch { /* already closed */ }
      this.emit("status", this.getSnapshot());
      return;
    }
    const data = message?.d || {};
    if (message?.op === 0) {
      connection.helloReceived = true;
      if (data.authentication && (typeof data.authentication.salt !== "string" || typeof data.authentication.challenge !== "string")) {
        const error = new Error("OBS returned invalid authentication data");
        this.state.lastError = error.message;
        identifyReject?.(error);
        this.state.connected = false;
        this._failPending(error);
        try { socket.close?.(); } catch { /* already closed */ }
        this.emit("status", this.getSnapshot());
        return;
      }
      if (data.authentication && !this.password) {
        const error = new Error("OBS password is required");
        this.state.lastError = error.message;
        identifyReject?.(error);
        this.state.connected = false;
        this._failPending(error);
        try { socket.close?.(); } catch { /* already closed */ }
        this.emit("status", this.getSnapshot());
        return;
      }
      const identify = {
        op: 1,
        d: {
          rpcVersion: 1,
          eventSubscriptions: 1 | 4
        }
      };
      if (data.authentication) identify.d.authentication = obsAuthentication(this.password, data.authentication.salt, data.authentication.challenge);
      try {
        socket.send(JSON.stringify(identify));
      } catch (error) {
        const safeFailure = sanitizedError(error, [this.password]);
        identifyReject?.(safeFailure);
        this.state.connected = false;
        this.state.lastError = safeFailure.message;
        this._failPending(safeFailure);
        try { socket.close?.(); } catch { /* already closed */ }
        this.emit("status", this.getSnapshot());
      }
      return;
    }
    if (message?.op === 2) {
      if (!connection.helloReceived) {
        const error = new Error("OBS identify arrived before hello");
        this.state.lastError = error.message;
        identifyReject?.(error);
        this.state.connected = false;
        this._failPending(error);
        try { socket.close?.(); } catch { /* already closed */ }
        this.emit("status", this.getSnapshot());
        return;
      }
      this.state.connected = true;
      this.state.lastError = null;
      this.emit("status", this.getSnapshot());
      identifyResolve?.(this.getSnapshot());
      return;
    }
    if (message?.op === 7) {
      const pending = this.pending.get(data.requestId);
      if (!pending) return;
      clearTimeout(pending.timer);
      this.pending.delete(data.requestId);
      if (data.requestStatus?.result !== true) {
        pending.reject(new Error(`OBS ${pending.requestType} failed: ${sanitizeComment(data.requestStatus?.comment, [this.password])}`));
      } else {
        pending.resolve(data.responseData || {});
      }
    }
  }

  _failPending(error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}

module.exports = { ObsReadOnlyController, normalizeObsUrl, obsAuthentication, READ_REQUESTS };

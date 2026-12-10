"use strict";

const { assertRecord } = require("./credential-store.js");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEVICE_TOKEN = /^cfsd_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const DEVICE_REGISTER_PATH = "/api/launcher/devices/register";
const HEARTBEAT_PATH = "/api/launcher/heartbeat";
const JOBS_PATH = "/api/launcher/jobs";
const DEVICE_NOT_ACTIVE = "DEVICE_NOT_ACTIVE";
const DEVICE_LINK_EXPIRED = "DEVICE_LINK_EXPIRED";
const DEVICE_REVOKED = "DEVICE_REVOKED";
const MAX_RESPONSE_BYTES = 256 * 1024;
const DEFAULT_REQUEST_TIMEOUT_MS = 8_000;

class Website3HttpError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.name = "Website3HttpError";
    this.status = status || 0;
    this.code = code || "HTTP_ERROR";
  }
}

function publicErrorCode(value) {
  return typeof value === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(value) ? value : "HTTP_ERROR";
}

function parseResponseText(raw, status) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Website3HttpError("Website returned invalid JSON", { status, code: "INVALID_RESPONSE" });
  }
}

async function readWithAbort(read, signal, onAbort) {
  if (!signal) return read();
  let abortHandler;
  const abortPromise = new Promise((_, reject) => {
    abortHandler = () => {
      try { onAbort?.(); } catch { /* cancellation is best effort */ }
      const error = new Error("Request aborted");
      error.name = "AbortError";
      reject(error);
    };
    if (signal.aborted) abortHandler();
    else signal.addEventListener("abort", abortHandler, { once: true });
  });
  if (signal.aborted) throw new Error("Request aborted");
  try {
    return await Promise.race([Promise.resolve().then(read), abortPromise]);
  } finally {
    signal.removeEventListener("abort", abortHandler);
  }
}

async function readResponsePayload(response, signal) {
  const lengthHeader = response?.headers?.get?.("content-length");
  if (lengthHeader && Number(lengthHeader) > MAX_RESPONSE_BYTES) {
    throw new Website3HttpError("Website response is too large", { status: response.status, code: "RESPONSE_TOO_LARGE" });
  }
  const reader = response?.body?.getReader?.();
  if (reader) {
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const part = await readWithAbort(
          () => reader.read(),
          signal,
          () => { void Promise.resolve(reader.cancel?.()).catch(() => {}); }
        );
        if (part.done) break;
        const chunk = part.value instanceof Uint8Array ? part.value : new Uint8Array(part.value);
        total += chunk.byteLength;
        if (total > MAX_RESPONSE_BYTES) {
          await reader.cancel().catch(() => {});
          throw new Website3HttpError("Website response is too large", { status: response.status, code: "RESPONSE_TOO_LARGE" });
        }
        chunks.push(chunk);
      }
    } finally {
      reader.releaseLock?.();
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return parseResponseText(new TextDecoder().decode(bytes), response.status);
  }
  if (typeof response?.text === "function") {
    const raw = await readWithAbort(() => response.text(), signal);
    if (Buffer.byteLength(raw, "utf8") > MAX_RESPONSE_BYTES) {
      throw new Website3HttpError("Website response is too large", { status: response.status, code: "RESPONSE_TOO_LARGE" });
    }
    return parseResponseText(raw, response.status);
  }
  // A response without a bounded text/body reader is rejected instead of
  // accepting an unbounded json() implementation.
  throw new Website3HttpError("Website returned an invalid response", { status: response?.status, code: "INVALID_RESPONSE" });
}

function normalizeBackendUrl(value) {
  if (typeof value !== "string" || value.trim().length === 0) throw new TypeError("Website URL is required");
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) throw new TypeError("Website URL must not contain credentials or query data");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new TypeError("Launcher traffic requires HTTPS (HTTP is allowed only for localhost tests)");
  }
  return url.origin;
}

function pathAllowed(path) {
  return path === DEVICE_REGISTER_PATH || path === HEARTBEAT_PATH || path === JOBS_PATH ||
    path === `${JOBS_PATH}?resume=1` ||
    /^\/api\/launcher\/jobs\/[0-9a-f-]{36}(?:\/heartbeat)?$/i.test(path);
}

function cleanMachineName(value) {
  return String(value || "Creator PC").trim().slice(0, 120) || "Creator PC";
}

function cleanVersion(value) {
  return String(value || "").trim().slice(0, 80) || null;
}

function safeVerificationUrl(value, backendOrigin, code) {
  const fallback = new URL("/pages/launcher-connect.html", backendOrigin);
  fallback.searchParams.set("code", code);
  if (typeof value !== "string" || value.length === 0) return fallback.toString();
  try {
    const url = new URL(value);
    if (url.origin !== backendOrigin || url.username || url.password || url.hash ||
        url.searchParams.size !== 1 ||
        url.pathname !== "/pages/launcher-connect.html" || url.searchParams.get("code") !== code) return fallback.toString();
    return url.toString();
  } catch {
    return fallback.toString();
  }
}

function normalizedObsStatus(obs) {
  if (obs === undefined || obs === null) return undefined;
  if (!obs || typeof obs !== "object" || Array.isArray(obs)) throw new TypeError("OBS status must be an object");
  const result = {};
  if (obs.connected !== undefined) {
    if (typeof obs.connected !== "boolean") throw new TypeError("OBS connected status must be boolean");
    result.connected = obs.connected;
  }
  if (obs.version !== undefined && obs.version !== null) {
    if (typeof obs.version !== "string") throw new TypeError("OBS version must be a string");
    result.version = obs.version.slice(0, 40);
  }
  return result;
}

class Website3Client {
  constructor({ backendUrl, fetchImpl = globalThis.fetch, credentialStore, requestTimeoutMs = DEFAULT_REQUEST_TIMEOUT_MS } = {}) {
    this.backendOrigin = normalizeBackendUrl(backendUrl);
    if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required");
    if (!Number.isSafeInteger(requestTimeoutMs) || requestTimeoutMs <= 0) throw new TypeError("Request timeout must be positive");
    this.fetchImpl = fetchImpl;
    this.credentialStore = credentialStore;
    this.requestTimeoutMs = requestTimeoutMs;
    this.credential = null;
    this.claimedJobId = null;
    this.claimedJobLeaseUpdatedAt = null;
    this.claimInFlight = false;
  }

  async _loadCredential() {
    if (this.credential) return this.credential;
    if (!this.credentialStore || typeof this.credentialStore.load !== "function") {
      throw new Website3HttpError("Secure launcher credential storage is unavailable", { code: "SECURE_STORE_REQUIRED" });
    }
    const record = await this.credentialStore.load();
    if (!record) throw new Website3HttpError("Launcher device is not registered", { code: "DEVICE_NOT_REGISTERED" });
    this.credential = assertRecord(record);
    if (this.credential.origin !== this.backendOrigin) {
      this.credential = null;
      throw new Website3HttpError("Launcher credential belongs to another website", { code: "CREDENTIAL_ORIGIN_MISMATCH" });
    }
    return this.credential;
  }

  async _request(path, { method = "GET", body, authenticated = false } = {}) {
    if (!pathAllowed(path)) throw new TypeError("Unsupported Website-3 launcher endpoint");
    const headers = { accept: "application/json" };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (authenticated) {
      const credential = await this._loadCredential();
      // Website 3 accepts a per-device credential. No global bridge key is
      // ever stored, sent, or exposed by this client.
      headers["x-cfs-device-id"] = credential.deviceId;
      headers["x-cfs-device-token"] = credential.token;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
    let response;
    let payload;
    try {
      response = await this.fetchImpl(`${this.backendOrigin}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error",
        signal: controller.signal
      });
      if (response?.redirected === true) {
        throw new Website3HttpError("Website redirect was refused", { code: "REDIRECT_BLOCKED" });
      }
      if (typeof response?.url === "string" && response.url.length > 0) {
        let responseOrigin;
        try { responseOrigin = new URL(response.url).origin; } catch {
          throw new Website3HttpError("Website returned an invalid response URL", { code: "INVALID_RESPONSE" });
        }
        if (responseOrigin !== this.backendOrigin) {
          throw new Website3HttpError("Website response origin mismatch", { code: "RESPONSE_ORIGIN_MISMATCH" });
        }
      }
      payload = await readResponsePayload(response, controller.signal);
    } catch (error) {
      if (error instanceof Website3HttpError) throw error;
      if (controller.signal.aborted) throw new Website3HttpError("Website request timed out", { code: "REQUEST_TIMEOUT" });
      throw new Website3HttpError("Website connection failed", { code: "NETWORK_ERROR" });
    } finally {
      clearTimeout(timeout);
    }
    if (!response.ok) {
      const code = publicErrorCode(payload?.error);
      throw new Website3HttpError(code === "HTTP_ERROR" ? "Website request failed" : code, { status: response.status, code });
    }
    return payload || {};
  }

  async registerDevice({ machineName, clientVersion } = {}) {
    if (!this.credentialStore || typeof this.credentialStore.save !== "function") {
      throw new Website3HttpError("Secure launcher credential storage is unavailable", { code: "SECURE_STORE_REQUIRED" });
    }
    const data = await this._request(DEVICE_REGISTER_PATH, {
      method: "POST",
      body: { machine_name: cleanMachineName(machineName), client_version: cleanVersion(clientVersion) }
    });
    const deviceId = data?.device?.id;
    const token = data?.device_token;
    const userCode = data?.device?.user_code || data?.device?.device_code;
    if (!UUID.test(String(deviceId || "")) || typeof token !== "string" || !DEVICE_TOKEN.test(token) || typeof userCode !== "string") {
      throw new Website3HttpError("Website returned an invalid device credential", { code: "INVALID_DEVICE_CREDENTIAL" });
    }
    const record = assertRecord({ token, deviceId, origin: this.backendOrigin });
    await this.credentialStore.save(record);
    this.credential = record;
    this.claimedJobId = null;
    this.claimedJobLeaseUpdatedAt = null;
    return {
      deviceId: record.deviceId,
      userCode,
      verificationUrl: safeVerificationUrl(data.verification_url, this.backendOrigin, userCode),
      linkExpiresAt: data?.device?.expires_at || null,
      credentialExpiresAt: data?.credential_expires_at || null,
      pollAfterSeconds: Number(data?.poll_after_seconds) || 3
    };
  }

  async heartbeat(obs) {
    const body = {};
    const status = normalizedObsStatus(obs);
    if (status !== undefined) body.obs = status;
    try {
      const data = await this._request(HEARTBEAT_PATH, { method: "POST", body, authenticated: true });
      if (data?.ok !== true || data?.device?.status !== "active") {
        throw new Website3HttpError("Website returned an invalid heartbeat state", { code: "INVALID_HEARTBEAT_RESPONSE" });
      }
      return { status: "active", device: data.device };
    } catch (error) {
      if (error.code === DEVICE_NOT_ACTIVE && error.status === 403) {
        return { status: "pending", device: null };
      }
      if (error.code === DEVICE_LINK_EXPIRED && error.status === 410) {
        return { status: "expired", device: null };
      }
      if (error.code === DEVICE_REVOKED && error.status === 403) {
        return { status: "revoked", device: null };
      }
      throw error;
    }
  }

  async waitForActivation({ attempts = 20, intervalMs = 3000, sleep = delay } = {}) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const result = await this.heartbeat();
      if (result.status === "active") return result;
      if (result.status !== "pending") {
        throw new Website3HttpError(`Launcher pairing is ${result.status}`, { code: `DEVICE_${String(result.status).toUpperCase()}` });
      }
      if (attempt + 1 < attempts) await sleep(intervalMs);
    }
    throw new Website3HttpError("Launcher device pairing timed out", { code: "DEVICE_LINK_TIMEOUT" });
  }

  async claimNextExportJob() {
    return this._claimExportJob(false);
  }

  async resumeClaimedExportJob() {
    return this._claimExportJob(true);
  }

  async _claimExportJob(resume) {
    if (this.claimedJobId || this.claimInFlight) {
      throw new Website3HttpError("An export job is already claimed or being claimed", { code: "JOB_ALREADY_CLAIMED" });
    }
    this.claimInFlight = true;
    try {
      const data = await this._request(resume ? `${JOBS_PATH}?resume=1` : JOBS_PATH, { authenticated: true });
      const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
      // Unknown job kinds are deliberately ignored. This adapter never turns a
      // server response into an automatic local process.
      const job = jobs.find(candidate => candidate && candidate.kind === "cut_export" && candidate.status === "claimed" && candidate.claimed_by_device === this.credential?.deviceId) || null;
      this.claimedJobId = job?.id || null;
      this.claimedJobLeaseUpdatedAt = job?.updated_at || null;
      return job ? { ...job, resumed: resume && data?.resumed === true } : null;
    } finally {
      this.claimInFlight = false;
    }
  }

  async updateClaimedJob(status, { result = null, error = null } = {}) {
    if (!this.claimedJobId) throw new Website3HttpError("No claimed export job", { code: "JOB_NOT_CLAIMED" });
    if (!["processing", "completed", "failed", "canceled"].includes(status)) throw new TypeError("Invalid job status");
    const jobId = this.claimedJobId;
    const data = await this._request(`${JOBS_PATH}/${jobId}`, {
      method: "PUT",
      body: { status, result, error, lease_updated_at: this.claimedJobLeaseUpdatedAt },
      authenticated: true
    });
    if (["completed", "failed", "canceled"].includes(status)) {
      this.claimedJobId = null;
      this.claimedJobLeaseUpdatedAt = null;
    } else {
      this.claimedJobLeaseUpdatedAt = data?.job?.updated_at || this.claimedJobLeaseUpdatedAt;
    }
    return data?.job || null;
  }

  async heartbeatClaimedJob() {
    if (!this.claimedJobId) throw new Website3HttpError("No claimed export job", { code: "JOB_NOT_CLAIMED" });
    const data = await this._request(`${JOBS_PATH}/${this.claimedJobId}/heartbeat`, {
      method: "POST", body: { lease_updated_at: this.claimedJobLeaseUpdatedAt }, authenticated: true
    });
    if (data?.ok !== true || data?.job?.status !== "processing") {
      throw new Website3HttpError("Website returned an invalid job lease", { code: "INVALID_JOB_LEASE_RESPONSE" });
    }
    this.claimedJobLeaseUpdatedAt = data.job.updated_at || this.claimedJobLeaseUpdatedAt;
    return { leaseSeconds: Number(data.lease_seconds) || null };
  }

  async clearCredential() {
    if (this.credentialStore && typeof this.credentialStore.clear === "function") await this.credentialStore.clear();
    this.credential = null;
    this.claimedJobId = null;
    this.claimedJobLeaseUpdatedAt = null;
  }
}

function delay(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

module.exports = { Website3Client, Website3HttpError, normalizeBackendUrl, safeVerificationUrl, DEVICE_NOT_ACTIVE };

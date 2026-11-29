"use strict";

const { assertRecord } = require("./credential-store.js");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEVICE_TOKEN = /^cfsd_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const DEVICE_REGISTER_PATH = "/api/launcher/devices/register";
const HEARTBEAT_PATH = "/api/launcher/heartbeat";
const JOBS_PATH = "/api/launcher/jobs";
const DEVICE_NOT_ACTIVE = "DEVICE_NOT_ACTIVE";

class Website3HttpError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = "Website3HttpError";
    this.status = status || 0;
    this.code = code || "HTTP_ERROR";
    this.details = details;
  }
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
    /^\/api\/launcher\/jobs\/[0-9a-f-]{36}$/i.test(path);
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
  constructor({ backendUrl, fetchImpl = globalThis.fetch, credentialStore } = {}) {
    this.backendOrigin = normalizeBackendUrl(backendUrl);
    if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required");
    this.fetchImpl = fetchImpl;
    this.credentialStore = credentialStore;
    this.credential = null;
    this.claimedJobId = null;
  }

  async _loadCredential() {
    if (this.credential) return this.credential;
    if (!this.credentialStore || typeof this.credentialStore.load !== "function") {
      throw new Website3HttpError("Secure launcher credential storage is unavailable", { code: "SECURE_STORE_REQUIRED" });
    }
    const record = await this.credentialStore.load();
    if (!record) throw new Website3HttpError("Launcher device is not registered", { code: "DEVICE_NOT_REGISTERED" });
    this.credential = assertRecord(record);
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
    let response;
    try {
      response = await this.fetchImpl(`${this.backendOrigin}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (error) {
      throw new Website3HttpError("Website connection failed", { code: "NETWORK_ERROR", details: error });
    }
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      throw new Website3HttpError(
        typeof payload?.error === "string" ? payload.error : "Website request failed",
        { status: response.status, code: payload?.error, details: payload }
      );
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
    const record = assertRecord({ token, deviceId });
    await this.credentialStore.save(record);
    this.credential = record;
    this.claimedJobId = null;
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
      return { status: data?.device?.status || "active", device: data?.device || null };
    } catch (error) {
      if (error.code === DEVICE_NOT_ACTIVE && error.status === 403) {
        return { status: "pending", device: null };
      }
      throw error;
    }
  }

  async waitForActivation({ attempts = 20, intervalMs = 3000, sleep = delay } = {}) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const result = await this.heartbeat();
      if (result.status === "active") return result;
      if (attempt + 1 < attempts) await sleep(intervalMs);
    }
    throw new Website3HttpError("Launcher device pairing timed out", { code: "DEVICE_LINK_TIMEOUT" });
  }

  async claimNextExportJob() {
    const data = await this._request(JOBS_PATH, { authenticated: true });
    const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
    // Unknown job kinds are deliberately ignored. This adapter never turns a
    // server response into an automatic local process.
    const job = jobs.find(candidate => candidate && candidate.kind === "cut_export" && candidate.status === "claimed") || null;
    this.claimedJobId = job?.id || null;
    return job;
  }

  async updateClaimedJob(status, { result = null, error = null } = {}) {
    if (!this.claimedJobId) throw new Website3HttpError("No claimed export job", { code: "JOB_NOT_CLAIMED" });
    if (!["processing", "completed", "failed", "canceled"].includes(status)) throw new TypeError("Invalid job status");
    const jobId = this.claimedJobId;
    const data = await this._request(`${JOBS_PATH}/${jobId}`, {
      method: "PUT",
      body: { status, result, error },
      authenticated: true
    });
    this.claimedJobId = null;
    return data?.job || null;
  }

  async clearCredential() {
    if (this.credentialStore && typeof this.credentialStore.clear === "function") await this.credentialStore.clear();
    this.credential = null;
    this.claimedJobId = null;
  }
}

function delay(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

module.exports = { Website3Client, Website3HttpError, normalizeBackendUrl, safeVerificationUrl, DEVICE_NOT_ACTIVE };

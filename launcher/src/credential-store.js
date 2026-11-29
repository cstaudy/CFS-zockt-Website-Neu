"use strict";

const path = require("node:path");

const CREDENTIAL_PATTERN = /^cfsd_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function normalizeOrigin(value) {
  if (typeof value !== "string" || value.length === 0) throw new TypeError("Credential origin is required");
  const url = new URL(value);
  const local = LOCAL_HOSTS.has(url.hostname);
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
      (url.protocol !== "https:" && !(local && url.protocol === "http:"))) {
    throw new TypeError("Credential origin must be a secure origin");
  }
  return url.origin;
}

function assertRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new TypeError("A device credential record is required");
  }
  if (typeof record.token !== "string" || record.token.length > 512 || !CREDENTIAL_PATTERN.test(record.token)) {
    throw new TypeError("Invalid device credential");
  }
  if (typeof record.deviceId !== "string" || !DEVICE_ID_PATTERN.test(record.deviceId)) {
    throw new TypeError("Invalid launcher device id");
  }
  return {
    token: record.token,
    deviceId: record.deviceId.toLowerCase(),
    origin: normalizeOrigin(record.origin)
  };
}

/**
 * Adapter boundary for a packaged client. The launcher must inject an
 * OS-backed encrypted implementation (for Electron, safeStorage) rather
 * than writing the token as plaintext. No secret is printed or included in a
 * public snapshot.
 */
function createCredentialStore(adapter) {
  if (!adapter || typeof adapter.save !== "function" || typeof adapter.load !== "function" || typeof adapter.clear !== "function") {
    throw new TypeError("A secure credential store adapter is required");
  }
  return {
    async save(record) {
      await adapter.save(assertRecord(record));
    },
    async load() {
      const record = await adapter.load();
      return record == null ? null : assertRecord(record);
    },
    async clear() {
      await adapter.clear();
    }
  };
}

/**
 * Safe-storage adapter for an Electron main process. The caller supplies
 * Electron's safeStorage and fs/promises so this module remains dependency
 * free and testable without installing Electron.
 */
function createSafeStorageCredentialStore({ safeStorage, fs, filePath, userDataPath }) {
  if (!safeStorage || typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
      typeof safeStorage.encryptStringAsync !== "function" || typeof safeStorage.decryptStringAsync !== "function") {
    throw new TypeError("Electron asynchronous safeStorage is required");
  }
  if (!fs || typeof fs.readFile !== "function" || typeof fs.writeFile !== "function" || typeof fs.unlink !== "function") {
    throw new TypeError("fs/promises is required");
  }
  if (typeof filePath !== "string" || filePath.length === 0) throw new TypeError("Credential path is required");
  if (typeof userDataPath !== "string" || !path.isAbsolute(userDataPath) || !path.isAbsolute(filePath)) {
    throw new TypeError("Credential path must be absolute and rooted in userDataPath");
  }
  const rootPath = path.resolve(userDataPath);
  const resolvedFilePath = path.resolve(filePath);
  const relativePath = path.relative(rootPath, resolvedFilePath);
  if (!relativePath || relativePath === ".." || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
    throw new TypeError("Credential path must remain inside userDataPath");
  }
  if (typeof fs.rename !== "function") throw new TypeError("fs/promises rename is required");

  async function assertEncryptionAvailable() {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) {
      throw new Error("OS credential encryption is unavailable");
    }
  }

  async function encryptedRecord(record) {
    await assertEncryptionAvailable();
    const encrypted = await safeStorage.encryptStringAsync(JSON.stringify(assertRecord(record)));
    if (!Buffer.isBuffer(encrypted)) throw new Error("OS credential encryption returned invalid data");
    return encrypted.toString("base64");
  }

  async function writeEncryptedRecord(record) {
    const encrypted = await encryptedRecord(record);
    const temporaryPath = `${resolvedFilePath}.tmp`;
    await fs.writeFile(temporaryPath, JSON.stringify({ version: 1, encrypted }), { encoding: "utf8", mode: 0o600 });
    await fs.rename(temporaryPath, resolvedFilePath);
  }

  return createCredentialStore({
    async save(record) {
      await writeEncryptedRecord(record);
    },
    async load() {
      await assertEncryptionAvailable();
      let raw;
      try {
        raw = await fs.readFile(resolvedFilePath, "utf8");
      } catch (error) {
        if (error?.code === "ENOENT") return null;
        throw error;
      }
      const parsed = JSON.parse(raw);
      if (parsed?.version !== 1 || typeof parsed.encrypted !== "string") throw new Error("Invalid credential store");
      const decrypted = await safeStorage.decryptStringAsync(Buffer.from(parsed.encrypted, "base64"));
      const plaintext = typeof decrypted === "string" ? decrypted : decrypted?.result;
      if (typeof plaintext !== "string") throw new Error("OS credential decryption returned invalid data");
      const record = assertRecord(JSON.parse(plaintext));
      if (decrypted && typeof decrypted === "object" && decrypted.shouldReEncrypt === true) {
        await writeEncryptedRecord(record);
      }
      return record;
    },
    async clear() {
      try {
        await fs.unlink(resolvedFilePath);
      } catch (error) {
        if (error?.code !== "ENOENT") throw error;
      }
    }
  });
}

// Test-only memory adapter. It deliberately lives behind the same interface;
// production code must inject createSafeStorageCredentialStore instead.
function createMemoryCredentialStore() {
  let current = null;
  return createCredentialStore({
    async save(record) { current = { ...assertRecord(record) }; },
    async load() { return current ? { ...current } : null; },
    async clear() { current = null; }
  });
}

module.exports = {
  createCredentialStore,
  createSafeStorageCredentialStore,
  createMemoryCredentialStore,
  assertRecord
};

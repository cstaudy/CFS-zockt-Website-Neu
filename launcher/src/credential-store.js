"use strict";

const CREDENTIAL_PATTERN = /^cfsd_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    deviceId: record.deviceId.toLowerCase()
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
function createSafeStorageCredentialStore({ safeStorage, fs, filePath }) {
  if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== "function" ||
      typeof safeStorage.encryptString !== "function" || typeof safeStorage.decryptString !== "function") {
    throw new TypeError("Electron safeStorage is required");
  }
  if (!fs || typeof fs.readFile !== "function" || typeof fs.writeFile !== "function" || typeof fs.unlink !== "function") {
    throw new TypeError("fs/promises is required");
  }
  if (typeof filePath !== "string" || filePath.length === 0) throw new TypeError("Credential path is required");
  if (typeof fs.rename !== "function") throw new TypeError("fs/promises rename is required");

  return createCredentialStore({
    async save(record) {
      if (!safeStorage.isEncryptionAvailable()) throw new Error("OS credential encryption is unavailable");
      const encrypted = safeStorage.encryptString(JSON.stringify(assertRecord(record))).toString("base64");
      const temporaryPath = `${filePath}.tmp`;
      await fs.writeFile(temporaryPath, JSON.stringify({ version: 1, encrypted }), { encoding: "utf8", mode: 0o600 });
      await fs.rename(temporaryPath, filePath);
    },
    async load() {
      if (!safeStorage.isEncryptionAvailable()) throw new Error("OS credential encryption is unavailable");
      let raw;
      try {
        raw = await fs.readFile(filePath, "utf8");
      } catch (error) {
        if (error?.code === "ENOENT") return null;
        throw error;
      }
      const parsed = JSON.parse(raw);
      if (parsed?.version !== 1 || typeof parsed.encrypted !== "string") throw new Error("Invalid credential store");
      return assertRecord(JSON.parse(safeStorage.decryptString(Buffer.from(parsed.encrypted, "base64"))));
    },
    async clear() {
      try {
        await fs.unlink(filePath);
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

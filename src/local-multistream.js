import net from "node:net";
import { createHash } from "node:crypto";

const LOCAL_HOST = "127.0.0.1";
const MAX_TARGETS = 4;
const TARGET_ID = /^[a-z][a-z0-9_-]{1,40}$/;

function makePayload(bytes) {
  const buffer = Buffer.alloc(bytes);
  for (let index = 0; index < buffer.length; index += 1) buffer[index] = (index * 31 + 17) % 256;
  return buffer;
}

function listenTarget(id, shouldFail = false) {
  return new Promise((resolve, reject) => {
    const received = [];
    const server = net.createServer(socket => {
      if (shouldFail) { socket.destroy(); return; }
      socket.on("data", chunk => received.push(Buffer.from(chunk)));
    });
    server.once("error", reject);
    server.listen(0, LOCAL_HOST, () => {
      const address = server.address();
      resolve({ id, server, port: address.port, received });
    });
  });
}

function sendToTarget(target, payload) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: LOCAL_HOST, port: target.port });
    let settled = false;
    const finish = result => { if (settled) return; settled = true; socket.destroy(); resolve(result); };
    socket.once("connect", () => { socket.end(payload); });
    socket.once("error", error => finish({ id: target.id, state: "failed", bytes: 0, error: "LOCAL_TARGET_UNREACHABLE" }));
    socket.once("close", () => {
      const bytes = target.received.reduce((sum, item) => sum + item.length, 0);
      finish({ id: target.id, state: bytes === payload.length ? "completed" : "failed", bytes, error: bytes === payload.length ? null : "LOCAL_TARGET_INCOMPLETE" });
    });
  });
}

export function normalizeLocalMultistreamTargets(input) {
  if (!Array.isArray(input) || input.length < 2 || input.length > MAX_TARGETS) return { error: "LOCAL_MULTISTREAM_TARGET_COUNT" };
  const seen = new Set(), targets = [];
  for (const [index, raw] of input.entries()) {
    const id = typeof raw === "string" ? raw : raw?.id;
    if (typeof id !== "string" || !TARGET_ID.test(id) || seen.has(id)) return { error: "INVALID_LOCAL_MULTISTREAM_TARGET" };
    seen.add(id);
    targets.push({ id, label: typeof raw === "object" && typeof raw.label === "string" ? raw.label.slice(0, 60) : `Lokales Ziel ${index + 1}` });
  }
  return { targets };
}

export async function runLocalMultistreamTest({ targets = ["twitch", "tiktok"], payloadBytes = 48 * 1024, failureTarget = null } = {}) {
  const normalized = normalizeLocalMultistreamTargets(targets);
  if (normalized.error) return normalized;
  if (!Number.isSafeInteger(payloadBytes) || payloadBytes < 1024 || payloadBytes > 2 * 1024 * 1024) return { error: "INVALID_LOCAL_MULTISTREAM_PAYLOAD" };
  if (failureTarget !== null && (typeof failureTarget !== "string" || !normalized.targets.some(target => target.id === failureTarget))) return { error: "INVALID_LOCAL_MULTISTREAM_FAILURE_TARGET" };
  const servers = await Promise.all(normalized.targets.map(target => listenTarget(target.id, target.id === failureTarget)));
  const payload = makePayload(payloadBytes);
  try {
    const results = await Promise.all(servers.map(target => sendToTarget(target, payload)));
    return { ok: true, mode: "local_loopback", external_live_started: false, obs_write_performed: false, payload_bytes: payload.length,
      payload_sha256: createHash("sha256").update(payload).digest("hex"), failure_policy: "isolate_destination",
      targets: results.map(result => ({ ...result, host: LOCAL_HOST })) };
  } finally {
    await Promise.all(servers.map(target => new Promise(resolve => target.server.close(() => resolve()))));
  }
}

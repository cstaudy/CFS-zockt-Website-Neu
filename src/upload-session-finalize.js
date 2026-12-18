import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { claimUploadSessionFinalize, releaseUploadSessionFinalize } from "./upload-sessions.js";
import { uploadAsset } from "./assets.js";
import { uploadUserMedia } from "./user-media.js";

export async function finalizeUploadSession(pool, req, accountId, sessionId) {
  const claimed = await claimUploadSessionFinalize(pool, accountId, sessionId);
  if (claimed.completed) return { ok: true, finalized: true, idempotent: true, record: claimed.record };
  const { session, content } = claimed;
  let directory;
  try {
    directory = await mkdtemp(join(tmpdir(), "cfs-upload-"));
    const marker = join(directory, ".cfs-zockt-owner");
    const filePath = join(directory, randomUUID());
    await writeFile(marker, "cfs-zockt-website3\n", { flag: "wx", mode: 0o600 });
    const prefix = Buffer.from(content.subarray(0, 64 * 1024));
    await pipeline(Readable.from([content]), createWriteStream(filePath, { flags: "wx", mode: 0o600 }));
    const streamed = { path: filePath, size: content.length, sha256: createHash("sha256").update(content).digest("hex"), prefix };
    const oldSessionId = req.uploadSessionId;
    const oldCategory = req.uploadSessionCategory;
    const oldHeaders = { contentType: req.headers["content-type"], fileName: req.headers["x-cfs-file-name"], duration: req.headers["x-cfs-duration-ms"] };
    req.uploadSessionId = session.id;
    req.uploadSessionCategory = session.category;
    req.headers["content-type"] = session.mime_type;
    req.headers["x-cfs-file-name"] = encodeURIComponent(session.name);
    if (session.duration_ms !== null && session.duration_ms !== undefined) req.headers["x-cfs-duration-ms"] = String(session.duration_ms);
    let result;
    try {
      result = session.target_kind === "asset"
        ? await uploadAsset(req, streamed)
        : await uploadUserMedia(req, streamed, session.folder);
    } finally {
      if (oldSessionId === undefined) delete req.uploadSessionId; else req.uploadSessionId = oldSessionId;
      if (oldCategory === undefined) delete req.uploadSessionCategory; else req.uploadSessionCategory = oldCategory;
      if (oldHeaders.contentType === undefined) delete req.headers["content-type"]; else req.headers["content-type"] = oldHeaders.contentType;
      if (oldHeaders.fileName === undefined) delete req.headers["x-cfs-file-name"]; else req.headers["x-cfs-file-name"] = oldHeaders.fileName;
      if (oldHeaders.duration === undefined) delete req.headers["x-cfs-duration-ms"]; else req.headers["x-cfs-duration-ms"] = oldHeaders.duration;
    }
    if (result?.error) {
      await releaseUploadSessionFinalize(pool, accountId, session.id);
      return result;
    }
    const row = session.target_kind === "asset" ? result.asset : result.media;
    return { ok: true, finalized: true, idempotent: false, record: { kind: session.target_kind, id: row.id }, result: row };
  } catch (error) {
    await releaseUploadSessionFinalize(pool, accountId, session.id).catch(() => {});
    throw error;
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
}

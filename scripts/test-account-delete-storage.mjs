import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deleteAccountAndOwnedMedia } from "../src/account-deletion.js";

const accountId = "123e4567-e89b-42d3-a456-426614174000";
const first = `${accountId}-123e4567-e89b-42d3-a456-426614174001.png`;
const shared = `${accountId}-123e4567-e89b-42d3-a456-426614174002.mp4`;
const temp = await mkdtemp(join(tmpdir(), "cfs-account-delete-"));
try {
  await writeFile(join(temp, first), "owned image");
  await writeFile(join(temp, shared), "referenced video");
  let accountExists = true;
  const referenced = new Set([shared]);
  const pool = {
    async query(sql) {
      if (sql.startsWith("select storage_path from creator_assets")) return { rows: [{ storage_path: first }, { storage_path: shared }] };
      if (sql.startsWith("delete from accounts")) { accountExists = false; return { rowCount: 1, rows: [{ id: accountId }] }; }
      if (sql.startsWith("select (exists(select 1 from creator_assets")) return { rows: [{ referenced: referenced.has(sql.params?.[0]) }] };
      throw new Error("Unexpected fake database statement");
    }
  };
  // Capture the path argument without relying on a real database's query result implementation.
  const query = pool.query.bind(pool);
  pool.query = async (sql, params = []) => {
    if (sql.startsWith("select (exists(select 1 from creator_assets")) return { rows: [{ referenced: referenced.has(params[0]) }] };
    return query(sql, params);
  };
  const result = await deleteAccountAndOwnedMedia(pool, accountId, temp);
  assert.equal(accountExists, false);
  assert.equal(result.deleted, true);
  assert.equal(await readFile(join(temp, first), "utf8").then(() => false, error => error.code === "ENOENT"), true,
    "Unreferenced owned media is removed after account metadata deletion");
  assert.equal(await readFile(join(temp, shared), "utf8"), "referenced video",
    "A still-referenced upload is retained");
  assert.deepEqual((await readdir(temp)).filter(name => !name.startsWith(".")).sort(), [shared]);
  console.log("Account media deletion: unreferenced owned file removed; shared reference preserved.");
} finally {
  await rm(temp, { recursive: true, force: true });
}

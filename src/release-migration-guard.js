import { createHash } from "node:crypto";
import { getPool, closeDatabase } from "./db.js";
import { migrationFiles, loadMigrationSql } from "./migrations.js";
import { assertMigrationManifest } from "./migration-runner.js";
import { maintenanceEnabled } from "./maintenance-mode.js";

const sha256 = value => createHash("sha256").update(value).digest("hex");

export function hostedRelease(env = process.env) {
  return env.NODE_ENV === "production" || env.RENDER === "true" || Boolean(env.RENDER_SERVICE_ID);
}

function gateRequired(env) {
  if (hostedRelease(env) || env.CFS_REQUIRE_MANUAL_MIGRATION_GATE === "yes") return true;
  if (!env.DATABASE_URL) return false;
  try {
    const url = new URL(env.DATABASE_URL);
    return !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return true;
  }
}

export async function releaseManifest() {
  assertMigrationManifest(migrationFiles);
  const entries = await Promise.all(migrationFiles.map(async name => ({
    name, checksum: sha256(await loadMigrationSql(name))
  })));
  return { entries, digest: sha256(entries.map(({ name, checksum }) => name + "\0" + checksum + "\n").join("")) };
}

export async function assertManualMigrationIntent(env = process.env) {
  if (!gateRequired(env)) return;
  if (!maintenanceEnabled(env) || env.CFS_MANUAL_MIGRATION_CONFIRM !== "apply-reviewed-manifest" ||
      env.CONFIRM_VERIFIED_DATABASE_BACKUP !== "yes") {
    throw new Error("Manual migration requires maintenance mode, verified backup and explicit confirmation.");
  }
  let url;
  try { url = new URL(env.DATABASE_URL || "invalid:"); }
  catch { throw new Error("Manual migration target configuration is invalid."); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !env.CFS_MIGRATION_EXPECTED_HOST ||
      url.hostname.toLowerCase() !== env.CFS_MIGRATION_EXPECTED_HOST.toLowerCase() ||
      !env.CFS_MIGRATION_EXPECTED_DATABASE || !env.CFS_MIGRATION_EXPECTED_ROLE) {
    throw new Error("Manual migration target configuration is incomplete or inconsistent.");
  }
  const { digest } = await releaseManifest();
  if (!/^[a-f0-9]{64}$/.test(env.CFS_MIGRATION_EXPECTED_MANIFEST_SHA256 || "") ||
      digest !== env.CFS_MIGRATION_EXPECTED_MANIFEST_SHA256) {
    throw new Error("Manual migration manifest does not match the reviewed release.");
  }
}

export async function assertMigrationTarget(client, env = process.env) {
  if (!gateRequired(env)) return;
  const { rows } = await client.query("select current_database() as database, current_user as role");
  if (rows[0]?.database !== env.CFS_MIGRATION_EXPECTED_DATABASE ||
      rows[0]?.role !== env.CFS_MIGRATION_EXPECTED_ROLE) {
    throw new Error("Manual migration connected to an unexpected database or role.");
  }
}

export async function assertReleaseSchemaReady() {
  const pool = getPool();
  if (!pool) throw new Error("Release database is not configured.");
  try {
    const { entries } = await releaseManifest();
    const { rows } = await pool.query("select name, checksum from schema_migrations order by name");
    if (rows.length !== entries.length || rows.some((row, i) =>
      row.name !== entries[i].name || row.checksum !== entries[i].checksum)) {
      throw new Error("Release migration ledger does not match the reviewed manifest.");
    }
  } finally {
    await closeDatabase();
  }
}

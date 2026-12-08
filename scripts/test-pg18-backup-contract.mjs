import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("./test-pg18-backup-restore.sh", import.meta.url));
const source = await readFile(target, "utf8");

assert.match(source, /^#!\/usr\/bin\/env bash/);
for (const contract of [
  /set -euo pipefail/,
  /umask 077/,
  /CFS_CI_DATABASE_ACCEPTANCE:-.*yes/,
  /DATABASE_URL:-.*ci_test_only_password.*127\.0\.0\.1:5432\/cfs_ci/,
  /GITHUB_ACTIONS:-.*true/,
  /GITHUB_REPOSITORY:-.*cstaudy\/CFS-zockt-Website-Neu/,
  /GITHUB_JOB:-.*check/,
  /docker ps --filter ancestor=postgres:18/,
  /pg_dump --version/,
  /pg_dump .*--format|pg_dump .* -Fc/,
  /pg_restore/,
  /sha256sum/,
  /trap cleanup EXIT/,
  /--no-owner --no-acl/,
  /expected_migrations=.*migrationFiles\.length/,
  /source_migrations.*expected_migrations.*restored_migrations/,
  /password_recovery_attempts launcher_devices tool_jobs schema_migrations/,
  /\$\{expected_migrations\} migrations/
]) assert.match(source, contract);

assert.doesNotMatch(source, /source_migrations.*==\s*["']25["']/,
  "Backup acceptance must not hard-code an obsolete migration count");

const syntax = spawnSync("bash", ["-n", target], { encoding: "utf8" });
if (syntax.error?.code === "ENOENT") {
  console.log("PG18 backup contract: static guard passed; Bash syntax deferred because bash is unavailable on this Windows host.");
} else {
  assert.equal(syntax.status, 0, syntax.stderr || "Bash syntax check failed");
  console.log("PG18 backup contract: static guard and Bash syntax passed.");
}

const safeTarget = fileURLToPath(new URL("../scripts/export-render-postgres-safe.ps1", import.meta.url));
const safeSource = await readFile(safeTarget, "utf8");
for (const contract of [
  /ValidateSet\('cfs-zockt-db'\)/,
  /render\\\.com/,
  /REFUSED_OUTPUT_INSIDE_REPOSITORY/,
  /Read-Host[^\r\n]+AsSecureString/,
  /pg_isready/,
  /pg_dump/,
  /pg_restore[^\r\n]+--list/,
  /AUTHENTICATION_FAILED/,
  /2>&1/,
  /secrets_written_to_report = \$false/,
  /migrations_applied = \$false/,
  /Remove-Item Env:PGPASSWORD/
]) assert.match(safeSource, contract);
assert.doesNotMatch(safeSource, /\$pid\b/i, "The prepared Render backup helper must not use the automatic $PID variable");
assert.doesNotMatch(safeSource, /DATABASE_URL\s*=/i, "The prepared Render backup helper must not create or persist a database URL");
console.log("Render backup safe contract: PASS");

const localBackupTarget = fileURLToPath(new URL("../scripts/backup-local-target-and-restore.ps1", import.meta.url));
const localBackupSource = await readFile(localBackupTarget, "utf8");
for (const contract of [
  /'BACKUP_VERIFY'\s*\{\s*'BACKUP_VERIFY_FAILED'/,
  /'RESTORE_IMPORT'\s*\{[\s\S]*RESTORE_IMPORT_FAILED/,
  /Start-Process -FilePath \$pgCtl[\s\S]*RedirectStandardOutput \$restorePgCtlStdout[\s\S]*RedirectStandardError \$restorePgCtlStderr/,
  /\$pgIsReady[\s\S]*\$restorePort[\s\S]*\$restoreReady/,
  /'RESTORE_INITDB'\s*\{[\s\S]*RESTORE_INITDB_RESTRICTED_TOKEN/,
  /SOURCE_AUTHENTICATION/,
  /SOURCE_DATABASE_UNREACHABLE/,
  /SOURCE_DATABASE_MISSING/,
  /RESTORE_AUTHENTICATION/,
  /NATIVE_TOOL_FAILED/,
  /Expand-Archive -LiteralPath \$mediaArchivePath -DestinationPath \$restoreMediaRoot/,
  /RESTORE_MEDIA_ARCHIVE_MISSING/,
  /RESTORE_MEDIA_VERIFY_FAILED/,
  /media_restore = \$restoredMedia/,
  /media_verified = \$restoredMedia\.verified/,
  /source_unchanged = \$true/,
  /2>&1/
]) assert.match(localBackupSource, contract);
assert.doesNotMatch(localBackupSource, /'BACKUP_VERIFY'[\s\S]*'RESTORE_IMPORT'\s*\|\s*pg_restore/,
  "Backup verification must not fall through to restore-import classification");
console.log("Local backup classification contract: PASS");

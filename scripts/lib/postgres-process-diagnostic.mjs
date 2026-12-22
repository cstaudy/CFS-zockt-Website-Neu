const OUTPUT_LIMIT = 8000;
const scrub = value => String(value || "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").slice(-OUTPUT_LIMIT);

export function classifyPostgresProcessFailure(record) {
  if (record?.spawn_error) return "spawn_error";
  if (record?.timed_out) return "timeout";
  const nativeText = `${record?.stdout || ""} ${record?.stderr || ""}`;
  const restrictionReported = /restricted token|win32 error\s*87|error code\s*87|fehlercode\s*87/i.test(nativeText);
  if (record?.phase === "pg_ctl_status" && record.exit_code === 3) return "server_not_running";
  if (record?.exit_code === 0 && !record?.signal) return restrictionReported ? "success_with_environment_warning" : "success";
  if (restrictionReported) return "execution_environment_restriction_suspected";
  if (/access is denied|access denied/i.test(nativeText)) return "access_denied_unclassified";
  if (record?.exit_code !== 0 || record?.signal) return "postgres_program_failure";
  return "unknown";
}

export function buildPostgresCommandDiagnostic({ phase, executable, timeoutMs, result, error }) {
  const record = {
    phase: String(phase || "unknown"),
    executable: String(executable || "").split(/[\\/]/).pop() || "unknown",
    timeout_ms: Number.isFinite(timeoutMs) ? timeoutMs : null,
    exit_code: Number.isInteger(result?.code) ? result.code : null,
    signal: result?.signal || null,
    timed_out: Boolean(result?.timedOut || error?.processTimedOut),
    stdout: scrub(result?.stdout || error?.processOutput?.stdout),
    stderr: scrub(result?.stderr || error?.processOutput?.stderr),
    spawn_error: error ? scrub(`${error.code || "SPAWN_FAILED"}: ${error.message || "process spawn failed"}`) : null
  };
  record.classification = classifyPostgresProcessFailure(record);
  return record;
}

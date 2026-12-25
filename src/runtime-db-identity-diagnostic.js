const expectedIdentity = Object.freeze({
  endpointId: "ep-plain-shadow-badv1kt1",
  database: "cfs_zockt_render_import",
  runtimeRole: "cfs_prod_runtime_20261222"
});

const endpointIdPattern = /^ep-[a-z0-9-]+$/;
const databasePattern = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,62}$/;
const rolePattern = /^[A-Za-z_][A-Za-z0-9_$-]{0,62}$/;

function safeConfiguredIdentity(databaseUrl) {
  try {
    const url = new URL(databaseUrl);
    if (!["postgres:", "postgresql:"].includes(url.protocol)) return null;
    const endpointId = url.hostname.toLowerCase().split(".")[0].replace(/-pooler$/, "");
    const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
    const runtimeRole = decodeURIComponent(url.username);
    if (!endpointIdPattern.test(endpointId) || !databasePattern.test(database) || !rolePattern.test(runtimeRole)) return null;
    return { endpointId, database, runtimeRole };
  } catch {
    return null;
  }
}

function safeProviderCode(error) {
  const code = String(error?.code || "");
  return /^[0-9A-Z]{5}$/.test(code) ? code : null;
}

function emit(logger, record) {
  logger("database_identity_diagnostic", JSON.stringify(record));
}

/**
 * One-shot, opt-in Production identity check. It uses the application's shared
 * pool and pool options, so its connection and TLS policy are the same as the
 * running application. It never logs connection strings, error messages, or
 * credentials.
 */
export async function runRuntimeDatabaseIdentityDiagnostic({
  env = process.env,
  getPool,
  databasePoolOptions,
  logger = console.info,
  expected = expectedIdentity
} = {}) {
  if (env.CFS_DATABASE_IDENTITY_DIAGNOSTIC !== "once") return { ran: false, code: "DIAGNOSTIC_DISABLED" };

  // Consume the process-local opt-in before doing any work, including failure.
  env.CFS_DATABASE_IDENTITY_DIAGNOSTIC = "off";

  const configured = safeConfiguredIdentity(env.DATABASE_URL);
  const tlsOptions = (() => {
    try { return databasePoolOptions(env).ssl; } catch { return null; }
  })();
  const tlsVerificationRequired = Boolean(tlsOptions && typeof tlsOptions === "object" && tlsOptions.rejectUnauthorized === true);

  if (!configured || typeof getPool !== "function" || !tlsVerificationRequired) {
    const code = !configured ? "DATABASE_IDENTITY_CONFIGURATION_INVALID" : typeof getPool !== "function" ? "DATABASE_IDENTITY_POOL_UNAVAILABLE" : "DATABASE_TLS_VERIFICATION_NOT_REQUIRED";
    emit(logger, {
      event: "database_identity_diagnostic",
      status: "failed",
      code,
      configured: configured || null,
      tlsVerificationRequired
    });
    return { ran: true, ok: false, code };
  }

  try {
    const pool = getPool();
    if (!pool || typeof pool.connect !== "function") throw Object.assign(new Error("pool unavailable"), { code: "POOL_UNAVAILABLE" });
    const client = await pool.connect();
    let result;
    let tlsSocketEncrypted = false;
    try {
      tlsSocketEncrypted = client.connection?.stream?.encrypted === true;
      result = await client.query(`
        SELECT current_database() AS database_name,
               current_user AS runtime_role
      `);
    } finally {
      client.release();
    }
    const row = result.rows?.[0] || {};
    const actual = {
      endpointId: configured.endpointId,
      database: typeof row.database_name === "string" && databasePattern.test(row.database_name) ? row.database_name : null,
      runtimeRole: typeof row.runtime_role === "string" && rolePattern.test(row.runtime_role) ? row.runtime_role : null,
      tlsSocketEncrypted,
      tlsVerified: tlsVerificationRequired && tlsSocketEncrypted,
      tlsVerificationRequired
    };
    const matches = configured.endpointId === expected.endpointId
      && configured.database === expected.database
      && configured.runtimeRole === expected.runtimeRole
      && actual.database === expected.database
      && actual.runtimeRole === expected.runtimeRole
      && actual.tlsVerified
      && tlsVerificationRequired;
    const code = matches ? "DATABASE_IDENTITY_CONFIRMED" : "DATABASE_IDENTITY_MISMATCH";
    emit(logger, {
      event: "database_identity_diagnostic",
      status: matches ? "confirmed" : "mismatch",
      code,
      expected,
      configured,
      actual
    });
    return { ran: true, ok: matches, code, expected, configured, actual };
  } catch (error) {
    const code = "DATABASE_IDENTITY_QUERY_FAILED";
    emit(logger, {
      event: "database_identity_diagnostic",
      status: "failed",
      code,
      configured,
      tlsVerificationRequired,
      providerCode: safeProviderCode(error)
    });
    return { ran: true, ok: false, code };
  }
}

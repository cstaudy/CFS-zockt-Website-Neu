import pg from "pg";
import { inspectRuntimeDatabaseIdentity } from "../src/neon-target-check.js";

const target = inspectRuntimeDatabaseIdentity(process.env);
if (!target.ok) {
  console.log(JSON.stringify(target));
  process.exitCode = 2;
} else {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 8000, idleTimeoutMillis: 1000 });
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN READ ONLY");
    const result = await client.query("select current_database() as database, current_user as runtime_role");
    await client.query("COMMIT");
    const server = result.rows[0] || {};
    const matches = server.database === target.identity.database && server.runtime_role === target.identity.runtimeRole;
    console.log(JSON.stringify({ ok: matches, code: matches ? "NEON_RUNTIME_IDENTITY_CONFIRMED" : "NEON_RUNTIME_SERVER_IDENTITY_MISMATCH", identity: target.identity, server: { database: server.database || null, runtimeRole: server.runtime_role || null } }));
    if (!matches) process.exitCode = 3;
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => {});
    console.log(JSON.stringify({ ok: false, code: "NEON_RUNTIME_READ_ONLY_QUERY_FAILED", providerCode: /^[A-Z0-9_]+$/.test(String(error?.code || "")) ? error.code : null }));
    process.exitCode = 4;
  } finally {
    client?.release();
    await pool.end();
  }
}

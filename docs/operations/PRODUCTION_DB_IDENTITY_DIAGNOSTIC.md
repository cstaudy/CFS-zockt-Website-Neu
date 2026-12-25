# Production database identity diagnostic

The diagnostic is disabled by default and exposes no HTTP route. It only runs
when the Production service has the temporary process environment setting
`CFS_DATABASE_IDENTITY_DIAGNOSTIC=once` at startup.

It uses the application's existing `getPool()` connection and
`databasePoolOptions()` TLS policy, then performs one read-only query for
`current_database()`, `current_user`, and the current connection's TLS state.
The structured log record contains only the Neon endpoint ID, database name,
runtime role, TLS state, and a fixed result code. It never writes the
connection string, password, OAuth material, arbitrary server error text, or
table/user data.

After the one-time run, the process changes its local copy of the setting to
`off`. Remove the setting from the Render service configuration after reviewing
the restricted service logs, so a later restart does not repeat the check.
Do not enable it until the diagnostic PR has passed CI and its Production
deployment has been explicitly approved. Do not use Render Shell or SSH.

This verifies the runtime endpoint, database, role, and TLS behavior. The
Neon project and branch mapping must still be matched against the endpoint
metadata in the Neon control plane; PostgreSQL does not expose those control
plane identifiers through this query.

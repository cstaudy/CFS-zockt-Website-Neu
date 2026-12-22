import pg from "pg";
import { assertReviewDatabaseTarget } from "../src/review-db-target.js";
import { databasePoolOptions } from "../src/db.js";

const { Client } = pg;
const fail = code => { throw new Error(code); };

async function main() {
  let expected;
  let client;
  let transactionOpen = false;
  try {
    if (String(process.env.CFS_REVIEW_DB_VERIFY || "").trim() !== "yes") {
      fail("REVIEW_DB_VERIFY_EXPLICIT_OPT_IN_REQUIRED");
    }
    if (String(process.env.CFS_REVIEW_DATABASE_EMPTY_EXPECTED || "").trim() !== "yes") {
      fail("REVIEW_DB_EMPTY_EXPECTATION_REQUIRED");
    }

    expected = assertReviewDatabaseTarget(process.env);
    if (!expected.reviewMode) fail("REVIEW_MODE_REQUIRED");
    client = new Client({ ...databasePoolOptions(), connectionTimeoutMillis: 5000 });
    await client.connect();
    const socket = client.connection?.stream;
    if (socket?.encrypted !== true || socket?.authorized !== true) fail("REVIEW_DB_TLS_CERTIFICATE_NOT_VERIFIED");

    await client.query("BEGIN READ ONLY");
    transactionOpen = true;

    const identity = (await client.query(`
      select current_database() as database_name, current_user as role_name,
             current_schema() as schema_name, version() as server_version
    `)).rows[0];
    if (identity.database_name !== expected.database || identity.role_name !== expected.role) {
      fail("REVIEW_DB_CONNECTED_IDENTITY_MISMATCH");
    }

    const role = (await client.query(`
      select r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolreplication, r.rolbypassrls,
        has_database_privilege(current_user, current_database(), 'CREATE') as can_create_database_objects,
        has_schema_privilege(current_user, 'public', 'CREATE') as can_create_public_objects,
        exists (
          select 1 from pg_roles elevated
          where (elevated.rolsuper or elevated.rolcreatedb or elevated.rolcreaterole or elevated.rolreplication or elevated.rolbypassrls)
            and pg_has_role(current_user, elevated.oid, 'MEMBER')
        ) as member_of_elevated_role
      from pg_roles r where r.rolname = current_user
    `)).rows[0];
    if (!role || role.rolsuper || role.rolcreatedb || role.rolcreaterole || role.rolreplication || role.rolbypassrls ||
        role.can_create_database_objects || role.can_create_public_objects || role.member_of_elevated_role) {
      fail("REVIEW_DB_RUNTIME_ROLE_TOO_PRIVILEGED");
    }

    const objects = (await client.query(`
      select
        (select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace
          where n.nspname not in ('pg_catalog','information_schema') and n.nspname not like 'pg_toast%'
            and c.relkind in ('r','p','v','m','S','f')) as relation_count,
        (select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname not in ('pg_catalog','information_schema') and n.nspname not like 'pg_toast%') as routine_count,
        (select count(*)::int from pg_type t join pg_namespace n on n.oid=t.typnamespace
          where n.nspname not in ('pg_catalog','information_schema') and n.nspname not like 'pg_toast%'
            and t.typtype in ('e','d','r','m')) as custom_type_count,
        (select count(*)::int from pg_namespace n
          where n.nspname not in ('pg_catalog','information_schema') and n.nspname not like 'pg_toast%'
            and n.nspname <> 'public') as extra_schema_count
    `)).rows[0];
    if (objects.relation_count || objects.routine_count || objects.custom_type_count || objects.extra_schema_count) {
      fail("REVIEW_DB_NOT_EMPTY");
    }

    await client.query("ROLLBACK");
    transactionOpen = false;
    console.log(JSON.stringify({
      status: "PASS",
      project_id: expected.projectId,
      branch_id: expected.branchId,
      endpoint_id: expected.endpointId,
      database: expected.database,
      runtime_role: expected.role,
      tls_certificate_verified: true,
      runtime_role_restricted: true,
      empty_user_schema: true,
      object_counts: objects
    }));
  } catch (error) {
    const code = /^REVIEW_[A-Z0-9_]+$/.test(String(error?.message || ""))
      ? error.message
      : `REVIEW_DB_CHECK_FAILED${error?.code ? `_${String(error.code).replace(/[^A-Z0-9]/g, "").slice(0, 8)}` : ""}`;
    console.error(JSON.stringify({ status: "FAIL", code }));
    process.exitCode = 1;
  } finally {
    if (transactionOpen) await client?.query("ROLLBACK").catch(() => {});
    await client?.end().catch(() => {});
  }
}

await main();

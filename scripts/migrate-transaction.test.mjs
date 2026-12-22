import assert from "node:assert/strict";
import test from "node:test";
import { applyMigrations } from "../src/migration-runner.js";

test("failed migration rolls back and releases the advisory lock", async () => {
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql.includes("history_exists")) return { rows: [{ history_exists: false, application_tables_exist: false }] };
      if (sql.startsWith("select name, checksum")) return { rows: [] };
      if (sql.startsWith("select checksum")) return { rows: [] };
      if (sql === "FAIL SECOND") throw new Error("synthetic migration failure");
      return { rows: [] };
    }
  };
  await assert.rejects(applyMigrations(client, ["001_initial.sql", "002_test.sql"],
    async file => file.startsWith("001") ? "SELECT 1" : "FAIL SECOND"), /synthetic migration failure/);
  assert(statements.some(sql => sql.includes("pg_advisory_lock")));
  assert(statements.includes("rollback"));
  assert(statements.at(-1).includes("pg_advisory_unlock"));
});

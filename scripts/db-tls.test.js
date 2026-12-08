import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { closeDatabase, databaseCheck, databasePoolOptions } from "../src/db.js";

const remote = "postgresql://test:test@db.example.com/app";
test("remote TLS is verified and URL overrides cannot weaken it", async () => {
  for (const query of ["", "?sslmode=disable", "?ssl=false", "?sslmode=no-verify&host=localhost", "?sslrootcert=bad&sslkey=bad"]) {
    const config = databasePoolOptions({ DATABASE_URL: remote + query });
    assert.deepEqual(config.ssl, { rejectUnauthorized: true });
    const client = new pg.Client(config);
    assert.equal(client.connectionParameters.host, "db.example.com");
    assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  }
});
test("custom CA is preserved", () => {
  assert.equal(databasePoolOptions({ DATABASE_URL: remote+"?sslmode=require", DATABASE_SSL_CA: "test-ca" }).ssl.ca, "test-ca");
});
test("plaintext is limited to local nonproduction", () => {
  assert.throws(() => databasePoolOptions({ DATABASE_URL: remote, DATABASE_SSL: "false" }));
  const local = "postgresql://test:test@localhost/app";
  assert.throws(() => databasePoolOptions({ DATABASE_URL: local, DATABASE_SSL: "false", NODE_ENV: "production" }));
  assert.equal(databasePoolOptions({ DATABASE_URL: local, DATABASE_SSL: "false", NODE_ENV: "test" }).ssl, false);
});
test("invalid URLs and SSL settings fail closed", () => {
  assert.throws(() => databasePoolOptions({ DATABASE_URL: "invalid" }));
  assert.throws(() => databasePoolOptions({ DATABASE_URL: remote, DATABASE_SSL: "invalid" }));
});

test("database timeouts stay bounded for local runtime recovery", () => {
  const local = "postgresql://test:test@127.0.0.1/postgres";
  assert.equal(databasePoolOptions({ DATABASE_URL: local, DATABASE_SSL: "false", NODE_ENV: "test" }).query_timeout, 3_000);
  assert.equal(databasePoolOptions({ DATABASE_URL: local, DATABASE_SSL: "false", NODE_ENV: "test", DB_QUERY_TIMEOUT_MS: "250" }).query_timeout, 1_000);
  assert.equal(databasePoolOptions({ DATABASE_URL: local, DATABASE_SSL: "false", NODE_ENV: "test", DB_QUERY_TIMEOUT_MS: "30000" }).statement_timeout, 10_000);
});

test("readiness classifies invalid database configuration without throwing", async () => {
  const previousUrl = process.env.DATABASE_URL;
  const previousSsl = process.env.DATABASE_SSL;
  try {
    process.env.DATABASE_URL = "not-a-postgresql-url";
    delete process.env.DATABASE_SSL;
    const result = await databaseCheck();
    assert.deepEqual(result, {
      configured: true,
      connected: false,
      error: "DATABASE_CONFIGURATION_INVALID",
      error_code: "DATABASE_CONFIGURATION_INVALID"
    });
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
    if (previousSsl === undefined) delete process.env.DATABASE_SSL;
    else process.env.DATABASE_SSL = previousSsl;
    await closeDatabase();
  }
});

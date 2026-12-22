import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { saveCreatorBrandProfiles } from "../src/creator-settings.js";

const url = new URL(process.env.DATABASE_URL || "postgresql://invalid");
assert.equal(process.env.CFS_CI_DATABASE_ACCEPTANCE, "yes");
assert.equal(process.env.NODE_ENV, "test");
assert.equal(url.protocol, "postgresql:");
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/cfs_ci");
assert.equal(url.port, process.env.CFS_BRAND_TEST_PORT || "5432");
const pool = new pg.Pool({ connectionString: url.toString(), ssl: false });
const ids = [randomUUID(), randomUUID()];
const profile = { id: randomUUID(), name: "Synthetic brand", accent: "#11aaff", text_color: "#ffffff", background: "#001122", font_family: "Inter" };
try {
  for (const id of ids) {
    await pool.query("insert into accounts(id,email,display_name) values($1,$2,$3)", [id, `${id}@example.invalid`, "Synthetic"]);
    await pool.query("insert into creator_settings(account_id,settings) values($1,$2::jsonb)", [id, JSON.stringify({ preserved: true })]);
  }
  const first = await saveCreatorBrandProfiles(pool, ids[0], { profiles: [profile], expected_version: null });
  assert.equal(first.ok, true);
  assert.equal((await saveCreatorBrandProfiles(pool, ids[0], { profiles: [], expected_version: null })).status, 409);
  const competing = await Promise.all([1, 2].map(n => saveCreatorBrandProfiles(pool, ids[0], {
    profiles: [{ ...profile, name: `Revision ${n}` }], expected_version: first.version
  })));
  assert.equal(competing.filter(result => result.ok).length, 1);
  assert.equal(competing.filter(result => result.status === 409).length, 1);
  const rows = (await pool.query("select account_id,settings from creator_settings where account_id=any($1::uuid[])", [ids])).rows;
  assert.equal(rows.find(row => row.account_id === ids[0]).settings.preserved, true);
  assert.deepEqual(rows.find(row => row.account_id === ids[1]).settings, { preserved: true });
  assert.equal((await saveCreatorBrandProfiles(pool, randomUUID(), { profiles: [], expected_version: null })).status, 401);
  console.log("Brand profiles PostgreSQL persistence, isolation and concurrent version checks PASS");
} finally {
  try { await pool.query("delete from accounts where id=any($1::uuid[])", [ids]); }
  finally { await pool.end(); }
}

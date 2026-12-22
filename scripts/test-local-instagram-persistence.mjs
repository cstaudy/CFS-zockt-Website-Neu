import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL muss auf die isolierte lokale Testdatenbank zeigen.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: false, max: 1 });
const client = await pool.connect();
const accountA = randomUUID();
const accountB = randomUUID();
const userA = `synthetic-${Date.now()}01`;
const userB = `synthetic-${Date.now()}02`;
try {
  await client.query("begin");
  const migration = await client.query("select name from schema_migrations where name='036_instagram_read_model.sql'");
  assert.equal(migration.rowCount, 1, "Migration 036 must be registered");
  const tables = await client.query("select table_name from information_schema.tables where table_schema='public' and table_name = any($1::text[])", [["instagram_connections", "instagram_profiles", "instagram_media"]]);
  assert.deepEqual(new Set(tables.rows.map(row => row.table_name)), new Set(["instagram_connections", "instagram_profiles", "instagram_media"]));
  await client.query("insert into accounts(id,email,display_name) values($1,$2,$3),($4,$5,$6)", [accountA, `${accountA}@synthetic.test`, "Synthetic Instagram A", accountB, `${accountB}@synthetic.test`, "Synthetic Instagram B"]);
  await client.query("insert into instagram_connections(account_id,instagram_user_id,username,access_token_ciphertext,refresh_token_ciphertext,expires_at,scope) values($1,$2,'synthetic_a','v2.synthetic-a','v2.synthetic-a',now()+interval '60 days','instagram_business_basic'),($3,$4,'synthetic_b','v2.synthetic-b','v2.synthetic-b',now()+interval '60 days','instagram_business_basic')", [accountA, userA, accountB, userB]);
  await client.query("insert into instagram_profiles(account_id,instagram_user_id,username,followers_count,media_count) values($1,$2,'synthetic_a',11,2),($3,$4,'synthetic_b',22,3)", [accountA, userA, accountB, userB]);
  await client.query("insert into instagram_media(account_id,media_id,media_type,media_product_type,like_count,comments_count,view_count) values($1,'shared-media-id','IMAGE','FEED',1,2,3),($2,'shared-media-id','VIDEO','REELS',4,5,6)", [accountA, accountB]);
  await client.query("insert into creator_public_visibility(account_id,instagram_enabled) values($1,true),($2,false)", [accountA, accountB]);
  await client.query("insert into provider_sync_states(account_id,provider,state,source,last_success_at) values($1,'instagram','sync_success','synthetic',now()),($2,'instagram','not_connected','synthetic',null)", [accountA, accountB]);
  assert.equal((await client.query("select count(*)::int as n from instagram_media where account_id=$1", [accountA])).rows[0].n, 1);
  assert.equal((await client.query("select count(*)::int as n from instagram_media where account_id=$1", [accountB])).rows[0].n, 1);
  await client.query("savepoint instagram_constraint_test");
  await assert.rejects(client.query("insert into instagram_profiles(account_id,instagram_user_id,username,followers_count) values($1,$2,'negative',-1)", [randomUUID(), `synthetic-${Date.now()}03`]), /check constraint/i);
  await client.query("rollback to savepoint instagram_constraint_test");
  await client.query("release savepoint instagram_constraint_test");
  await client.query("delete from accounts where id=$1", [accountA]);
  for (const table of ["instagram_connections", "instagram_profiles", "instagram_media", "creator_public_visibility", "provider_sync_states"]) {
    const result = await client.query(`select count(*)::int as n from ${table} where account_id=$1`, [accountA]);
    assert.equal(result.rows[0].n, 0, `${table} must cascade with the account`);
  }
  await client.query("rollback");
  console.log("Local Instagram persistence: migration ledger, tables, constraints, account isolation and cascade rollback: PASS");
} catch (error) {
  await client.query("rollback").catch(() => {});
  throw error;
} finally {
  client.release();
  await pool.end();
}

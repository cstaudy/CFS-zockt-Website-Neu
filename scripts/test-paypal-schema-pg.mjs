import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";

if(process.env.CFS_PAYPAL_SCHEMA_PG_TEST!=="yes"||!process.env.PAYPAL_SCHEMA_TEST_DATABASE_URL)throw new Error("PAYPAL_SCHEMA_TEST_OPT_IN_REQUIRED");
const pool=new pg.Pool({connectionString:process.env.PAYPAL_SCHEMA_TEST_DATABASE_URL,ssl:process.env.DATABASE_SSL==="false"?false:{rejectUnauthorized:true},max:1});
const client=await pool.connect();const schema=`paypal_schema_test_${process.pid}_${randomUUID().replaceAll("-","").slice(0,8)}`;
const draft=await readFile(new URL("../docs/operations/048_paypal_sandbox_lifecycle_draft.sql",import.meta.url),"utf8");
try{
  await client.query("begin");await client.query(`create schema "${schema}"`);await client.query(`set local search_path to "${schema}",public`);
  await client.query(`create table commerce_orders(id uuid primary key,provider text not null,provider_order_id text,product_key text not null,amount_cents integer not null,currency text not null,status text not null constraint commerce_orders_status_check check(status in ('created','approved','captured','failed','canceled')),provider_payload jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),updated_at timestamptz not null default now())`);
  const legacyId=randomUUID();await client.query("insert into commerce_orders(id,provider,provider_order_id,product_key,amount_cents,currency,status) values($1,'paypal','legacy-order','legacy',299,'EUR','created')",[legacyId]);
  await client.query(draft);await client.query(draft);
  const legacy=(await client.query("select environment,refunded_cents,status from commerce_orders where id=$1",[legacyId])).rows[0];assert.equal(legacy.environment,null);assert.equal(Number(legacy.refunded_cents),0);assert.equal(legacy.status,"created");
  await client.query("insert into commerce_paypal_webhook_events(event_id,event_type,environment,payload_sha256,processing_state) values('WH-SAME','PAYMENT.CAPTURE.COMPLETED','sandbox',$1,'received'),('WH-SAME','PAYMENT.CAPTURE.COMPLETED','live',$1,'received')",["a".repeat(64)]);
  const columns=(await client.query("select column_name from information_schema.columns where table_schema=$1 and table_name='commerce_orders'",[schema])).rows.map(row=>row.column_name);
  assert.ok(columns.includes("provider_capture_id")&&columns.includes("fee_cents")&&columns.includes("environment"));
  const events=await client.query("select count(*)::int as count from commerce_paypal_webhook_events where event_id='WH-SAME'");assert.equal(events.rows[0].count,2);
  await client.query("rollback");
  console.log("PayPal 048 PostgreSQL 18 rehearsal passed: additive/idempotent application, legacy rows stay environment-unclassified, environment-scoped webhook IDs; transaction rolled back cleanly.");
}catch(error){await client.query("rollback").catch(()=>{});throw error;}finally{client.release();await pool.end();}

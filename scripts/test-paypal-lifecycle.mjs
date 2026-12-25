import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { receivePayPalWebhook, refundPayPalOrder, verifyPayPalWebhook } from "../src/paypal.js";
import { migrationFiles } from "../src/migrations.js";

const envNames=["PAYPAL_ENV","PAYPAL_MODE","PAYPAL_SANDBOX_WEBHOOK_ID","PAYPAL_LIVE_WEBHOOK_ID","PAYPAL_CLIENT_ID","PAYPAL_CLIENT_SECRET","PAYPAL_CATALOG_JSON","CFS_PAYPAL_SANDBOX_ACCEPTANCE"];
const saved=new Map(envNames.map(name=>[name,process.env[name]]));
try{
  process.env.PAYPAL_ENV="sandbox";process.env.PAYPAL_MODE="sandbox";process.env.PAYPAL_SANDBOX_WEBHOOK_ID="sandbox-webhook-test";process.env.PAYPAL_CLIENT_ID="synthetic-client";process.env.PAYPAL_CLIENT_SECRET="synthetic-secret";process.env.PAYPAL_CATALOG_JSON="{}";process.env.CFS_PAYPAL_SANDBOX_ACCEPTANCE="yes";
  const event={id:"WH-TEST-1",event_type:"PAYMENT.CAPTURE.COMPLETED",resource:{id:"CAP-TEST-1",status:"COMPLETED",amount:{value:"1.99",currency_code:"EUR"},seller_receivable_breakdown:{paypal_fee:{value:"0.12",currency_code:"EUR"}},supplementary_data:{related_ids:{order_id:"ORDER-TEST-1"}}}};
  const raw=Buffer.from(JSON.stringify(event));
  const headers={"paypal-transmission-id":"tx-test","paypal-transmission-time":"2026-12-25T10:00:00Z","paypal-cert-url":"https://api-m.sandbox.paypal.com/test-cert","paypal-auth-algo":"SHA256withRSA","paypal-transmission-sig":"synthetic-signature"};
  const calls=[];
  const api=async(path,options)=>{calls.push({path,body:JSON.parse(options.body)});return{verification_status:"SUCCESS"};};
  const checked=await verifyPayPalWebhook(raw,headers,{api});
  assert.equal(checked.ok,true);assert.equal(calls[0].path,"/v1/notifications/verify-webhook-signature");assert.equal(calls[0].body.webhook_id,"sandbox-webhook-test");assert.deepEqual(calls[0].body.webhook_event,event);
  assert.equal((await verifyPayPalWebhook(Buffer.from("{"),headers,{api})).error,"PAYPAL_WEBHOOK_JSON_INVALID");
  assert.equal((await verifyPayPalWebhook(raw,{...headers,"paypal-transmission-sig":""},{api})).error,"PAYPAL_WEBHOOK_HEADERS_INVALID");
  const queries=[];let seen=false;
  const rawHash=createHash("sha256").update(raw).digest("hex");
  const client={async query(sql,values=[]){queries.push(String(sql).replace(/\s+/g," ").trim());if(String(sql).includes("insert into commerce_paypal_webhook_events")){if(seen)return{rowCount:0,rows:[]};seen=true;return{rowCount:1,rows:[{event_id:event.id}]};}if(String(sql).includes("select processing_state,payload_sha256"))return{rowCount:1,rows:[{processing_state:"processed",payload_sha256:rawHash}]};if(String(sql).startsWith("update commerce_orders")){assert.equal(values[0],"CAP-TEST-1");assert.equal(values[1],12);assert.equal(values[3],"sandbox");assert.equal(values[4],"ORDER-TEST-1");assert.equal(values[5],199);assert.equal(values[6],"EUR");return{rowCount:1,rows:[{id:"order-row"}]};}return{rowCount:1,rows:[]};},release(){}};
  const pool={connect:async()=>client};
  assert.deepEqual(await receivePayPalWebhook(raw,headers,{pool,api}),{ok:true,matched:true});
  assert.deepEqual(await receivePayPalWebhook(raw,headers,{pool,api}),{ok:true,duplicate:true});
  assert.equal(queries.filter(sql=>sql.startsWith("update commerce_orders")).length,1,"duplicate delivery must not mutate the order twice");
  const refused=await receivePayPalWebhook(raw,headers,{pool,api:async()=>({verification_status:"FAILURE"})});
  assert.equal(refused.error,"PAYPAL_WEBHOOK_SIGNATURE_INVALID");assert.equal(refused.status,403);

  const order={id:"order-sandbox",provider:"paypal",environment:"sandbox",provider_capture_id:"CAP-SANDBOX",amount_cents:199,refunded_cents:0,currency:"EUR",status:"captured"};
  const refunds=new Map();const providerRequestIds=[];let apiCalls=0;
  const refundClient={async query(sql,values=[]){const q=String(sql).replace(/\s+/g," ").trim();
    if(q==="begin"||q==="commit"||q==="rollback")return{rowCount:0,rows:[]};
    if(q.startsWith("select * from commerce_orders"))return{rowCount:1,rows:[{...order}]};
    if(q.startsWith("select * from commerce_paypal_refunds where order_id"))return{rowCount:1,rows:[...refunds.values()].filter(row=>["requested","pending","unknown"].includes(row.status)).sort((a,b)=>b.created-a.created).slice(0,1)};
    if(q.startsWith("select * from commerce_paypal_refunds where request_id"))return{rowCount:1,rows:refunds.has(values[0])?[{...refunds.get(values[0])}]:[]};
    if(q.startsWith("insert into commerce_paypal_refunds(order_id,request_id")){refunds.set(values[1],{id:"refund-row",order_id:values[0],request_id:values[1],amount_cents:values[2],currency:values[3],status:"requested",created:Date.now()});return{rowCount:1,rows:[]};}
    if(q.startsWith("update commerce_paypal_refunds set status='unknown'")){const row=refunds.get(values[0]);if(row)row.status="unknown";return{rowCount:row?1:0,rows:[]};}
    if(q.startsWith("insert into commerce_paypal_refunds(order_id,provider_refund_id")){const row=refunds.get(values[2]);if(row){row.provider_refund_id=values[1];row.status=values[5];}return{rowCount:1,rows:[]};}
    if(q.startsWith("select coalesce(sum(amount_cents)"))return{rowCount:1,rows:[{amount:[...refunds.values()].filter(row=>row.status==="completed").reduce((sum,row)=>sum+Number(row.amount_cents),0)}]};
    if(q.startsWith("update commerce_orders set refunded_cents")){order.refunded_cents=values[1];order.status=values[2];return{rowCount:1,rows:[]};}
    return{rowCount:1,rows:[]};},release(){}};
  const refundPool={connect:async()=>refundClient,query:refundClient.query.bind(refundClient)};
  const adminMutation=async()=>({account:{id:"admin-test"},pool:refundPool});
  const refundApi=async(_path,options)=>{apiCalls++;providerRequestIds.push(options.headers["PayPal-Request-Id"]);if(apiCalls===1)throw new Error("synthetic timeout");return{id:"REFUND-SANDBOX",amount:{value:"1.99",currency_code:"EUR"},status:"COMPLETED"};};
  const firstRefund=await refundPayPalOrder({},order.id,{}, {adminMutation,api:refundApi});assert.equal(firstRefund.error,"PAYPAL_REFUND_STATUS_UNCERTAIN_REUSE_SAME_REQUEST");
  const secondRefund=await refundPayPalOrder({},order.id,{}, {adminMutation,api:refundApi});assert.equal(secondRefund.ok,true);assert.equal(secondRefund.refund.status,"COMPLETED");
  assert.equal(apiCalls,2);assert.equal(providerRequestIds[0],providerRequestIds[1],"uncertain retries must reuse PayPal's idempotency request ID");assert.equal(order.refunded_cents,199);assert.equal(order.status,"refunded");

  const migration=await readFile(new URL("../docs/operations/048_paypal_sandbox_lifecycle_draft.sql",import.meta.url),"utf8");
  const source=await readFile(new URL("../src/paypal.js",import.meta.url),"utf8");
  assert.ok(!migrationFiles.includes("048_paypal_sandbox_lifecycle.sql"),"PayPal 048 must remain an unregistered draft until DB target, role grants and rollback are reviewed");
  assert.match(migration,/provider_capture_id text/);assert.match(migration,/request_id text not null unique/);assert.match(migration,/primary key\(environment,event_id\)/);
  assert.match(source,/PAYPAL_SANDBOX_ONLY/);assert.match(source,/PAYPAL_REFUND_STATUS_UNCERTAIN_REUSE_SAME_REQUEST/);assert.match(source,/requireAdminMutation/);
  console.log("PayPal sandbox lifecycle: raw signature verification, environment-specific webhook ID, event idempotency, capture/fee reconciliation and protected refund contract passed.");
}finally{for(const[name,value]of saved){if(value===undefined)delete process.env[name];else process.env[name]=value;}}

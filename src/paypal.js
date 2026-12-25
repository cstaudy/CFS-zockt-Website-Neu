import { createHash, randomUUID } from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount, requireAdmin } from "./projects.js";
import { requireAdminMutation } from "./admin-elevation.js";
const PAYPAL_TIMEOUT_MS=8000;
const PAYPAL_ENVIRONMENTS=new Set(["sandbox","live","disabled"]);
function paypalEnvironment(){
  const configured=[process.env.PAYPAL_ENV,process.env.PAYPAL_MODE]
    .map(value=>String(value||"").trim().toLowerCase()).filter(Boolean);
  if(configured.some(value=>!PAYPAL_ENVIRONMENTS.has(value)))return{value:"disabled",valid:false,error:"PAYPAL_ENVIRONMENT_INVALID"};
  if(configured.length===2&&configured[0]!==configured[1])return{value:"disabled",valid:false,error:"PAYPAL_ENVIRONMENT_CONFLICT"};
  return{value:configured[0]||"sandbox",valid:true,error:null};
}
function isLive(){return paypalEnvironment().value==="live";}
function liveAccepted(){return process.env.CFS_PAYPAL_LIVE_ACCEPTANCE==="yes";}
function sandboxAccepted(){return process.env.CFS_PAYPAL_SANDBOX_ACCEPTANCE==="yes";}
function checkoutAccepted(){const env=paypalEnvironment();return env.valid&&env.value!=="disabled"&&(env.value==="live"?liveAccepted():sandboxAccepted());}
function configured(){const env=paypalEnvironment();return Boolean(env.valid&&env.value!=="disabled"&&process.env.PAYPAL_CLIENT_ID&&process.env.PAYPAL_CLIENT_SECRET&&process.env.PAYPAL_CATALOG_JSON&&configuredWebhookId(env.value)&&checkoutAccepted());}
function base(){return isLive()?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";}
function catalog(){try{const value=JSON.parse(process.env.PAYPAL_CATALOG_JSON||"{}");return value&&typeof value==="object"?value:{};}catch{return {};}}
function paypalError(code,status=502){return Object.assign(new Error(code),{code,status});}
async function token(){const auth=Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString("base64");let r;try{r=await fetch(`${base()}/v1/oauth2/token`,{method:"POST",headers:{authorization:`Basic ${auth}`,"content-type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials",signal:AbortSignal.timeout(PAYPAL_TIMEOUT_MS)});}catch{throw paypalError("PAYPAL_UNAVAILABLE");}if(!r.ok)throw paypalError("PAYPAL_AUTH_FAILED");const body=await r.json().catch(()=>({}));if(!body.access_token)throw paypalError("PAYPAL_AUTH_FAILED");return body.access_token;}
async function paypal(path,options={}){const access=await token();let r;try{r=await fetch(`${base()}${path}`,{...options,headers:{authorization:`Bearer ${access}`,"content-type":"application/json",...(options.headers||{})},signal:AbortSignal.timeout(PAYPAL_TIMEOUT_MS)});}catch{throw paypalError("PAYPAL_UNAVAILABLE");}const body=await r.json().catch(()=>({}));if(!r.ok)throw paypalError(body?.details?.[0]?.description||"PAYPAL_REQUEST_FAILED");return body;}
function view(row){return{id:row.id,provider:row.provider,provider_order_id:row.provider_order_id,provider_capture_id:row.provider_capture_id||null,product_key:row.product_key,amount_cents:row.amount_cents,currency:row.currency,status:row.status,fee_cents:row.fee_cents==null?null:Number(row.fee_cents),refunded_cents:Number(row.refunded_cents||0),created_at:row.created_at,updated_at:row.updated_at};}
const ORDER_COLUMNS="id,provider,provider_order_id,provider_capture_id,product_key,amount_cents,currency,status,fee_cents,refunded_cents,created_at,updated_at";
function moneyCents(value){const match=/^(0|[1-9][0-9]*)(?:\.([0-9]{1,2}))?$/.exec(String(value??""));if(!match)return null;const whole=Number(match[1]),fraction=Number(String(match[2]||"").padEnd(2,"0")||"0"),cents=whole*100+fraction;return Number.isSafeInteger(cents)?cents:null;}
function webhookHeaders(headers){return{transmission_id:headers["paypal-transmission-id"],transmission_time:headers["paypal-transmission-time"],cert_url:headers["paypal-cert-url"],auth_algo:headers["paypal-auth-algo"],transmission_sig:headers["paypal-transmission-sig"]};}
function configuredWebhookId(environment=paypalEnvironment().value){return String(environment==="sandbox"?process.env.PAYPAL_SANDBOX_WEBHOOK_ID:environment==="live"?process.env.PAYPAL_LIVE_WEBHOOK_ID:"").trim();}
export async function verifyPayPalWebhook(rawBody,headers,{api=paypal,webhookId=configuredWebhookId()}={}){
  if(!Buffer.isBuffer(rawBody)||!rawBody.length||rawBody.length>1024*1024)return{error:"PAYPAL_WEBHOOK_BODY_INVALID",status:400};
  if(!webhookId)return{error:"PAYPAL_WEBHOOK_NOT_CONFIGURED",status:503};
  let event;try{event=JSON.parse(rawBody.toString("utf8"));}catch{return{error:"PAYPAL_WEBHOOK_JSON_INVALID",status:400};}
  const h=webhookHeaders(headers||{});
  if(Object.values(h).some(value=>!String(value||"").trim()))return{error:"PAYPAL_WEBHOOK_HEADERS_INVALID",status:400};
  const result=await api("/v1/notifications/verify-webhook-signature",{method:"POST",body:JSON.stringify({auth_algo:h.auth_algo,cert_url:h.cert_url,transmission_id:h.transmission_id,transmission_sig:h.transmission_sig,transmission_time:h.transmission_time,webhook_id:webhookId,webhook_event:event})});
  if(result.verification_status!=="SUCCESS")return{error:"PAYPAL_WEBHOOK_SIGNATURE_INVALID",status:403};
  return{ok:true,event};
}
async function applyWebhook(client,event,environment,rawBody){
  const eventType=String(event.event_type||"");
  const resource=event.resource&&typeof event.resource==="object"?event.resource:{};
  const related=resource.supplementary_data?.related_ids||{};
  const providerOrderId=String(related.order_id||resource.invoice_id||"").slice(0,128)||null;
  const refundUp=eventType==="PAYMENT.CAPTURE.REFUNDED"?String(resource.links?.find(link=>link?.rel==="up")?.href||"").split("/").at(-1):"";
  const captureId=String(eventType==="PAYMENT.CAPTURE.REFUNDED"?(related.capture_id||resource.capture_id||refundUp):(resource.id||related.capture_id||"")).slice(0,128)||null;
  const payloadHash=createHash("sha256").update(rawBody).digest("hex");
  const inserted=await client.query(`insert into commerce_paypal_webhook_events(event_id,event_type,environment,provider_order_id,provider_capture_id,payload_sha256,processing_state)
    values($1,$2,$3,$4,$5,$6,'received') on conflict(environment,event_id) do nothing returning event_id`,[String(event.id||""),eventType,environment,providerOrderId,captureId,payloadHash]);
  if(!inserted.rowCount){const prior=(await client.query("select processing_state,payload_sha256 from commerce_paypal_webhook_events where environment=$1 and event_id=$2 for update",[environment,event.id])).rows[0];if(prior?.payload_sha256!==payloadHash)return{error:"PAYPAL_WEBHOOK_EVENT_ID_COLLISION",status:409};if(prior?.processing_state!=="unmatched")return{duplicate:true};await client.query("update commerce_paypal_webhook_events set processing_state='received',processed_at=null where environment=$1 and event_id=$2",[environment,event.id]);}
  if(eventType==="PAYMENT.CAPTURE.COMPLETED"&&captureId){
    const cents=moneyCents(resource.amount?.value),currency=String(resource.amount?.currency_code||"").toUpperCase();
    if(cents===null||!/^[A-Z]{3}$/.test(currency)){await client.query("update commerce_paypal_webhook_events set processing_state='ignored',processed_at=now() where environment=$1 and event_id=$2",[environment,event.id]);return{matched:false};}
    const fee=moneyCents(resource.seller_receivable_breakdown?.paypal_fee?.value);
    const result=await client.query(`update commerce_orders set status='captured',provider_capture_id=$1,fee_cents=$2,provider_payload=jsonb_strip_nulls(provider_payload||jsonb_build_object('capture_status',$3)),updated_at=now()
      where provider='paypal' and environment=$4 and (provider_order_id=$5 or provider_capture_id=$1) and ($6::int is null or amount_cents=$6) and ($7='' or currency=$7) returning id`,[captureId,fee,String(resource.status||"COMPLETED"),environment,providerOrderId,cents,currency]);
    if(result.rowCount)await client.query("update commerce_paypal_webhook_events set processing_state='processed',processed_at=now() where environment=$1 and event_id=$2",[environment,event.id]);
    else await client.query("update commerce_paypal_webhook_events set processing_state='unmatched',processed_at=now() where environment=$1 and event_id=$2",[environment,event.id]);
    return{matched:result.rowCount>0};
  }
  if(eventType==="PAYMENT.CAPTURE.REFUNDED"&&captureId){
    const amount=moneyCents(resource.amount?.value),currency=String(resource.amount?.currency_code||"").toUpperCase(),refundId=String(resource.id||"").slice(0,128);
    const order=(await client.query("select id,amount_cents,currency,refunded_cents from commerce_orders where provider='paypal' and environment=$1 and provider_capture_id=$2 for update",[environment,captureId])).rows[0];
    if(order&&refundId&&amount!==null&&currency===String(order.currency).toUpperCase()){
      const linked=await client.query(`update commerce_paypal_refunds set provider_refund_id=$2,status='completed',updated_at=now()
        where id=(select id from commerce_paypal_refunds where order_id=$1 and amount_cents=$3 and provider_refund_id is null and status in ('requested','pending','unknown') order by created_at desc for update skip locked limit 1) returning id`,[order.id,refundId,amount]);
      if(!linked.rowCount)await client.query(`insert into commerce_paypal_refunds(order_id,provider_refund_id,request_id,amount_cents,currency,status)
        values($1,$2,$3,$4,$5,'completed') on conflict do nothing`,[order.id,refundId,`webhook:${environment}:${event.id}`,amount,currency]);
      const refunded=(await client.query("select coalesce(sum(amount_cents),0)::int as amount from commerce_paypal_refunds where order_id=$1 and status='completed'",[order.id])).rows[0].amount;
      const status=Number(refunded)>=Number(order.amount_cents)?"refunded":"partially_refunded";
      await client.query("update commerce_orders set refunded_cents=$2,status=$3,updated_at=now() where id=$1",[order.id,refunded,status]);
      await client.query("update commerce_paypal_webhook_events set processing_state='processed',processed_at=now() where environment=$1 and event_id=$2",[environment,event.id]);
      return{matched:true};
    }
  }
  await client.query("update commerce_paypal_webhook_events set processing_state='ignored',processed_at=now() where environment=$1 and event_id=$2",[environment,event.id]);
  return{matched:false};
}
export async function receivePayPalWebhook(rawBody,headers,{pool=getPool(),api=paypal}={}){
  const env=paypalEnvironment();if(!env.valid||env.value==="disabled")return{error:"PAYPAL_WEBHOOK_ENVIRONMENT_UNAVAILABLE",status:503};
  const verified=await verifyPayPalWebhook(rawBody,headers,{api});if(verified.error)return verified;
  const event=verified.event;if(!String(event.id||"")||String(event.id).length>128)return{error:"PAYPAL_WEBHOOK_EVENT_INVALID",status:400};
  const client=await pool.connect();try{await client.query("begin");const result=await applyWebhook(client,event,env.value,rawBody);if(result.error){await client.query("rollback");return result;}await client.query("commit");return{ok:true,...result};}catch(error){await client.query("rollback").catch(()=>{});return{error:error?.code==="42P01"?"PAYPAL_SCHEMA_REQUIRED":"PAYPAL_WEBHOOK_PROCESSING_FAILED",status:error?.code==="42P01"?503:500};}finally{client.release();}
}
export function paypalStatus(){const env=paypalEnvironment();return{configured:configured(),environment:env.value,configuration_valid:env.valid,configuration_error:env.error,webhook_configured:Boolean(configuredWebhookId(env.value)),live_blocked:env.value==="live"&&!liveAccepted(),sandbox_blocked:env.value==="sandbox"&&!sandboxAccepted(),catalog_products:Object.keys(catalog()).length};}
export async function createPayPalOrder(req,body){const account=await requireAccount(req);if(!account)return{error:"AUTHENTICATION_REQUIRED",status:401};const env=paypalEnvironment();if(!env.valid)return{error:env.error,status:503};if(env.value==="disabled")return{error:"PAYPAL_DISABLED",status:503};if(!checkoutAccepted())return{error:isLive()?"PAYPAL_LIVE_DISABLED":"PAYPAL_SANDBOX_DISABLED",status:503};if(!configured())return{error:"PAYPAL_NOT_READY",status:503};const key=String(body.product_key||"").trim(),item=catalog()[key],cents=Number(item?.amount_cents);if(!key||!item||!Number.isInteger(cents)||cents<1)return{error:"PRODUCT_NOT_AVAILABLE",status:400};const currency=String(item.currency||"EUR").toUpperCase(),order=await paypal("/v2/checkout/orders",{method:"POST",headers:{"PayPal-Request-Id":randomUUID()},body:JSON.stringify({intent:"CAPTURE",purchase_units:[{reference_id:key,description:String(item.name||key).slice(0,127),amount:{currency_code:currency,value:(cents/100).toFixed(2)}}]})}),row=await getPool().query(`insert into commerce_orders(account_id,provider,provider_order_id,product_key,amount_cents,currency,status,provider_payload,environment) values($1,'paypal',$2,$3,$4,$5,'created',$6::jsonb,$7) returning ${ORDER_COLUMNS}`,[account.id,order.id,key,cents,currency,JSON.stringify(order),env.value]);return{ok:true,order:view(row.rows[0]),approval_url:order.links?.find(x=>x.rel==='approve')?.href||null};}
export async function capturePayPalOrder(req,id){const account=await requireAccount(req);if(!account)return{error:"AUTHENTICATION_REQUIRED",status:401};const env=paypalEnvironment();if(!env.valid)return{error:env.error,status:503};if(env.value==="disabled")return{error:"PAYPAL_DISABLED",status:503};if(!checkoutAccepted())return{error:isLive()?"PAYPAL_LIVE_DISABLED":"PAYPAL_SANDBOX_DISABLED",status:503};const row=await getPool().query("select * from commerce_orders where id=$1 and account_id=$2 and environment=$3",[id,account.id,env.value]);if(!row.rows[0])return{error:"ORDER_NOT_FOUND",status:404};if(["captured","partially_refunded","refunded"].includes(row.rows[0].status))return{ok:true,order:view(row.rows[0])};const result=await paypal(`/v2/checkout/orders/${encodeURIComponent(row.rows[0].provider_order_id)}/capture`,{method:"POST",headers:{"PayPal-Request-Id":`capture:${row.rows[0].provider_order_id}`},body:"{}"}),capture=result.purchase_units?.[0]?.payments?.captures?.[0],expected=(Number(row.rows[0].amount_cents)/100).toFixed(2),actual=Number(capture?.amount?.value).toFixed(2),currency=String(capture?.amount?.currency_code||"").toUpperCase();if(!capture||actual!==expected||currency!==String(row.rows[0].currency).toUpperCase())throw paypalError("PAYPAL_AMOUNT_MISMATCH");const fee=moneyCents(capture.seller_receivable_breakdown?.paypal_fee?.value),status=result.status==='COMPLETED'?'captured':'approved',updated=await getPool().query(`update commerce_orders set status=$2,provider_capture_id=$3,fee_cents=$4,provider_payload=$5::jsonb,updated_at=now() where id=$1 and environment=$6 returning ${ORDER_COLUMNS}`,[id,status,capture.id,fee,JSON.stringify(result),env.value]);return{ok:status==='captured',order:view(updated.rows[0])};}

export async function refundPayPalOrder(req,id,body={}, {adminMutation=requireAdminMutation,api=paypal}={}){
  const auth=await adminMutation(req);if(auth.error)return auth;
  const env=paypalEnvironment();if(!env.valid||env.value!=="sandbox")return{error:"PAYPAL_SANDBOX_ONLY",status:409};if(!sandboxAccepted()||!configured())return{error:"PAYPAL_SANDBOX_DISABLED",status:503};
  const client=await auth.pool.connect();let order,requestId;
  try{await client.query("begin");order=(await client.query("select * from commerce_orders where id=$1 and provider='paypal' and environment='sandbox' for update",[id])).rows[0];if(!order){await client.query("rollback");return{error:"ORDER_NOT_FOUND",status:404};}if(!order.provider_capture_id){await client.query("rollback");return{error:"CAPTURE_NOT_FOUND",status:409};}
    const active=(await client.query("select * from commerce_paypal_refunds where order_id=$1 and status in ('requested','pending','unknown') order by created_at desc limit 1",[order.id])).rows[0];
    const requested=body.amount_cents===undefined?(active?Number(active.amount_cents):Number(order.amount_cents)-Number(order.refunded_cents||0)):Number(body.amount_cents);
    if(!Number.isSafeInteger(requested)||requested<1||requested>Number(order.amount_cents)-Number(order.refunded_cents||0)){await client.query("rollback");return{error:"REFUND_AMOUNT_INVALID",status:400};}
    if(active&&Number(active.amount_cents)!==requested){await client.query("rollback");return{error:"REFUND_STATUS_UNCERTAIN_CHECK_EXISTING_REQUEST",status:409};}
    if(active&&body.request_id&&String(body.request_id)!==String(active.request_id)){await client.query("rollback");return{error:"REFUND_STATUS_UNCERTAIN_REUSE_SAME_REQUEST",status:409};}
    requestId=String(active?.request_id||body.request_id||randomUUID());if(!/^[A-Za-z0-9._:-]{8,100}$/.test(requestId)){await client.query("rollback");return{error:"REFUND_REQUEST_ID_INVALID",status:400};}
    const existing=(await client.query("select * from commerce_paypal_refunds where request_id=$1",[requestId])).rows[0];if(existing&&["completed","pending"].includes(existing.status)){await client.query("commit");return{ok:true,refund:{id:existing.id,status:existing.status,amount_cents:existing.amount_cents,replayed:true}};}
    if(existing&&Number(existing.amount_cents)!==requested){await client.query("rollback");return{error:"REFUND_REQUEST_ID_REUSED",status:409};}
    const available=Number(order.amount_cents)-Number(order.refunded_cents||0);if(requested>available){await client.query("rollback");return{error:"REFUND_AMOUNT_INVALID",status:400};}
    if(!existing)await client.query(`insert into commerce_paypal_refunds(order_id,request_id,amount_cents,currency,status)
      values($1,$2,$3,$4,'requested')`,[order.id,requestId,requested,order.currency]);
    await client.query("commit");
  }catch(error){await client.query("rollback").catch(()=>{});return{error:error?.code==="42P01"?"PAYPAL_SCHEMA_REQUIRED":"PAYPAL_REFUND_PRECHECK_FAILED",status:error?.code==="42P01"?503:500};}finally{client.release();}
  let result;try{result=await api(`/v2/payments/captures/${encodeURIComponent(order.provider_capture_id)}/refund`,{method:"POST",headers:{"PayPal-Request-Id":requestId,prefer:"return=representation"},body:JSON.stringify({amount:{value:(Number(body.amount_cents===undefined?Number(order.amount_cents)-Number(order.refunded_cents||0):body.amount_cents)/100).toFixed(2),currency_code:order.currency}})});}catch(error){await auth.pool.query("update commerce_paypal_refunds set status='unknown',updated_at=now() where request_id=$1 and status='requested'",[requestId]).catch(()=>{});return{error:"PAYPAL_REFUND_STATUS_UNCERTAIN_REUSE_SAME_REQUEST",status:503};}
  const cents=moneyCents(result.amount?.value);if(!result.id||cents===null||cents<1||String(result.amount?.currency_code||"").toUpperCase()!==String(order.currency).toUpperCase()){await auth.pool.query("update commerce_paypal_refunds set status='unknown',updated_at=now() where request_id=$1 and status='requested'",[requestId]).catch(()=>{});return{error:"PAYPAL_REFUND_RESPONSE_INVALID",status:502};}
  try{await auth.pool.query(`insert into commerce_paypal_refunds(order_id,provider_refund_id,request_id,amount_cents,currency,status)
    values($1,$2,$3,$4,$5,$6) on conflict(request_id) do update set provider_refund_id=excluded.provider_refund_id,status=excluded.status,updated_at=now()`,[order.id,String(result.id),requestId,cents,order.currency,result.status==="COMPLETED"?"completed":"pending"]);
    const totals=(await auth.pool.query("select coalesce(sum(amount_cents),0)::int as amount from commerce_paypal_refunds where order_id=$1 and status='completed'",[order.id])).rows[0];const total=Number(totals.amount);const status=total>=Number(order.amount_cents)?"refunded":"partially_refunded";
    if(result.status==="COMPLETED")await auth.pool.query("update commerce_orders set refunded_cents=$2,status=$3,updated_at=now() where id=$1 and environment='sandbox'",[order.id,total,status]);
    await auth.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'paypal_sandbox_refund',$2::jsonb)",[auth.account.id,JSON.stringify({order_id:order.id,refund_id:String(result.id),amount_cents:cents,currency:order.currency,status:String(result.status||"")})]);
    return{ok:true,refund:{id:String(result.id),status:String(result.status||"unknown"),amount_cents:cents,currency:order.currency}};
  }catch{return{error:"PAYPAL_REFUND_PERSISTENCE_FAILED",status:503};}
}

export async function adminPayPalFinance(req){
  const auth=await requireAdmin(req);if(auth.error)return auth;
  try{const totals=(await auth.pool.query(`select environment,status,currency,count(*)::int as order_count,coalesce(sum(amount_cents),0)::bigint as gross_cents,coalesce(sum(fee_cents),0)::bigint as fees_cents,coalesce(sum(refunded_cents),0)::bigint as refunded_cents from commerce_orders where provider='paypal' group by environment,status,currency order by environment,status,currency`)).rows;
    const refunds=(await auth.pool.query(`select r.id,r.provider_refund_id,r.amount_cents,r.currency,r.status,r.created_at,o.environment,o.provider_order_id from commerce_paypal_refunds r join commerce_orders o on o.id=r.order_id order by r.created_at desc limit 200`)).rows;
    const orders=(await auth.pool.query(`select id,provider_order_id,provider_capture_id,product_key,amount_cents,currency,status,fee_cents,refunded_cents,environment,created_at,updated_at from commerce_orders where provider='paypal' order by created_at desc limit 200`)).rows;
    return{ok:true,live_payments_enabled:false,totals:totals.map(row=>({...row,gross_cents:Number(row.gross_cents),fees_cents:Number(row.fees_cents),refunded_cents:Number(row.refunded_cents)})),orders,refunds};
  }catch(error){return{error:error?.code==="42P01"?"PAYPAL_SCHEMA_REQUIRED":"ADMIN_PAYPAL_FINANCE_READ_FAILED",status:503};}
}

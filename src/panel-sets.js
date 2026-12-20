import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const kinds={twitch:new Set(["about","social","rules","schedule","setup","games","discord","support","contact"]),tiktok:new Set(["about","social","live","games","discord","setup","support","contact"])};
const styles=new Set(["platform","dark","clean"]),variants=new Set(["classic","split","orbit","frame","signal","minimal"]),MAX_SETS=24;
const fail=(error,status)=>({error,status});
const plain=(value,max)=>String(value??"").normalize("NFC").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max);
function normalizedSet(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const platform=raw.platform;
  if(!kinds[platform]||typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>80||
    raw.description!==undefined&&(typeof raw.description!=="string"||raw.description.length>300)||
    !styles.has(raw.style)||!new Set(["left","right"]).has(raw.logo_position)||!variants.has(raw.design_variant)||
    raw.accent!==undefined&&raw.accent!==""&&!/^#[0-9a-f]{6}$/i.test(raw.accent)||
    raw.logo_asset_id!==null&&raw.logo_asset_id!==undefined&&!UUID.test(String(raw.logo_asset_id))||
    !Array.isArray(raw.items)||raw.items.length<1||raw.items.length>9)return null;
  const seen=new Set(),orders=new Set();
  const items=[];
  for(const [index,item] of raw.items.entries()){
    if(!item||typeof item!=="object"||Array.isArray(item)||!kinds[platform].has(item.panel_type)||seen.has(item.panel_type)||
      !Number.isSafeInteger(item.order)||item.order<0||item.order>=raw.items.length||orders.has(item.order)||
      typeof item.title!=="string"||item.title.length>60||typeof item.body!=="string"||item.body.length>180||
      item.generated_media_id!==null&&item.generated_media_id!==undefined&&!UUID.test(String(item.generated_media_id)))return null;
    const overrides=item.overrides&&typeof item.overrides==="object"&&!Array.isArray(item.overrides)?item.overrides:{};
    if(Object.keys(overrides).some(key=>!new Set(["accent","logo_position","design_variant"]).has(key))||
      overrides.accent!==undefined&&!/^#[0-9a-f]{6}$/i.test(String(overrides.accent))||
      overrides.logo_position!==undefined&&!new Set(["left","right"]).has(overrides.logo_position)||
      overrides.design_variant!==undefined&&!variants.has(overrides.design_variant))return null;
    seen.add(item.panel_type);orders.add(item.order);
    items.push({panel_type:item.panel_type,title:plain(item.title,60),body:plain(item.body,180),order:item.order,
      overrides:{...(overrides.accent?{accent:overrides.accent.toLowerCase()}:{}),...(overrides.logo_position?{logo_position:overrides.logo_position}:{}),...(overrides.design_variant?{design_variant:overrides.design_variant}:{})},
      generated_media_id:item.generated_media_id||null});
  }
  return {type:"cfs_panel_set",platform,name:plain(raw.name,80),description:plain(raw.description||"",300),style:raw.style,
    accent:raw.accent?raw.accent.toLowerCase():"",logo_asset_id:raw.logo_asset_id||null,logo_position:raw.logo_position,
    design_variant:raw.design_variant,items:items.sort((a,b)=>a.order-b.order)};
}
export function validatePanelSet(value){return normalizedSet(value);}
function view(row){return{id:row.id,version:Number(row.version)||1,...row.data.panel_set,created_at:row.created_at,updated_at:row.updated_at};}
async function ownedAssets(client,accountId,set){
  const ids=[...new Set([set.logo_asset_id,...set.items.map(item=>item.generated_media_id)].filter(Boolean))];
  if(!ids.length)return true;
  const result=await client.query("select id from creator_assets where account_id=$1 and id=any($2::uuid[]) for key share",[accountId,ids]);
  return result.rowCount===ids.length;
}
async function lockAccount(client,accountId){
  const row=await client.query("select id from accounts where id=$1 for update",[accountId]);
  return row.rowCount===1;
}
export async function listPanelSets(req){
  const account=await requireAccount(req);if(!account)return fail("AUTHENTICATION_REQUIRED",401);
  const rows=await getPool().query("select id,name,data,version,created_at,updated_at from creator_projects where account_id=$1 and kind='design' and status<>'archived' and data->>'type'='cfs_panel_set' order by updated_at desc",[account.id]);
  return{ok:true,sets:rows.rows.map(view),module_state:{},limits:{max_sets:MAX_SETS}};
}
export async function savePanelSet(req,body,id=null){
  const account=await requireAccount(req);if(!account)return fail("AUTHENTICATION_REQUIRED",401);
  if(!body||typeof body!=="object"||Array.isArray(body))return fail("INVALID_PANEL_SET",400);
  const set=normalizedSet(body.set);if(!set)return fail("INVALID_PANEL_SET",400);
  const pool=getPool();
  const client=await pool.connect();
  try{
    await client.query("begin");
    if(!await lockAccount(client,account.id)){await client.query("rollback");return fail("AUTHENTICATION_REQUIRED",401)}
    if(!await ownedAssets(client,account.id,set)){await client.query("rollback");return fail("PANEL_SET_MEDIA_NOT_FOUND",404)}
    if(id){
      if(!UUID.test(String(id))||!Number.isSafeInteger(body.expected_version)||body.expected_version<1){await client.query("rollback");return fail("INVALID_PANEL_SET_VERSION",400)}
      const updated=await client.query("update creator_projects set name=$3,data=$4::jsonb,version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived' and version=$5 returning id,name,data,version,created_at,updated_at",[id,account.id,set.name,JSON.stringify({type:"cfs_panel_set",panel_set:set}),body.expected_version]);
      if(!updated.rows[0]){
        const exists=await client.query("select 1 from creator_projects where id=$1 and account_id=$2 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived'",[id,account.id]);
        await client.query("rollback");return exists.rowCount?fail("PANEL_SET_VERSION_CONFLICT",409):fail("PANEL_SET_NOT_FOUND",404);
      }
      await client.query("commit");return{ok:true,set:view(updated.rows[0])};
    }
    const count=await client.query("select count(*)::int as count from creator_projects where account_id=$1 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived'",[account.id]);
    if(Number(count.rows[0]?.count||0)>=MAX_SETS){await client.query("rollback");return fail("PANEL_SET_LIMIT_REACHED",402)}
    const inserted=await client.query("insert into creator_projects(account_id,kind,name,data) values($1,'design',$2,$3::jsonb) returning id,name,data,version,created_at,updated_at",[account.id,set.name,JSON.stringify({type:"cfs_panel_set",panel_set:set})]);
    await client.query("commit");return{ok:true,set:view(inserted.rows[0])};
  }catch(error){await client.query("rollback").catch(()=>{});throw error}finally{client.release()}
}
export async function duplicatePanelSet(req,id){
  const account=await requireAccount(req);if(!account)return fail("AUTHENTICATION_REQUIRED",401);if(!UUID.test(String(id)))return fail("PANEL_SET_NOT_FOUND",404);
  const pool=getPool(),client=await pool.connect();
  try{
    await client.query("begin");if(!await lockAccount(client,account.id)){await client.query("rollback");return fail("AUTHENTICATION_REQUIRED",401)}
    const source=(await client.query("select name,data from creator_projects where id=$1 and account_id=$2 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived'",[id,account.id])).rows[0];
    if(!source){await client.query("rollback");return fail("PANEL_SET_NOT_FOUND",404)}
    const count=await client.query("select count(*)::int as count from creator_projects where account_id=$1 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived'",[account.id]);
    if(Number(count.rows[0]?.count||0)>=MAX_SETS){await client.query("rollback");return fail("PANEL_SET_LIMIT_REACHED",402)}
    const set={...source.data.panel_set,name:plain(`${source.name} (Kopie)`,80)};
    const inserted=await client.query("insert into creator_projects(account_id,kind,name,data) values($1,'design',$2,$3::jsonb) returning id,name,data,version,created_at,updated_at",[account.id,set.name,JSON.stringify({type:"cfs_panel_set",panel_set:set})]);
    await client.query("commit");return{ok:true,set:view(inserted.rows[0])};
  }catch(error){await client.query("rollback").catch(()=>{});throw error}finally{client.release()}
}
export async function deletePanelSet(req,id,body={}){
  const account=await requireAccount(req);if(!account)return fail("AUTHENTICATION_REQUIRED",401);
  if(!UUID.test(String(id))||!Number.isSafeInteger(body.version)||body.version<1)return fail("INVALID_PANEL_SET_VERSION",400);
  const result=await getPool().query("update creator_projects set status='archived',version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived' and version=$3 returning id",[id,account.id,body.version]);
  if(result.rowCount)return listPanelSets(req);
  const exists=await getPool().query("select 1 from creator_projects where id=$1 and account_id=$2 and kind='design' and data->>'type'='cfs_panel_set' and status<>'archived'",[id,account.id]);
  return exists.rowCount?fail("PANEL_SET_VERSION_CONFLICT",409):fail("PANEL_SET_NOT_FOUND",404);
}

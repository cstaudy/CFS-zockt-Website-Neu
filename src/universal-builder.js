import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { listAssets } from "./assets.js";
import { listWidgets } from "./widget-adapter.js";

const designs=[
  {key:"blitze",label:"Blitze",description:"Klarer Neon-Look für Gaming",accent:"#20c7ff",second:"#8be9ff",surface:"#071827"},
  {key:"nacht",label:"Nacht",description:"Dunkel und fokussiert",accent:"#8b5cf6",second:"#c4b5fd",surface:"#100b20"},
  {key:"pulse",label:"Pulse",description:"Energie für Live-Momente",accent:"#ff4d8d",second:"#ffb86b",surface:"#210b18"}
];
const platforms=[{key:"obs",label:"OBS / Stream",short_label:"OBS",kind:"static"},{key:"tiktok",label:"TikTok LIVE",short_label:"TIKTOK",kind:"live"},{key:"twitch",label:"Twitch",short_label:"TWITCH",kind:"live"}];
const registry=[{key:"follower_goal",label:"Follower Goal",description:"Follower-Ziel",provider:"tiktok",available:true,mode:"goal",metric:"followers"},{key:"follower_goal",label:"Follower Goal",description:"Follower-Ziel",provider:"twitch",available:true,mode:"goal",metric:"followers"},{key:"chat",label:"Live Chat",description:"Chat-Feed",provider:"twitch",available:true,mode:"chat"}];
const MAX_BUNDLE_BYTES=512*1024,MAX_ELEMENTS=64,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const designKeys=new Set(designs.map(row=>row.key)),platformKeys=new Set(platforms.map(row=>row.key));
const cfsLibraryDesignIds=new Set(["abendstudio","blitze","eiskristall","futuristisch","mecha","nachtgarten","pixelhafen","sternenatlas","tuschefluss","flutlichtliga","nebelrevier","chromgasse","drachenhort","orbitkommando","sandkrone","sonnenwinkel","tiefenrausch","frostsignal","klingenhain","nachtkurve","rasterrausch","staubmond","wurzellicht","fliedernacht","perlglanz","salbeiruhe","silberkante","aprikosenglas","graphitgold","kirschseide","mintwelle"]);
const cfsLibraryColorIds=new Set(["blau","bordeaux","dunkelblau","dunkelgruen","gelb","gold","gruen","kupfer","lavendel","lila","orange","pink","rot","silber","tuerkis","weiss"]);
function view(row){const data=row.data||{},config=data.config||{};return{id:row.id,name:row.name,type:data.type||"universal_bundle",category:data.category||"custom",design_key:config.design_key||"blitze",platforms:Array.isArray(config.platforms)?config.platforms:["obs"],elements:Array.isArray(config.elements)?config.elements:[],widget_refs:Array.isArray(config.widget_refs)?config.widget_refs:[],settings:config.settings||{},version:row.version||1,created_at:row.created_at,updated_at:row.updated_at};}
async function account(req){return requireAccount(req);}
export function validateUniversalBundleConfig(value){
  if(!object(value)||typeof value.design_key!=="string"||!designKeys.has(value.design_key)||
    !Array.isArray(value.platforms)||value.platforms.length<1||value.platforms.length>3||
    new Set(value.platforms).size!==value.platforms.length||value.platforms.some(key=>typeof key!=="string"||!platformKeys.has(key))||
    !Array.isArray(value.elements)||value.elements.length>MAX_ELEMENTS||
    value.widget_refs!==undefined&&(!Array.isArray(value.widget_refs)||value.widget_refs.length>12||new Set(value.widget_refs).size!==value.widget_refs.length||value.widget_refs.some(id=>typeof id!=="string"||!UUID.test(id)))||
    !object(value.settings)||
    value.settings.canvas_mode!==undefined&&!['template','freeform'].includes(value.settings.canvas_mode)||
    Boolean(value.settings.cfs_design_id)!==Boolean(value.settings.cfs_design_color)||
    value.settings.cfs_design_id!==undefined&&value.settings.cfs_design_id!==""&&(typeof value.settings.cfs_design_id!=="string"||!cfsLibraryDesignIds.has(value.settings.cfs_design_id))||
    value.settings.cfs_design_color!==undefined&&value.settings.cfs_design_color!==""&&(typeof value.settings.cfs_design_color!=="string"||!cfsLibraryColorIds.has(value.settings.cfs_design_color))||
    Buffer.byteLength(JSON.stringify(value),"utf8")>MAX_BUNDLE_BYTES)return null;
  const ids=new Set();
  for(const element of value.elements){
    if(!object(element)||typeof element.id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(element.id)||ids.has(element.id)||
      typeof element.type!=="string"||element.type.length<1||element.type.length>80||
      typeof element.platform!=="string"||!value.platforms.includes(element.platform))return null;
    ids.add(element.id);
    for(const key of ["position","size"]){
      if(element[key]!==undefined&&(!object(element[key])||Object.values(element[key]).some(number=>typeof number!=="number"||!Number.isFinite(number))))return null;
    }
    if(element.rotation!==undefined&&(!Number.isFinite(element.rotation)||element.rotation < -180||element.rotation>180)||
      element.opacity!==undefined&&(!Number.isFinite(element.opacity)||element.opacity<0||element.opacity>1)||
      element.border_width!==undefined&&(!Number.isFinite(element.border_width)||element.border_width<0||element.border_width>40)||
      [element.fill,element.border_color].some(color=>color!==undefined&&(typeof color!=="string"||!/^#[0-9a-f]{6}$/i.test(color))))return null;
    if(element.source_url!==undefined&&
      (typeof element.source_url!=="string"||element.source_url.length>1000||!element.source_url.startsWith("/")||element.source_url.startsWith("//")))return null;
  }
  if(value.settings.background_source!==undefined&&(typeof value.settings.background_source!=="string"||value.settings.background_source.length>1000||!/^\/assets\/uploads\/[a-zA-Z0-9._/-]+$/.test(value.settings.background_source)||value.settings.background_source.includes("..")))return null;
  return value;
}
function validVersion(value){return Number.isSafeInteger(value)&&value>=1;}
async function resolveWidgetReferences(pool,accountId,ids){
  const wanted=Array.isArray(ids)?ids:[];
  if(wanted.length>12||new Set(wanted).size!==wanted.length||wanted.some(id=>typeof id!=="string"||!UUID.test(id)))return null;
  if(!wanted.length)return [];
  const rows=await pool.query("select id,name,data,version from creator_projects where account_id=$1 and kind='widget' and status <> 'archived' and id=any($2::uuid[])",[accountId,wanted]);
  if(rows.rowCount!==wanted.length)return null;
  const byId=new Map(rows.rows.map(row=>[String(row.id),row]));
  return wanted.map(id=>{const row=byId.get(id);return{widget_id:row.id,version:Number(row.version)||1,name:String(row.name||"Widget").slice(0,160),widget_type:String(row.data?.widget_type||row.data?.config?.widgetType||"obs_overlay").slice(0,80),kind:"reference"};});
}
export async function builderState(req){const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};const [assets,widgets,result,templateRows]=await Promise.all([listAssets(req),listWidgets(req),getPool().query("select id,name,data,status,version,created_at,updated_at from creator_projects where account_id=$1 and kind='design' and status <> 'archived' and coalesce(data->>'type','')='universal_bundle' order by updated_at desc",[a.id]),getPool().query("select id,name,data,status,version,created_at,updated_at from creator_projects where account_id=$1 and kind='design' and status <> 'archived' and coalesce(data->>'type','')='universal_template' order by updated_at desc",[a.id])]);return{ok:true,designs,platforms,registry,assets:assets.assets||[],widgets:widgets.widgets||[],bundles:result.rows.map(view),templates:templateRows.rows.map(view),access:{plan:a.plan||"free"},settings:{}};}
export async function saveBundle(req,body,id=null){
  const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  if(!object(body)||body.name!==undefined&&(typeof body.name!=="string"||!body.name.trim()||body.name.length>140))return{error:"INVALID_BUNDLE_REQUEST",status:400};
  const config=validateUniversalBundleConfig(body.config);if(!config)return{error:"INVALID_BUNDLE_CONFIG",status:400};
  const name=(body.name||"Mein Creator Bundle").trim().slice(0,140),pool=getPool();
  const widgetRefs=await resolveWidgetReferences(pool,a.id,config.widget_refs||[]);if(!widgetRefs)return{error:"BUNDLE_WIDGET_REFERENCE_INVALID",status:400};
  config.widget_refs=widgetRefs;
  if(id){
    if(!UUID.test(String(id)))return{error:"BUNDLE_NOT_FOUND",status:404};
    if(!validVersion(body.version))return{error:"INVALID_BUNDLE_VERSION",status:400};
    const found=await pool.query("select * from creator_projects where id=$1 and account_id=$2 and kind='design' and status <> 'archived'",[id,a.id]);
    if(!found.rows[0])return{error:"BUNDLE_NOT_FOUND",status:404};
    if(Number(body.version)!==Number(found.rows[0].version))return{error:"BUNDLE_VERSION_CONFLICT",status:409};
    const r=await pool.query("update creator_projects set name=$3,data=$4::jsonb,version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and version=$5 returning id,name,data,status,version,created_at,updated_at",[id,a.id,name,JSON.stringify({type:"universal_bundle",config}),body.version]);
    return r.rows[0]?{ok:true,bundle:view(r.rows[0])}:{error:"BUNDLE_VERSION_CONFLICT",status:409};
  }
  const r=await pool.query("insert into creator_projects(account_id,kind,name,data) values($1,'design',$2,$3::jsonb) returning id,name,data,status,version,created_at,updated_at",[a.id,name,JSON.stringify({type:"universal_bundle",config})]);
  return{ok:true,bundle:view(r.rows[0])};
}
const personalTemplateCategories=new Set(["stream","overlay","podcast","social","branding","custom"]);
export function validatePersonalTemplateMetadata(body){
  if(!object(body)||typeof body.name!=="string"||!body.name.trim()||body.name.length>140)return null;
  const category=String(body.category||"custom");if(!personalTemplateCategories.has(category))return null;
  return{name:body.name.trim().slice(0,140),category};
}
export async function savePersonalTemplate(req,body){
  const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  const metadata=validatePersonalTemplateMetadata(body),config=validateUniversalBundleConfig(body?.config);
  if(!metadata||!config)return{error:"INVALID_PERSONAL_TEMPLATE",status:400};
  const pool=getPool(),widgetRefs=await resolveWidgetReferences(pool,a.id,config.widget_refs||[]);
  if(!widgetRefs)return{error:"BUNDLE_WIDGET_REFERENCE_INVALID",status:400};
  config.widget_refs=widgetRefs;
  const result=await pool.query("insert into creator_projects(account_id,kind,name,data) values($1,'design',$2,$3::jsonb) returning id,name,data,status,version,created_at,updated_at",[a.id,metadata.name,JSON.stringify({type:"universal_template",category:metadata.category,config})]);
  return{ok:true,template:view(result.rows[0])};
}
export async function renamePersonalTemplate(req,id,body){
  const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  const metadata=validatePersonalTemplateMetadata({...body,category:body?.category||"custom"});
  if(!UUID.test(String(id))||!metadata||!validVersion(body.version))return{error:"INVALID_PERSONAL_TEMPLATE",status:400};
  const result=await getPool().query("update creator_projects set name=$3,data=jsonb_set(data,'{category}',to_jsonb($4::text),true),version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and data->>'type'='universal_template' and version=$5 returning id,name,data,status,version,created_at,updated_at",[id,a.id,metadata.name,metadata.category,body.version]);
  if(result.rows[0])return{ok:true,template:view(result.rows[0])};
  const exists=await getPool().query("select version from creator_projects where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and data->>'type'='universal_template'",[id,a.id]);
  return exists.rows[0]?{error:"BUNDLE_VERSION_CONFLICT",status:409}:{error:"BUNDLE_NOT_FOUND",status:404};
}
export async function deletePersonalTemplate(req,id,body){
  const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  if(!UUID.test(String(id))||!validVersion(body?.version))return{error:"INVALID_PERSONAL_TEMPLATE",status:400};
  const result=await getPool().query("update creator_projects set status='archived',version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and data->>'type'='universal_template' and version=$3 returning id",[id,a.id,body.version]);
  if(result.rowCount)return{ok:true,deleted:true};
  const exists=await getPool().query("select id from creator_projects where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and data->>'type'='universal_template'",[id,a.id]);
  return exists.rows[0]?{error:"BUNDLE_VERSION_CONFLICT",status:409}:{error:"BUNDLE_NOT_FOUND",status:404};
}
export async function renameBundle(req,id,body){
  const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  if(!UUID.test(String(id))||!object(body)||!validVersion(body.version)||typeof body.name!=="string"||!body.name.trim()||body.name.length>140)return{error:"INVALID_BUNDLE_REQUEST",status:400};
  const pool=getPool(),name=body.name.trim().slice(0,140),found=await pool.query("select id,version from creator_projects where id=$1 and account_id=$2 and kind='design' and status <> 'archived'",[id,a.id]);
  if(!found.rows[0])return{error:"BUNDLE_NOT_FOUND",status:404};
  if(Number(body.version)!==Number(found.rows[0].version))return{error:"BUNDLE_VERSION_CONFLICT",status:409};
  const r=await pool.query("update creator_projects set name=$3,version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and version=$4 returning id,name,data,status,version,created_at,updated_at",[id,a.id,name,body.version]);
  return r.rows[0]?{ok:true,bundle:view(r.rows[0])}:{error:"BUNDLE_VERSION_CONFLICT",status:409};
}
export async function deleteBundle(req,id,body){
  const a=await account(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  if(!UUID.test(String(id))||!object(body)||!validVersion(body.version))return{error:"INVALID_BUNDLE_VERSION",status:400};
  const pool=getPool(),r=await pool.query("update creator_projects set status='archived',version=version+1,updated_at=now() where id=$1 and account_id=$2 and kind='design' and status <> 'archived' and version=$3 returning id",[id,a.id,body.version]);
  if(r.rowCount)return{ok:true,deleted:true};
  const existing=await pool.query("select 1 from creator_projects where id=$1 and account_id=$2 and kind='design' and status <> 'archived'",[id,a.id]);
  return existing.rows[0]?{error:"BUNDLE_VERSION_CONFLICT",status:409}:{error:"BUNDLE_NOT_FOUND",status:404};
}

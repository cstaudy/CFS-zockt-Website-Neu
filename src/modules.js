import { currentAccount } from "./auth.js";
import { getPool } from "./db.js";
import { readCreatorSetup, saveCreatorSetup } from "./creator-settings.js";
import { tiktokConfigured } from "./tiktok.js";
import { twitchConfigured } from "./twitch.js";
import { readCreatorEvidence, launcherEvidence, launcherOnline } from "./creator-status-evidence.js";
import { buildCreatorCatalog } from "./creator-module-catalog.js";
export async function modulesState(req){
  const a=await currentAccount(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  const evidence=await readCreatorEvidence(getPool(),a.id,{tiktok:tiktokConfigured(),twitch:twitchConfigured()});
  return {ok:true,...buildCreatorCatalog(a,evidence),account_id:a.id};
}
export async function launcherModuleState(req,body=null,write=false){
  const a=await currentAccount(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  if(write){const saved=await saveCreatorSetup(getPool(),a.id,body);return saved.error?saved:{ok:true,state:{creator_setup:saved.creator_setup},setup_version:saved.setup_version,setup_status:saved.setup_status,updated_at:saved.updated_at};}
  const setup=await readCreatorSetup(getPool(),a.id);
  const devices=(await getPool().query("select id,machine_name,client_version,status,obs_connected,obs_version,last_seen_at from launcher_devices where account_id=$1 order by updated_at desc",[a.id])).rows;
  const now=Date.now(), evidence=launcherEvidence(devices,now);
  return {ok:true,setup_version:setup.setup_version,setup_status:setup.setup_status,updated_at:setup.updated_at,state:{creator_setup:setup.creator_setup,devices:devices.map(d=>({...d,online:launcherOnline(d,now),obs_connected:launcherOnline(d,now)&&d.obs_connected===true})),paired:evidence.paired,connected:evidence.paired,online:evidence.online,obs_connected:evidence.obs_connected}};
}
const AUDIO_DEFAULTS=Object.freeze({preset_name:"Mein Stream",master:80,voice:85,game:65,soundboard:70});
const AUDIO_FIELDS=["preset_name","master","voice","game","soundboard"];
const plainObject=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const AUDIO_ASSET_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeAudioPreset(value){
  if(!plainObject(value)||Object.keys(value).length!==AUDIO_FIELDS.length||!AUDIO_FIELDS.every(key=>Object.hasOwn(value,key)))return null;
  const preset_name=typeof value.preset_name==="string"?value.preset_name.trim():"";
  if(!preset_name||preset_name.length>80||/[\u0000-\u001f\u007f]/.test(preset_name))return null;
  const levels={};
  for(const key of AUDIO_FIELDS.slice(1)){
    if(!Number.isSafeInteger(value[key])||value[key]<0||value[key]>100)return null;
    levels[key]=value[key];
  }
  return {preset_name,...levels};
}

// The browser editor cannot persist local PCM bytes in a project row. It can,
// however, persist the bounded edit recipe and an explicitly saved,
// account-owned library asset for restoration and Cut Studio handoff.
export function normalizeAudioSample(value){
  if(value===null)return null;
  if(!plainObject(value))return null;
  const allowed=new Set(["source_name","asset_id","duration_ms","start_ms","end_ms","fade_in_ms","fade_out_ms","gain_db","peak_limit"]);
  if(Object.keys(value).some(key=>!allowed.has(key)))return null;
  const source_name=typeof value.source_name==="string"?value.source_name.trim().slice(0,160):"";
  const asset_id=value.asset_id===undefined||value.asset_id===null?null:String(value.asset_id);
  if(asset_id!==null&&!AUDIO_ASSET_ID.test(asset_id))return null;
  const duration_ms=value.duration_ms,start_ms=value.start_ms,end_ms=value.end_ms;
  if(!Number.isSafeInteger(duration_ms)||duration_ms<1||duration_ms>24*60*60*1000||
     !Number.isSafeInteger(start_ms)||start_ms<0||start_ms>=duration_ms||
     !Number.isSafeInteger(end_ms)||end_ms<=start_ms||end_ms>duration_ms)return null;
  const fade_in_ms=value.fade_in_ms,fade_out_ms=value.fade_out_ms,gain_db=value.gain_db;
  if(!Number.isSafeInteger(fade_in_ms)||fade_in_ms<0||fade_in_ms>5000||
     !Number.isSafeInteger(fade_out_ms)||fade_out_ms<0||fade_out_ms>5000||
     typeof gain_db!=="number"||!Number.isFinite(gain_db)||gain_db<-24||gain_db>12||
     typeof value.peak_limit!=="boolean")return null;
  return {source_name,asset_id,duration_ms,start_ms,end_ms,fade_in_ms,fade_out_ms,gain_db,peak_limit:value.peak_limit};
}

function storedAudioPreset(value){
  if(!plainObject(value))return {...AUDIO_DEFAULTS};
  // Accept the earlier local preset shape on read, but always return the
  // canonical form used by the current Audio Studio UI.
  return normalizeAudioPreset({
    preset_name:value.preset_name??AUDIO_DEFAULTS.preset_name,
    master:value.master??value.microphone??AUDIO_DEFAULTS.master,
    voice:value.voice??AUDIO_DEFAULTS.voice,
    game:value.game??AUDIO_DEFAULTS.game,
    soundboard:value.soundboard??value.alerts??AUDIO_DEFAULTS.soundboard
  })||{...AUDIO_DEFAULTS};
}

function storedAudioSample(value){
  return normalizeAudioSample(value) || null;
}

function audioRevision(value){
  return Number.isSafeInteger(value)&&value>=1?value:null;
}

export async function audioModuleState(req,body=null){
  const a=await currentAccount(req);if(!a)return{error:"AUTHENTICATION_REQUIRED",status:401};
  const pool=getPool();
  if(body===null){
    const row=(await pool.query("select data,version,updated_at from creator_projects where account_id=$1 and kind='audio' and status<>'archived' order by updated_at desc limit 1",[a.id])).rows[0];
    return {ok:true,state:storedAudioPreset(row?.data),sample:storedAudioSample(row?.data?.sample),version:row?.version??null,updated_at:row?.updated_at??null,status:"preset_and_editor"};
  }
  if(!plainObject(body)||!Object.hasOwn(body,"expected_version")||(!Object.hasOwn(body,"state")&&!Object.hasOwn(body,"sample")))return{error:"INVALID_AUDIO_PRESET_REQUEST",status:400};
  const state=Object.hasOwn(body,"state")?normalizeAudioPreset(body.state):null;
  if(Object.hasOwn(body,"state")&&!state)return{error:"INVALID_AUDIO_PRESET",status:400};
  const sample=Object.hasOwn(body,"sample")?normalizeAudioSample(body.sample):undefined;
  if(Object.hasOwn(body,"sample")&&body.sample!==null&&sample===null)return{error:"INVALID_AUDIO_SAMPLE",status:400};
  if(body.expected_version!==null&&audioRevision(body.expected_version)===null)return{error:"INVALID_AUDIO_PRESET_VERSION",status:400};
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("select id from accounts where id=$1 for update",[a.id]);
    if(sample?.asset_id){
      const owned=await client.query("select id from creator_assets where id=$1 and account_id=$2 and media_type='audio'",[sample.asset_id,a.id]);
      if(!owned.rows[0]){await client.query("ROLLBACK");return{error:"AUDIO_ASSET_NOT_FOUND",status:404};}
    }
    const found=(await client.query("select id,data,version,updated_at from creator_projects where account_id=$1 and kind='audio' and status<>'archived' order by updated_at desc limit 1 for update",[a.id])).rows[0];
    if(found){
      if(body.expected_version!==found.version){await client.query("ROLLBACK");return{error:"AUDIO_PRESET_VERSION_CONFLICT",status:409};}
      const nextData={...(plainObject(found.data)?found.data:{}),...(state||{}),...(sample!==undefined?{sample}: {})};
      const updated=(await client.query("update creator_projects set name='Audio Preset',data=$2::jsonb,version=version+1,updated_at=now() where id=$1 and account_id=$3 and kind='audio' and status<>'archived' and version=$4 returning data,version,updated_at",[found.id,JSON.stringify(nextData),a.id,found.version])).rows[0];
      if(!updated){await client.query("ROLLBACK");return{error:"AUDIO_PRESET_VERSION_CONFLICT",status:409};}
      await client.query("COMMIT");
      return{ok:true,state:storedAudioPreset(updated.data),sample:storedAudioSample(updated.data?.sample),version:updated.version,updated_at:updated.updated_at,status:"preset_and_editor"};
    }
    if(body.expected_version!==null){await client.query("ROLLBACK");return{error:"AUDIO_PRESET_VERSION_CONFLICT",status:409};}
    const nextData={...(state||AUDIO_DEFAULTS),...(sample!==undefined?{sample}: {})};
    const created=(await client.query("insert into creator_projects(account_id,kind,name,data) values($1,'audio','Audio Preset',$2::jsonb) returning data,version,updated_at",[a.id,JSON.stringify(nextData)])).rows[0];
    await client.query("COMMIT");
    return{ok:true,state:storedAudioPreset(created.data),sample:storedAudioSample(created.data?.sample),version:created.version,updated_at:created.updated_at,status:"preset_and_editor"};
  }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;}
  finally{client.release();}
}

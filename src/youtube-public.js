import {ProviderHttpError,providerRequest} from "./provider-http.js";
import { getPool } from "./db.js";
import { publicYouTubeForAccount } from "./youtube.js";
import {dedupeYoutubeVideos,normalizeYoutubeChannel,normalizeYoutubePage,normalizeYoutubePlaylists,YOUTUBE_MAX_RESULTS} from "./youtube-contracts.js";

const TTL_MS=300_000;
const MAX_BYTES=512*1024;
let cache={value:null,expiresAt:0};
let inFlight=null;

function selector(env=process.env){
  const id=String(env.YOUTUBE_PUBLIC_CHANNEL_ID||"").trim();
  if(id)return {id};
  const handle=String(env.YOUTUBE_PUBLIC_CHANNEL_HANDLE||"").trim().replace(/^@/,"");
  return handle?{forHandle:handle}:null;
}
function accountSelector(env=process.env){
  const id=String(env.YOUTUBE_PUBLIC_ACCOUNT_ID||"").trim();
  if(id)return {kind:"id",value:id};
  const email=String(env.YOUTUBE_PUBLIC_ACCOUNT_EMAIL||"").trim().toLowerCase();
  return email?{kind:"email",value:email}:null;
}
export function youtubePublicConfigured(env=process.env){return Boolean(env.YOUTUBE_API_KEY&&selector(env))}
function empty(providerStatus="NOT CONFIGURED",last=null){
  return {ok:true,available:false,provider_status:providerStatus,stale:Boolean(last),channel:last?.channel||null,videos:last?.videos||[],playlists:last?.playlists||[],pagination:last?.pagination||{next_page_token:null,prev_page_token:null,total_results:null},live:{status:"unknown",video:null},last_success_at:last?.last_success_at||null,message:"Bestätigte YouTube-Daten sind derzeit nicht verfügbar."};
}
function statusFor(error){
  if(error?.code==="PROVIDER_RATE_LIMITED")return"RATE LIMITED";
  if(error?.code==="PROVIDER_UNAUTHORIZED")return"AUTHORIZATION REQUIRED";
  if(["PROVIDER_TIMEOUT","PROVIDER_NETWORK_ERROR","PROVIDER_TEMPORARILY_UNAVAILABLE"].includes(error?.code))return"PROVIDER UNAVAILABLE";
  return"SYNC ERROR";
}
async function query(endpoint,search){
  return (await providerRequest({provider:"youtube",endpoint,search:{...search,key:process.env.YOUTUBE_API_KEY},maxBytes:MAX_BYTES})).data;
}
async function fetchPublic(){
  const account=accountSelector();
  if(account){
    try{
      const query=account.kind==="id"?"select id from accounts where id=$1 limit 1":"select id from accounts where lower(email)=lower($1) limit 1";
      const row=(await getPool().query(query,[account.value])).rows?.[0];
      return row?.id?await publicYouTubeForAccount(row.id):empty("PUBLIC ACCOUNT NOT FOUND",cache.value);
    }catch{return empty("PUBLIC ACCOUNT UNAVAILABLE",cache.value)}
  }
  if(!youtubePublicConfigured())return empty("NOT CONFIGURED",cache.value);
  try{
    const picked=selector();
    const channelPayload=await query("channels",{part:"snippet,contentDetails,statistics",...picked});
    const expected=picked.id||"";
    const channel=normalizeYoutubeChannel(channelPayload,expected);
    if(!channel)return empty("EMPTY RESPONSE",cache.value);
    if(!channel.uploads_playlist_id)return empty("UPLOADS PLAYLIST UNAVAILABLE",cache.value);
    const pagePayload=await query("playlistItems",{part:"snippet,contentDetails",playlistId:channel.uploads_playlist_id,maxResults:YOUTUBE_MAX_RESULTS});
    const ids=(Array.isArray(pagePayload?.items)?pagePayload.items:[]).map(item=>item?.contentDetails?.videoId).filter(Boolean);
    const playlistQuery=Promise.allSettled([
      ids.length?query("videos",{part:"snippet,contentDetails,statistics,liveStreamingDetails",id:[...new Set(ids)].slice(0,50).join(",")}):Promise.resolve({items:[]}),
      query("playlists",{part:"snippet,contentDetails",channelId:channel.id,maxResults:12})
    ]);
    const [videoResult,playlistResult]=await playlistQuery;
    if(videoResult.status==="rejected")throw videoResult.reason;
    const videos=dedupeYoutubeVideos(videoResult.value?.items,YOUTUBE_MAX_RESULTS);
    const playlists=playlistResult.status==="fulfilled"?normalizeYoutubePlaylists(playlistResult.value,12):[];
    const live=videos.find(video=>video.live_status==="live")||null;
    const upcoming=videos.find(video=>video.live_status==="upcoming")||null;
    const value={ok:true,available:true,provider_status:"VERIFIED",stale:false,channel,videos,playlists,pagination:normalizeYoutubePage(pagePayload),live:{status:live?"live":upcoming?"upcoming":"unknown",video:live||upcoming},last_success_at:new Date().toISOString(),message:"Nur öffentliche YouTube-Daten des konfigurierten Kanals werden angezeigt."};
    cache={value,expiresAt:Date.now()+TTL_MS};
    return value;
  }catch(error){return empty(statusFor(error),cache.value)}
}
export async function publicYoutube({pool=getPool(),env=process.env,loadPublicAccount=publicYouTubeForAccount,loadApi=fetchPublic}={}){
  const account=accountSelector(env);
  let publicAccountId=null;
  if(account){
    try{
      const query=account.kind==="id"?"select id from accounts where id=$1 limit 1":"select id from accounts where lower(email)=lower($1) limit 1";
      const row=(await pool.query(query,[account.value])).rows?.[0];
      if(!row?.id){clearYoutubePublicCache();return empty("PUBLIC ACCOUNT NOT FOUND")}
      const visibility=(await pool.query("select youtube_enabled from creator_public_visibility where account_id=$1",[row.id])).rows?.[0];
      if(visibility?.youtube_enabled!==true){clearYoutubePublicCache();return empty("PRIVATE")}
      publicAccountId=row.id;
    }catch{clearYoutubePublicCache();return empty("PUBLIC ACCOUNT UNAVAILABLE")}
  }
  if(cache.value&&cache.expiresAt>Date.now())return cache.value;
  if(inFlight)return inFlight;
  inFlight=(async()=>{
    let apiResult=null;
    if(youtubePublicConfigured(env)){
      try{apiResult=await loadApi()}catch{apiResult=null}
      if(apiResult?.available===true)return apiResult;
    }
    if(publicAccountId){
      let accountResult;
      try{accountResult=await loadPublicAccount(publicAccountId)}catch{accountResult=null}
      const expected=selector(env);
      if(accountResult?.available===true){
        const channel=accountResult.channel;
        const idMatches=expected?.id&&channel?.id===expected.id;
        const handleMatches=expected?.forHandle&&String(channel?.custom_url||"").replace(/^@/,"").toLowerCase()===expected.forHandle.toLowerCase();
        if(!idMatches&&!handleMatches)return empty("CHANNEL MISMATCH",cache.value);
        return {...accountResult,public:true};
      }
      if(accountResult)return accountResult;
    }
    return apiResult||empty("NOT CONFIGURED",cache.value);
  })().then(value=>{
    cache={value,expiresAt:Date.now()+TTL_MS};
    return value;
  }).finally(()=>{inFlight=null});
  return inFlight;
}
export function clearYoutubePublicCache(){cache={value:null,expiresAt:0}}

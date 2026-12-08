const YOUTUBE_HOSTS=new Set(["www.youtube.com","youtube.com","youtu.be"]);
const THUMBNAIL_HOSTS=["ytimg.com","ggpht.com"];
export const YOUTUBE_MAX_RESULTS=20;

function text(value,max=2000){return typeof value==="string"?value.trim().slice(0,max):""}
function safeCount(value){if(value===null||value===undefined||value==="")return null;const n=Number(value);return Number.isSafeInteger(n)&&n>=0?n:null}
function validId(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{6,64}$/.test(value)?value:""}
function validHttpsUrl(value,hosts){try{const url=new URL(String(value||""));if(url.protocol!=="https:"||url.username||url.password||url.port)return"";const host=url.hostname.toLowerCase();if(!hosts.some(allowed=>host===allowed||host.endsWith(`.${allowed}`)))return"";return url.href}catch{return""}}

export function youtubeVideoUrl(id){const value=validId(id);return value?`https://www.youtube.com/watch?v=${encodeURIComponent(value)}`:""}
export function normalizeYoutubeThumbnail(value){return validHttpsUrl(value,THUMBNAIL_HOSTS)}
export function parseYoutubeDuration(value){
  if(typeof value!=="string")return null;
  const match=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);
  if(!match)return null;
  const seconds=(Number(match[1]||0)*3600)+(Number(match[2]||0)*60)+Number(match[3]||0);
  return Number.isSafeInteger(seconds)&&seconds>=0?seconds:null;
}

export function normalizeYoutubeChannel(payload,expectedId=""){
  const item=Array.isArray(payload?.items)?payload.items[0]:null;
  const id=validId(item?.id);
  if(!item||!id||expectedId&&id!==expectedId)return null;
  const snippet=item.snippet||{},stats=item.statistics||{},content=item.contentDetails||{};
  const thumbnails=snippet.thumbnails||{};
  return {
    id,
    title:text(snippet.title,200),
    description:text(snippet.description,3000),
    custom_url:text(snippet.customUrl,100),
    published_at:typeof snippet.publishedAt==="string"?snippet.publishedAt:null,
    profile_image_url:normalizeYoutubeThumbnail(thumbnails.high?.url||thumbnails.medium?.url||thumbnails.default?.url),
    uploads_playlist_id:validId(content.relatedPlaylists?.uploads),
    subscriber_count:safeCount(stats.subscriberCount),
    hidden_subscriber_count:stats.hiddenSubscriberCount===true,
    view_count:safeCount(stats.viewCount),
    video_count:safeCount(stats.videoCount),
    url:`https://www.youtube.com/channel/${encodeURIComponent(id)}`
  };
}

export function normalizeYoutubeVideo(item){
  const id=validId(item?.contentDetails?.videoId||item?.id?.videoId||item?.id);
  if(!id)return null;
  const snippet=item.snippet||{},content=item.contentDetails||{},stats=item.statistics||{},thumbs=snippet.thumbnails||{};
  const liveStatus=["live","upcoming","none"].includes(snippet.liveBroadcastContent)?snippet.liveBroadcastContent:"unknown";
  return {
    id,
    title:text(snippet.title,300),
    description:text(snippet.description,3000),
    published_at:typeof snippet.publishedAt==="string"?snippet.publishedAt:null,
    thumbnail_url:normalizeYoutubeThumbnail(thumbs.maxres?.url||thumbs.high?.url||thumbs.medium?.url||thumbs.default?.url),
    duration_seconds:parseYoutubeDuration(content.duration),
    view_count:safeCount(stats.viewCount),
    like_count:safeCount(stats.likeCount),
    comment_count:safeCount(stats.commentCount),
    live_status:liveStatus,
    url:youtubeVideoUrl(id)
  };
}

export function dedupeYoutubeVideos(items,max=YOUTUBE_MAX_RESULTS){
  const seen=new Set(),out=[];
  for(const item of Array.isArray(items)?items:[]){const video=normalizeYoutubeVideo(item);if(!video||seen.has(video.id))continue;seen.add(video.id);out.push(video);if(out.length>=max)break}
  return out.sort((a,b)=>(Date.parse(b.published_at||"")||0)-(Date.parse(a.published_at||"")||0)||a.id.localeCompare(b.id));
}

export function normalizeYoutubePage(payload){
  return {next_page_token:text(payload?.nextPageToken,200)||null,prev_page_token:text(payload?.prevPageToken,200)||null,total_results:safeCount(payload?.pageInfo?.totalResults)};
}

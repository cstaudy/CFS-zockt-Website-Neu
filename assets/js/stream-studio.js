(()=>{"use strict";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let cfsStudioInstallPrompt=null;
function setupCfsStudioInstall(){
  const button=$("#installCfsStudio");
  if(!button)return;
  const standalone=window.matchMedia?.("(display-mode: standalone)")?.matches===true||window.navigator.standalone===true;
  if(standalone){button.hidden=true;return}
  window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();cfsStudioInstallPrompt=event;button.hidden=false});
  window.addEventListener("appinstalled",()=>{cfsStudioInstallPrompt=null;button.hidden=true;toast("CFS Studio wurde als App installiert.")});
  button.onclick=async()=>{
    if(!cfsStudioInstallPrompt){toast("Die App-Installation ist in diesem Browser gerade nicht verfügbar.",true);return}
    const prompt=cfsStudioInstallPrompt;cfsStudioInstallPrompt=null;button.hidden=true;await prompt.prompt();
  };
}
const clone=v=>JSON.parse(JSON.stringify(v));
const state={data:null,config:null,version:null,settings:null,previewSceneId:"",sourceFilter:"all",sourceQuery:"",saving:false,lastSavedConfig:null,taking:false,drag:null,multistreamLimit:1,layoutEditing:false,layoutDragId:"",layoutDragArmed:"",layoutSaveTimer:null,layoutResize:null,zoneResize:null,composerSceneId:"",composerConfig:null,composerLayout:"landscape",composerSelectedItem:"",composerZoom:.35,composerDirty:false,composerDrag:null,maxScenes:0,sceneDragId:"",sceneDragArmed:"",activityEvents:[],activityFilter:"all",activityProvider:"all",activityPaused:false,activityLoading:false,activityTimer:null,activityLastUpdated:null,runtime:null,runtimeLoading:false,runtimeTimer:null,runtimeLastUpdated:null,liveHealthSamples:[],sessionTransferredBytes:0,sessionLastSampleAt:null,sessionLastUploadKbps:0,sessionTimer:null};
const DEFAULT_CONFIG={version:5,program_scene_id:"",preview_scene_id:"",scene_order:[],overlay_widget_ids:[],overlay_layout:{},transition:{type:"fade",duration_ms:350},lifecycle:{enabled:false,auto_runtime:false,starting_scene_id:"",live_scene_id:"",brb_scene_id:"",ending_scene_id:"",offline_scene_id:""},workspace_layout:{version:3,zones:{left:["scenes","sources"],center:["monitors","scene_composer","transition","overlay_rack"],right:["session","lifecycle","preflight","multistream"],bottom:["audio","capture","output"],wide:["activity","health"]},sizes:{},columns:{left_px:280,right_px:340}},workspace_presets:[],capture_sources:{display:false,window:false,game:false,camera:false},audio:{microphone:{level:85,muted:false},game:{level:80,muted:false},discord:{level:80,muted:false},music:{level:65,muted:false},alerts:{level:90,muted:false}},output:{profile:"1080p60",destination:"recording_only",encoder:"auto",bitrate_kbps:6000,audio_bitrate_kbps:160,recording_format:"mkv",recording_tracks:{mix:true,mic:true,game:true,discord:true,music:true,alerts:true}},multistream:{mode:"launcher_local",destinations:[{id:"twitch",label:"Twitch",provider:"twitch",enabled:false,profile:"1080p60",bitrate_kbps:6000,audio_bitrate_kbps:160},{id:"tiktok",label:"TikTok",provider:"tiktok",enabled:false,profile:"vertical1080p60",bitrate_kbps:4500,audio_bitrate_kbps:160},{id:"kick",label:"Kick",provider:"kick",enabled:false,profile:"1080p60",bitrate_kbps:6000,audio_bitrate_kbps:160}],failure_policy:"isolate_destination",cloud_relay:false,credentials:"launcher_local_only"}};
function toast(message,bad=false){const el=$("#streamToast");el.textContent=message;el.classList.toggle("bad",bad);el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,2600)}
function sceneById(id){return (state.data?.scenes||[]).find(scene=>String(scene.id)===String(id))||null}
function registryDef(type){return (state.data?.registry||[]).find(item=>item.key===type)||null}
function sourceById(id){return (state.data?.widgets||[]).find(item=>String(item.id)===String(id))||null}
function isOverlay(source){const def=registryDef(source.widget_type);return def?.source_kind==="static"||/overlay|frame|lower_third|starting_screen|social_bar/i.test(String(source.widget_type||""))}
function sourceLabel(source){return registryDef(source.widget_type)?.label||source.widget_type||"Widget"}
function normalizeStreamTarget(input,index){const src=input&&typeof input==="object"?input:{};const providers=["twitch","tiktok","kick","facebook","custom_rtmp"];const provider=providers.includes(String(src.provider))?String(src.provider):"custom_rtmp";const id=String(src.id||`target_${index+1}`).toLowerCase().replace(/[^a-z0-9_-]/g,"_").slice(0,64)||`target_${index+1}`;const profile=["1080p60","1080p30","720p60","vertical1080p60"].includes(src.profile)?src.profile:(provider==="tiktok"?"vertical1080p60":"1080p60");return{id,label:String(src.label||provider).slice(0,48),provider,enabled:src.enabled===true,profile,bitrate_kbps:Math.max(1000,Math.min(30000,Math.round(Number(src.bitrate_kbps)||(provider==="tiktok"?4500:6000)))),audio_bitrate_kbps:[128,160,192,256,320].includes(Number(src.audio_bitrate_kbps))?Number(src.audio_bitrate_kbps):160,credential_mode:"launcher_local"}}
const DOCK_ZONES=["left","center","right","bottom","wide"];
const DOCK_ITEMS=["scenes","monitors","scene_composer","transition","overlay_rack","sources","capture","audio","output","preflight","lifecycle","session","health","activity","multistream"];
const LEGACY_WORKSPACE_V2={version:2,zones:{left:["scenes"],center:["monitors","scene_composer","transition","overlay_rack"],right:["sources"],bottom:["capture","audio","output"],wide:["preflight","lifecycle","session","health","activity","multistream"]},sizes:{},columns:{left_px:250,right_px:310}};
const DEFAULT_WORKSPACE={version:3,zones:{left:["scenes","sources"],center:["monitors","scene_composer","transition","overlay_rack"],right:["session","lifecycle","preflight","multistream"],bottom:["audio","capture","output"],wide:["activity","health"]},sizes:{},columns:{left_px:280,right_px:340}};
function workspaceZonesMatch(a,b){return DOCK_ZONES.every(zone=>JSON.stringify(Array.isArray(a?.[zone])?a[zone]:[])===JSON.stringify(Array.isArray(b?.[zone])?b[zone]:[]))}
function migrateWorkspaceLayout(input){const source=input&&typeof input==="object"&&!Array.isArray(input)?input:{},columns=source.columns&&typeof source.columns==="object"?source.columns:{};const legacyColumns=(columns.left_px===undefined||Number(columns.left_px)===250)&&(columns.right_px===undefined||Number(columns.right_px)===310);if(Number(source.version||0)<3&&workspaceZonesMatch(source.zones,LEGACY_WORKSPACE_V2.zones)&&!Object.keys(source.sizes||{}).length&&legacyColumns){return clone(DEFAULT_WORKSPACE)}return source}
function clampWorkspaceNumber(value,min,max,fallback){const n=Number(value);return Number.isFinite(n)?Math.round(Math.max(min,Math.min(max,n))):fallback}
function normalizeWorkspaceLayout(input){const source=migrateWorkspaceLayout(input);const zones=source.zones&&typeof source.zones==="object"&&!Array.isArray(source.zones)?source.zones:{};const allowed=new Set(DOCK_ITEMS),seen=new Set(),clean={version:3,zones:{},sizes:{},columns:{left_px:280,right_px:340}};for(const zone of DOCK_ZONES){clean.zones[zone]=[];for(const raw of Array.isArray(zones[zone])?zones[zone]:[]){const id=String(raw||"");if(!allowed.has(id)||seen.has(id))continue;seen.add(id);clean.zones[zone].push(id)}}for(const zone of DOCK_ZONES){for(const id of DEFAULT_WORKSPACE.zones[zone]){if(seen.has(id))continue;seen.add(id);clean.zones[zone].push(id)}}const sizes=source.sizes&&typeof source.sizes==="object"&&!Array.isArray(source.sizes)?source.sizes:{};for(const id of DOCK_ITEMS){const raw=sizes[id];if(!raw||typeof raw!=="object"||Array.isArray(raw))continue;const width=Number(raw.width_px),height=Number(raw.height_px),size={};if(Number.isFinite(width))size.width_px=clampWorkspaceNumber(width,220,1600,220);if(Number.isFinite(height))size.height_px=clampWorkspaceNumber(height,80,1400,80);if(Object.keys(size).length)clean.sizes[id]=size}const columns=source.columns&&typeof source.columns==="object"&&!Array.isArray(source.columns)?source.columns:{};clean.columns.left_px=clampWorkspaceNumber(columns.left_px,190,520,280);clean.columns.right_px=clampWorkspaceNumber(columns.right_px,220,620,340);return clean}
function normalizeWorkspacePreset(input,index=0){const src=input&&typeof input==="object"?input:{};let id=String(src.id||`workspace_${index+1}`).toLowerCase().replace(/[^a-z0-9_-]/g,"_").slice(0,64);if(!id)id=`workspace_${index+1}`;return{id,name:String(src.name||`Workspace ${index+1}`).trim().slice(0,40)||`Workspace ${index+1}`,layout:normalizeWorkspaceLayout(src.layout)}}
function normalizeWorkspacePresets(input){const seen=new Set(),out=[];for(const [index,raw] of (Array.isArray(input)?input:[]).slice(0,6).entries()){const preset=normalizeWorkspacePreset(raw,index);if(seen.has(preset.id))continue;seen.add(preset.id);out.push(preset)}return out}
function normalizeConfig(input){const base=clone(DEFAULT_CONFIG),cfg=input&&typeof input==="object"?input:{};base.program_scene_id=String(cfg.program_scene_id||"");base.preview_scene_id=String(cfg.preview_scene_id||"");base.scene_order=[...new Set(Array.isArray(cfg.scene_order)?cfg.scene_order.map(String):[])].slice(0,100);base.overlay_widget_ids=[...new Set(Array.isArray(cfg.overlay_widget_ids)?cfg.overlay_widget_ids.map(String):[])].slice(0,24);base.overlay_layout=cfg.overlay_layout&&typeof cfg.overlay_layout==="object"&&!Array.isArray(cfg.overlay_layout)?cfg.overlay_layout:{};const t=cfg.transition&&typeof cfg.transition==="object"?cfg.transition:{};base.transition.type=["cut","fade","dissolve","slide_left","slide_right","slide_up","zoom"].includes(String(t.type))?String(t.type):"fade";base.transition.duration_ms=base.transition.type==="cut"?0:Math.max(120,Math.min(2500,Math.round(Number(t.duration_ms)||350)));const lc=cfg.lifecycle&&typeof cfg.lifecycle==="object"?cfg.lifecycle:{};base.lifecycle={enabled:lc.enabled===true,auto_runtime:lc.auto_runtime===true,starting_scene_id:String(lc.starting_scene_id||""),live_scene_id:String(lc.live_scene_id||""),brb_scene_id:String(lc.brb_scene_id||""),ending_scene_id:String(lc.ending_scene_id||""),offline_scene_id:String(lc.offline_scene_id||"")};base.workspace_layout=normalizeWorkspaceLayout(cfg.workspace_layout);base.workspace_presets=normalizeWorkspacePresets(cfg.workspace_presets);for(const key of Object.keys(base.capture_sources))base.capture_sources[key]=cfg.capture_sources?.[key]===true;for(const key of Object.keys(base.audio)){const legacy=key==="game"?cfg.audio?.desktop:null,row=cfg.audio?.[key]||legacy||{};base.audio[key].level=Math.max(0,Math.min(100,Math.round(Number(row.level??base.audio[key].level))));base.audio[key].muted=row.muted===true}const o=cfg.output||{};base.output.profile=["1080p60","1080p30","720p60","vertical1080p60"].includes(o.profile)?o.profile:"1080p60";base.output.destination=["recording_only","tiktok","twitch","kick","facebook","custom_rtmp"].includes(o.destination)?o.destination:"recording_only";base.output.encoder=["auto","nvenc","amd","qsv","software"].includes(o.encoder)?o.encoder:"auto";base.output.bitrate_kbps=Math.max(1000,Math.min(30000,Math.round(Number(o.bitrate_kbps)||6000)));base.output.audio_bitrate_kbps=[128,160,192,256,320].includes(Number(o.audio_bitrate_kbps))?Number(o.audio_bitrate_kbps):160;base.output.recording_format=["mkv","mp4"].includes(o.recording_format)?o.recording_format:"mkv";const tracks=o.recording_tracks&&typeof o.recording_tracks==="object"?o.recording_tracks:{};base.output.recording_tracks={mix:tracks.mix!==false,mic:tracks.mic!==false&&tracks.audio1!==false,game:tracks.game!==false&&tracks.audio2!==false,discord:tracks.discord!==false,music:tracks.music!==false,alerts:tracks.alerts!==false};if(!Object.values(base.output.recording_tracks).some(Boolean))base.output.recording_tracks.mix=true;const m=cfg.multistream&&typeof cfg.multistream==="object"?cfg.multistream:{};const raw=Array.isArray(m.destinations)&&m.destinations.length?m.destinations:base.multistream.destinations;base.multistream.destinations=[];const seen=new Set();raw.filter(target=>String(target?.provider||"").toLowerCase()!=="youtube").slice(0,8).forEach((target,index)=>{const clean=normalizeStreamTarget(target,index);if(!seen.has(clean.id)){seen.add(clean.id);base.multistream.destinations.push(clean)}});for(const preset of DEFAULT_CONFIG.multistream.destinations){if(!seen.has(preset.id)){seen.add(preset.id);base.multistream.destinations.push(normalizeStreamTarget(preset,base.multistream.destinations.length))}}base.multistream.destinations=base.multistream.destinations.slice(0,8);base.multistream.mode="launcher_local";base.multistream.failure_policy="isolate_destination";base.multistream.cloud_relay=false;base.multistream.credentials="launcher_local_only";return base}
const SCENE_TRANSITIONS=new Set(["cut","fade","dissolve","slide_left","slide_right","slide_up","zoom"]);
const SCENE_EASINGS=new Set(["smooth","ease","ease_in_out","linear"]);
function normalizeSceneOrder(){if(!state.config)return;const ids=(state.data?.scenes||[]).map(scene=>String(scene.id)),allowed=new Set(ids),seen=new Set(),ordered=[];for(const raw of state.config.scene_order||[]){const id=String(raw);if(allowed.has(id)&&!seen.has(id)){seen.add(id);ordered.push(id)}}for(const id of ids){if(!seen.has(id)){seen.add(id);ordered.push(id)}}state.config.scene_order=ordered}
function orderedScenes(){normalizeSceneOrder();const map=new Map((state.data?.scenes||[]).map(scene=>[String(scene.id),scene]));return(state.config?.scene_order||[]).map(id=>map.get(String(id))).filter(Boolean)}
function composerScene(){return(state.data?.scenes||[]).find(scene=>String(scene.id)===String(state.composerSceneId))||null}
const NATIVE_SCENE_SOURCES=[
  {id:"native:screen",source_kind:"native",native_type:"screen",name:"Bildschirm",widget_type:"native_screen",canvas:{width:1920,height:1080}},
  {id:"native:window",source_kind:"native",native_type:"window",name:"Fenster",widget_type:"native_window",canvas:{width:1280,height:720}},
  {id:"native:game",source_kind:"native",native_type:"game",name:"Game Capture",widget_type:"native_game",canvas:{width:1920,height:1080}},
  {id:"native:camera",source_kind:"native",native_type:"camera",name:"Kamera",widget_type:"native_camera",canvas:{width:1280,height:720}}
];
function nativeSceneSource(id){return NATIVE_SCENE_SOURCES.find(item=>String(item.id)===String(id))||null}
function composerSource(id){return sourceById(id)||nativeSceneSource(id)}
function composerSourceForItem(item){return composerSource(item?.source_id||item?.widget_id)}
function sceneTransitionDefaults(){return{type:"cut",duration_ms:0,easing:"smooth"}}
function normalizeSceneTransition(input={}){const src=input&&typeof input==="object"?input:{},type=SCENE_TRANSITIONS.has(String(src.type||""))?String(src.type):"cut",easing=SCENE_EASINGS.has(String(src.easing||""))?String(src.easing):"smooth",raw=Number(src.duration_ms??src.durationMs);return{type,duration_ms:type==="cut"?0:Math.round(Math.max(120,Math.min(2500,Number.isFinite(raw)?raw:450))),easing}}
function sceneTransitionLabel(input={}){return({cut:"Schnitt",fade:"Fade",dissolve:"Dissolve",slide_left:"Slide rechts",slide_right:"Slide links",slide_up:"Slide hoch",zoom:"Zoom"})[normalizeSceneTransition(input).type]||"Schnitt"}
function composerLayoutKey(){return state.composerLayout==="tiktok_vertical"?"tiktok_vertical":"landscape"}
function composerProfile(config=state.composerConfig,key=composerLayoutKey()){return key==="tiktok_vertical"?{key:"tiktok_vertical",width:1080,height:1920}:{key:"landscape",width:1920,height:1080}}
function emptySceneLayout(profile="landscape"){const p=composerProfile(null,profile);return{canvas:{width:p.width,height:p.height,background:"transparent",safe_area:true},items:[]}}
function sceneDefaults(profile="landscape"){const key=profile==="tiktok_vertical"?"tiktok_vertical":"landscape",landscape=emptySceneLayout("landscape"),tiktok_vertical=emptySceneLayout("tiktok_vertical"),active=key==="tiktok_vertical"?tiktok_vertical:landscape;return{version:2,profile:key,canvas:active.canvas,transition:sceneTransitionDefaults(),items:active.items,layouts:{landscape,tiktok_vertical}}}
function normalizeComposerRouting(input={}){const src=input&&typeof input==="object"?input:{};return{live:src.live!==false,recording:src.recording!==false,landscape:src.landscape!==false,tiktok_vertical:src.tiktok_vertical!==false}}
function normalizeComposerFilters(input={}){const src=input&&typeof input==="object"?input:{};return{brightness:Math.max(.25,Math.min(2,Number(src.brightness)||1)),contrast:Math.max(.25,Math.min(2,Number(src.contrast)||1)),saturation:Math.max(0,Math.min(3,Number(src.saturation??1))),blur_px:Math.max(0,Math.min(20,Number(src.blur_px??src.blurPx)||0))}}
function normalizeComposerCrop(input={}){const src=input&&typeof input==="object"?input:{};return{left:Math.max(0,Math.min(4096,Math.round(Number(src.left)||0))),top:Math.max(0,Math.min(4096,Math.round(Number(src.top)||0))),right:Math.max(0,Math.min(4096,Math.round(Number(src.right)||0))),bottom:Math.max(0,Math.min(4096,Math.round(Number(src.bottom)||0)))}}
function composerFilterCss(filters={}){const f=normalizeComposerFilters(filters);return`brightness(${f.brightness}) contrast(${f.contrast}) saturate(${f.saturation}) blur(${f.blur_px}px)`}
function composerRouteAllows(item,key=composerLayoutKey(),mode="live"){const r=normalizeComposerRouting(item?.routing);return r[mode==="recording"?"recording":"live"]!==false&&r[key]!=="false"&&r[key]!==false}
function normalizeComposerItem(item,index){const nativeType=String(item?.native_source?.type||item?.nativeSource?.type||"");const sourceKind=item?.source_kind==="native"||nativeType?"native":"widget";const sourceId=String(item?.source_id||(sourceKind==="native"?`native:${nativeType}`:(item?.widget_id||item?.widgetId||"")));const source=composerSource(sourceId);return{id:String(item?.id||`item_${Date.now()}_${index}`),source_kind:sourceKind,source_id:sourceId,widget_id:sourceKind==="widget"?String(item?.widget_id||item?.widgetId||sourceId):"",native_source:sourceKind==="native"?{id:sourceId,type:nativeType||source?.native_type||"screen",label:String(item?.native_source?.label||source?.name||"Lokale Quelle"),width:Math.max(64,Math.min(7680,Math.round(Number(item?.native_source?.width||source?.canvas?.width||1920)))),height:Math.max(64,Math.min(4320,Math.round(Number(item?.native_source?.height||source?.canvas?.height||1080))))}:null,visible:item?.visible!==false,x:Math.round(Number(item?.x)||0),y:Math.round(Number(item?.y)||0),scale:Math.max(.1,Math.min(5,Number(item?.scale)||1)),opacity:Math.max(0,Math.min(1,Number(item?.opacity??1))),rotation:Math.max(-360,Math.min(360,Number(item?.rotation)||0)),z_index:Math.max(-1000,Math.min(1000,Math.round(Number(item?.z_index??item?.zIndex??index)))),locked:item?.locked===true,routing:normalizeComposerRouting(item?.routing),filters:normalizeComposerFilters(item?.filters),crop:normalizeComposerCrop(item?.crop)}}
function normalizeComposerLayout(input={},profile="landscape"){const p=composerProfile(null,profile),src=input&&typeof input==="object"?input:{};return{canvas:{width:p.width,height:p.height,background:String(src.canvas?.background||"transparent").slice(0,40),safe_area:src.canvas?.safe_area!==false},items:(Array.isArray(src.items)?src.items:[]).slice(0,24).map(normalizeComposerItem).filter(item=>item.source_id)}}
function mirrorComposerLayout(layout,fromKey,toKey){const from=composerProfile(null,fromKey),to=composerProfile(null,toKey),src=normalizeComposerLayout(layout,fromKey),xRatio=to.width/from.width,yRatio=to.height/from.height;return normalizeComposerLayout({canvas:{...src.canvas},items:src.items.map(item=>({...item,x:Math.round(item.x*xRatio),y:Math.round(item.y*yRatio)}))},toKey)}
function normalizeComposerConfig(input={},fallback="landscape"){const src=input&&typeof input==="object"?clone(input):{},profile=src.profile==="tiktok_vertical"?"tiktok_vertical":(fallback==="tiktok_vertical"?"tiktok_vertical":"landscape");let landscape,tiktok_vertical;if(src.layouts&&typeof src.layouts==="object"){landscape=normalizeComposerLayout(src.layouts.landscape||{},"landscape");tiktok_vertical=normalizeComposerLayout(src.layouts.tiktok_vertical||{},"tiktok_vertical")}else{const legacy=normalizeComposerLayout({canvas:src.canvas,items:src.items},profile);if(profile==="landscape"){landscape=legacy;tiktok_vertical=mirrorComposerLayout(legacy,"landscape","tiktok_vertical")}else{tiktok_vertical=legacy;landscape=mirrorComposerLayout(legacy,"tiktok_vertical","landscape")}}const base={version:2,profile,transition:normalizeSceneTransition(src.transition),layouts:{landscape,tiktok_vertical}};const active=base.layouts[composerLayoutKey()]||base.layouts[profile];base.canvas=active.canvas;base.items=active.items;return base}
function syncComposerActiveLayout(){if(!state.composerConfig)return;const key=composerLayoutKey(),layout=state.composerConfig.layouts?.[key]||emptySceneLayout(key);state.composerConfig.layouts=state.composerConfig.layouts||{};state.composerConfig.layouts[key]=layout;state.composerConfig.canvas=layout.canvas;state.composerConfig.items=layout.items}
function setComposerLayout(key,{quiet=false}={}){if(!state.composerConfig)return;state.composerLayout=key==="tiktok_vertical"?"tiktok_vertical":"landscape";syncComposerActiveLayout();if(state.composerSelectedItem&&!state.composerConfig.items.some(item=>String(item.id)===String(state.composerSelectedItem)))state.composerSelectedItem="";state.composerZoom=state.composerLayout==="tiktok_vertical"?.32:.35;renderComposer();if(!quiet)toast(state.composerLayout==="tiktok_vertical"?"9:16 Canvas aktiv. Quellen bleiben mit 16:9 verknüpft.":"16:9 Canvas aktiv. Quellen bleiben mit 9:16 verknüpft.")}
function copyComposerLayoutToOther(){if(!state.composerConfig)return;const from=composerLayoutKey(),to=from==="landscape"?"tiktok_vertical":"landscape",source=state.composerConfig.layouts[from];if(!source)return;state.composerConfig.layouts[to]=mirrorComposerLayout(source,from,to);markComposerDirty();toast(`${from==="landscape"?"16:9":"9:16"} Positionen proportional nach ${to==="landscape"?"16:9":"9:16"} kopiert.`)}
function composerSelectedItem(){return state.composerConfig?.items?.find(item=>String(item.id)===String(state.composerSelectedItem))||null}
function markComposerDirty(){state.composerDirty=true;renderComposerStatus()}
function renderComposerStatus(){const scene=composerScene(),status=$("#composerSceneStatus");if(!status)return;if(!scene){status.textContent="KEINE SCENE";status.className="scene-composer-status";return}status.textContent=`${scene.status==="live"?"LIVE":"DRAFT"}${state.composerDirty?" · NICHT GESPEICHERT":""}`;status.className=`scene-composer-status ${scene.status==="live"?"live":""} ${state.composerDirty?"dirty":""}`}
function selectComposerScene(id,{force=false}={}){id=String(id||"");if(!id)return;if(!force&&state.composerDirty&&state.composerSceneId&&state.composerSceneId!==id&&!confirm("Ungespeicherte Scene-Änderungen verwerfen?"))return;const scene=(state.data?.scenes||[]).find(item=>String(item.id)===id);if(!scene)return;state.composerSceneId=id;state.composerLayout=scene.profile==="tiktok_vertical"?"tiktok_vertical":"landscape";state.composerConfig=normalizeComposerConfig(scene.draft_config||scene.published_config||sceneDefaults(scene.profile),scene.profile);syncComposerActiveLayout();state.composerSelectedItem="";state.composerDirty=false;state.composerZoom=state.composerLayout==="tiktok_vertical"?.32:.35;renderScenes();renderComposer();renderSourceLibrary()}
function composerEasingCss(key){return({smooth:"cubic-bezier(.16,1,.3,1)",ease:"ease",ease_in_out:"ease-in-out",linear:"linear"})[key]||"cubic-bezier(.16,1,.3,1)"}
function composerTransitionFrames(type){if(type==="fade")return[{opacity:0},{opacity:1}];if(type==="dissolve")return[{opacity:0,filter:"blur(14px)"},{opacity:1,filter:"blur(0)"}];if(type==="slide_left")return[{opacity:.2,transform:"translateX(9%)"},{opacity:1,transform:"translateX(0)"}];if(type==="slide_right")return[{opacity:.2,transform:"translateX(-9%)"},{opacity:1,transform:"translateX(0)"}];if(type==="slide_up")return[{opacity:.2,transform:"translateY(8%)"},{opacity:1,transform:"translateY(0)"}];if(type==="zoom")return[{opacity:0,transform:"scale(1.055)"},{opacity:1,transform:"scale(1)"}];return null}
function previewComposerTransition(){const node=$("#composerViewport"),transition=normalizeSceneTransition(state.composerConfig?.transition);if(!node||transition.type==="cut"){toast("Schnitt hat keine Animationsdauer.");return}if(matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){toast("Transitions-Vorschau ist wegen reduzierter Bewegung deaktiviert.");return}const frames=composerTransitionFrames(transition.type);if(!frames||typeof node.animate!=="function"){toast("Übergang kann in diesem Browser nicht animiert werden.",true);return}node.getAnimations?.().forEach(animation=>animation.cancel());node.animate(frames,{duration:transition.duration_ms,easing:composerEasingCss(transition.easing),fill:"both"})}
function fitComposer(){if(!state.composerConfig)return;const p=composerProfile(),viewport=$("#composerViewport"),canvas=$("#composerCanvas");if(!viewport||!canvas)return;const maxWidth=Math.max(280,Math.min(920,(viewport.parentElement?.clientWidth||920)-8)),fit=Math.min(maxWidth/p.width,620/p.height,1),scale=Math.max(.12,Math.min(1.25,state.composerZoom||fit));state.composerZoom=scale;viewport.style.width=`${Math.round(p.width*scale)}px`;viewport.style.height=`${Math.round(p.height*scale)}px`;canvas.style.width=`${p.width}px`;canvas.style.height=`${p.height}px`;canvas.style.transform=`scale(${scale})`;canvas.style.background=state.composerConfig.canvas?.background||"transparent";canvas.dataset.layout=composerLayoutKey();const guide=$("#composerSafeGuide"),vertical=p.key==="tiktok_vertical",mx=vertical?70:60,my=vertical?120:54;if(guide){guide.hidden=state.composerConfig.canvas?.safe_area===false;guide.style.left=`${mx}px`;guide.style.right=`${mx}px`;guide.style.top=`${my}px`;guide.style.bottom=`${my}px`}$("#composerZoomValue").textContent=`${Math.round(scale*100)}%`}
function renderComposerItems(){const host=$("#composerItems");if(!host||!state.composerConfig)return;host.innerHTML=[...(state.composerConfig.items||[])].sort((a,b)=>(a.z_index||0)-(b.z_index||0)).map(item=>{const source=composerSourceForItem(item),url=source?.source_urls?.obs||source?.source_url;if(!source)return"";const width=Number(source.canvas?.width||item.native_source?.width||600),height=Number(source.canvas?.height||item.native_source?.height||120),hidden=item.visible===false,routeOff=!composerRouteAllows(item,composerLayoutKey(),"live"),filter=composerFilterCss(item.filters),native=item.source_kind==="native";const body=native?`<div class="scene-composer-native-placeholder" style="width:${width}px;height:${height}px"><b>${CFS.escape(source.name||"Lokale Quelle")}</b><small>LAUNCHER · ${CFS.escape(String(item.native_source?.type||"native").toUpperCase())}</small></div>`:(url?`<iframe src="${CFS.escape(url)}" width="${width}" height="${height}" scrolling="no" tabindex="-1"></iframe>`:"");return body?`<div class="scene-composer-item ${native?"native":""} ${String(item.id)===String(state.composerSelectedItem)?"selected":""} ${item.locked?"locked":""} ${routeOff?"route-off":""}" data-composer-item="${CFS.escape(item.id)}" style="left:${item.x}px;top:${item.y}px;opacity:${hidden?0:(routeOff?Math.min(.28,item.opacity):item.opacity)};z-index:${item.z_index};transform:rotate(${item.rotation||0}deg) scale(${item.scale||1});filter:${filter}">${body}<span>${CFS.escape(source.name||sourceLabel(source))}${native?" · LOKAL":""}${item.locked?" · 🔒":""}${routeOff?" · OUTPUT AUS":""}</span></div>`:""}).join("")}
function renderComposerProperties(){const props=$("#composerProperties"),item=composerSelectedItem();if(!props)return;props.hidden=!item;if(!item)return;const source=composerSourceForItem(item),routing=normalizeComposerRouting(item.routing),filters=normalizeComposerFilters(item.filters),crop=normalizeComposerCrop(item.crop);$("#composerSelectedSourceName").textContent=source?.name||sourceLabel(source||{});$("#composerItemX").value=item.x;$("#composerItemY").value=item.y;$("#composerItemScale").value=item.scale;$("#composerItemRotation").value=item.rotation||0;$("#composerItemOpacity").value=item.opacity;$("#composerItemZ").value=item.z_index;$("#composerRouteLive").checked=routing.live;$("#composerRouteRecording").checked=routing.recording;$("#composerRouteLandscape").checked=routing.landscape;$("#composerRouteVertical").checked=routing.tiktok_vertical;$("#composerFilterBrightness").value=String(filters.brightness);$("#composerFilterContrast").value=String(filters.contrast);$("#composerFilterSaturation").value=String(filters.saturation);$("#composerFilterBlur").value=String(filters.blur_px);$("#composerFilterBrightnessValue").textContent=`${Math.round(filters.brightness*100)}%`;$("#composerFilterContrastValue").textContent=`${Math.round(filters.contrast*100)}%`;$("#composerFilterSaturationValue").textContent=`${Math.round(filters.saturation*100)}%`;$("#composerFilterBlurValue").textContent=`${filters.blur_px.toFixed(1)} px`;$("#composerToggleVisible").textContent=item.visible===false?"EINBLENDEN":"AUSBLENDEN";$("#composerToggleLock").textContent=item.locked?"ENTSPERREN":"SPERREN";const cropHost=$("#composerNativeCrop");if(cropHost)cropHost.hidden=item.source_kind!=="native";if(item.source_kind==="native"){$("#composerCropLeft").value=crop.left;$("#composerCropTop").value=crop.top;$("#composerCropRight").value=crop.right;$("#composerCropBottom").value=crop.bottom}}
function syncComposerTransitionControls(){if(!state.composerConfig)return;state.composerConfig.transition=normalizeSceneTransition(state.composerConfig.transition);const t=state.composerConfig.transition;$("#composerSceneTransition").value=t.type;$("#composerSceneTransitionDuration").value=String(t.type==="cut"?450:t.duration_ms);$("#composerSceneTransitionDuration").disabled=t.type==="cut";$("#composerSceneTransitionDurationValue").textContent=t.type==="cut"?"0 ms":`${t.duration_ms} ms`;$("#composerSceneTransitionEasing").value=t.easing;$("#composerSceneTransitionEasing").disabled=t.type==="cut";$("#composerPreviewTransition").disabled=t.type==="cut"}
function renderComposer(){const scene=composerScene(),empty=$("#sceneComposerEmpty"),editor=$("#sceneComposerEditor");renderComposerStatus();$("#composerSaveScene").disabled=!scene;$("#composerPublishScene").disabled=!scene;if(!scene||!state.composerConfig){empty.hidden=false;editor.hidden=true;return}empty.hidden=true;editor.hidden=false;$("#composerSceneName").value=scene.name||"Scene";$("#composerSceneProfile").value=composerLayoutKey();$$(`[data-composer-layout]`).forEach(button=>button.classList.toggle("active",button.dataset.composerLayout===composerLayoutKey()));$("#composerLayoutStatus").textContent=composerLayoutKey()==="landscape"?"16:9 AKTIV":"9:16 AKTIV";$("#composerSceneBackground").value=state.composerConfig.canvas?.background||"transparent";$("#composerSceneSafeArea").checked=state.composerConfig.canvas?.safe_area!==false;syncComposerTransitionControls();const url=scene.status==="live"?scenePublishedSourceUrl(scene,composerLayoutKey()):"";const recordingKey=`recording_${composerLayoutKey()}`,recordingUrl=scene.status==="live"?(scene.source_urls?.[recordingKey]||(url?`${url}${url.includes("&mode=")?"":"&mode=recording"}`:"")):"";$("#composerSceneOutputUrl").value=url;$("#composerSceneRecordingUrl").value=recordingUrl;$("#composerCopySceneUrl").disabled=!url;$("#composerCopyRecordingUrl").disabled=!recordingUrl;$("#composerOpenSceneUrl").href=url||"#";$("#composerOpenSceneUrl").classList.toggle("disabled",!url);fitComposer();renderComposerItems();renderComposerProperties()}
function defaultComposerItem(source,index,key=composerLayoutKey(),itemId=""){const p=composerProfile(null,key),w=Number(source.canvas?.width||600),h=Number(source.canvas?.height||120),native=source.source_kind==="native";return{id:itemId||`item_${Date.now()}_${index}_${Math.random().toString(36).slice(2,7)}`,source_kind:native?"native":"widget",source_id:String(source.id),widget_id:native?"":String(source.id),native_source:native?{id:String(source.id),type:String(source.native_type||"screen"),label:String(source.name||"Lokale Quelle"),width:w,height:h}:null,visible:true,x:Math.round(Math.max(0,p.width/2-w/2)),y:Math.round(Math.max(0,p.height*.18+index*36)),scale:1,opacity:1,rotation:0,z_index:index,locked:false,routing:normalizeComposerRouting(),filters:normalizeComposerFilters(),crop:normalizeComposerCrop()}}
function addComposerSource(id){const source=composerSource(id);if(!source||source.source_kind==="native"||source.status!=="live"){toast("Nur veröffentlichte Widgets können einer Scene hinzugefügt werden.",true);return}if(!state.composerConfig||!composerScene()){toast("Wähle zuerst links eine Scene.",true);return}syncComposerActiveLayout();if(state.composerConfig.items.length>=24){toast("Maximal 24 Quellen pro Scene.",true);return}const itemId=`item_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,landscape=state.composerConfig.layouts.landscape,tiktok=state.composerConfig.layouts.tiktok_vertical,index=Math.max(landscape.items.length,tiktok.items.length);landscape.items.push(defaultComposerItem(source,index,"landscape",itemId));tiktok.items.push(defaultComposerItem(source,index,"tiktok_vertical",itemId));syncComposerActiveLayout();state.composerSelectedItem=itemId;markComposerDirty();renderComposerItems();renderComposerProperties();toast(`${source.name||sourceLabel(source)} zu 16:9 und 9:16 hinzugefügt.`)}
function updateComposerItem(field,value){const item=composerSelectedItem();if(!item)return;item[field]=value;markComposerDirty();renderComposerItems();renderComposerProperties()}
function updateComposerRouting(field,value){if(!state.composerConfig||!state.composerSelectedItem)return;for(const layout of Object.values(state.composerConfig.layouts||{})){const item=(layout.items||[]).find(row=>String(row.id)===String(state.composerSelectedItem));if(!item)continue;item.routing=normalizeComposerRouting(item.routing);item.routing[field]=value!==false}syncComposerActiveLayout();markComposerDirty();renderComposerItems();renderComposerProperties()}
function addNativeComposerSource(id){const source=nativeSceneSource(id);if(!source){toast("Lokale Quelle ist unbekannt.",true);return}if(!state.composerConfig||!composerScene()){toast("Wähle zuerst links eine Scene.",true);return}syncComposerActiveLayout();if(state.composerConfig.items.length>=24){toast("Maximal 24 Quellen pro Scene.",true);return}const itemId=`item_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,landscape=state.composerConfig.layouts.landscape,tiktok=state.composerConfig.layouts.tiktok_vertical,index=Math.max(landscape.items.length,tiktok.items.length);landscape.items.push(defaultComposerItem(source,index,"landscape",itemId));tiktok.items.push(defaultComposerItem(source,index,"tiktok_vertical",itemId));state.config.capture_sources[source.native_type]=true;syncComposerActiveLayout();state.composerSelectedItem=itemId;markComposerDirty();renderConfigControls();renderComposerItems();renderComposerProperties();toast(`${source.name} als lokale Launcher-Quelle zu 16:9 und 9:16 hinzugefügt.`)}
function updateComposerCrop(field,value){const item=composerSelectedItem();if(!item||item.source_kind!=="native")return;item.crop=normalizeComposerCrop({...item.crop,[field]:value});markComposerDirty();renderComposerItems();renderComposerProperties()}
function updateComposerFilter(field,value){if(!state.composerConfig||!state.composerSelectedItem)return;for(const layout of Object.values(state.composerConfig.layouts||{})){const item=(layout.items||[]).find(row=>String(row.id)===String(state.composerSelectedItem));if(!item)continue;item.filters=normalizeComposerFilters({...item.filters,[field]:value})}syncComposerActiveLayout();markComposerDirty();renderComposerItems();renderComposerProperties()}
function resetComposerFilters(){if(!state.composerConfig||!state.composerSelectedItem)return;for(const layout of Object.values(state.composerConfig.layouts||{})){const item=(layout.items||[]).find(row=>String(row.id)===String(state.composerSelectedItem));if(item)item.filters=normalizeComposerFilters()}syncComposerActiveLayout();markComposerDirty();renderComposerItems();renderComposerProperties();toast("Quellenfilter zurückgesetzt.")}
function composerLayer(delta){const item=composerSelectedItem();if(!item)return;item.z_index=Math.max(-1000,Math.min(1000,Number(item.z_index||0)+delta));markComposerDirty();renderComposerItems();renderComposerProperties()}
function composerDragStart(event,id){const item=state.composerConfig?.items?.find(entry=>String(entry.id)===String(id));if(!item)return;state.composerSelectedItem=String(id);renderComposerItems();renderComposerProperties();if(item.locked)return;state.composerDrag={item,startX:event.clientX,startY:event.clientY,x:item.x,y:item.y,scale:state.composerZoom||.35};event.preventDefault()}
function composerDragMove(event){if(!state.composerDrag)return;const d=state.composerDrag;d.item.x=Math.round(d.x+(event.clientX-d.startX)/d.scale);d.item.y=Math.round(d.y+(event.clientY-d.startY)/d.scale);markComposerDirty();renderComposerItems()}
function composerDragEnd(){if(!state.composerDrag)return;state.composerDrag=null;renderComposerProperties()}
function updateSceneInData(scene){if(!scene)return;const index=(state.data?.scenes||[]).findIndex(item=>String(item.id)===String(scene.id));if(index>=0)state.data.scenes[index]=scene;else state.data.scenes.unshift(scene);normalizeSceneOrder()}
async function createComposerScene(profile,options={}){if(state.maxScenes&&(state.data?.scenes||[]).length>=state.maxScenes){toast(`Dein Zugriff erlaubt maximal ${state.maxScenes} Scenes.`,true);return}const config=sceneDefaults(profile);if(options.background){for(const layout of Object.values(config.layouts))layout.canvas.background=String(options.background).slice(0,40);config.canvas=config.layouts[profile==="tiktok_vertical"?"tiktok_vertical":"landscape"].canvas}const name=String(options.name|| (profile==="tiktok_vertical"?"Neue 9:16 Scene":"Neue 16:9 Scene")).slice(0,120);const data=await CFS.json("/api/creator/widget-studio/scenes",{method:"POST",body:JSON.stringify({name,profile,config})});updateSceneInData(data.scene);state.config.scene_order=[String(data.scene.id),...state.config.scene_order.filter(id=>String(id)!==String(data.scene.id))];selectComposerScene(data.scene.id,{force:true});renderAll();save().catch(()=>{});location.hash="scene-composer";toast(`${name} erstellt.`)}
async function saveComposerScene({silent=false}={}){const scene=composerScene();if(!scene||!state.composerConfig)return null;const data=await CFS.json(`/api/creator/widget-studio/scenes/${encodeURIComponent(scene.id)}`,{method:"PUT",body:JSON.stringify({name:$("#composerSceneName").value||scene.name,config:state.composerConfig})});updateSceneInData(data.scene);state.composerConfig=normalizeComposerConfig(data.scene.draft_config||state.composerConfig,data.scene.profile);syncComposerActiveLayout();state.composerDirty=false;renderScenes();renderComposer();if(!silent)toast("Scene gespeichert.");return data.scene}
async function publishComposerScene(){let scene=composerScene();if(!scene)return;if(state.composerDirty)scene=await saveComposerScene({silent:true});const data=await CFS.json(`/api/creator/widget-studio/scenes/${encodeURIComponent(scene.id)}/publish`,{method:"POST",body:"{}"});updateSceneInData(data.scene);state.composerConfig=normalizeComposerConfig(data.scene.draft_config||state.composerConfig,data.scene.profile);state.composerDirty=false;renderAll();toast("Scene veröffentlicht und für Preview bereit.")}
async function duplicateComposerScene(){const scene=composerScene();if(!scene||!state.composerConfig)return;if(state.maxScenes&&(state.data?.scenes||[]).length>=state.maxScenes){toast(`Dein Zugriff erlaubt maximal ${state.maxScenes} Scenes.`,true);return}const data=await CFS.json("/api/creator/widget-studio/scenes",{method:"POST",body:JSON.stringify({name:`${scene.name||"Scene"} – Kopie`.slice(0,120),profile:state.composerConfig.profile,config:state.composerConfig})});updateSceneInData(data.scene);state.config.scene_order=[String(data.scene.id),...state.config.scene_order.filter(id=>String(id)!==String(data.scene.id))];selectComposerScene(data.scene.id,{force:true});renderAll();save().catch(()=>{});toast("Scene dupliziert. Die Kopie bleibt Draft.")}
async function deleteComposerScene(){const scene=composerScene();if(!scene)return;if(!confirm(`Scene „${scene.name}“ wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`))return;await CFS.json(`/api/creator/widget-studio/scenes/${encodeURIComponent(scene.id)}`,{method:"DELETE"});state.data.scenes=(state.data.scenes||[]).filter(item=>String(item.id)!==String(scene.id));state.config.scene_order=(state.config.scene_order||[]).filter(id=>String(id)!==String(scene.id));if(String(state.config.preview_scene_id)===String(scene.id))state.config.preview_scene_id="";if(String(state.config.program_scene_id)===String(scene.id))state.config.program_scene_id="";state.composerSceneId="";state.composerConfig=null;state.composerSelectedItem="";state.composerDirty=false;const next=orderedScenes()[0];if(next)selectComposerScene(next.id,{force:true});renderAll();await save();toast("Scene gelöscht.")}
function sceneRowDragStart(event){const row=event.target.closest?.('[data-scene-row]');if(!row||state.sceneDragArmed!==row.dataset.sceneRow){event.preventDefault();return}state.sceneDragId=row.dataset.sceneRow;row.classList.add("dragging");event.dataTransfer?.setData("text/plain",state.sceneDragId);if(event.dataTransfer)event.dataTransfer.effectAllowed="move"}
function sceneRowDragOver(event){if(!state.sceneDragId)return;event.preventDefault();const host=$("#streamSceneList"),target=event.target.closest?.('[data-scene-row]'),moving=host?.querySelector(`[data-scene-row="${CSS.escape(state.sceneDragId)}"]`);if(!host||!target||!moving||target===moving)return;const rect=target.getBoundingClientRect(),before=event.clientY<rect.top+rect.height/2;host.insertBefore(moving,before?target:target.nextSibling)}
function sceneRowDrop(event){if(!state.sceneDragId)return;event.preventDefault();const host=$("#streamSceneList");state.config.scene_order=[...host.querySelectorAll('[data-scene-row]')].map(row=>row.dataset.sceneRow);state.sceneDragId="";state.sceneDragArmed="";scheduleWorkspaceSave();renderScenes();toast("Szenen-Reihenfolge gespeichert.")}
function sceneRowDragEnd(){state.sceneDragId="";state.sceneDragArmed="";$$('[data-scene-row]').forEach(row=>{row.draggable=false;row.classList.remove("dragging")})}

function sceneOutputLayout(){return state.config?.output?.profile==="vertical1080p60"?"tiktok_vertical":"landscape"}
function refreshSceneOutputReadiness(){
  renderScenes();renderMonitor("#previewMonitor","#previewSceneName",state.config.preview_scene_id,"Wähle links eine veröffentlichte Scene.");
  renderMonitor("#programMonitor","#programSceneName",state.config.program_scene_id,"Noch keine Program-Scene.");
  renderLifecycle();renderStreamPreflight();updateTakeHint();
}
function scenePublishedSourceUrl(scene,layout=sceneOutputLayout()){
  if(!scene)return "";
  const urls=scene.source_urls;
  if(urls&&typeof urls==="object"&&!Array.isArray(urls)){
    const match=urls[layout];
    if(typeof match==="string"&&match.trim())return match;
    // A partial layout map must not silently fall back to a URL for another canvas.
    if(Object.values(urls).some(value=>typeof value==="string"&&value.trim()))return "";
  }
  // Older scenes have only source_url. Respect their single-layout profile if known.
  if(scene.profile&&scene.profile!==layout)return "";
  return typeof scene.source_url==="string"?scene.source_url:"";
}
function sceneIframe(scene){const layout=sceneOutputLayout(),url=scenePublishedSourceUrl(scene);if(!url)return null;const frame=document.createElement("iframe");frame.src=url;frame.title=`Scene ${scene.name||"Preview"} · ${layout==="landscape"?"16:9":"9:16"}`;frame.setAttribute("scrolling","no");frame.setAttribute("allow","autoplay");return frame}
function renderMonitor(targetId,nameId,sceneId,emptyText){const host=$(targetId),name=$(nameId),scene=sceneById(sceneId);host.querySelectorAll(":scope > iframe").forEach(node=>node.remove());const empty=host.querySelector(".stream-monitor-empty");if(scene?.status==="live"&&scenePublishedSourceUrl(scene)){host.prepend(sceneIframe(scene));if(empty)empty.hidden=true;name.textContent=scene.name||"Scene"}else{if(empty){empty.hidden=false;empty.textContent=emptyText}name.textContent="Keine Scene"}}
function renderScenes(){
  const host=$("#streamSceneList"),scenes=orderedScenes(),live=scenes.filter(scene=>scene.status==="live").length;
  $("#streamSceneCount").textContent=`${live} / ${scenes.length}`;
  host.innerHTML=scenes.length?scenes.map(scene=>{
    const selected=String(scene.id)===String(state.composerSceneId),preview=String(scene.id)===String(state.config.preview_scene_id),isLive=scene.status==="live",transition=scene.draft_config?.transition||scene.published_config?.transition||sceneTransitionDefaults();
    return `<article class="stream-scene-row ${selected?"selected":""} ${preview?"previewing":""}" data-scene-row="${CFS.escape(scene.id)}"><button class="stream-scene-drag" type="button" data-scene-drag="${CFS.escape(scene.id)}" aria-label="${CFS.escape(scene.name)} verschieben" title="Scene verschieben">↕</button><button class="stream-scene-main" type="button" data-edit-scene="${CFS.escape(scene.id)}"><span><strong>${CFS.escape(scene.name)}</strong><small>${scene.draft_config?.layouts||scene.published_config?.layouts?"16:9 + 9:16":(scene.profile==="landscape"?"16:9":"9:16")} · ${CFS.escape(sceneTransitionLabel(transition))}</small></span><b class="${isLive?"live":""}">${isLive?"LIVE":"DRAFT"}</b></button><button class="stream-scene-preview" type="button" data-preview-scene="${CFS.escape(scene.id)}" ${isLive&&scenePublishedSourceUrl(scene)?"":"disabled"}>${preview?"IN PREVIEW":"PREVIEW"}</button></article>`;
  }).join(""):'<div class="stream-panel-note">Noch keine Scene vorhanden. Erstelle direkt hier eine 16:9- oder 9:16-Scene.</div>';
  $$('[data-edit-scene]',host).forEach(button=>button.onclick=()=>selectComposerScene(button.dataset.editScene));
  $$('[data-preview-scene]',host).forEach(button=>button.onclick=()=>{const scene=sceneById(button.dataset.previewScene);if(!scene||scene.status!=="live"||!scenePublishedSourceUrl(scene))return;state.config.preview_scene_id=String(scene.id);renderScenes();renderMonitor("#previewMonitor","#previewSceneName",state.config.preview_scene_id,"Wähle links eine veröffentlichte Scene.");updateTakeHint();toast(`${scene.name} in Preview geladen.`)});
  $$('[data-scene-drag]',host).forEach(handle=>{const row=handle.closest('[data-scene-row]');handle.addEventListener('pointerdown',()=>{state.sceneDragArmed=handle.dataset.sceneDrag;row.draggable=true});handle.addEventListener('pointerup',()=>{if(!state.sceneDragId){state.sceneDragArmed="";row.draggable=false}});row.addEventListener('dragstart',sceneRowDragStart);row.addEventListener('dragover',sceneRowDragOver);row.addEventListener('drop',sceneRowDrop);row.addEventListener('dragend',sceneRowDragEnd)});
}
function mergedSources(){return [...NATIVE_SCENE_SOURCES,...(state.data?.widgets||[])]}
function renderSourceLibrary(){
  const host=$("#streamSourceLibrary"),q=state.sourceQuery.toLowerCase(),items=mergedSources().filter(source=>{const kind=source.source_kind==="native"?"native":(isOverlay(source)?"overlay":"widget");if(state.sourceFilter!=="all"&&state.sourceFilter!==kind)return false;return !q||`${source.name||""} ${source.widget_type||""} ${sourceLabel(source)}`.toLowerCase().includes(q)});
  $("#streamSourceCount").textContent=String(mergedSources().length);
  host.innerHTML=items.length?items.map(source=>{const native=source.source_kind==="native",overlay=!native&&isOverlay(source),live=native||source.status==="live",active=!native&&state.config.overlay_widget_ids.includes(String(source.id));if(native){const enabled=state.config.capture_sources?.[source.native_type]===true;return `<article class="stream-source-card native"><div class="stream-source-card-head"><div><strong>${CFS.escape(source.name)}</strong><small>Launcher lokal · Gerätebindung bleibt auf deinem PC</small></div><span class="stream-source-badge native ${enabled?"live":""}">NATIVE</span></div><div class="stream-source-card-actions"><button type="button" data-add-native-source="${CFS.escape(source.id)}" ${state.composerSceneId?"":"disabled"}>ZUR SCENE</button></div></article>`}return `<article class="stream-source-card"><div class="stream-source-card-head"><div><strong>${CFS.escape(source.name||sourceLabel(source))}</strong><small>${CFS.escape(sourceLabel(source))} · ${live?"veröffentlicht":"Entwurf"}</small></div><span class="stream-source-badge ${overlay?"overlay":""} ${live?"live":""}">${overlay?"OVERLAY":"WIDGET"}</span></div><div class="stream-source-card-actions">${live?`<button type="button" data-add-scene-source="${CFS.escape(source.id)}" ${state.composerSceneId?"":"disabled"}>ZUR SCENE</button><button type="button" data-toggle-overlay="${CFS.escape(source.id)}" class="${active?"active":""}">${active?"AUS RACK ENTFERNEN":"ZUM OVERLAY RACK"}</button>`:`<a href="/pages/widget-studio.html" class="disabled">ERST VERÖFFENTLICHEN</a>`}</div></article>`}).join(""):'<div class="stream-panel-note">Keine passenden Quellen.</div>';
  $$('[data-add-native-source]',host).forEach(button=>button.onclick=()=>addNativeComposerSource(button.dataset.addNativeSource));
  $$('[data-add-scene-source]',host).forEach(button=>button.onclick=()=>addComposerSource(button.dataset.addSceneSource));
  $$('[data-toggle-overlay]',host).forEach(button=>button.onclick=()=>toggleOverlay(button.dataset.toggleOverlay));
}
function defaultOverlayPosition(index){const cols=3;return{x:18+(index%cols)*31,y:18+Math.floor(index/cols)*22,scale:1}}
function toggleOverlay(id){id=String(id);const list=state.config.overlay_widget_ids;const index=list.indexOf(id);if(index>=0){list.splice(index,1);delete state.config.overlay_layout[id]}else{list.push(id);if(!state.config.overlay_layout[id])state.config.overlay_layout[id]=defaultOverlayPosition(list.length-1)}renderSourceLibrary();renderOverlayRack();renderProgramOverlays()}
function renderOverlayRack(){const host=$("#activeOverlayRack"),ids=state.config.overlay_widget_ids;host.innerHTML=ids.length?ids.map(id=>{const source=sourceById(id);return source?`<span class="overlay-rack-chip">${CFS.escape(source.name||sourceLabel(source))}<button type="button" data-remove-overlay="${CFS.escape(id)}" aria-label="Overlay entfernen">×</button></span>`:""}).join(""):'<span class="stream-panel-note">Noch kein Quick Overlay aktiv. Rechts kannst du jedes veröffentlichte Widget oder Overlay hinzufügen.</span>';$$('[data-remove-overlay]',host).forEach(button=>button.onclick=()=>toggleOverlay(button.dataset.removeOverlay))}
function renderProgramOverlays(){const host=$("#programOverlayLayer");host.innerHTML="";state.config.overlay_widget_ids.forEach((id,index)=>{const source=sourceById(id);if(!source||source.status!=="live")return;const url=source.source_urls?.obs||source.source_url;if(!url)return;const pos=state.config.overlay_layout[id]||defaultOverlayPosition(index);const wrap=document.createElement("div");wrap.className="stream-program-overlay";wrap.dataset.overlayId=id;wrap.style.left=`${Math.max(3,Math.min(97,Number(pos.x)||20))}%`;wrap.style.top=`${Math.max(3,Math.min(97,Number(pos.y)||20))}%`;wrap.style.transform=`translate(-50%,-50%) scale(${Math.max(.4,Math.min(2,Number(pos.scale)||1))})`;const frame=document.createElement("iframe");frame.src=url;frame.title=`Overlay ${source.name||sourceLabel(source)}`;frame.setAttribute("scrolling","no");const label=document.createElement("span");label.textContent=source.name||sourceLabel(source);wrap.append(frame,label);wrap.addEventListener("pointerdown",startOverlayDrag);host.append(wrap)})}
function startOverlayDrag(event){const node=event.currentTarget,id=node.dataset.overlayId,host=$("#programMonitor"),rect=host.getBoundingClientRect();state.drag={id,node,rect};node.setPointerCapture?.(event.pointerId);event.preventDefault()}
function moveOverlayDrag(event){if(!state.drag)return;const {id,node,rect}=state.drag,x=Math.max(3,Math.min(97,((event.clientX-rect.left)/rect.width)*100)),y=Math.max(3,Math.min(97,((event.clientY-rect.top)/rect.height)*100));state.config.overlay_layout[id]={...(state.config.overlay_layout[id]||{}),x:Math.round(x*10)/10,y:Math.round(y*10)/10,scale:state.config.overlay_layout[id]?.scale||1};node.style.left=`${x}%`;node.style.top=`${y}%`}
function stopOverlayDrag(){state.drag=null}
function renderMixer(){for(const key of ["microphone","game","discord","music","alerts"]){const row=$(`[data-mixer="${key}"]`),range=row?.querySelector('input[type="range"]'),button=row?.querySelector(`[data-mute="${key}"]`),value=row?.querySelector("small");if(!row)continue;range.value=state.config.audio[key].level;value.textContent=`${state.config.audio[key].level}%`;button.classList.toggle("active",state.config.audio[key].muted);button.textContent=state.config.audio[key].muted?"MUTED":"MUTE"}}
function multistreamEnabledTargets(){return state.config.multistream.destinations.filter(target=>target.enabled)}
function multistreamPlanLabel(){return String(state.data?.access?.effective_plan||state.data?.access?.plan||"free").toUpperCase()}
function multistreamUploadKbps(){return multistreamEnabledTargets().reduce((sum,target)=>sum+Number(target.bitrate_kbps||0)+Number(target.audio_bitrate_kbps||0),0)}
function providerLabel(provider){return({twitch:"Twitch",tiktok:"TikTok",kick:"Kick",facebook:"Facebook",custom_rtmp:"Custom RTMP/RTMPS"})[provider]||"Streaming-Ziel"}
function providerConnectionInfo(provider){const target=state.data?.provider_targets?.[provider]||{};if(provider==="twitch"&&target.connected){if(target.reauth_required)return{badge:"ACCOUNT VERBUNDEN · STREAM-ZUGRIFF NÖTIG",hint:"Twitch ist verbunden. Im Launcher einmal den zusätzlichen Stream-Key-Lesescope freigeben; danach werden Ingest und Key nur lokal verschlüsselt gespeichert."};return{badge:"ACCOUNT VERBUNDEN · LAUNCHER-IMPORT",hint:"Twitch ist verbunden. Der Launcher kann den offiziellen Ingest-Server und deinen eigenen Stream-Key sicher übernehmen."}}if(false&&target.connected)return{badge:"ACCOUNT VERBUNDEN · LAUNCHER-IMPORT",hint:"YouTube ist verbunden. Vorhandene LiveStream-Ingest-Daten können direkt in den Launcher übernommen und dort lokal verschlüsselt gespeichert werden."};if(provider==="tiktok"&&target.connected)return{badge:"ACCOUNT VERBUNDEN · ENCODER-ZUGANG LOKAL",hint:"TikTok ist verbunden. Server-URL und Stream-Key werden nur verwendet, wenn TikTok sie deinem Konto offiziell bereitstellt; automatische Umgehung gibt es nicht."};return({youtube:{badge:"ACCOUNT VERBINDEN · RTMPS",hint:"Nach der YouTube-Verbindung kann der Launcher vorhandene LiveStream-Ingest-Daten sicher übernehmen."},twitch:{badge:"ACCOUNT VERBINDEN · RTMP",hint:"Nach der Twitch-Verbindung kann der Launcher offiziellen Ingest und Stream-Key sicher übernehmen."},tiktok:{badge:"LIVE-ZUGANG ERFORDERLICH",hint:"Direkt nur, wenn TikTok deinem Konto LIVE-/Encoder-Zugang mit Server-URL und Stream-Key bereitstellt."},kick:{badge:"MANUELLER STREAM-KEY",hint:"Server-URL und Stream-Key werden lokal im Launcher hinterlegt."},facebook:{badge:"RTMPS · STREAM-KEY",hint:"Server-URL und Stream-Key werden lokal im Launcher hinterlegt."},custom_rtmp:{badge:"CUSTOM RTMP/RTMPS",hint:"Für eigene kompatible RTMP/RTMPS-Ziele."}})[provider]||{badge:"LOKAL",hint:"Zugangsdaten bleiben lokal im Launcher."}}
function targetProfileOptions(selected){return[["1080p60","1080p · 60 FPS"],["1080p30","1080p · 30 FPS"],["720p60","720p · 60 FPS"],["vertical1080p60","Vertical 1080p · 60 FPS"]].map(([value,label])=>`<option value="${value}" ${selected===value?"selected":""}>${label}</option>`).join("")}
function renderMultistream(){const host=$("#multistreamTargets");if(!host)return;const limit=Math.max(1,Number(state.multistreamLimit||1)),enabled=multistreamEnabledTargets(),upload=multistreamUploadKbps()/1000,recommended=upload?Math.max(upload+2,upload*1.3):0;$("#multistreamLimit").textContent=`${limit} ${limit===1?"Ziel":"Ziele"}`;$("#multistreamPlan").textContent=multistreamPlanLabel();$("#multistreamActiveCount").textContent=String(enabled.length);$("#multistreamUpload").textContent=`${upload.toFixed(upload?1:0)} Mbit/s`;$("#multistreamRecommended").textContent=`${recommended.toFixed(recommended?1:0)} Mbit/s`;host.innerHTML=state.config.multistream.destinations.map((target,index)=>{const isCustom=target.provider==="custom_rtmp";return `<article class="multistream-target ${target.enabled?"enabled":""}" data-stream-target="${CFS.escape(target.id)}"><div class="multistream-target-head"><label class="multistream-target-title"><input type="checkbox" data-target-enabled="${CFS.escape(target.id)}" ${target.enabled?"checked":""}><span><strong>${CFS.escape(target.label||providerLabel(target.provider))}</strong><small>${CFS.escape(providerLabel(target.provider))} · ${CFS.escape(providerConnectionInfo(target.provider).badge)}</small></span></label><span class="multistream-target-badge">${target.enabled?"AKTIV":"BEREIT"}</span></div><div class="multistream-target-grid"><label><span>NAME</span><input data-target-label="${CFS.escape(target.id)}" type="text" maxlength="48" value="${CFS.escape(target.label||providerLabel(target.provider))}" ${isCustom?"":"readonly"}></label><label><span>PROFIL</span><select data-target-profile="${CFS.escape(target.id)}">${targetProfileOptions(target.profile)}</select></label><label><span>BITRATE</span><input data-target-bitrate="${CFS.escape(target.id)}" type="number" min="1000" max="30000" step="250" value="${Number(target.bitrate_kbps)||6000}"></label></div><div class="multistream-target-footer"><small>${CFS.escape(providerConnectionInfo(target.provider).hint)} Zugangsdaten nur im Launcher; Fehler dieses Ziels werden isoliert.</small>${isCustom?`<button type="button" data-remove-target="${CFS.escape(target.id)}">ENTFERNEN</button>`:""}</div></article>`}).join("");$$('[data-target-enabled]',host).forEach(input=>input.onchange=()=>toggleStreamTarget(input.dataset.targetEnabled,input.checked));$$('[data-target-label]',host).forEach(input=>input.oninput=()=>updateStreamTarget(input.dataset.targetLabel,{label:input.value}));$$('[data-target-profile]',host).forEach(select=>select.onchange=()=>updateStreamTarget(select.dataset.targetProfile,{profile:select.value}));$$('[data-target-bitrate]',host).forEach(input=>input.onchange=()=>updateStreamTarget(input.dataset.targetBitrate,{bitrate_kbps:Math.max(1000,Math.min(30000,Number(input.value)||6000))}));$$('[data-remove-target]',host).forEach(button=>button.onclick=()=>removeStreamTarget(button.dataset.removeTarget))}
function updateStreamTarget(id,patch){const target=state.config.multistream.destinations.find(item=>item.id===id);if(!target)return;Object.assign(target,patch);renderMultistream()}
function toggleStreamTarget(id,enabled){const target=state.config.multistream.destinations.find(item=>item.id===id);if(!target)return;const current=multistreamEnabledTargets().length;if(enabled&&!target.enabled&&current>=state.multistreamLimit){toast(`Dein aktueller Plan erlaubt maximal ${state.multistreamLimit} gleichzeitige Streaming-Ziele.`,true);renderMultistream();return}target.enabled=Boolean(enabled);renderMultistream()}
function customTargetId(){const suffix=(globalThis.crypto?.randomUUID?.()||`${Date.now()}_${Math.random().toString(36).slice(2)}`).toLowerCase().replace(/[^a-z0-9_-]/g,"_").slice(0,40);return `custom_${suffix}`}
function addCustomStreamTarget(){if(state.config.multistream.destinations.length>=8){toast("Maximal 8 Zielprofile können vorbereitet werden.",true);return}state.config.multistream.destinations.push({id:customTargetId(),label:"Eigenes RTMP-Ziel",provider:"custom_rtmp",enabled:false,profile:"1080p60",bitrate_kbps:6000,audio_bitrate_kbps:160,credential_mode:"launcher_local"});renderMultistream()}
function removeStreamTarget(id){const target=state.config.multistream.destinations.find(item=>item.id===id);if(!target||target.provider!=="custom_rtmp")return;state.config.multistream.destinations=state.config.multistream.destinations.filter(item=>item.id!==id);renderMultistream()}
function checkMultistreamConfig(){const active=multistreamEnabledTargets();if(!active.length){toast("Noch kein Streaming-Ziel aktiviert.",true);return}if(active.length>state.multistreamLimit){toast("Zu viele Ziele für deinen aktuellen Plan.",true);return}const duplicateIds=new Set();for(const target of state.config.multistream.destinations){if(duplicateIds.has(target.id)){toast("Doppelte Ziel-ID erkannt.",true);return}duplicateIds.add(target.id);if(target.enabled&&(target.bitrate_kbps<1000||target.bitrate_kbps>30000)){toast("Bitte prüfe die Bitrate der aktiven Ziele.",true);return}}const launcher=(state.data?.launcher_devices||[]).some(device=>device.status==="active");toast(launcher?`${active.length} Ziel${active.length===1?"":"e"} konfiguriert. Zugangsdaten bleiben im Launcher.`:`${active.length} Ziel${active.length===1?"":"e"} konfiguriert. Für echtes Streaming muss der Launcher verbunden sein.`)}
function dockZone(name){return document.querySelector(`[data-dock-zone="${name}"]`)}
function dockItem(id){return document.querySelector(`[data-dock-id="${id}"]`)}
function applyPanelSize(item,size={}){if(!item)return;const width=Number(size.width_px),height=Number(size.height_px);item.classList.toggle("dock-custom-size",Number.isFinite(width)||Number.isFinite(height));if(Number.isFinite(width))item.style.setProperty("--cfs-panel-width",`${width}px`);else item.style.removeProperty("--cfs-panel-width");if(Number.isFinite(height))item.style.setProperty("--cfs-panel-height",`${height}px`);else item.style.removeProperty("--cfs-panel-height")}
function applyWorkspaceSizing(){if(!state.config?.workspace_layout)return;const layout=state.config.workspace_layout,workspace=$("#streamDockWorkspace");if(workspace){workspace.style.setProperty("--cfs-left-column",`${layout.columns?.left_px||250}px`);workspace.style.setProperty("--cfs-right-column",`${layout.columns?.right_px||310}px`)}for(const id of DOCK_ITEMS)applyPanelSize(dockItem(id),layout.sizes?.[id]||{})}
function updatePanelSize(id,patch){if(!state.config?.workspace_layout||!DOCK_ITEMS.includes(String(id)))return;const current=state.config.workspace_layout.sizes?.[id]||{},next={...current,...patch};state.config.workspace_layout.sizes={...(state.config.workspace_layout.sizes||{}),[id]:next};state.config.workspace_layout=normalizeWorkspaceLayout(state.config.workspace_layout);applyPanelSize(dockItem(id),state.config.workspace_layout.sizes[id]||{})}
function resetPanelSize(id){if(!state.config?.workspace_layout?.sizes||!DOCK_ITEMS.includes(String(id)))return;delete state.config.workspace_layout.sizes[id];applyPanelSize(dockItem(id),{});toast(`${dockItem(id)?.dataset.dockTitle||"Panel"} wieder auf automatische Größe gesetzt.`);scheduleWorkspaceSave()}
function beginPanelResize(event,item){if(!state.layoutEditing||!item)return;event.preventDefault();event.stopPropagation();const rect=item.getBoundingClientRect();state.layoutResize={id:item.dataset.dockId,startX:event.clientX,startY:event.clientY,startWidth:rect.width,startHeight:rect.height};item.classList.add("dock-resizing");document.body.classList.add("panel-resizing")}
function movePanelResize(event){const drag=state.layoutResize;if(!drag)return;const width=clampWorkspaceNumber(drag.startWidth+(event.clientX-drag.startX),220,1600,drag.startWidth),height=clampWorkspaceNumber(drag.startHeight+(event.clientY-drag.startY),80,1400,drag.startHeight);updatePanelSize(drag.id,{width_px:width,height_px:height})}
function endPanelResize(){if(!state.layoutResize)return;dockItem(state.layoutResize.id)?.classList.remove("dock-resizing");state.layoutResize=null;document.body.classList.remove("panel-resizing");toast("Panelgröße gespeichert.");scheduleWorkspaceSave()}
function resizePanelByKeyboard(event,item){if(!state.layoutEditing||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key))return;event.preventDefault();const rect=item.getBoundingClientRect(),step=event.shiftKey?40:12;let width=rect.width,height=rect.height;if(event.key==="ArrowLeft")width-=step;if(event.key==="ArrowRight")width+=step;if(event.key==="ArrowUp")height-=step;if(event.key==="ArrowDown")height+=step;updatePanelSize(item.dataset.dockId,{width_px:clampWorkspaceNumber(width,220,1600,rect.width),height_px:clampWorkspaceNumber(height,80,1400,rect.height)});scheduleWorkspaceSave()}
function installDockHandles(){for(const item of $$('[data-dock-id]')){if(!item.querySelector(':scope > .stream-dock-handle')){const button=document.createElement('button');button.type='button';button.className='stream-dock-handle';button.dataset.dockHandle=item.dataset.dockId;button.setAttribute('aria-label',`${item.dataset.dockTitle||'Panel'} verschieben`);button.title='Panel verschieben';button.textContent='↕ VERSCHIEBEN';button.addEventListener('pointerdown',event=>{if(!state.layoutEditing)return;event.stopPropagation();state.layoutDragArmed=item.dataset.dockId;item.draggable=true});button.addEventListener('pointerup',()=>{if(!state.layoutDragId){item.draggable=false;state.layoutDragArmed=''}});item.prepend(button)}if(!item.querySelector(':scope > .stream-dock-resize-handle')){const resize=document.createElement('button');resize.type='button';resize.className='stream-dock-resize-handle';resize.dataset.dockResize=item.dataset.dockId;resize.setAttribute('aria-label',`${item.dataset.dockTitle||'Panel'} Größe ändern`);resize.title='Ziehen = Größe ändern · Doppelklick = automatische Größe';resize.textContent='↘';resize.addEventListener('pointerdown',event=>beginPanelResize(event,item));resize.addEventListener('dblclick',event=>{event.preventDefault();event.stopPropagation();resetPanelSize(item.dataset.dockId)});resize.addEventListener('keydown',event=>resizePanelByKeyboard(event,item));item.append(resize)}}}
function installZoneResizeHandles(){for(const zoneName of ["left","right"]){const zone=dockZone(zoneName);if(!zone||zone.querySelector(':scope > .stream-zone-resize'))continue;const handle=document.createElement("button");handle.type="button";handle.className=`stream-zone-resize stream-zone-resize-${zoneName}`;handle.dataset.zoneResize=zoneName;handle.setAttribute("aria-label",`${zoneName==="left"?"Linke":"Rechte"} Studio-Spalte Größe ändern`);handle.title="Seitenleiste ziehen";handle.textContent="";handle.addEventListener("pointerdown",event=>beginZoneResize(event,zoneName));zone.append(handle)}}
function beginZoneResize(event,zoneName){if(!state.layoutEditing)return;event.preventDefault();event.stopPropagation();const workspace=$("#streamDockWorkspace");if(!workspace)return;state.zoneResize={zone:zoneName,rect:workspace.getBoundingClientRect()};document.body.classList.add("zone-resizing")}
function moveZoneResize(event){const drag=state.zoneResize;if(!drag||!state.config?.workspace_layout)return;const rect=drag.rect,columns={...(state.config.workspace_layout.columns||{})};if(drag.zone==="left")columns.left_px=clampWorkspaceNumber(event.clientX-rect.left,190,Math.min(520,rect.width*.42),250);else columns.right_px=clampWorkspaceNumber(rect.right-event.clientX,220,Math.min(620,rect.width*.46),310);state.config.workspace_layout.columns=columns;applyWorkspaceSizing()}
function endZoneResize(){if(!state.zoneResize)return;state.zoneResize=null;document.body.classList.remove("zone-resizing");toast("Studio-Spaltenbreite gespeichert.");scheduleWorkspaceSave()}
function renderWorkspaceLayout(){if(!state.config)return;state.config.workspace_layout=normalizeWorkspaceLayout(state.config.workspace_layout);for(const zoneName of DOCK_ZONES){const zone=dockZone(zoneName);if(!zone)continue;for(const id of state.config.workspace_layout.zones[zoneName]){const item=dockItem(id);if(item)zone.appendChild(item)}}installDockHandles();installZoneResizeHandles();applyWorkspaceSizing()}
let streamMediaFolder="videos";
async function loadStreamMedia(){const [videos,clips]=await Promise.all([CFS.json("/api/creator/media/videos"),CFS.json("/api/creator/media/clips")]);const all={videos:videos.media||[],clips:clips.media||[]};$("#streamVideoCount").textContent=all.videos.length;$("#streamClipCount").textContent=all.clips.length;const rows=all[streamMediaFolder];$("#streamMediaList").innerHTML=rows.length?rows.map(m=>`<article class="cut-media-card"><div><strong>${CFS.escape(m.name)}</strong><small>${(m.size/1024/1024).toFixed(1)} MB</small></div><a class="btn" href="${CFS.escape(m.url)}" target="_blank" rel="noreferrer">ÖFFNEN</a></article>`).join(""):"<div class=\"notice compact\">Noch keine Dateien vorhanden.</div>";$("#streamMediaStatus").textContent=`${rows.length} Datei${rows.length===1?"":"en"}`}
function bindStreamMedia(){document.querySelectorAll("[data-stream-media-folder]").forEach(button=>button.onclick=()=>{streamMediaFolder=button.dataset.streamMediaFolder;document.querySelectorAll("[data-stream-media-folder]").forEach(x=>x.classList.toggle("active",x===button));loadStreamMedia().catch(()=>{})});loadStreamMedia().catch(()=>{$("#streamMediaStatus").textContent="Nicht verfügbar"})}
function captureWorkspaceLayout(){const zones={};for(const zoneName of DOCK_ZONES){const zone=dockZone(zoneName);zones[zoneName]=zone?[...zone.children].filter(node=>node.matches?.('[data-dock-id]')).map(node=>node.dataset.dockId):[]}state.config.workspace_layout=normalizeWorkspaceLayout({version:3,zones,sizes:state.config.workspace_layout?.sizes||{},columns:state.config.workspace_layout?.columns||{}})}
function setLayoutEditing(enabled){state.layoutEditing=Boolean(enabled);document.body.classList.toggle('layout-editing',state.layoutEditing);const button=$('#toggleStudioLayout');if(button){button.setAttribute('aria-pressed',String(state.layoutEditing));button.textContent=state.layoutEditing?'LAYOUT SPERREN':'LAYOUT ANPASSEN'}const collapsibles=$$('details.stream-collapsible-panel[data-dock-id]');if(state.layoutEditing){for(const panel of collapsibles){panel.dataset.layoutWasOpen=panel.open?'1':'0';panel.open=true}}else{for(const panel of collapsibles){if(panel.dataset.layoutWasOpen==='0')panel.open=false;delete panel.dataset.layoutWasOpen}}if(!state.layoutEditing){state.layoutDragArmed='';state.layoutDragId='';state.layoutResize=null;state.zoneResize=null;document.body.classList.remove("panel-resizing","zone-resizing");$$('[data-dock-id]').forEach(item=>{item.draggable=false;item.classList.remove('dock-dragging','dock-resizing')});$$('[data-dock-zone]').forEach(zone=>zone.classList.remove('dock-over'))}else{installDockHandles();installZoneResizeHandles();applyWorkspaceSizing()}}
function scheduleWorkspaceSave(){clearTimeout(state.layoutSaveTimer);state.layoutSaveTimer=setTimeout(()=>{if(state.saving){scheduleWorkspaceSave();return}save().catch(()=>{})},650)}
function resetWorkspaceLayout(){state.config.workspace_layout=normalizeWorkspaceLayout(DEFAULT_WORKSPACE);renderWorkspaceLayout();setLayoutEditing(false);toast('Standardlayout, Panelgrößen und Seitenbreiten wiederhergestellt.');scheduleWorkspaceSave()}
function renderWorkspacePresets(){const select=$("#studioWorkspacePreset");if(!select||!state.config)return;state.config.workspace_presets=normalizeWorkspacePresets(state.config.workspace_presets);const previous=select.value;select.innerHTML='<option value="">Workspace wählen</option>'+state.config.workspace_presets.map(preset=>`<option value="${CFS.escape(preset.id)}">${CFS.escape(preset.name)}</option>`).join("");if(state.config.workspace_presets.some(preset=>preset.id===previous))select.value=previous;$("#deleteStudioWorkspacePreset").disabled=!select.value}
function saveWorkspacePreset(){if(!state.config)return;captureWorkspaceLayout();const name=prompt("Name für diesen Studio-Workspace:","Mein Workspace");if(name===null)return;const clean=String(name||"").trim().slice(0,40);if(!clean){toast("Bitte gib dem Workspace einen Namen.",true);return}state.config.workspace_presets=normalizeWorkspacePresets(state.config.workspace_presets);if(state.config.workspace_presets.length>=6){toast("Maximal 6 gespeicherte Workspaces.",true);return}const id=`workspace_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;state.config.workspace_presets.push({id,name:clean,layout:clone(state.config.workspace_layout)});state.config.workspace_presets=normalizeWorkspacePresets(state.config.workspace_presets);renderWorkspacePresets();$("#studioWorkspacePreset").value=id;$("#deleteStudioWorkspacePreset").disabled=false;save().catch(()=>{});toast(`Workspace „${clean}“ gespeichert.`)}
function loadWorkspacePreset(){const id=$("#studioWorkspacePreset")?.value||"",preset=state.config?.workspace_presets?.find(item=>item.id===id);$("#deleteStudioWorkspacePreset").disabled=!preset;if(!preset)return;state.config.workspace_layout=normalizeWorkspaceLayout(clone(preset.layout));renderWorkspaceLayout();setLayoutEditing(false);scheduleWorkspaceSave();toast(`Workspace „${preset.name}“ geladen.`)}
function deleteWorkspacePreset(){const id=$("#studioWorkspacePreset")?.value||"",preset=state.config?.workspace_presets?.find(item=>item.id===id);if(!preset)return;if(!confirm(`Workspace „${preset.name}“ löschen?`))return;state.config.workspace_presets=state.config.workspace_presets.filter(item=>item.id!==id);renderWorkspacePresets();save().catch(()=>{});toast("Workspace gelöscht.")}
function dockDragStart(event){const item=event.target.closest?.('[data-dock-id]');if(!state.layoutEditing||state.layoutResize||state.zoneResize||!item||state.layoutDragArmed!==item.dataset.dockId){event.preventDefault();return}state.layoutDragId=item.dataset.dockId;item.classList.add('dock-dragging');event.dataTransfer?.setData('text/plain',state.layoutDragId);if(event.dataTransfer)event.dataTransfer.effectAllowed='move'}
function dockDragOver(event){if(!state.layoutEditing||!state.layoutDragId)return;const zone=event.currentTarget;event.preventDefault();zone.classList.add('dock-over');const item=dockItem(state.layoutDragId);const target=event.target.closest?.('[data-dock-id]');if(!item||!target||target===item||target.parentElement!==zone)return;const rect=target.getBoundingClientRect();const horizontal=['bottom','wide'].includes(zone.dataset.dockZone);const before=horizontal?event.clientX<rect.left+rect.width/2:event.clientY<rect.top+rect.height/2;zone.insertBefore(item,before?target:target.nextSibling)}
function dockDrop(event){if(!state.layoutEditing||!state.layoutDragId)return;event.preventDefault();const zone=event.currentTarget,item=dockItem(state.layoutDragId);if(item&&item.parentElement!==zone)zone.appendChild(item);captureWorkspaceLayout();applyWorkspaceSizing();zone.classList.remove('dock-over');toast('Studio-Layout aktualisiert.');scheduleWorkspaceSave()}
function dockDragEnd(){const item=dockItem(state.layoutDragId);if(item){item.classList.remove('dock-dragging');item.draggable=false}state.layoutDragId='';state.layoutDragArmed='';$$('[data-dock-zone]').forEach(zone=>zone.classList.remove('dock-over'))}
function outputSummary(){return state.config.output.profile.replace("vertical","V-").toUpperCase()}
function renderConfigControls(){$("#streamTransition").value=state.config.transition.type;$("#streamDuration").value=String(state.config.transition.type==="cut"?350:state.config.transition.duration_ms);$("#streamDuration").disabled=state.config.transition.type==="cut";$("#streamDurationValue").textContent=state.config.transition.type==="cut"?"0 ms":`${state.config.transition.duration_ms} ms`;for(const key of Object.keys(state.config.capture_sources)){const input=$(`[data-capture-source="${key}"]`);if(input)input.checked=state.config.capture_sources[key]}$("#streamOutputProfile").value=state.config.output.profile;$("#streamDestination").value=state.config.output.destination;$("#streamEncoder").value=state.config.output.encoder;$("#streamBitrate").value=String(state.config.output.bitrate_kbps);$("#streamAudioBitrate").value=String(state.config.output.audio_bitrate_kbps);$("#streamRecordingFormat").value=state.config.output.recording_format;const tracks=state.config.output.recording_tracks||{};$("#streamRecordingTrackMix").checked=tracks.mix!==false;for(const key of ["Mic","Game","Discord","Music","Alerts"]){const el=$("#streamRecordingTrack"+key);if(el)el.checked=tracks[key.toLowerCase()]!==false;}$("#streamOutputSummary").textContent=outputSummary();renderMixer();renderMultistream();renderWorkspacePresets()}
function renderLauncher(){const runtime=state.runtime||state.data?.runtime||null,active=(state.data?.launcher_devices||[]).find(device=>device.status==="active")||null;const status=$("#streamLauncherStatus"),detail=$("#streamLauncherDetail");if(runtime?.connected){status.textContent="ONLINE";status.style.color="#73dda1";detail.textContent=`${runtime.launcher?.machine_name||active?.machine_name||"Creator PC"}${runtime.launcher?.client_version?` · ${runtime.launcher.client_version}`:""}`}else if(active){status.textContent="VERBUNDEN · OFFLINE";status.style.color="#ffc27e";detail.textContent=`${active.machine_name||"Creator PC"} · letzter Heartbeat nicht frisch`}else{status.textContent="NICHT VERBUNDEN";status.style.color="#ffc27e";detail.textContent="Launcher verbinden, bevor lokales Capture startet"}}

const SCENE_PRESETS={
  gameplay:{name:"Gameplay",profile:"landscape",background:"#05070d"},
  chatting:{name:"Just Chatting",profile:"landscape",background:"#090713"},
  starting:{name:"Starting Soon",profile:"landscape",background:"#030712"},
  brb:{name:"BRB · Pause",profile:"landscape",background:"#05070d"},
  ending:{name:"Stream Ende",profile:"landscape",background:"#030712"},
  offline:{name:"Offline",profile:"landscape",background:"#030712"},
  vertical:{name:"Vertical Live",profile:"tiktok_vertical",background:"#05070d"}
};
function createScenePreset(key){const preset=SCENE_PRESETS[key];if(!preset)return;return createComposerScene(preset.profile,preset)}
function applyOutputPreset(key){const presets={quality:{profile:"1080p60",bitrate_kbps:6000,encoder:"auto"},balanced:{profile:"1080p30",bitrate_kbps:4500,encoder:"auto"},light:{profile:"720p60",bitrate_kbps:4500,encoder:"auto"},vertical:{profile:"vertical1080p60",bitrate_kbps:4500,encoder:"auto"}};const preset=presets[key];if(!preset)return;Object.assign(state.config.output,preset);renderConfigControls();refreshSceneOutputReadiness();toast("Output-Profil übernommen. Vor dem Livegang Plattform-Limits prüfen.")}
const LIFECYCLE_STATES=["starting","live","brb","ending","offline"];
function lifecycleSceneField(status){return({starting:"starting_scene_id",live:"live_scene_id",brb:"brb_scene_id",ending:"ending_scene_id",offline:"offline_scene_id"})[status]||""}
function lifecycleScene(status){const field=lifecycleSceneField(status);return field?sceneById(state.config?.lifecycle?.[field]):null}
function lifecycleOptions(selected){const rows=orderedScenes().filter(scene=>scene.status==="live");return `<option value="">NICHT ZUGEORDNET</option>${rows.map(scene=>`<option value="${CFS.escape(String(scene.id))}" ${String(scene.id)===String(selected)?"selected":""}>${CFS.escape(scene.name||"Scene")}</option>`).join("")}`}
function renderLifecycle(){const lc=state.config?.lifecycle||{};const enabled=$("#streamLifecycleEnabled"),auto=$("#streamLifecycleAuto");if(!enabled||!auto)return;enabled.checked=lc.enabled===true;auto.checked=lc.auto_runtime===true;for(const status of LIFECYCLE_STATES){const field=lifecycleSceneField(status),select=$(`[data-lifecycle-scene="${status}"]`);if(select)select.innerHTML=lifecycleOptions(lc[field]||"");const button=$(`[data-lifecycle-go="${status}"]`);if(button){const scene=lifecycleScene(status),ready=scene?.status==="live"&&Boolean(scenePublishedSourceUrl(scene));button.disabled=!ready||state.taking||state.saving;button.title=ready?`Zu ${scene.name} wechseln`:"Erst eine veröffentlichte Scene zuordnen"}}const badge=$("#streamLifecycleState");if(badge)badge.textContent=lc.enabled?(lc.auto_runtime?"AUTO":"MANUELL"):"AUS"}
async function switchLifecycle(status,{silent=false}={}){
  if(!LIFECYCLE_STATES.includes(status))return false;
  const scene=lifecycleScene(status);
  // A draft or an unavailable source must never be promoted into Program.
  if(!scene||scene.status!=="live"||!scenePublishedSourceUrl(scene)){
    if(!silent)toast("Für diesen Stream-Status ist keine veröffentlichte Scene zugeordnet.",true);
    return false;
  }
  if(state.saving||state.taking){
    if(!silent)toast("Ein Szenenwechsel wird bereits gespeichert. Bitte kurz warten.",true);
    return false;
  }
  const previous=String(state.config.program_scene_id||""),next=String(scene.id);
  if(previous===next)return true;
  state.taking=true;
  state.config.program_scene_id=next;
  updateTakeHint();renderLifecycle();
  try{
    // Program is not rendered until server persistence confirms this exact scene.
    const persisted=await save();
    if(!persisted||String(state.config.program_scene_id)!==next){
      state.config.program_scene_id=previous;
      renderAll();
      if(!silent)toast("Status-Scene nicht übernommen. Die bisherige Program-Scene bleibt aktiv.",true);
      return false;
    }
    if(!silent)toast(`${scene.name||status} ist jetzt Program-Scene.`);
    return true;
  }finally{
    state.taking=false;
    updateTakeHint();renderLifecycle();
  }
}
function runtimeLifecycleStatus(runtime){const health=runtime?.health||{};const status=String(health.status||"");if(["starting","reconnecting"].includes(status))return "starting";if(status==="running"&&health.desired_running===true)return "live";if(status==="stopping")return "ending";if(["idle","unavailable","error"].includes(status)||runtime?.connected!==true)return "offline";return ""}
async function applyRuntimeLifecycle(){const lc=state.config?.lifecycle||{};if(lc.enabled!==true||lc.auto_runtime!==true||state.saving||state.taking)return;const target=runtimeLifecycleStatus(state.runtime);if(!target)return;const scene=lifecycleScene(target);if(scene&&String(state.config.program_scene_id)!==String(scene.id))await switchLifecycle(target,{silent:true})}
function streamPreflightChecks(){
  const launcher=(state.data?.launcher_devices||[]).some(device=>device.status==="active");
  const preview=sceneById(state.config.preview_scene_id);
  const program=sceneById(state.config.program_scene_id);
  const liveScene=(program?.status==="live"&&scenePublishedSourceUrl(program))||(preview?.status==="live"&&scenePublishedSourceUrl(preview));
  const capture=Object.values(state.config.capture_sources||{}).some(Boolean);
  const sceneHasItems=Boolean(Object.values(state.composerConfig?.layouts||{}).some(layout=>(layout?.items||[]).some(item=>item.visible!==false)));
  const mic=state.config.audio?.microphone||{};
  const output=state.config.output||{};
  const targets=multistreamEnabledTargets();
  const hasDestination=output.destination==="recording_only"||targets.length>0||["twitch","tiktok","kick","facebook","custom_rtmp"].includes(output.destination);
  const bitrate=Number(output.bitrate_kbps||0);
  const activeUpload=multistreamUploadKbps();
  return [
    {label:"Launcher verbunden",ok:launcher,detail:launcher?"Lokale Engine erreichbar":"Launcher verbinden, bevor Capture/Encoding startet"},
    {label:"Veröffentlichte Scene bereit",ok:Boolean(liveScene),detail:liveScene?"Preview oder Program enthält eine LIVE-Scene":"Eine Scene veröffentlichen und in Preview laden"},
    {label:"Bildquelle vorhanden",ok:capture||sceneHasItems,detail:capture||sceneHasItems?"Capture oder Scene-Quelle aktiv":"Mindestens eine sichtbare Quelle aktivieren"},
    {label:"Mikrofon geprüft",ok:mic.muted!==true&&Number(mic.level||0)>0,detail:mic.muted===true?"Mikrofon ist stumm":`Zielpegel ${Number(mic.level||0)}%`},
    {label:"Output gültig",ok:bitrate>=1000&&bitrate<=30000,detail:`${output.profile||"—"} · ${bitrate||0} kbps · ${output.encoder||"auto"}`},
    {label:"Ziel / Aufnahme gewählt",ok:hasDestination,detail:targets.length?`${targets.length} Multistream-Ziel${targets.length===1?"":"e"} aktiv`:output.destination==="recording_only"?"Nur Aufnahme":"Ein Streaming-Ziel gewählt"},
    {label:"Multistream innerhalb Planlimit",ok:targets.length<=state.multistreamLimit,detail:`${targets.length} / ${state.multistreamLimit} aktive Ziele`},
    {label:"Upload-Budget berechnet",ok:targets.length===0||activeUpload>0,detail:targets.length?`${(activeUpload/1000).toFixed(1)} Mbit/s geplant · Reserve empfohlen`:"Kein paralleler Upload nötig"}
  ];
}
function renderStreamPreflight(){const host=$("#streamPreflightList");if(!host)return;const checks=streamPreflightChecks(),passed=checks.filter(item=>item.ok).length;$("#streamPreflightScore").textContent=`${passed} / ${checks.length}`;$("#streamPreflightLabel").textContent=passed===checks.length?"BEREIT FÜR DEN LAUNCHER-CHECK":passed>=checks.length-2?"FAST BEREIT":"OFFENE PUNKTE";host.innerHTML=checks.map(item=>`<div class="stream-preflight-item ${item.ok?"ok":"warn"}"><span aria-hidden="true">${item.ok?"✓":"!"}</span><div><strong>${CFS.escape(item.label)}</strong><small>${CFS.escape(item.detail)}</small></div></div>`).join("")}
function runStreamPreflight(){renderStreamPreflight();const checks=streamPreflightChecks(),passed=checks.filter(item=>item.ok).length;toast(passed===checks.length?"Stream-Check vollständig. Launcher kann jetzt den lokalen Hardware-/Zieltest übernehmen.":`${checks.length-passed} Punkt${checks.length-passed===1?"":"e"} vor dem Livegang prüfen.`,passed!==checks.length)}
async function runServerPreflight(){const status=$("#streamServerPreflightStatus"),button=$("#runServerPreflight"),list=$("#streamServerPreflightChecks");if(!status||!button||!list)return;button.disabled=true;list.replaceChildren();status.textContent="Server-Preflight wird gelesen …";try{const result=await CFS.json("/api/creator/stream-preflight");status.textContent=`Gespeicherte Konfiguration: ${result.passed}/${result.total} Punkte bestanden · ${result.ready?"lokal bereit":"offene Punkte vorhanden"}. Externe Veröffentlichung und OBS-Schreibzugriff bleiben deaktiviert.`;for(const item of result.checks||[]){const row=document.createElement("div"),mark=document.createElement("span"),body=document.createElement("div"),label=document.createElement("strong"),detail=document.createElement("small");row.className=`stream-preflight-item ${item.ok?"ok":"warn"}`;mark.textContent=item.ok?"✓":"!";label.textContent=item.label;detail.textContent=`${item.severity==="advisory"?"Hinweis · ":""}${item.detail}`;body.append(label,detail);row.append(mark,body);list.append(row)}}catch(error){status.textContent=error.message||"Server-Preflight derzeit nicht verfügbar."}finally{button.disabled=false}}


async function runLocalMultistreamTest(){
  const button=$("#runLocalMultistreamTest"),status=$("#localMultistreamStatus");if(!button||!status)return;
  const targets=(state.config?.multistream?.destinations||[]).filter(target=>target.enabled).map(target=>({id:String(target.id),label:String(target.label||target.id)}));
  const selected=targets.length>=2?targets.slice(0,4):[{id:"local_twitch",label:"Lokales Twitch-Testziel"},{id:"local_tiktok",label:"Lokales TikTok-Testziel"}];
  button.disabled=true;status.textContent="Loopback-Test läuft …";
  try{const result=await CFS.json("/api/creator/multistream/local-test",{method:"POST",body:JSON.stringify({targets:selected,payload_bytes:48*1024})});const completed=(result.targets||[]).filter(target=>target.state==="completed").length;status.textContent=`${completed}/${result.targets?.length||0} lokale Ziele übertragen · ${result.payload_bytes||0} Bytes · kein externer Stream.`;toast("Lokaler Multistream-Loopback erfolgreich.")}catch(error){status.textContent=error.message||"Lokaler Loopback-Test fehlgeschlagen.";toast(status.textContent,true)}finally{button.disabled=false}
}

const ACTIVITY_FILTERS=new Set(["all","chat","follow","gift","share","like"]);
const ACTIVITY_PROVIDERS=new Set(["all","tiktok","twitch","kick","facebook","custom_rtmp","launcher_bridge","simulator"]);
function activityProvider(event){const raw=String(event?.payload?.source_provider||event?.provider||"launcher_bridge").toLowerCase();return ACTIVITY_PROVIDERS.has(raw)&&raw!=="all"?raw:"launcher_bridge"}
function activityProviderLabel(provider){return({tiktok:"TikTok",twitch:"Twitch",kick:"Kick",facebook:"Facebook",custom_rtmp:"Custom",launcher_bridge:"LIVE Bridge",simulator:"Simulator"})[provider]||"LIVE"}
function activityTypeLabel(type){return({chat:"CHAT",follow:"FOLLOW",gift:"GIFT",share:"SHARE",like:"LIKE",viewer_update:"VIEWER",live_start:"LIVE START",live_end:"LIVE ENDE",reset:"RESET"})[type]||String(type||"EVENT").toUpperCase()}
function activityText(event){const p=event?.payload||{},actor=String(event?.actor_name||"Community");if(event?.event_type==="chat")return String(p.message||"");if(event?.event_type==="gift")return `${actor} · ${Math.max(1,Number(event.amount||1))}× ${String(p.gift_name||"Gift")}`;if(event?.event_type==="follow")return `${actor} folgt dir jetzt.`;if(event?.event_type==="share")return `${actor} hat den Stream geteilt.`;if(event?.event_type==="like")return `${actor} · ${Math.max(1,Number(event.amount||1))} Like${Number(event.amount||1)===1?"":"s"}`;if(event?.event_type==="viewer_update")return `${Math.max(0,Number(event.amount||0))} Zuschauer`;return activityTypeLabel(event?.event_type)}
function activityTime(value){if(!value)return"—";const date=new Date(value);if(Number.isNaN(date.getTime()))return"—";return date.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit",second:"2-digit"})}
function filteredActivityEvents(){return (state.activityEvents||[]).filter(event=>(state.activityFilter==="all"||event.event_type===state.activityFilter)&&(state.activityProvider==="all"||activityProvider(event)===state.activityProvider))}
function renderActivityFeed(){
  const host=$("#streamActivityFeed");if(!host)return;
  const rows=filteredActivityEvents();
  $("#activityEventCount").textContent=String(rows.length);
  $("#activityChatCount").textContent=String((state.activityEvents||[]).filter(event=>event.event_type==="chat").length);
  $("#activityLastUpdate").textContent=state.activityPaused?"PAUSIERT":(state.activityLastUpdated?activityTime(state.activityLastUpdated):"NOCH NICHT");
  const pause=$("#toggleActivityPause");if(pause){pause.textContent=state.activityPaused?"FEED FORTSETZEN":"FEED PAUSIEREN";pause.setAttribute("aria-pressed",String(state.activityPaused))}
  if(!rows.length){host.replaceChildren();const empty=document.createElement("div");empty.className="stream-activity-empty";empty.textContent=state.activityEvents.length?"Für diesen Filter gibt es gerade keine Events.":"Noch keine LIVE-Events in der aktuellen Session.";host.append(empty);return}
  host.replaceChildren();
  for(const event of rows){
    const row=document.createElement("article");row.className=`stream-activity-item type-${String(event.event_type||"event")}`;
    const badge=document.createElement("span");badge.className=`stream-activity-provider provider-${activityProvider(event)}`;badge.textContent=activityProviderLabel(activityProvider(event));
    const body=document.createElement("div");body.className="stream-activity-body";
    const meta=document.createElement("div");meta.className="stream-activity-meta";
    const type=document.createElement("strong");type.textContent=activityTypeLabel(event.event_type);
    const time=document.createElement("time");time.textContent=activityTime(event.created_at);if(event.created_at)time.dateTime=event.created_at;
    meta.append(type,time);
    const actor=document.createElement("b");actor.textContent=String(event.actor_name||"Community");
    const message=document.createElement("p");message.textContent=activityText(event);
    body.append(meta,actor,message);row.append(badge,body);host.append(row);
  }
}
async function loadActivityFeed({silent=false}={}){
  if(state.activityLoading||(!silent&&state.activityPaused))return;
  state.activityLoading=true;
  try{
    const data=await CFS.json("/api/creator/widget-studio/live/events?limit=50");
    state.activityEvents=Array.isArray(data.events)?data.events:[];
    state.activityLastUpdated=new Date().toISOString();
    renderActivityFeed();
  }catch(error){if(!silent)toast(error.message||"Activity Feed konnte nicht geladen werden.",true)}
  finally{state.activityLoading=false}
}
function scheduleActivityFeed(){
  if(state.activityTimer)clearInterval(state.activityTimer);
  state.activityTimer=setInterval(()=>{if(!document.hidden&&!state.activityPaused)loadActivityFeed({silent:true})},4000);
}
function runtimeStatusLabel(status){return({idle:"BEREIT",starting:"STARTET",running:"LIVE",reconnecting:"RECONNECT",stopping:"STOPPT",error:"FEHLER",unavailable:"NICHT BEREIT"})[String(status||"")]||"OFFLINE"}
function runtimeProviderLabel(provider){return({twitch:"Twitch",tiktok:"TikTok",kick:"Kick",facebook:"Facebook",custom_rtmp:"Custom RTMP"})[String(provider||"")]||String(provider||"Ziel")}
function runtimeNumber(value,digits=0){const n=Number(value||0);return Number.isFinite(n)?n.toFixed(digits):"0"}
function runtimeReconnectSeconds(value){if(!value)return 0;const ms=new Date(value).getTime()-Date.now();return Number.isFinite(ms)?Math.max(0,Math.ceil(ms/1000)):0}
function pushLiveHealthSample(runtime){
  const health=runtime?.health,metrics=health?.metrics;if(!runtime?.connected||!runtime?.fresh||!health||!metrics)return;
  const sample={at:Date.now(),dropped:Number(metrics.dropped_frames||0),reconnects:Number(metrics.reconnects||0),watchdog:Number(metrics.watchdog_restarts||0),upload:Number(metrics.upload_kbps||0),speed:Number(metrics.encoder_speed||0),targets:{}};
  for(const target of Array.isArray(health.destinations)?health.destinations:[])sample.targets[String(target.id||target.provider||target.label||'target')]={status:String(target.status||''),fps:Number(target.metrics?.fps||0),bitrate:Number(target.metrics?.bitrate_kbps||0),configured:Number(target.configured_bitrate_kbps||0),dropped:Number(target.metrics?.dropped_frames||0),reconnect:Number(target.reconnect_attempt||0)};
  state.liveHealthSamples.push(sample);const cutoff=Date.now()-120000;state.liveHealthSamples=state.liveHealthSamples.filter(row=>row.at>=cutoff).slice(-30);
}
function liveHealthDelta(key,windowMs=60000){const rows=state.liveHealthSamples,latest=rows[rows.length-1];if(!latest)return 0;const cutoff=latest.at-windowMs,base=rows.find(row=>row.at>=cutoff)||rows[0];return Math.max(0,Number(latest?.[key]||0)-Number(base?.[key]||0))}
function expectedFpsForProfile(profile){return /30$/i.test(String(profile||''))?30:60}
function buildLiveGuard(){
  const runtime=state.runtime||state.data?.runtime||{},health=runtime?.health||{},metrics=health?.metrics||{},fresh=runtime?.connected===true&&runtime?.fresh===true,desired=health?.desired_running===true;
  const issues=[];const add=(severity,title,text)=>issues.push({severity,title,text});
  if(!runtime?.connected)add('danger','Launcher offline','Der lokale Launcher antwortet nicht. Streaming-Ziele können von der Website nicht zuverlässig überwacht werden.');
  else if(!runtime?.fresh)add('warning','Telemetrie veraltet','Der Launcher ist gekoppelt, aber die Streaming-Telemetrie ist älter als 25 Sekunden.');
  if(fresh&&desired){
    const speed=Number(metrics.encoder_speed||0);if(speed>0&&speed<0.90)add('danger','Encoder zu langsam',`Der Encoder läuft nur mit ${speed.toFixed(2)}× Echtzeit. Reduziere Auflösung/FPS/Bitrate oder wechsle auf Hardware-Encoding.`);else if(speed>0&&speed<0.98)add('warning','Encoder unter Last',`Encoder-Speed ${speed.toFixed(2)}×. Beobachte Dropped Frames und erwäge ein leichteres Output-Preset.`);
    const dropDelta=liveHealthDelta('dropped',60000);if(dropDelta>=10)add('danger','Viele neue Dropped Frames',`${dropDelta} neue Drops in ungefähr 60 Sekunden. Prüfe Encoder-Last, Capture und Netzwerk.`);else if(dropDelta>=2)add('warning','Dropped Frames steigen',`${dropDelta} neue Drops in ungefähr 60 Sekunden. Behalte den Stream im Auge.`);
    const reconnectDelta=liveHealthDelta('reconnects',60000);if(reconnectDelta>=2)add('danger','Verbindung instabil',`${reconnectDelta} Reconnects in ungefähr 60 Sekunden. Prüfe Upload und das betroffene Ziel.`);else if(reconnectDelta===1)add('warning','Reconnect erkannt','Mindestens ein Streaming-Ziel musste in der letzten Minute neu verbinden.');
    const watchdogDelta=liveHealthDelta('watchdog',60000);if(watchdogDelta>0)add('danger','Watchdog musste eingreifen',`${watchdogDelta} automatischer Neustart in ungefähr 60 Sekunden. Prüfe Launcher-Logs und Capture-/Encoder-Stabilität.`);
    const rows=Array.isArray(health.destinations)?health.destinations:[];
    for(const target of rows){
      const label=target.label||runtimeProviderLabel(target.provider),status=String(target.status||''),configured=Number(target.configured_bitrate_kbps||0),measured=Number(target.metrics?.bitrate_kbps||0),fps=Number(target.metrics?.fps||0),expected=expectedFpsForProfile(target.profile);
      if(status==='error')add('danger',`${label}: Fehler`,'Dieses Ziel ist ausgefallen. Andere Ziele sollen weiterlaufen.');else if(status==='reconnecting')add('warning',`${label}: Reconnect`,`Verbindungsversuch ${Number(target.reconnect_attempt||1)} läuft.`);
      if(status==='live'&&configured>0&&measured>0){const ratio=measured/configured;if(ratio<0.65)add('danger',`${label}: Bitrate deutlich zu niedrig`,`${(measured/1000).toFixed(1)} statt ${(configured/1000).toFixed(1)} Mbit/s. Upload oder Ingest-Verbindung prüfen.`);else if(ratio<0.82)add('warning',`${label}: Bitrate schwankt`,`${(measured/1000).toFixed(1)} von ${(configured/1000).toFixed(1)} Mbit/s werden erreicht.`)}
      if(status==='live'&&fps>0&&expected>0){const ratio=fps/expected;if(ratio<0.75)add('danger',`${label}: FPS stark eingebrochen`,`${fps.toFixed(1)} von ${expected} FPS. Capture oder Encoder ist wahrscheinlich überlastet.`);else if(ratio<0.9)add('warning',`${label}: FPS unter Ziel`,`${fps.toFixed(1)} von ${expected} FPS. Beobachte Encoder-Speed und Drops.`)}
    }
    if(!rows.some(row=>String(row.status)==='live')&&!rows.some(row=>['starting','reconnecting'].includes(String(row.status))))add('danger','Kein Ziel LIVE','Die Engine möchte streamen, aber aktuell ist kein Ziel LIVE oder im Verbindungsaufbau.');
  }
  if(!issues.length){if(fresh&&desired)return{severity:'ok',title:'STREAM STABIL',text:'Keine kritischen Auffälligkeiten in der aktuellen Telemetrie erkannt.',issues:[]};if(fresh)return{severity:'ready',title:'ENGINE BEREIT',text:'Launcher ist online. Live Guard wird beim Stream automatisch aktiv.',issues:[]};return{severity:'idle',title:'WARTE AUF TELEMETRIE',text:'Live Guard startet, sobald frische Launcher-Daten verfügbar sind.',issues:[]}}
  const severity=issues.some(row=>row.severity==='danger')?'danger':'warning';return{severity,title:severity==='danger'?'EINGRIFF EMPFOHLEN':'BEOBACHTEN',text:severity==='danger'?'Mindestens ein kritischer Laufzeitwert liegt außerhalb des sicheren Bereichs.':'Der Stream läuft, aber Live Guard sieht Auffälligkeiten.',issues};
}
function renderLiveGuard(){
  const guard=buildLiveGuard(),host=$('#streamLiveGuard'),badge=$('#streamLiveGuardBadge'),title=$('#streamLiveGuardTitle'),text=$('#streamLiveGuardText'),list=$('#streamLiveGuardList');if(!host||!badge||!title||!text||!list)return;
  host.dataset.severity=guard.severity;badge.textContent=guard.severity==='ok'?'STABIL':guard.severity==='ready'?'BEREIT':guard.severity==='warning'?'WARNUNG':guard.severity==='danger'?'KRITISCH':'OFFLINE';title.textContent=guard.title;text.textContent=guard.text;list.replaceChildren();
  if(!guard.issues.length){const item=document.createElement('li');item.textContent=guard.severity==='ok'?'Encoder, FPS, Bitrate, Reconnects und Drops sehen aktuell unauffällig aus.':'Keine automatische Änderung an Bitrate oder Encoder wird vorgenommen.';list.append(item);return}
  for(const issue of guard.issues.slice(0,8)){const item=document.createElement('li');item.className=`severity-${issue.severity}`;const strong=document.createElement('strong');strong.textContent=issue.title;const span=document.createElement('span');span.textContent=issue.text;item.append(strong,span);list.append(item)}
}

function streamSessionStartedAt(runtime=state.runtime||state.data?.runtime||{}){
  const health=runtime?.health||{},rows=Array.isArray(health.destinations)?health.destinations:[];
  const candidates=[health.started_at,...rows.map(row=>row.started_at),health.recording?.started_at].filter(Boolean).map(value=>new Date(value).getTime()).filter(Number.isFinite);
  if(!candidates.length)return null;
  return new Date(Math.min(...candidates)).toISOString();
}
function streamSessionDuration(value){
  if(!value)return "00:00:00";
  const start=new Date(value).getTime();if(!Number.isFinite(start))return "00:00:00";
  const total=Math.max(0,Math.floor((Date.now()-start)/1000)),hours=Math.floor(total/3600),minutes=Math.floor((total%3600)/60),seconds=total%60;
  return [hours,minutes,seconds].map(part=>String(part).padStart(2,"0")).join(":");
}
function streamSessionStartLabel(value){
  if(!value)return "—";
  const date=new Date(value);if(Number.isNaN(date.getTime()))return "—";
  return date.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"});
}
function streamSessionBytes(value){
  const bytes=Math.max(0,Number(value||0));if(bytes<1024*1024)return `${(bytes/1024).toFixed(bytes>=1024?0:1)} KB`;
  if(bytes<1024*1024*1024)return `${(bytes/(1024*1024)).toFixed(1)} MB`;
  return `${(bytes/(1024*1024*1024)).toFixed(2)} GB`;
}
function accumulateSessionTransfer(runtime){
  const now=Date.now(),health=runtime?.health||{},fresh=runtime?.connected===true&&runtime?.fresh===true;
  const upload=fresh?Math.max(0,Number(health.metrics?.upload_kbps||0)):0;
  if(state.sessionLastSampleAt&&state.sessionLastUploadKbps>0){
    const seconds=Math.max(0,Math.min(15,(now-state.sessionLastSampleAt)/1000));
    state.sessionTransferredBytes+=(state.sessionLastUploadKbps*1000/8)*seconds;
  }
  state.sessionLastSampleAt=now;state.sessionLastUploadKbps=upload;
}
function renderStreamSession(){
  const runtime=state.runtime||state.data?.runtime||{},health=runtime?.health||{},metrics=health?.metrics||{},fresh=runtime?.connected===true&&runtime?.fresh===true,started=streamSessionStartedAt(runtime);
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=value};
  const status=fresh?runtimeStatusLabel(health.status):(runtime?.connected?"TELEMETRIE ALT":"OFFLINE");
  set("#streamSessionStatus",status);set("#streamSessionElapsed",streamSessionDuration(started));set("#streamSessionStarted",streamSessionStartLabel(started));
  set("#streamSessionTargets",fresh?String(Number(metrics.live_targets||0)):"0");set("#streamSessionUpload",fresh?`${runtimeNumber(Number(metrics.upload_kbps||0)/1000,1)} Mbit/s`:"0 Mbit/s");
  set("#streamSessionData",streamSessionBytes(state.sessionTransferredBytes));set("#streamSessionReconnects",fresh?String(Number(metrics.reconnects||0)):"0");
  const badge=$("#streamSessionBadge");if(badge){badge.textContent=status;badge.classList.toggle("online",fresh&&health.desired_running===true);badge.classList.toggle("ready",fresh&&health.desired_running!==true);badge.classList.toggle("danger",!runtime?.connected||health.status==="error")}
  const host=$("#streamSessionTargetsList");if(!host)return;host.replaceChildren();
  const rows=Array.isArray(health.destinations)?health.destinations:[];
  if(!fresh||!rows.length){const empty=document.createElement("div");empty.className="stream-session-empty";empty.textContent=!runtime?.connected?"Launcher ist offline.":(!runtime?.fresh?"Warte auf frische Telemetrie.":"Noch kein Streaming-Ziel gestartet.");host.append(empty);return}
  for(const target of rows){
    const row=document.createElement("article");row.className=`stream-session-target status-${String(target.status||"idle")}`;
    const left=document.createElement("div");const title=document.createElement("strong");title.textContent=target.label||runtimeProviderLabel(target.provider);const meta=document.createElement("small");meta.textContent=`${runtimeProviderLabel(target.provider)} · ${target.profile||"Profil"}${target.encoder?` · ${target.encoder}`:""}`;left.append(title,meta);
    const statusEl=document.createElement("b");statusEl.textContent=runtimeStatusLabel(target.status);
    const bitrate=document.createElement("span");bitrate.textContent=`${runtimeNumber(Number(target.metrics?.bitrate_kbps||target.configured_bitrate_kbps||0)/1000,1)} Mbit/s`;
    const fps=document.createElement("span");fps.textContent=`${runtimeNumber(target.metrics?.fps,1)} FPS`;
    row.append(left,statusEl,bitrate,fps);
    host.append(row);
  }
}
function scheduleStreamSessionClock(){
  if(state.sessionTimer)clearInterval(state.sessionTimer);
  state.sessionTimer=setInterval(()=>{if(!document.hidden)renderStreamSession()},1000);
}

function renderStreamHealth(){
  const runtime=state.runtime||state.data?.runtime||{},health=runtime?.health||{},metrics=health?.metrics||{},fresh=runtime?.connected===true&&runtime?.fresh===true;
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=value};
  set("#streamHealthEngine",fresh?runtimeStatusLabel(health.status):"OFFLINE");
  set("#streamHealthTargets",fresh?String(Number(metrics.live_targets||0)):"0");
  set("#streamHealthUpload",fresh?`${runtimeNumber(Number(metrics.upload_kbps||0)/1000,1)} Mbit/s`:"0 Mbit/s");
  set("#streamHealthDropped",fresh?String(Number(metrics.dropped_frames||0)):"0");
  set("#streamHealthSpeed",fresh&&Number(metrics.encoder_speed||0)>0?`${runtimeNumber(metrics.encoder_speed,2)}×`:"—");
  set("#streamHealthReconnects",fresh?String(Number(metrics.reconnects||0)):"0");
  set("#streamHealthWatchdog",fresh?String(Number(metrics.watchdog_restarts||0)):"0");
  set("#streamHealthUpdated",runtime?.health_at?activityTime(runtime.health_at):"—");
  const badge=$("#streamHealthBadge");if(badge){badge.textContent=fresh?(health.desired_running?"LIVE TELEMETRIE":"LAUNCHER ONLINE"):(runtime?.connected?"TELEMETRIE ALT":"OFFLINE");badge.classList.toggle("online",fresh);badge.classList.toggle("danger",!runtime?.connected)}
  renderLiveGuard();
  const host=$("#streamHealthTargetsList");if(!host)return;
  const rows=Array.isArray(health?.destinations)?health.destinations:[];
  host.replaceChildren();
  if(!fresh||!rows.length){const empty=document.createElement("div");empty.className="stream-health-empty";empty.textContent=!runtime?.connected?"Launcher ist aktuell offline.":(!runtime?.fresh?"Warte auf frische Launcher-Telemetrie.":"Noch kein Streaming-Ziel gestartet.");host.append(empty);return}
  for(const target of rows){
    const row=document.createElement("article");row.className=`stream-health-target status-${String(target.status||"idle")}`;
    const head=document.createElement("div");head.className="stream-health-target-head";
    const title=document.createElement("div");const strong=document.createElement("strong");strong.textContent=target.label||runtimeProviderLabel(target.provider);const small=document.createElement("small");small.textContent=`${runtimeProviderLabel(target.provider)}${target.profile?` · ${target.profile}`:""}${target.encoder?` · ${target.encoder}`:""}`;title.append(strong,small);
    const status=document.createElement("b");status.textContent=runtimeStatusLabel(target.status);head.append(title,status);
    const grid=document.createElement("div");grid.className="stream-health-target-metrics";
    const metricRows=[["FPS",runtimeNumber(target.metrics?.fps,1)],["BITRATE",`${runtimeNumber(Number(target.metrics?.bitrate_kbps||target.configured_bitrate_kbps||0)/1000,1)} Mbit/s`],["SPEED",Number(target.metrics?.speed||0)>0?`${runtimeNumber(target.metrics.speed,2)}×`:"—"],["DROPPED",String(Number(target.metrics?.dropped_frames||0))]];
    for(const [label,value] of metricRows){const box=document.createElement("span");const l=document.createElement("small");l.textContent=label;const v=document.createElement("strong");v.textContent=value;box.append(l,v);grid.append(box)}
    row.append(head,grid);
    if(target.status==="reconnecting"){const note=document.createElement("p");const seconds=runtimeReconnectSeconds(target.reconnect_at);note.textContent=`Reconnect ${target.reconnect_attempt||1}${seconds?` · in ca. ${seconds} s`:" · wird vorbereitet"}`;row.append(note)}
    host.append(row);
  }
}
async function loadStreamRuntime({silent=false}={}){
  if(state.runtimeLoading)return;state.runtimeLoading=true;
  try{const data=await CFS.json("/api/creator/stream-studio/runtime");state.runtime=data.runtime||null;state.runtimeLastUpdated=new Date().toISOString();accumulateSessionTransfer(state.runtime);pushLiveHealthSample(state.runtime);renderLauncher();renderStreamSession();renderStreamHealth();await applyRuntimeLifecycle()}
  catch(error){if(!silent)toast(error.message||"Launcher-Telemetrie konnte nicht geladen werden.",true)}
  finally{state.runtimeLoading=false}
}
function scheduleStreamRuntime(){if(state.runtimeTimer)clearInterval(state.runtimeTimer);state.runtimeTimer=setInterval(()=>{if(!document.hidden)loadStreamRuntime({silent:true})},5000)}

function updateTakeHint(){
  const hint=$("#r127TakeHint"),button=$("#takeScene");
  if(!hint||!button||!state.config)return;
  const scene=sceneById(state.config.preview_scene_id);
  if(state.taking){hint.textContent="Szenenwechsel wird gespeichert …";button.disabled=true;return;}
  if(state.saving){hint.textContent="Einstellungen werden gespeichert. Szenenwechsel gleich wieder möglich.";button.disabled=true;return;}
  if(!scene||scene.status!=="live"||!scenePublishedSourceUrl(scene)){
    hint.textContent="Wähle eine veröffentlichte Scene und lade sie in Preview.";
    button.disabled=true;return;
  }
  if(String(state.config.program_scene_id)===String(scene.id)){
    hint.textContent=`${scene.name||"Diese Scene"} ist bereits im Program.`;
    button.disabled=true;return;
  }
  hint.textContent=`Bereit: ${scene.name||"Scene"} aus Preview ins Program übernehmen.`;
  button.disabled=false;
}
function renderAll(){normalizeSceneOrder();renderWorkspaceLayout();renderLauncher();renderStreamSession();renderScenes();renderLifecycle();renderSourceLibrary();renderOverlayRack();renderMonitor("#previewMonitor","#previewSceneName",state.config.preview_scene_id,"Wähle links eine veröffentlichte Scene.");renderMonitor("#programMonitor","#programSceneName",state.config.program_scene_id,"Noch keine Program-Scene.");renderProgramOverlays();renderConfigControls();renderComposer();renderStreamPreflight();renderStreamHealth();updateTakeHint()}
// Persistent, accessible feedback: a toast alone disappears too quickly for save failures.
function updateSaveFeedback(status="ready"){
  const label=$("#r129SaveFeedback");
  const messages={ready:"Speicherstatus: bereit",pending:"Speichert …",success:"Letzte Speicherung erfolgreich",failure:"Nicht gespeichert – bitte erneut versuchen",unsaved:"Ungespeicherte Änderungen – bitte speichern"};
  if(label){label.textContent=messages[status]||messages.ready;label.dataset.saveState=status;}
  for(const id of ["#saveStreamStudio","#saveStreamStudioBottom","#saveMultistream"]){
    const button=$(id);if(button)button.disabled=state.saving;
  }
  updateTakeHint();renderLifecycle();
}
async function save(){
  if(state.saving)return false;
  // Capture the submitted state once: later UI edits must never be overwritten by the response.
  const submittedConfig=JSON.stringify(state.config);
  state.saving=true;
  updateSaveFeedback("pending");
  let status="failure";
  try{
    const data=await CFS.json("/api/creator/stream-studio",{method:"PUT",body:JSON.stringify({config:JSON.parse(submittedConfig),expected_version:state.version})});
    const changedDuringSave=JSON.stringify(state.config)!==submittedConfig;
    const confirmedConfig=normalizeConfig(data.config);
    state.version=data.version;
    state.lastSavedConfig=JSON.stringify(confirmedConfig);
    if(!changedDuringSave)state.config=confirmedConfig;
    state.settings=data.settings||state.settings;
    state.multistreamLimit=Math.max(1,Number(data.multistream?.max_destinations||state.multistreamLimit||1));
    status=changedDuringSave?"unsaved":"success";
    renderAll();toast(changedDuringSave?"Speichern bestätigt. Neuere Änderungen noch nicht gespeichert.":"Stream Studio gespeichert.");return true;
  }catch(error){toast(error.message||"Stream Studio konnte nicht gespeichert werden.",true);return false;}
  finally{state.saving=false;updateSaveFeedback(status);}
}
async function take(){
  const preview=sceneById(state.config?.preview_scene_id);
  if(!preview||preview.status!=="live"||!scenePublishedSourceUrl(preview)){
    toast("Wähle zuerst eine veröffentlichte Preview-Scene.",true);return false;
  }
  if(state.saving||state.taking){toast("Bitte warte, bis der laufende Speichervorgang fertig ist.",true);return false;}
  const previous=String(state.config.program_scene_id||""),next=String(preview.id);
  if(previous===next){updateTakeHint();return true;}
  state.taking=true;
  state.config.program_scene_id=next;
  updateTakeHint();
  try{
    // Do not switch the visible Program before persistence has succeeded.
    const persisted=await save();
    if(!persisted||String(state.config.program_scene_id)!==next){
      state.config.program_scene_id=previous;
      renderAll();toast("Program wurde nicht gewechselt. Bitte erneut versuchen.",true);return false;
    }
    const host=$("#programMonitor"),type=state.config.transition.type;
    host.className="stream-monitor-frame";
    void host.offsetWidth;
    if(type!=="cut"){
      host.style.animationDuration=`${state.config.transition.duration_ms}ms`;
      host.classList.add(`take-${type}`);
    }
    toast("Scene im Program übernommen.");return true;
  }finally{
    state.taking=false;
    updateTakeHint();renderLifecycle();
  }
}
// R155: Unsaved stream routing, scenes and output settings must not disappear on navigation.
function hasPendingStreamChanges(){
  if(!state.config||!state.lastSavedConfig)return false;
  return state.saving||JSON.stringify(state.config)!==state.lastSavedConfig;
}
function warnBeforeStreamUnload(event){
  if(!hasPendingStreamChanges())return;
  event.preventDefault();
  event.returnValue="";
}
window.addEventListener("beforeunload",warnBeforeStreamUnload);
function revealStudioHash(){
  const hash=String(location.hash||"");if(!hash||hash==="#")return;
  let target=null;try{target=document.querySelector(hash)}catch{return}
  if(!target)return;
  const details=target.closest?.("details");if(details)details.open=true;
}
function bind(){
  $("#mobileNavToggle").onclick=()=>$("#mainNav").classList.toggle("open");
  installDockHandles();
  $("#toggleStudioLayout").onclick=()=>setLayoutEditing(!state.layoutEditing);
  $("#resetStudioLayout").onclick=resetWorkspaceLayout;
  $("#studioWorkspacePreset").onchange=()=>{$("#deleteStudioWorkspacePreset").disabled=!$("#studioWorkspacePreset").value};
  $("#loadStudioWorkspacePreset").onclick=loadWorkspacePreset;
  $("#saveStudioWorkspacePreset").onclick=saveWorkspacePreset;
  $("#deleteStudioWorkspacePreset").onclick=deleteWorkspacePreset;
  $$(`[data-dock-id]`).forEach(item=>{item.addEventListener("dragstart",dockDragStart);item.addEventListener("dragend",dockDragEnd)});
  $$(`[data-dock-zone]`).forEach(zone=>{zone.addEventListener("dragover",dockDragOver);zone.addEventListener("drop",dockDrop);zone.addEventListener("dragleave",event=>{if(!zone.contains(event.relatedTarget))zone.classList.remove("dock-over")})});
  $("#saveStreamStudio").onclick=save;
  $("#saveStreamStudioBottom").onclick=save;
  $("#takeScene").onclick=take;
  $("#streamTransition").onchange=e=>{state.config.transition.type=e.target.value;state.config.transition.duration_ms=e.target.value==="cut"?0:Math.max(120,Number($("#streamDuration").value)||350);renderConfigControls()};
  $("#streamDuration").oninput=e=>{state.config.transition.duration_ms=Math.max(120,Math.min(2500,Number(e.target.value)||350));$("#streamDurationValue").textContent=`${state.config.transition.duration_ms} ms`};
  $$('[data-source-filter]').forEach(button=>button.onclick=()=>{$$('[data-source-filter]').forEach(x=>x.classList.toggle("active",x===button));state.sourceFilter=button.dataset.sourceFilter;renderSourceLibrary()});
  $("#streamSourceSearch").oninput=e=>{state.sourceQuery=e.target.value||"";renderSourceLibrary()};
  $$('[data-capture-source]').forEach(input=>input.onchange=()=>{state.config.capture_sources[input.dataset.captureSource]=input.checked;renderSourceLibrary()});
  for(const key of ["microphone","game","discord","music","alerts"]){const row=$(`[data-mixer="${key}"]`),range=row.querySelector('input[type="range"]'),button=row.querySelector(`[data-mute="${key}"]`);range.oninput=()=>{state.config.audio[key].level=Number(range.value);renderMixer()};button.onclick=()=>{state.config.audio[key].muted=!state.config.audio[key].muted;renderMixer()}}
  $("#streamOutputProfile").onchange=e=>{state.config.output.profile=e.target.value;renderConfigControls();refreshSceneOutputReadiness()};
  $("#streamDestination").onchange=e=>state.config.output.destination=e.target.value;
  $("#streamEncoder").onchange=e=>state.config.output.encoder=e.target.value;
  $("#streamBitrate").onchange=e=>state.config.output.bitrate_kbps=Math.max(1000,Math.min(30000,Number(e.target.value)||6000));
  $("#streamAudioBitrate").onchange=e=>state.config.output.audio_bitrate_kbps=Number(e.target.value)||160;
  $("#streamRecordingFormat").onchange=e=>state.config.output.recording_format=e.target.value;
  const bindRecordingTrack=(id,key)=>{$(id).onchange=e=>{state.config.output.recording_tracks[key]=e.target.checked;if(!Object.values(state.config.output.recording_tracks).some(Boolean)){state.config.output.recording_tracks.mix=true;$("#streamRecordingTrackMix").checked=true;toast("Mindestens eine Recording-Audiospur muss aktiv bleiben.",true)}}};
  bindRecordingTrack("#streamRecordingTrackMix","mix");bindRecordingTrack("#streamRecordingTrackMic","mic");bindRecordingTrack("#streamRecordingTrackGame","game");bindRecordingTrack("#streamRecordingTrackDiscord","discord");bindRecordingTrack("#streamRecordingTrackMusic","music");bindRecordingTrack("#streamRecordingTrackAlerts","alerts");
  $("#streamLifecycleEnabled").onchange=e=>{state.config.lifecycle.enabled=e.target.checked;renderLifecycle();save().catch(()=>{})};
  $("#streamLifecycleAuto").onchange=e=>{state.config.lifecycle.auto_runtime=e.target.checked;renderLifecycle();save().catch(()=>{})};
  $$('[data-lifecycle-scene]').forEach(select=>select.onchange=e=>{const field=lifecycleSceneField(e.target.dataset.lifecycleScene);if(field){state.config.lifecycle[field]=e.target.value;renderLifecycle();save().catch(()=>{})}});
  $$('[data-lifecycle-go]').forEach(button=>button.onclick=()=>switchLifecycle(button.dataset.lifecycleGo));
  $("#addCustomStreamTarget").onclick=addCustomStreamTarget;
  $("#checkMultistreamConfig").onclick=checkMultistreamConfig;
  $("#saveMultistream").onclick=save;
  $$("[data-activity-filter]").forEach(button=>button.onclick=()=>{state.activityFilter=ACTIVITY_FILTERS.has(button.dataset.activityFilter)?button.dataset.activityFilter:"all";$$("[data-activity-filter]").forEach(item=>item.classList.toggle("active",item===button));renderActivityFeed()});
  $("#activityProviderFilter").onchange=e=>{state.activityProvider=ACTIVITY_PROVIDERS.has(e.target.value)?e.target.value:"all";renderActivityFeed()};
  $("#toggleActivityPause").onclick=()=>{state.activityPaused=!state.activityPaused;renderActivityFeed();if(!state.activityPaused)loadActivityFeed({silent:true})};
  $("#refreshActivityFeed").onclick=()=>loadActivityFeed();
  $("#refreshStreamHealth").onclick=()=>loadStreamRuntime();

  $("#newLandscapeStreamScene").onclick=()=>createComposerScene("landscape").catch(error=>toast(error.message||"Scene konnte nicht erstellt werden.",true));
  $("#newVerticalStreamScene").onclick=()=>createComposerScene("tiktok_vertical").catch(error=>toast(error.message||"Scene konnte nicht erstellt werden.",true));
  $$(`[data-scene-preset]`).forEach(button=>button.onclick=()=>Promise.resolve(createScenePreset(button.dataset.scenePreset)).catch(error=>toast(error.message||"Schnellstart-Scene konnte nicht erstellt werden.",true)));
  $$(`[data-output-preset]`).forEach(button=>button.onclick=()=>applyOutputPreset(button.dataset.outputPreset));
  $("#runStreamPreflight").onclick=runStreamPreflight;
  $("#runServerPreflight").onclick=runServerPreflight;
  $("#runLocalMultistreamTest").onclick=runLocalMultistreamTest;
  $("#composerSaveScene").onclick=()=>saveComposerScene().catch(error=>toast(error.message||"Scene konnte nicht gespeichert werden.",true));
  $("#composerPublishScene").onclick=()=>publishComposerScene().catch(error=>toast(error.message||"Scene konnte nicht veröffentlicht werden.",true));
  $("#composerDuplicateScene").onclick=()=>duplicateComposerScene().catch(error=>toast(error.message||"Scene konnte nicht dupliziert werden.",true));
  $("#composerDeleteScene").onclick=()=>deleteComposerScene().catch(error=>toast(error.message||"Scene konnte nicht gelöscht werden.",true));
  $("#composerSceneName").oninput=()=>markComposerDirty();
  $("#composerSceneProfile").onchange=e=>{if(!state.composerConfig)return;setComposerLayout(e.target.value);toast("Format geändert. Quellen bleiben erhalten und können neu positioniert werden.")};
  $$(`[data-composer-layout]`).forEach(button=>button.onclick=()=>setComposerLayout(button.dataset.composerLayout));
  $("#composerCopyLayout").onclick=copyComposerLayoutToOther;
  $("#composerSceneBackground").onchange=e=>{if(!state.composerConfig)return;state.composerConfig.canvas.background=e.target.value||"transparent";markComposerDirty();renderComposer()};
  $("#composerSceneSafeArea").onchange=e=>{if(!state.composerConfig)return;state.composerConfig.canvas.safe_area=!!e.target.checked;markComposerDirty();renderComposer()};
  $("#composerSceneTransition").onchange=e=>{if(!state.composerConfig)return;state.composerConfig.transition=normalizeSceneTransition({...state.composerConfig.transition,type:e.target.value,duration_ms:e.target.value==="cut"?0:Number($("#composerSceneTransitionDuration").value)||450});markComposerDirty();syncComposerTransitionControls()};
  $("#composerSceneTransitionDuration").oninput=e=>{if(!state.composerConfig)return;state.composerConfig.transition=normalizeSceneTransition({...state.composerConfig.transition,duration_ms:Number(e.target.value)||450});markComposerDirty();syncComposerTransitionControls()};
  $("#composerSceneTransitionEasing").onchange=e=>{if(!state.composerConfig)return;state.composerConfig.transition=normalizeSceneTransition({...state.composerConfig.transition,easing:e.target.value});markComposerDirty();syncComposerTransitionControls()};
  $("#composerPreviewTransition").onclick=previewComposerTransition;
  $$('[data-composer-zoom]').forEach(button=>button.onclick=()=>{if(!state.composerConfig)return;state.composerZoom=Math.max(.12,Math.min(1.25,state.composerZoom+(button.dataset.composerZoom==="+"?.05:-.05)));fitComposer()});
  $("#composerItems").addEventListener("pointerdown",event=>{const item=event.target.closest('[data-composer-item]');if(item)composerDragStart(event,item.dataset.composerItem)});
  $("#composerItemX").onchange=e=>updateComposerItem("x",Math.round(Number(e.target.value)||0));
  $("#composerItemY").onchange=e=>updateComposerItem("y",Math.round(Number(e.target.value)||0));
  $("#composerItemScale").onchange=e=>updateComposerItem("scale",Math.max(.1,Math.min(5,Number(e.target.value)||1)));
  $("#composerItemRotation").onchange=e=>updateComposerItem("rotation",Math.max(-360,Math.min(360,Number(e.target.value)||0)));
  $("#composerItemOpacity").onchange=e=>updateComposerItem("opacity",Math.max(0,Math.min(1,Number(e.target.value))));
  $("#composerItemZ").onchange=e=>updateComposerItem("z_index",Math.max(-1000,Math.min(1000,Math.round(Number(e.target.value)||0))));
  $("#composerRouteLive").onchange=e=>updateComposerRouting("live",e.target.checked);
  $("#composerRouteRecording").onchange=e=>updateComposerRouting("recording",e.target.checked);
  $("#composerRouteLandscape").onchange=e=>updateComposerRouting("landscape",e.target.checked);
  $("#composerRouteVertical").onchange=e=>updateComposerRouting("tiktok_vertical",e.target.checked);
  $("#composerFilterBrightness").oninput=e=>updateComposerFilter("brightness",Number(e.target.value));
  $("#composerFilterContrast").oninput=e=>updateComposerFilter("contrast",Number(e.target.value));
  $("#composerFilterSaturation").oninput=e=>updateComposerFilter("saturation",Number(e.target.value));
  $("#composerFilterBlur").oninput=e=>updateComposerFilter("blur_px",Number(e.target.value));
  $("#composerFilterReset").onclick=resetComposerFilters;
  for(const [id,field] of [["composerCropLeft","left"],["composerCropTop","top"],["composerCropRight","right"],["composerCropBottom","bottom"]])$("#"+id).onchange=e=>updateComposerCrop(field,Number(e.target.value));
  $("#composerLayerUp").onclick=()=>composerLayer(1);
  $("#composerLayerDown").onclick=()=>composerLayer(-1);
  $("#composerToggleVisible").onclick=()=>{const item=composerSelectedItem();if(item)updateComposerItem("visible",item.visible===false)};
  $("#composerToggleLock").onclick=()=>{const item=composerSelectedItem();if(item)updateComposerItem("locked",!item.locked)};
  $("#composerRemoveItem").onclick=()=>{if(!state.composerConfig||!state.composerSelectedItem)return;for(const layout of Object.values(state.composerConfig.layouts||{}))layout.items=(layout.items||[]).filter(item=>String(item.id)!==String(state.composerSelectedItem));syncComposerActiveLayout();state.composerSelectedItem="";markComposerDirty();renderComposerItems();renderComposerProperties()};
  $("#composerCopySceneUrl").onclick=async()=>{const url=$("#composerSceneOutputUrl").value;if(!url)return;try{await navigator.clipboard.writeText(url);toast("LIVE Scene Output URL kopiert.")}catch{toast("URL konnte nicht automatisch kopiert werden.",true)}};
  $("#composerCopyRecordingUrl").onclick=async()=>{const url=$("#composerSceneRecordingUrl").value;if(!url)return;try{await navigator.clipboard.writeText(url);toast("Recording Scene Route kopiert.")}catch{toast("URL konnte nicht automatisch kopiert werden.",true)}};

  addEventListener("pointermove",event=>{moveOverlayDrag(event);composerDragMove(event);movePanelResize(event);moveZoneResize(event)});
  addEventListener("pointerup",()=>{stopOverlayDrag();composerDragEnd();endPanelResize();endZoneResize()});
  addEventListener("pointercancel",()=>{endPanelResize();endZoneResize()});
  addEventListener("resize",()=>{if(state.composerConfig)fitComposer()});
  addEventListener("hashchange",revealStudioHash);
  // Avoid falsely claiming everything is saved after a user edits a control.
  const flagUnsaved=()=>{
    const status=$("#r129SaveFeedback")?.dataset.saveState;
    if(!state.config||state.saving||!state.lastSavedConfig||status==="failure")return;
    if(JSON.stringify(state.config)!==state.lastSavedConfig&&status!=="unsaved")updateSaveFeedback("unsaved");
  };
  for(const eventName of ["input","change","click"]){
    document.addEventListener(eventName,()=>setTimeout(flagUnsaved,0));
  }
}
async function init(){
  setupCfsStudioInstall();
  const me=await CFS.requireAuth();if(!me)return;
  bind();
  try{
    const data=await CFS.json("/api/creator/stream-studio");
    state.data=data;state.version=data.version??null;state.runtime=data.runtime||null;state.settings=data.settings||{};state.multistreamLimit=Math.max(1,Number(data.multistream?.max_destinations||1));state.maxScenes=Math.max(0,Number(data.access?.entitlements?.max_scenes||0));state.config=normalizeConfig(data.config);normalizeSceneOrder();
    if(!state.config.preview_scene_id){const first=(data.scenes||[]).find(scene=>scene.status==="live");if(first)state.config.preview_scene_id=String(first.id)}
    state.lastSavedConfig=JSON.stringify(state.config);
    const firstComposer=sceneById(state.config.preview_scene_id)||(orderedScenes()[0]||null);if(firstComposer){state.composerSceneId=String(firstComposer.id);state.composerLayout=firstComposer.profile==="tiktok_vertical"?"tiktok_vertical":"landscape";state.composerConfig=normalizeComposerConfig(firstComposer.draft_config||firstComposer.published_config||sceneDefaults(firstComposer.profile),firstComposer.profile);syncComposerActiveLayout();state.composerZoom=state.composerLayout==="tiktok_vertical"?.32:.35}
    renderAll();bindStreamMedia();
    revealStudioHash();
    loadActivityFeed({silent:true});scheduleActivityFeed();loadStreamRuntime({silent:true});scheduleStreamRuntime();scheduleStreamSessionClock();
    if(location.hash)setTimeout(()=>{revealStudioHash();let target=null;try{target=document.querySelector(location.hash)}catch{}target?.scrollIntoView({behavior:"smooth",block:"start"})},80);
  }catch(error){toast(error.message||"Stream Studio konnte nicht geladen werden.",true)}
}
document.addEventListener("DOMContentLoaded",init);
})();

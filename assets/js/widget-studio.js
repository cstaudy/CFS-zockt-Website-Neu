(function(){
"use strict";
const app=document.getElementById("wsApp");if(!app)return;
const designStudioEmbed=new URLSearchParams(location.search).get("embed")==="design-studio";
if(designStudioEmbed)document.body.classList.add("cfs-design-studio-embed");
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const state={me:null,widgets:[],tiktok:{},live:{},bridge:{},providers:[],sessions:[],interactions:[],registry:[],registryMap:{},limit:0,view:"dashboard",selectedType:"follower_goal",typeFilter:"all",typeQuery:"",selectedTemplate:"cfs-standard",widget:null,config:null,selectedId:null,selectedIds:[],layerSearch:"",layerAnchorId:null,clipboard:[],clipboardPasteCount:0,guides:true,gridVisible:false,gridStep:5,testValue:null,history:[],historyIndex:-1,saveTimer:null,saving:false,savePromise:null,drag:null,zoom:1,snap:true,dashboardFilter:"all",dashboardPlatformFilter:"all",dashboardQuery:"",dashboardSort:"updated",platformFilter:"tiktok",testEvent:null,outputProfile:"obs",previewProfile:"obs",editorMode:"quick",experienceMode:"simple",boardLayouts:{},boardLayout:null,boardProfile:"landscape",boardSelectedId:null,boardDrag:null,boardScale:1,boardPendingPublish:false,scenes:[],sceneLimit:0,assets:[],assetCategories:{},assetLimits:{},assetUsage:{count:0,bytes:0},assetTypeFilter:"all",assetCategoryFilter:"all",assetSort:"newest",assetQuery:"",assetLoading:false,assetDecisionId:null,simpleSection:"template",proSection:"design",proDesignFilter:"start",simpleDesignQuery:"",simplePreviewSeen:false,editorBaseline:null,contentBlockQuery:"",contentBlockCategory:"all",widgetStudioModuleState:{},brandProfile:null,studioPreferencesLoaded:false,studioPreferencesSyncTimer:null,studioPreferencesSyncing:false,confirmResolve:null,makerJourney:false,converterPlatform:"tiktok",converterType:"follower_goal",converterAssetId:"",converterTarget:"widget",converterFrameFormat:"auto",converterThickness:9,converterRadius:12,converterRemoveBg:false,converterTolerance:35,converterFeather:18,converterImageFit:"cover",converterCompareOriginal:false,converterCompareAssetId:"",converterArtMode:"motif",converterMotifStyle:"prism",converterBusy:false,converterBundles:[],converterBundleId:"",converterBundleBusy:false,panelPlatform:"twitch",panelType:"about",panelAssetId:"",panelTitle:"ÜBER MICH",panelBody:"Gaming · LIVE · Community",panelStyle:"platform",panelAccent:"",panelLogoPosition:"left",panelDesignVariant:"classic",panelBusy:false,panelSets:[],panelSetDraft:null,panelSetAgentPlan:null,panelSetAgentVariation:0,panelSetBusy:false,panelSetLimit:24,simulator:{active:false,metrics:null,lastEvents:{},chatMessages:[],log:[],totalEvents:0,startedAt:null,running:false,animate:false}};
state.saveQueued=false;
/* R60: Real, read-only template preview and draft creation share the same preset transform. */
const R59Gallery=window.CFSR59StarterGallery;
let r59GalleryBusy=false,r60PreviewBusy=false,r60PreviewToken=0,r60PreviewRecipe=null,r60PreviewConfig=null,r61OriginalConfig=null;
const R61Customizer=window.CFSR61StarterCustomize;
const R62Library=window.CFSR62PersonalLibrary;
let r62GalleryQuery="";
function r61PersonalName(){return R61Customizer?.cleanName($("#wsR61PreviewName")?.value,r60PreviewRecipe?.label||"Mein Design")||"Mein Design"}
function r61PreviewPalette(){return $("#wsR61PreviewPalette")?.value||"original"}
function r61UpdateControls(available){for(const id of ["wsR61PreviewName","wsR61PreviewPalette","wsR61SavePersonal"]){const control=$("#"+id);if(control)control.disabled=!available}}
function r61RefreshPreview(){
 if(!r61OriginalConfig||!r60PreviewRecipe||!R61Customizer)return;
 r60PreviewConfig=R61Customizer.apply(r61OriginalConfig,r61PreviewPalette());
 fitR60Preview();
 const status=$("#wsR60PreviewStatus");if(status)status.textContent="Echte Renderer-Vorschau · Farbwelt und Name werden nur in deinem Entwurf gespeichert"+(r60PreviewRecipe.platform==="tiktok"?" · Live-Zahlen: DEMO":"");
}
async function r61SaveAsPersonal(){
 if(r60PreviewBusy||r59GalleryBusy||!r60PreviewConfig||!r60PreviewRecipe)return;
 const type=r60PreviewRecipe.type,name=r61PersonalName(),design=clone(r60PreviewConfig),token=r60PreviewToken;
 const list=customDesigns(),normalized=name.toLocaleLowerCase("de-DE"),existing=list.find(item=>item.widgetType===type&&String(item.name||"").trim().toLocaleLowerCase("de-DE")===normalized);
 if(existing&&!await confirmAction({title:"Vorlage ersetzen?",text:`„${name}“ gibt es für diesen Widget-Typ bereits.`,detail:"Die vorherige eigene Vorlage wird ersetzt. Bestehende Widgets bleiben unverändert.",confirmText:"VORLAGE ERSETZEN"}))return;
 if(token!==r60PreviewToken||!r60PreviewConfig)return;
 const now=new Date().toISOString();
 const entry={id:existing?.id||`d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`,name,widgetType:type,design:{schema:"cfs-widget-design-v1",name,widgetType:type,canvas:clone(design.canvas),elements:clone(design.elements),createdAt:now},updatedAt:now};
 if(!writeCreatorList(CUSTOM_DESIGN_KEY,[entry,...list.filter(item=>item.id!==entry.id)].slice(0,MAX_CUSTOM_DESIGNS))){message("Die eigene Vorlage konnte nicht gespeichert werden.","danger");return}
 scheduleStudioPreferencesSync();renderR62PersonalGallery();
 message(`„${name}“ als eigene Vorlage gespeichert. Im Editor unter „Eigene Vorlagen“ verfügbar; die Cloud-Synchronisierung wird versucht.`,"success");
}

function renderR59Gallery(){
 const host=$("#wsR59GalleryCards"),info=$("#wsR59GalleryStatus");if(!host||!R59Gallery)return;
 const available=R59Gallery.cards(state.registry);
 host.innerHTML=available.map(item=>{const r=item.recipe;return `<article class="ws-r59-card ${item.enabled?"":"is-unavailable"}"><div class="ws-r59-preview" data-r59-style="${esc(r.style)}" aria-hidden="true"><span class="ws-r59-art"><i></i><b></b><em></em></span></div><div class="ws-r59-copy"><strong>${esc(r.label)}</strong><small>${esc(r.description)}</small><span>${esc(r.width)} × ${esc(r.height)} · ${esc(r.platformLabel)}</span></div><div class="ws-r60-card-actions"><button type="button" data-r60-preview="${esc(r.id)}" ${item.enabled&&!r59GalleryBusy?"":"disabled"}>ECHTE VORSCHAU</button><button type="button" data-r59-create="${esc(r.id)}" ${item.enabled&&!r59GalleryBusy?"":"disabled"}>${item.enabled?"ENTWURF":"NICHT VERFÜGBAR"}</button></div></article>`}).join("");
 if(info)info.textContent=r59GalleryBusy?"Vorlage wird als privater Entwurf erstellt …":"Vorschau mit echten Layoutelementen · Live-Zahlen sind Beispieldaten · keine Veröffentlichung.";
 $$('[data-r59-create]',host).forEach(button=>button.onclick=()=>createR59GalleryDraft(button.dataset.r59Create));
 $$('[data-r60-preview]',host).forEach(button=>button.onclick=()=>openR60Preview(button.dataset.r60Preview,button));
 renderR62PersonalGallery();
}
/* R62: compact existing personal-template management inside the starter gallery. */
function renderR62PersonalGallery(){
 const listHost=$("#wsR62PersonalCards"),meta=$("#wsR62PersonalStatus"),search=$("#wsR62PersonalSearch");if(!listHost)return;
 const all=customDesigns(),query=r62GalleryQuery.trim().toLocaleLowerCase("de-DE");
 const list=all.filter(item=>`${item.name||""} ${def(item.widgetType)?.label||item.widgetType||""}`.toLocaleLowerCase("de-DE").includes(query));
 if(search&&search.value!==r62GalleryQuery)search.value=r62GalleryQuery;
 if(meta)meta.textContent=`${list.length} von ${all.length} eigenen Vorlagen · lokal gespeichert${state.studioPreferencesLoaded?" · Cloud-Sync aktiv":" · Cloud-Sync offen"}`;
 listHost.innerHTML=list.length?list.map(item=>{
  const cw=Math.round(Number(item.design?.canvas?.width)||600),ch=Math.round(Number(item.design?.canvas?.height)||120);
  const info=state.registryMap[String(item.widgetType)];const available=Boolean(info&&info.available!==false);
  return `<article class="ws-r62-personal-card"><span class="ws-r62-personal-symbol" aria-hidden="true">▣</span><span class="ws-r62-personal-label"><strong>${esc(item.name||"Eigene Vorlage")}</strong><small>${esc(info?.label||item.widgetType)} · ${cw} × ${ch}${available?"":" · Nicht verfügbar"}</small></span><div class="ws-r62-personal-actions"><button type="button" data-r62-open="${esc(item.id)}" ${available?"":"disabled"}>VERWENDEN</button><button type="button" data-r62-rename="${esc(item.id)}" aria-label="Vorlage ${esc(item.name)} umbenennen">UMBENENNEN</button><button type="button" data-r62-delete="${esc(item.id)}" aria-label="Vorlage ${esc(item.name)} entfernen">ENTFERNEN</button></div></article>`
 }).join(""):`<p class="ws-r62-personal-empty">${all.length?"Keine passenden Vorlagen. Suche zurücksetzen.":"Noch keine eigenen Vorlagen. Wähle oben eine Startvorlage und speichere deinen Look."}</p>`;
 $$('[data-r62-open]',listHost).forEach(btn=>btn.onclick=()=>{
  const item=customDesigns().find(x=>String(x.id)===btn.dataset.r62Open);if(!item)return;
  const reg=state.registryMap[item.widgetType];if(!reg||reg.available===false){message("Dieser Widget-Typ ist für dein Konto derzeit nicht verfügbar.","warn");return;}
  state.selectedType=item.widgetType;state.platformFilter=providerForDef(reg);state.selectedTemplate=`personal:${item.id}`;renderCreate();
  requestAnimationFrame(()=>{const section=$("#wsPersonalTemplateArea")||$("#wsCreateSummary");section?.scrollIntoView({behavior:"smooth",block:"center"});$("#wsCreateWidget")?.focus({preventScroll:true})});
  message(`„${item.name}“ ist als Ausgangspunkt ausgewählt. Mit „IM STUDIO WEITER“ erstellst du einen privaten Entwurf.`,"notice");
 });
 $$('[data-r62-rename]',listHost).forEach(btn=>btn.onclick=()=>renameR62PersonalDesign(btn.dataset.r62Rename));
 $$('[data-r62-delete]',listHost).forEach(btn=>btn.onclick=()=>deletePersonalDesign(btn.dataset.r62Delete));
}
async function renameR62PersonalDesign(id){
 const list=customDesigns(),item=list.find(x=>String(x.id)===String(id));if(!item||!R62Library)return;
 const entered=window.prompt("Neuer Name für deine Vorlage:",item.name||"Meine Vorlage");if(entered===null)return;
 let next;try{next=R62Library.rename(list,String(id),entered,new Date().toISOString())}catch(e){message(e.message,"warn");return}
 if(!writeCreatorList(CUSTOM_DESIGN_KEY,next)){message("Vorlage konnte nicht umbenannt werden.","danger");return}
 scheduleStudioPreferencesSync();renderR62PersonalGallery();if(state.view==="create")renderCreate();if(state.view==="editor")renderWidgetQuickDesign();message("Vorlage umbenannt. Bestehende Widgets bleiben unverändert.","success");
}
function prepareR60StarterConfig(base,recipe){
 if(!base?.canvas||!Array.isArray(base.elements)||!recipe)throw new Error("Die Vorlagendaten sind unvollständig.");
 const previousConfig=state.config,previousWidget=state.widget;
 try{
  state.config=clone(base);state.widget={widget_type:recipe.type};
  state.config.canvas.width=recipe.width;state.config.canvas.height=recipe.height;
  if(recipe.platform==="obs")state.config.canvas.background="transparent";
  applyWidgetLayoutPreset(recipe.layout,false);
  if(recipe.platform==="obs")state.config.canvas.background="transparent";
  if(Number(state.config.canvas.width)!==recipe.width||Number(state.config.canvas.height)!==recipe.height)throw new Error(`Die Layoutgröße weicht von ${recipe.width} × ${recipe.height} ab. Bitte den Entwurf prüfen.`);
  if(!state.config.elements.length)throw new Error("Die Vorlage enthält keine bearbeitbaren Elemente.");
  return clone(state.config);
 }finally{state.config=previousConfig;state.widget=previousWidget}
}
function r60PreviewSample(){return {current:720,goal:1000,remaining:280,percent:72,timer:"12:34",avatar:"",actorAvatar:"",actor:"Community",displayName:"CFS ZOCKT",status:"DEMO",profileFollowers:720,profileLikes:1200,chatMessages:[]}}
function fitR60Preview(){
 const viewport=$("#wsR60PreviewViewport"),slot=$("#wsR60PreviewSlot"),stage=$("#wsR60PreviewStage"),config=r60PreviewConfig;
 if(!viewport||!slot||!stage||!config||$("#wsR60PreviewModal")?.hidden)return;
 const w=Number(config.canvas.width),h=Number(config.canvas.height);
 const scale=Math.min(1,Math.max(.02,(viewport.clientWidth-28)/w),Math.max(.02,(viewport.clientHeight-28)/h));
 slot.style.width=Math.max(1,w*scale)+"px";slot.style.height=Math.max(1,h*scale)+"px";
 stage.style.width=w+"px";stage.style.height=h+"px";stage.style.transform=`scale(${scale})`;
 stage.style.background=config.canvas.background||"transparent";
 stage.innerHTML=CFSWidgetRenderer.renderElements(config,r60PreviewSample(),{prefix:"ws-render",animate:false});
 const meta=$("#wsR60PreviewMeta");if(meta)meta.textContent=`${w} × ${h} Pixel · ${Math.round(scale*100)} % Ansicht · ${config.canvas.background==="transparent"?"Transparenter Hintergrund":"Hintergrund enthalten"}`;
}
function closeR60Preview(){++r60PreviewToken;r60PreviewBusy=false;r60PreviewConfig=null;r60PreviewRecipe=null;r61OriginalConfig=null;const modal=$("#wsR60PreviewModal");if(modal)modal.hidden=true;const stage=$("#wsR60PreviewStage");if(stage)stage.replaceChildren();const returnFocus=$("#wsR60PreviewReturnFocus");const trigger=returnFocus?.value?document.querySelector(`[data-r60-preview="${returnFocus.value}"]`):null;if(trigger&&!trigger.disabled)trigger.focus()}
async function openR60Preview(id){
 if(r60PreviewBusy||r59GalleryBusy)return;
 const recipe=R59Gallery?.resolve(id,state.registry);if(!recipe){message("Diese Vorlage ist für dein Konto nicht verfügbar.","warn");return}
 const modal=$("#wsR60PreviewModal"),status=$("#wsR60PreviewStatus"),create=$("#wsR60PreviewCreate");if(!modal)return;
 const token=++r60PreviewToken;r60PreviewBusy=true;r60PreviewRecipe=recipe;r60PreviewConfig=null;r61OriginalConfig=null;r61UpdateControls(false);const nameInput=$("#wsR61PreviewName"),paletteInput=$("#wsR61PreviewPalette");if(nameInput)nameInput.value=recipe.label;if(paletteInput)paletteInput.value="original";
 const focus=$("#wsR60PreviewReturnFocus");if(focus)focus.value=id;
 $("#wsR60PreviewTitle").textContent=recipe.label;modal.hidden=false;
 if(status)status.textContent="Original-Konfiguration wird ohne Speichern geladen …";
 if(create)create.disabled=true;
 $("#wsR60PreviewMeta").textContent=`${recipe.width} × ${recipe.height} Pixel · Vorschau wird geladen`;
 $("#wsR60PreviewStage").replaceChildren();$("#wsR60PreviewClose")?.focus();
 try{
  const data=await api(`/api/creator/widget-studio/starter-preview?type=${encodeURIComponent(recipe.type)}`);
  if(token!==r60PreviewToken)return;
  if(!data?.config||data.widget_type!==recipe.type)throw new Error("Die Vorschaukonfiguration passt nicht zur Vorlage.");
  const config=prepareR60StarterConfig(data.config,recipe);
  if(token!==r60PreviewToken)return;
  r61OriginalConfig=clone(config);r60PreviewConfig=config;r61UpdateControls(true);
  requestAnimationFrame(()=>{if(token===r60PreviewToken)fitR60Preview()});
  if(status)status.textContent=recipe.platform==="obs"?"Echte Vorlage · Transparenz im Schachbrett sichtbar · Farbwelt wählbar":"Echte Vorlage mit DEMO-Werten · Live-Daten erst nach der Verbindung";
  if(create)create.disabled=false;
 }catch(error){if(token===r60PreviewToken&&status)status.textContent=`Vorschau nicht verfügbar: ${error?.message||"Unbekannter Fehler"}. Es wurde nichts erstellt.`}
 finally{if(token===r60PreviewToken)r60PreviewBusy=false}
}
async function createR59GalleryDraft(id,options={}){
 if(r59GalleryBusy||!R59Gallery)return;
 const recipe=R59Gallery.resolve(id,state.registry);
 if(!recipe){message("Diese Vorlage ist für dein Konto nicht verfügbar.","warn");return}
 r59GalleryBusy=true;renderR59Gallery();
 try{
  const requestedName=options.previewConfig?R61Customizer.cleanName(options.name,recipe.label):recipe.label;
  const data=await api("/api/creator/widget-studio/widgets",{method:"POST",body:JSON.stringify({widget_type:recipe.type,template_key:recipe.template,name:requestedName})});
  const created=data?.widget;if(!created?.id)throw new Error("Der Server hat keinen gültigen Widget-Entwurf geliefert.");
  state.widgets.unshift(created);state.tiktok=data.tiktok||state.tiktok;state.live=data.live||state.live;
  if(data.registry){state.registry=data.registry;state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]))}
  touchRecentWidget(created.id);
  await openEditor(created.id,{newWidget:true});
  if(String(state.widget?.id)!==String(created.id)||!state.config)throw new Error("Der neue Entwurf konnte nicht geöffnet werden.");
  // Use the exact preview configuration for personalized drafts; default cards use the existing recipe pipeline.
  state.config=prepareR60StarterConfig(state.config,recipe);
  if(options.previewConfig)state.config=clone(options.previewConfig);
  if(Number(state.config.canvas?.width)!==recipe.width||Number(state.config.canvas?.height)!==recipe.height||state.config.widgetType!==recipe.type)throw new Error("Der personalisierte Entwurf passt nicht zur gewählten Vorlage.");
  if(options.previewConfig){const nameField=$("#wsWidgetName");if(nameField)nameField.value=requestedName;}
  commitChange();
  if(!await saveDraft())throw new Error("Der Entwurf wurde noch nicht vollständig gespeichert. Bitte im Editor erneut speichern.");
  if(Number(state.config.canvas?.width)!==recipe.width||Number(state.config.canvas?.height)!==recipe.height)throw new Error("Die gespeicherte Größe stimmt nicht mit der Vorlage überein.");
  if(options.previewConfig&&!R61Customizer.matchesPreview(options.previewConfig,state.config))throw new Error("Die gespeicherte Farbwelt oder Ebene weicht von der Vorschau ab. Bitte den Entwurf erneut prüfen.");
  state.editorBaseline=clone(state.config);renderEditor();
  message(`„${recipe.label}“ ist als privater, bearbeitbarer Entwurf gespeichert. Prüfe das Ergebnis vor der OBS-Veröffentlichung.`,"success");
 }catch(error){message(error?.message||"Die Vorlage konnte nicht erstellt werden.","danger")}
 finally{r59GalleryBusy=false;renderR59Gallery()}
}
const templates=[
 {key:"cfs-standard",name:"CFS Standard",desc:"Klar, modern und direkt im Look der cfs_zockt Creator Suite.",accent:"#148cff",bg:"#071321",size:"620 × 132",tag:"EMPFOHLEN",tone:"standard",meta:"Clean · Brand"},
 {key:"minimal",name:"Minimal",desc:"Zurückhaltend und elegant. Ideal, wenn dein Gameplay im Mittelpunkt bleibt.",accent:"#f4f8ff",bg:"#030711",size:"600 × 96",tag:"CLEAN",tone:"minimal",meta:"Leicht · Neutral"},
 {key:"neon",name:"Neon",desc:"Leuchtender Gaming-Look mit stärkerer Präsenz und echtem Glow.",accent:"#27d0ff",bg:"#06111b",size:"620 × 132",tag:"GAMING",tone:"neon",meta:"Glow · Strong"},
 {key:"glass",name:"Glass",desc:"Transparenter Glass-Look mit Profilbild für moderne Stream-Szenen.",accent:"#27d0ff",bg:"#10283a",size:"610 × 132",tag:"MODERN",tone:"glass",meta:"Glass · Avatar"},
 {key:"compact",name:"Compact",desc:"Kompakt und platzsparend für Ecken, Sidebars oder Facecam-Bereiche.",accent:"#5aaeff",bg:"#06111f",size:"430 × 92",tag:"COMPACT",tone:"compact",meta:"Small · Flexible"},
 {key:"wide",name:"Wide",desc:"Breites Widget für den unteren Bildschirmrand und horizontale Szenen.",accent:"#20d4e6",bg:"#06111f",size:"800 × 112",tag:"WIDE",tone:"wide",meta:"Horizontal · Bold"},
 {key:"blank",name:"Leer starten",desc:"Kein Preset. Du entscheidest selbst über Aufbau, Elemente und Farben.",accent:"#148cff",bg:"transparent",size:"600 × 120",tag:"CUSTOM",tone:"blank",meta:"Freies Design"}
];
const platformMeta={
 tiktok:{key:"tiktok",label:"TikTok LIVE",badge:"TIKTOK",description:"Nur TikTok Profil- und LIVE-Daten"},
 twitch:{key:"twitch",label:"Twitch",badge:"TWITCH",description:"Nur Twitch EventSub-, Chat-, Sub- und Cheer-Daten"},
 obs:{key:"obs",label:"Allgemein",badge:"ALLGEMEIN",description:"Plattformneutrale manuelle Widgets und freie Overlays"}
};
function providerForDef(d){const explicit=String(d?.provider||d?.platform||"").toLowerCase();if(["tiktok","twitch","obs"].includes(explicit))return explicit;return d?.source_kind==="static"||d?.source_kind==="manual"?"obs":"tiktok"}
function areasForDef(d){return [providerForDef(d)]}
function isDefInArea(d,area){return providerForDef(d)===String(area||"")}
function platformForDef(d){return providerForDef(d)}
function currentPlatform(){return platformMeta[state.platformFilter]||platformMeta.tiktok}
function platformAvailable(area){return area==="obs"||state.registry.some(d=>providerForDef(d)===area)}
function defaultTemplateForDef(d){return d?.key==="obs_overlay"?"blank":"cfs-standard"}
const quickStartFamilies={goal:"goals",counter:"counter",timer:"timer",chat:"chat",camera:"camera"};
function quickStartCandidates(kind){
 const area=state.platformFilter;
 if(area==="tiktok"){if(kind==="goal")return["follower_goal","live_like_goal","gift_goal"];if(kind==="counter")return["follower_counter","live_like_counter","viewer_counter"];if(kind==="timer")return["live_timer"];if(kind==="chat")return["chat_overlay"]}
 if(area==="twitch"){if(kind==="timer")return["twitch_live_timer"];if(kind==="chat")return["twitch_chat_overlay"];if(kind==="counter")return["twitch_latest_follower"];if(kind==="goal")return[]}
  if(area==="obs"){if(kind==="goal")return["manual_goal"];if(kind==="counter")return["manual_counter"];if(kind==="timer")return["stream_timer"];if(kind==="camera")return["camera_frame","camera_frame_square"]}
 return[];
}
function quickStartDef(kind){
 const candidates=quickStartCandidates(kind).map(key=>state.registryMap[key]).filter(d=>d&&isDefInArea(d,state.platformFilter));
 return candidates.find(d=>d.available!==false)||candidates[0]||null;
}
function quickStartMeta(kind,d){
 if(!d)return"Für diesen Bereich nicht verfügbar";
 if(d.available===false)return `${d.label} · ${String(d.minimum_plan||"Creator").toUpperCase()} Plan nötig`;
 if(kind==="camera")return `${d.label} · transparentes Overlay`;
 if(kind==="chat")return `${d.label} · Datenquelle ${platformMeta[providerForDef(d)]?.label||providerForDef(d)}`;
 if(d.source_kind==="manual")return `${d.label} · ohne Plattformdaten`;
 return `${d.label} · ${d.source||"direkt nutzbar"}`;
}
function renderQuickStart30(){
 $$('[data-quick-create]').forEach(button=>{
  const kind=button.dataset.quickCreate;
  // Kamera is a guided OBS draft route, not a one-click write or live action.
  // Keep the real href as progressive enhancement when scripting is unavailable.
  if(kind==='camera' && button.tagName==='A') return;
  const d=quickStartDef(kind),meta=button.querySelector('[data-quick-start-meta]'),end=button.querySelector('em');
  if(meta)meta.textContent=quickStartMeta(kind,d);
  button.disabled=!d||d.available===false;
  button.title=!d?'Für diesen Stream-Bereich nicht verfügbar':d.available===false?`${d.label}: ${String(d.minimum_plan||'Creator').toUpperCase()} Plan benötigt`:'Direkt mit dem empfohlenen Ausgangspunkt starten';
  if(end)end.textContent=d?.available===false?`${String(d.minimum_plan||'Creator').toUpperCase()} PLAN`:'STARTEN →';
 });
}
function quickStartRecipe(kind,d){if(kind==="goal")return"goal_clear";if(kind==="counter")return"counter_clean";if(kind==="timer")return d?.mode==="timer"?"timer_live":"timer_clean";if(kind==="chat")return"chat_balanced";if(kind==="camera")return"camera_soft";return""}
async function createQuickStart(kind){
 if(kind==='camera'){
  // The camera frame is provider-free: guide the user through a private draft.
  // Do not POST, save or publish until the user confirms the normal form.
  state.platformFilter='obs';
  const selected=quickStartDef('camera');
  state.typeFilter='camera';state.typeQuery='';
  if(selected&&selected.available!==false){
   state.selectedType=selected.key;state.selectedTemplate=defaultTemplateForDef(selected);
   showView('create');
   message('Kamera-Rahmen ausgewählt. Prüfe die Vorlage und erstelle dann bewusst deinen privaten Entwurf. Keine automatische Veröffentlichung.','success');
  }else{
   showView('create');
   message('Kamera-Vorlage für dein Konto derzeit nicht verfügbar. Die übrigen OBS-Entwürfe bleiben nutzbar.','warn');
  }
  requestAnimationFrame(()=>focusStudioWorkspace('create'));
  return;
 }
 const d=quickStartDef(kind);if(!d){message('Für diesen Stream-Bereich gibt es keinen passenden Schnellstart.','warn');return}if(d.available===false){message(`${d.label} benötigt den ${String(d.minimum_plan||'creator').toUpperCase()} Plan.`,'warn');return}
 state.selectedType=d.key;state.selectedTemplate=defaultTemplateForDef(d);state.typeFilter=quickStartFamilies[kind]||'recommended';state.typeQuery='';
 await createWidget({quickStartKind:kind});
}
const recommendedTypeKeys=new Set(["chat_overlay","follower_goal","follower_counter","manual_counter","wins_counter","deaths_counter","stream_timer","manual_goal","live_like_goal","live_like_counter","live_timer","viewer_counter","gift_alert","follow_alert","latest_follower","latest_gift","latest_share"]);
function typeMatchesFilter(d,filter=state.typeFilter){
 if(filter==="all")return true;
 if(filter==="recommended")return recommendedTypeKeys.has(d.key);
 if(filter==="timer")return d.mode==="timer"||d.mode==="manual_timer";
 if(filter==="live")return d.source_kind==="live_bridge"||d.mode==="alert"||d.mode==="latest"||d.mode==="goal_alert"||d.mode==="chat";
 if(filter==="chat")return d.mode==="chat"||d.category==="chat";
 if(filter==="counter")return d.mode==="counter"||d.mode==="manual_counter";
 if(filter==="manual")return d.source_kind==="manual";
 if(filter==="manual_counter_only")return d.source_kind==="manual"&&d.mode==="manual_counter";
 if(filter==="manual_timer_only")return d.source_kind==="manual"&&d.mode==="manual_timer";
 if(filter==="manual_goal_only")return d.source_kind==="manual"&&d.mode==="goal";
 if(filter==="goals")return d.mode==="goal"||d.mode==="goal_alert";
 if(filter==="alerts")return d.mode==="alert"||d.mode==="goal_alert";
 if(filter==="latest")return d.mode==="latest";
 if(filter==="latest_follow")return d.mode==="latest"&&d.event_type==="follow";
 if(filter==="latest_gift")return d.mode==="latest"&&d.event_type==="gift";
 if(filter==="latest_share")return d.mode==="latest"&&d.event_type==="share";
 if(filter==="overlay")return d.source_kind==="static";
 if(filter==="camera")return d.source_kind==="static"&&d.library_group==="camera";
 if(filter==="scene")return d.source_kind==="static"&&d.library_group==="scene";
 if(filter==="branding")return d.source_kind==="static"&&d.library_group==="branding";
 return d.category===filter;
}
function typeMatchesQuery(d){const q=String(state.typeQuery||"").trim().toLowerCase();if(!q)return true;return `${d.label||""} ${d.short_label||""} ${d.description||""} ${d.source||""} ${d.library_group||""} ${d.static_kind||""} ${d.static_format||""} ${modeLabel(d)} ${metricLabel(d.metric)}`.toLowerCase().includes(q)}
// ===== Widget-Typen & wiederverwendbare Bausteine =====
const typeLibraryGroups=[
 {key:"camera",label:"Kamera",desc:"Transparente Facecam-Rahmen in mehreren Formaten."},
 {key:"scene",label:"Szenen & Frames",desc:"Szenenrahmen sowie Start-, Pause- und Endscreens."},
 {key:"branding",label:"Branding & Infos",desc:"Nameplates, Social Bars, Header und Sidebars."},
 {key:"goals",label:"Goals",desc:"Ziele für Community, Profil und LIVE."},
 {key:"counter",label:"Counter & Timer",desc:"Zähler und Timer für Stream und Gameplay."},
 {key:"alerts",label:"Alerts & Events",desc:"Follow-, Gift-, Share- und Ziel-Events."},
 {key:"chat",label:"Chat",desc:"TikTok LIVE Chat als gestaltbares Overlay."},
 {key:"general",label:"Freie Overlays",desc:"Freies Canvas ohne feste Datenquelle."}
];
function typeLibraryGroupKey(d){if(d.library_group)return d.library_group;if(d.mode==="chat")return"chat";if(d.mode==="alert"||d.mode==="latest"||d.mode==="goal_alert")return"alerts";if(d.mode==="goal")return"goals";if(d.mode==="counter"||d.mode==="manual_counter"||d.mode==="timer"||d.mode==="manual_timer")return"counter";return d.source_kind==="static"?"general":"counter"}
const contentBlockCategories=[
 {key:"identity",label:"Creator & Branding",desc:"Name, Username, Game und Stream-Titel.",items:[
  {key:"creator_badge",label:"Creator Badge",desc:"Name + Rolle als kompakte Creator-Karte.",icon:"ID",tags:"creator name rolle branding badge"},
  {key:"username_tag",label:"Username Tag",desc:"Kompakter @Name für Kamera oder Gameplay.",icon:"@",tags:"username social handle tag"},
  {key:"game_tag",label:"Game Tag",desc:"Zeigt schnell, welches Game gerade läuft.",icon:"G",tags:"game spiel gaming tag"},
  {key:"stream_title",label:"Stream-Titel",desc:"Titel + Unterzeile für deine aktuelle Session.",icon:"T",tags:"titel stream headline header"}
 ]},
 {key:"community",label:"Community & Stream",desc:"Informationen, Ziele und Social-Hinweise.",items:[
  {key:"social_row",label:"Social-Leiste",desc:"TikTok, Discord und Community in einer Zeile.",icon:"S",tags:"social tiktok discord community leiste"},
  {key:"info_card",label:"Info-Karte",desc:"Kleine Karte für Game, Modus oder Stream-Info.",icon:"i",tags:"info karte game modus stream"},
  {key:"challenge_box",label:"Challenge-Box",desc:"Challenge, Fortschritt oder Tagesziel hervorheben.",icon:"★",tags:"challenge ziel tagesziel fortschritt"},
  {key:"live_status",label:"LIVE Status",desc:"Kompakter LIVE-/REC-/ONLINE-Hinweis.",icon:"●",tags:"live status online rec chip"}
 ]},
 {key:"partner",label:"Partner & Hinweise",desc:"Neutrale Flächen für eigene Partner oder Hinweise.",items:[
  {key:"partner_field",label:"Partner-Feld",desc:"Logo-Platz + eigener Partner-/Sponsorname.",icon:"P",tags:"partner sponsor logo feld"},
  {key:"promo_callout",label:"Hinweis-Box",desc:"Callout für Aktion, Code oder wichtige Info.",icon:"!",tags:"promo hinweis code aktion callout"}
 ]},
 {key:"decor",label:"Dekoration",desc:"Kleine Bausteine zum Abrunden des Layouts.",items:[
  {key:"accent_divider",label:"Akzent-Linie",desc:"Zweifarbiger Trenner für Header und Bereiche.",icon:"—",tags:"linie divider trenner akzent"},
  {key:"corner_marks",label:"Corner Marks",desc:"Vier dezente Eck-Akzente um einen Bereich.",icon:"⌜",tags:"corner ecken rahmen dekoration"}
 ]}
];
function contentBlockByKey(key){for(const cat of contentBlockCategories){const item=cat.items.find(entry=>entry.key===key);if(item)return {...item,category:cat.key,categoryLabel:cat.label}}return null}
function contentBlockCount(){return contentBlockCategories.reduce((sum,cat)=>sum+cat.items.length,0)}
const contentBlockMinimums={creator_badge:[260,82],username_tag:[160,54],game_tag:[220,72],stream_title:[300,90],social_row:[360,64],info_card:[260,110],challenge_box:[280,104],live_status:[160,48],partner_field:[320,96],promo_callout:[280,86],accent_divider:[180,24],corner_marks:[220,90]};
function contentBlockFits(key){const min=contentBlockMinimums[key]||[120,60],cw=Number(state.config?.canvas?.width||0),ch=Number(state.config?.canvas?.height||0);return cw>=min[0]&&ch>=min[1]}
function contentBlockMatches(item,category=state.contentBlockCategory,query=state.contentBlockQuery){if(category&&category!=="all"&&item.category!==category)return false;const q=String(query||"").trim().toLowerCase();if(!q)return true;return `${item.label} ${item.desc} ${item.tags||""} ${item.categoryLabel||""}`.toLowerCase().includes(q)}
function typeLibraryHtml(items){const groups=new Map();items.forEach(d=>{const key=typeLibraryGroupKey(d);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d)});return typeLibraryGroups.filter(g=>groups.has(g.key)).map(g=>`<section class="ws-type-group" data-type-group="${g.key}"><div class="ws-type-group-head"><div><span>${esc(g.label)}</span><small>${esc(g.desc)}</small></div><b>${groups.get(g.key).length}</b></div><div class="ws-type-group-grid">${groups.get(g.key).map(typeCard).join("")}</div></section>`).join("")}
function contentBlockCard(item){const fits=contentBlockFits(item.key),min=contentBlockMinimums[item.key]||[120,60];return `<button type="button" class="ws-content-block-card${fits?"":" is-disabled"}" data-content-block="${esc(item.key)}" data-content-block-category="${esc(item.category)}" ${fits?"":`disabled title="Benötigt mindestens ${min[0]} × ${min[1]} Canvas."`}><span class="ws-content-block-preview ws-content-block-preview-${esc(item.key)}"><i>${esc(item.icon||"+")}</i><b></b><em></em></span><span><strong>${esc(item.label)}</strong><small>${esc(item.desc)}${fits?"":` · Mind. ${min[0]} × ${min[1]}`}</small></span><b>${fits?"+ EINFÜGEN":"CANVAS ZU KLEIN"}</b></button>`}
function renderContentBlocks(){const host=$("#wsContentBlockLibrary");if(!host)return;const withMeta=contentBlockCategories.flatMap(cat=>cat.items.map(item=>({...item,category:cat.key,categoryLabel:cat.label})));const filtered=withMeta.filter(item=>contentBlockMatches(item));host.innerHTML=contentBlockCategories.map(cat=>{const items=filtered.filter(item=>item.category===cat.key);if(!items.length)return"";return `<section class="ws-content-block-group"><div class="ws-content-block-group-head"><div><span>${esc(cat.label)}</span><small>${esc(cat.desc)}</small></div><b>${items.length}</b></div><div class="ws-content-block-grid">${items.map(contentBlockCard).join("")}</div></section>`}).join("")||'<div class="ws-content-block-empty"><span>◇</span><strong>Keine Bausteine gefunden</strong><small>Ändere Suche oder Kategorie.</small></div>';$$('[data-content-block]',host).forEach(button=>button.onclick=()=>addContentBlock(button.dataset.contentBlock));$$('[data-content-block-filter]').forEach(button=>button.classList.toggle("active",button.dataset.contentBlockFilter===state.contentBlockCategory));const counter=$("#wsContentBlockCount");if(counter)counter.textContent=`${filtered.length} / ${contentBlockCount()} Bausteine`}
function openContentBlocks(){state.contentBlockQuery="";state.contentBlockCategory="all";const search=$("#wsContentBlockSearch");if(search)search.value="";showModal("#wsContentBlocksModal","#wsContentBlockSearch");renderContentBlocks()}
function closeContentBlocks(){hideModal("#wsContentBlocksModal")}

const fontOptions=[["Inter","Inter"],["system-ui","System UI"],["Segoe UI","Segoe UI"],["Arial","Arial"],["Helvetica","Helvetica"],["Verdana","Verdana"],["Trebuchet MS","Trebuchet"],["Tahoma","Tahoma"],["Georgia","Georgia"],["Times New Roman","Times New Roman"],["Palatino Linotype","Palatino"],["Courier New","Courier New"],["Lucida Console","Lucida Console"],["Impact","Impact"],["Arial Black","Arial Black"],["Gill Sans","Gill Sans"]];
const CUSTOM_PALETTE_KEY="cfs_ws_custom_palettes_v1";
const CUSTOM_DESIGN_KEY="cfs_ws_custom_designs_v1";
const DELETED_CUSTOM_DESIGN_KEY="cfs_ws_custom_design_deletions_v1";
const WIDGET_FAVORITES_KEY="cfs_ws_widget_favorites_v1";
const WIDGET_RECENTS_KEY="cfs_ws_widget_recents_v1";
const BRAND_PROFILE_KEY="cfs_ws_brand_profile_v1";
const MAX_CUSTOM_PALETTES=24;
const MAX_CUSTOM_DESIGNS=16;
const MAX_RECENT_WIDGETS=12;
const DEFAULT_BRAND_PROFILE={creatorName:"",primary:"#148cff",secondary:"#20d4e6",text:"#f4f8ff",font:"Inter",logoAssetId:""};
function sanitizeBrandProfile(source={}){const allowedFonts=new Set(fontOptions.map(([value])=>value)),fallbackName=String(state.me?.account?.display_name||state.me?.display_name||state.me?.user?.username||"").slice(0,60);return{creatorName:String(source.creatorName||fallbackName||"").replace(/[<>]/g,"").slice(0,60),primary:normalizeHex(source.primary,DEFAULT_BRAND_PROFILE.primary),secondary:normalizeHex(source.secondary,DEFAULT_BRAND_PROFILE.secondary),text:normalizeHex(source.text,DEFAULT_BRAND_PROFILE.text),font:allowedFonts.has(source.font)?source.font:DEFAULT_BRAND_PROFILE.font,logoAssetId:String(source.logoAssetId||"").slice(0,120)}}
function currentBrandProfile(){return sanitizeBrandProfile(state.brandProfile||readCreatorObject(BRAND_PROFILE_KEY)||DEFAULT_BRAND_PROFILE)}
function brandImageAssets(){return (state.assets||[]).filter(asset=>asset.media_type==="image").slice().sort((a,b)=>{const ac=/logo|brand/i.test(`${a.name||""} ${a.category||""} ${a.auto_category||""}`)?0:1,bc=/logo|brand/i.test(`${b.name||""} ${b.category||""} ${b.auto_category||""}`)?0:1;return ac-bc||String(a.name||"").localeCompare(String(b.name||""),"de")})}
function readBrandForm(){const primary=normalizeHex($("#wsBrandPrimaryHex")?.value,$("#wsBrandPrimary")?.value||DEFAULT_BRAND_PROFILE.primary),secondary=normalizeHex($("#wsBrandSecondaryHex")?.value,$("#wsBrandSecondary")?.value||DEFAULT_BRAND_PROFILE.secondary),text=normalizeHex($("#wsBrandTextHex")?.value,$("#wsBrandText")?.value||DEFAULT_BRAND_PROFILE.text);return sanitizeBrandProfile({creatorName:$("#wsBrandCreatorName")?.value||"",primary,secondary,text,font:$("#wsBrandFont")?.value||"Inter",logoAssetId:$("#wsBrandLogo")?.value||""})}
function renderBrandPreview(profile=currentBrandProfile()){const preview=$("#wsBrandPreview");if(!preview)return;preview.style.setProperty("--brand-primary",profile.primary);preview.style.setProperty("--brand-secondary",profile.secondary);preview.style.setProperty("--brand-text",profile.text);preview.style.fontFamily=profile.font;const initials=(profile.creatorName||"CZ").trim().split(/\s+/).map(v=>v[0]||"").join("").slice(0,3).toUpperCase()||"CZ";preview.innerHTML=`<span>${esc(initials)}</span><strong>${esc(profile.creatorName||"DEIN LOOK")}</strong><small>${esc(profile.font)} · Creator Brand</small>`}
function renderBrandModal(){const p=currentBrandProfile(),name=$("#wsBrandCreatorName"),font=$("#wsBrandFont"),logo=$("#wsBrandLogo");if(name)name.value=p.creatorName;if(font){font.innerHTML=fontOptions.map(([value,label])=>`<option value="${esc(value)}" ${value===p.font?"selected":""}>${esc(label)}</option>`).join("")}for(const [colorId,hexId,value] of [["#wsBrandPrimary","#wsBrandPrimaryHex",p.primary],["#wsBrandSecondary","#wsBrandSecondaryHex",p.secondary],["#wsBrandText","#wsBrandTextHex",p.text]]){const color=$(colorId),hex=$(hexId);if(color)color.value=value;if(hex)hex.value=value.toUpperCase()}if(logo){const assets=brandImageAssets();logo.innerHTML=`<option value="">Kein Logo festgelegt</option>`+assets.map(asset=>`<option value="${esc(asset.id)}" ${String(asset.id)===p.logoAssetId?"selected":""}>${esc(asset.name||asset.original_name||"Bild")} · ${esc(assetCategoryLabel(asset.category||asset.auto_category))}</option>`).join("")}const apply=$("#wsBrandApplyButton");if(apply){apply.disabled=!(state.view==="editor"&&state.config);apply.textContent=apply.disabled?"IM EDITOR AUF WIDGET ANWENDEN":"SPEICHERN & AUF WIDGET ANWENDEN"}renderBrandPreview(p)}
async function openBrandProfile(){if(!state.assets.length)await loadAssets({silent:true});renderBrandModal();showModal("#wsBrandModal","#wsBrandCreatorName")}
function closeBrandProfile(){hideModal("#wsBrandModal")}
function saveBrandProfileFromForm({apply=false}={}){const profile=readBrandForm();state.brandProfile=profile;writeCreatorObject(BRAND_PROFILE_KEY,profile);scheduleStudioPreferencesSync();renderBrandPreview(profile);if(apply&&state.view==="editor"&&state.config){applyBrandProfileToWidget(profile);closeBrandProfile();message("Markenlook gespeichert und auf das Widget angewendet.","success");return}message("Markenlook gespeichert. Du kannst ihn jetzt in deinen Widgets verwenden.","success")}
function applyBrandProfileToWidget(profile=currentBrandProfile()){if(!state.config)return;const p=sanitizeBrandProfile(profile),palette={accent:p.primary,second:p.secondary,text:p.text};(state.config.elements||[]).forEach(e=>{if(isLayoutDecoration(e)){if(e.type==="shape"){e.style=e.style||{};if(e.style.backgroundColor!=="transparent")e.style.backgroundColor=p.primary;e.style.borderColor=p.primary;e.style.glowColor=p.primary}return}setPaletteOnElement(e,palette);if(["text","counter","chat"].includes(e.type)){e.style=e.style||{};e.style.fontFamily=p.font}if(e.type==="text"&&p.creatorName&&!String(e.data?.text||"").includes("{{")&&/brand|creator|creator_name|streamer/i.test(`${e.id||""} ${e.name||""}`)){e.data=e.data||{};e.data.text=p.creatorName}});if(p.logoAssetId){const asset=state.assets.find(a=>String(a.id)===p.logoAssetId&&a.media_type==="image");const logoElement=(state.config.elements||[]).find(e=>e.type==="image"&&/logo|brand/i.test(`${e.id||""} ${e.name||""}`));if(asset&&logoElement){logoElement.data=logoElement.data||{};logoElement.data.binding="";logoElement.data.src=asset.url}}commitChange()}

const quickBindings=[["custom","Eigener Inhalt"],["{{current}}","Aktueller Wert"],["{{timer}}","Timer"],["{{target}}","Zielwert"],["{{percent}}%","Prozent"],["{{remaining}}","Rest bis Ziel"],["{{displayName}}","Creator Name"],["{{profileFollowers}}","Profil-Follower"],["{{profileLikes}}","Profil-Likes"],["{{status}}","Datenstatus"],["{{actor}}","Event User"],["{{gift}}","Gift Name"],["{{amount}}","Event Anzahl"],["{{event}}","Event Typ"]];
const clone=v=>JSON.parse(JSON.stringify(v));
const esc=v=>CFS.escape(v);const fmt=n=>Number(n||0).toLocaleString("de-DE");const fmtTimer=n=>CFSWidgetRenderer.formatTimer?CFSWidgetRenderer.formatTimer(n):String(Math.max(0,Math.floor(Number(n)||0)));
function message(text,type="notice"){const box=$("#wsMessage");if(!box)return;box.className=type==="danger"?"notice danger":type==="warn"?"notice warn":type==="success"?"notice success":"notice";box.textContent=text;box.hidden=false;clearTimeout(message.t);message.t=setTimeout(()=>box.hidden=true,4200)}
function modalFocusables(modal){return $$("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])",modal).filter(el=>!el.hidden&&el.offsetParent!==null)}
function showModal(modalOrSelector,focusSelector=null){const modal=typeof modalOrSelector==="string"?$(modalOrSelector):modalOrSelector;if(!modal)return null;modal._wsReturnFocus=document.activeElement;modal.hidden=false;requestAnimationFrame(()=>{const target=focusSelector?$(focusSelector,modal):modalFocusables(modal)[0];target?.focus?.()});return modal}
function hideModal(modalOrSelector){const modal=typeof modalOrSelector==="string"?$(modalOrSelector):modalOrSelector;if(!modal)return;modal.hidden=true;const back=modal._wsReturnFocus;modal._wsReturnFocus=null;if(back&&document.contains(back))requestAnimationFrame(()=>back.focus?.())}
function topOpenModal(){return $$(".ws-modal:not([hidden])").at(-1)||null}
function closeTopModal(){const modal=topOpenModal();if(!modal)return false;if(modal.id==="wsConfirmModal"){resolveConfirm(false);return true}const close=$("[data-action^='close-'],[data-confirm-cancel]",modal);if(close){close.click();return true}hideModal(modal);return true}
function handleModalKeyboard(e){const modal=topOpenModal();if(!modal)return false;if(e.key==="Escape"){e.preventDefault();closeTopModal();return true}const tag=e.target?.tagName,isField=["INPUT","TEXTAREA","SELECT"].includes(tag);if(modal.id==="wsStreamBoardModal"&&!isField){if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();confirmRemoveBoardItem();return true}const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(delta){const item=boardSelectedItem();if(item&&!item.locked){e.preventDefault();const layout=loadBoardLayout(),config=boardConfig(item.widgetId),step=e.shiftKey?10:(layout.snap?Math.max(8,Number(layout.gridSize)||24):1);item.x+=delta[0]*step;item.y+=delta[1]*step;if(config)clampBoardItem(item,config);boardMarkDirty();renderStreamBoard()}return true}}if(e.key!=="Tab")return true;const items=modalFocusables(modal);if(!items.length){e.preventDefault();return true}const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}return true}
function initializeModalAccessibility(){$$(".ws-modal").forEach(modal=>{modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");const close=$(".ws-modal-head button",modal);if(close&&!close.getAttribute("aria-label"))close.setAttribute("aria-label","Dialog schließen")})}
function resolveConfirm(value){const modal=$("#wsConfirmModal"),resolve=state.confirmResolve;state.confirmResolve=null;if(modal)hideModal(modal);if(resolve)resolve(!!value)}
function confirmAction({title="Aktion bestätigen",text="Möchtest du diese Aktion wirklich ausführen?",detail="",confirmText="BESTÄTIGEN",danger=true,kicker="SICHERHEIT"}={}){if(state.confirmResolve)resolveConfirm(false);const modal=$("#wsConfirmModal");if(!modal)return Promise.resolve(window.confirm(text));$("#wsConfirmKicker").textContent=kicker;$("#wsConfirmTitle").textContent=title;$("#wsConfirmText").textContent=text;const d=$("#wsConfirmDetail");d.textContent=detail||"";d.hidden=!detail;const accept=$("#wsConfirmAccept");accept.textContent=confirmText;accept.classList.toggle("danger",danger);return new Promise(resolve=>{state.confirmResolve=resolve;showModal(modal,"#wsConfirmAccept")})}
function resetDashboardFilters(){state.dashboardFilter="all";state.dashboardPlatformFilter="all";state.dashboardQuery="";state.dashboardSort="updated";renderDashboard();message("Widget-Filter zurückgesetzt.","success");requestAnimationFrame(()=>$("#wsWidgetSearch")?.focus())}
function resetAssetFilters(){state.assetTypeFilter="all";state.assetCategoryFilter="all";state.assetQuery="";renderAssetLibrary();message("Dateifilter zurückgesetzt.","success");requestAnimationFrame(()=>$("#wsAssetSearch")?.focus())}
async function api(url,options={}){const headers={...(options.headers||{})};if(options.body&&!headers["Content-Type"])headers["Content-Type"]="application/json";return CFS.json(url,{...options,headers})}
async function installWidgetInObs(){
 if(!state.widget?.id){message("Öffne zuerst ein Widget.","warn");return}
 const button=$('[data-action="install-obs"]');if(button){button.disabled=true;button.textContent="AN LAUNCHER ÜBERGEBEN …"}
 try{
  const queued=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(state.widget.id)}/install-obs`,{method:"POST",body:JSON.stringify({})});
  const actionId=queued?.action?.id;if(!actionId)throw new Error("OBS-Aktion wurde nicht bestätigt.");
  message(`OBS-Installation vorgemerkt${queued.action.scene_name?` · Szene ${queued.action.scene_name}`:""}.`,"notice");
  if(button)button.textContent="LAUNCHER VERARBEITET …";
  let last=null;
  for(let attempt=0;attempt<12;attempt+=1){
   await new Promise(resolve=>setTimeout(resolve,1000));
   const status=await api(`/api/creator/widget-studio/obs-actions/${encodeURIComponent(actionId)}`);last=status?.action||null;
   if(last?.status==="acked"){message("Widget wurde in OBS installiert.","success");if(button)button.textContent="IN OBS INSTALLIERT ✓";setTimeout(()=>{if(button){button.disabled=false;button.textContent="IN AKTUELLE OBS-SZENE EINFÜGEN"}},2200);return}
   if(["failed","expired"].includes(last?.status)){throw new Error(last.last_error||"OBS-Installation wurde nicht abgeschlossen.")}
  }
  message("OBS-Aktion ist noch unterwegs. Prüfe Launcher und OBS WebSocket und versuche es bei Bedarf erneut.","warn");
 }catch(error){message(`${error.message||"OBS-Installation fehlgeschlagen."} Launcher und OBS WebSocket prüfen und erneut versuchen.`,"danger")}
 finally{if(button&&button.textContent!=="IN OBS INSTALLIERT ✓"){button.disabled=false;button.textContent="IN AKTUELLE OBS-SZENE EINFÜGEN"}}
}
function formatBytes(value){const n=Math.max(0,Number(value)||0);if(n<1024)return`${n} B`;if(n<1024*1024)return`${(n/1024).toFixed(n<10240?1:0)} KB`;return`${(n/1024/1024).toFixed(1)} MB`}
function assetCategoryLabel(key){return state.assetCategories?.[key]||key||"Sonstiges"}
function assetIcon(asset){return asset.media_type==="audio"?"♪":asset.media_type==="video"?"▶":asset.has_alpha?"◇":"▧"}
function assetActionNeedsEditor(key){return ["add_image","set_background","add_overlay","alert_visual","alert_sound","add_video","video_background"].includes(key)}
function assetRecommendedAction(asset){
 const category=String(asset?.auto_category||asset?.category||"");
 if(category==="frame_overlay")return"add_overlay";
 if(category==="background")return"set_background";
 if(category==="alert_visual")return"alert_visual";
 if(category==="alert_sound"||asset?.media_type==="audio")return"alert_sound";
 if(category==="video_background")return"video_background";
 if(asset?.media_type==="video")return"add_video";
 return"add_image";
}
function assetStarterType(asset,action=assetRecommendedAction(asset)){return action==="alert_sound"||action==="alert_visual"?"follow_alert":"obs_overlay"}
function assetStarterLabel(asset,action=assetRecommendedAction(asset)){return assetStarterType(asset,action)==="follow_alert"?"NEUEN ALERT DAMIT ERSTELLEN":"NEUES OVERLAY DAMIT ERSTELLEN"}
function assetRecognitionText(asset){
 if(asset?.media_type==="audio")return`Audio · ${assetCategoryLabel(asset.auto_category||asset.category)}`;
 if(asset?.media_type==="video")return`Video · ${assetCategoryLabel(asset.auto_category||asset.category)}`;
 const detail=asset?.has_alpha?"Transparenz erkannt":asset?.animated?"Animation erkannt":"Bild erkannt";
 return`${detail} · ${assetCategoryLabel(asset.auto_category||asset.category)}`;
}
function closeAssetDecision(){state.assetDecisionId=null;const panel=$("#wsAssetDecision");if(panel)panel.hidden=true}
function renderAssetDecision(asset,{duplicate=false}={}){
 const panel=$("#wsAssetDecision");if(!panel||!asset)return;state.assetDecisionId=asset.id;panel.hidden=false;
 const preview=$("#wsAssetDecisionPreview"),title=$("#wsAssetDecisionTitle"),meta=$("#wsAssetDecisionMeta"),actions=$("#wsAssetDecisionActions"),starter=$("#wsAssetDecisionStarter"),badge=$("#wsAssetDecisionBadge");
 if(preview)preview.innerHTML=asset.media_type==="image"?`<img src="${esc(asset.url)}" alt="">`:`<span>${assetIcon(asset)}</span>`;
 if(title)title.textContent=asset.name||asset.original_name||"Creator Datei";
 if(meta)meta.textContent=`${assetRecognitionText(asset)} · ${asset.width&&asset.height?`${asset.width} × ${asset.height} · `:""}${formatBytes(asset.size)}`;
 if(badge)badge.textContent=duplicate?"BEREITS VORHANDEN":"UPLOAD ERKANNT";
 const recommended=assetRecommendedAction(asset),canEdit=state.view==="editor"&&!!state.config;
 if(actions){actions.innerHTML=(asset.actions||[]).map(action=>{const needs=assetActionNeedsEditor(action.key),recommendedClass=action.key===recommended?" recommended":"",disabled=needs&&!canEdit?" disabled":"";return`<button type="button" class="${recommendedClass}${disabled}" data-asset-decision-action="${esc(action.key)}" ${needs&&!canEdit?'disabled':''}>${action.key===recommended?'<b>EMPFOHLEN</b>':''}<span>${esc(action.label)}</span></button>`}).join("");$$('[data-asset-decision-action]',actions).forEach(button=>button.onclick=()=>applyAssetAction(asset.id,button.dataset.assetDecisionAction));}
 if(starter){starter.hidden=canEdit;starter.textContent=assetStarterLabel(asset,recommended);starter.onclick=()=>createWidgetFromAsset(asset.id,recommended)}
 panel.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function makerHandoffAsset(token){const value=String(token||'').trim().toLowerCase();if(!/^[a-f0-9]{48}$/.test(value))return null;return(state.assets||[]).find(asset=>{const match=String(asset?.url||'').match(/\/widget-assets\/([a-f0-9]{48})(?:$|[?#])/i);return Boolean(match&&match[1].toLowerCase()===value);})||null;}
async function loadAssets({silent=false}={}){
 if(state.assetLoading)return;state.assetLoading=true;
 try{const data=await api("/api/creator/widget-studio/assets");state.assets=data.assets||[];state.assetCategories=data.categories||{};state.assetLimits=data.limits||{};state.assetUsage=data.usage||{};renderAssetLibrary();renderEditorAssetShelf()}catch(e){if(!silent)message(e.message,"danger")}finally{state.assetLoading=false}
}
function editorAssetAction(asset){
 if(!asset)return"";
 const category=String(asset.auto_category||asset.category||"");
 if(asset.media_type==="video")return category==="video_background"?"video_background":"add_video";
 if(asset.media_type!=="image")return"";
 if(category==="background")return"set_background";
 if(category==="frame_overlay"||asset.has_alpha)return"add_overlay";
 return"add_image";
}
function renderEditorAssetShelf(){
 const host=$("#wsEditorAssetShelfGrid"),wrap=$("#wsEditorAssetShelf");if(!host||!wrap)return;
 if(state.view!=="editor"||!state.config){wrap.hidden=true;return}
 wrap.hidden=state.experienceMode!=="simple";
 if(wrap.hidden)return;
 const media=(state.assets||[]).filter(asset=>asset.media_type==="image"||asset.media_type==="video").slice(0,4);
 if(!media.length){
  host.innerHTML='<button type="button" class="ws-editor-asset-empty" data-editor-assets-open><span>＋</span><strong>Eigene Datei hinzufügen</strong><small>PNG, JPG, WebP, GIF, MP4 oder WebM hochladen und direkt verwenden.</small></button>';
  $("[data-editor-assets-open]",host).onclick=openAssetLibrary;return
 }
 host.innerHTML=media.map(asset=>{const action=editorAssetAction(asset),label=action==="set_background"||action==="video_background"?"ALS HINTERGRUND":action==="add_overlay"?"ALS OVERLAY":"EINFÜGEN";const preview=asset.media_type==="image"?`<img src="${esc(asset.url)}" alt="">`:`<span class="ws-editor-asset-video">▶</span>`;return `<article class="ws-editor-asset-card"><div class="ws-editor-asset-thumb">${preview}${asset.has_alpha?'<b>TRANSPARENT</b>':""}</div><div><strong>${esc(asset.name||asset.original_name||"Datei")}</strong><small>${esc(assetCategoryLabel(asset.category||asset.auto_category))}</small></div><button type="button" data-editor-asset-use="${esc(asset.id)}" data-editor-asset-action="${esc(action)}">${label}</button></article>`}).join("");
 $$('[data-editor-asset-use]',host).forEach(button=>button.onclick=()=>applyAssetAction(button.dataset.editorAssetUse,button.dataset.editorAssetAction,{keepLibraryOpen:true}));
}
async function openAssetLibrary(){const modal=showModal("#wsAssetsModal","#wsAssetSearch");if(!modal)return;await loadAssets({silent:false});requestAnimationFrame(()=>$("#wsAssetSearch")?.focus())}
async function openAssetLibraryFiltered(type="all"){state.assetTypeFilter=["image","video"].includes(type)?type:"all";state.assetCategoryFilter="all";state.assetQuery="";await openAssetLibrary();renderAssetLibrary()}
function closeAssetLibrary(){hideModal("#wsAssetsModal")}
function assetCategoryOptions(selected){return Object.entries(state.assetCategories||{}).map(([key,label])=>`<option value="${esc(key)}" ${key===selected?"selected":""}>${esc(label)}</option>`).join("")}
function assetCard(asset){const canEdit=state.view==="editor"&&!!state.config;const meta=asset.width&&asset.height?`${asset.width} × ${asset.height}`:(asset.animated?"Animiert":"Medien-Datei");const preview=asset.media_type==="image"?`<img src="${esc(asset.url)}" alt="" loading="lazy">`:`<div class="ws-asset-media-icon">${assetIcon(asset)}</div>`;const actions=(asset.actions||[]).map(action=>{const disabled=assetActionNeedsEditor(action.key)&&!canEdit;return `<button type="button" data-asset-action="${esc(action.key)}" data-asset-id="${esc(asset.id)}" ${disabled?'disabled title="Öffne zuerst ein Widget im Editor."':""}>${esc(action.label)}</button>`}).join("");const convert=asset.media_type==="image"?`<button type="button" class="cfs-r29-convert" data-asset-convert="${esc(asset.id)}">UMWANDELN →</button>`:"";return `<article class="ws-asset-card" data-asset-card="${esc(asset.id)}"><div class="ws-asset-preview ${esc(asset.media_type)}">${preview}<span>${esc(String(asset.format||"").toUpperCase())}</span>${asset.has_alpha?'<b>TRANSPARENT</b>':asset.animated?'<b>ANIMIERT</b>':""}</div><div class="ws-asset-card-body"><div class="ws-asset-title"><div><strong title="${esc(asset.name)}">${esc(asset.name)}</strong><small>${esc(assetCategoryLabel(asset.category))} · ${esc(meta)} · ${formatBytes(asset.size)}</small></div><button type="button" data-asset-delete="${esc(asset.id)}" title="Datei löschen" aria-label="${esc(asset.name)} löschen">⌫</button></div>${convert}<details class="cfs-r29-file-details"><summary>Weitere Aktionen und Kategorie</summary><label class="ws-asset-category-select"><span>Zuordnen</span><select aria-label="Kategorie für ${esc(asset.name)}" data-asset-category="${esc(asset.id)}">${assetCategoryOptions(asset.category)}</select></label><div class="ws-asset-actions">${actions||'<span class="ws-asset-no-action">Keine weiteren Aktionen</span>'}</div>${!canEdit&&assetActionNeedsEditor((asset.actions||[])[0]?.key)?'<small class="ws-asset-editor-note">Zum Einfügen zuerst ein Widget öffnen.</small>':""}</details></div></article>`}
function renderAssetQuickCategories(){const host=$("#wsAssetQuickCategories");if(!host)return;const preferred=["overlay","frame","widget","logo","background","panel","image"];const entries=Object.entries(state.assetCategories||{}).sort(([a],[b])=>{const ai=preferred.indexOf(a),bi=preferred.indexOf(b);return(ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b)}).slice(0,7);host.innerHTML=`<button type="button" data-asset-category-quick="all">ALLE</button>${entries.map(([key,label])=>`<button type="button" data-asset-category-quick="${esc(key)}">${esc(label)}</button>`).join("")}`;$$('[data-asset-category-quick]',host).forEach(button=>{button.classList.toggle("active",button.dataset.assetCategoryQuick===state.assetCategoryFilter);button.onclick=()=>{state.assetCategoryFilter=button.dataset.assetCategoryQuick;renderAssetLibrary()}});const summary=$("#wsAssetFilterSummary");if(summary){const type=state.assetTypeFilter==="all"?"Alle Dateien":state.assetTypeFilter==="image"?"Bilder":state.assetTypeFilter==="audio"?"Audio":"Videos",category=state.assetCategoryFilter==="all"?"alle Kategorien":assetCategoryLabel(state.assetCategoryFilter);summary.textContent=`${type} · ${category}`}}
function sortCreatorMedia(items,sort="newest"){
 const list=[...(items||[])];const name=item=>String(item.name||item.original_name||"");
 const stableName=(a,b)=>name(a).localeCompare(name(b),"de",{sensitivity:"base"})||String(a.id||"").localeCompare(String(b.id||""));
 const stamp=item=>{const value=Date.parse(item.created_at||"");return Number.isFinite(value)?value:0};
 if(sort==="name")return list.sort(stableName);
 if(sort==="size")return list.sort((a,b)=>(Number(b.size)||0)-(Number(a.size)||0)||stableName(a,b));
 return list.sort((a,b)=>stamp(b)-stamp(a)||stableName(a,b));
}
async function openAssetInConverter(id){
 const asset=state.assets.find(item=>String(item.id)===String(id)&&item.media_type==="image");
 if(!asset){message("Bild ist nicht mehr in deiner Bibliothek.","warn");return}
 state.converterAssetId=asset.id;
 closeAssetLibrary();closeAssetDecision();
 showView("create");
 window.dispatchEvent(new CustomEvent("cfs-r28-set-flow",{detail:{mode:"converter"}}));
 renderWidgetConverter();
 requestAnimationFrame(()=>$("#wsWidgetConverter")?.scrollIntoView?.({behavior:"smooth",block:"start"}));
 message(`„${asset.name||"Bild"}“ ist im Umwandler ausgewählt. Wähle Widget, Overlay oder Rahmen.`,"success");
}
function renderAssetLibrary(){const modal=$("#wsAssetsModal");if(!modal||modal.hidden)return;const categorySelect=$("#wsAssetCategoryFilter");if(categorySelect){const value=state.assetCategoryFilter;categorySelect.innerHTML=`<option value="all">Alle Kategorien</option>${Object.entries(state.assetCategories||{}).map(([key,label])=>`<option value="${esc(key)}">${esc(label)}</option>`).join("")}`;categorySelect.value=Object.hasOwn(state.assetCategories||{},value)?value:"all";state.assetCategoryFilter=categorySelect.value}renderAssetQuickCategories();const q=String(state.assetQuery||"").trim().toLowerCase();let items=[...(state.assets||[])];if(state.assetTypeFilter!=="all")items=items.filter(a=>a.media_type===state.assetTypeFilter);if(state.assetCategoryFilter!=="all")items=items.filter(a=>a.category===state.assetCategoryFilter);if(q)items=items.filter(a=>`${a.name||""} ${a.original_name||""} ${assetCategoryLabel(a.category)} ${a.format||""}`.toLowerCase().includes(q));items=sortCreatorMedia(items,state.assetSort);const count=$("#wsAssetResultsCount");if(count)count.textContent=`${items.length} von ${state.assets.length} Dateien`;const sortSelect=$("#wsAssetSort");if(sortSelect&&sortSelect.value!==state.assetSort)sortSelect.value=state.assetSort;const grid=$("#wsAssetGrid");if(grid)grid.innerHTML=items.map(assetCard).join("");const total=state.assets?.length||0;$("#wsAssetEmpty").hidden=total>0;$("#wsAssetNoResults").hidden=!(total>0&&items.length===0);if(grid)grid.hidden=items.length===0;const maxBytes=Number(state.assetLimits?.max_total_bytes||0),bytes=Number(state.assetUsage?.bytes||0),pct=maxBytes?Math.min(100,Math.round(bytes/maxBytes*100)):0;$("#wsAssetUsageText").textContent=`${total} / ${state.assetLimits?.max_assets||120} Dateien`;$("#wsAssetUsageBar").style.width=`${pct}%`;$("#wsAssetUsageMeta").textContent=`${formatBytes(bytes)} von ${formatBytes(maxBytes||128*1024*1024)} belegt`;$$('[data-asset-type]').forEach(b=>b.classList.toggle("active",b.dataset.assetType===state.assetTypeFilter));const search=$("#wsAssetSearch");if(search&&search.value!==state.assetQuery)search.value=state.assetQuery;$$('[data-asset-convert]',grid||document).forEach(b=>b.onclick=()=>openAssetInConverter(b.dataset.assetConvert));$$('[data-asset-action]',grid||document).forEach(b=>b.onclick=()=>applyAssetAction(b.dataset.assetId,b.dataset.assetAction));$$('[data-asset-delete]',grid||document).forEach(b=>b.onclick=()=>deleteCreatorAsset(b.dataset.assetDelete));$$('[data-asset-category]',grid||document).forEach(select=>select.onchange=()=>updateCreatorAsset(select.dataset.assetCategory,{category:select.value}))}
async function uploadCreatorAsset(file,{quiet=false}={}){
 if(!file)return null;
 const progress=$("#wsAssetsProgress"),progressText=$("#wsAssetsProgressText");
 if(progress)progress.hidden=false;if(progressText)progressText.textContent=`${file.name} wird geprüft…`;
 try{
  const headers={"Content-Type":file.type||"application/octet-stream","X-CFS-File-Name":encodeURIComponent(file.name)};
  const data=await CFS.json("/api/creator/widget-studio/assets",{method:"POST",headers,body:file});
  const asset=data.asset;
  if(asset){
   const index=state.assets.findIndex(a=>a.id===asset.id);if(index>=0)state.assets[index]=asset;else state.assets.unshift(asset);
   state.assetUsage.count=state.assets.length;state.assetUsage.bytes=state.assets.reduce((sum,a)=>sum+Number(a.size||0),0);
   renderAssetLibrary();renderEditorAssetShelf();
   if(!quiet){renderAssetDecision(asset,{duplicate:!!data.duplicate});message(data.duplicate?"Datei war bereits vorhanden – passende Optionen sind geöffnet.":`${asset.name} wurde erkannt. Passende Optionen sind direkt geöffnet.`);}
   return asset;
  }
  return null;
 }catch(e){message(`${file.name}: ${e.message}`,"danger");return null}
 finally{if(progress)progress.hidden=true}
}
async function uploadCreatorFiles(files){const uploaded=[];for(const file of Array.from(files||[])){const asset=await uploadCreatorAsset(file,{quiet:true});if(asset)uploaded.push(asset)}if(uploaded.length){renderAssetDecision(uploaded.at(-1));message(uploaded.length===1?`${uploaded[0].name} wurde erkannt. Wähle jetzt direkt, was du damit machen möchtest.`:`${uploaded.length} Dateien wurden erkannt. Für die zuletzt hochgeladene Datei sind die Optionen geöffnet.`)}return uploaded}
async function updateCreatorAsset(id,patch){try{const data=await api(`/api/creator/widget-studio/assets/${encodeURIComponent(id)}`,{method:"PATCH",body:JSON.stringify(patch)});const index=state.assets.findIndex(a=>a.id===id);if(index>=0)state.assets[index]=data.asset;renderAssetLibrary();renderEditorAssetShelf();message("Datei-Kategorie gespeichert.")}catch(e){message(e.message,"danger");await loadAssets({silent:true})}}
async function deleteCreatorAsset(id){const asset=state.assets.find(a=>a.id===id);if(!asset)return;const ok=await confirmAction({title:"Datei löschen?",text:`„${asset.name}“ wirklich aus deiner Dateibibliothek löschen?`,detail:"Dateien, die noch in Widgets verwendet werden, werden serverseitig geschützt.",confirmText:"DATEI LÖSCHEN"});if(!ok)return;try{await api(`/api/creator/widget-studio/assets/${encodeURIComponent(id)}`,{method:"DELETE"});state.assets=state.assets.filter(a=>a.id!==id);state.assetUsage.count=state.assets.length;state.assetUsage.bytes=state.assets.reduce((sum,a)=>sum+Number(a.size||0),0);renderAssetLibrary();renderEditorAssetShelf();message("Datei gelöscht.","success")}catch(e){message(e.message,"danger")}}
function fitAssetSize(asset,{background=false}={}){const cw=Number(state.config?.canvas?.width)||600,ch=Number(state.config?.canvas?.height)||120;if(background)return{width:cw,height:ch,x:0,y:0};const aw=Math.max(1,Number(asset.width)||16),ah=Math.max(1,Number(asset.height)||9),maxW=Math.max(80,Math.round(cw*.62)),maxH=Math.max(60,Math.round(ch*.72));const scale=Math.min(maxW/aw,maxH/ah,1);const width=Math.max(40,Math.round(aw*scale)),height=Math.max(40,Math.round(ah*scale));return{width,height,x:Math.round((cw-width)/2),y:Math.round((ch-height)/2)}}
async function applyAssetAction(id,key,{keepLibraryOpen=false}={}){const asset=state.assets.find(a=>a.id===id);if(!asset)return false;if(key==="preview_audio"){try{const audio=new Audio(asset.url);audio.volume=.75;await audio.play()}catch{message("Sound konnte nicht abgespielt werden.","warn")}return true}if(key==="preview_video"){window.open(asset.url,"_blank","noopener");return true}if(state.view!=="editor"||!state.config){message("Öffne ein Widget oder nutze „Neues Overlay/Alert damit erstellen“.","warn");return false}if(["add_image","add_overlay","alert_visual","set_background"].includes(key)){const background=key==="set_background",size=fitAssetSize(asset,{background});addElement("image",{name:background?`Hintergrund · ${asset.name}`:asset.name,src:asset.url,assetId:asset.id,sourceWidth:asset.width,sourceHeight:asset.height,size,background,overlay:key==="add_overlay",alert:key==="alert_visual"});if(!keepLibraryOpen)closeAssetLibrary();closeAssetDecision();message(`${asset.name} wurde als ${key==="set_background"?"Hintergrund":key==="add_overlay"?"Overlay":key==="alert_visual"?"Alert-Grafik":"Bild"} eingesetzt.`);return true}if(key==="alert_sound"){const d=def(state.widget?.widget_type);if(!(d.mode==="alert"||d.mode==="goal_alert")){message("Eigene Alert-Sounds kannst du in einem Alert- oder Goal-Reached-Widget verwenden.","warn");return false}state.config.settings.alertSound="custom";state.config.settings.alertSoundUrl=asset.url;commitChange();renderEditor();if(!keepLibraryOpen)closeAssetLibrary();closeAssetDecision();message(`${asset.name} ist jetzt der Alert-Sound.`);return true}if(key==="add_video"||key==="video_background"){const background=key==="video_background",size=fitAssetSize({...asset,width:asset.width||16,height:asset.height||9},{background});addElement("video",{name:background?`Video-Hintergrund · ${asset.name}`:asset.name,src:asset.url,size,background});if(!keepLibraryOpen)closeAssetLibrary();closeAssetDecision();message(`${asset.name} wurde als ${background?"Video-Hintergrund":"Video-Element"} eingesetzt.`);return true}return false}
async function createWidgetFromAsset(id,action){
 const asset=state.assets.find(a=>a.id===id);if(!asset)return;const widgetType=assetStarterType(asset,action),templateKey=widgetType==="obs_overlay"?"blank":"cfs-standard";
 try{
  const data=await api("/api/creator/widget-studio/widgets",{method:"POST",body:JSON.stringify({widget_type:widgetType,template_key:templateKey,name:widgetType==="follow_alert"?`Alert · ${asset.name}`:`Overlay · ${asset.name}`})});
  state.widgets.unshift(data.widget);state.tiktok=data.tiktok||state.tiktok;state.live=data.live||state.live;if(data.registry){state.registry=data.registry;state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]))}
  await openEditor(data.widget.id);
  if(widgetType==="obs_overlay"&&asset.media_type==="image"&&action==="add_overlay"&&asset.width&&asset.height){
   const maxW=1920,maxH=widgetType==="obs_overlay"?1920:1080,scale=Math.min(1,maxW/asset.width,maxH/asset.height),width=Math.max(64,Math.round(asset.width*scale)),height=Math.max(64,Math.round(asset.height*scale));state.config.canvas.width=width;state.config.canvas.height=height;state.config.elements=[];addElement("image",{name:asset.name,src:asset.url,size:{x:0,y:0,width,height},overlay:true});
  }else await applyAssetAction(id,action,{keepLibraryOpen:true});
  closeAssetLibrary();closeAssetDecision();message(widgetType==="follow_alert"?"Neuer Alert wurde erstellt und die Datei direkt eingesetzt.":"Neues Overlay wurde erstellt und die Datei direkt eingesetzt.");
 }catch(e){message(e.message,"danger")}
}
function focusStudioWorkspace(view){
 const panel=document.querySelector(`[data-view="${view}"]`);
 if(!panel||panel.hidden)return;
 // User-initiated view transitions should keep the new editor in view, not leave the
 // user above the (now hidden) dashboard. Avoid stealing focus while typing.
 const header=panel.querySelector('h2,h3')||panel;
 if(!header.hasAttribute('tabindex'))header.setAttribute('tabindex','-1');
 header.focus({preventScroll:true});
 const y=Math.max(0,panel.getBoundingClientRect().top+window.scrollY-94);
 window.scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function showView(view){const openConverter=(()=>{try{return new URLSearchParams(location.search).get("open")==="converter"}catch{return false}})();if(view==="dashboard"&&openConverter&&!state.converterRouteHandled){view="create";state.converterRouteHandled=true}state.view=view;document.body.dataset.wsView=view;$$('[data-view]').forEach(v=>v.hidden=v.dataset.view!==view);if(view==="dashboard")renderDashboard();if(view==="create")renderCreate();if(view==="editor")renderEditor();renderExperienceUi();if(view==="create"&&openConverter)requestAnimationFrame(()=>document.getElementById("wsWidgetConverter")?.scrollIntoView({behavior:"smooth",block:"start"}))}
const WS_EXPERIENCE_KEY="cfs_ws_experience_v1",WS_EDITOR_MODE_KEY="cfs_ws_editor_mode_v1";
function restoreExperienceMode(){try{state.experienceMode=localStorage.getItem(WS_EXPERIENCE_KEY)==="pro"?"pro":"simple"}catch{state.experienceMode="simple"}document.body.dataset.wsExperience=state.experienceMode}
function renderExperienceUi(){
 document.body.dataset.wsExperience=state.experienceMode||"simple";
 $$('[data-experience-mode]').forEach(button=>{const active=button.dataset.experienceMode===state.experienceMode;button.classList.toggle("active",active);button.setAttribute("aria-pressed",active?"true":"false")});
 $$('[data-experience-scope="simple"]').forEach(node=>node.hidden=state.experienceMode!=="simple");
 $$('[data-experience-scope="pro"]').forEach(node=>node.hidden=state.experienceMode!=="pro");
 const contentTitle=$("#wsContentDataTitle"),contentSubtitle=$("#wsContentDataSubtitle");if(contentTitle)contentTitle.textContent=state.experienceMode==="simple"?"INHALT":"INHALT & DATEN";if(contentSubtitle)contentSubtitle.textContent=state.experienceMode==="simple"?"Nur das Wichtigste":"Live-Daten & Canvas";
 renderSimpleEditorUi();
 renderProEditorUi();
}
function setExperienceMode(mode,{announce=true}={}){
 state.experienceMode="simple";
 if(state.experienceMode==="simple"){
  state.editorMode="quick";if(state.view==="editor")state.simpleSection="template";
  state.dashboardFilter="all";state.dashboardPlatformFilter="all";state.dashboardQuery="";state.dashboardSort="updated";
  state.typeQuery="";if(!["recommended","counter","timer","goals","chat","latest","latest_follow","latest_gift","latest_share","manual","manual_counter_only","manual_timer_only","manual_goal_only","overlay","camera","scene","branding","alerts","all"].includes(state.typeFilter))state.typeFilter="recommended";else if(state.typeFilter==="all")state.typeFilter="recommended"
 }
 else{if(!PRO_EDITOR_SECTIONS.has(state.proSection))state.proSection="design";if(!["start","themes","appearance","motion","personal"].includes(state.proDesignFilter))state.proDesignFilter="start";try{state.editorMode=localStorage.getItem(WS_EDITOR_MODE_KEY)==="free"?"free":"quick"}catch{state.editorMode="quick"}}
 try{localStorage.setItem(WS_EXPERIENCE_KEY,state.experienceMode)}catch{}
 if(state.view==="dashboard")renderDashboard();else if(state.view==="create")renderCreate();else if(state.view==="editor")renderEditor();
 renderExperienceUi();requestAnimationFrame(()=>{if(state.view==="editor")fitCanvas()});
 if(announce)message(state.experienceMode==="simple"?"Einfach-Modus aktiv: nur die wichtigsten Schritte sind sichtbar.":"Profi-Modus aktiv: freie Gestaltung und technische Optionen sind sichtbar.","success");
}
const SIMPLE_EDITOR_ORDER=["template","content","design","position","effects","test"];
const SIMPLE_EDITOR_SECTIONS=new Set(SIMPLE_EDITOR_ORDER);
const SIMPLE_EDITOR_META={template:["Vorlage wählen","Grundlook & Themen"],content:["Inhalt festlegen","Text, Wert oder Datei"],design:["Design wählen","Farben & Rahmen"],position:["Position setzen","Platz & Größe"],effects:["Effekte festlegen","Bewegung & Glow"],test:["Testen & veröffentlichen","Vorschau & Live-Check"]};
const PRO_EDITOR_SECTIONS=new Set(["design","element","data","output"]);
const PRO_EDITOR_META={design:"Designbibliothek",element:"Element bearbeiten",data:"Daten & Canvas",output:"Ausgabe & Stream"};
function simpleEffectPresetButtons(){return `<div class="ws-effect-preset-grid"><button type="button" data-effect-preset="none">RUHIG</button><button type="button" data-effect-preset="soft">SOFT</button><button type="button" data-effect-preset="glow">GLOW</button><button type="button" data-effect-preset="strong">STARK</button></div>`}
function renderSimpleEditorUi(){
 const section=SIMPLE_EDITOR_SECTIONS.has(state.simpleSection)?state.simpleSection:"template";
 state.simpleSection=section;document.body.dataset.wsSimpleSection=section;
 $$('[data-simple-section]').forEach(button=>{const active=button.dataset.simpleSection===section;button.classList.toggle("active",active);button.setAttribute("aria-current",active?"step":"false")});
 const index=Math.max(0,SIMPLE_EDITOR_ORDER.indexOf(section)),meta=SIMPLE_EDITOR_META[section]||[section,""];
 const status=$("#wsSimpleStepStatus"),title=$("#wsSimpleStepTitle");if(status)status.textContent=`SCHRITT ${index+1} VON ${SIMPLE_EDITOR_ORDER.length}`;if(title)title.textContent=meta[0];
 $$('[data-simple-step-direction]').forEach(button=>{const delta=Number(button.dataset.simpleStepDirection)||0,next=index+delta;button.disabled=next<0||next>=SIMPLE_EDITOR_ORDER.length;if(delta>0)button.textContent=index===SIMPLE_EDITOR_ORDER.length-1?"FERTIG":"WEITER →";else button.textContent="← ZURÜCK"});
 const globalPanel=$("#wsGlobalDesignPanel");if(globalPanel&&state.experienceMode==="simple")globalPanel.open=["template","content","design","effects"].includes(section);
}
function moveSimpleEditorStep(delta){const current=Math.max(0,SIMPLE_EDITOR_ORDER.indexOf(state.simpleSection)),next=Math.max(0,Math.min(SIMPLE_EDITOR_ORDER.length-1,current+(Number(delta)||0)));if(next===current)return;setSimpleEditorSection(SIMPLE_EDITOR_ORDER[next])}
function renderProEditorUi(){
 const section=PRO_EDITOR_SECTIONS.has(state.proSection)?state.proSection:"design";state.proSection=section;document.body.dataset.wsProSection=section;
 $$('[data-pro-section]').forEach(button=>{const active=button.dataset.proSection===section;button.classList.toggle("active",active);button.setAttribute("aria-current",active?"page":"false")});
 const title=$("#wsProSectionTitle");if(title)title.textContent=PRO_EDITOR_META[section]||"Profi-Werkzeuge";
 const design=$("#wsGlobalDesignPanel");if(design&&state.experienceMode==="pro"&&section==="design")design.open=true;
 const output=$("#wsOutputPanel");if(output&&state.experienceMode==="pro"&&section==="output"&&state.editorMode==="free")output.open=true;
}
function setProEditorSection(section){if(!PRO_EDITOR_SECTIONS.has(section))return;state.proSection=section;renderProEditorUi();const scroll=$(".ws-inspector-scroll");if(scroll)scroll.scrollTop=0}
function setSimpleEditorSection(section){
 if(!SIMPLE_EDITOR_SECTIONS.has(section))return;state.simpleSection=section;
 if(["content","design","position","effects"].includes(section)&&state.config&&!getSelected()){const first=state.config.elements?.find(e=>e.visible!==false)||state.config.elements?.[0];if(first)setSelection([first.id],first.id)}
 renderSimpleEditorUi();if(state.view==="editor")renderProperties();
 const scroll=$(".ws-inspector-scroll");if(scroll)scroll.scrollTop=0;
}
async function resetEditorSession(){
 if(!state.editorBaseline||!state.config)return;
 const ok=await confirmAction({title:"Bearbeitung zurücksetzen?",text:"Änderungen seit dem Öffnen dieses Widgets zurücksetzen?",detail:"Bereits vorher gespeicherte Änderungen bleiben erhalten.",confirmText:"ÄNDERUNGEN ZURÜCK"});if(!ok)return;
 state.config=clone(state.editorBaseline);state.testValue=null;state.testEvent=null;state.selectedId=state.config.elements?.[0]?.id||null;state.selectedIds=state.selectedId?[state.selectedId]:[];state.history=[clone(state.config)];state.historyIndex=0;state.simpleSection="template";renderEditor();scheduleSave();message("Änderungen dieser Bearbeitung wurden zurückgesetzt.","success");
}
function def(type=state.selectedType){return state.registryMap[type]||state.registryMap.follower_goal||{key:"follower_goal",label:"Follower Goal",short_label:"FOLLOWER GOAL",mode:"goal",metric:"profile.followers",source:"TikTok Profil",source_kind:"profile",description:"Follower Goal",default_goal:2000}}
function typeIcon(d){if(d.static_kind==="camera")return"▣";if(d.static_kind==="scene_frame")return"⌗";if(d.static_kind==="screen")return"▤";if(d.static_kind==="lower_third")return"▬";if(d.static_kind==="social_bar")return"@";if(d.static_kind==="header")return"▔";if(d.static_kind==="sidebar")return"▌";if(d.mode==="chat")return"☰";if(d.mode==="alert")return"!";if(d.mode==="latest")return"↺";if(d.mode==="goal_alert")return"★";if(d.mode==="timer"||d.mode==="manual_timer")return"◷";if(d.key.includes("wins"))return"W";if(d.key.includes("deaths"))return"D";if(d.key.includes("gift"))return"◆";if(d.key.includes("share"))return"↗";if(d.key.includes("viewer"))return"◉";if(d.key.includes("like"))return"♥";if(d.key.includes("follower"))return"+";return"#"}
function metricLabel(metric){return {"profile.followers":"Profil-Follower","profile.likes_total":"Profil-Likes gesamt","live.likes":"LIVE Likes","live.viewers":"LIVE Viewer","live.shares":"LIVE Shares","live.gifts_count":"LIVE Gifts","live.followers_gained":"Neue Follower im LIVE","twitch.followers_gained":"Twitch Follows (Session)","twitch.bits":"Twitch Bits (Session)"}[metric]||metric||"LIVE Event"}
function modeLabel(d){return d.mode==="goal"?(d.source_kind==="manual"?"Manuelles Goal":"Goal"):d.mode==="counter"?"Counter":d.mode==="manual_counter"?"Manueller Counter":d.mode==="manual_timer"?"Manueller Timer":d.mode==="timer"?"Timer":d.mode==="alert"?"Alert":d.mode==="latest"?"Latest":d.mode==="goal_alert"?"Goal Alert":d.mode==="chat"?"Chat":"Widget"}
function alertSoundPreset(value){return ["off","cfs_pop","chime","pulse","success","soft_bell","custom"].includes(String(value||""))?String(value):"off"}
function playStudioAlertSound(preset="cfs_pop",volume=.7,customUrl=""){
 preset=alertSoundPreset(preset);if(preset==="off")return;
 if(preset==="custom"){try{if(!customUrl)return;const audio=new Audio(customUrl);audio.volume=Math.max(0,Math.min(1,Number(volume)||0));audio.play().catch(()=>message("Der eigene Sound konnte nicht abgespielt werden.","warn"));}catch{}return;}
 try{
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
  const ctx=playStudioAlertSound.ctx||(playStudioAlertSound.ctx=new Ctx());if(ctx.state==="suspended")ctx.resume().catch(()=>{});
  const now=ctx.currentTime,master=ctx.createGain();master.gain.setValueAtTime(Math.max(0,Math.min(1,Number(volume)||0)),now);master.connect(ctx.destination);
  const tone=(freq,start,duration,type="sine",gain=.18,endFreq=null)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,now+start);if(endFreq)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),now+start+duration);g.gain.setValueAtTime(0.0001,now+start);g.gain.exponentialRampToValueAtTime(Math.max(.001,gain),now+start+.015);g.gain.exponentialRampToValueAtTime(.0001,now+start+duration);o.connect(g);g.connect(master);o.start(now+start);o.stop(now+start+duration+.03)};
  if(preset==="cfs_pop"){tone(420,0,.11,"triangle",.24,780);tone(820,.08,.13,"sine",.12,1080)}
  else if(preset==="chime"){tone(660,0,.28,"sine",.16);tone(880,.09,.34,"sine",.13);tone(1320,.18,.38,"sine",.09)}
  else if(preset==="pulse"){tone(180,0,.12,"square",.12,260);tone(260,.14,.12,"square",.11,360);tone(360,.28,.16,"triangle",.1,520)}
  else if(preset==="success"){tone(523.25,0,.18,"sine",.14);tone(659.25,.12,.2,"sine",.14);tone(783.99,.24,.32,"sine",.16)}
  else if(preset==="soft_bell"){tone(740,0,.48,"sine",.13);tone(1110,.025,.58,"sine",.07);tone(1480,.05,.68,"sine",.035)}
 }catch{}
}
function eventLabel(type){return {follow:"Follow",like:"Like",gift:"Gift",share:"Share",viewer:"Viewer",chat:"Chat",goal_reached:"Goal erreicht"}[type]||"LIVE Event"}
let simulatorRunToken=0;
function realSnapshot(){return {profile:{connected:!!state.tiktok.connected,display_name:state.tiktok.display_name||"Creator",avatar_url:state.tiktok.avatar_url||"",followers:Number(state.tiktok.follower_count||0),likes_total:Number(state.tiktok.likes_count||0)},live:{connected:!!state.live.connected,provider:state.live.provider||"none",stale:state.live.stale!==false,likes:Number(state.live.likes||0),viewers:Number(state.live.viewers||0),shares:Number(state.live.shares||0),gifts_count:Number(state.live.gifts_count||0),gifts_value:Number(state.live.gifts_value||0),followers_gained:Number(state.live.followers_gained||0),started_at:state.live.started_at||null,last_event_at:state.live.last_event_at||null,bridge_heartbeat_at:state.live.bridge_heartbeat_at||null,updated_at:state.live.updated_at||null},bridge:{configured:!!state.bridge.configured,online:!!state.bridge.online}}}
function simulatorState(){if(!state.simulator||typeof state.simulator!=="object")state.simulator={active:false,metrics:null,lastEvents:{},chatMessages:[],log:[],totalEvents:0,startedAt:null,running:false,animate:false};return state.simulator}
function simulatorActive(){return simulatorState().active===true}
function startEventSimulator(){const sim=simulatorState();if(sim.active&&sim.metrics)return sim;const data=realSnapshot();sim.active=true;sim.metrics={profileFollowers:Number(data.profile.followers||0),profileLikes:Number(data.profile.likes_total||0),likes:Number(data.live.likes||0),viewers:Number(data.live.viewers||0),shares:Number(data.live.shares||0),gifts_count:Number(data.live.gifts_count||0),gifts_value:Number(data.live.gifts_value||0),followers_gained:Number(data.live.followers_gained||0)};sim.lastEvents={};sim.chatMessages=[];sim.log=[];sim.totalEvents=0;sim.startedAt=new Date().toISOString();sim.running=false;sim.animate=false;state.testValue=null;state.testEvent=null;return sim}
function snapshot(){const data=realSnapshot(),sim=simulatorState();if(!sim.active||!sim.metrics)return data;const m=sim.metrics;return {profile:{...data.profile,connected:true,followers:Number(m.profileFollowers||0),likes_total:Number(m.profileLikes||0)},live:{...data.live,connected:true,provider:"simulator",stale:false,likes:Number(m.likes||0),viewers:Number(m.viewers||0),shares:Number(m.shares||0),gifts_count:Number(m.gifts_count||0),gifts_value:Number(m.gifts_value||0),followers_gained:Number(m.followers_gained||0),started_at:data.live.started_at||sim.startedAt,last_event_at:sim.log[0]?.created_at||sim.startedAt},bridge:data.bridge}}
function readMetric(metric,data=snapshot()){const path=String(metric||"").split(".").filter(Boolean);let value=data;for(const key of path){if(value==null)return 0;value=value[key]}const number=Number(value);return Number.isFinite(number)?number:0}
function sampleEvent(type="follow",variant=0,options={}){
 const avatar=options.avatar||state.tiktok?.avatar_url||"",actor=String(options.actor|| (variant?"gaming_fan":"stream_supporter"));
 const id=`sample-${type}-${Date.now().toString(36)}-${variant}-${Math.random().toString(36).slice(2,6)}`,created_at=new Date().toISOString();
 if(type==="chat")return {id,event_type:"chat",actor_name:actor,actor_avatar:avatar,amount:1,value:0,payload:{message:String(options.message|| (variant?"Das Overlay sieht richtig stark aus 🔥":"Hi Chat! Wie läuft der Stream?")),is_bot:false},created_at};
 if(type==="gift")return {id,event_type:"gift",actor_name:actor,actor_avatar:avatar,amount:Math.max(1,Number(options.amount|| (variant?10:1))),value:Math.max(0,Number(options.value||0)),payload:{gift_name:String(options.gift|| (variant?"Galaxy":"Rose")),message:""},created_at};
 if(type==="like")return {id,event_type:"like",actor_name:actor,actor_avatar:avatar,amount:Math.max(1,Number(options.amount||50)),value:0,payload:{message:""},created_at};
 if(type==="viewer"){const viewers=Math.max(0,Number(options.viewers??options.amount??25));return {id,event_type:"viewer",actor_name:actor,actor_avatar:avatar,amount:viewers,value:0,payload:{viewers,message:""},created_at}};
 if(type==="share")return {id,event_type:"share",actor_name:actor,actor_avatar:avatar,amount:Math.max(1,Number(options.amount||1)),value:0,payload:{message:""},created_at};
 if(type==="goal_reached")return {id,event_type:"goal_reached",actor_name:actor,actor_avatar:avatar,amount:1,value:0,payload:{message:"Ziel erreicht"},created_at};
 return {id,event_type:"follow",actor_name:actor,actor_avatar:avatar,amount:Math.max(1,Number(options.amount||1)),value:0,payload:{message:""},created_at}
}
function simulatorFormValues(){return {actor:String($("#wsSimActor")?.value||"Test_Creator").trim().slice(0,40)||"Test_Creator",likes:Math.max(1,Math.min(100000,Number($("#wsSimLikes")?.value||50))),giftAmount:Math.max(1,Math.min(1000,Number($("#wsSimGiftAmount")?.value||1))),giftValue:Math.max(0,Math.min(1000000,Number($("#wsSimGiftValue")?.value||10))),gift:String($("#wsSimGiftName")?.value||"Rose").trim().slice(0,60)||"Rose",viewers:Math.max(0,Math.min(1000000,Number($("#wsSimViewers")?.value||75))),chat:String($("#wsSimChat")?.value||"Hi Chat! Das ist eine Testnachricht 👋").trim().slice(0,280)||"Testnachricht"}}
function simulatorLogDetail(type,event){if(type==="follow")return `${event.actor_name} folgt`;if(type==="like")return `+${event.amount} Likes`;if(type==="gift")return `${event.actor_name} · ${event.amount}× ${event.payload?.gift_name||"Gift"}`;if(type==="share")return `${event.actor_name} hat geteilt`;if(type==="viewer")return `${event.payload?.viewers??event.amount} Viewer`;if(type==="chat")return `${event.actor_name}: ${event.payload?.message||""}`;if(type==="goal_reached")return "Aktuelles Widget auf Zielwert gesetzt";return eventLabel(type)}
function simulatorSupportsGoal(){const d=def(state.widget?.widget_type);return d.mode==="goal"||d.mode==="goal_alert"}
function simulatorSequenceDelay(){const mode=String($("#wsSimSpeed")?.value||"normal");return mode==="slow"?1000:mode==="fast"?250:650}
function simulatorVisualDelay(){const mode=String($("#wsSimSpeed")?.value||"normal");return mode==="slow"?150:mode==="fast"?35:80}
function applySimulatorEvent(type,options={},renderOptions=true){const control=typeof renderOptions==="object"?{render:true,sound:true,...renderOptions}:{render:Boolean(renderOptions),sound:true},sim=startEventSimulator(),form={...simulatorFormValues(),...options};if(type!=="goal_reached")state.testValue=null;let event=sampleEvent(type,sim.totalEvents,{actor:form.actor,amount:type==="like"?form.likes:type==="gift"?form.giftAmount:type==="viewer"?form.viewers:1,value:type==="gift"?form.giftValue:0,gift:form.gift,message:form.chat,viewers:form.viewers});if(type==="follow"){sim.metrics.profileFollowers+=Number(event.amount||1);sim.metrics.followers_gained+=Number(event.amount||1)}else if(type==="like")sim.metrics.likes+=Number(event.amount||1);else if(type==="gift"){sim.metrics.gifts_count+=Number(event.amount||1);sim.metrics.gifts_value+=Math.max(0,Number(event.value||0))}else if(type==="share")sim.metrics.shares+=Number(event.amount||1);else if(type==="viewer")sim.metrics.viewers=Math.max(0,Number(event.payload?.viewers??event.amount??0));else if(type==="chat"){sim.chatMessages.push(event);sim.chatMessages=sim.chatMessages.slice(-40)}else if(type==="goal_reached"){if(state.config?.settings)state.testValue=Math.max(1,Number(state.config.settings.goal||100));sim.lastEvents.goal_reached=event}
 sim.lastEvents[type]=event;sim.totalEvents++;sim.animate=true;sim.log.unshift({id:event.id,type,label:eventLabel(type),detail:simulatorLogDetail(type,event),created_at:event.created_at});sim.log=sim.log.slice(0,20);state.testEvent=event;const currentDef=def(state.widget?.widget_type);if(control.sound&&((currentDef.mode==="alert"&&currentDef.event_type===type)||(currentDef.mode==="goal_alert"&&type==="goal_reached")))playStudioAlertSound(state.config?.settings?.alertSound,state.config?.settings?.alertVolume,state.config?.settings?.alertSoundUrl);
 if(control.render){renderEditor();renderEventSimulator()}
 return event
}
function resetEventSimulator({silent=false,render=true}={}){simulatorRunToken++;state.simulator={active:false,metrics:null,lastEvents:{},chatMessages:[],log:[],totalEvents:0,startedAt:null,running:false,animate:false};state.testValue=null;state.testEvent=null;if(render&&state.view==="editor")renderEditor();renderEventSimulator();if(!silent)message("Testdaten beendet. Die Vorschau nutzt wieder echte Daten.","success")}
function restartEventSimulator(){simulatorRunToken++;state.simulator={active:false,metrics:null,lastEvents:{},chatMessages:[],log:[],totalEvents:0,startedAt:null,running:false,animate:false};state.testValue=null;state.testEvent=null;startEventSimulator();renderEditor();renderEventSimulator();message("Testdaten auf den aktuellen echten Ausgangsstand zurückgesetzt.","success")}
function renderEventSimulator(){const modal=$("#wsEventSimulatorModal");if(!modal)return;const sim=simulatorState(),data=snapshot(),active=sim.active,busy=Boolean(sim.running);const badge=$("#wsSimStatus");if(badge){badge.textContent=busy?"TEST LÄUFT":active?"TESTDATEN AKTIV":"BEREIT";badge.className=`ws-sim-status ${active?"active":""} ${busy?"running":""}`};const total=$("#wsSimEventTotal");if(total)total.textContent=String(sim.totalEvents||0);const fields={wsSimFollowers:data.profile.followers,wsSimLiveLikes:data.live.likes,wsSimGiftCount:data.live.gifts_count,wsSimShares:data.live.shares,wsSimViewerCount:data.live.viewers,wsSimChatCount:sim.chatMessages?.length||0};for(const [id,value] of Object.entries(fields)){const node=$("#"+id);if(node)node.textContent=fmt(value)}const log=$("#wsSimLog");if(log)log.innerHTML=sim.log?.length?sim.log.map(item=>`<article><span>${esc(item.label)}</span><strong>${esc(item.detail)}</strong><small>${new Date(item.created_at).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit",second:"2-digit"})}</small></article>`).join(""):'<div class="ws-sim-empty">Noch kein Testevent ausgelöst.</div>';$$('[data-sim-event]',modal).forEach(button=>button.disabled=busy);for(const id of ["wsSimRunAll","wsSimBurst","wsSimVisualBurst","wsSimRestart"]){const button=$("#"+id);if(button)button.disabled=busy}const goal=$("#wsSimGoal");if(goal){goal.hidden=!simulatorSupportsGoal();goal.disabled=busy||!simulatorSupportsGoal()}const reset=$("#wsSimReset");if(reset)reset.disabled=!active;const speed=$("#wsSimSpeed");if(speed)speed.disabled=busy}
function openEventSimulator(){if(!state.widget||!state.config)return;const d=def(state.widget.widget_type);if(d.source_kind==="static"||d.source_kind==="manual"||d.mode==="manual_counter"||d.mode==="manual_timer"){message("Dieses Widget nutzt keine LIVE-Events. Teste stattdessen seine manuellen Werte direkt im Editor.","notice");return}startEventSimulator();renderEventSimulator();renderEditor();showModal("#wsEventSimulatorModal",'[data-action="close-event-simulator"]')}
function closeEventSimulator(){hideModal("#wsEventSimulatorModal")}
function waitSimulator(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function runEventSimulatorSequence(){const sim=startEventSimulator();if(sim.running)return;const token=++simulatorRunToken;sim.running=true;renderEventSimulator();try{const types=["follow","like","gift","share","viewer","chat"],delay=simulatorSequenceDelay();for(let i=0;i<types.length;i++){if(token!==simulatorRunToken||!simulatorActive())return;applySimulatorEvent(types[i],{},true);if(i<types.length-1)await waitSimulator(delay)}if(token===simulatorRunToken)message("Alle 6 LIVE-Eventtypen wurden sichtbar nacheinander simuliert.","success")}catch(error){message(`Event-Test abgebrochen: ${error?.message||"Unbekannter Fehler"}`,"danger")}finally{if(token===simulatorRunToken){sim.running=false;renderEventSimulator()}}}
function runEventSimulatorBurst(){const sim=startEventSimulator();if(sim.running)return;const token=++simulatorRunToken;sim.running=true;renderEventSimulator();const form=simulatorFormValues();try{for(let i=0;i<10;i++)applySimulatorEvent("follow",{...form,actor:`test_follower_${i+1}`},{render:false,sound:false});for(let i=0;i<60;i++)applySimulatorEvent("like",{...form,likes:5},{render:false,sound:false});for(let i=0;i<10;i++)applySimulatorEvent("gift",{...form,giftAmount:1,actor:`gift_user_${i+1}`},{render:false,sound:false});for(let i=0;i<10;i++)applySimulatorEvent("share",{...form,actor:`share_user_${i+1}`},{render:false,sound:false});for(let i=0;i<10;i++)applySimulatorEvent("viewer",{...form,viewers:Math.max(0,form.viewers+i)},{render:false,sound:false});for(let i=0;i<20;i++)applySimulatorEvent("chat",{...form,actor:`chat_user_${i+1}`,chat:`Testnachricht ${i+1} · Daten-Burst`},{render:false,sound:false});if(token!==simulatorRunToken)return;renderEditor();renderEventSimulator();message("Daten-Burst abgeschlossen: 120 Events verarbeitet, danach einmal gerendert.","success")}catch(error){message(`Daten-Burst abgebrochen: ${error?.message||"Unbekannter Fehler"}`,"danger")}finally{if(token===simulatorRunToken){sim.running=false;renderEventSimulator()}}}
async function runEventSimulatorVisualBurst(){const sim=startEventSimulator();if(sim.running)return;const token=++simulatorRunToken,form=simulatorFormValues(),plan=[];for(let i=0;i<5;i++)plan.push(["follow",{...form,actor:`visual_follower_${i+1}`}]);for(let i=0;i<25;i++)plan.push(["like",{...form,likes:3}]);for(let i=0;i<5;i++)plan.push(["gift",{...form,giftAmount:1,actor:`visual_gift_${i+1}`}]);for(let i=0;i<5;i++)plan.push(["share",{...form,actor:`visual_share_${i+1}`}]);for(let i=0;i<5;i++)plan.push(["viewer",{...form,viewers:Math.max(0,form.viewers+i)}]);for(let i=0;i<15;i++)plan.push(["chat",{...form,actor:`visual_chat_${i+1}`,chat:`Live-Test ${i+1} · visueller Burst`}]);sim.running=true;renderEventSimulator();try{const delay=simulatorVisualDelay();for(const [type,options] of plan){if(token!==simulatorRunToken||!simulatorActive())return;applySimulatorEvent(type,options,{render:true,sound:false});await waitSimulator(delay)}if(token===simulatorRunToken)message("Visueller Burst abgeschlossen: 60 Events mit echten Preview-Updates.","success")}catch(error){message(`Visueller Burst abgebrochen: ${error?.message||"Unbekannter Fehler"}`,"danger")}finally{if(token===simulatorRunToken){sim.running=false;renderEventSimulator()}}}
function eventData(event){const e=event||{};return {actor:e.actor_name||"Creator",actorAvatar:e.actor_avatar||"",gift:e.payload?.gift_name||"Gift",amount:Number(e.amount||1),eventValue:Number(e.value||0),event:eventLabel(e.event_type),message:e.payload?.message||"",eventType:e.event_type||"",eventId:e.id||"",eventCreatedAt:e.created_at||null}}
function runtimeData(config){
 const data=snapshot(),d=def(config?.widgetType),metric=config?.data?.metric||d.metric||"",sourceKind=d.source_kind;
 if(d.mode==="chat"){
  const sim=simulatorState(),events=sim.active?[...(sim.chatMessages||[])]:[sampleEvent("chat",2),{...sampleEvent("chat",1),actor_name:"cfs_zockt Bot",payload:{message:"Willkommen im Stream!",is_bot:true,bot_command:"welcome"}},sampleEvent("chat",0)];
  return {current:events.length,goal:0,remaining:0,percent:0,timer:"00:00",avatar:data.profile.avatar_url,displayName:data.profile.display_name||"Creator",profileFollowers:Number(data.profile.followers||0),profileLikes:Number(data.profile.likes_total||0),offline:false,offlineBehavior:"hold",status:sim.active?"TESTDATEN":(data.live.connected&&!data.live.stale?"CHAT LIVE":"CHAT VORSCHAU"),chatMessages:events.map(e=>({id:e.id,actor:e.actor_name,avatar:e.actor_avatar||"",message:e.payload?.message||"",isBot:e.payload?.is_bot===true,createdAt:e.created_at})),...eventData(events.at(-1)||null)};
 }
 const manualCounterMode=d.mode==="manual_counter",manualTimerMode=d.mode==="manual_timer",timerMode=d.mode==="timer";
 if(sourceKind==="static"){
  const goal=Number(config?.settings?.goal||1);
  return {current:0,goal,remaining:goal,percent:0,timer:"00:00",avatar:"",displayName:"Creator",profileFollowers:0,profileLikes:0,offline:false,offlineBehavior:"hold",status:"FREIES OVERLAY",...eventData(null)};
 }
 const offline=sourceKind==="live_bridge"&&(!data.live.connected||data.live.stale),behavior=config?.settings?.offlineBehavior||"hold";
 let raw=0;
 if(manualTimerMode){
  const base=Math.max(0,Number(config?.settings?.manualTimerSeconds||0));
  const running=Boolean(config?.settings?.manualTimerRunning);
  const updated=config?.settings?.manualTimerUpdatedAt?new Date(config.settings.manualTimerUpdatedAt).getTime():0;
  const elapsed=running&&Number.isFinite(updated)&&updated>0?Math.max(0,Math.floor((Date.now()-updated)/1000)):0;
  raw=Math.min(359999,base+elapsed);
 }
 else if(manualCounterMode||sourceKind==="manual")raw=Math.max(0,Number(config?.settings?.manualValue||0));
 else if(timerMode){const started=data.live.started_at?new Date(data.live.started_at).getTime():0;if(Number.isFinite(started)&&started>0){const freshness=Math.max(data.live.last_event_at?new Date(data.live.last_event_at).getTime():0,data.live.bridge_heartbeat_at?new Date(data.live.bridge_heartbeat_at).getTime():0,data.live.updated_at?new Date(data.live.updated_at).getTime():0),end=offline&&behavior==="hold"?(Number.isFinite(freshness)&&freshness>0?Math.min(Date.now(),Math.max(started,freshness)):started):Date.now();raw=Math.max(0,Math.floor((end-started)/1000))}}
 else raw=readMetric(metric,data);
 const current=state.testValue==null?(offline&&behavior==="zero"?0:raw):state.testValue,goal=Number(config?.settings?.goal||d.default_goal||1000);
 let ev=null;if(d.mode==="alert"||d.mode==="latest"){const expected=d.event_type||config?.data?.eventType||"follow",sim=simulatorState();ev=sim.active?(sim.lastEvents?.[expected]||null):(state.testEvent===false?null:(state.testEvent||sampleEvent(expected)))}
 const status=simulatorActive()?"TESTDATEN":manualTimerMode?(config?.settings?.manualTimerRunning?"LÄUFT":"PAUSE"):manualCounterMode||sourceKind==="manual"?"MANUELL":sourceKind==="profile"?(data.profile.connected?"PROFIL":"OFFLINE"):(sourceKind==="hybrid"?"CREATOR SUITE":(data.live.connected&&!data.live.stale?(data.live.provider==="simulator"?"SIMULATOR":"LIVE"):(data.bridge.online?"BRIDGE READY":"OFFLINE / STALE")));
 return {current,goal,remaining:Math.max(0,goal-current),percent:goal>0?Math.max(0,Math.min(100,Math.round(current/goal*100))):0,timer:fmtTimer(current),avatar:sourceKind==="manual"?"":data.profile.avatar_url,displayName:sourceKind==="manual"?(state.me?.display_name||"Creator"):(data.profile.display_name||"Creator"),profileFollowers:sourceKind==="manual"?0:Number(data.profile.followers||0),profileLikes:sourceKind==="manual"?0:Number(data.profile.likes_total||0),offline,offlineBehavior:behavior,status,...eventData(ev)};
}
function selectionIds(){const valid=new Set((state.config?.elements||[]).map(e=>e.id));state.selectedIds=(state.selectedIds||[]).filter(id=>valid.has(id));if(state.selectedId&&valid.has(state.selectedId)&&!state.selectedIds.includes(state.selectedId))state.selectedIds.push(state.selectedId);return state.selectedIds}
function getSelectedElements(){const ids=new Set(selectionIds());return (state.config?.elements||[]).filter(e=>ids.has(e.id))}
function setSelection(ids=[],primary=null){const valid=new Set((state.config?.elements||[]).map(e=>e.id));state.selectedIds=[...new Set(ids)].filter(id=>valid.has(id));state.selectedId=primary&&valid.has(primary)?primary:(state.selectedIds.at(-1)||null);if(state.selectedId&&!state.selectedIds.includes(state.selectedId))state.selectedIds.push(state.selectedId)}
function clearSelection(){state.selectedId=null;state.selectedIds=[];renderLayers();renderProperties();renderCanvas()}
function quickBindingValue(e){const value=e.type==="text"?(e.data?.text||""):(e.data?.format||"");return quickBindings.some(x=>x[0]===value)?value:"custom"}
function renderWidgetHtml(config,data,mini=false,animate=false){if(!config)return"";return CFSWidgetRenderer.renderElements(config,data,{prefix:"ws-render",animate});}
function ensureOutputs(){
  state.config.outputs=state.config.outputs||{};
  for(const key of ["obs","tiktok_vertical","landscape"]){
    state.config.outputs[key]={...CFSWidgetRenderer.defaultOutput(key,state.config),...(state.config.outputs[key]||{})};
  }
}
function outputLabel(key){return {obs:"Widget Original",tiktok_vertical:"TikTok LIVE · 9:16",landscape:"OBS Streaming · 16:9"}[key]||key}
function outputUrl(key){
  return state.widget?.source_urls?.[key] || (key==="obs" ? state.widget?.source_url : "");
}
function renderOutputInspector(){
  if(!state.config)return;
  ensureOutputs();
  const key=state.outputProfile||"obs";
  const out=state.config.outputs[key];
  const scene=CFSWidgetRenderer.profileScene(state.config,key);
  $("#wsOutputProfile").value=key;
  $("#wsOutputPlacementFields").hidden=key==="obs";
  $("#wsOutputAnchor").value=out.anchor;
  $("#wsOutputX").value=out.offsetX;
  $("#wsOutputY").value=out.offsetY;
  $("#wsOutputScale").value=out.scale;
  $("#wsOutputSafeArea").checked=out.safeArea!==false;
  $("#wsOutputDimensions").textContent=key==="obs"
    ?`${state.config.canvas.width} × ${state.config.canvas.height} · intrinsisch`
    :`${scene.width} × ${scene.height} · ${Math.round(scene.placement.scale*100)}%`;
  const live=state.widget?.status==="live";
  $("#wsOutputStatus").textContent=live?"VERÖFFENTLICHT":"ENTWURF";
  $("#wsOutputStatus").className=live?"live":"";
  const url=live?outputUrl(key):"";
  $("#wsOutputUrl").value=url||"";
  $("#wsOpenOutput").href=url||"#";
  $("#wsOpenOutput").classList.toggle("disabled",!url);
  $('[data-action="copy-output"]').disabled=!url;
}
function renderPreviewScene(profile=state.previewProfile||"obs"){
  if(!state.config)return;
  const d=def(state.widget?.widget_type);
  state.previewProfile=profile;
  const shell=$("#wsPreviewViewport"),sceneEl=$("#wsPreviewScene"),canvas=$("#wsPreviewCanvas"),safe=$("#wsPreviewSafeArea");
  const spec=CFSWidgetRenderer.profileScene(state.config,profile);
  const maxW=Math.min(960,Math.max(320,window.innerWidth-96));
  const maxH=Math.min(660,Math.max(260,window.innerHeight-220));
  const previewScale=Math.min(1,maxW/spec.width,maxH/spec.height);
  shell.style.width=Math.max(1,Math.round(spec.width*previewScale))+"px";
  shell.style.height=Math.max(1,Math.round(spec.height*previewScale))+"px";
  sceneEl.style.transform=`scale(${previewScale})`;
  sceneEl.style.transformOrigin="top left";
  CFSWidgetRenderer.mountScene({scene:sceneEl,stage:canvas,config:state.config,data:runtimeData(state.config),profile,animate:true,prefix:"ws-render"});
  safe.hidden=!spec.safeArea;
  if(spec.safeArea&&spec.safeMargins){
    safe.style.left=spec.safeMargins.x+"px";
    safe.style.top=spec.safeMargins.y+"px";
    safe.style.right=spec.safeMargins.x+"px";
    safe.style.bottom=spec.safeMargins.y+"px";
  }
  $("#wsPreviewProfileLabel").textContent=(profile==="obs"?"OBS Browser Source · Originalgröße":outputLabel(profile))+(simulatorActive()?" · TESTDATEN":"");
  $("#wsPreviewProfileSize").textContent=`${spec.width} × ${spec.height} · ${Math.round(previewScale*100)}% Vorschau`;
  $$('[data-preview-profile="tiktok_vertical"]').forEach(button=>button.hidden=false);
  $$('[data-preview-profile]').forEach(button=>button.classList.toggle("active",button.dataset.previewProfile===profile));
}

function boardProfileSpec(profile=state.boardProfile){return profile==="tiktok_vertical"?{key:"tiktok_vertical",label:"TikTok · 9:16",width:1080,height:1920}:{key:"landscape",label:"OBS · 16:9",width:1920,height:1080}}
function boardStorageKey(profile=state.boardProfile){const account=state.me?.account||{};return `cfs_stream_board_v3_${account.id||account.email||"creator"}_${profile}`}
function previousBoardStorageKey(profile=state.boardProfile){const account=state.me?.account||{};return `cfs_stream_board_v2_${account.id||account.email||"creator"}_${profile}`}
function legacyBoardStorageKey(){const account=state.me?.account||{};return `cfs_stream_board_v1_${account.id||account.email||"creator"}`}
function defaultSceneTransition(){return {type:"cut",duration_ms:0,easing:"smooth"}}
function normalizeSceneTransition(input={}){const source=input&&typeof input==="object"?input:{},types=new Set(["cut","fade","dissolve","slide_left","slide_right","slide_up","zoom"]),easings=new Set(["smooth","ease","ease_in_out","linear"]),type=types.has(String(source.type||""))?String(source.type):"cut",easing=easings.has(String(source.easing||""))?String(source.easing):"smooth",raw=Number(source.duration_ms??source.durationMs),duration_ms=type==="cut"?0:Math.round(Math.max(120,Math.min(2500,Number.isFinite(raw)?raw:450)));return {type,duration_ms,easing}}
function sceneTransitionEasingCss(key){return {smooth:"cubic-bezier(.16,1,.3,1)",ease:"ease",ease_in_out:"ease-in-out",linear:"linear"}[key]||"cubic-bezier(.16,1,.3,1)"}
function sceneTransitionFrames(type){if(type==="fade")return[{opacity:0},{opacity:1}];if(type==="dissolve")return[{opacity:0,filter:"blur(14px)"},{opacity:1,filter:"blur(0px)"}];if(type==="slide_left")return[{opacity:.2,transform:"translateX(9%)"},{opacity:1,transform:"translateX(0)"}];if(type==="slide_right")return[{opacity:.2,transform:"translateX(-9%)"},{opacity:1,transform:"translateX(0)"}];if(type==="slide_up")return[{opacity:.2,transform:"translateY(8%)"},{opacity:1,transform:"translateY(0)"}];if(type==="zoom")return[{opacity:0,transform:"scale(1.055)"},{opacity:1,transform:"scale(1)"}];return null}
function previewBoardTransition(){const layout=loadBoardLayout(),transition=normalizeSceneTransition(layout.transition),node=$("#wsBoardViewport");if(!node)return;if(transition.type==="cut"){message("Schnitt hat keine Animationsdauer.");return}if(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){message("Transitions-Vorschau ist wegen reduzierter Bewegung deaktiviert.");return}const frames=sceneTransitionFrames(transition.type);if(!frames||typeof node.animate!=="function"){message("Übergang kann in diesem Browser nicht animiert werden.","warn");return}node.getAnimations?.().forEach(animation=>animation.cancel());node.animate(frames,{duration:transition.duration_ms,easing:sceneTransitionEasingCss(transition.easing),fill:"both"})}
function syncBoardTransitionControls(layout=loadBoardLayout()){layout.transition=normalizeSceneTransition(layout.transition);const t=layout.transition,type=$("#wsBoardTransition"),duration=$("#wsBoardTransitionDuration"),durationValue=$("#wsBoardTransitionDurationValue"),ease=$("#wsBoardTransitionEase"),preview=$('[data-action="preview-board-transition"]');if(type&&document.activeElement!==type)type.value=t.type;if(duration){if(document.activeElement!==duration)duration.value=String(t.type==="cut"?450:t.duration_ms||450);duration.disabled=t.type==="cut"}if(durationValue)durationValue.textContent=t.type==="cut"?"0 ms":`${t.duration_ms} ms`;if(ease){if(document.activeElement!==ease)ease.value=t.easing;ease.disabled=t.type==="cut"}if(preview)preview.disabled=t.type==="cut"}
function defaultBoardLayout(profile=state.boardProfile){return {version:3,profile,background:"gameplay",canvasBackground:"transparent",confirmedAt:null,sceneId:null,sceneName:profile==="tiktok_vertical"?"TikTok Main":"OBS Main",dirty:false,snap:true,grid:true,safeArea:true,gridSize:24,transition:defaultSceneTransition(),items:{}}}
function boardInstanceId(widgetId="widget"){const safe=String(widgetId).replace(/[^a-z0-9_-]/gi,"").slice(0,24)||"widget";return `slot_${safe}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`}
function normalizeBoardZ(layout){const entries=Object.entries(layout.items||{}).sort((a,b)=>(Number(a[1]?.zIndex)||0)-(Number(b[1]?.zIndex)||0));entries.forEach(([id,item],index)=>{item.zIndex=index;layout.items[id]=item});return layout}
function normalizeBoardLayout(raw,profile=state.boardProfile){
 const base=defaultBoardLayout(profile),source=raw&&typeof raw==="object"?raw:{};base.background=["gameplay","dark","camera"].includes(source.background)?source.background:"gameplay";base.canvasBackground=String(source.canvasBackground||"transparent").slice(0,80);base.confirmedAt=source.confirmedAt||null;base.sceneId=source.sceneId||null;base.sceneName=String(source.sceneName||base.sceneName).slice(0,120);base.dirty=source.dirty===true;base.snap=source.snap!==false;base.grid=source.grid!==false;base.safeArea=source.safeArea!==false;base.gridSize=Math.max(8,Math.min(80,Number(source.gridSize)||24));base.transition=normalizeSceneTransition(source.transition);
 const oldItems=source.items&&typeof source.items==="object"?source.items:{};
 Object.entries(oldItems).forEach(([key,value],index)=>{const item=value&&typeof value==="object"?value:{};const widgetId=String(item.widgetId||item.widget_id||(source.version===3?"":key)||"");if(!widgetId||!boardWidget(widgetId))return;let instanceId=source.version===3?String(key):boardInstanceId(widgetId);while(base.items[instanceId])instanceId=boardInstanceId(widgetId);base.items[instanceId]={widgetId,x:Number(item.x||0),y:Number(item.y||0),scale:Math.max(.1,Math.min(5,Number(item.scale||1))),visible:item.visible!==false,locked:item.locked===true,opacity:Math.max(0,Math.min(1,Number(item.opacity??1))),rotation:Math.max(-360,Math.min(360,Number(item.rotation||0))),zIndex:Number.isFinite(Number(item.zIndex??item.z_index))?Number(item.zIndex??item.z_index):index}});
 return normalizeBoardZ(base)
}
function loadBoardLayout(profile=state.boardProfile){
 if(state.boardLayouts?.[profile]){state.boardLayouts[profile]=normalizeBoardLayout(state.boardLayouts[profile],profile);state.boardLayout=state.boardLayouts[profile];return state.boardLayout}
 let parsed=null;
 try{parsed=JSON.parse(localStorage.getItem(boardStorageKey(profile))||"null");if(!parsed)parsed=JSON.parse(localStorage.getItem(previousBoardStorageKey(profile))||"null");if(!parsed&&profile==="landscape")parsed=JSON.parse(localStorage.getItem(legacyBoardStorageKey())||"null")}catch{}
 const layout=normalizeBoardLayout(parsed,profile);state.boardLayouts=state.boardLayouts||{};state.boardLayouts[profile]=layout;state.boardLayout=layout;persistBoardLayout(profile);return layout
}
function persistBoardLayout(profile=state.boardProfile){const layout=state.boardLayouts?.[profile]||state.boardLayout||defaultBoardLayout(profile);try{localStorage.setItem(boardStorageKey(profile),JSON.stringify(layout));localStorage.removeItem(previousBoardStorageKey(profile));if(profile==="landscape")localStorage.removeItem(legacyBoardStorageKey())}catch{} }
function boardWidget(id){if(state.widget&&String(state.widget.id)===String(id))return {...state.widget,draft_config:state.config||state.widget.draft_config};return state.widgets.find(w=>String(w.id)===String(id))||null}
function boardConfig(widgetId){const w=boardWidget(widgetId);return w?(w.draft_config||w.published_config||null):null}
function boardRuntime(widgetId,config){const w=boardWidget(widgetId);if(!w||!config)return{};const oldWidget=state.widget,oldTestValue=state.testValue,oldTestEvent=state.testEvent;state.widget=w;state.testValue=null;state.testEvent=null;const data=runtimeData(config);state.widget=oldWidget;state.testValue=oldTestValue;state.testEvent=oldTestEvent;return data}
function boardEntries(layout=loadBoardLayout()){return Object.entries(layout.items||{}).filter(([,item])=>!!boardWidget(item.widgetId)).sort((a,b)=>(Number(a[1].zIndex)||0)-(Number(b[1].zIndex)||0))}
function boardWidgetInstances(widgetId,layout=loadBoardLayout()){return boardEntries(layout).filter(([,item])=>String(item.widgetId)===String(widgetId))}
function boardDefaultPlacement(widgetId){const config=boardConfig(widgetId)||{canvas:{width:600,height:120}},layout=loadBoardLayout(),count=boardEntries(layout).length,p=boardProfileSpec(),cw=Number(config.canvas?.width||600),ch=Number(config.canvas?.height||120),cols=p.key==="landscape"?2:1,col=count%cols,row=Math.floor(count/cols)%6,maxWidgetW=p.key==="landscape"?760:820,maxWidgetH=p.key==="landscape"?180:240,scale=Math.min(1,maxWidgetW/Math.max(1,cw),maxWidgetH/Math.max(1,ch)),x=p.key==="landscape"?120+col*930:Math.max(40,(p.width-cw*scale)/2),y=p.key==="landscape"?90+row*220:140+row*270;return {widgetId:String(widgetId),x:Math.max(24,x),y:Math.max(24,y),scale,visible:true,locked:false,opacity:1,rotation:0,zIndex:count}}
function ensureBoardWidget(widgetId,{forceNew=false}={}){const layout=loadBoardLayout();if(!boardWidget(widgetId))return null;const existing=!forceNew?boardWidgetInstances(widgetId,layout)[0]:null;if(existing)return existing[0];const instanceId=boardInstanceId(widgetId);layout.items[instanceId]=boardDefaultPlacement(widgetId);normalizeBoardZ(layout);return instanceId}
function removeBoardWidgetInstances(widgetId){const layout=loadBoardLayout();for(const[id,item]of Object.entries(layout.items||{}))if(String(item.widgetId)===String(widgetId))delete layout.items[id];if(state.boardSelectedId&&!layout.items[state.boardSelectedId])state.boardSelectedId=null;normalizeBoardZ(layout)}
function boardBackgroundLabel(key){return {gameplay:"Gameplay",dark:"Dunkel",camera:"Kamera"}[key]||"Gameplay"}
function boardSelectedItem(){return state.boardSelectedId?loadBoardLayout().items?.[state.boardSelectedId]||null:null}
function boardSelectedWidget(){const item=boardSelectedItem();return item?boardWidget(item.widgetId):null}
function boardMarkDirty({persist=true}={}){const layout=loadBoardLayout();layout.confirmedAt=null;layout.dirty=true;if(persist)persistBoardLayout();return layout}
function boardSafeAreaSpec(profile=state.boardProfile){return profile==="tiktok_vertical"?{top:160,right:180,bottom:300,left:72,label:"EMPFOHLENE 9:16 SAFE AREA"}:{top:54,right:96,bottom:54,left:96,label:"EMPFOHLENE 16:9 SAFE AREA"}}
function fitStreamBoard(){const viewport=$("#wsBoardViewport"),scene=$("#wsBoardScene");if(!viewport||!scene||$("#wsStreamBoardModal")?.hidden)return;const p=boardProfileSpec(),aw=Math.max(280,viewport.clientWidth-24),ah=Math.max(180,viewport.clientHeight-24),scale=Math.min(aw/p.width,ah/p.height);state.boardScale=scale;const displayW=p.width*scale,displayH=p.height*scale;scene.style.width=`${p.width}px`;scene.style.height=`${p.height}px`;scene.style.left=`${Math.max(0,(viewport.clientWidth-displayW)/2)}px`;scene.style.top=`${Math.max(0,(viewport.clientHeight-displayH)/2)}px`;scene.style.transform=`scale(${scale})`;scene.style.transformOrigin="top left";viewport.style.setProperty("--ws-board-display-width",`${Math.round(displayW)}px`);viewport.style.setProperty("--ws-board-display-height",`${Math.round(displayH)}px`)}
function clampBoardItem(item,config){const p=boardProfileSpec(),cw=Number(config?.canvas?.width||600)*item.scale,ch=Number(config?.canvas?.height||120)*item.scale;item.x=Math.max(0,Math.min(Math.max(0,p.width-cw),Number(item.x)||0));item.y=Math.max(0,Math.min(Math.max(0,p.height-ch),Number(item.y)||0))}
function boardSnapCoordinate(value,layout=loadBoardLayout()){if(!layout.snap)return Math.round(value);const size=Math.max(8,Number(layout.gridSize)||24);return Math.round(value/size)*size}
function boardSceneById(id){return state.scenes.find(scene=>String(scene.id)===String(id))||null}
function boardSceneNeedsPublish(scene){if(!scene?.published_config)return true;try{return JSON.stringify(scene.draft_config||null)!==JSON.stringify(scene.published_config||null)}catch{return true}}
function boardSceneConfig(layout=loadBoardLayout()){const p=boardProfileSpec(layout.profile||state.boardProfile);return {version:1,profile:p.key,canvas:{width:p.width,height:p.height,background:layout.canvasBackground||"transparent",safe_area:layout.safeArea!==false},transition:normalizeSceneTransition(layout.transition),items:boardEntries(layout).map(([instanceId,item],index)=>({id:String(instanceId).slice(0,80),widget_id:String(item.widgetId),visible:item.visible!==false,x:Math.round(Number(item.x||0)),y:Math.round(Number(item.y||0)),scale:Math.round(Number(item.scale||1)*1000)/1000,opacity:Math.max(0,Math.min(1,Number(item.opacity??1))),rotation:Math.max(-360,Math.min(360,Number(item.rotation||0))),z_index:index,locked:item.locked===true}))}}
function boardWidgetNeedsPublish(w){if(!w||w.status!=="live"||!w.published_config)return true;const draft=(state.widget&&String(state.widget.id)===String(w.id)?state.config:w.draft_config)||null;try{return JSON.stringify(draft||null)!==JSON.stringify(w.published_config||null)}catch{return true}}
function boardDraftWidgets(layout=loadBoardLayout()){const seen=new Set();return boardEntries(layout).map(([,item])=>boardWidget(item.widgetId)).filter(Boolean).filter(w=>{const id=String(w.id);if(seen.has(id))return false;seen.add(id);return boardWidgetNeedsPublish(w)})}
function boardDataRequirements(layout=loadBoardLayout()){let needsLive=false,needsProfile=false;for(const[,item]of boardEntries(layout)){const w=boardWidget(item.widgetId),d=w?def(w.widget_type):null;if(!d)continue;if(d.source_kind==="live_bridge")needsLive=true;if(d.source_kind==="profile")needsProfile=true}return {needsLive,needsProfile,ready:(!needsLive||!!state.live.connected&&!state.live.stale)&&(!needsProfile||!!state.tiktok.connected)}}
function boardReadiness(layout=loadBoardLayout()){const entries=boardEntries(layout),drafts=boardDraftWidgets(layout),scene=layout.sceneId?boardSceneById(layout.sceneId):null,hasPublished=!!scene?.published_config,serverOpen=!!scene&&boardSceneNeedsPublish(scene),sceneReady=hasPublished&&!serverOpen&&!layout.dirty,widgetsReady=entries.length>0&&!drafts.length,data=boardDataRequirements(layout),launcherOnline=!!state.bridge.online,vertical=state.boardProfile==="tiktok_vertical";let title="Noch nicht bereit",hint="Füge zuerst Widgets in dein Stream Board ein.";if(entries.length&&drafts.length){title="Widgets veröffentlichen";hint=`${drafts.length} Widget${drafts.length===1?"":"s"} hat noch keine aktuelle Stream-Version.`}else if(entries.length&&!hasPublished){title="Scene veröffentlichen";hint="Die Anordnung ist vorbereitet. Speichere und veröffentliche das Layout für eine stabile Output-URL."}else if(entries.length&&(layout.dirty||serverOpen)){title="Veröffentlichung aktualisieren";hint="Deine gespeicherte/live Scene enthält noch nicht die neuesten Board-Änderungen."}else if(widgetsReady&&sceneReady&&vertical&&!launcherOnline){title="Vertical Scene bereit";hint="Die Scene ist live. Für den cfs_zockt Local Output den Launcher/PC verbinden."}else if(widgetsReady&&sceneReady){title=vertical?"VERTICAL OUTPUT BEREIT":"OBS BEREIT";hint=data.ready?(vertical?"Scene ist veröffentlicht. Launcher-Status und LIVE-Daten siehst du rechts im Output Check.":"Die Browser-Source-URL ist veröffentlicht und kann in OBS verwendet werden."):"Der Output ist veröffentlicht; mindestens eine benötigte Datenquelle ist aktuell noch offline."}return {entries,drafts,scene,hasPublished,serverOpen,sceneReady,widgetsReady,data,launcherOnline,vertical,title,hint}}
async function refreshBoardScenes(){try{const data=await api("/api/creator/widget-studio/scenes");state.scenes=data.scenes||[];state.sceneLimit=Number(data.limits?.max_scenes||0);return data}catch(e){message("Gespeicherte Stream-Layouts konnten nicht geladen werden: "+e.message,"warn");return null}}
function applySceneToBoard(scene){if(!scene)return;const config=scene.draft_config||scene.published_config;if(!config)return;const unsupported=(config.items||[]).filter(source=>!boardWidget(source.widget_id));if(unsupported.length){message(`„${scene.name||"Scene"}“ enthält ${unsupported.length} Element${unsupported.length===1?"":"e"}, die nur im Scene Studio bearbeitet werden können. Das Stream Board lädt sie deshalb nicht, damit nichts verloren geht.`,"warn");return}state.boardProfile=config.profile==="tiktok_vertical"?"tiktok_vertical":"landscape";const layout=defaultBoardLayout(state.boardProfile);layout.sceneId=scene.id;layout.sceneName=scene.name||layout.sceneName;layout.confirmedAt=scene.updated_at||null;layout.safeArea=config.canvas?.safe_area!==false;layout.canvasBackground=String(config.canvas?.background||"transparent").slice(0,80);layout.transition=normalizeSceneTransition(config.transition);layout.dirty=false;(config.items||[]).forEach((source,index)=>{let instanceId=String(source.id||boardInstanceId(source.widget_id));while(layout.items[instanceId])instanceId=boardInstanceId(source.widget_id);layout.items[instanceId]={widgetId:String(source.widget_id),x:Number(source.x||0),y:Number(source.y||0),scale:Math.max(.1,Math.min(5,Number(source.scale||1))),visible:source.visible!==false,locked:source.locked===true,opacity:Math.max(0,Math.min(1,Number(source.opacity??1))),rotation:Math.max(-360,Math.min(360,Number(source.rotation||0))),zIndex:Number.isFinite(Number(source.z_index))?Number(source.z_index):index}});normalizeBoardZ(layout);state.boardLayouts[state.boardProfile]=layout;state.boardLayout=layout;state.boardSelectedId=boardEntries(layout)[0]?.[0]||null;persistBoardLayout();renderStreamBoard()}
async function loadBoardScene(){const id=$("#wsBoardSceneSelect")?.value;if(!id){message("Wähle zuerst ein gespeichertes Layout aus.","warn");return}const scene=boardSceneById(id);if(!scene)return;applySceneToBoard(scene);message(`„${scene.name}“ geladen.`)}
function newBoardScene(){const layout=loadBoardLayout();layout.sceneId=null;layout.sceneName=state.boardProfile==="tiktok_vertical"?"TikTok Main":"OBS Main";layout.confirmedAt=null;layout.dirty=true;persistBoardLayout();renderStreamBoard();message("Neues Stream-Layout vorbereitet. Deine aktuelle Anordnung bleibt erhalten.")}
async function saveBoardScene({publish=false}={}){const layout=loadBoardLayout(),entries=boardEntries(layout);if(!entries.length){message("Füge zuerst mindestens ein Widget in die Vorschau ein.","warn");return null}const drafts=boardDraftWidgets(layout);if(drafts.length){message(`Vor dem Scene-Speichern ${drafts.length} Widget${drafts.length===1?"":"s"} veröffentlichen: ${drafts.slice(0,3).map(w=>w.name||"Widget").join(", ")}${drafts.length>3?" …":""}`,"warn");return null}const name=String($("#wsBoardSceneName")?.value||layout.sceneName||"Stream Layout").trim().slice(0,120)||"Stream Layout",config=boardSceneConfig(layout);let scene=layout.sceneId?boardSceneById(layout.sceneId):null;try{if(scene){const data=await api(`/api/creator/widget-studio/scenes/${encodeURIComponent(scene.id)}`,{method:"PUT",body:JSON.stringify({name,config,expected_version:scene.version})});scene=data.scene}else{if(state.sceneLimit&&state.scenes.length>=state.sceneLimit){message(`Dein Zugriff erlaubt maximal ${state.sceneLimit} Scenes.`,"danger");return null}const data=await api("/api/creator/widget-studio/scenes",{method:"POST",body:JSON.stringify({name,profile:state.boardProfile,config})});scene=data.scene}layout.sceneId=scene.id;layout.sceneName=scene.name;layout.confirmedAt=new Date().toISOString();layout.dirty=false;persistBoardLayout();await refreshBoardScenes();if(publish){const published=await api(`/api/creator/widget-studio/scenes/${encodeURIComponent(scene.id)}/publish`,{method:"POST",body:JSON.stringify({expected_version:scene.version})});scene=published.scene;await refreshBoardScenes();message(`„${scene.name}“ veröffentlicht. Die Stream-URL ist bereit.`)}else message(`„${scene.name}“ gespeichert.`);renderStreamBoard();return scene}catch(e){message(e.message,"danger");return null}}
async function copyBoardOutput(){const value=$("#wsBoardOutputUrl")?.value;if(!value)return;await copyText(value,"Scene-URL kopiert.")}
function duplicateBoardItem(instanceId=state.boardSelectedId){const layout=loadBoardLayout(),source=layout.items?.[instanceId];if(!source)return;const config=boardConfig(source.widgetId);if(!config)return;const id=boardInstanceId(source.widgetId),maxZ=Math.max(-1,...boardEntries(layout).map(([,item])=>Number(item.zIndex)||0));layout.items[id]={...clone(source),x:Number(source.x||0)+32,y:Number(source.y||0)+32,locked:false,visible:true,zIndex:maxZ+1};clampBoardItem(layout.items[id],config);state.boardSelectedId=id;normalizeBoardZ(layout);boardMarkDirty();renderStreamBoard()}
function removeBoardItem(instanceId=state.boardSelectedId){const layout=loadBoardLayout();if(!instanceId||!layout.items?.[instanceId])return;delete layout.items[instanceId];state.boardSelectedId=boardEntries(layout)[0]?.[0]||null;normalizeBoardZ(layout);boardMarkDirty();renderStreamBoard()}
async function confirmRemoveBoardItem(instanceId=state.boardSelectedId){const layout=loadBoardLayout(),item=layout.items?.[instanceId],widget=item?boardWidget(item.widgetId):null;if(!item)return;const ok=await confirmAction({title:"Widget aus Scene entfernen?",text:`„${widget?.name||"Widget"}“ aus diesem Stream-Layout entfernen?`,detail:"Das Widget selbst bleibt in deiner Bibliothek erhalten.",confirmText:"AUS LAYOUT ENTFERNEN"});if(ok)removeBoardItem(instanceId)}
function toggleBoardItemVisible(instanceId=state.boardSelectedId){const item=loadBoardLayout().items?.[instanceId];if(!item)return;item.visible=item.visible===false;boardMarkDirty();renderStreamBoard()}
function toggleBoardItemLock(instanceId=state.boardSelectedId){const item=loadBoardLayout().items?.[instanceId];if(!item)return;item.locked=!item.locked;boardMarkDirty();renderStreamBoard()}
function moveBoardLayer(direction,instanceId=state.boardSelectedId){const layout=loadBoardLayout(),entries=boardEntries(layout),index=entries.findIndex(([id])=>String(id)===String(instanceId));if(index<0)return;const next=Math.max(0,Math.min(entries.length-1,index+(direction>0?1:-1)));if(next===index)return;const [entry]=entries.splice(index,1);entries.splice(next,0,entry);entries.forEach(([id,item],i)=>{item.zIndex=i;layout.items[id]=item});boardMarkDirty();renderStreamBoard()}
function positionBoardWidget(position){const item=boardSelectedItem();if(!item||item.locked)return;const config=boardConfig(item.widgetId);if(!config)return;const p=boardProfileSpec(),w=Number(config.canvas?.width||600)*item.scale,h=Number(config.canvas?.height||120)*item.scale,margin=p.key==="tiktok_vertical"?48:72;const map={"top-left":[margin,margin],"top-right":[p.width-w-margin,margin],center:[(p.width-w)/2,(p.height-h)/2],"bottom-left":[margin,p.height-h-margin],"bottom-right":[p.width-w-margin,p.height-h-margin]};const pos=map[position];if(!pos)return;item.x=boardSnapCoordinate(pos[0]);item.y=boardSnapCoordinate(pos[1]);clampBoardItem(item,config);boardMarkDirty();renderStreamBoard()}
function renderBoardReadiness(layout,savedScene){const r=boardReadiness(layout),host=$("#wsBoardReadiness");if(!host)return;const setChip=(id,label,stateName)=>{const el=$(id);if(!el)return;el.textContent=label;el.className=stateName||""};$("#wsBoardReadyTitle").textContent=r.title;$("#wsBoardReadyHint").textContent=r.hint;host.classList.toggle("ready",r.widgetsReady&&r.sceneReady);host.classList.toggle("warn",!!r.entries.length&&!(r.widgetsReady&&r.sceneReady));setChip("#wsBoardReadyWidgets",r.widgetsReady?"WIDGETS · LIVE":r.entries.length?`WIDGETS · ${r.drafts.length} OFFEN`:"WIDGETS · FEHLEN",r.widgetsReady?"ok":r.entries.length?"warn":"off");setChip("#wsBoardReadyScene",r.sceneReady?"SCENE · LIVE":r.hasPublished?"SCENE · OFFEN":r.scene?"SCENE · GESPEICHERT":"SCENE · FEHLT",r.sceneReady?"ok":r.scene?"warn":"off");const launcherRequired=r.vertical||r.data.needsLive;setChip("#wsBoardReadyLauncher",launcherRequired?(r.launcherOnline?"LAUNCHER · ONLINE":"LAUNCHER · OFFLINE"):(r.launcherOnline?"LAUNCHER · ONLINE":"LAUNCHER · OPTIONAL"),r.launcherOnline?"ok":launcherRequired?"warn":"neutral");let dataLabel="DATEN · NICHT NÖTIG",dataClass="neutral";if(r.data.needsLive){dataLabel=state.live.connected&&!state.live.stale?"DATEN · LIVE":"DATEN · LIVE OFFLINE";dataClass=state.live.connected&&!state.live.stale?"ok":"warn"}else if(r.data.needsProfile){dataLabel=state.tiktok.connected?"DATEN · PROFIL READY":"DATEN · PROFIL OFFLINE";dataClass=state.tiktok.connected?"ok":"warn"}setChip("#wsBoardReadyData",dataLabel,dataClass)}
function boardNextPlan(layout=loadBoardLayout()){
 const r=boardReadiness(layout),steps=[];
 const push=(key,label,ok,detail)=>steps.push({key,label,ok,detail});
 push("placed","Widgets platziert",r.entries.length>0,r.entries.length?`${r.entries.length} Ebene${r.entries.length===1?"":"n"} im ${boardProfileSpec().label}-Layout.`:"Füge mindestens ein Widget in die Stream-Fläche ein.");
 push("widgets","Widget-Versionen veröffentlicht",r.widgetsReady,r.entries.length?(r.widgetsReady?"Alle verwendeten Widgets haben eine aktuelle Stream-Version.":`${r.drafts.length} verwendete${r.drafts.length===1?"s Widget ist":" Widgets sind"} noch Entwurf oder geändert.`):"Wird geprüft, sobald Widgets platziert sind.");
 push("saved","Layout gespeichert",!!r.scene,r.scene?`„${r.scene.name||layout.sceneName}“ ist als cfs_zockt Scene gespeichert.`:"Speichere die Anordnung als Scene, damit sie auf anderen Geräten wieder verfügbar ist.");
 push("published","Scene veröffentlicht",r.sceneReady,r.sceneReady?"Die stabile Output-URL entspricht dem aktuellen Layout.":r.hasPublished?"Die veröffentlichte Scene ist älter als dein aktueller Stand.":"Die Scene braucht noch eine veröffentlichte Version.");
 const launcherRequired=r.vertical||r.data.needsLive;
 if(launcherRequired)push("launcher","Launcher / PC verbunden",r.launcherOnline,r.launcherOnline?"Heartbeat ist online.":r.vertical?"Für den Vertical Local Output den Creator-PC/Launcher verbinden.":"LIVE-Datenwidgets benötigen die Launcher-Bridge.");
 if(r.data.needsProfile)push("profile","TikTok Profil verbunden",!!state.tiktok.connected,state.tiktok.connected?"Profil-Daten sind verfügbar.":"Mindestens ein Widget benötigt TikTok-Profil-Daten.");
 if(r.data.needsLive)push("live","TikTok LIVE Daten",!!state.live.connected&&!state.live.stale,state.live.connected&&!state.live.stale?"LIVE-Session liefert aktuelle Daten.":"Die Scene ist nutzbar; LIVE-Widgets zeigen erst mit aktiver Session aktuelle Werte.");
 let action={key:"create-widget",label:"WIDGET ERSTELLEN",kind:"primary"},title="Widget hinzufügen",text="Dein Stream Board ist noch leer. Starte mit einem Widget und platziere es anschließend hier.";
 if(r.entries.length&&r.drafts.length){action={key:"open-widget",id:String(r.drafts[0].id),label:"OFFENES WIDGET BEARBEITEN",kind:"primary"};title="Widgets veröffentlichen";text=`${r.drafts.length} verwendete${r.drafts.length===1?"s Widget braucht":" Widgets brauchen"} noch eine aktuelle Stream-Version.`}
 else if(r.entries.length&&!r.scene){action={key:"save-scene",label:"LAYOUT SPEICHERN",kind:"primary"};title="Layout dauerhaft speichern";text="Die Anordnung passt? Speichere sie jetzt als echte cfs_zockt Scene."}
 else if(r.entries.length&&!r.sceneReady){action={key:"publish-scene",label:"SCENE VERÖFFENTLICHEN",kind:"primary"};title=r.hasPublished?"Änderungen veröffentlichen":"Scene veröffentlichen";text=r.hasPublished?"Deine Output-URL läuft noch mit der vorherigen Version. Veröffentliche den aktuellen Stand.":"Veröffentliche die Scene, damit die stabile Output-URL aktiv wird."}
 else if(r.sceneReady&&launcherRequired&&!r.launcherOnline){action={key:"open-bridge",label:"LAUNCHER VERBINDEN",kind:"primary"};title="Launcher verbinden";text=r.vertical?"Die Vertical Scene ist live. Für den lokalen 9:16-Output fehlt nur noch der verbundene Creator-PC.":"Die Scene ist live. Für aktuelle TikTok-LIVE-Daten fehlt die Launcher-Bridge."}
 else if(r.sceneReady&&r.data.needsProfile&&!state.tiktok.connected){action={key:"open-tiktok",label:"TIKTOK ÖFFNEN",kind:"primary"};title="TikTok Profil verbinden";text="Die Scene ist veröffentlicht, aber mindestens ein Widget wartet noch auf Profildaten."}
 else if(r.sceneReady&&r.data.needsLive&&!(state.live.connected&&!state.live.stale)){action={key:"refresh",label:"LIVE-STATUS PRÜFEN",kind:"primary"};title="Auf LIVE-Session warten";text="Output und Verbindung sind vorbereitet. Starte TikTok LIVE und aktualisiere anschließend den Status."}
 else if(r.sceneReady){action={key:"copy-output",label:"OUTPUT-URL KOPIEREN",kind:"primary"};title=r.vertical?"Vertical Output bereit":"OBS Output bereit";text=r.vertical?"Scene und Verbindung sind bereit. Du kannst jetzt mit dem vorgesehenen Vertical-/Local-Output weiterarbeiten.":"Die Scene ist veröffentlicht. Kopiere die URL und füge sie als Browser Source in OBS ein."}
 return {r,steps,action,title,text};
}
function renderBoardNextStep(layout=loadBoardLayout()){
 const host=$("#wsBoardNextStep"),list=$("#wsBoardNextChecklist"),actions=$("#wsBoardNextActions");if(!host||!list||!actions)return;const plan=boardNextPlan(layout);host.classList.toggle("ready",plan.r.sceneReady);$("#wsBoardNextTitle").textContent=plan.title;$("#wsBoardNextText").textContent=plan.text;list.innerHTML=plan.steps.map(step=>`<div class="ws-board-next-item ${step.ok?"done":"open"}"><span>${step.ok?"✓":"→"}</span><div><strong>${esc(step.label)}</strong><small>${esc(step.detail)}</small></div></div>`).join("");actions.innerHTML=`<button type="button" class="btn ${plan.action.kind==="primary"?"primary":""}" data-board-next-action="${esc(plan.action.key)}" ${plan.action.id?`data-widget-id="${esc(plan.action.id)}"`:""}>${esc(plan.action.label)}</button>${plan.r.sceneReady?'<button type="button" class="btn" data-board-next-action="refresh">STATUS AKTUALISIEREN</button>':""}`;$$('[data-board-next-action]',actions).forEach(button=>button.onclick=()=>runBoardNextAction(button.dataset.boardNextAction,button.dataset.widgetId));
}
function renderBoardConnectionGuide(layout=loadBoardLayout()){
 const host=$("#wsBoardConnectionSteps"),title=$("#wsBoardConnectionTitle"),hint=$("#wsBoardConnectionHint");if(!host||!title||!hint)return;
 const r=boardReadiness(layout),p=boardProfileSpec(),steps=[];
 const add=(label,detail,ok=false,optional=false)=>steps.push({label,detail,ok,optional});
 if(r.vertical){
  title.textContent="TikTok / Vertical Output";
  hint.textContent="Die 9:16 Scene wird in cfs_zockt veröffentlicht. Für den lokalen Vertical-Output bleibt der Launcher/PC verbunden.";
  add("Vertical Scene veröffentlichen",r.sceneReady?"Aktuelle 1080 × 1920 Scene ist veröffentlicht.":"Speichern & veröffentlichen, damit der aktuelle Stand als Output verfügbar ist.",r.sceneReady);
  add("Launcher / PC verbinden",r.launcherOnline?"Heartbeat ist online.":"Creator-PC im Launcher per Device-Link verbinden und online lassen.",r.launcherOnline);
  add("Vertical Local Output verwenden",r.sceneReady&&r.launcherOnline?"Scene ist bereit für den vorgesehenen cfs_zockt Local Output.":"Nach Scene-Publish und Launcher-Verbindung den 9:16 Local Output verwenden.",r.sceneReady&&r.launcherOnline);
  if(r.data.needsLive)add("TikTok LIVE Daten",state.live.connected&&!state.live.stale?"LIVE-Events und Werte kommen aktuell an.":"LIVE starten; der Launcher liefert Follow/Like/Gift/Share/Viewer/Chat an die Widgets.",state.live.connected&&!state.live.stale);
  else add("TikTok LIVE Daten","Für die aktuell platzierten Widgets nicht zwingend erforderlich.",true,true);
 }else{
  title.textContent="OBS Browser Source";
  hint.textContent="Für OBS brauchst du nach dem Veröffentlichen nur die stabile Scene-URL. Der Launcher ist nur für Widgets mit TikTok-LIVE-Daten nötig.";
  add("Scene veröffentlichen",r.sceneReady?"Aktuelle 1920 × 1080 Scene ist veröffentlicht.":"Speichern & veröffentlichen, damit die Browser-Source-URL aktiv ist.",r.sceneReady);
  add("URL in OBS einfügen",r.sceneReady?"Quelle → Browser → veröffentlichte cfs_zockt Scene-URL.":"Die URL wird nach dem Publish oben freigeschaltet.",r.sceneReady);
  add("Browser Source auf 1920 × 1080 setzen","Breite 1920 · Höhe 1080. Position und Widgets kommen aus deiner gespeicherten Scene.",r.sceneReady);
  if(r.data.needsLive)add("Launcher für LIVE-Daten",r.launcherOnline?"Launcher ist online.":"Nur für TikTok-LIVE-Widgets: Launcher/Bridge verbinden. Die OBS Browser Source selbst braucht ihn nicht.",r.launcherOnline);
  else add("Launcher","Für diese Scene optional – die Browser Source funktioniert ohne Launcher.",true,true);
 }
 host.innerHTML=steps.map((step,index)=>`<div class="ws-board-connection-step ${step.ok?"done":step.optional?"optional":"open"}"><b>${step.ok?"✓":index+1}</b><div><strong>${esc(step.label)}</strong><small>${esc(step.detail)}</small></div></div>`).join("");
}
async function runBoardNextAction(action,widgetId=""){
 if(action==="create-widget"){closeStreamBoard();if(state.experienceMode==="simple"&&state.typeFilter==="all")state.typeFilter="recommended";showView("create");return}
 if(action==="open-widget"&&widgetId){closeStreamBoard();await openEditor(widgetId);return}
 if(action==="save-scene"){await saveBoardScene({publish:false});return}
 if(action==="publish-scene"){await saveBoardScene({publish:true});return}
 if(action==="open-bridge"){await openBridgeModal();return}
 if(action==="open-tiktok"){window.location.href="/pages/tiktok.html";return}
 if(action==="copy-output"){await copyBoardOutput();return}
 if(action==="refresh"){await refreshLiveStatus();await refreshBoardScenes();renderStreamBoard();message("Output-Status aktualisiert.");return}
}
function renderStreamBoard(){
 const modal=$("#wsStreamBoardModal");if(!modal||modal.hidden)return;const layout=loadBoardLayout(),p=boardProfileSpec(),entries=boardEntries(layout);
 const available=[...state.widgets];if(state.widget&&!available.some(w=>String(w.id)===String(state.widget.id)))available.unshift(state.widget);available.sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"de"));
 $("#wsBoardWidgetCount").textContent=`${entries.length} platziert`;$("#wsBoardLayerCount").textContent=`${entries.length} Ebene${entries.length===1?"":"n"}`;
 $$('[data-board-profile]').forEach(btn=>btn.classList.toggle("active",btn.dataset.boardProfile===state.boardProfile));$("#wsBoardProfileLabel").textContent=`${p.label} · ${p.width} × ${p.height}`;
 const list=$("#wsBoardWidgetList");list.innerHTML=available.length?available.map(w=>{const instances=boardWidgetInstances(w.id,layout),active=instances.length>0,d=def(w.widget_type),needsPublish=boardWidgetNeedsPublish(w),status=!w.published_config?"ENTWURF":needsPublish?"ÄNDERUNGEN OFFEN":"LIVE";return `<button type="button" class="ws-board-widget-choice ${active?"active":""}" data-board-toggle="${esc(w.id)}"><span class="ws-board-widget-check">${active?(instances.length>1?instances.length:"✓"):"+"}</span><span><strong>${esc(w.name||d.label)}</strong><small>${esc(d.short_label||d.label)} · ${status}${instances.length>1?` · ${instances.length}×`:""}</small></span></button>`}).join(""):`<div class="ws-board-empty-list"><strong>Noch keine Widgets.</strong><small>Erstelle zuerst ein Widget im Studio.</small></div>`;
 $$('[data-board-toggle]',list).forEach(btn=>btn.onclick=()=>{const widgetId=btn.dataset.boardToggle,instances=boardWidgetInstances(widgetId,layout);if(instances.length){removeBoardWidgetInstances(widgetId)}else{const instanceId=ensureBoardWidget(widgetId,{forceNew:true});state.boardSelectedId=instanceId}boardMarkDirty();renderStreamBoard()});
 $$('[data-board-background]').forEach(btn=>{btn.classList.toggle("active",btn.dataset.boardBackground===layout.background);btn.onclick=()=>{layout.background=btn.dataset.boardBackground;boardMarkDirty();renderStreamBoard()}});
 const layerList=$("#wsBoardLayerList");layerList.innerHTML=entries.length?[...entries].reverse().map(([id,item])=>{const w=boardWidget(item.widgetId),selected=String(id)===String(state.boardSelectedId);return `<div class="ws-board-layer-row ${selected?"selected":""} ${item.visible===false?"is-hidden":""} ${item.locked?"is-locked":""}"><button type="button" class="ws-board-layer-main" data-board-layer-select="${esc(id)}"><span>${item.visible===false?"○":"●"}</span><span><strong>${esc(w?.name||"Widget")}</strong><small>Ebene ${Number(item.zIndex||0)+1}${item.locked?" · gesperrt":""}</small></span></button><div class="ws-board-layer-actions"><button type="button" data-board-layer-visible="${esc(id)}" title="Ein-/Ausblenden">${item.visible===false?"AN":"AUS"}</button><button type="button" data-board-layer-lock="${esc(id)}" title="Sperren/Entsperren">${item.locked?"FREI":"LOCK"}</button><button type="button" data-board-layer-copy="${esc(id)}" title="In Scene duplizieren">＋</button></div></div>`}).join(""):`<div class="ws-board-empty-list"><strong>Noch keine Ebenen.</strong><small>Füge links ein Widget hinzu.</small></div>`;
 $$('[data-board-layer-select]',layerList).forEach(btn=>btn.onclick=()=>{state.boardSelectedId=btn.dataset.boardLayerSelect;renderStreamBoard()});$$('[data-board-layer-visible]',layerList).forEach(btn=>btn.onclick=()=>toggleBoardItemVisible(btn.dataset.boardLayerVisible));$$('[data-board-layer-lock]',layerList).forEach(btn=>btn.onclick=()=>toggleBoardItemLock(btn.dataset.boardLayerLock));$$('[data-board-layer-copy]',layerList).forEach(btn=>btn.onclick=()=>duplicateBoardItem(btn.dataset.boardLayerCopy));
 const sceneEl=$("#wsBoardScene");sceneEl.dataset.background=layout.background;sceneEl.dataset.profile=state.boardProfile;sceneEl.dataset.grid=layout.grid?"on":"off";sceneEl.style.setProperty("--ws-board-grid-size",`${Math.max(8,Number(layout.gridSize)||24)}px`);const bgText=sceneEl.querySelector('.ws-board-background-layer span');if(bgText)bgText.textContent=`${boardBackgroundLabel(layout.background).toUpperCase()} · ${p.label.toUpperCase()} VORSCHAU`;
 const safe=$("#wsBoardSafeArea"),safeSpec=boardSafeAreaSpec();if(safe){safe.hidden=!layout.safeArea;safe.style.top=`${safeSpec.top}px`;safe.style.right=`${safeSpec.right}px`;safe.style.bottom=`${safeSpec.bottom}px`;safe.style.left=`${safeSpec.left}px`;const label=safe.querySelector("span");if(label)label.textContent=safeSpec.label}
 $("#wsBoardSnapButton")?.classList.toggle("active",layout.snap);$("#wsBoardGridButton")?.classList.toggle("active",layout.grid);$("#wsBoardSafeButton")?.classList.toggle("active",layout.safeArea);
 const items=$("#wsBoardItems");items.innerHTML=entries.filter(([,item])=>item.visible!==false).map(([id,item])=>{const w=boardWidget(item.widgetId),config=boardConfig(item.widgetId);if(!w||!config)return"";clampBoardItem(item,config);const cw=Number(config.canvas?.width||600),ch=Number(config.canvas?.height||120),selected=String(state.boardSelectedId)===String(id);return `<button type="button" class="ws-board-widget ${selected?"selected":""} ${item.locked?"locked":""}" data-board-item="${esc(id)}" style="left:${item.x}px;top:${item.y}px;width:${cw}px;height:${ch}px;opacity:${Math.max(0,Math.min(1,Number(item.opacity??1)))};z-index:${Number(item.zIndex)||0};transform:rotate(${Number(item.rotation||0)}deg) scale(${item.scale});transform-origin:top left" aria-label="${esc(w.name||"Widget")} ${item.locked?"auswählen":"verschieben"}"><span class="ws-board-widget-label">${item.locked?"🔒 ":""}${esc(w.name||"Widget")}</span><span class="ws-board-widget-canvas" style="width:${cw}px;height:${ch}px;background:${esc(config.canvas?.background||"transparent")}">${renderWidgetHtml(config,boardRuntime(item.widgetId,config))}</span></button>`}).join("");
 $$('[data-board-item]',items).forEach(el=>{el.onpointerdown=ev=>{ev.preventDefault();ev.stopPropagation();const id=el.dataset.boardItem,item=layout.items[id];state.boardSelectedId=id;if(!item?.locked){state.boardDrag={id,startX:ev.clientX,startY:ev.clientY,x:item.x,y:item.y,pointerId:ev.pointerId};el.setPointerCapture?.(ev.pointerId)}renderStreamBoard()}});
 const selected=boardSelectedItem(),panel=$("#wsBoardSelectionPanel");panel.hidden=!selected;if(selected){const w=boardSelectedWidget(),config=boardConfig(selected.widgetId);$("#wsBoardSelectedName").textContent=w?.name||"Widget";$("#wsBoardScale").value=String(Math.round(selected.scale*100));$("#wsBoardScale").disabled=!!selected.locked;$("#wsBoardScaleValue").textContent=selected.locked?"GESPERRT":`${Math.round(selected.scale*100)} %`;$("#wsBoardVisibleButton").textContent=selected.visible===false?"EIN":"AUS";$("#wsBoardLockButton").textContent=selected.locked?"ENTSPERREN":"SPERREN";if(config)clampBoardItem(selected,config)}
 const sceneSelect=$("#wsBoardSceneSelect"),profileScenes=state.scenes.filter(s=>(s.profile||s.draft_config?.profile||s.published_config?.profile)===state.boardProfile);$("#wsBoardSceneCount").textContent=String(profileScenes.length);if(sceneSelect){sceneSelect.innerHTML=`<option value="">Neues Layout</option>`+profileScenes.map(s=>{const open=boardSceneNeedsPublish(s),label=s.published_config?(open?"ÄNDERUNGEN OFFEN":"LIVE"):"ENTWURF";return `<option value="${esc(s.id)}" ${String(layout.sceneId||"")===String(s.id)?"selected":""}>${esc(s.name)} · ${label}</option>`}).join("")}
 const quick=$("#wsBoardSceneQuickList");if(quick)quick.innerHTML=profileScenes.length?profileScenes.slice(0,8).map(s=>{const open=boardSceneNeedsPublish(s),status=s.published_config?(open?"OFFEN":"LIVE"):"ENTWURF",active=String(layout.sceneId||"")===String(s.id);return `<button type="button" class="ws-board-scene-quick ${active?"active":""}" data-board-quick-scene="${esc(s.id)}"><span><strong>${esc(s.name)}</strong><small>${esc(status)} · ${esc(p.label)}</small></span><b>${active?"✓":"→"}</b></button>`}).join(""):`<div class="ws-board-empty-list"><strong>Noch kein Layout gespeichert.</strong><small>Dein erstes Layout erscheint nach dem Speichern hier.</small></div>`;if(quick)$$('[data-board-quick-scene]',quick).forEach(btn=>btn.onclick=()=>{const scene=boardSceneById(btn.dataset.boardQuickScene);if(scene)applySceneToBoard(scene)});
 const nameInput=$("#wsBoardSceneName");if(nameInput&&document.activeElement!==nameInput)nameInput.value=layout.sceneName||"";syncBoardTransitionControls(layout);const savedScene=layout.sceneId?boardSceneById(layout.sceneId):null,hasPublished=!!savedScene?.published_config,serverOpen=!!savedScene&&boardSceneNeedsPublish(savedScene),sceneOpen=layout.dirty||serverOpen,liveScene=hasPublished?savedScene:null,output=$("#wsBoardOutput");$("#wsBoardCloudState").textContent=hasPublished?(sceneOpen?"OFFEN":"LIVE"):savedScene?"GESPEICHERT":"LOKAL";$("#wsBoardCloudState").classList.toggle("live",hasPublished&&!sceneOpen);if(output){output.hidden=!savedScene;$("#wsBoardOutputLabel").textContent=state.boardProfile==="landscape"?"OBS BROWSER SOURCE":"TIKTOK / VERTICAL OUTPUT";$("#wsBoardOutputSize").textContent=`${p.width} × ${p.height}`;$("#wsBoardOutputHelp").textContent=hasPublished?(sceneOpen?"Die URL zeigt weiterhin die letzte veröffentlichte Version. Veröffentliche erneut, damit deine aktuellen Ebenen und Positionen live gehen.":state.boardProfile==="landscape"?"In OBS als Browser Source verwenden. Der Launcher ist dafür nicht zwingend nötig.":"Die Vertical Scene ist veröffentlicht. Für den cfs_zockt Local Output den Launcher/PC online lassen."):"Gespeichert, aber noch nicht veröffentlicht. Erst danach ist die stabile Stream-URL aktiv.";$("#wsBoardOutputUrl").value=liveScene?.source_url||"";$("#wsBoardOpenOutput").href=liveScene?.source_url||"#";$("#wsBoardOpenOutput").style.pointerEvents=liveScene?.source_url?"auto":"none"}
 renderBoardReadiness(layout,savedScene);renderBoardNextStep(layout);renderBoardConnectionGuide(layout);
 const drafts=boardDraftWidgets(layout),confirmed=!!layout.confirmedAt;$("#wsBoardStatus").textContent=state.boardPendingPublish?"Letzter Check vor dem Veröffentlichen":drafts.length?`${drafts.length} Widget${drafts.length===1?"":"s"} noch nicht veröffentlicht`:hasPublished&&sceneOpen?"Layout geändert · Veröffentlichung offen":hasPublished?"Layout veröffentlicht":savedScene?"Layout gespeichert":confirmed?"Layout bestätigt":"Noch nicht bestätigt";$("#wsBoardStatusHint").textContent=drafts.length?"Entwürfe dürfen in der Vorschau liegen. Für die echte Scene müssen die verwendeten Widgets zuerst veröffentlicht sein.":"Raster, Safe Area, Sperren und Ebenen sind Studio-Hilfen. Sichtbarkeit und Ebenenreihenfolge werden beim Scene-Speichern übernommen.";$("#wsBoardConfirm").textContent=state.boardPendingPublish?"LAYOUT PASST · WIDGET VERÖFFENTLICHEN":"LAYOUT PASST";
 requestAnimationFrame(fitStreamBoard)
}
async function switchBoardProfile(profile){if(!["landscape","tiktok_vertical"].includes(profile)||profile===state.boardProfile)return;persistBoardLayout();state.boardProfile=profile;state.boardLayout=null;loadBoardLayout(profile);state.boardSelectedId=boardEntries(state.boardLayout)[0]?.[0]||null;renderStreamBoard()}
async function openStreamBoard({widgetId=null,pendingPublish=false}={}){if(state.view==="editor"&&state.widget&&state.config&&!await saveDraft())return;loadBoardLayout();state.boardPendingPublish=!!pendingPublish;if(!state.scenes.length)await refreshBoardScenes();if(widgetId){const instanceId=ensureBoardWidget(widgetId);state.boardSelectedId=instanceId}else if(!state.boardSelectedId){state.boardSelectedId=boardEntries(loadBoardLayout())[0]?.[0]||null}showModal("#wsStreamBoardModal","[data-action=\"close-stream-board\"]");renderStreamBoard()}
function closeStreamBoard(){hideModal("#wsStreamBoardModal");state.boardDrag=null;state.boardPendingPublish=false}
async function resetStreamBoard(){const current=loadBoardLayout();if(!boardEntries(current).length){message("Das Stream Board ist bereits leer.","warn");return}const ok=await confirmAction({title:"Stream Board zurücksetzen?",text:`Alle platzierten Widgets im ${boardProfileSpec().label}-Layout entfernen?`,detail:"Das gespeicherte Scene-Objekt bleibt bestehen, bis du das zurückgesetzte Layout erneut speicherst oder veröffentlichst.",confirmText:"BOARD ZURÜCKSETZEN"});if(!ok)return;const old=loadBoardLayout(),keepScene=old.sceneId,keepName=old.sceneName;state.boardLayouts[state.boardProfile]=defaultBoardLayout(state.boardProfile);state.boardLayouts[state.boardProfile].sceneId=keepScene||null;state.boardLayouts[state.boardProfile].sceneName=keepName||state.boardLayouts[state.boardProfile].sceneName;state.boardLayouts[state.boardProfile].dirty=true;state.boardLayout=state.boardLayouts[state.boardProfile];state.boardSelectedId=null;persistBoardLayout();renderStreamBoard();message("Stream Board für dieses Format zurückgesetzt.","success")}
async function confirmStreamBoard(){const layout=loadBoardLayout();layout.confirmedAt=new Date().toISOString();persistBoardLayout();if(state.boardPendingPublish){state.boardPendingPublish=false;await publishNow();await refreshBoardScenes();renderStreamBoard();if(state.widget?.status==="live")message("Widget veröffentlicht. Jetzt kannst du dein Stream-Layout speichern oder direkt veröffentlichen.");return}renderStreamBoard();message("Stream-Layout bestätigt. Du kannst es jetzt speichern oder veröffentlichen.")}
function onBoardPointerMove(ev){const drag=state.boardDrag;if(!drag)return;const layout=loadBoardLayout(),item=layout.items?.[drag.id];if(!item||item.locked)return;const config=boardConfig(item.widgetId);if(!config)return;const scale=Math.max(.01,state.boardScale||1);item.x=boardSnapCoordinate(drag.x+(ev.clientX-drag.startX)/scale,layout);item.y=boardSnapCoordinate(drag.y+(ev.clientY-drag.startY)/scale,layout);clampBoardItem(item,config);layout.confirmedAt=null;layout.dirty=true;const el=$$('[data-board-item]').find(node=>node.dataset.boardItem===String(drag.id));if(el){el.style.left=`${item.x}px`;el.style.top=`${item.y}px`}}
function onBoardPointerUp(){if(!state.boardDrag)return;state.boardDrag=null;persistBoardLayout();renderStreamBoard()}

async function loadAll(){const [data,sceneData]=await Promise.all([api("/api/creator/widget-studio/widgets"),api("/api/creator/widget-studio/scenes").catch(()=>null)]);state.widgets=data.widgets||[];state.tiktok=data.tiktok||{};state.live=data.live||{};state.bridge=data.bridge||{};state.providers=data.providers||[];state.sessions=data.sessions||[];state.interactions=data.interactions||[];state.registry=data.registry||[];state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]));state.limit=Number(data.limits?.max_widgets||0);state.entitlements=data.entitlements||{};state.access=data.access||null;state.scenes=sceneData?.scenes||[];state.sceneLimit=Number(sceneData?.limits?.max_scenes||0);pruneWidgetShortcuts();if(!state.registryMap[state.selectedType])state.selectedType=state.registry[0]?.key||"follower_goal";$("#wsCreatorName").textContent=state.me.account.display_name||"Creator";$("#wsPlanBadge").textContent=CFS.planLabel(state.me.account.plan);$("#wsTikTokSummary").textContent=state.tiktok.connected?`${state.tiktok.display_name||"TikTok"} · ${fmt(state.tiktok.follower_count)} Follower`:"TikTok nicht verbunden";renderDashboard()}
function renderDashboard(){if(state.view!=="dashboard")return;const total=state.widgets.length,limit=state.limit,liveCount=state.widgets.filter(w=>w.status==="live").length,usage=limit>0?Math.min(100,Math.round(total/limit*100)):0;$("#wsWidgetCount").textContent=`${total} / ${limit||"∞"}`;$("#wsLiveCount").textContent=String(liveCount);$("#wsPlanUsageText").textContent=limit>0?`${usage} % genutzt`:"Kein Limit";$("#wsPlanUsageBar").style.width=usage+"%";$("#wsPlanMeta").textContent=`${CFS.planLabel(state.me?.account?.plan||"free")} Plan · ${Math.max(0,(limit||0)-total)} Plätze verfügbar`;const connected=!!state.tiktok.connected;$("#wsFollowerCount").textContent=connected?`${fmt(state.tiktok.follower_count)} Follower`:"OFFLINE";$("#wsFollowerMeta").textContent=connected?`${fmt(state.tiktok.likes_count||0)} Profil-Likes · ${state.tiktok.display_name||"TikTok"}`:"Verbinde TikTok für Profil-Daten.";const conn=$("#wsTikTokConnection");conn.textContent=connected?"VERBUNDEN":"OFFLINE";conn.className="ws-connection-pill"+(connected?" connected":" offline");$("#wsTikTokOverview").classList.toggle("is-offline",!connected);const avatar=$("#wsDashboardAvatar"),avatarUrl=state.tiktok.avatar_url||"";avatar.innerHTML=avatarUrl?`<img src="${esc(avatarUrl)}" alt="">`:esc((state.tiktok.display_name||"TT").slice(0,2).toUpperCase());const bridgeConfigured=!!state.bridge.configured,bridgeOnline=!!state.bridge.online,liveSession=!!state.live.connected&&!state.live.stale;$("#wsBridgeValue").textContent=liveSession?(state.live.provider==="simulator"?"SIMULATOR":"LIVE VERBUNDEN"):(bridgeOnline?"LAUNCHER ONLINE":(bridgeConfigured?"LAUNCHER OFFLINE":"NICHT EINGERICHTET"));$("#wsBridgeMeta").textContent=liveSession?`${fmt(state.live.likes)} Likes · ${fmt(state.live.gifts_count)} Gifts · ${fmt(state.live.shares)} Shares · ${fmt(state.live.viewers)} Viewer`:(bridgeOnline?`${state.bridge.machine_name||"Creator Suite Launcher"} wartet auf eine LIVE-Session.`:(bridgeConfigured?"Kein aktueller Heartbeat. LIVE-Widgets behandeln den Zustand nach ihrer Offline-Regel.":"Bridge-Schlüssel erstellen, damit der PC-Launcher LIVE-Daten senden kann."));const bc=$("#wsBridgeConnection");bc.textContent=liveSession?(state.live.provider==="simulator"?"TEST":"LIVE"):(bridgeOnline?"READY":(bridgeConfigured?"STALE":"SETUP"));bc.className="ws-connection-pill"+((liveSession||bridgeOnline)?" connected":" offline");$("#wsLiveBridgeOverview").classList.toggle("is-offline",!(liveSession||bridgeOnline));const manage=$("[data-action=\"open-bridge\"]");if(manage)manage.textContent=bridgeConfigured?"VERWALTEN":"EINRICHTEN";const last=state.sessions?.[0];if(last){$("#wsLastSessionTitle").textContent=`${last.status==="live"?"Aktive":"Letzte"} Session · ${last.provider==="simulator"?"Simulator":"Launcher Bridge"}`;$("#wsLastSessionMeta").textContent=`${fmt(last.likes)} Likes · ${fmt(last.gifts_count)} Gifts · ${fmt(last.shares)} Shares · ${fmt(last.followers_gained)} neue Follower · Peak ${fmt(last.viewers_peak)} Viewer`}const q=(state.dashboardQuery||"").trim().toLowerCase();let widgets=[...state.widgets];if(state.dashboardPlatformFilter!=="all")widgets=widgets.filter(w=>isDefInArea(def(w.widget_type),state.dashboardPlatformFilter));if(state.dashboardFilter==="live")widgets=widgets.filter(w=>w.status==="live");if(state.dashboardFilter==="draft")widgets=widgets.filter(w=>widgetLifecycle(w).key!=="live");if(state.dashboardFilter==="favorites"){const favorites=new Set(favoriteWidgetIds());widgets=widgets.filter(w=>favorites.has(String(w.id)))}if(state.dashboardFilter==="recent"){const recent=recentWidgetIds(),order=new Map(recent.map((id,index)=>[id,index]));widgets=widgets.filter(w=>order.has(String(w.id))).sort((a,b)=>(order.get(String(a.id))??999)-(order.get(String(b.id))??999))}if(q)widgets=widgets.filter(w=>`${w.name||""} ${w.template_key||""} ${def(w.widget_type).label}`.toLowerCase().includes(q));if(state.dashboardFilter==="recent"){}else if(state.dashboardSort==="name")widgets.sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"de"));else if(state.dashboardSort==="type")widgets.sort((a,b)=>def(a.widget_type).label.localeCompare(def(b.widget_type).label,"de"));else if(state.dashboardSort==="live")widgets.sort((a,b)=>(b.status==="live")-(a.status==="live")||new Date(b.updated_at)-new Date(a.updated_at));else widgets.sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at));$("#wsEmpty").hidden=total>0;$("#wsNoResults").hidden=!(total>0&&widgets.length===0);const grid=$("#wsWidgetGrid");grid.hidden=widgets.length===0;grid.innerHTML=widgets.map(widgetCard).join("");$$('[data-widget-edit]',grid).forEach(b=>b.onclick=()=>openEditor(b.dataset.widgetEdit));$$('[data-widget-preview]',grid).forEach(b=>b.onclick=()=>showDashboardPreview(b.dataset.widgetPreview));$$('[data-widget-board]',grid).forEach(b=>b.onclick=()=>openStreamBoard({widgetId:b.dataset.widgetBoard}));$$('[data-widget-duplicate]',grid).forEach(b=>b.onclick=()=>duplicateWidget(b.dataset.widgetDuplicate));$$('[data-widget-delete]',grid).forEach(b=>b.onclick=()=>deleteWidget(b.dataset.widgetDelete));$$('[data-widget-copy]',grid).forEach(b=>b.onclick=()=>copyText(b.dataset.url,"OBS URL kopiert."));$$('[data-widget-favorite]',grid).forEach(b=>b.onclick=()=>toggleWidgetFavorite(b.dataset.widgetFavorite));const favCount=$("#wsFavoriteCount"),recentCount=$("#wsRecentCount");if(favCount)favCount.textContent=String(favoriteWidgetIds().filter(id=>state.widgets.some(w=>String(w.id)===id)).length);if(recentCount)recentCount.textContent=String(recentWidgetIds().filter(id=>state.widgets.some(w=>String(w.id)===id)).length);const draftCount=state.widgets.filter(w=>widgetLifecycle(w).key!=="live").length,publishedCount=liveCount,draftEl=$("#wsDraftCount"),publishedEl=$("#wsPublishedCount");if(draftEl)draftEl.textContent=String(draftCount);if(publishedEl)publishedEl.textContent=String(publishedCount);const simpleWidget=$("#wsSimpleWidgetStatus"),simpleTikTok=$("#wsSimpleTikTokStatus"),simpleLive=$("#wsSimpleLiveStatus"),continueMeta=$("#wsSimpleContinueMeta");if(simpleWidget)simpleWidget.textContent=`${total} Widget${total===1?"":"s"} · ${publishedCount} live`;if(simpleTikTok)simpleTikTok.textContent=connected?"TikTok verbunden":"TikTok noch offline";if(simpleLive)simpleLive.textContent=liveSession?"LIVE-Session aktiv":bridgeOnline?"LIVE-Daten bereit":bridgeConfigured?"Launcher offline":"LIVE-Daten noch nicht eingerichtet";if(continueMeta){const recent=recentWidgetIds(),recentWidget=recent.map(id=>state.widgets.find(w=>String(w.id)===String(id))).find(Boolean)||[...state.widgets].sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at))[0];continueMeta.textContent=recentWidget?`${recentWidget.name||def(recentWidget.widget_type).label} öffnen`:"Noch kein Widget · neu starten"}const brandMeta=$("#wsSimpleBrandMeta"),brand=currentBrandProfile();if(brandMeta)brandMeta.textContent=brand.creatorName?`${brand.creatorName} · ${brand.font}`:"Farben, Schrift & Logo";$$('[data-dashboard-filter]').forEach(b=>b.classList.toggle("active",b.dataset.dashboardFilter===state.dashboardFilter));$$('[data-dashboard-platform]').forEach(b=>b.classList.toggle("active",b.dataset.dashboardPlatform===state.dashboardPlatformFilter));const search=$("#wsWidgetSearch");if(search&&search.value!==state.dashboardQuery)search.value=state.dashboardQuery;const sort=$("#wsWidgetSort");if(sort&&sort.value!==state.dashboardSort)sort.value=state.dashboardSort}
function widgetCard(w){
 const config=w.draft_config||{},d=def(w.widget_type),r=runtimeData(config),life=widgetLifecycle(w),tpl=templates.find(t=>t.key===w.template_key),size=`${config.canvas?.width||600} × ${config.canvas?.height||120}`,isGoal=d.mode==="goal"||d.mode==="goal_alert",eventMode=d.mode==="alert"||d.mode==="latest"||d.mode==="chat",manualMode=d.mode==="manual_counter",manualTimerMode=d.mode==="manual_timer",timerMode=d.mode==="timer"||manualTimerMode,sourceOk=d.source_kind==="static"||d.source_kind==="manual"?true:d.source_kind==="profile"?!!state.tiktok.connected:d.source_kind==="hybrid"?true:(!!state.live.connected&&!state.live.stale||!!state.bridge.online),sourceText=d.source_kind==="static"?"FREI":d.source_kind==="manual"?"MANUELL":d.source_kind==="profile"?(state.tiktok.connected?"PROFIL READY":"PROFIL OFFLINE"):d.source_kind==="hybrid"?"CREATOR SUITE":(state.live.connected&&!state.live.stale?"LIVE DATA":state.bridge.online?"BRIDGE READY":"LIVE DATA OFFLINE"),primary=eventMode?`${eventLabel(d.event_type)} · ${d.mode==="alert"?"EVENT QUEUE":d.mode==="chat"?"LIVE CHAT":"LATEST"}`:isGoal?`${fmt(r.current)} / ${fmt(r.goal)}`:timerMode?r.timer:fmt(r.current),favorite=isWidgetFavorite(w.id);
 return `<article class="ws-widget-card ws-widget-card-v2 lifecycle-${life.key} ${!sourceOk?"source-offline":""}"><div class="ws-widget-card-preview"><div class="ws-widget-preview-top"><div class="ws-widget-preview-status"><span class="ws-status ${life.key}">${esc(life.label)}</span><span class="ws-source-health ${sourceOk?"ok":"warn"}">${sourceText}</span></div><div class="ws-widget-preview-tools"><button class="ws-widget-favorite ${favorite?"active":""}" type="button" data-widget-favorite="${esc(w.id)}" title="${favorite?"Favorit entfernen":"Zu Favoriten"}" aria-label="${favorite?"Favorit entfernen":"Zu Favoriten"}">${favorite?"★":"☆"}</button><span class="ws-widget-size">${esc(size)}</span></div></div><button class="ws-widget-preview-button" type="button" data-widget-preview="${esc(w.id)}"><div class="ws-widget-preview-inner" style="width:${Number(config.canvas?.width||600)}px;height:${Number(config.canvas?.height||120)}px;--ws-card-preview-scale:${Math.min(.82,500/Number(config.canvas?.width||600),132/Number(config.canvas?.height||120)).toFixed(4)}">${renderWidgetHtml(config,r,true)}</div><span class="ws-preview-hover"><b>VORSCHAU</b><small>Widget groß ansehen</small></span></button></div><div class="ws-widget-card-body"><div class="ws-widget-card-heading"><div><span class="ws-widget-kind">${esc(d.short_label||d.label)}</span><span class="ws-platform-badge ${platformForDef(d)}">${esc(platformMeta[platformForDef(d)]?.badge||"WIDGET")}</span><h3>${esc(w.name)}</h3></div><span class="ws-template-label">${esc(tpl?.name||w.template_key)}</span></div><div class="ws-widget-lifecycle-line ${life.key}"><strong>${esc(life.detail)}</strong>${life.key==="pending"?'<small>Erneut veröffentlichen, sobald die Änderung in den Stream soll.</small>':life.key==="draft"?'<small>Dein Entwurf ist gespeichert und noch nicht im Stream sichtbar.</small>':'<small>Entwurf und veröffentlichte Stream-Version sind identisch.</small>'}</div><div class="ws-widget-progress-info"><div><span>${eventMode?(d.mode==="chat"?"CHAT-STATUS":"DATENQUELLE"):isGoal?"AKTUELLER FORTSCHRITT":manualTimerMode?"TIMER-STAND":timerMode?"LIVE DAUER":manualMode?"COUNTER-STAND":"AKTUELLER WERT"}</span><strong>${esc(primary)}</strong></div>${isGoal?`<b>${r.percent}%</b>`:""}</div>${isGoal?`<div class="ws-widget-card-progress"><i style="width:${r.percent}%"></i></div>`:`<div class="ws-widget-source-line">${esc(d.source)} · ${esc(r.status)}</div>`}${!sourceOk&&d.source_kind==="live_bridge"?'<div class="ws-widget-warning">LIVE-Daten fehlen. Simulator nutzen oder Launcher Bridge verbinden.</div>':""}<div class="ws-widget-card-footer"><button class="ws-card-primary" type="button" data-widget-edit="${esc(w.id)}">BEARBEITEN</button><div class="ws-card-secondary-actions"><button type="button" data-widget-board="${esc(w.id)}" title="Im Stream Board platzieren">BOARD</button>${w.status==="live"?`<button type="button" data-widget-copy="${esc(w.id)}" data-url="${esc(w.source_url)}" title="Widget URL kopieren">URL</button>`:""}<button type="button" data-widget-duplicate="${esc(w.id)}" title="Widget duplizieren">KOPIE</button><button class="danger" type="button" data-widget-delete="${esc(w.id)}" title="Widget löschen">⋯</button></div></div></div></article>`;
}
function showDashboardPreview(id){const w=state.widgets.find(x=>String(x.id)===String(id));if(!w)return;touchRecentWidget(id);const config=w.draft_config||w.published_config;if(!config)return;const previousWidget=state.widget,previousConfig=state.config;state.widget=w;state.config=clone(config);state.previewProfile="obs";renderPreviewScene("obs");showModal("#wsPreviewModal","[data-action=\"close-preview\"]");state.widget=previousWidget;state.config=previousConfig}
function typeCard(d){
 const profile=d.source_kind==="profile",manual=d.source_kind==="manual",hybrid=d.source_kind==="hybrid",staticMode=d.source_kind==="static",selected=state.selectedType===d.key;
 const sourceClass=staticMode?"static":profile?"profile":manual?"manual":hybrid?"hybrid":"bridge";
 const sourceText=staticMode?"FREI":profile?"TIKTOK PROFIL":manual?"MANUELL":hybrid?"CREATOR SUITE":"TIKTOK LIVE";
 const areas=areasForDef(d),areaLabel=areas.length>1?"TIKTOK + OBS":areas[0]==="obs"?"OBS":"TIKTOK";
 const previewTemplate=templates.find(t=>t.key==="cfs-standard")||templates[0];
 const dataLabel=staticMode?"Keine Plattformdaten":d.event_type?eventLabel(d.event_type)+" Event":d.metric?metricLabel(d.metric):manual?"Manuell steuerbar":"Stream-Daten";
 return `<button class="ws-widget-type-card ${selected?"selected":""}" type="button" data-widget-type="${esc(d.key)}"><div class="ws-type-card-icon">${typeIcon(d)}</div><div class="ws-type-card-main"><div class="ws-type-card-top"><strong>${esc(d.label)}</strong><span class="ws-source-kind ${sourceClass}">${sourceText}</span></div><div class="ws-type-areas"><span>${areaLabel}</span><small>${esc(dataLabel)}</small></div><p>${esc(d.description)}</p><small>${esc(modeLabel(d))}</small></div><div class="ws-type-card-preview"><span>VORSCHAU</span><div>${templatePreview(previewTemplate,false,d)}</div></div>${d.minimum_plan&&d.minimum_plan!=="free"?`<span class="ws-type-plan">${esc(d.minimum_plan.toUpperCase())}</span>`:""}${selected?'<span class="ws-type-selected">✓</span>':""}</button>`
}
function staticTemplatePreview(d,t,large=false){
 const cls=`ws-preset-widget ws-preset-${t.tone}${large?" is-large":""}`,kind=d.static_kind||"free",format=d.static_format||"";
 if(t.tone==="blank"){const name=kind==="camera"?`Kamera-Rahmen ${format||""}`:kind==="scene_frame"?`Stream-Rahmen ${format||""}`:kind==="screen"?d.label:d.label||"Freies Stream-Canvas";return `<div class="ws-blank-preview"><div class="ws-blank-plus">+</div><strong>${esc(name)}</strong><small>Leeres, frei gestaltbares Canvas</small></div>`}
 if(kind==="camera")return `<div class="${cls} ws-preset-camera format-${format.replace(":","-")}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-camera-frame"><i></i><b></b><span>CAM ${esc(format)}</span></div><small>TRANSPARENTER KAMERA-RAHMEN</small></div>`;
 if(kind==="scene_frame")return `<div class="${cls} ws-preset-scene-frame format-${format.replace(":","-")}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-scene-outline"><i></i><b></b><span>STREAM ${esc(format)}</span></div><small>TRANSPARENTER SZENEN-RAHMEN</small></div>`;
 if(kind==="lower_third")return `<div class="${cls} ws-preset-lower-third" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><i></i><div><strong>CHRISTOPHER</strong><small>cfs_zockt · CREATOR</small></div></div>`;
 if(kind==="social_bar")return `<div class="${cls} ws-preset-social-bar" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><strong>@cfs_zockt</strong><span>TIKTOK</span><span>DISCORD</span><small>COMMUNITY</small></div>`;
 if(kind==="header")return `<div class="${cls} ws-preset-header" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><strong>HEUTIGER STREAM</strong><span>CHALLENGE · COMMUNITY · GAMING</span></div>`;
 if(kind==="sidebar")return `<div class="${cls} ws-preset-sidebar" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><strong>cfs_zockt</strong><i></i><span>STREAM INFO</span><small>GAME<br>COMMUNITY<br>SOCIALS</small></div>`;
 if(kind==="screen"){const key=d.static_screen||"starting",title=key==="brb"?"BIN GLEICH ZURÜCK":key==="ending"?"DANKE FÜRS ZUSCHAUEN":key==="offline"?"STREAM IST OFFLINE":"STREAM STARTET GLEICH",sub=key==="ending"?"BIS ZUM NÄCHSTEN STREAM":key==="offline"?"COMMUNITY · TERMINE · UPDATES":"COMMUNITY · GAMING · STREAM";return `<div class="${cls} ws-preset-screen" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><span>cfs_zockt</span><strong>${esc(title)}</strong><i></i><small>${esc(sub)}</small></div>`}
 return `<div class="${cls} ws-preset-static" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><span>FREIES OVERLAY</span><strong>MEIN STREAM</strong><small>Text · Rahmen · Bilder · Branding</small></div>`;
}
function templatePreview(t,large=false,widgetDef=null){const d=widgetDef||def(),isGoal=d.mode==="goal"||d.mode==="goal_alert",eventMode=d.mode==="alert"||d.mode==="latest",progress="64%",cls=`ws-preset-widget ws-preset-${t.tone}${large?" is-large":""}`,label=d.short_label||d.label;if(d.mode==="static")return staticTemplatePreview(d,t,large);if(d.mode==="chat")return `<div class="${cls} ws-preset-chat" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-chat-head"><span>${esc(label)}</span><b>TIKTOK CHAT</b></div><div class="ws-preset-chat-line"><i></i><div><strong>stream_supporter</strong><small>Hi Chat! Wie läuft der Stream?</small></div></div><div class="ws-preset-chat-line"><i></i><div><strong>gaming_fan</strong><small>Das Overlay sieht stark aus 🔥</small></div></div></div>`;if(t.tone==="blank")return `<div class="ws-blank-preview"><div class="ws-blank-plus">+</div><strong>Eigene Gestaltung</strong><small>Leeres Canvas</small></div>`;if(eventMode){const ev=d.event_type==="gift"?"stream_supporter · 5× Rose":d.event_type==="share"?"live_supporter hat geteilt":"stream_fan folgt dir jetzt";return `<div class="${cls} ws-preset-event" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-event-badge">${esc(label)}</div><div class="ws-preset-event-row"><span class="ws-preset-event-avatar">${typeIcon(d)}</span><div><strong>${esc(ev)}</strong><small>${d.mode==="alert"?"EVENT QUEUE · ANIMIERT":"LETZTES LIVE EVENT"}</small></div></div></div>`}if(d.mode==="goal_alert")return `<div class="${cls} ws-preset-goal-alert" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><span>ZIEL ERREICHT</span><strong>GESCHAFFT!</strong><small>10.000 / 10.000</small></div>`;const value=isGoal?"1.284 / 2.000":d.mode==="timer"?"42:18":d.mode==="manual_timer"?"12:30":d.key==="wins_counter"?"7":d.key==="deaths_counter"?"3":d.mode==="manual_counter"?"12":"1.284",previewDataLabel=d.mode==="timer"?"LIVE TIMER":d.mode==="manual_timer"?"STREAM TIMER":d.mode==="manual_counter"?"MANUELL":metricLabel(d.metric);if(t.tone==="minimal")return `<div class="${cls}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-row"><span>${esc(label)}</span><strong>${value}</strong></div>${isGoal?`<div class="ws-preset-track"><i style="width:${progress}"></i></div>`:""}</div>`;if(t.tone==="compact")return `<div class="${cls}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-compact-icon">${typeIcon(d)}</div><div class="ws-preset-compact-copy"><span>${esc(label)}</span><strong>${value}</strong>${isGoal?`<div class="ws-preset-track"><i style="width:${progress}"></i></div>`:"<small>LIVE DATA</small>"}</div></div>`;if(t.tone==="wide")return `<div class="${cls}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-wide-label"><span>${esc(label)}</span><strong>${isGoal?"64%":"LIVE"}</strong></div><div class="ws-preset-wide-main"><strong>${value}</strong>${isGoal?`<div class="ws-preset-track"><i style="width:${progress}"></i></div><span>2.000</span>`:`<div class="ws-preset-track"><i style="width:100%"></i></div><span>${esc(d.source)}</span>`}</div></div>`;if(t.tone==="glass")return `<div class="${cls}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-glass-orb"></div><div class="ws-preset-row"><span>${esc(label)}</span><strong>${value}</strong></div>${isGoal?`<div class="ws-preset-track"><i style="width:${progress}"></i></div><small>64% erreicht</small>`:`<small>${esc(d.source)}</small>`}</div>`;if(t.tone==="neon")return `<div class="${cls}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-neon-top"><span>${esc(label)}</span><b>${d.source_kind==="profile"?"PROFIL":"LIVE"}</b></div><div class="ws-preset-row"><strong>${value}</strong>${isGoal?"<span>von 2.000</span>":`<span>${esc(previewDataLabel)}</span>`}</div>${isGoal?`<div class="ws-preset-track"><i style="width:${progress}"></i></div>`:""}</div>`;return `<div class="${cls}" style="--preset-accent:${t.accent};--preset-bg:${t.bg}"><div class="ws-preset-brand">cfs_zockt</div><div class="ws-preset-row"><span>${esc(label)}</span><strong>${value}</strong></div>${isGoal?`<div class="ws-preset-track"><i style="width:${progress}"></i></div><div class="ws-preset-foot"><span>64% erreicht</span><span>+716 bis Ziel</span></div>`:`<div class="ws-preset-foot"><span>${esc(d.source)}</span><span>LIVE DATA</span></div>`}</div>`}
function staticKindMeta(d){
 const kind=d.static_kind||"free",format=d.static_format||"";
 if(kind==="camera")return {icon:"▣",title:`Transparenter Kamera-Rahmen ${format}`,note:"Lege die veröffentlichte Browser Source in OBS über deine normale Kameraquelle. Die Mitte bleibt transparent; Rahmen, Glow, Farben und Effekte sind frei anpassbar.",preview:`Kamera-Overlay ${format} · transparent`,data:"Keine Daten · transparenter Kamera-Rahmen"};
 if(kind==="scene_frame")return {icon:"⌗",title:`Transparenter Stream-Rahmen ${format}`,note:"Dieser Rahmen liegt als Browser Source über deiner Szene. Gameplay, Kamera und andere Quellen bleiben darunter sichtbar.",preview:`Szenen-Rahmen ${format} · transparent`,data:"Keine Daten · transparenter Szenen-Rahmen"};
 if(kind==="screen")return {icon:"▤",title:"Fertige Stream-Szene",note:"Start-, Pausen-, End- und Offline-Screens sind reine Design-Szenen ohne Plattformdaten. Texte, Bilder, Farben, Rahmen und Animationen kannst du vollständig anpassen.",preview:"Fertige Stream-Szene · frei gestaltbar",data:"Keine Daten · statische Stream-Szene"};
 if(kind==="lower_third")return {icon:"▬",title:"Nameplate / Lower Third",note:"Fertige Namensleiste für Creator-Name, Game, Rolle oder Hinweis. Alle Inhalte bleiben frei editierbar.",preview:"Branding-Leiste · frei editierbar",data:"Keine Daten · Branding-Overlay"};
 if(kind==="social_bar")return {icon:"@",title:"Social Bar",note:"Statische Social- und Community-Leiste ohne automatische Plattformdaten. Texte und Plattformnamen bestimmst du selbst.",preview:"Social Bar · manuelle Texte",data:"Keine Daten · Social Branding"};
 if(kind==="header")return {icon:"▔",title:"Stream Header",note:"Schmale Infoleiste am oberen Szenenrand – z. B. für Session-Titel, Challenge oder Branding.",preview:"Header · statische Stream-Info",data:"Keine Daten · Header-Overlay"};
 if(kind==="sidebar")return {icon:"▌",title:"Stream Sidebar",note:"Vertikale Infospalte für Socials, Regeln, Challenges oder statische Hinweise.",preview:"Sidebar · statische Stream-Info",data:"Keine Daten · Sidebar-Overlay"};
 return {icon:"◇",title:"Keine Plattformdaten",note:"Freies Design für Text, Bilder, Rahmen, Socials und Branding. Nutzbar in TikTok LIVE oder OBS.",preview:"Freies Stream-Canvas",data:"Keine Plattformdaten"};
}
function converterDefinitions(platform=state.converterPlatform){
 return state.registry.filter(d=>providerForDef(d)===platform&&d.available!==false&&!['static','manual'].includes(String(d.source_kind||'')));
}
function converterDefaultType(platform){const preferred={tiktok:["follower_goal","live_like_goal","follow_alert"],twitch:["twitch_follow_alert","twitch_latest_follower","twitch_live_timer"]}[platform]||[];const defs=converterDefinitions(platform);return preferred.find(key=>defs.some(d=>d.key===key))||defs[0]?.key||""}
function normalizeConverterTarget(value){const v=String(value||"widget").toLowerCase();return["widget","overlay","camera","scene"].includes(v)?v:"widget"}
function converterImageAllowed(asset){return asset?.media_type==="image"&&["image/png","image/jpeg","image/webp"].includes(String(asset?.mime_type||"").toLowerCase())&&!asset?.animated}
function converterTargetLabel(value=state.converterTarget){return{widget:"Live-Widget",overlay:"Overlay",camera:"Kamera-Rahmen",scene:"Stream-Rahmen"}[normalizeConverterTarget(value)]||"Live-Widget"}
function normalizeConverterFrameFormat(value,target=state.converterTarget){const allowed=normalizeConverterTarget(target)==="camera"?["auto","16:9","9:16","1:1"]:["auto","16:9","9:16"];const v=String(value||"auto");return allowed.includes(v)?v:"auto"}
function inferredConverterFormat(asset,target=state.converterTarget){const aw=Number(asset?.width||0),ah=Number(asset?.height||0);if(aw>0&&ah>0){const ratio=aw/ah;if(normalizeConverterTarget(target)==="camera"){if(ratio<.8)return"9:16";if(ratio>1.18)return"16:9";return"1:1"}return ratio<1?"9:16":"16:9"}return state.converterPlatform==="tiktok"?"9:16":"16:9"}
function converterFrameOptions(target=state.converterTarget){return normalizeConverterTarget(target)==="camera"?[["auto","Automatisch aus Bild"],["16:9","16:9 · Landscape"],["9:16","9:16 · Portrait"],["1:1","1:1 · Square"]]:[["auto","Automatisch aus Bild"],["16:9","16:9 · Landscape"],["9:16","9:16 · Portrait"]]}
function converterStaticCanvas(target,asset,requested=state.converterFrameFormat){const mode=normalizeConverterTarget(target),format=mode==="overlay"?"auto":normalizeConverterFrameFormat(requested,mode);if(mode==="overlay"&&asset?.width&&asset?.height){const aw=Math.max(1,Number(asset.width)||1),ah=Math.max(1,Number(asset.height)||1),scale=Math.min(1,1920/aw,1920/ah);return{width:Math.max(64,Math.round(aw*scale)),height:Math.max(64,Math.round(ah*scale)),format:inferredConverterFormat(asset,"camera")}}const resolved=format==="auto"?inferredConverterFormat(asset,mode):format,sizes={"16:9":{width:1920,height:1080},"9:16":{width:1080,height:1920},"1:1":{width:1080,height:1080}},spec=sizes[resolved]||sizes["16:9"];return{width:spec.width,height:spec.height,format:resolved}}
function converterTargetNote(target=state.converterTarget,asset=null){const mode=normalizeConverterTarget(target);if(mode==="widget")return state.converterPlatform==="twitch"?"Twitch zeigt nur echte Twitch-Typen. Ein Gesamt-Follower-Ziel wird nicht angeboten, solange dafür keine autoritative Datenquelle vorhanden ist.":"TikTok zeigt nur TikTok-Typen – inklusive Follower Goal, LIVE-Ziele, Counter und Alerts.";if(mode==="overlay")return"Für Overlays kannst du einen einfarbigen, zusammenhängenden Randhintergrund transparent machen. Das Ergebnis bleibt bearbeitbar.";if(mode==="camera")return"Kamera-Rahmen erhalten automatisch eine echte transparente Mitte. Die Breite und Ecken kannst du unten anpassen.";return"Stream-Rahmen erhalten automatisch eine transparente Mitte. Die Szene bleibt darunter sichtbar."}
function renderConverterBundles(){const select=$("#wsConverterBundle"),button=$("#wsConverterBundleCreate");if(!select)return;select.innerHTML=`<option value="">Einzeldatei / Plattform-Widget</option>`+(state.converterBundles||[]).map(bundle=>`<option value="${esc(bundle.id)}" ${String(bundle.id)===String(state.converterBundleId)?"selected":""}>${esc(bundle.name)} · ${Number(bundle.element_count||bundle.elements?.length||0)} Elemente</option>`).join("");select.value=state.converterBundleId||"";select.disabled=!state.converterBundles.length;if(button){button.disabled=state.converterBundleBusy||!state.converterBundleId;button.textContent=state.converterBundleBusy?"WIRD UMWANDELT …":"BUNDLE UMWANDELN"}}
async function loadConverterBundles(){try{const data=await api("/api/creator/universal-builder");state.converterBundles=Array.isArray(data.bundles)?data.bundles:[];renderConverterBundles()}catch(error){state.converterBundles=[];renderConverterBundles()}}
function renderDesignWorldControls(){const world=$('#wsConverterDesignWorld'),color=$('#wsConverterDesignColor');if(!world||!color)return;world.innerHTML='<option value="">Eigenes Design / CFS Standard</option>';color.innerHTML='<option value="">Eigene Akzentfarbe / Standard</option>';const meta=$('#wsConverterDesignMeta');if(meta)meta.textContent='Eigene Medien und Akzentfarben bilden die Stilbasis. Vorgefertigte Streamdesignpakete sind nicht Bestandteil des Projekts.';}
function selectedDesignAccent(){return '';}
function renderPackagePreview(){const host=$('#wsPackagePreview'),status=$('#wsPackageStatus');if(!host)return;const name='Eigenes Asset / CFS Standard';const labels={widgets:'LIVE WIDGET',overlays:'OVERLAY',camera:'KAMERA-RAHMEN',scene:'SZENENRAHMEN'};const selected=[...document.querySelectorAll('[data-package-output]:checked')].map(x=>x.dataset.packageOutput);host.innerHTML=selected.length?selected.map(key=>`<article style="--package-accent:${esc(selectedDesignAccent()||'#20c7ff')}"><strong>${labels[key]}</strong><span>${esc(name)}</span><small>Vorschau · noch nicht gespeichert</small></article>`).join(''):'<article><strong>Keine Ausgabe gewählt</strong><span>Wähle mindestens ein Paket-Element.</span></article>';if(status)status.textContent=`${selected.length} Paketbestandteil${selected.length===1?'':'e'} · ${name}`}
async function savePackageDraft(){const selected=[...document.querySelectorAll('[data-package-output]:checked')].map(x=>x.dataset.packageOutput);if(!selected.length){message('Wähle mindestens ein Paket-Element.','warn');return}const packageDraft={name:'Eigenes Widget-Paket',world:'',color:'',outputs:selected,preview:{design:'custom',color:''}};try{const data=await api('/api/creator/widget-studio/packages',{method:'POST',body:JSON.stringify(packageDraft)});$('#wsPackageStatus').textContent=`Paket „${data.package?.name||packageDraft.name}“ dauerhaft in deiner Bibliothek gespeichert.`;message('Paket in der Bibliothek gespeichert.','success')}catch(error){try{const list=JSON.parse(localStorage.getItem('cfs_widget_packages')||'[]');list.unshift({...packageDraft,id:`package-${Date.now()}`,created_at:new Date().toISOString(),local_only:true});localStorage.setItem('cfs_widget_packages',JSON.stringify(list.slice(0,50)));$('#wsPackageStatus').textContent='Server nicht erreichbar · Paket lokal als Entwurf gespeichert.';message('Paket lokal gespeichert.','warn')}catch{message(error.message||'Paket konnte nicht gespeichert werden.','danger')}}}
function applyPricingPrototype(){const plans=['free','creator','pro'];const pricing={};for(const plan of plans){const price=$(`[data-price-input="${plan}"]`)?.value||'0,00',limit=Math.max(1,Number($(`[data-limit-input="${plan}"]`)?.value||0));pricing[plan]={price,limit};const value=$(`[data-price-value="${plan}"]`),limitOut=$(`[data-price-limit="${plan}"]`);if(value)value.textContent=price.replace('.',',')+' €';if(limitOut)limitOut.textContent=String(limit)}try{localStorage.setItem('cfs_widget_pricing_prototype',JSON.stringify(pricing));$('#wsPricingApplyStatus').textContent='Preistabelle übernommen und lokal gespeichert.';message('Preistabelle übernommen.','success')}catch{message('Preistabelle konnte nicht gespeichert werden.','danger')}}
function restorePricingPrototype(){try{const pricing=JSON.parse(localStorage.getItem('cfs_widget_pricing_prototype')||'null');if(!pricing)return;for(const plan of ['free','creator','pro']){if(pricing[plan]?.price)$(`[data-price-input="${plan}"]`).value=pricing[plan].price;if(pricing[plan]?.limit)$(`[data-limit-input="${plan}"]`).value=pricing[plan].limit}applyPricingPrototype()}catch{}}
function renderWidgetConverter(){
 const box=$("#wsWidgetConverter");if(!box)return;const platform=state.converterPlatform,target=normalizeConverterTarget(state.converterTarget);state.converterTarget=target;if(!state.converterBundleId){try{state.converterBundleId=new URLSearchParams(location.search).get("bundle")||""}catch{}}if(!state.converterBundles.length&&!state.converterBundleLoading){state.converterBundleLoading=true;loadConverterBundles().finally(()=>{state.converterBundleLoading=false})}
 $$('[data-converter-platform]',box).forEach(button=>{const active=button.dataset.converterPlatform===platform;button.classList.toggle("active",active);button.setAttribute("aria-pressed",active?"true":"false")});
 $$('[data-converter-target]',box).forEach(button=>{const active=button.dataset.converterTarget===target;button.classList.toggle("active",active);button.setAttribute("aria-pressed",active?"true":"false")});
 const defs=converterDefinitions(platform);if(!defs.some(d=>d.key===state.converterType))state.converterType=converterDefaultType(platform);
 const ownImages=state.assets.filter(converterImageAllowed),asset=ownImages.find(a=>String(a.id)===String(state.converterAssetId));
 if(String(state.converterCompareAssetId)!==String(asset?.id||"")){state.converterCompareAssetId=String(asset?.id||"");state.converterCompareOriginal=false}
 const originalPreview=$("#wsConverterOriginalPreview");if(originalPreview){const source=asset?.url||"";if(originalPreview.getAttribute("src")!==source){if(source)originalPreview.src=source;else originalPreview.removeAttribute("src")}}
 syncConverterComparison();
 const meta=$("#wsConverterLibraryMeta"),hint=$("#wsConverterLibraryHint");if(meta)meta.textContent=`${ownImages.length} Bilder in deiner Bibliothek`;if(hint)hint.textContent=asset?`${asset.name||asset.original_name||"Bild"} ist aktuell ausgewählt und bleibt zusätzlich in deiner Bibliothek.`:"Dateien bleiben geordnet in deiner Medienbibliothek und können mehrfach verwendet werden.";
 const librarySearch=$("#wsConverterLibrarySearch"),libraryCount=$("#wsConverterLibraryResults");
 const picker=window.CFSR35ImagePicker;
 const imageSearch=librarySearch?.value||"";
 const matches=picker?picker.search(ownImages,imageSearch,state.converterAssetId):{items:ownImages,matches:ownImages.length,total:ownImages.length,selectedOutside:false};
 const librarySelect=$("#wsConverterLibrarySelect");if(librarySelect){librarySelect.innerHTML='<option value="">Bild auswählen …</option>'+matches.items.map(a=>`<option value="${esc(a.id)}">${esc(a.name||a.original_name||"Eigenes Bild")}</option>`).join('');librarySelect.value=ownImages.some(a=>String(a.id)===String(state.converterAssetId))?String(state.converterAssetId):"";}
 if(libraryCount)libraryCount.textContent=imageSearch?`${matches.matches} von ${matches.total} Bildern gefunden${matches.selectedOutside?" · Auswahl bleibt erhalten":""}`:`${matches.total} Bilder verfügbar`;
 const preview=$("#wsConverterAssetPreview");if(preview)preview.innerHTML=asset?`<img src="${esc(asset.url)}" alt=""><div><strong>${esc(asset.name||asset.original_name||"Bild")}</strong><small>${target==="widget"?"Wird als Branding-Bild in das neue Widget eingesetzt.":target==="overlay"?"Wird als Overlay-Entwurf in Original-Proportionen eingesetzt.":`Wird als ${esc(converterTargetLabel(target))} mit transparenter Mitte als PNG vorbereitet.`}</small></div>`:`<span>+</span><div><strong>Logo oder Bild hochladen</strong><small>PNG, JPG oder WebP · Ziehe Dateien auch direkt hier hinein</small></div>`;
 const typeLabel=$("#wsConverterTypeLabel"),typeInfo=$("#wsConverterTypeInfo"),select=$("#wsConverterType"),artField=$("#wsConverterArtModeFieldset"),frameLabel=$("#wsConverterFrameLabel"),frameSelect=$("#wsConverterFrameFormat"),outputNote=$("#wsConverterOutputNote");
 if(target==="widget"){
  if(typeLabel)typeLabel.textContent="WIDGET-TYP";if(typeInfo)typeInfo.textContent="Nur passende LIVE- und Profiltypen werden angeboten.";
  if(select){select.innerHTML=defs.length?defs.map(d=>`<option value="${esc(d.key)}" ${d.key===state.converterType?"selected":""}>${esc(d.label)}</option>`).join(""):`<option value="">Keine verbundenen ${esc(platformMeta[platform]?.label||platform)} Widgets verfügbar</option>`;select.disabled=!defs.length}
  if(artField)artField.hidden=false;if(frameLabel)frameLabel.hidden=true;if(outputNote)outputNote.textContent="Für Live-Widgets wird im nächsten Schritt der passende Widget-Typ gewählt.";
 }else{
  if(typeLabel)typeLabel.textContent="ZIEL";if(typeInfo)typeInfo.textContent=target==="overlay"?"Hier ist kein Live-Typ nötig. CFS erstellt direkt einen freien Overlay-Entwurf.":`Hier ist kein Live-Typ nötig. CFS erstellt direkt einen ${converterTargetLabel(target)}-Entwurf.`;
  if(select){select.innerHTML=`<option value="">${esc(converterTargetLabel(target))} · freier Entwurf</option>`;select.disabled=true}
  if(artField)artField.hidden=true;
  if(frameLabel)frameLabel.hidden=target==="overlay";
  if(frameSelect){const allowed=converterFrameOptions(target);frameSelect.innerHTML=allowed.map(([value,label])=>`<option value="${value}">${label}</option>`).join("");state.converterFrameFormat=normalizeConverterFrameFormat(state.converterFrameFormat,target);frameSelect.value=state.converterFrameFormat}
  if(outputNote){const canvas=converterStaticCanvas(target,asset||{},state.converterFrameFormat),label=target==="overlay"?`Overlay bleibt in ${canvas.width} × ${canvas.height} angelegt.`:`Ausgabeformat: ${canvas.format} · Canvas ${canvas.width} × ${canvas.height}.`;outputNote.textContent=label}
 }
 const note=$("#wsConverterNote");if(note)note.textContent=converterTargetNote(target,asset);
 const artMode=$("#wsMotifStyleLabel");if(artMode)artMode.hidden=state.converterArtMode!=="motif"||target!=="widget";
 const create=$("#wsConverterCreate");if(create){create.disabled=state.converterBusy||!asset||(target==="widget"&&(!state.converterType||!["tiktok","twitch"].includes(platform)));create.textContent=state.converterBusy?"WIRD ERSTELLT …":target==="widget"?"WIDGET ERSTELLEN":target==="overlay"?"OVERLAY ERSTELLEN":"RAHMEN ERSTELLEN"}
 const platformStep=$("#wsConverterPlatformStep");if(platformStep)platformStep.hidden=target!=="widget";
 const imageEditor=$("#wsConverterImageEditor"),frameControls=$("#wsConverterFrameControls"),removeLabel=$("#wsConverterRemoveBgLabel"),removeControls=$("#wsConverterRemoveBgControls");
 if(imageEditor)imageEditor.hidden=target==="widget";if(frameControls)frameControls.hidden=target==="overlay";if(removeLabel)removeLabel.hidden=target!=="overlay";if(removeControls)removeControls.hidden=target!=="overlay"||!state.converterRemoveBg;
 for(const [id,value,unit] of [["Thickness",state.converterThickness," %"],["Radius",state.converterRadius," %"],["Tolerance",state.converterTolerance, ""],["Feather",state.converterFeather, ""]]){const input=$("#wsConverter"+id),output=$("#wsConverter"+id+"Value");if(input&&Number(input.value)!==Number(value))input.value=value;if(output)output.textContent=value+unit}
 const removeInput=$("#wsConverterRemoveBg"),fitInput=$("#wsConverterImageFit");if(removeInput)removeInput.checked=state.converterRemoveBg;if(fitInput)fitInput.value=state.converterImageFit;
 if(target!=="widget"&&state.view==="create")scheduleConverterImagePreview();else{clearTimeout(converterPreviewTimer);converterPreviewRequest++}
 renderConverterBundles();
}
function syncConverterComparison(){
 const original=$("#wsConverterOriginalPreview"),toggle=$("#wsConverterCompareOriginal"),hint=$("#wsConverterCompareHint");
 const hasAsset=!!state.assets.find(a=>String(a.id)===String(state.converterAssetId)&&converterImageAllowed(a));
 const shown=!!(state.converterCompareOriginal&&hasAsset&&state.converterTarget!=="widget");
 if(original){original.hidden=!shown;original.style.objectFit=state.converterImageFit==="contain"?"contain":"cover"}
 if(toggle){toggle.setAttribute("aria-pressed",shown?"true":"false");toggle.textContent=shown?"Ergebnis anzeigen":"Original vergleichen";toggle.disabled=!hasAsset||state.converterTarget==="widget"}
 if(hint)hint.textContent=shown?"Nur die Vorschau zeigt das Original. Der PNG-Export bleibt transparent.":"Schalte kurz zwischen Original und fertigem PNG um.";
}
function resetConverterImageSettings(){
 Object.assign(state,{converterThickness:9,converterRadius:12,converterRemoveBg:false,converterTolerance:35,converterFeather:18,converterImageFit:"cover",converterCompareOriginal:false});
 renderWidgetConverter();
 message("Bildeinstellungen auf die Standardwerte zurückgesetzt. Originaldatei bleibt unverändert.","success");
}
async function uploadConverterAsset(file){if(!file)return;if(!validateStudioDropImage(file,"Widget-Umwandler"))return;if(!["image/png","image/jpeg","image/webp"].includes(String(file.type||"").toLowerCase())){message("Der Widget-Umwandler benötigt ein Bild oder Logo.","warn");return}const asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)return;if(asset.media_type!=="image"){message("Bitte eine Bilddatei verwenden.","warn");return}state.converterAssetId=asset.id;renderWidgetConverter();message(`${asset.name} ist für den Widget-Umwandler bereit.`,"success")}
// Bild-zu-Widget: Der Creator wählt den Bildmodus. Der neue Motiv-Layer bleibt
// dekorativ und darf niemals Live-Werte, Event-Bindings oder Zähler ersetzen.
async function prepareConverterArtwork(asset,{mode=state.converterArtMode,style=state.converterMotifStyle}={}){
 if(mode!=="motif")return {asset,colors:null};
 if(!window.CFSWidgetMotif)throw new Error("Der Motiv-Generator konnte nicht geladen werden. Bitte Seite neu öffnen.");
 const generated=await window.CFSWidgetMotif.makePng(asset.url,{style});
 const derived=await uploadCreatorAsset(generated.file,{quiet:true});
 if(!derived||derived.media_type!=="image")throw new Error("Der transparente Motiv-Layer konnte nicht gespeichert werden. Das Widget wurde nicht erstellt.");
 return {asset:derived,colors:generated.colors};
}
function applyConverterMotif(artwork){
 if(!state.config||!artwork?.asset)return;
 const image=artwork.asset,cw=Math.max(120,Number(state.config.canvas?.width)||600),ch=Math.max(60,Number(state.config.canvas?.height)||120);
 const motif=createStudioElement("image",{name:"Masterbild · transparentes Motiv",src:image.url,assetId:image.id,sourceWidth:image.width||960,sourceHeight:image.height||180,size:{x:0,y:0,width:cw,height:ch},zIndex:Math.min(0,...state.config.elements.map(e=>Number(e.zIndex||0)))-1,style:{objectFit:"fill",borderRadius:0,shadowBlur:0,shadowX:0,shadowY:0}});
 state.config.elements.push(motif);
 const colors=artwork.colors||{},designAccent=selectedDesignAccent();if(colors||designAccent){state.config.elements.filter(e=>e!==motif).forEach(e=>setPaletteOnElement(e,{accent:designAccent||colors.accent,second:colors.secondary,text:colors.text}));}
 commitChange();
}
function addConverterBrandAsset(asset){if(!state.config||!asset)return;const cw=Math.max(120,Number(state.config.canvas?.width)||600),ch=Math.max(60,Number(state.config.canvas?.height)||120),aw=Math.max(1,Number(asset.width)||1),ah=Math.max(1,Number(asset.height)||1),maxW=Math.max(54,Math.min(cw*.22,150)),maxH=Math.max(42,Math.min(ch*.56,90)),scale=Math.min(maxW/aw,maxH/ah,1),width=Math.max(36,Math.round(aw*scale)),height=Math.max(36,Math.round(ah*scale)),size={x:Math.max(10,Math.round(cw*.025)),y:Math.max(8,Math.round((ch-height)/2)),width,height};addElement("image",{name:`Branding · ${asset.name||"Logo"}`,src:asset.url,assetId:asset.id,sourceWidth:asset.width,sourceHeight:asset.height,size,overlay:true})}
// R26: never use the source bitmap itself for frame/overlay drafts. Always
// generate a real transparent PNG and store that derived asset privately.
let converterPreviewTimer=null,converterPreviewRequest=0,converterCachedBitmap=null,converterCachedUrl="";
function converterImageSettings(target=state.converterTarget,asset=null){const spec=converterStaticCanvas(target,asset||{},state.converterFrameFormat);return{target:normalizeConverterTarget(target),width:spec.width,height:spec.height,thickness:state.converterThickness,radius:state.converterRadius,removeBackground:state.converterRemoveBg,feather:state.converterFeather,tolerance:state.converterTolerance,fit:state.converterImageFit}}
async function converterImageBitmap(asset){if(!asset?.url)throw new Error("Bitte ein Bild auswählen.");if(converterCachedBitmap&&converterCachedUrl===asset.url)return converterCachedBitmap;const image=await window.CFSImageConverter.bitmapFromPrivateAsset(asset.url);if(converterCachedBitmap!==image)converterCachedBitmap?.close?.();converterCachedBitmap=image;converterCachedUrl=asset.url;return image}
// Cached final PNG: preview, download and draft use identical pixels and settings.
// Key includes the private asset URL, mode and every visual setting; old work cannot replace a newer key.
let converterPngCache=null,converterPngPending=null;
async function converterPngBlob(asset,target=state.converterTarget){
 if(!window.CFSImageConverter)throw new Error("Der PNG-Umwandler fehlt. Bitte die Seite neu laden.");
 const config=converterImageSettings(target,asset),key=JSON.stringify([asset.id,asset.url,config]);
 if(converterPngCache?.key===key)return converterPngCache.result;
 if(converterPngPending?.key===key)return converterPngPending.promise;
 const pending={key,promise:null};
 pending.promise=(async()=>{
  const bitmap=await converterImageBitmap(asset);
  const canvas=window.CFSImageConverter.render(bitmap,config);
  const quality=window.CFSImageConverter.inspect(canvas,bitmap,config);
  const blob=await window.CFSImageConverter.canvasPng(canvas);
  if(!blob.size)throw new Error("Leeres PNG – der Export wurde abgebrochen.");
  const result={blob,canvas,config,quality};
  if(converterPngPending===pending)converterPngCache={key,result};
  return result;
 })();
 converterPngPending=pending;
 try{return await pending.promise}finally{if(converterPngPending===pending)converterPngPending=null}
}
function scheduleConverterImagePreview(){clearTimeout(converterPreviewTimer);const id=++converterPreviewRequest;if(state.converterTarget==="widget")return;converterPreviewTimer=setTimeout(async()=>{const asset=state.assets.find(a=>String(a.id)===String(state.converterAssetId)&&converterImageAllowed(a)),status=$("#wsConverterPreviewStatus"),details=$("#wsConverterPngDetails"),button=$("#wsConverterDownloadPng");if(!status||!button)return;if(!asset){status.textContent="Bild wählen";button.disabled=true;const q=$("#wsConverterQualityNote");if(q){q.textContent="";q.dataset.quality=""}return}status.textContent="Vorschau wird berechnet …";button.disabled=true;try{const result=await converterPngBlob(asset);if(converterPreviewRequest!==id)return;const preview=$("#wsConverterPngPreview");if(!preview)return;preview.width=result.config.width;preview.height=result.config.height;preview.getContext("2d").drawImage(result.canvas,0,0);status.textContent=result.quality.quality==="ok"?"PNG geprüft · transparent":"PNG erstellt · Qualitätshinweis";
 if(details)details.textContent=`${result.config.width} × ${result.config.height} · ${result.quality.transparentPercent} % vollständig transparent · PNG`;
 const qualityNote=$("#wsConverterQualityNote");if(qualityNote){qualityNote.textContent=result.quality.notes.join(" ")||"Pixelprüfung bestanden · Export und Widget verwenden exakt dasselbe PNG.";qualityNote.dataset.quality=result.quality.quality}
 button.disabled=false;
 }catch(e){if(converterPreviewRequest!==id)return;status.textContent="Vorschau fehlgeschlagen";if(details)details.textContent=e.message;const q=$("#wsConverterQualityNote");if(q){q.textContent="Prüfung nicht möglich – bitte ein anderes Bild auswählen.";q.dataset.quality="check"}button.disabled=true}},230)}
async function downloadConverterPng(){const asset=state.assets.find(a=>String(a.id)===String(state.converterAssetId)&&converterImageAllowed(a));if(!asset){message("Bitte ein eigenes Bild auswählen.","warn");return}const button=$("#wsConverterDownloadPng");if(button)button.disabled=true;try{const{blob}=await converterPngBlob(asset),url=URL.createObjectURL(blob),anchor=document.createElement("a");anchor.href=url;anchor.download=`cfs-${normalizeConverterTarget(state.converterTarget)}-${String(asset.name||"design").replace(/[^a-z0-9_-]/gi,"-").slice(0,48)}.png`;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}catch(e){message(e.message,"danger")}finally{if(button)button.disabled=false}}
async function convertAssetToStaticDraft(){
 const target=normalizeConverterTarget(state.converterTarget),asset=state.assets.find(a=>String(a.id)===String(state.converterAssetId)&&converterImageAllowed(a));
 if(!asset){message("Bitte zuerst ein eigenes Bild wählen.","warn");return}if(state.converterBusy)return;
 state.converterBusy=true;renderWidgetConverter();
 try{
  const requested=converterImageSettings(target,asset);
  const produced=await converterPngBlob(asset,target);
  window.CFSR49Flow.verifyImage(produced,requested);
  if(!window.CFSR49Flow.sameSelection({assetId:asset.id,target,settings:requested},{assetId:state.converterAssetId,target:state.converterTarget,settings:converterImageSettings(state.converterTarget,asset)}))throw new Error("Auswahl oder Bildeinstellungen wurden geändert. Bitte Umwandlung neu starten.");
  const file=new File([produced.blob],`cfs-${target}-${Date.now()}.png`,{type:"image/png"});
  const derived=await uploadCreatorAsset(file,{quiet:true});
  if(!derived||derived.media_type!=="image")throw new Error("Das transparente PNG konnte nicht privat gespeichert werden. Kein Widget wurde erstellt.");
  window.CFSR49Flow.verifyStoredAsset(derived,produced.config);
  if(!window.CFSR49Flow.sameSelection({assetId:asset.id,target,settings:requested},{assetId:state.converterAssetId,target:state.converterTarget,settings:converterImageSettings(state.converterTarget,asset)}))throw new Error("Bildauswahl wurde geändert. Das PNG bleibt in deiner Bibliothek, aber es wurde kein falsches Widget erstellt.");
  const data=await api("/api/creator/widget-studio/widgets",{method:"POST",body:JSON.stringify({widget_type:"obs_overlay",template_key:"blank",requested_platform:"obs",name:`${converterTargetLabel(target)} · ${asset.name||"Brand"}`})});
  state.widgets.unshift(data.widget);if(data.registry){state.registry=data.registry;state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]))}
  await openEditor(data.widget.id,{newWidget:true});
  state.config.canvas.width=produced.config.width;state.config.canvas.height=produced.config.height;state.config.canvas.background="transparent";state.config.elements=[];
  addElement("image",{name:`${converterTargetLabel(target)} · transparentes PNG`,src:derived.url,assetId:derived.id,sourceWidth:derived.width,sourceHeight:derived.height,size:{x:0,y:0,width:produced.config.width,height:produced.config.height},style:{objectFit:"fill",borderRadius:0,shadowBlur:0,shadowX:0,shadowY:0,glowBlur:0},overlay:true});
  if(await saveDraft()!==true)throw new Error("PNG wurde gespeichert, aber der Widget-Entwurf konnte nicht gespeichert werden. Bitte im Editor erneut speichern.");
  window.CFSR49Flow.verifySavedDraft(state.config,derived,produced.config);
  state.editorBaseline=clone(state.config);renderEditor();
  message(`${converterTargetLabel(target)} mit echter Transparenz erstellt. Der Entwurf bleibt privat bis zur Veröffentlichung.`,"success");
 }catch(e){message(e.message,"danger")}finally{state.converterBusy=false;renderWidgetConverter()}
}
async function convertAssetToWidget(){const target=normalizeConverterTarget(state.converterTarget),platform=state.converterPlatform,d=state.registryMap[state.converterType],asset=state.assets.find(a=>String(a.id)===String(state.converterAssetId)&&converterImageAllowed(a));if(target!=="widget"){await convertAssetToStaticDraft();return}if(!["tiktok","twitch"].includes(platform)||!d||providerForDef(d)!==platform){message("Bitte zuerst TikTok oder Twitch und einen dazu passenden Widget-Typ wählen.","warn");return}if(!asset){message("Bitte zuerst ein Logo oder Bild hochladen.","warn");return}if(state.converterBusy)return;const mode=state.converterArtMode,style=state.converterMotifStyle;state.converterBusy=true;renderWidgetConverter();try{const artwork=await prepareConverterArtwork(asset,{mode,style});const data=await api("/api/creator/widget-studio/widgets",{method:"POST",body:JSON.stringify({widget_type:d.key,template_key:defaultTemplateForDef(d),requested_platform:platform,name:`${platformMeta[platform].label} · ${d.label} · ${asset.name||"Brand"}`})});state.widgets.unshift(data.widget);if(data.registry){state.registry=data.registry;state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]))}await openEditor(data.widget.id,{newWidget:true});if(mode==="motif")applyConverterMotif(artwork);else addConverterBrandAsset(asset);if(await saveDraft()!==true)throw new Error("Widget wurde angelegt, aber der Entwurf konnte nicht gespeichert werden. Bitte im Editor erneut speichern.");state.editorBaseline=clone(state.config);renderEditor();message(`${platformMeta[platform].label} ${d.label} wurde mit ${mode==="motif"?"echter Motivfläche und angepassten Farben":"deinem Logo"} erstellt. Die Live-Daten bleiben an den Widget-Typ gebunden.`,"success")}catch(e){message(e.message,"danger")}finally{state.converterBusy=false;renderWidgetConverter()}}

async function convertUniversalBundle(){if(!state.converterBundleId||state.converterBundleBusy)return;state.converterBundleBusy=true;renderConverterBundles();try{const data=await api(`/api/creator/shop/bundles/${encodeURIComponent(state.converterBundleId)}/convert`,{method:"POST",body:JSON.stringify({output_types:["widgets","overlays","tools"]})});await loadAll();await loadConverterBundles();const first=(data.created_widgets||[])[0];if(first?.id)await openEditor(first.id,{newWidget:true});message(`${data.message||"Bundle wurde umgewandelt."} ${data.summary?.created||0} neu erstellt · ${data.summary?.existing||0} bereits vorhanden.`,data.skipped?.length?"warn":"success")}catch(error){message(error.message,"danger")}finally{state.converterBundleBusy=false;renderConverterBundles()}}

const panelTypeCatalog={
 twitch:[
  {key:"about",label:"Über mich",title:"ÜBER MICH",body:"Gaming · LIVE · Community"},
  {key:"social",label:"Socials",title:"SOCIALS",body:"TikTok · Discord"},
  {key:"rules",label:"Regeln",title:"REGELN",body:"Respekt · Fair Play · Kein Spam"},
  {key:"schedule",label:"Streamplan",title:"STREAMPLAN",body:"Meine nächsten LIVE-Zeiten"},
  {key:"setup",label:"Setup",title:"MEIN SETUP",body:"PC · Audio · Gear"},
  {key:"games",label:"Games",title:"MEINE GAMES",body:"Aktuelle Games & Favoriten"},
  {key:"discord",label:"Discord",title:"DISCORD",body:"Community beitreten"},
  {key:"support",label:"Support",title:"SUPPORT",body:"Danke für deinen Support"},
  {key:"contact",label:"Kontakt",title:"KONTAKT",body:"Business & Anfragen"}
 ],
 tiktok:[
  {key:"about",label:"Über mich",title:"ÜBER MICH",body:"Gaming · LIVE · Community"},
  {key:"social",label:"Socials",title:"SOCIALS",body:"Twitch · Discord"},
  {key:"live",label:"LIVE Info",title:"LIVE INFO",body:"Wann & wo ich live bin"},
  {key:"games",label:"Games",title:"MEINE GAMES",body:"Aktuelle Games & Favoriten"},
  {key:"discord",label:"Discord",title:"DISCORD",body:"Community beitreten"},
  {key:"setup",label:"Setup",title:"MEIN SETUP",body:"PC · Audio · Gear"},
  {key:"support",label:"Support",title:"SUPPORT",body:"Danke für deinen Support"},
  {key:"contact",label:"Kontakt",title:"KONTAKT",body:"Business & Anfragen"}
 ]
};
function panelTypes(platform=state.panelPlatform){return panelTypeCatalog[platform]||[]}
function panelTypeDef(platform=state.panelPlatform,key=state.panelType){return panelTypes(platform).find(x=>x.key===key)||panelTypes(platform)[0]||null}
function panelCanvasSpec(platform=state.panelPlatform){return platform==="twitch"?{width:320,height:120,label:"320 × 120 · Twitch Info-Panel"}:{width:720,height:1280,label:"720 × 1280 · TikTok Profil-/Social-Karte"}}
function panelPalette(platform=state.panelPlatform,style=state.panelStyle,accentOverride=state.panelAccent){
 const map={dark:{bg1:"#06111f",bg2:"#0c2035",accent:"#20c7ff",accent2:"#148cff",text:"#f6fbff",muted:"#9db8c9"},clean:{bg1:"#eef7ff",bg2:"#dcefff",accent:"#1678d2",accent2:"#0b5fb8",text:"#071522",muted:"#36566c"},platform:platform==="twitch"?{bg1:"#100a1f",bg2:"#251044",accent:"#9146ff",accent2:"#b88cff",text:"#ffffff",muted:"#d8c8ff"}:{bg1:"#071014",bg2:"#101b20",accent:"#25f4ee",accent2:"#fe2c55",text:"#ffffff",muted:"#b6c9cf"}};const base={...(map[style]||map.platform)};if(/^#[0-9a-f]{6}$/i.test(String(accentOverride||"")))base.accent=String(accentOverride).toLowerCase();return base
}
function roundedRect(ctx,x,y,w,h,r){const rr=Math.max(0,Math.min(r,Math.min(w,h)/2));ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath()}
function panelText(ctx,text,x,y,maxWidth,lineHeight,maxLines=2){const words=String(text||"").split(/\s+/).filter(Boolean);let line="",lines=[];for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);lines=lines.slice(0,maxLines);lines.forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight));}
async function panelAssetBitmap(asset){if(!asset?.url)return null;const response=await fetch(asset.url,{credentials:"same-origin",cache:"no-store"});if(!response.ok)throw new Error("Logo konnte nicht geladen werden.");const blob=await response.blob();if("createImageBitmap" in window)return await createImageBitmap(blob);return await new Promise((resolve,reject)=>{const img=new Image();const url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Logo konnte nicht geladen werden."))};img.src=url})}
function panelDesignVariant(value){const v=String(value||"classic").toLowerCase();return ["classic","split","orbit","frame","signal","minimal"].includes(v)?v:"classic"}
function drawPanelDesignBackdrop(ctx,{design,platform,p,w,h,logoPosition}){
 const small=platform==="twitch",accent=p.accent,accent2=p.accent2;
 if(design==="classic"){
  ctx.globalAlpha=.18;ctx.fillStyle=accent;ctx.beginPath();ctx.arc(w*.92,h*.12,Math.max(w,h)*.18,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;return;
 }
 if(design==="split"){
  const split=small?92:270;ctx.fillStyle=accent;ctx.globalAlpha=.18;ctx.fillRect(logoPosition==="right"?w-split:0,0,split,h);ctx.globalAlpha=1;ctx.fillStyle=accent2;ctx.fillRect(logoPosition==="right"?w-split:split-4,0,4,h);return;
 }
 if(design==="orbit"){
  const cx=logoPosition==="right"?w-(small?50:165):(small?50:165),cy=small?h/2:265;ctx.save();ctx.strokeStyle=accent;ctx.globalAlpha=.34;ctx.lineWidth=small?2:7;for(const r of (small?[42,52,62]:[128,158,190])){ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke()}ctx.globalAlpha=.18;ctx.strokeStyle=accent2;ctx.beginPath();ctx.moveTo(0,h*.9);ctx.lineTo(w,h*.12);ctx.stroke();ctx.restore();return;
 }
 if(design==="frame"){
  const pad=small?6:24;ctx.strokeStyle=accent;ctx.globalAlpha=.52;ctx.lineWidth=small?2:6;roundedRect(ctx,pad,pad,w-pad*2,h-pad*2,small?12:32);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=accent2;const l=small?32:100,t=small?5:18;ctx.fillRect(pad,pad,l,t);ctx.fillRect(w-pad-l,h-pad-t,l,t);return;
 }
 if(design==="signal"){
  ctx.fillStyle=accent;ctx.globalAlpha=.12;for(let i=0;i<4;i++){ctx.save();ctx.translate(w*(.68+i*.1),-h*.15);ctx.rotate(.45);ctx.fillRect(0,0,small?14:40,h*1.5);ctx.restore()}ctx.globalAlpha=1;ctx.fillStyle=accent2;ctx.fillRect(0,0,w,small?3:9);return;
 }
 if(design==="minimal"){
  ctx.strokeStyle=accent;ctx.globalAlpha=.45;ctx.lineWidth=small?1:4;ctx.beginPath();ctx.moveTo(small?12:46,h-(small?10:42));ctx.lineTo(w-(small?12:46),h-(small?10:42));ctx.stroke();ctx.globalAlpha=1;
 }
}
function drawPanelLogo(ctx,logo,{x,y,size,radius,p,design,placeholderSize=66}){
 if(logo){const ratio=Math.min(size/logo.width,size/logo.height),dw=Math.max(1,logo.width*ratio),dh=Math.max(1,logo.height*ratio),lx=x+(size-dw)/2,ly=y+(size-dh)/2;ctx.save();roundedRect(ctx,x,y,size,size,radius);ctx.clip();ctx.drawImage(logo,lx,ly,dw,dh);ctx.restore()}
 else{ctx.fillStyle=design==="minimal"?"rgba(255,255,255,.035)":"rgba(255,255,255,.08)";roundedRect(ctx,x,y,size,size,radius);ctx.fill();ctx.fillStyle=p.accent;ctx.font=`900 ${placeholderSize}px Inter,Arial`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("CFS",x+size/2,y+size/2)}
 if(design==="frame"){ctx.strokeStyle=p.accent;ctx.globalAlpha=.48;ctx.lineWidth=size>100?4:1;roundedRect(ctx,x-3,y-3,size+6,size+6,radius+4);ctx.stroke();ctx.globalAlpha=1}
}
function drawTikTokPanelCard(ctx,{type,title,body,logo,logoPosition,design,p,w,h}){
 const safe=56,logoSize=design==="minimal"?176:206,logoX=logoPosition==="right"?w-safe-logoSize:safe,logoY=154;
 ctx.textBaseline="alphabetic";ctx.textAlign="left";ctx.fillStyle=p.muted;ctx.font="900 21px Inter,Arial";ctx.fillText("TIKTOK CREATOR CARD",safe,78);
 const typeLabel=(panelTypeDef("tiktok",type)?.label||type||"CARD").toLocaleUpperCase("de-DE");ctx.textAlign="right";ctx.fillText(typeLabel,w-safe,78);
 drawPanelLogo(ctx,logo,{x:logoX,y:logoY,size:logoSize,radius:design==="orbit"?logoSize/2:38,p,design,placeholderSize:62});
 ctx.textAlign=logoPosition==="right"?"right":"left";ctx.fillStyle=p.muted;ctx.font="800 24px Inter,Arial";ctx.fillText("CREATOR · LIVE · COMMUNITY",logoPosition==="right"?w-safe:safe,414);
 const contentY=468,contentH=548;ctx.save();ctx.globalAlpha=.065;ctx.fillStyle=p.text;roundedRect(ctx,safe,contentY,w-safe*2,contentH,34);ctx.fill();ctx.restore();
 const tx=safe+34,tw=w-safe*2-68;ctx.textAlign="left";ctx.fillStyle=p.accent;ctx.font="900 22px Inter,Arial";ctx.fillText(typeLabel,tx,540);
 ctx.fillStyle=p.text;ctx.font="900 72px Inter,Arial";panelText(ctx,title||panelTypeDef("tiktok",type)?.title||"PANEL",tx,642,tw,82,2);
 ctx.fillStyle=p.muted;ctx.font="700 31px Inter,Arial";panelText(ctx,body??panelTypeDef("tiktok",type)?.body??"",tx,782,tw,46,4);
 if(design!=="minimal"){ctx.fillStyle=p.accent;ctx.fillRect(tx,914,Math.min(tw,design==="signal"?356:270),10);ctx.fillStyle=p.accent2;ctx.fillRect(tx+Math.min(288,Math.max(0,tw-118)),914,Math.min(118,tw),10)}
 ctx.fillStyle=p.muted;ctx.font="800 23px Inter,Arial";ctx.fillText(`${design.toUpperCase()} · 9:16`,tx,976);
 ctx.fillStyle=p.text;ctx.font="900 30px Inter,Arial";ctx.fillText("cfs_zockt",safe,1156);ctx.textAlign="right";ctx.fillStyle=p.muted;ctx.font="800 22px Inter,Arial";ctx.fillText("720 × 1280",w-safe,1156);
 ctx.globalAlpha=.55;ctx.strokeStyle=p.accent;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(safe,1200);ctx.lineTo(w-safe,1200);ctx.stroke();ctx.globalAlpha=1;
}
async function drawPanelFromConfig(canvas,config={}){
 if(!canvas)return;
 const platform=config.platform||state.panelPlatform,type=config.panel_type||state.panelType,style=config.style||state.panelStyle,accent=config.accent??state.panelAccent,logoPosition=config.logo_position||state.panelLogoPosition||"left",design=panelDesignVariant(config.design_variant||state.panelDesignVariant),spec=panelCanvasSpec(platform),p=panelPalette(platform,style,accent),ctx=canvas.getContext("2d");
 canvas.width=spec.width;canvas.height=spec.height;const w=spec.width,h=spec.height,small=platform==="twitch";const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,p.bg1);g.addColorStop(1,p.bg2);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);drawPanelDesignBackdrop(ctx,{design,platform,p,w,h,logoPosition});
 const assetId=config.logo_asset_id??state.panelAssetId,asset=state.assets.find(a=>String(a.id)===String(assetId)&&a.media_type==="image");let logo=null;try{if(asset)logo=await panelAssetBitmap(asset)}catch{}
 const title=config.title||state.panelTitle||panelTypeDef(platform,type)?.title||"PANEL",body=config.body??state.panelBody??panelTypeDef(platform,type)?.body??"";
 if(platform==="tiktok"){drawTikTokPanelCard(ctx,{type,title,body,logo,logoPosition,design,p,w,h});return canvas}
 const pad=14,logoSize=design==="minimal"?58:72,logoX=logoPosition==="right"?w-pad-logoSize:pad,logoY=(h-logoSize)/2;
 drawPanelLogo(ctx,logo,{x:logoX,y:logoY,size:logoSize,radius:design==="orbit"?logoSize/2:14,p,design,placeholderSize:24});
 const gap=14,tx=logoPosition==="right"?pad:pad+logoSize+gap,tw=logoPosition==="right"?w-pad-logoSize-gap-tx:w-tx-pad;
 ctx.textAlign="left";ctx.textBaseline="alphabetic";ctx.fillStyle=p.text;ctx.font="900 20px Inter,Arial";panelText(ctx,title,tx,48,tw,22,2);ctx.fillStyle=p.muted;ctx.font="700 10px Inter,Arial";panelText(ctx,body,tx,76,tw,14,2);
 if(design!=="minimal"){ctx.fillStyle=p.accent;ctx.fillRect(tx,91,Math.min(tw,design==="signal"?132:94),3)}
 return canvas
}

async function drawPanelPreview(canvas){return drawPanelFromConfig(canvas,{platform:state.panelPlatform,panel_type:state.panelType,title:state.panelTitle,body:state.panelBody,style:state.panelStyle,accent:state.panelAccent,logo_asset_id:state.panelAssetId,logo_position:state.panelLogoPosition,design_variant:state.panelDesignVariant})}
async function renderPanelPreview(){const canvas=$("#wsPanelPreviewCanvas"),stage=$("#wsPanelPreviewStage");if(!canvas)return;await drawPanelPreview(canvas);canvas.dataset.platform=state.panelPlatform;if(stage)stage.dataset.platform=state.panelPlatform;const meta=$("#wsPanelFormat");if(meta)meta.textContent=panelCanvasSpec().label}
function renderPanelConverter(){const box=$("#wsPanelConverter");if(!box)return;const platform=state.panelPlatform;$$('[data-panel-platform]',box).forEach(button=>{const active=button.dataset.panelPlatform===platform;button.classList.toggle("active",active);button.setAttribute("aria-pressed",active?"true":"false")});const defs=panelTypes(platform);if(!defs.some(x=>x.key===state.panelType))state.panelType=defs[0]?.key||"about";const select=$("#wsPanelType");if(select){select.innerHTML=defs.map(x=>`<option value="${esc(x.key)}" ${x.key===state.panelType?"selected":""}>${esc(x.label)}</option>`).join("");}const d=panelTypeDef();if(!state.panelTitle)state.panelTitle=d?.title||"PANEL";if(!state.panelBody)state.panelBody=d?.body||"";const title=$("#wsPanelTitle"),body=$("#wsPanelBody"),style=$("#wsPanelStyle");if(title&&document.activeElement!==title)title.value=state.panelTitle;if(body&&document.activeElement!==body)body.value=state.panelBody;if(style)style.value=state.panelStyle;const asset=state.assets.find(a=>String(a.id)===String(state.panelAssetId)&&a.media_type==="image"),upload=$("#wsPanelAssetPreview");if(upload)upload.innerHTML=asset?`<img src="${esc(asset.url)}" alt=""><div><strong>${esc(asset.name||"Logo")}</strong><small>Wird in das Panel eingebaut.</small></div>`:`<span>+</span><div><strong>Logo oder Bild hochladen</strong><small>PNG, JPG oder WebP</small></div>`;const note=$("#wsPanelNote");if(note)note.textContent=platform==="twitch"?"Twitch: erzeugt ein PNG für deine Kanal-Info-Panels. Twitch empfiehlt Panelbilder bis 320 px Breite.":"TikTok: erzeugt eine vertikale Profil-/Social-Karte. TikTok hat keine Twitch-ähnliche Info-Panel-Fläche; die Karte ist für Branding, Posts, Overlays oder Link-/Profilbereiche gedacht.";const disabled=state.panelBusy||!state.panelType;const save=$("#wsPanelSave"),download=$("#wsPanelDownload");if(save){save.disabled=disabled;save.textContent=state.panelBusy?"WIRD GESPEICHERT …":"IN MEDIEN SPEICHERN"}if(download)download.disabled=disabled;renderPanelPreview()}
async function uploadPanelAsset(file){if(!file)return;if(!validateStudioDropImage(file,"Panel-Umwandler"))return;if(!String(file.type||"").startsWith("image/")){message("Der Panel-Umwandler benötigt ein Bild oder Logo.","warn");return}const asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)return;state.panelAssetId=asset.id;renderPanelConverter();message(`${asset.name} ist für den Panel-Umwandler bereit.`,"success")}
async function panelBlob(){const canvas=document.createElement("canvas");await drawPanelPreview(canvas);return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Panel konnte nicht exportiert werden.")),"image/png",.96))}
function panelFilename(){const type=panelTypeDef()?.key||"panel";return `cfs_zockt-${state.panelPlatform}-${type}-panel.png`}
async function downloadPanel(){try{const blob=await panelBlob(),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=panelFilename();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);message("Panel-PNG erstellt.","success")}catch(e){message(e.message,"danger")}}
async function savePanelToAssets(){state.panelBusy=true;renderPanelConverter();try{const blob=await panelBlob(),file=new File([blob],panelFilename(),{type:"image/png"}),asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)throw new Error("Panel konnte nicht in der Medienbibliothek gespeichert werden.");state.panelAssetId=asset.id;message("Panel als PNG in deiner Medienbibliothek gespeichert.","success")}catch(e){message(e.message,"danger")}finally{state.panelBusy=false;renderPanelConverter()}}

// v171 · gespeicherte Panel-Sets / Panel-Pakete
function defaultPanelSetTypes(platform){return platform==="tiktok"?["about","social","live","games","discord","support"]:["about","social","discord","rules","setup","support"]}
function newPanelSetDraft(platform="twitch"){
 const p=platform==="tiktok"?"tiktok":"twitch",types=defaultPanelSetTypes(p);return{id:null,platform:p,name:`${p==="twitch"?"Twitch":"TikTok"} Panel-Paket`,description:"",style:"platform",accent:p==="twitch"?"#9146ff":"#25f4ee",logo_asset_id:null,logo_position:"left",design_variant:"classic",items:types.map((panel_type,order)=>{const d=panelTypeDef(p,panel_type);return{panel_type,title:d?.title||"PANEL",body:d?.body||"",order,overrides:{},generated_media_id:null}}),created_at:null,updated_at:null}
}
function copyPanelSet(value){return clone(value||newPanelSetDraft())}
function panelSetDraft(){if(!state.panelSetDraft)state.panelSetDraft=newPanelSetDraft("twitch");return state.panelSetDraft}
function panelSetItem(type,set=panelSetDraft()){return set?.items?.find(item=>item.panel_type===type)||null}
function panelSetSelectedItems(set=panelSetDraft()){return [...(set?.items||[])].sort((a,b)=>Number(a.order||0)-Number(b.order||0))}
function panelSetApplyServer(data){if(Array.isArray(data?.sets))state.panelSets=data.sets.map(copyPanelSet);if(data?.module_state&&typeof data.module_state==="object")state.widgetStudioModuleState=data.module_state;if(data?.limits?.max_sets)state.panelSetLimit=Number(data.limits.max_sets)||24}
async function loadPanelSets({silent=true}={}){try{const data=await api("/api/creator/widget-studio/panel-sets");panelSetApplyServer(data);const current=state.panelSetDraft?.id?state.panelSets.find(x=>x.id===state.panelSetDraft.id):null;state.panelSetDraft=copyPanelSet(current||state.panelSets[0]||newPanelSetDraft("twitch"));renderPanelSets();return data}catch(e){if(!silent)message(e.message,"danger");state.panelSetDraft=state.panelSetDraft||newPanelSetDraft("twitch");renderPanelSets();return null}}
function setPanelSetBusy(value){state.panelSetBusy=Boolean(value);renderPanelSets()}
function panelSetAccent(value,fallback=""){const v=String(value||"").trim();return /^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():fallback}
function panelSetFilename(set,item){const safe=String(set?.name||"panel-set").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48)||"panel-set";return `cfs_zockt-${set.platform}-${safe}-${item.panel_type}.png`}
function panelSetRenderConfig(set,item){const overrides=item?.overrides||{};return{platform:set.platform,panel_type:item.panel_type,title:item.title,body:item.body,style:set.style,accent:overrides.accent||set.accent||"",logo_asset_id:set.logo_asset_id||"",logo_position:overrides.logo_position||set.logo_position||"left",design_variant:overrides.design_variant||set.design_variant||"classic"}}
async function panelSetBlob(set,item){const canvas=document.createElement("canvas");await drawPanelFromConfig(canvas,panelSetRenderConfig(set,item));return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Panel konnte nicht exportiert werden.")),"image/png",.96))}
function downloadBlob(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
const PANEL_ZIP_CRC_TABLE=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0}return table})();
function panelZipCrc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=PANEL_ZIP_CRC_TABLE[(crc^b)&255]^(crc>>>8);return(crc^0xffffffff)>>>0}
function panelZipConcat(parts){const total=parts.reduce((sum,p)=>sum+p.length,0),out=new Uint8Array(total);let offset=0;for(const part of parts){out.set(part,offset);offset+=part.length}return out}
function panelZipDate(date=new Date()){const year=Math.max(1980,date.getFullYear()),time=(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1),day=((year-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate();return{time,day}}
async function createPanelSetZip(files){const encoder=new TextEncoder(),locals=[],centrals=[];let offset=0;const stamp=panelZipDate();for(const entry of files){const name=encoder.encode(entry.name),data=new Uint8Array(await entry.blob.arrayBuffer()),crc=panelZipCrc32(data),local=new Uint8Array(30+name.length),lv=new DataView(local.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint16(10,stamp.time,true);lv.setUint16(12,stamp.day,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);lv.setUint16(28,0,true);local.set(name,30);locals.push(local,data);const central=new Uint8Array(46+name.length),cv=new DataView(central.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,stamp.time,true);cv.setUint16(14,stamp.day,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);central.set(name,46);centrals.push(central);offset+=local.length+data.length}const centralOffset=offset,centralBytes=panelZipConcat(centrals),end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralBytes.length,true);ev.setUint32(16,centralOffset,true);ev.setUint16(20,0,true);return new Blob([panelZipConcat(locals),centralBytes,end],{type:"application/zip"})}
function panelSetManifest(set){return{format:"cfs-panel-set-v1",platform:set.platform,name:set.name,description:set.description||"",style:set.style,accent:set.accent||"",logo_position:set.logo_position||"left",design_variant:set.design_variant||"classic",items:panelSetSelectedItems(set).map(({panel_type,title,body,order,overrides})=>({panel_type,title,body,order,overrides:overrides||{}}))}}
async function savePanelSetDraft({quiet=false}={}){const draft=panelSetDraft(),payload={set:copyPanelSet(draft),expected_version:draft.version||null,expected_updated_at:draft.updated_at||""};state.panelSetBusy=true;renderPanelSets();try{const data=await api(draft.id?`/api/creator/widget-studio/panel-sets/${encodeURIComponent(draft.id)}`:"/api/creator/widget-studio/panel-sets",{method:draft.id?"PUT":"POST",body:JSON.stringify(payload)});panelSetApplyServer(data);state.panelSetDraft=copyPanelSet(data.set);if(!quiet)message(`Panel-Set „${data.set.name}“ gespeichert.`,"success");return data.set}catch(e){if(!quiet)message(e.message,"danger");throw e}finally{state.panelSetBusy=false;renderPanelSets()}}
async function duplicatePanelSet(){const draft=panelSetDraft();if(!draft.id){message("Speichere das Set zuerst, bevor du es duplizierst.","warn");return}setPanelSetBusy(true);try{const data=await api(`/api/creator/widget-studio/panel-sets/${encodeURIComponent(draft.id)}/duplicate`,{method:"POST",body:"{}"});panelSetApplyServer(data);state.panelSetDraft=copyPanelSet(data.set);message(`„${data.set.name}“ wurde als eigenes Panel-Set dupliziert.`,"success")}catch(e){message(e.message,"danger")}finally{state.panelSetBusy=false;renderPanelSets()}}
async function deletePanelSet(){const draft=panelSetDraft();if(!draft.id){state.panelSetDraft=newPanelSetDraft(draft.platform);renderPanelSets();return}const ok=await confirmAction({title:"Panel-Set löschen?",text:`„${draft.name}“ wirklich löschen?`,detail:"Bereits erzeugte PNG-Dateien in deiner Medienbibliothek bleiben erhalten.",confirmText:"SET LÖSCHEN"});if(!ok)return;setPanelSetBusy(true);try{const data=await api(`/api/creator/widget-studio/panel-sets/${encodeURIComponent(draft.id)}`,{method:"DELETE",body:JSON.stringify({version:draft.version})});panelSetApplyServer(data);state.panelSetDraft=copyPanelSet(state.panelSets[0]||newPanelSetDraft(draft.platform));message("Panel-Set gelöscht.","success")}catch(e){message(e.message,"danger")}finally{state.panelSetBusy=false;renderPanelSets()}}
async function uploadPanelSetLogo(file){if(!file)return;if(!validateStudioDropImage(file,"Panel-Set"))return;if(!String(file.type||"").startsWith("image/")){message("Das Panel-Set benötigt ein Bild oder Logo.","warn");return}const asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)return;panelSetDraft().logo_asset_id=asset.id;renderPanelSets();message(`${asset.name} ist als Branding für das Panel-Set gewählt.`,"success")}
async function previewPanelSetItem(type){const set=panelSetDraft(),item=panelSetItem(type,set);if(!item)return;try{const blob=await panelSetBlob(set,item),url=URL.createObjectURL(blob),win=window.open(url,"_blank","noopener,noreferrer");if(!win){URL.revokeObjectURL(url);return message("Vorschau konnte nicht geöffnet werden. Bitte Pop-ups für diese Seite erlauben.","warn")}setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){message(e.message,"danger")}}
async function downloadPanelSetItem(type){const set=panelSetDraft(),item=panelSetItem(type,set);if(!item)return;try{const blob=await panelSetBlob(set,item);downloadBlob(blob,panelSetFilename(set,item));message(`${item.title} als PNG erstellt.`,"success")}catch(e){message(e.message,"danger")}}
async function savePanelSetItemMedia(type){let set=panelSetDraft(),item=panelSetItem(type,set);if(!item)return;setPanelSetBusy(true);try{if(!set.id){await savePanelSetDraft({quiet:true});set=panelSetDraft();item=panelSetItem(type,set)}const blob=await panelSetBlob(set,item),file=new File([blob],panelSetFilename(set,item),{type:"image/png"}),asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)throw new Error("Panel konnte nicht in der Medienbibliothek gespeichert werden.");item.generated_media_id=asset.id;await savePanelSetDraft({quiet:true});message(`${item.title} wurde in der Medienbibliothek gespeichert.`,"success")}catch(e){message(e.message,"danger")}finally{state.panelSetBusy=false;renderPanelSets()}}
async function downloadPanelSetZip(){const set=panelSetDraft(),items=panelSetSelectedItems(set);if(!items.length){message("Wähle mindestens ein Panel für das Set.","warn");return}setPanelSetBusy(true);try{const files=[];for(const item of items)files.push({name:panelSetFilename(set,item),blob:await panelSetBlob(set,item)});files.push({name:"panel-set.json",blob:new Blob([JSON.stringify(panelSetManifest(set),null,2)],{type:"application/json"})});const zip=await createPanelSetZip(files),safe=String(set.name||"panel-set").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"panel-set";downloadBlob(zip,`cfs_zockt-${set.platform}-${safe}.zip`);message(`${items.length} Panels als ZIP-Paket erstellt.`,"success")}catch(e){message(e.message,"danger")}finally{state.panelSetBusy=false;renderPanelSets()}}
async function savePanelSetAllMedia(){let set=panelSetDraft(),items=panelSetSelectedItems(set);if(!items.length){message("Wähle mindestens ein Panel für das Set.","warn");return}setPanelSetBusy(true);try{if(!set.id){await savePanelSetDraft({quiet:true});set=panelSetDraft();items=panelSetSelectedItems(set)}for(const item of items){const blob=await panelSetBlob(set,item),file=new File([blob],panelSetFilename(set,item),{type:"image/png"}),asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)throw new Error(`${item.title} konnte nicht gespeichert werden.`);item.generated_media_id=asset.id}await savePanelSetDraft({quiet:true});message(`${items.length} Panels wurden in deiner Medienbibliothek gespeichert.`,"success")}catch(e){message(e.message,"danger")}finally{state.panelSetBusy=false;renderPanelSets()}}
async function planPanelSetAgent(){const input=$("#wsPanelSetAgentPrompt"),prompt=String(input?.value||"").trim();if(!prompt){message("Beschreibe zuerst dein gewünschtes Panel-Paket.","warn");return}state.panelSetAgentVariation=(Number(state.panelSetAgentVariation)||0)+1;const previous=state.panelSetAgentPlan?.design_variant||"";setPanelSetBusy(true);try{const data=await api("/api/creator/widget-studio/panel-set-agent/plan",{method:"POST",body:JSON.stringify({prompt,variation:state.panelSetAgentVariation,exclude_variant:previous})});state.panelSetAgentPlan=copyPanelSet(data.plan);renderPanelSets();message(`Neue Designvariante ${data.plan?.design_variant||""} ist bereit. Prüfe sie und übernimm sie erst danach.`,"success")}catch(e){message(e.message,"danger")}finally{state.panelSetBusy=false;renderPanelSets()}}
function applyPanelSetAgentPlan(){if(!state.panelSetAgentPlan)return;const previous=panelSetDraft(),plan=copyPanelSet(state.panelSetAgentPlan);plan.id=null;plan.created_at=null;plan.updated_at=null;plan.logo_asset_id=previous.logo_asset_id||state.panelAssetId||null;state.panelSetDraft=plan;state.panelSetAgentPlan=null;renderPanelSets();message("Agent-Plan wurde als editierbarer Entwurf übernommen. Speichern oder exportieren passiert erst auf deinen Klick.","success")}
function renderPanelSets(){const box=$("#wsPanelSets");if(!box)return;const set=panelSetDraft(),defs=panelTypes(set.platform),selected=panelSetSelectedItems(set),selectedKeys=new Set(selected.map(item=>item.panel_type)),ordered=[...selected.map(item=>defs.find(d=>d.key===item.panel_type)).filter(Boolean),...defs.filter(d=>!selectedKeys.has(d.key))];$$('[data-panel-set-platform]',box).forEach(button=>{const active=button.dataset.panelSetPlatform===set.platform;button.classList.toggle("active",active);button.setAttribute("aria-pressed",active?"true":"false")});const saved=$("#wsPanelSetSaved");if(saved){saved.innerHTML=`<option value="">Neues / ungespeichertes Set</option>`+state.panelSets.map(item=>`<option value="${esc(item.id)}" ${item.id===set.id?"selected":""}>${esc(item.name)} · ${item.platform==="twitch"?"Twitch":"TikTok"}</option>`).join("")};const bindValue=(id,value)=>{const el=$(id);if(el&&document.activeElement!==el)el.value=value??""};bindValue("#wsPanelSetName",set.name);bindValue("#wsPanelSetDescription",set.description);bindValue("#wsPanelSetStyle",set.style);bindValue("#wsPanelSetAccent",set.accent||"");bindValue("#wsPanelSetLogoPosition",set.logo_position||"left");bindValue("#wsPanelSetDesign",set.design_variant||"classic");const asset=state.assets.find(a=>String(a.id)===String(set.logo_asset_id)&&a.media_type==="image"),logo=$("#wsPanelSetLogoPreview");if(logo)logo.innerHTML=asset?`<img src="${esc(asset.url)}" alt=""><div><strong>${esc(asset.name||"Logo")}</strong><small>Einmal gewählt · für das ganze Set</small></div>`:`<span>+</span><div><strong>Set-Logo hochladen</strong><small>PNG, JPG oder WebP</small></div>`;const host=$("#wsPanelSetItems");if(host)host.innerHTML=ordered.map(def=>{const item=panelSetItem(def.key,set),on=Boolean(item);return `<article class="ws-panel-set-item ${on?"active":""}" data-panel-set-item="${esc(def.key)}"><div class="ws-panel-set-item-head"><label><input type="checkbox" data-panel-set-toggle ${on?"checked":""}><span><strong>${esc(def.label)}</strong><small>${on?`Position ${Number(item.order)+1}`:"Nicht im Paket"}</small></span></label><div>${on?`<button type="button" data-panel-set-move="-1" title="Nach oben">↑</button><button type="button" data-panel-set-move="1" title="Nach unten">↓</button>`:""}</div></div><label><span>Titel</span><input data-panel-set-title maxlength="60" value="${esc(item?.title||def.title)}" ${on?"":"disabled"}></label><label><span>Text</span><textarea data-panel-set-body maxlength="180" rows="2" ${on?"":"disabled"}>${esc(item?.body||def.body)}</textarea></label>${on?`<div class="ws-panel-set-item-actions"><button type="button" data-panel-set-preview>VORSCHAU</button><button type="button" data-panel-set-png>PNG</button><button type="button" data-panel-set-media>${item.generated_media_id?"MEDIEN ✓":"MEDIEN"}</button></div>`:""}</article>`}).join("");const count=$("#wsPanelSetCount");if(count)count.textContent=`${selected.length} Panels · ${state.panelSets.length}/${state.panelSetLimit} Sets gespeichert`;const plan=$("#wsPanelSetAgentPlan");if(plan){const p=state.panelSetAgentPlan;plan.hidden=!p;plan.innerHTML=p?`<strong>${esc(p.name)}</strong><span>${p.platform==="twitch"?"Twitch":"TikTok"} · ${esc(p.style)} · ${esc(p.design_variant||"classic")} · ${esc(p.accent||"Standard")}</span><small>${p.items.map(item=>esc(panelTypeDef(p.platform,item.panel_type)?.label||item.panel_type)).join(" · ")}</small><button type="button" id="wsPanelSetAgentApply">PLAN ÜBERNEHMEN</button>`:""}const busy=state.panelSetBusy;for(const id of ["#wsPanelSetSave","#wsPanelSetDuplicate","#wsPanelSetDelete","#wsPanelSetZip","#wsPanelSetMediaAll","#wsPanelSetAgentRun"])if($(id))$(id).disabled=busy;const dup=$("#wsPanelSetDuplicate"),del=$("#wsPanelSetDelete");if(dup)dup.disabled=busy||!set.id;if(del)del.disabled=busy||!set.id;bindPanelSetHandlers()}
function bindPanelSetHandlers(){const box=$("#wsPanelSets");if(!box)return;const saved=$("#wsPanelSetSaved");if(saved)saved.onchange=e=>{const item=state.panelSets.find(x=>x.id===e.target.value);state.panelSetDraft=copyPanelSet(item||newPanelSetDraft(panelSetDraft().platform));state.panelSetAgentPlan=null;renderPanelSets()};const fresh=$("#wsPanelSetNew");if(fresh)fresh.onclick=()=>{state.panelSetDraft=newPanelSetDraft(panelSetDraft().platform);state.panelSetAgentPlan=null;renderPanelSets()};$$('[data-panel-set-platform]',box).forEach(button=>button.onclick=()=>{const platform=button.dataset.panelSetPlatform;if(platform===panelSetDraft().platform)return;state.panelSetDraft=newPanelSetDraft(platform);state.panelSetAgentPlan=null;renderPanelSets()});const name=$("#wsPanelSetName");if(name)name.oninput=e=>panelSetDraft().name=String(e.target.value||"").slice(0,80);const desc=$("#wsPanelSetDescription");if(desc)desc.oninput=e=>panelSetDraft().description=String(e.target.value||"").slice(0,300);const style=$("#wsPanelSetStyle");if(style)style.onchange=e=>panelSetDraft().style=e.target.value;const accent=$("#wsPanelSetAccent");if(accent)accent.onchange=e=>{const value=panelSetAccent(e.target.value,panelSetDraft().accent||"");if(!value){message("Bitte eine HEX-Farbe wie #20C7FF verwenden.","warn");renderPanelSets();return}panelSetDraft().accent=value;renderPanelSets()};const pos=$("#wsPanelSetLogoPosition");if(pos)pos.onchange=e=>panelSetDraft().logo_position=e.target.value==="right"?"right":"left";const design=$("#wsPanelSetDesign");if(design)design.onchange=e=>panelSetDraft().design_variant=panelDesignVariant(e.target.value);const upload=$("#wsPanelSetUpload");if(upload)upload.onchange=async e=>{await uploadPanelSetLogo(e.target.files?.[0]);e.target.value=""};$$('[data-panel-set-item]',box).forEach(card=>{const type=card.dataset.panelSetItem,toggle=$("[data-panel-set-toggle]",card);if(toggle)toggle.onchange=e=>{const set=panelSetDraft(),existing=panelSetItem(type,set);if(e.target.checked&&!existing){const d=panelTypeDef(set.platform,type);set.items.push({panel_type:type,title:d?.title||"PANEL",body:d?.body||"",order:set.items.length,overrides:{},generated_media_id:null})}else if(!e.target.checked&&existing)set.items=set.items.filter(item=>item.panel_type!==type);panelSetSelectedItems(set).forEach((item,index)=>item.order=index);renderPanelSets()};const title=$("[data-panel-set-title]",card);if(title)title.oninput=e=>{const item=panelSetItem(type);if(item)item.title=String(e.target.value||"").slice(0,60)};const body=$("[data-panel-set-body]",card);if(body)body.oninput=e=>{const item=panelSetItem(type);if(item)item.body=String(e.target.value||"").slice(0,180)};$$('[data-panel-set-move]',card).forEach(btn=>btn.onclick=()=>{const items=panelSetSelectedItems(),index=items.findIndex(item=>item.panel_type===type),next=index+Number(btn.dataset.panelSetMove||0);if(index<0||next<0||next>=items.length)return;[items[index],items[next]]=[items[next],items[index]];items.forEach((item,i)=>item.order=i);panelSetDraft().items=items;renderPanelSets()});const preview=$("[data-panel-set-preview]",card);if(preview)preview.onclick=()=>previewPanelSetItem(type);const png=$("[data-panel-set-png]",card);if(png)png.onclick=()=>downloadPanelSetItem(type);const media=$("[data-panel-set-media]",card);if(media)media.onclick=()=>savePanelSetItemMedia(type)});const save=$("#wsPanelSetSave");if(save)save.onclick=()=>savePanelSetDraft().catch(()=>{});const duplicate=$("#wsPanelSetDuplicate");if(duplicate)duplicate.onclick=duplicatePanelSet;const del=$("#wsPanelSetDelete");if(del)del.onclick=deletePanelSet;const zip=$("#wsPanelSetZip");if(zip)zip.onclick=downloadPanelSetZip;const mediaAll=$("#wsPanelSetMediaAll");if(mediaAll)mediaAll.onclick=savePanelSetAllMedia;const agent=$("#wsPanelSetAgentRun");if(agent)agent.onclick=planPanelSetAgent;const apply=$("#wsPanelSetAgentApply");if(apply)apply.onclick=applyPanelSetAgentPlan}

function renderCreate(){
 const platform=currentPlatform(),notice=$("#wsPlatformNotice"),typeHost=$("#wsWidgetTypeGrid");
 $$("[data-platform-filter]").forEach(b=>{const area=b.dataset.platformFilter;b.classList.toggle("active",area===state.platformFilter);b.hidden=!platformAvailable(area)});
 // The create view is already shown through showView(); older markup never
 // contained .ws-create-design-area, so do not dereference that stale selector.
 if(!notice||!typeHost)return;
 notice.className="ws-platform-notice "+state.platformFilter;
 const areaCopy={tiktok:"<strong>TikTok Widgets.</strong><span>Nur TikTok Profil- und LIVE-Daten. Twitch- oder allgemeine Widget-Typen werden hier nicht angeboten.</span>",twitch:"<strong>Twitch Widgets.</strong><span>Nur Twitch EventSub-, Chat-, Follow-, Sub- und Cheer-Typen. TikTok-Daten bleiben vollständig getrennt.</span>",obs:"<strong>Allgemein / plattformneutral.</strong><span>Nur manuelle Counter, Timer, Goals und freie Overlays – ohne Provider-Daten.</span>"};
 notice.innerHTML=areaCopy[state.platformFilter]||areaCopy.obs;
 renderWidgetConverter();
 renderPanelConverter();
 renderQuickStart30();
 renderR59Gallery();
 renderPanelSets();
 const typeSearch=$("#wsTypeSearch");if(typeSearch&&typeSearch.value!==state.typeQuery)typeSearch.value=state.typeQuery;const simpleTypeSearch=$("#wsSimpleTypeSearch");if(simpleTypeSearch&&simpleTypeSearch.value!==state.typeQuery)simpleTypeSearch.value=state.typeQuery;

 let registry=state.registry.filter(d=>isDefInArea(d,state.platformFilter)&&typeMatchesFilter(d)&&typeMatchesQuery(d));
 if(registry.length&&!registry.some(d=>d.key===state.selectedType&&d.available!==false)){
   state.selectedType=(registry.find(d=>d.available!==false)||registry[0]).key;
   state.selectedTemplate=defaultTemplateForDef(def(state.selectedType));
 }
 typeHost.innerHTML=registry.length?typeLibraryHtml(registry):`<div class="ws-type-empty"><strong>Kein Widget gefunden.</strong><span>Versuche einen anderen Suchbegriff oder wähle „Alle“.</span><button type="button" data-clear-type-search>FILTER ZURÜCKSETZEN</button></div>`;
 $$('[data-widget-type]',typeHost).forEach(b=>{const unavailable=state.registryMap[b.dataset.widgetType]?.available===false;if(unavailable){b.disabled=true;b.setAttribute('aria-disabled','true');b.classList.add('is-unavailable');const note=document.createElement('small');note.className='ws-type-unavailable-note';note.textContent='Datenquelle nicht aktiviert';b.querySelector('.ws-type-card-main')?.append(note)}b.onclick=()=>{if(unavailable)return;state.selectedType=b.dataset.widgetType;state.selectedTemplate=defaultTemplateForDef(def());renderCreate()}});
 const clearTypeSearch=$("[data-clear-type-search]",typeHost);if(clearTypeSearch)clearTypeSearch.onclick=()=>{state.typeQuery="";state.typeFilter=state.experienceMode==="simple"?"recommended":"all";renderCreate()};
 $$("[data-type-filter]").forEach(b=>{
   const category=b.dataset.typeFilter;
   const usable=category==="all"||state.registry.some(d=>isDefInArea(d,state.platformFilter)&&typeMatchesFilter(d,category));
   b.hidden=!usable;
   const simplePicker=b.closest(".ws-simple-type-picker"),simpleGrouped=simplePicker&&((category==="overlay"&&["camera","scene","branding"].includes(state.typeFilter))||(category==="manual"&&["manual_counter_only","manual_timer_only","manual_goal_only"].includes(state.typeFilter))||(category==="latest"&&["latest_follow","latest_gift","latest_share"].includes(state.typeFilter)));b.classList.toggle("active",category===state.typeFilter||simpleGrouped);
 });
 renderSimpleCategoryGuide();
  const d=def(),grid=$("#wsTemplateGrid");
 const available=state.registry.filter(x=>isDefInArea(x,state.platformFilter)&&x.available!==false).length;
  const availableTypes=$("#wsAvailableTypes");if(availableTypes)availableTypes.textContent=`${registry.length} angezeigt · ${available} ${platform.label}-Typ${available===1?"":"en"} verfügbar · ${CFS.planLabel(state.me?.account?.plan||"free")} Plan`;
  const createButton=$("#wsCreateWidget");
  if(createButton){createButton.disabled=d?.available===false;createButton.textContent=d?.available===false?`${String(d.minimum_plan||"creator").toUpperCase()} PLAN BENÖTIGT`:"IM STUDIO WEITER";createButton.onclick=()=>createWidget()}
  // The current create surface is the widget finder and live selection preview.
  // The former template-grid modal is no longer part of pages/widget-studio.html.
  // Keep the legacy renderer dormant when its host is absent instead of writing
  // into stale IDs (which previously threw while setting textContent).
  if(!grid)return;
 $("#wsTemplateHeading").textContent=`Design für ${d.label}`;
 const sourceNote=$("#wsCreateSourceNote"),profile=d.source_kind==="profile",manual=d.source_kind==="manual",hybrid=d.source_kind==="hybrid",staticMode=d.source_kind==="static";
 sourceNote.className="ws-create-source-note "+(staticMode?"static":profile?"profile":manual?"manual":hybrid?"hybrid":"bridge");
 const staticMeta=staticMode?staticKindMeta(d):null;
 sourceNote.innerHTML=staticMode
   ?`<span>${staticMeta.icon}</span><div><strong>${esc(staticMeta.title)}</strong><small>${esc(staticMeta.note)}</small></div>`
   :manual
     ?`<span>#</span><div><strong>${esc(d.source)}</strong><small>${d.mode==="manual_timer"?"Die Zeit läuft unabhängig von TikTok oder Twitch. Du steuerst sie direkt im Studio.":d.mode==="goal"?"Aktuellen Wert und Ziel steuerst du selbst. Dadurch funktioniert das Goal ohne TikTok- oder Twitch-Daten.":"Der Wert wird von dir gesteuert und funktioniert deshalb sowohl im TikTok-LIVE- als auch im OBS-Bereich."}</small></div>`
   :profile
     ?`<span>✓</span><div><strong>${esc(d.source)}</strong><small>${esc(metricLabel(d.metric))} kommt aus deinem verbundenen ${esc(platformMeta[providerForDef(d)]?.label||providerForDef(d))}-Konto.</small></div>`
     :hybrid
       ?`<span>★</span><div><strong>${esc(d.source)}</strong><small>Der Goal-Alert liest einen auswählbaren Creator-Suite-Zähler und löst beim Erreichen des Ziels aus.</small></div>`
       :`<span>↯</span><div><strong>${esc(d.source)}</strong><small>${d.event_type?`${esc(eventLabel(d.event_type))}-Events laufen über die LIVE Event Queue.`:`${esc(metricLabel(d.metric))} ist im Studio testbar.`} Echte LIVE-Daten kommen ausschließlich aus der angegebenen ${esc(platformMeta[providerForDef(d)]?.label||providerForDef(d))}-Datenquelle.</small></div>`;

 const personalDesigns=customDesigns().filter(item=>String(item.widgetType)===String(d.key));
 grid.innerHTML=templates.map(t=>`<button class="ws-template ws-template-v2 ${state.selectedTemplate===t.key?"selected":""}" data-template="${t.key}" type="button"><div class="ws-template-card-top"><span class="ws-template-tag">${esc(t.tag)}</span>${state.selectedTemplate===t.key?'<span class="ws-template-check">✓</span>':""}</div><div class="ws-template-preview ws-template-preview-v2">${templatePreview(t)}</div><div class="ws-template-copy ws-template-copy-v2"><div class="ws-template-title-row"><strong>${esc(t.name)}</strong><span>${esc(t.size)}</span></div><small>${esc(t.desc)}</small><div class="ws-template-meta">${esc(t.meta)}</div></div></button>`).join("");
 const personalHost=$("#wsPersonalTemplateArea");
 if(personalHost){personalHost.hidden=!personalDesigns.length;personalHost.innerHTML=personalDesigns.length?`<div class="ws-personal-template-head"><div><span>DEINE VORLAGEN</span><strong>${personalDesigns.length} gespeichert</strong></div><small>Mit deinem Creator-Account synchronisiert · direkt wiederverwenden</small></div><div class="ws-personal-template-grid">${personalDesigns.map(item=>{const selected=state.selectedTemplate===`personal:${item.id}`,cw=Number(item.design?.canvas?.width||600),ch=Number(item.design?.canvas?.height||120);return `<button class="ws-personal-template-card ${selected?"selected":""}" type="button" data-personal-template="${esc(item.id)}"><span class="ws-personal-template-preview"><i style="aspect-ratio:${cw}/${ch}"></i><b>DEINE VORLAGE</b></span><span><strong>${esc(item.name)}</strong><small>${cw} × ${ch} · ${esc(d.short_label||d.label)}</small></span>${selected?'<em>✓</em>':""}</button>`}).join("")}</div>`:""}
 $$("[data-template]",grid).forEach(b=>b.onclick=()=>{state.selectedTemplate=b.dataset.template;renderCreate()});
 if(personalHost)$$("[data-personal-template]",personalHost).forEach(b=>b.onclick=()=>{state.selectedTemplate=`personal:${b.dataset.personalTemplate}`;renderCreate()});
 const personal=selectedPersonalDesign(),t=personal?{key:`personal:${personal.id}`,name:personal.name,desc:"Deine gespeicherte Vorlage. Sie wird als Ausgangspunkt für das neue Widget übernommen.",tag:"EIGEN",meta:"Eigene Vorlage",size:`${Number(personal.design?.canvas?.width||600)} × ${Number(personal.design?.canvas?.height||120)}`,tone:"custom",accent:"#20d4e6",bg:"#071321"}:(templates.find(x=>x.key===state.selectedTemplate)||templates[0]);
 const selectionPreview=$("#wsSelectionPreview");
 if(selectionPreview){
  const previewWidget=$("#wsSelectionPreviewWidget"),previewTitle=$("#wsSelectionPreviewTitle"),previewText=$("#wsSelectionPreviewText"),previewData=$("#wsSelectionPreviewData");
  previewWidget.innerHTML=templatePreview(t,true,d);
  previewTitle.textContent=`${d.label} · ${t.name}`;
  previewText.textContent=staticMode?staticMeta.note:manual?"So kann dein manuell steuerbares Stream-Widget wirken. Es ist sowohl für TikTok LIVE als auch OBS geeignet.":profile?"So kann das Widget mit deinen TikTok-Profilwerten aussehen. Hier werden nur Beispieldaten gezeigt.":"So kann dein TikTok LIVE Widget im Stream aussehen. Echte Werte erscheinen erst über deine LIVE-Datenquelle.";
  previewData.textContent=staticMode?staticMeta.preview:manual&&d.mode==="goal"?"Beispielwert · manuelles Goal":d.mode==="manual_counter"?"Beispielwert · manuell steuerbar":d.mode==="manual_timer"?"12:30 · manueller Stream Timer":d.mode==="timer"?"42:18 · Beispiel LIVE-Dauer":d.event_type?`${eventLabel(d.event_type)} · Beispiel-Event`:`${metricLabel(d.metric)} · Beispielwert`;
 }
 const dataName=staticMode?staticMeta.data:manual&&d.mode==="goal"?"Manueller Wert + Ziel":d.mode==="manual_counter"?"Manuell steuerbarer Wert":d.mode==="manual_timer"?"Manuell steuerbarer Timer":d.mode==="timer"?"LIVE Session Dauer":d.event_type?eventLabel(d.event_type)+" Event":metricLabel(d.metric);
 $("#wsCreateSummary").innerHTML=`<div class="ws-summary-kicker"><span class="ws-live-dot"></span> DEINE AUSWAHL</div><div class="ws-summary-preview">${templatePreview(t,true)}</div><div class="ws-summary-title"><div><h3>${esc(d.label)}</h3><p>${esc(d.description)}</p></div><span class="ws-summary-tag">${esc(t.tag)}</span></div><div class="ws-summary-specs"><div><span>Bereich</span><strong>${esc(platform.label)}</strong></div><div><span>Design</span><strong>${esc(t.name)}</strong></div><div><span>Daten</span><strong>${esc(dataName)}</strong></div><div><span>Quelle</span><strong>${esc(d.source)}</strong></div></div><button class="btn primary ws-create-primary" id="wsCreateWidget" type="button">IM STUDIO WEITER</button><small class="ws-summary-note">${staticMode?"Freies Overlay ohne TikTok- oder Twitch-Abhängigkeit.":profile?"Nach Publish direkt mit echten TikTok-Profilwerten nutzbar.":d.mode==="alert"?"LIVE-Events bleiben an die TikTok Bridge gebunden.":"TikTok-Daten und Ausgabeziel bleiben getrennt."}</small>`;
 const createBtn=$("#wsCreateWidget");
 if(d.available===false){createBtn.disabled=true;createBtn.textContent=`${String(d.minimum_plan||"creator").toUpperCase()} PLAN BENÖTIGT`}else createBtn.onclick=createWidget;
}
async function createWidget({quickStartKind=""}={}){try{const personal=selectedPersonalDesign(),templateKey=personal?defaultTemplateForDef(def(state.selectedType)):state.selectedTemplate;const data=await api("/api/creator/widget-studio/widgets",{method:"POST",body:JSON.stringify({widget_type:state.selectedType,template_key:templateKey,name:personal?`${personal.name} · Kopie`:undefined})});state.widgets.unshift(data.widget);state.tiktok=data.tiktok||state.tiktok;state.live=data.live||state.live;if(data.registry){state.registry=data.registry;state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]))}touchRecentWidget(data.widget.id);await openEditor(data.widget.id,{newWidget:true,quickStartKind});if(personal){applyDesignPackage(personal.design);await saveDraft();state.editorBaseline=clone(state.config);message(`Vorlage „${personal.name}“ wurde für dein neues Widget übernommen.`)}else if(quickStartKind){const d=def(state.widget?.widget_type),recipe=quickStartRecipe(quickStartKind,d);if(recipe)applySimpleWidgetRecipe(recipe);await saveDraft();state.editorBaseline=clone(state.config);renderEditor();message(`${d.label} ist als 30-Sekunden-Start vorbereitet. Passe jetzt nur noch Inhalt oder Design an.`,"success")}}catch(e){message(e.message,"danger")}}
async function openEditor(id,{newWidget=false,quickStartKind=""}={}){try{const data=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(id)}`);touchRecentWidget(id);state.widget=data.widget;state.config=clone(data.widget.draft_config);
 const priorAudit=document.getElementById('wsOutputAudit');if(priorAudit)priorAudit.hidden=true;
 r48ExportRun++; r47MediaAuditRun++;qualityWidgetBaseline=null;qualityWidgetId=String(state.widget.id);state.tiktok=data.tiktok||state.tiktok;state.live=data.live||state.live;if(data.registry){state.registry=data.registry;state.registryMap=Object.fromEntries(state.registry.map(x=>[x.key,x]))}state.testValue=null;state.testEvent=null;state.simulator={active:false,metrics:null,lastEvents:{},chatMessages:[],log:[],totalEvents:0,startedAt:null,running:false,animate:false};state.selectedId=state.config.elements[0]?.id||null;state.selectedIds=state.selectedId?[state.selectedId]:[];state.layerSearch="";state.layerAnchorId=null;state.clipboardPasteCount=0;state.history=[clone(state.config)];state.historyIndex=0;state.zoom=1;state.zoomFitted=true;state.snap=true;state.guides=true;state.gridVisible=false;state.gridStep=5;state.outputProfile="obs";state.previewProfile="obs";state.editorBaseline=clone(state.config);const currentDef=def(data.widget.widget_type),newSimpleSection=["camera","scene_frame"].includes(currentDef.static_kind)?"design":"content";state.simpleSection=newWidget?newSimpleSection:"template";if(quickStartKind==="camera")state.simpleSection="design";state.simpleDesignQuery="";state.simplePreviewSeen=false;state.proSection="design";state.editorMode=state.experienceMode==="pro"?(()=>{try{return localStorage.getItem(WS_EDITOR_MODE_KEY)==="free"?"free":"quick"}catch{return"quick"}})():"quick";$("#wsSaveState").textContent="Gespeichert";showView("editor");requestAnimationFrame(()=>focusStudioWorkspace("editor"));if(!state.assets.length)loadAssets({silent:true});requestAnimationFrame(()=>{fitCanvas();maybeShowOnboarding()})}catch(e){message(e.message,"danger")}}
function renderMakerJourney(){
 const box=$("#wsMakerJourney");if(!box)return;
 box.hidden=!state.makerJourney||state.view!=="editor"||!state.widget;
 if(box.hidden)return;
 const live=Boolean(state.widget.status==="live"&&state.widget.published_config),pending=Boolean(state.widget.has_unpublished_changes);
 const url=live?outputUrl("obs"):"";
 $("#wsMakerJourneyTitle").textContent=!live?"Widget-Entwurf gespeichert · noch nicht in OBS":pending?"Veröffentlicht · neue Änderungen noch offen":"Widget veröffentlicht · OBS-Quelle bereit";
 $("#wsMakerJourneyHint").textContent=!live?"Prüfe die Vorschau und veröffentliche dein Widget. Erst dann entsteht die OBS-URL.":pending?"OBS zeigt weiterhin die zuletzt veröffentlichte Version. Veröffentliche erneut, damit die Änderungen sichtbar werden.":"Kopiere die Browser-Quellen-URL und füge sie in OBS ein. Automatisches Einfügen benötigt Launcher und OBS WebSocket.";
 $("#wsMakerJourneyCopy").disabled=!url;
 $("#wsMakerJourneyInstall").hidden=!url;
 $("#wsMakerJourneyPublish").hidden=live&&!pending;
}
function renderEditor(){
 if(state.view!=="editor"||!state.config)return;
 renderMakerJourney();
 const d=def(state.widget.widget_type),platform=platformForDef(d),r=runtimeData(state.config),staticMode=d.source_kind==="static",manualMode=d.mode==="manual_counter"||(d.source_kind==="manual"&&d.mode==="goal"),manualTimerMode=d.mode==="manual_timer",timerMode=d.mode==="timer",goalMode=d.mode==="goal"||d.mode==="goal_alert",eventMode=d.mode==="alert"||d.mode==="latest",chatMode=d.mode==="chat";
 document.body.dataset.wsEditorMode=state.editorMode;
 $("#wsWidgetName").value=state.widget.name;
 $("#wsEditorWidgetType").textContent=`${platformMeta[platform]?.badge||"WIDGET"} · ${d.label}`;
 $("#wsGoalField").hidden=!goalMode;
 $("#wsManualCounterControl").hidden=!manualMode;
 if(manualMode){$("#wsManualCounterValue").textContent=fmt(state.config.settings?.manualValue||0);const label=$("#wsManualCounterLabel"),note=$("#wsManualCounterNote");if(label)label.textContent=d.mode==="goal"?"GOAL-WERT":"MANUELLER COUNTER";if(note)note.textContent=d.mode==="goal"?"Aktueller Wert und Ziel bleiben unter deiner Kontrolle. Bei veröffentlichten Widgets wird der Wert direkt übernommen.":"Änderungen werden bei einem veröffentlichten Widget direkt übernommen.";}
 $("#wsManualTimerControl").hidden=!manualTimerMode;
 if(manualTimerMode){
  $("#wsManualTimerValue").textContent=r.timer;
  $("#wsManualTimerState").textContent=state.config.settings?.manualTimerRunning?"LÄUFT":"PAUSIERT";
  $('[data-manual-timer="start"]').disabled=Boolean(state.config.settings?.manualTimerRunning);
  $('[data-manual-timer="pause"]').disabled=!state.config.settings?.manualTimerRunning;
 }
 $("#wsGoalMetricField").hidden=d.mode!=="goal_alert";
 $("#wsAlertDurationField").hidden=!(d.mode==="alert"||d.mode==="goal_alert");
 $("#wsAlertSoundField").hidden=!(d.mode==="alert"||d.mode==="goal_alert");
 $("#wsLatestTimeoutField").hidden=d.mode!=="latest";
 $("#wsOfflineBehaviorField").hidden=d.source_kind!=="live_bridge";
 $("#wsOfflineBehavior").value=state.config.settings?.offlineBehavior||"hold";
 $("#wsGoalLabel").textContent=d.mode==="goal_alert"?"Auslöse-Ziel":d.label.replace(/Goal$/i,"").trim()+" Ziel";
 $("#wsGoal").value=state.config.settings.goal;
 $("#wsAlertDuration").value=((state.config.settings.alertDurationMs||d.default_duration_ms||4500)/1000).toFixed(1).replace(/\.0$/,"");
 $("#wsAlertSound").value=alertSoundPreset(state.config.settings?.alertSound);
 $("#wsAlertVolume").value=Math.round(Math.max(0,Math.min(1,Number(state.config.settings?.alertVolume??.7)))*100);
 $("#wsAlertVolumeValue").textContent=`${$("#wsAlertVolume").value}%`;
 const latestTimeoutSeconds=Math.round((state.config.settings.latestTimeoutMs||0)/1000);$("#wsLatestTimeout").value=latestTimeoutSeconds;$$('[data-latest-timeout-preset]').forEach(button=>button.classList.toggle("active",Number(button.dataset.latestTimeoutPreset)===latestTimeoutSeconds));
 const metricSelect=$("#wsGoalMetric");
 if(d.mode==="goal_alert")metricSelect.innerHTML=(d.metric_options||[]).map(m=>`<option value="${esc(m)}" ${state.config.data.metric===m?"selected":""}>${esc(metricLabel(m))}</option>`).join("");
 const tests=$$('[data-test]'),testHost=$(".ws-test-controls");
 if(testHost)testHost.hidden=staticMode||manualMode||manualTimerMode;
 const b1=tests.find(b=>b.dataset.test==="plus1"),b10=tests.find(b=>b.dataset.test==="plus10"),bg=tests.find(b=>b.dataset.test==="goal"),br=tests.find(b=>b.dataset.test==="reset");
 if(chatMode){[b1,b10,bg,br].filter(Boolean).forEach(button=>button.hidden=true)}else if(eventMode){b1.hidden=false;b10.hidden=false;br.hidden=false;b1.textContent=eventLabel(d.event_type).toUpperCase();b10.textContent="2. USER";bg.hidden=true;br.textContent="LEER"}else if(timerMode){b1.hidden=false;b10.hidden=false;br.hidden=false;b1.textContent="+1 MIN";b10.textContent="+10 MIN";bg.hidden=true;br.textContent="LIVE"}else{b1.hidden=false;b10.hidden=false;br.hidden=false;b1.textContent="+1";b10.textContent="+10";bg.hidden=!goalMode;br.textContent="LIVE"}
 const simOpen=$('[data-action="open-event-simulator"]');if(simOpen){simOpen.hidden=staticMode||manualMode||manualTimerMode;simOpen.classList.toggle("active",simulatorActive());simOpen.textContent=simulatorActive()?"TESTDATEN":"EVENTS"}
 $$('[data-add="counter"],[data-add="progress"]').forEach(button=>button.hidden=staticMode);
 $("#wsCanvasWidth").value=state.config.canvas.width;
 $("#wsCanvasHeight").value=state.config.canvas.height;$("#wsCanvasHeight").max=def(state.widget?.widget_type).source_kind==="static"?"1920":"1080";
 const canvasTransparent=(state.config.canvas.background||"transparent")==="transparent",canvasHex=normalizeHex(state.config.canvas.background,"#020711");
 $("#wsCanvasTransparent").checked=canvasTransparent;
 $("#wsCanvasBackground").disabled=canvasTransparent;
 $("#wsCanvasBackgroundHex").disabled=canvasTransparent;
 $("#wsCanvasBackground").value=canvasHex;
 $("#wsCanvasBackgroundHex").value=canvasHex.toUpperCase();
 $("#wsCanvasSize").textContent=`${state.config.canvas.width} × ${state.config.canvas.height}`;
 const live=state.widget.status==="live";updateEditorLifecycle();
 const liveText=$("#wsLiveMetricText");
 liveText.textContent=staticMode?"FREIES OVERLAY · KEINE PLATTFORMDATEN":chatMode?`TIKTOK LIVE CHAT · ${r.status}`:manualMode?`${fmt(r.current)} · ${d.mode==="goal"?"MANUELLES GOAL":"MANUELLER COUNTER"}`:manualTimerMode?`${r.timer} · STREAM TIMER · ${r.status}`:timerMode?`${r.timer} · LIVE TIMER · ${r.status}`:eventMode?`${eventLabel(d.event_type)} Event Queue · ${r.status}`:`${fmt(r.current)} · ${metricLabel(state.config.data?.metric||d.metric)} · ${r.status}`;
 liveText.closest(".ws-live-data-bar")?.classList.toggle("testing",state.testValue!=null||state.testEvent!=null||simulatorActive());const testBadge=$("#wsTestDataBadge");if(testBadge)testBadge.hidden=!simulatorActive();
 $("#wsLayerCount").textContent=`${state.config.elements?.length||0} Elemente`;
 $("#wsSnapButton").classList.toggle("active",state.snap);
 const tikTokOutput=$("#wsOutputProfile option[value='tiktok_vertical']");
 if(tikTokOutput)tikTokOutput.disabled=false;
 const obs=$("#wsObsPanel");obs.hidden=!live;
 if(!obs.hidden){$("#wsObsUrl").value=state.widget.source_url;$("#wsOpenObs").href=state.widget.source_url}
 renderEditorModeUi();renderWidgetQuickDesign();renderOutputInspector();renderCanvas();renderLayers();renderProperties();renderZoomUi();renderSimpleEditorUi();renderEditorAssetShelf();renderSimpleReadiness();
 $("#wsGuidesButton")?.classList.toggle("active",state.guides);const gridToggle=$("#wsGridToggle"),gridStep=$("#wsGridStep");if(gridToggle)gridToggle.setAttribute("aria-pressed",String(Boolean(state.gridVisible)));if(gridStep)gridStep.value=String(window.CFSR58SmartGuides?.validStep(state.gridStep)||5);
}
function renderEditorModeUi(){
 if(state.experienceMode==="simple"&&state.editorMode!=="quick")state.editorMode="quick";
 const free=state.editorMode==="free"&&state.experienceMode==="pro";
 $$('[data-editor-mode]').forEach(button=>{const active=button.dataset.editorMode===state.editorMode;button.classList.toggle("active",active);button.setAttribute("aria-selected",active?"true":"false")});
 $$('[data-mode-scope="free"]').forEach(node=>node.hidden=!free);
 const hint=$("#wsModeHint");if(hint)hint.textContent=free?"Alle Gestaltungsoptionen sind freigeschaltet. Technische Gruppen bleiben zunächst eingeklappt.":"Schnell gestalten zeigt die wichtigsten Optionen. Für Position, Canvas, Layer und Ausgabe wähle „Frei gestalten“.";
 renderExperienceUi();
}
function setEditorMode(mode){
 if(mode==="free"&&state.experienceMode!=="pro"){setExperienceMode("pro",{announce:false});state.editorMode="free"}
 else state.editorMode=mode==="free"?"free":"quick";
 try{localStorage.setItem(WS_EDITOR_MODE_KEY,state.editorMode)}catch{}
 renderEditor();const panel=$("#wsGlobalDesignPanel");if(panel)panel.open=state.editorMode==="quick";requestAnimationFrame(fitCanvas)
}

function renderCanvas(){const c=$("#wsCanvas"),stage=$("#wsStage"),viewport=$("#wsStageViewport"),w=state.config.canvas.width,h=state.config.canvas.height,z=state.zoom||1,sim=simulatorState(),animate=Boolean(sim.active&&sim.animate);c.style.width=w+"px";c.style.height=h+"px";c.style.background=state.config.canvas.background||"transparent";c.innerHTML=renderWidgetHtml(state.config,runtimeData(state.config),false,animate);if(animate)sim.animate=false;stage.style.width=w+"px";stage.style.height=h+"px";stage.style.transform=`scale(${z})`;stage.style.transformOrigin="top left";if(viewport){viewport.style.width=Math.max(1,w*z)+"px";viewport.style.height=Math.max(1,h*z)+"px"}const selected=new Set(selectionIds());$$('[data-element]',c).forEach(el=>{el.style.pointerEvents="auto";el.style.cursor="pointer";el.classList.toggle("ws-multi-selected",selected.has(el.dataset.element));el.onpointerdown=ev=>{ev.stopPropagation();const additive=ev.shiftKey||ev.ctrlKey||ev.metaKey;selectElement(el.dataset.element,additive);if(selectionIds().includes(el.dataset.element)){state.selectedId=el.dataset.element;beginDrag(ev,"move")}}});const guides=$("#wsSafeGuides");if(guides)guides.hidden=!state.guides;renderGridOverlay();renderSelection()}
function renderSelection(){const box=$("#wsSelection"),e=getSelected(),count=selectionIds().length;if(!e||e.visible===false){box.hidden=true;return}box.hidden=false;box.style.left=e.position.x+"px";box.style.top=e.position.y+"px";box.style.width=e.size.width+"px";box.style.height=e.size.height+"px";box.style.transform=`rotate(${Number(e.rotation||0)}deg)`;box.style.pointerEvents=e.locked?"none":"auto";$("#wsSelectionLabel").textContent=(e.name||e.type)+(count>1?` · ${count} ausgewählt`:"");box.onpointerdown=ev=>{if(ev.target.classList.contains("ws-resize-handle"))return;beginDrag(ev,"move")};$(".ws-resize-handle",box).onpointerdown=ev=>{ev.stopPropagation();beginDrag(ev,"resize")}}
function renderGridOverlay(){
 const overlay=$("#wsGridOverlay"),alignment=$("#wsAlignmentOverlay");if(!state.config)return;
 const canvas=state.config.canvas,w=Number(canvas.width)||1,h=Number(canvas.height)||1,step=window.CFSR58SmartGuides?.validStep(state.gridStep)||5;
 if(overlay){overlay.hidden=!state.gridVisible;overlay.style.width=w+"px";overlay.style.height=h+"px";overlay.style.backgroundSize=step+"px "+step+"px"}
 if(alignment){const drag=state.drag;alignment.hidden=!(drag&&(drag.guideX!=null||drag.guideY!=null));alignment.style.width=w+"px";alignment.style.height=h+"px";const x=$(".ws-r58-align-x",alignment),y=$(".ws-r58-align-y",alignment);if(x){x.style.display=drag?.guideX!=null?"block":"none";if(drag?.guideX!=null)x.style.left=drag.guideX+"px"}if(y){y.style.display=drag?.guideY!=null?"block":"none";if(drag?.guideY!=null)y.style.top=drag.guideY+"px"}}
}
function beginDrag(ev,mode){const e=getSelected();if(!e||e.locked)return;ev.preventDefault();const movable=getSelectedElements().filter(x=>!x.locked);state.drag={mode,startX:ev.clientX,startY:ev.clientY,x:e.position.x,y:e.position.y,w:e.size.width,h:e.size.height,items:movable.map(x=>({id:x.id,x:x.position.x,y:x.position.y})),changed:false,guideX:null,guideY:null};window.addEventListener("pointermove",onDrag);window.addEventListener("pointerup",endDrag,{once:true})}
function snapValue(v){const step=window.CFSR58SmartGuides?.validStep(state.gridStep)||5;return state.snap?Math.round(v/step)*step:Math.round(v)}
function onDrag(ev){if(!state.drag)return;const e=getSelected(),helper=window.CFSR58SmartGuides;if(!e||!helper)return;const z=state.zoom||1,dx=(ev.clientX-state.drag.startX)/z,dy=(ev.clientY-state.drag.startY)/z;const drag=state.drag;
 if(drag.mode==="move"){
  const delta=helper.move({startX:drag.x,startY:drag.y,dx,dy,width:drag.w,height:drag.h,canvasWidth:state.config.canvas.width,canvasHeight:state.config.canvas.height,step:state.gridStep,enabled:state.snap});
  drag.guideX=delta.guideX;drag.guideY=delta.guideY;
  for(const start of drag.items||[]){const item=state.config.elements.find(x=>x.id===start.id);if(!item)continue;item.position.x=start.x+delta.dx;item.position.y=start.y+delta.dy}
 }else{
  const size=helper.resize(drag.w,drag.h,dx,dy,state.gridStep,state.snap);e.size.width=size.width;e.size.height=size.height;drag.guideX=null;drag.guideY=null;
 }
 drag.changed=drag.changed|| (drag.mode==="move"?drag.items.some(start=>{const item=state.config.elements.find(x=>x.id===start.id);return item&&(item.position.x!==start.x||item.position.y!==start.y)}):e.size.width!==drag.w||e.size.height!==drag.h);
 renderCanvas();renderProperties();
}
function endDrag(){window.removeEventListener("pointermove",onDrag);const changed=state.drag?.changed;state.drag=null;if(changed)commitChange();else renderGridOverlay()}

function layerIcon(type){return type==="text"?"T":type==="counter"?"#":type==="progress"?"▰":type==="image"?"◎":type==="video"?"▶":type==="chat"?"☰":"□"}
function widgetLayerList(){
 const helper=window.CFSR56WidgetLayers;
 const list=helper.ordered(state.config?.elements||[]);
 return helper.filtered(list,state.layerSearch);
}
function widgetLayerSelect(id,event={}){
 const list=widgetLayerList(),ids=list.map(item=>item.id),helper=window.CFSR56WidgetLayers;
 if(event.shiftKey&&state.layerAnchorId&&ids.includes(state.layerAnchorId)){
  const range=helper.range(ids,state.layerAnchorId,id);
  const target=event.ctrlKey||event.metaKey?[...new Set([...selectionIds(),...range])]:range;
  setSelection(target,id);
 }else{
  const additive=Boolean(event.ctrlKey||event.metaKey);
  if(additive){const previous=selectionIds();const next=previous.includes(id)?previous.filter(x=>x!==id):[...previous,id];setSelection(next,next.at(-1)||null)}
  else setSelection([id],id);
  state.layerAnchorId=id;
 }
 renderLayers();renderProperties();renderCanvas();
}
function widgetLayerBatch(mode){
 const items=getSelectedElements();if(!items.length)return;
 const helper=window.CFSR56WidgetLayers;
 if(!helper.batch(items,mode))return;
 commitChange();
}
function widgetLayerTransform(action){
 const selected=getSelectedElements(),active=selected.filter(e=>!e.locked),status=$("#wsLayerGeometryStatus");
 if(active.length<2){if(status)status.textContent="Bitte mindestens zwei ungesperrte Ebenen auswählen.";return}
 const helper=window.CFSR57Geometry;
 if(!helper){if(status)status.textContent="Ausrichtungswerkzeug nicht geladen.";return}
 // Pure geometry mutates only editable selected items. Commit exactly one history entry.
 const changed=helper.apply(selected,action,state.selectedId);
 if(!changed){if(status)status.textContent="Keine Änderung möglich. Abstand, Größe oder Auswahl prüfen.";return}
 commitChange();
 if(status)status.textContent=`${active.length} Ebenen bearbeitet · 1 Rückgängig-Schritt.`;
}
function renderLayers(){
 const host=$("#wsLayers"),helper=window.CFSR56WidgetLayers;
 if(!host||!state.config||!helper)return;
 const all=helper.ordered(state.config.elements||[]),list=helper.filtered(all,state.layerSearch),selected=new Set(selectionIds());
 const count=$("#wsLayerCount");if(count)count.textContent=`${selected.size>1?`${selected.size} ausgewählt · `:""}${list.length===all.length?all.length:`${list.length}/${all.length}`} Elemente`;
 const search=$("#wsLayerSearch");if(search&&search.value!==state.layerSearch)search.value=state.layerSearch;
 const batch=$("#wsLayerBatch");if(batch){batch.hidden=selected.size<2;const number=$("#wsLayerBatchCount");if(number)number.textContent=`${selected.size} ausgewählt`}
 const selectAll=$("#wsLayerSelectFiltered");if(selectAll)selectAll.disabled=!list.length;
 const geometry=$("#wsLayerGeometry");if(geometry){geometry.hidden=selected.size<2;const count=getSelectedElements().filter(e=>!e.locked).length;$$('[data-r57-transform]',geometry).forEach(button=>{button.disabled=count<2||(button.dataset.r57Transform.startsWith('distribute-')&&count<3)});const status=$("#wsLayerGeometryStatus");if(status&&count<2)status.textContent="Mindestens zwei ungesperrte Ebenen nötig.";}
 host.innerHTML=list.length?list.map(e=>`<div class="ws-layer-row ${selected.has(e.id)?"active":""}" data-r56-id="${esc(e.id)}"><button class="ws-layer-main" data-layer="${esc(e.id)}" type="button" aria-pressed="${selected.has(e.id)}" title="${esc(e.name||e.type)} auswählen"><span class="ws-layer-icon">${layerIcon(e.type)}</span><span class="ws-layer-copy"><strong>${esc(e.name||e.type)}</strong><small>${esc(e.type)}${selected.has(e.id)&&selected.size>1?" · MULTI":""}</small></span></button><div class="ws-layer-actions"><button type="button" data-layer-visible="${esc(e.id)}" aria-label="${e.visible===false?"Einblenden":"Ausblenden"}: ${esc(e.name||e.type)}" aria-pressed="${e.visible!==false}">${e.visible===false?"○":"●"}</button><button type="button" data-layer-lock="${esc(e.id)}" aria-label="${e.locked?"Entsperren":"Sperren"}: ${esc(e.name||e.type)}" aria-pressed="${Boolean(e.locked)}">${e.locked?"🔒":"◇"}</button></div></div>`).join(""):`<p class="cfs-r56-empty">${all.length?"Keine passenden Ebenen.":"Noch keine Ebenen vorhanden."}</p>`;
 $$('[data-layer]',host).forEach(b=>b.onclick=ev=>widgetLayerSelect(b.dataset.layer,ev));
 $$('[data-layer-visible]',host).forEach(b=>b.onclick=ev=>{ev.stopPropagation();const e=state.config.elements.find(x=>x.id===b.dataset.layerVisible);if(e){e.visible=e.visible===false;commitChange()}});
 $$('[data-layer-lock]',host).forEach(b=>b.onclick=ev=>{ev.stopPropagation();const e=state.config.elements.find(x=>x.id===b.dataset.layerLock);if(e){e.locked=!e.locked;commitChange()}});
}

function getSelected(){return state.config?.elements?.find(e=>e.id===state.selectedId)||null}
function selectElement(id,additive=false){const current=selectionIds();if(additive){if(current.includes(id)){const next=current.filter(x=>x!==id);setSelection(next,next.at(-1)||null)}else setSelection([...current,id],id)}else setSelection([id],id);renderLayers();renderProperties();renderCanvas()}
function field(label,value,type="text",attrs=""){return `<label class="ws-field"><span>${label}</span><input data-prop="${label}" type="${type}" value="${esc(value)}" ${attrs}></label>`}
function selectField(label,value,options){return `<label class="ws-field"><span>${label}</span><select data-prop="${label}">${options.map(o=>`<option value="${esc(o[0])}" ${String(value)===String(o[0])?"selected":""}>${esc(o[1])}</option>`).join("")}</select></label>`}
function colorField(label,value){const fallback=/Textfarbe/i.test(label)?"#f4f8ff":/Schatten/i.test(label)?"#000000":/Hintergrund/i.test(label)?"#071321":"#148cff",hex=normalizeHex(value,fallback).toUpperCase();return `<label class="ws-field"><span>${label}</span><div class="ws-color-control"><input class="ws-color-input" data-prop="${label}" type="color" value="${hex}" aria-label="${esc(label)} wählen"><input class="ws-color-hex" data-color-hex="${label}" type="text" maxlength="7" spellcheck="false" value="${hex}" aria-label="${esc(label)} als HEX"></div></label>`}
function frameCapable(e){return ["text","counter","shape","progress","image","video","chat"].includes(e?.type)}
function frameDefaults(e){e.style=e.style||{};if(e.style.backgroundColor==null)e.style.backgroundColor="transparent";if(e.style.borderRadius==null)e.style.borderRadius=0;if(e.style.borderWidth==null)e.style.borderWidth=0;if(e.style.borderColor==null)e.style.borderColor="transparent";if(e.style.borderStyle==null)e.style.borderStyle="solid";if(e.style.padding==null)e.style.padding=0}
function quickFrameHtml(e){
 if(!frameCapable(e))return"";frameDefaults(e);
 const accent=normalizeHex(e.style.borderColor,normalizeHex(e.style.glowColor,"#148cff"));
 return `<div class="ws-property-group ws-quick-frame"><div class="ws-property-group-label">RAHMEN & EFFEKTE</div>${colorField("Akzentfarbe",accent)}<div class="ws-property-row">${field("Rahmendicke",e.style.borderWidth||0,"number",'min="0" max="20"')}${field("Radius",e.style.borderRadius||0,"number",'min="0" max="500"')}</div>${selectField("Randstil",e.style.borderStyle||"solid",[["solid","Durchgezogen"],["dashed","Gestrichelt"],["dotted","Gepunktet"],["double","Doppelt"]])}<div class="ws-property-row">${field("Glow",e.style.glowBlur||0,"number",'min="0" max="80"')}${field("Schatten",e.style.shadowBlur||0,"number",'min="0" max="80"')}</div>${field("Transparenz",Math.round((1-(e.opacity??1))*100),"number",'min="0" max="100"')}<small class="ws-field-help">Transparenz: 0 % = voll sichtbar, 100 % = unsichtbar.</small></div>`;
}
function bindPropertyControls(host){
 $$('input[data-prop],select[data-prop]',host).forEach(inp=>inp.onchange=()=>applyProp(inp.dataset.prop,inp.value));
 $$('input[data-color-hex]',host).forEach(inp=>inp.onchange=()=>{const hex=normalizeHex(inp.value,null);if(!hex){message("Bitte eine HEX-Farbe wie #148CFF eingeben.","warn");renderProperties();return}applyProp(inp.dataset.colorHex,hex)});
 $$('input[data-check]',host).forEach(inp=>inp.onchange=()=>{const el=getSelected();el[inp.dataset.check]=inp.checked;commitChange()});
 $$('[data-palette]',host).forEach(btn=>btn.onclick=()=>applyPalette(btn.dataset.palette));
 $$('[data-frame-preset]',host).forEach(btn=>btn.onclick=()=>applyFramePreset(btn.dataset.framePreset));
 $$('[data-effect-preset]',host).forEach(btn=>btn.onclick=()=>applyEffectPreset(btn.dataset.effectPreset));
 $$('[data-simple-animation]',host).forEach(btn=>btn.onclick=()=>applySimpleAnimationPreset(btn.dataset.simpleAnimation));
 $$('[data-position-preset]',host).forEach(btn=>btn.onclick=()=>applyPositionPreset(btn.dataset.positionPreset));
 $$('[data-size-preset]',host).forEach(btn=>btn.onclick=()=>applySizePreset(btn.dataset.sizePreset));
 $$('.ws-free-section',host).forEach(section=>section.addEventListener("toggle",()=>{if(!section.open)return;$$('.ws-free-section',host).forEach(other=>{if(other!==section)other.open=false})}));
 const uploader=$("#wsImageUpload",host);if(uploader)uploader.onchange=()=>handleImageUpload(uploader.files?.[0]);
 $$('[data-action="open-assets"]',host).forEach(button=>button.onclick=openAssetLibrary);
 $$('[data-action="open-image-editor"]',host).forEach(button=>button.onclick=openImageEditor);
}
function paletteButtons(keys,attribute){
 return keys.map(key=>{const p=paletteByKey(key);if(!p)return"";const recommended=recommendedPaletteKeys.includes(key);return `<button class="ws-palette-choice ${recommended?"is-recommended":""}" type="button" ${attribute}="${esc(key)}" title="${esc(p.label||key)}"><i style="--swatch:${p.accent};--swatch2:${p.second||p.accent}"></i><span>${esc(p.label||key)}</span>${recommended?"<b>★</b>":""}</button>`}).join("")
}
function frameButtons(keys,attribute){return keys.map(key=>{const item=framePresets.find(x=>x[0]===key);if(!item)return"";return `<button type="button" ${attribute}="${key}">${esc(item[1]).toUpperCase()}</button>`}).join("")}
function freeSection(title,subtitle,body,open=false,extraClass=""){return `<details class="ws-free-section ${extraClass}" ${open?"open":""}><summary><span><strong>${title}</strong><small>${subtitle}</small></span></summary><div class="ws-free-section-body">${body}</div></details>`}
function positionPresetHtml(){return `<div class="ws-free-mini-head"><span>POSITION SCHNELL SETZEN</span><small>Danach kannst du X/Y exakt anpassen.</small></div><div class="ws-position-presets"><button type="button" data-position-preset="top-left" title="Oben links">↖</button><button type="button" data-position-preset="top-center" title="Oben mittig">↑</button><button type="button" data-position-preset="top-right" title="Oben rechts">↗</button><button type="button" data-position-preset="center-left" title="Mitte links">←</button><button type="button" data-position-preset="center" title="Zentrieren">●</button><button type="button" data-position-preset="center-right" title="Mitte rechts">→</button><button type="button" data-position-preset="bottom-left" title="Unten links">↙</button><button type="button" data-position-preset="bottom-center" title="Unten mittig">↓</button><button type="button" data-position-preset="bottom-right" title="Unten rechts">↘</button></div><div class="ws-size-presets"><button type="button" data-size-preset="compact">KOMPAKT</button><button type="button" data-size-preset="standard">STANDARD</button><button type="button" data-size-preset="wide">BREIT</button><button type="button" data-size-preset="full">FAST VOLL</button></div>`}
function applyPositionPreset(key){const e=getSelected();if(!e||e.locked)return;const cw=Number(state.config?.canvas?.width)||600,ch=Number(state.config?.canvas?.height)||120,w=Number(e.size?.width)||1,h=Number(e.size?.height)||1,gap=Math.max(8,Math.min(24,Math.round(Math.min(cw,ch)*.08)));let x=e.position.x,y=e.position.y;if(key.includes("left"))x=gap;else if(key.includes("right"))x=cw-w-gap;else x=(cw-w)/2;if(key.startsWith("top"))y=gap;else if(key.startsWith("bottom"))y=ch-h-gap;else y=(ch-h)/2;e.position.x=Math.round(Math.max(-w+10,Math.min(cw-10,x)));e.position.y=Math.round(Math.max(-h+10,Math.min(ch-10,y)));commitChange()}
function applySizePreset(key){const e=getSelected();if(!e||e.locked)return;const cw=Number(state.config?.canvas?.width)||600;const ratios={compact:.25,standard:.4,wide:.65,full:.9};const ratio=ratios[key]||.4;const oldW=Math.max(1,Number(e.size?.width)||1),oldH=Math.max(1,Number(e.size?.height)||1),newW=Math.max(20,Math.round(cw*ratio));if(e.type==="image"||e.type==="video"||e.type==="shape"){const aspect=oldH/oldW;e.size.height=Math.max(10,Math.round(newW*aspect))}e.size.width=newW;commitChange()}
function simpleAnimationPresetHtml(){return `<div class="ws-simple-animation-presets"><button type="button" data-simple-animation="none"><strong>RUHIG</strong><small>Keine Bewegung</small></button><button type="button" data-simple-animation="fade"><strong>SOFT</strong><small>Sanft einblenden</small></button><button type="button" data-simple-animation="pop"><strong>POP</strong><small>Kurz & deutlich</small></button><button type="button" data-simple-animation="pulse"><strong>PULSE</strong><small>Bei Änderung</small></button></div>`}
function applySimpleAnimationPreset(key){const e=getSelected();if(!e)return;e.animation=e.animation||{};if(key==="none"){e.animation.enter="none";e.animation.change="none";e.animation.durationMs=500}else if(key==="fade"){e.animation.enter="fade";e.animation.change="none";e.animation.durationMs=500}else if(key==="pop"){e.animation.enter="pop";e.animation.change="none";e.animation.durationMs=450}else if(key==="pulse"){e.animation.enter="fade";e.animation.change="pulse";e.animation.durationMs=550}commitChange()}
function renderSimpleReadiness(){const host=$("#wsSimpleReadiness");if(!host||!state.config||state.view!=="editor")return;const d=def(state.widget?.widget_type),elements=(state.config.elements||[]).filter(e=>e.visible!==false),contentOk=elements.length>0,designOk=elements.some(e=>e.style&&((e.style.color)||(e.style.borderColor)||(e.style.fillColor)||(e.style.backgroundColor))),outputOk=Boolean(state.widget?.status==="live"&&state.widget?.published_config),testOk=Boolean(state.simplePreviewSeen);const checks={content:contentOk,design:designOk,test:testOk,output:outputOk};Object.entries(checks).forEach(([key,ok])=>{const row=host.querySelector(`[data-readiness="${key}"]`);if(!row)return;row.classList.toggle("ready",ok);const icon=row.querySelector("i");if(icon)icon.textContent=ok?"✓":"○"});const done=Object.values(checks).filter(Boolean).length,title=$("#wsSimpleReadinessTitle");if(title)title.textContent=done===4?"Bereit und veröffentlicht":`${done} von 4 Punkten bereit`;const output=host.querySelector('[data-readiness="output"] small');if(output)output.textContent=outputOk?"Veröffentlichte URL verfügbar":"Wird beim Veröffentlichen erstellt";const content=host.querySelector('[data-readiness="content"] small');if(content)content.textContent=d.source_kind==="live_bridge"?"TikTok LIVE Bridge benötigt":d.source_kind==="profile"?"TikTok Profil verbunden":d.source_kind==="static"?"Keine Plattformdaten nötig":"Widget & Datenquelle"}
function renderProperties(){
 const host=$("#wsProperties"),selected=getSelectedElements(),e=getSelected(),d=def(state.widget?.widget_type),staticMode=d.mode==="static";
 if(selected.length>1){$("#wsInspectorTitle").textContent=`${selected.length} Elemente`;$("#wsInspectorType").textContent="MULTI-SELECT";$("#wsAlignTools")?.classList.remove("disabled");host.innerHTML=`<div class="ws-multi-inspector"><span>MEHRFACHAUSWAHL</span><strong>${selected.length} Elemente ausgewählt</strong><p>${state.editorMode==="free"?"Verschiebe, richte aus oder ändere die Ebenen-Reihenfolge gemeinsam.":"Du kannst die Auswahl gemeinsam verschieben, kopieren oder duplizieren."}</p><div class="ws-multi-actions"><button type="button" data-multi-copy>KOPIEREN</button><button type="button" data-multi-duplicate>DUPLIZIEREN</button></div></div>`;$("[data-multi-copy]",host).onclick=copySelection;$("[data-multi-duplicate]",host).onclick=duplicateElement;return}
 if(!e){$("#wsInspectorTitle").textContent="Widget";$("#wsInspectorType").textContent=d.short_label||d.label;host.innerHTML='<div class="ws-inspector-empty"><span>◇</span><strong>Kein Element ausgewählt</strong><p>Klicke direkt in der Vorschau auf Text, Zähler, Balken, Bild oder Form. Im freien Modus erscheinen die Optionen danach in vier klaren Schritten.</p></div>';$("#wsAlignTools")?.classList.add("disabled");return}
 frameDefaults(e);$("#wsAlignTools")?.classList.remove("disabled");$("#wsInspectorTitle").textContent=e.name||"Element";$("#wsInspectorType").textContent=String(e.type||"ELEMENT").toUpperCase();
 let html="";
 if(state.editorMode==="quick"){
   let contentHtml="";
   if(e.type==="text")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">TEXT</div>${selectField("Schnellbindung",quickBindingValue(e),staticMode?[["custom","Eigener Inhalt"]]:quickBindings)}${field("Text",e.data?.text||"")}${colorField("Textfarbe",e.style?.color||"#ffffff")}${selectField("Schriftart",e.style?.fontFamily||"Inter",fontOptions)}<div class="ws-property-row">${field("Schriftgröße",e.style?.fontSize||20,"number",'min="8" max="200"')}${selectField("Ausrichtung",e.style?.textAlign||"left",[["left","Links"],["center","Mitte"],["right","Rechts"]])}</div></div>`;
   if(e.type==="counter")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">ZÄHLER</div>${selectField("Schnellbindung",quickBindingValue(e),staticMode?[["custom","Eigener Inhalt"]]:quickBindings)}${field("Format",e.data?.format||"{{current}}")}${colorField("Textfarbe",e.style?.color||"#ffffff")}${selectField("Schriftart",e.style?.fontFamily||"Inter",fontOptions)}<div class="ws-property-row">${field("Schriftgröße",e.style?.fontSize||18,"number",'min="8" max="200"')}${selectField("Ausrichtung",e.style?.textAlign||"right",[["left","Links"],["center","Mitte"],["right","Rechts"]])}</div></div>`;
   if(e.type==="progress")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">FORTSCHRITT</div>${selectField("Füllung",e.style?.gradientEnabled?"gradient":"solid",[["solid","Einfarbig"],["gradient","Verlauf"]])}<div class="ws-property-row">${colorField("Füllfarbe",e.style?.fillColor||"#148cff")}${colorField("Hintergrund",e.style?.backgroundColor||"#1c2a38")}</div></div>`;
   if(e.type==="shape")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">FORM</div>${selectField("Form",e.data?.shape||"rectangle",[["rectangle","Rechteck"],["ellipse","Kreis / Ellipse"],["line","Linie"]])}${colorField("Hintergrund",e.style?.backgroundColor||"#071321")}</div>`;
   if(e.type==="image")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">BILD</div>${selectField("Bildquelle",e.data?.binding||"",staticMode?[["","Eigenes Bild"]]:[["tiktok.avatar","TikTok Profilbild"],["event.actor_avatar","TikTok Event Avatar"],["","Eigenes Bild"]])}<label class="ws-field"><span>Eigene Datei</span><input id="wsImageUpload" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><small class="ws-field-help">Upload → erkennen → direkt verwenden.</small></label><div class="ws-image-quick-actions"><button class="ws-mini-button primary" type="button" data-action="open-image-editor">BILD BEARBEITEN</button><button class="ws-mini-button" type="button" data-action="open-assets">DATEIBIBLIOTHEK ÖFFNEN</button></div><small class="ws-field-help">Zuschneiden, Zoom, Fokus, Helligkeit, Kontrast, Sättigung und Masken – das Original bleibt erhalten.</small></div>`;
   if(e.type==="video")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">VIDEO</div><div class="ws-binding-note">Videos kommen aus deiner Creator-Dateibibliothek. MP4 und WebM werden unterstützt.</div><button class="ws-mini-button" type="button" data-action="open-assets">VIDEO AUS BIBLIOTHEK WÄHLEN</button></div>`;
   if(e.type==="chat")contentHtml=`<div class="ws-property-group"><div class="ws-property-group-label">CHAT</div><small class="ws-field-help">TikTok liefert die Nachrichten. Du entscheidest nur, wie sie aussehen.</small><div class="ws-property-row">${field("Nachrichten",e.data?.maxMessages||6,"number",'min="1" max="12"')}${selectField("Avatare",e.data?.showAvatar===false?"no":"yes",[["yes","An"],["no","Aus"]])}</div>${selectField("Schriftart",e.style?.fontFamily||"Inter",fontOptions)}<div class="ws-property-row">${field("Schriftgröße",e.style?.fontSize||20,"number",'min="9" max="64"')}${field("Avatargröße",e.style?.avatarSize||34,"number",'min="18" max="80"')}</div><div class="ws-property-row">${colorField("Username-Farbe",e.style?.usernameColor||"#20d4e6")}${colorField("Nachrichtenfarbe",e.style?.messageColor||"#f4f8ff")}</div>${colorField("Nachrichtenbox",e.style?.messageBackground||"#071321")}</div>`;
   if(!contentHtml)contentHtml='<div class="ws-binding-note">Für dieses Element gibt es keine zusätzlichen Inhaltsoptionen.</div>';
   const designHtml=`<div class="ws-property-group ws-quick-design"><div class="ws-property-group-label">EMPFOHLENE FARBEN</div><small class="ws-field-help">Ein Klick reicht. Weitere Farben findest du unter „Ganzes Widget“.</small><div class="ws-palette-grid ws-palette-grid-compact">${paletteButtons(recommendedPaletteKeys,'data-palette')}</div><div class="ws-property-group-label ws-quick-subhead">RAHMEN</div><div class="ws-frame-preset-grid">${frameButtons(popularFrameKeys,'data-frame-preset')}</div></div>${quickFrameHtml(e)}`;
   const positionHtml=state.experienceMode==="simple"?`<div class="ws-property-group ws-quick-position ws-simple-position-clean"><div class="ws-property-group-label">POSITION &amp; GRÖSSE</div><small class="ws-field-help">Wähle nur Platz und Größe. Für Pixelwerte, Rotation und Ebenen gibt es den Profi-Modus.</small>${positionPresetHtml()}<div class="ws-simple-position-note"><span>↔</span><p>Du kannst das Element außerdem direkt in der Vorschau ziehen und an die gewünschte Stelle setzen.</p></div></div>`:`<div class="ws-property-group ws-quick-position"><div class="ws-property-group-label">POSITION &amp; GRÖSSE</div><small class="ws-field-help">Wähle eine Position und eine passende Größe. Du kannst das Element zusätzlich direkt in der Vorschau ziehen.</small>${positionPresetHtml()}<details class="ws-advanced-inline ws-quick-advanced"><summary>Exakte Werte</summary><div class="ws-advanced-inline-body"><div class="ws-property-row">${field("X",e.position.x,"number")}${field("Y",e.position.y,"number")}</div><div class="ws-property-row">${field("Breite",e.size.width,"number",'min="1"')}${field("Höhe",e.size.height,"number",'min="1"')}</div>${field("Rotation",e.rotation||0,"number",'min="-360" max="360"')}</div></details></div>`;
   const effectsHtml=state.experienceMode==="simple"?`<div class="ws-property-group ws-quick-effects ws-simple-effects-clean"><div class="ws-property-group-label">EFFEKT &amp; BEWEGUNG</div><small class="ws-field-help">Zwei Entscheidungen reichen: Effektstärke und Bewegungsart. Exakte Werte bleiben im Profi-Modus.</small>${simpleEffectPresetButtons()}<div class="ws-property-group-label ws-quick-subhead">BEWEGUNG</div>${simpleAnimationPresetHtml()}<div class="ws-simple-position-note"><span>✓</span><p>Für Goals und Counter empfehlen wir „Ruhig“ oder „Soft“. Alerts dürfen mit „Pop“ oder „Pulse“ auffälliger sein.</p></div></div>`:`<div class="ws-property-group ws-quick-effects"><div class="ws-property-group-label">EFFEKT</div><small class="ws-field-help">Starte dezent. Für Alerts darf es gern etwas stärker sein.</small>${simpleEffectPresetButtons()}<div class="ws-property-group-label ws-quick-subhead">ANIMATION</div>${selectField("Einblenden",e.animation?.enter||"none",[["none","Keine"],["fade","Fade"],["pop","Pop"],["slide-up","Slide Up"]])}<div class="ws-quick-advanced">${selectField("Bei Änderung",e.animation?.change||"none",[["none","Keine"],["pulse","Pulse"],["glow","Glow"]])}</div></div>`;
   html=`<div data-simple-panel="content">${contentHtml}</div><div data-simple-panel="design">${designHtml}</div><div data-simple-panel="position">${positionHtml}</div><div data-simple-panel="effects">${effectsHtml}</div>`;
 }else{
   let content="";
   if(e.type==="text")content=`${selectField("Schnellbindung",quickBindingValue(e),staticMode?[["custom","Eigener Inhalt"]]:quickBindings)}${field("Text",e.data?.text||"")}${staticMode?'<div class="ws-binding-note">Freier OBS-Inhalt · keine TikTok-Datenquelle.</div>':'<div class="ws-binding-note"><span>{{current}}</span> Wert · <span>{{target}}</span> Ziel · <span>{{actor}}</span> TikTok User · <span>{{gift}}</span> Gift</div>'}${selectField("Schriftart",e.style?.fontFamily||"Inter",fontOptions)}<div class="ws-property-row">${field("Schriftgröße",e.style?.fontSize||20,"number",'min="8" max="200"')}${selectField("Gewicht",e.style?.fontWeight||800,[[400,"Regular"],[600,"Semi Bold"],[700,"Bold"],[800,"Extra Bold"],[900,"Black"]])}</div><div class="ws-property-row">${field("Zeichenabstand",e.style?.letterSpacing||0,"number",'min="-8" max="30" step="0.5"')}${selectField("Schreibweise",e.style?.textTransform||"none",[["none","Normal"],["uppercase","GROSSBUCHSTABEN"],["lowercase","kleinbuchstaben"]])}</div><div class="ws-property-row">${colorField("Textfarbe",e.style?.color||"#ffffff")}${selectField("Ausrichtung",e.style?.textAlign||"left",[["left","Links"],["center","Mitte"],["right","Rechts"]])}</div>`;
   if(e.type==="counter")content=`${selectField("Schnellbindung",quickBindingValue(e),staticMode?[["custom","Eigener Inhalt"]]:quickBindings)}${field("Format",e.data?.format||"{{current}}")}${selectField("Schriftart",e.style?.fontFamily||"Inter",fontOptions)}<div class="ws-property-row">${field("Schriftgröße",e.style?.fontSize||18,"number",'min="8" max="200"')}${selectField("Gewicht",e.style?.fontWeight||800,[[400,"Regular"],[600,"Semi Bold"],[700,"Bold"],[800,"Extra Bold"],[900,"Black"]])}</div><div class="ws-property-row">${field("Zeichenabstand",e.style?.letterSpacing||0,"number",'min="-8" max="30" step="0.5"')}${selectField("Schreibweise",e.style?.textTransform||"none",[["none","Normal"],["uppercase","GROSSBUCHSTABEN"],["lowercase","kleinbuchstaben"]])}</div><div class="ws-property-row">${colorField("Textfarbe",e.style?.color||"#ffffff")}${selectField("Ausrichtung",e.style?.textAlign||"right",[["left","Links"],["center","Mitte"],["right","Rechts"]])}</div>`;
   if(e.type==="progress")content=`${selectField("Füllung",e.style?.gradientEnabled?"gradient":"solid",[["solid","Einfarbig"],["gradient","Verlauf"]])}<div class="ws-property-row">${colorField("Füllfarbe",e.style?.fillColor||"#148cff")}${colorField("Hintergrund",e.style?.backgroundColor||"#1c2a38")}</div><div class="ws-property-row">${colorField("Verlauf Start",e.style?.gradientFrom||"#148cff")}${colorField("Verlauf Ende",e.style?.gradientTo||"#20d4e6")}</div>${field("Verlauf Winkel",e.style?.gradientAngle||90,"number",'min="0" max="360"')}`;
   if(e.type==="shape")content=`${selectField("Form",e.data?.shape||"rectangle",[["rectangle","Rechteck"],["ellipse","Kreis / Ellipse"],["line","Linie"]])}${selectField("Füllung",e.style?.gradientEnabled?"gradient":"solid",[["solid","Einfarbig"],["gradient","Verlauf"]])}<div class="ws-property-row">${colorField("Hintergrund",e.style?.backgroundColor||"#071321")}${colorField("Verlauf Start",e.style?.gradientFrom||"#148cff")}</div><div class="ws-property-row">${colorField("Verlauf Ende",e.style?.gradientTo||"#20d4e6")}${field("Verlauf Winkel",e.style?.gradientAngle||90,"number",'min="0" max="360"')}</div>`;
   if(e.type==="image")content=`${selectField("Bildquelle",e.data?.binding||"",staticMode?[["","Eigenes Bild"]]:[["tiktok.avatar","TikTok Profilbild"],["event.actor_avatar","TikTok Event Avatar"],["","Eigenes Bild"]])}<label class="ws-field"><span>Eigene Datei</span><input id="wsImageUpload" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><small class="ws-field-help">Upload → automatische Erkennung → Creator-Dateibibliothek.</small></label><div class="ws-image-quick-actions"><button class="ws-mini-button primary" type="button" data-action="open-image-editor">MEDIA EDITOR ÖFFNEN</button><button class="ws-mini-button" type="button" data-action="open-assets">DATEIBIBLIOTHEK ÖFFNEN</button></div>${field("Bild URL",e.data?.binding?"":((e.data?.src?.startsWith("https://")||e.data?.src?.startsWith("/widget-assets/"))?e.data.src:""))}${selectField("Bildmodus",e.style?.objectFit||"cover",[["cover","Füllen"],["contain","Einpassen"],["fill","Strecken"]])}`;
   if(e.type==="video")content=`<div class="ws-binding-note">Das Video wird aus deiner Creator-Dateibibliothek geladen. Für Overlays empfehlen wir kurze, optimierte MP4/WebM-Dateien.</div><button class="ws-mini-button" type="button" data-action="open-assets">VIDEO AUS BIBLIOTHEK WÄHLEN</button>${field("Video URL",e.data?.src||"")}${selectField("Videomodus",e.style?.objectFit||"cover",[["cover","Füllen"],["contain","Einpassen"],["fill","Strecken"]])}<div class="ws-property-row">${selectField("Stumm",e.data?.muted!==false?"yes":"no",[["yes","Ja"],["no","Nein"]])}${selectField("Loop",e.data?.loop!==false?"yes":"no",[["yes","Ja"],["no","Nein"]])}</div>${selectField("Autoplay",e.data?.autoplay!==false?"yes":"no",[["yes","Ja"],["no","Nein"]])}`;
   if(e.type==="chat")content=`<div class="ws-binding-note"><strong>TikTok LIVE Chat</strong> ist die Datenquelle. Im OBS-Bereich wird derselbe TikTok-Chat als Browser-Overlay ausgegeben.</div><div class="ws-property-row">${field("Nachrichten",e.data?.maxMessages||6,"number",'min="1" max="12"')}${field("Avatargröße",e.style?.avatarSize||34,"number",'min="18" max="80"')}</div><div class="ws-property-row">${selectField("Avatare",e.data?.showAvatar===false?"no":"yes",[["yes","An"],["no","Aus"]])}${selectField("Zeitstempel",e.data?.showTimestamp?"yes":"no",[["no","Aus"],["yes","An"]])}</div>${selectField("Chat-Richtung",e.data?.newestAtBottom===false?"top":"bottom",[["bottom","Neueste Nachricht unten"],["top","Neueste Nachricht oben"]])}${selectField("Schriftart",e.style?.fontFamily||"Inter",fontOptions)}<div class="ws-property-row">${field("Schriftgröße",e.style?.fontSize||20,"number",'min="9" max="64"')}${selectField("Gewicht",e.style?.fontWeight||700,[[400,"Regular"],[600,"Semi Bold"],[700,"Bold"],[800,"Extra Bold"],[900,"Black"]])}</div><div class="ws-property-row">${colorField("Username-Farbe",e.style?.usernameColor||"#20d4e6")}${colorField("Nachrichtenfarbe",e.style?.messageColor||"#f4f8ff")}</div><div class="ws-property-row">${colorField("Bot-Farbe",e.style?.botColor||"#39e69d")}${colorField("Nachrichtenbox",e.style?.messageBackground||"#071321")}</div>${colorField("Chat-Hintergrund",e.style?.backgroundColor||"#071321")}${field("Nachrichtenabstand",e.style?.gap||8,"number",'min="0" max="40"')}`;
   if(!content)content='<div class="ws-binding-note">Für dieses Element gibt es keine zusätzlichen Inhaltsoptionen.</div>';
   const layout=`<div class="ws-free-tip"><strong>Einfach:</strong> Ziehe das Element direkt in der Vorschau oder nutze eine Position unten.</div>${positionPresetHtml()}<details class="ws-advanced-inline"><summary>Exakte Position &amp; Größe</summary><div class="ws-advanced-inline-body">${field("Name",e.name)}<div class="ws-property-row">${field("X",e.position.x,"number")}${field("Y",e.position.y,"number")}</div><div class="ws-property-row">${field("Breite",e.size.width,"number",'min="1"')}${field("Höhe",e.size.height,"number",'min="1"')}</div><div class="ws-property-row">${field("Rotation",e.rotation||0,"number",'min="-360" max="360"')}${field("Ebene",e.zIndex||0,"number",'min="-1000" max="1000"')}</div><div class="ws-property-row">${field("Deckkraft",Math.round((e.opacity??1)*100),"number",'min="0" max="100"')}${(e.type==="text"||e.type==="counter"||e.type==="chat")?field("Padding",e.style?.padding||0,"number",'min="0" max="100"'):""}</div><div class="ws-toggle-stack"><label class="ws-inline-check"><span>Sichtbar</span><input data-check="visible" type="checkbox" ${e.visible!==false?"checked":""}></label><label class="ws-inline-check"><span>Gesperrt</span><input data-check="locked" type="checkbox" ${e.locked?"checked":""}></label></div></div></details>`;
   const style=`<div class="ws-free-tip"><strong>Einfach:</strong> Erst Farbwelt, dann Rahmen wählen. HEX und Feineinstellungen sind optional.</div>${paletteLibraryHtml('data-palette',true)}<div class="ws-free-mini-head"><span>RAHMEN</span><small>${framePresets.length} Stile in übersichtlichen Kategorien.</small></div>${frameLibraryHtml('data-frame-preset')}<details class="ws-advanced-inline"><summary>Eigene Farben &amp; Rahmenwerte</summary><div class="ws-advanced-inline-body">${(e.type==="text"||e.type==="counter"||e.type==="chat")?colorField("Hintergrundfarbe",e.style?.backgroundColor||"#000000"):""}${colorField("Akzentfarbe",normalizeHex(e.style?.borderColor,normalizeHex(e.style?.glowColor,"#148cff")))}<div class="ws-property-row">${field("Rahmendicke",e.style?.borderWidth||0,"number",'min="0" max="20"')}${field("Radius",e.style?.borderRadius||0,"number",'min="0" max="500"')}</div>${selectField("Randstil",e.style?.borderStyle||"solid",[["solid","Durchgezogen"],["dashed","Gestrichelt"],["dotted","Gepunktet"],["double","Doppelt"]])}${field("Transparenz",Math.round((1-(e.opacity??1))*100),"number",'min="0" max="100"')}<small class="ws-field-help">0 % = voll sichtbar, 100 % = unsichtbar.</small></div></details>`;
   const effects=`<div class="ws-free-mini-head"><span>EFFEKT-STÄRKE</span><small>Ein Preset reicht meistens aus.</small></div>${simpleEffectPresetButtons()}<div class="ws-free-mini-head"><span>ANIMATION</span><small>Optional – für Alerts und Wertänderungen.</small></div>${selectField("Einblenden",e.animation?.enter||"none",[["none","Keine"],["fade","Fade"],["pop","Pop"],["slide-up","Slide Up"]])}<div class="ws-property-row">${selectField("Bei Änderung",e.animation?.change||"none",[["none","Keine"],["pulse","Pulse"],["glow","Glow"]])}${field("Dauer",e.animation?.durationMs||500,"number",'min="100" max="3000"')}</div><details class="ws-advanced-inline"><summary>Glow &amp; Schatten fein einstellen</summary><div class="ws-advanced-inline-body"><div class="ws-property-row">${field("Schatten",e.style?.shadowBlur||0,"number",'min="0" max="80"')}${field("Glow",e.style?.glowBlur||0,"number",'min="0" max="80"')}</div><div class="ws-property-row">${field("Schatten X",e.style?.shadowX||0,"number",'min="-80" max="80"')}${field("Schatten Y",e.style?.shadowY||0,"number",'min="-80" max="80"')}</div><div class="ws-property-row">${colorField("Schattenfarbe",e.style?.shadowColor||"#000000")}${colorField("Glowfarbe",e.style?.glowColor||"#148cff")}</div></div></details>`;
   html=`<div class="ws-free-selected"><span>AKTIVES ELEMENT</span><strong>${esc(e.name||e.type)}</strong><small>Arbeite einfach von 1 bis 4. Alles wird sofort in der Vorschau sichtbar.</small></div>${freeSection("1 · Inhalt","Text, Daten oder Bild",content,true,"ws-free-content")}${freeSection("2 · Position & Größe","Platzieren, skalieren, drehen",layout,false,"ws-free-layout")}${freeSection("3 · Farben & Rahmen","Look, Farbe und Transparenz",style,false,"ws-free-style")}${freeSection("4 · Effekte & Animation","Glow, Schatten und Bewegung",effects,false,"ws-free-effects")}`;
 }
 host.innerHTML=html;bindPropertyControls(host);
}

// ===== Design-Bibliothek: Farben, Rahmen, Themen =====
const studioPalettes={
 cfs:{label:"CFS Blau",accent:"#148cff",second:"#20d4e6",text:"#f4f8ff"},
 cyan:{label:"Cyan",accent:"#20d4e6",second:"#54f0ff",text:"#f4feff"},
 ice:{label:"Ice",accent:"#8be9ff",second:"#d3f8ff",text:"#ffffff"},
 aqua:{label:"Aqua",accent:"#2ee9e9",second:"#8cffff",text:"#f2ffff"},
 sky:{label:"Sky",accent:"#55aaff",second:"#8bc7ff",text:"#f5faff"},
 blue:{label:"Blau",accent:"#3277ff",second:"#72a0ff",text:"#f4f7ff"},
 royal:{label:"Royal Blue",accent:"#2450d8",second:"#6285ff",text:"#f4f6ff"},
 navy:{label:"Navy",accent:"#284d8f",second:"#4f79c7",text:"#f4f8ff"},
 electric:{label:"Electric Blue",accent:"#006cff",second:"#2fe0ff",text:"#ffffff"},
 indigo:{label:"Indigo",accent:"#4f46e5",second:"#818cf8",text:"#f7f6ff"},
 violet:{label:"Violett",accent:"#9c6cff",second:"#c0a5ff",text:"#faf7ff"},
 purple:{label:"Purple",accent:"#704cff",second:"#a58cff",text:"#f8f5ff"},
 lavender:{label:"Lavendel",accent:"#b79cff",second:"#d8ccff",text:"#fcfaff"},
 magenta:{label:"Magenta",accent:"#ec3cff",second:"#ff82ff",text:"#fff3ff"},
 pink:{label:"Pink",accent:"#ff5fd1",second:"#ff9be4",text:"#fff4fc"},
 hotpink:{label:"Hot Pink",accent:"#ff2e9a",second:"#ff75c2",text:"#fff3fa"},
 rose:{label:"Rose",accent:"#ff5f91",second:"#ff9fbd",text:"#fff4f8"},
 coral:{label:"Koralle",accent:"#ff6b76",second:"#ffa0a8",text:"#fff5f6"},
 red:{label:"Rot",accent:"#ff4f66",second:"#ff8a99",text:"#fff4f6"},
 ruby:{label:"Rubin",accent:"#d92f55",second:"#ff718d",text:"#fff4f7"},
 crimson:{label:"Crimson",accent:"#b91c3c",second:"#ef4766",text:"#fff5f7"},
 orange:{label:"Orange",accent:"#ff7a45",second:"#ffb36f",text:"#fff6f1"},
 amber:{label:"Amber",accent:"#ffad32",second:"#ffd079",text:"#fff9ef"},
 gold:{label:"Gold",accent:"#f5c451",second:"#ffe29a",text:"#fffaf0"},
 yellow:{label:"Gelb",accent:"#ffe45c",second:"#fff1a1",text:"#fffdf2"},
 bronze:{label:"Bronze",accent:"#c9823b",second:"#e7b06f",text:"#fff8f1"},
 sand:{label:"Sand",accent:"#d7ba7d",second:"#f0d8a5",text:"#fffaf1"},
 lime:{label:"Limette",accent:"#9ae65c",second:"#c9f39e",text:"#f8fff2"},
 neonlime:{label:"Neon Lime",accent:"#b5ff2e",second:"#e0ff85",text:"#fbfff2"},
 green:{label:"Grün",accent:"#39e69d",second:"#8af3c7",text:"#f3fff9"},
 emerald:{label:"Smaragd",accent:"#19c978",second:"#72e9ae",text:"#f2fff8"},
 mint:{label:"Mint",accent:"#6ce8c1",second:"#aef5de",text:"#f3fffb"},
 teal:{label:"Teal",accent:"#16d8b1",second:"#67f2d5",text:"#effffb"},
 turquoise:{label:"Türkis",accent:"#20c9c3",second:"#73e7e2",text:"#f0ffff"},
 forest:{label:"Forest",accent:"#2d9b69",second:"#6acb99",text:"#f2fff9"},
 white:{label:"Weiß",accent:"#f4f8ff",second:"#b9cce0",text:"#ffffff"},
 pearl:{label:"Pearl",accent:"#dfe9f4",second:"#ffffff",text:"#ffffff"},
 silver:{label:"Silber",accent:"#9fb4c8",second:"#d4e0ec",text:"#f8fbff"},
 graphite:{label:"Graphit",accent:"#657386",second:"#9ca8b8",text:"#f4f8ff"},
 slate:{label:"Slate",accent:"#46566a",second:"#7c8da4",text:"#f5f8fc"},
 black:{label:"Schwarz",accent:"#252b35",second:"#596273",text:"#f4f8ff"},
 spring:{label:"Frühling",accent:"#55d88a",second:"#ff8fc8",text:"#f7fff9"},
 summer:{label:"Sommer",accent:"#22d3ee",second:"#ffd34e",text:"#f7feff"},
 autumn:{label:"Herbst",accent:"#d9782f",second:"#8f4e2c",text:"#fff6ed"},
 winter:{label:"Winter",accent:"#8be9ff",second:"#b9cfff",text:"#ffffff"},
 christmas:{label:"Weihnachten",accent:"#2fca74",second:"#e9435c",text:"#fffaf6"},
 halloween:{label:"Halloween",accent:"#ff7a18",second:"#9c4dff",text:"#fff7ed"},
 newyear:{label:"Silvester",accent:"#f5c451",second:"#b9cce0",text:"#fffdf6"},
 easter:{label:"Ostern",accent:"#b79cff",second:"#ffe45c",text:"#fffaff"},
 valentine:{label:"Valentinstag",accent:"#ff5f91",second:"#ef4766",text:"#fff5f8"},
 birthday:{label:"Geburtstag",accent:"#20d4e6",second:"#ffad32",text:"#ffffff"},
 party:{label:"Party",accent:"#ec3cff",second:"#2ee9e9",text:"#fff7ff"},
 sun:{label:"Sonne",accent:"#ffe45c",second:"#ff8a32",text:"#fffdf1"},
 rain:{label:"Regen",accent:"#4f9fe8",second:"#657386",text:"#f4faff"},
 snow:{label:"Schnee",accent:"#dff7ff",second:"#8be9ff",text:"#ffffff"},
 storm:{label:"Gewitter",accent:"#6577ff",second:"#b79cff",text:"#f7f5ff"},
 nordic:{label:"Nordic / Midgard",accent:"#72d8d0",second:"#d7ba7d",text:"#f4fffd"},
 comic:{label:"Comic Hero",accent:"#ff4f66",second:"#f5c451",text:"#ffffff"},
 cosmic:{label:"Cosmic Hero",accent:"#3277ff",second:"#ec3cff",text:"#ffffff"},
 cyber:{label:"Cyber Grid",accent:"#00c8ff",second:"#00ff9d",text:"#f3ffff"},
 racing:{label:"Racing",accent:"#ff3b4f",second:"#f5c451",text:"#ffffff"},
 retro:{label:"Retro Arcade",accent:"#24d7ff",second:"#ff4fc8",text:"#fff7ff"},
 icefire:{label:"Ice & Fire",accent:"#55d7ff",second:"#ff5b3d",text:"#ffffff"},
 ocean:{label:"Ocean",accent:"#23b7d8",second:"#4fe0b7",text:"#f2ffff"},
 cozy:{label:"Cozy Night",accent:"#f0b36a",second:"#8f6a55",text:"#fff8ef"},
 lofi:{label:"Lo-Fi",accent:"#7eb6d9",second:"#d69ccf",text:"#fff7fd"},
 pumpkin:{label:"Pumpkin Night",accent:"#ff8a24",second:"#5f2d86",text:"#fff5e9"},
 xmasice:{label:"Christmas Ice",accent:"#8be9ff",second:"#e9435c",text:"#ffffff"},
 xmascozy:{label:"Christmas Cozy",accent:"#d9b36c",second:"#2f8f62",text:"#fff9ed"},
 nordicforge:{label:"Nordic Forge",accent:"#d7ba7d",second:"#e06b3f",text:"#fff9ee"},
 heroTech:{label:"Tech Hero",accent:"#2f91ff",second:"#f5c451",text:"#ffffff"},
 toxicHalloween:{label:"Halloween Toxic",accent:"#b5ff2e",second:"#9c4dff",text:"#ffffff"},
 xmasNeon:{label:"Christmas Neon",accent:"#27d0ff",second:"#e9435c",text:"#ffffff"},
 midnightGold:{label:"Midnight Gold",accent:"#f5c451",second:"#284d8f",text:"#fffaf0"},
 valentineNeon:{label:"Valentine Neon",accent:"#ff2e9a",second:"#ff4f66",text:"#fff5fb"},
 confetti:{label:"Confetti",accent:"#20d4e6",second:"#ffe45c",text:"#ffffff"},
 laserParty:{label:"Laser Party",accent:"#39e69d",second:"#ec3cff",text:"#ffffff"},
 autumnEmber:{label:"Autumn Ember",accent:"#ff7a45",second:"#f5c451",text:"#fff7ef"},
 aurora:{label:"Winter Aurora",accent:"#20c9c3",second:"#9c6cff",text:"#f7ffff"},
 foghunt:{label:"Fog Hunt",accent:"#d44747",second:"#69707d",text:"#fff7f7"},
 nightpursuit:{label:"Night Pursuit",accent:"#9b2c2c",second:"#5a6578",text:"#fff6f6"},
 darkritual:{label:"Dark Ritual",accent:"#7f2cff",second:"#d44747",text:"#fbf6ff"},
 abandonedward:{label:"Abandoned Ward",accent:"#7a8f8f",second:"#b04a4a",text:"#f7ffff"},
 commandgrid:{label:"Command Grid",accent:"#27d0ff",second:"#6fffb0",text:"#f2ffff"},
 nightops:{label:"Night Ops",accent:"#5dff9a",second:"#8fb2b9",text:"#f4fff8"},
 targetlock:{label:"Target Lock",accent:"#ff5b3d",second:"#ffd35b",text:"#fffaf3"},
 stealthscan:{label:"Stealth Scan",accent:"#4fd1c5",second:"#8aa6b8",text:"#f2ffff"},
 dragonkeep:{label:"Dragon Keep",accent:"#d06b2f",second:"#f0c36a",text:"#fff8ef"},
 arcaneorder:{label:"Arcane Order",accent:"#8a63ff",second:"#67d2ff",text:"#f8f6ff"},
 mysticforest:{label:"Mystic Forest",accent:"#2db174",second:"#77d6b0",text:"#f5fff9"},
 runicquest:{label:"Runic Quest",accent:"#72d8d0",second:"#d7ba7d",text:"#f6fffd"},
 orbitalcore:{label:"Orbital Core",accent:"#29b4ff",second:"#9d5bff",text:"#f7f8ff"},
 mechbay:{label:"Mech Bay",accent:"#00c8ff",second:"#f5c451",text:"#f5ffff"},
 voidsignal:{label:"Void Signal",accent:"#5b6dff",second:"#ec3cff",text:"#f9f7ff"},
 deepcolony:{label:"Deep Colony",accent:"#18c7b5",second:"#2f91ff",text:"#f3ffff"},
 trackrush:{label:"Track Rush",accent:"#ff6136",second:"#ffd04f",text:"#fff9f2"},
 neondrift:{label:"Neon Drift",accent:"#ff2e9a",second:"#27d0ff",text:"#fff6fc"},
 turbozone:{label:"Turbo Zone",accent:"#ff7a18",second:"#39e69d",text:"#fffaf1"},
 rallypulse:{label:"Rally Pulse",accent:"#f5c451",second:"#20d4e6",text:"#fffdf4"},
 cozycabin:{label:"Cozy Cabin",accent:"#d6a86a",second:"#8f6f52",text:"#fff9f0"},
 sunnyfarm:{label:"Sunny Farm",accent:"#8fcf5f",second:"#ffd66b",text:"#fafff4"},
 villagewalk:{label:"Village Walk",accent:"#7ab6a1",second:"#d9c1a1",text:"#fbfff8"},
 foresttea:{label:"Forest Tea",accent:"#7fc9b7",second:"#c59edd",text:"#f9fffd"}
};
const recommendedPaletteKeys=["cfs","cyan","electric","sky","teal","green","gold","orange","red","white","foghunt","commandgrid","arcaneorder","orbitalcore","trackrush","cozycabin"];
const paletteCategoryDefs=[
 {key:"blue",label:"Blau & Cyan",keys:["cfs","cyan","ice","aqua","sky","blue","royal","navy","electric"]},
 {key:"green",label:"Grün & Türkis",keys:["teal","turquoise","mint","green","emerald","forest","lime","neonlime"]},
 {key:"warm",label:"Gold & Warm",keys:["yellow","gold","amber","orange","bronze","sand","coral"]},
 {key:"redpink",label:"Rot & Pink",keys:["red","ruby","crimson","rose","pink","hotpink","magenta"]},
 {key:"purple",label:"Violett & Lila",keys:["indigo","violet","purple","lavender"]},
 {key:"neutral",label:"Neutral",keys:["white","pearl","silver","graphite","slate","black"]},
 {key:"season",label:"Saison & Events",keys:["spring","summer","autumn","winter","christmas","halloween","newyear","easter","valentine","birthday","party"]},
 {key:"weather",label:"Wetter-Looks",keys:["sun","rain","snow","storm"]},
 {key:"gaming",label:"Gaming & Creator",keys:["cyber","racing","retro","icefire","ocean","cozy","lofi"]},
 {key:"fantasy",label:"Fantasy & Comic",keys:["nordic","nordicforge","comic","cosmic","heroTech"]},
 {key:"eventextra",label:"Event Specials",keys:["pumpkin","xmasice","xmascozy","toxicHalloween","xmasNeon","midnightGold","valentineNeon","confetti","laserParty","autumnEmber","aurora"]},
 {key:"game_horror",label:"Game Themes · Horror & Survival",keys:["foghunt","nightpursuit","darkritual","abandonedward"]},
 {key:"game_tactical",label:"Game Themes · Tactical & FPS",keys:["commandgrid","nightops","targetlock","stealthscan"]},
 {key:"game_fantasy",label:"Game Themes · Fantasy & RPG",keys:["dragonkeep","arcaneorder","mysticforest","runicquest"]},
 {key:"game_scifi",label:"Game Themes · Sci-Fi & Space",keys:["orbitalcore","mechbay","voidsignal","deepcolony"]},
 {key:"game_racing",label:"Game Themes · Racing",keys:["trackrush","neondrift","turbozone","rallypulse"]},
 {key:"game_cozy",label:"Game Themes · Cozy & Casual",keys:["cozycabin","sunnyfarm","villagewalk","foresttea"]}
];
const paletteChoices=Object.entries(studioPalettes).map(([key,p])=>[key,p.accent]);
const framePresets=[["clean","Clean"],["soft","Soft"],["outline","Outline"],["minimal","Minimal"],["glass","Glass"],["pill","Pill"],["corner","Corner"],["bracket","Bracket"],["neon","Neon"],["glow","Glow"],["bold","Bold"],["tech","Tech"],["hud","HUD"],["holo","Holo"],["electric","Electric"],["arcade","Arcade"],["retro","Retro Pixel"],["carbon","Carbon"],["speed","Speed"],["frost","Frost"],["snow","Snow"],["ember","Ember"],["festive","Festive"],["candy","Candy Cane"],["spooky","Spooky"],["pumpkin","Pumpkin"],["comic","Comic"],["nordic","Nordic"],["rune","Rune"],["wave","Wave"],["luxury","Luxury"],["dashed","Gestrichelt"],["dotted","Gepunktet"],["double","Doppelt"],["square","Eckig"],["none","Ohne Rahmen"]];
const popularFrameKeys=["clean","soft","neon","outline","glass","pill","none"];
const frameCategoryDefs=[
 {key:"modern",label:"Clean & Modern",keys:["clean","soft","outline","minimal","glass","pill","corner","bracket","none"]},
 {key:"gaming",label:"Gaming & Glow",keys:["neon","glow","bold","tech","hud","holo","electric","arcade","retro","carbon","speed"]},
 {key:"season",label:"Saison & Events",keys:["frost","snow","ember","festive","candy","spooky","pumpkin"]},
 {key:"worlds",label:"Fantasy, Comic & Style",keys:["comic","nordic","rune","wave","luxury"]},
 {key:"lines",label:"Linien & Form",keys:["dashed","dotted","double","square"]}
];

function readLocalList(key){try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value:[]}catch{return[]}}
function writeLocalList(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
function scopedLocalKey(base){const account=String(state.me?.account?.id||state.me?.account?.slug||"creator");return `${base}:${account}`}
function migrateLegacyPreferenceList(base){try{const scoped=scopedLocalKey(base);if(localStorage.getItem(scoped)!==null)return;const legacy=localStorage.getItem(base);if(legacy===null)return;localStorage.setItem(scoped,legacy);localStorage.removeItem(base)}catch{}}
function readCreatorList(base){migrateLegacyPreferenceList(base);return readLocalList(scopedLocalKey(base))}
function writeCreatorList(base,value){return writeLocalList(scopedLocalKey(base),value)}
function readCreatorObject(base){try{const value=JSON.parse(localStorage.getItem(scopedLocalKey(base))||"null");return value&&typeof value==="object"&&!Array.isArray(value)?value:null}catch{return null}}
function writeCreatorObject(base,value){try{localStorage.setItem(scopedLocalKey(base),JSON.stringify(value));return true}catch{return false}}
function customPalettes(){return readCreatorList(CUSTOM_PALETTE_KEY).filter(p=>p&&p.id&&normalizeHex(p.accent,null)).slice(0,MAX_CUSTOM_PALETTES)}
function customDesigns(){const items=readCreatorList(CUSTOM_DESIGN_KEY).filter(x=>x&&x.id&&x.design);return R62Library?R62Library.reconcile(items,[],readCreatorList(DELETED_CUSTOM_DESIGN_KEY),[],MAX_CUSTOM_DESIGNS).designs:items.slice(0,MAX_CUSTOM_DESIGNS)}
function deletedCustomDesigns(){return readCreatorList(DELETED_CUSTOM_DESIGN_KEY).filter(x=>x&&x.id&&x.deletedAt).slice(0,64)}
function favoriteWidgetIds(){return readCreatorList(WIDGET_FAVORITES_KEY).map(String)}
function recentWidgetIds(){return readCreatorList(WIDGET_RECENTS_KEY).map(String).slice(0,MAX_RECENT_WIDGETS)}
function setStudioSyncStatus(text,kind="local"){const node=$("#wsStudioSyncStatus");if(!node)return;node.textContent=text;node.className=`ws-studio-sync-status ${kind}`}
function preferenceTime(item){const value=Date.parse(item?.updatedAt||item?.createdAt||"");return Number.isFinite(value)?value:0}
function mergePreferenceItems(localItems,remoteItems,limit){const merged=new Map();for(const item of [...(Array.isArray(remoteItems)?remoteItems:[]),...(Array.isArray(localItems)?localItems:[])]){if(!item||!item.id)continue;const id=String(item.id),previous=merged.get(id);if(!previous||preferenceTime(item)>=preferenceTime(previous))merged.set(id,item)}return [...merged.values()].sort((a,b)=>preferenceTime(b)-preferenceTime(a)).slice(0,limit)}
function mergePreferenceIds(localItems,remoteItems,limit=100){const result=[];for(const value of [...(Array.isArray(remoteItems)?remoteItems:[]),...(Array.isArray(localItems)?localItems:[])]){const id=String(value||"");if(id&&!result.includes(id))result.push(id);if(result.length>=limit)break}return result}
function studioPreferencesSnapshot(){return{version:3,custom_palettes:customPalettes(),custom_designs:customDesigns(),deleted_custom_designs:deletedCustomDesigns(),favorites:favoriteWidgetIds().slice(0,100),recents:recentWidgetIds().slice(0,MAX_RECENT_WIDGETS),brand_profile:currentBrandProfile()}}
function applyStudioPreferences(remote){const prefs=remote&&typeof remote==="object"?remote:{};writeCreatorList(CUSTOM_PALETTE_KEY,mergePreferenceItems(customPalettes(),prefs.custom_palettes,MAX_CUSTOM_PALETTES));if(R62Library){const merged=R62Library.reconcile(customDesigns(),prefs.custom_designs,deletedCustomDesigns(),prefs.deleted_custom_designs,MAX_CUSTOM_DESIGNS);writeCreatorList(DELETED_CUSTOM_DESIGN_KEY,merged.deleted);writeCreatorList(CUSTOM_DESIGN_KEY,merged.designs)}else writeCreatorList(CUSTOM_DESIGN_KEY,mergePreferenceItems(customDesigns(),prefs.custom_designs,MAX_CUSTOM_DESIGNS));writeCreatorList(WIDGET_FAVORITES_KEY,mergePreferenceIds(favoriteWidgetIds(),prefs.favorites,100));writeCreatorList(WIDGET_RECENTS_KEY,mergePreferenceIds(recentWidgetIds(),prefs.recents,MAX_RECENT_WIDGETS));state.brandProfile=sanitizeBrandProfile(prefs.brand_profile||readCreatorObject(BRAND_PROFILE_KEY)||state.brandProfile||DEFAULT_BRAND_PROFILE);writeCreatorObject(BRAND_PROFILE_KEY,state.brandProfile)}
async function loadStudioPreferences(){setStudioSyncStatus("Studio-Daten werden synchronisiert…","syncing");for(const key of [CUSTOM_PALETTE_KEY,CUSTOM_DESIGN_KEY,DELETED_CUSTOM_DESIGN_KEY,WIDGET_FAVORITES_KEY,WIDGET_RECENTS_KEY])migrateLegacyPreferenceList(key);state.brandProfile=sanitizeBrandProfile(readCreatorObject(BRAND_PROFILE_KEY)||state.brandProfile||DEFAULT_BRAND_PROFILE);try{const data=await api("/api/creator/modules/widget_studio/state");state.widgetStudioModuleState=data.state&&typeof data.state==="object"?data.state:{};applyStudioPreferences(state.widgetStudioModuleState.preferences||{});state.studioPreferencesLoaded=true;setStudioSyncStatus("Studio-Daten · Cloud synchronisiert","cloud");scheduleStudioPreferencesSync(60)}catch{state.studioPreferencesLoaded=false;setStudioSyncStatus("Studio-Daten · lokal verfügbar","warn")}}
function scheduleStudioPreferencesSync(delay=500){if(!state.studioPreferencesLoaded)return;clearTimeout(state.studioPreferencesSyncTimer);setStudioSyncStatus("Studio-Daten werden synchronisiert…","syncing");state.studioPreferencesSyncTimer=setTimeout(syncStudioPreferences,delay)}
async function syncStudioPreferences(){if(!state.studioPreferencesLoaded||state.studioPreferencesSyncing)return;state.studioPreferencesSyncing=true;try{const next={...(state.widgetStudioModuleState||{}),schema:"cfs-widget-studio-state-v1",preferences:studioPreferencesSnapshot()};const data=await api("/api/creator/modules/widget_studio/state",{method:"PUT",body:JSON.stringify({state:next})});state.widgetStudioModuleState=data.state&&typeof data.state==="object"?data.state:next;setStudioSyncStatus("Studio-Daten · Cloud synchronisiert","cloud")}catch{setStudioSyncStatus("Cloud Sync offen · lokal gespeichert","warn")}finally{state.studioPreferencesSyncing=false}}
function isWidgetFavorite(id){return favoriteWidgetIds().includes(String(id))}
function pruneWidgetShortcuts(){const valid=new Set(state.widgets.map(w=>String(w.id))),favorites=favoriteWidgetIds(),recents=recentWidgetIds(),nextFavorites=favorites.filter(id=>valid.has(id)),nextRecents=recents.filter(id=>valid.has(id)).slice(0,MAX_RECENT_WIDGETS);writeCreatorList(WIDGET_FAVORITES_KEY,nextFavorites);writeCreatorList(WIDGET_RECENTS_KEY,nextRecents);if(nextFavorites.join("|")!==favorites.join("|")||nextRecents.join("|")!==recents.join("|"))scheduleStudioPreferencesSync()}
function touchRecentWidget(id){const key=String(id||"");if(!key)return;const list=recentWidgetIds().filter(x=>x!==key);list.unshift(key);writeCreatorList(WIDGET_RECENTS_KEY,list.slice(0,MAX_RECENT_WIDGETS));scheduleStudioPreferencesSync()}
function toggleWidgetFavorite(id){const key=String(id||"");if(!key)return;const list=favoriteWidgetIds(),next=list.includes(key)?list.filter(x=>x!==key):[key,...list];writeCreatorList(WIDGET_FAVORITES_KEY,next);scheduleStudioPreferencesSync();renderDashboard();message(next.includes(key)?"Zu Favoriten hinzugefügt.":"Aus Favoriten entfernt.")}
function widgetLifecycle(w){const published=Boolean(w?.status==="live"&&w?.published_config),dirty=Boolean(w?.has_unpublished_changes);if(!published)return{key:"draft",label:"ENTWURF",detail:"Gespeichert · noch nicht veröffentlicht"};if(dirty)return{key:"pending",label:"ÄNDERUNGEN OFFEN",detail:"Entwurf gespeichert · Stream nutzt die letzte veröffentlichte Version"};return{key:"published",label:"VERÖFFENTLICHT",detail:w?.published_at?`Live · ${ago(w.published_at)}`:"Live und aktuell"}}
function updateEditorLifecycle(saveText=null){if(!state.widget)return;const life=widgetLifecycle(state.widget),status=$("#wsWidgetStatus"),save=$("#wsSaveState");if(status){status.textContent=life.label;status.className=`ws-editor-status ${life.key}`;status.title=life.detail}if(save&&saveText!==null)save.textContent=saveText}
function personalDesignId(value){const text=String(value||"");return text.startsWith("personal:")?text.slice(9):""}
function selectedPersonalDesign(){const id=personalDesignId(state.selectedTemplate);return id?customDesigns().find(x=>String(x.id)===id&&String(x.widgetType)===String(state.selectedType)):null}
function paletteByKey(key){
 if(String(key).startsWith("custom:")){const id=String(key).slice(7),p=customPalettes().find(x=>String(x.id)===id);return p?{...p,label:p.label||"Eigene Farbe"}:null}
 return studioPalettes[key]||null;
}
function paletteLibraryHtml(attribute,includeCustom=false){
 const custom=includeCustom?customPalettes():[];
 let html=`<div class="ws-palette-library"><div class="ws-palette-category ws-palette-recommended"><div class="ws-palette-category-head"><span>★ EMPFOHLEN</span><small>Schnelle, gut lesbare Stream-Farben</small></div><div class="ws-palette-grid">${paletteButtons(recommendedPaletteKeys,attribute)}</div></div>`;
 html+=paletteCategoryDefs.map(cat=>`<details class="ws-palette-category"><summary><span>${esc(cat.label)}</span><small>${cat.keys.length} Farben</small></summary><div class="ws-palette-grid">${paletteButtons(cat.keys,attribute)}</div></details>`).join("");
 if(includeCustom)html+=`<details class="ws-palette-category ws-palette-custom" ${custom.length?"open":""}><summary><span>Eigene Farben</span><small>${custom.length?`${custom.length} gespeichert`:"Noch keine gespeichert"}</small></summary><div class="ws-palette-grid">${custom.length?paletteButtons(custom.map(p=>"custom:"+p.id),attribute):'<div class="ws-palette-empty">Speichere unten deine erste eigene Farbpalette.</div>'}</div></details>`;
 return html+"</div>";
}
function saveCustomPalette(){
 const name=String($("#wsCustomPaletteName")?.value||"Eigene Palette").trim().slice(0,40)||"Eigene Palette";
 const accent=normalizeHex($("#wsCustomPaletteAccent")?.value,null),second=normalizeHex($("#wsCustomPaletteSecond")?.value,null),text=normalizeHex($("#wsCustomPaletteText")?.value,null);
 if(!accent||!second||!text){message("Bitte für alle drei Farben einen gültigen HEX-Wert wählen.","warn");return}
 const list=customPalettes(),id=`p_${Date.now().toString(36)}`;
 list.unshift({id,label:name,accent,second,text,createdAt:new Date().toISOString()});
 if(!writeCreatorList(CUSTOM_PALETTE_KEY,list.slice(0,MAX_CUSTOM_PALETTES))){message("Eigene Palette konnte lokal nicht gespeichert werden.","danger");return}
 scheduleStudioPreferencesSync();renderWidgetQuickDesign();message("Eigene Farbpalette gespeichert und für Cloud Sync vorgemerkt.");
}
function deleteCustomPalette(id){
 const list=customPalettes().filter(p=>String(p.id)!==String(id));
 writeCreatorList(CUSTOM_PALETTE_KEY,list);scheduleStudioPreferencesSync();renderWidgetQuickDesign();message("Eigene Farbpalette entfernt.");
}
const widgetLookPresets=[
 ["balanced","★ Ausgewogen","Klar, modern und gut lesbar"],
 ["clean","Clean","Wenig Effekte, viel Ruhe"],
 ["neon","Neon","Starker Glow für Gaming"],
 ["glass","Glass","Weicher transparenter Look"],
 ["bold","Bold","Kräftiger Rahmen und Schatten"],
 ["minimal","Minimal","Fast ohne Rahmen und Effekte"]
];
const widgetBackgroundPresets=[
 ["transparent","★ Transparent"],
 ["dark","Dark"],
 ["blueglass","Blue Glass"],
 ["cyan","Cyan Dark"],
 ["gradient","Blue Gradient"],
 ["light","Light"]
];
const widgetTypographyPresets=[
 ["stream","★ Stream Clean"],
 ["bold","Bold"],
 ["gaming","Gaming"],
 ["compact","Compact"],
 ["editorial","Editorial"],
 ["mono","Mono"]
];
const widgetAnimationPresets=[
 ["calm","★ Ruhig"],
 ["pop","Pop"],
 ["slide","Slide"],
 ["pulse","Pulse"],
 ["off","Keine"]
];
const widgetEffectPresets=[
 ["calm","★ Ruhig","Ohne zusätzlichen Glow"],
 ["soft","Soft Glow","Dezent und weich"],
 ["stream","Stream Glow","Klarer Akzent"],
 ["neon","Neon Boost","Stark leuchtend"],
 ["frost","Frost","Kühl und weich"],
 ["ember","Ember","Kräftige Tiefe"],
 ["storm","Electric","Maximaler Energie-Look"]
];
const gameThemeGroups=[
 {key:"horror",label:"Horror & Survival",desc:"Nebel, Verfolgung, verlassene Orte und dunkle Spannung",themeKeys:["game_fog_hunt","game_night_pursuit","game_dark_ritual","game_abandoned_ward"]},
 {key:"tactical",label:"Tactical & FPS",desc:"HUD, Recon, Zielmarken und technische Einsatzoptik",themeKeys:["game_command_grid","game_night_ops","game_target_lock","game_stealth_scan"]},
 {key:"fantasy",label:"Fantasy & RPG",desc:"Quests, Magie, Burgen, Runen und Abenteuer",themeKeys:["game_dragon_keep","game_arcane_order","game_mystic_forest","game_runic_quest"]},
 {key:"scifi",label:"Sci-Fi & Space",desc:"Raumstationen, Mechs, Signale und futuristische Systeme",themeKeys:["game_orbital_core","game_mech_bay","game_void_signal","game_deep_colony"]},
 {key:"racing",label:"Racing",desc:"Tempo, Motorsport, Drift und dynamische Linien",themeKeys:["game_track_rush","game_neon_drift","game_turbo_zone","game_rally_pulse"]},
 {key:"cozy",label:"Cozy & Casual",desc:"Ruhige, freundliche und entspannte Gaming-Welten",themeKeys:["game_cozy_cabin","game_sunny_farm","game_village_walk","game_forest_tea"]}
];
function gameThemeGroupByTheme(key){return gameThemeGroups.find(group=>group.themeKeys.includes(String(key)))||null}
function gameThemeGroupByKey(key){return gameThemeGroups.find(group=>group.key===String(key))||null}
const gameLayoutItems=prefix=>gameThemeGroups.map(group=>[`${prefix}_game_${group.key}`,group.label,group.desc]);
const widgetThemeCategories=[
 {key:"core",label:"cfs_zockt & Clean",description:"Markenlook und ruhige Creator-Designs.",packs:[
  {key:"cfs_core",label:"cfs_zockt Core",desc:"Marineblau, Cyan, clean",palette:"cfs",look:"balanced",background:"gradient",frame:"clean",typography:"stream",animation:"calm"},
  {key:"cfs_glass",label:"cfs_zockt Glass",desc:"Cyan, Glas und weicher Glow",palette:"cyan",look:"glass",background:"blueglass",frame:"glass",typography:"stream",animation:"calm"},
  {key:"clean_creator",label:"Creator Clean",desc:"Ruhig und modern",palette:"sky",look:"clean",background:"transparent",frame:"soft",typography:"stream",animation:"calm"},
  {key:"minimal_white",label:"Minimal White",desc:"Hell, reduziert, neutral",palette:"white",look:"minimal",background:"transparent",frame:"minimal",typography:"compact",animation:"calm"},
  {key:"carbon_pro",label:"Carbon Pro",desc:"Dunkel und technisch",palette:"slate",look:"bold",background:"dark",frame:"carbon",typography:"compact",animation:"calm"},
  {key:"ocean_creator",label:"Ocean Creator",desc:"Türkis, frisch und weich",palette:"ocean",look:"glass",background:"blueglass",frame:"wave",typography:"stream",animation:"calm"}
 ]},
 {key:"gaming",label:"Gaming & Esports",description:"Mehr Energie für Gameplay, Challenges und Action.",packs:[
  {key:"neon_arena",label:"Neon Arena",desc:"Leuchtend für Gaming",palette:"electric",look:"neon",background:"dark",frame:"neon",typography:"gaming",animation:"pulse"},
  {key:"cyber_grid",label:"Cyber Grid",desc:"Cyan, Grün und HUD-Look",palette:"cyber",look:"neon",background:"dark",frame:"hud",typography:"mono",animation:"pulse"},
  {key:"racing_speed",label:"Racing Speed",desc:"Rot, Gold und Bewegung",palette:"racing",look:"bold",background:"dark",frame:"speed",typography:"gaming",animation:"slide"},
  {key:"retro_arcade",label:"Retro Arcade",desc:"Pixeliger Neon-Arcade-Look",palette:"retro",look:"neon",background:"dark",frame:"retro",typography:"mono",animation:"pop"},
  {key:"ice_fire",label:"Ice & Fire",desc:"Kalt und heiß im Kontrast",palette:"icefire",look:"bold",background:"dark",frame:"electric",typography:"gaming",animation:"pulse"},
  {key:"blue_hud",label:"Blue HUD",desc:"Technisch, klar und fokussiert",palette:"blue",look:"clean",background:"dark",frame:"hud",typography:"mono",animation:"calm"},
  {key:"arcade_night",label:"Arcade Night",desc:"Cyan, Magenta, Show",palette:"party",look:"neon",background:"gradient",frame:"arcade",typography:"gaming",animation:"pop"}
 ]},
 {key:"events",label:"Saison & Events",description:"Fertige Event-Looks mit mehreren Varianten.",packs:[
  {key:"spring_event",label:"Frühling",desc:"Frisch, grün und freundlich",palette:"spring",look:"clean",background:"transparent",frame:"soft",typography:"stream",animation:"calm"},
  {key:"summer_event",label:"Sommer",desc:"Cyan, Sonne und Energie",palette:"summer",look:"balanced",background:"transparent",frame:"clean",typography:"stream",animation:"pop"},
  {key:"autumn_event",label:"Herbst",desc:"Warme Orange- und Erdtöne",palette:"autumn",look:"clean",background:"dark",frame:"soft",typography:"editorial",animation:"calm"},
  {key:"winter_event",label:"Winter",desc:"Eisblau und klar",palette:"winter",look:"glass",background:"blueglass",frame:"frost",typography:"stream",animation:"calm"},
  {key:"christmas_event",label:"Weihnachten Classic",desc:"Grün, Rot und Festtagsglow",palette:"christmas",look:"bold",background:"dark",frame:"festive",typography:"bold",animation:"pop"},
  {key:"christmas_ice",label:"Weihnachten Ice",desc:"Eisblau, Rot und Schnee",palette:"xmasice",look:"glass",background:"blueglass",frame:"snow",typography:"stream",animation:"calm"},
  {key:"christmas_cozy",label:"Weihnachten Cozy",desc:"Warm, Gold und Tannengrün",palette:"xmascozy",look:"clean",background:"dark",frame:"candy",typography:"editorial",animation:"calm"},
  {key:"halloween_event",label:"Halloween Spooky",desc:"Orange, Violett und spooky",palette:"halloween",look:"neon",background:"dark",frame:"spooky",typography:"gaming",animation:"pulse"},
  {key:"halloween_pumpkin",label:"Halloween Pumpkin",desc:"Orange, dunkel und warm",palette:"pumpkin",look:"bold",background:"dark",frame:"pumpkin",typography:"bold",animation:"pop"},
  {key:"newyear_event",label:"Silvester",desc:"Gold, Silber und Show",palette:"newyear",look:"bold",background:"dark",frame:"holo",typography:"bold",animation:"pop"},
  {key:"easter_event",label:"Ostern",desc:"Pastell und freundlich",palette:"easter",look:"clean",background:"transparent",frame:"soft",typography:"stream",animation:"calm"},
  {key:"valentine_event",label:"Valentinstag",desc:"Rose und warmes Rot",palette:"valentine",look:"glass",background:"dark",frame:"soft",typography:"editorial",animation:"pop"},
  {key:"birthday_event",label:"Geburtstag",desc:"Bunt und feierlich",palette:"birthday",look:"bold",background:"gradient",frame:"holo",typography:"bold",animation:"pop"},
  {key:"party_event",label:"Party",desc:"Knallig und animiert",palette:"party",look:"neon",background:"dark",frame:"electric",typography:"gaming",animation:"pulse"},
  {key:"halloween_toxic",label:"Halloween Toxic",desc:"Neon-Grün, Violett und giftiger Glow",palette:"toxicHalloween",look:"neon",background:"dark",frame:"spooky",typography:"gaming",animation:"pulse"},
  {key:"christmas_neon",label:"Christmas Neon",desc:"Eis-Cyan trifft festliches Rot",palette:"xmasNeon",look:"neon",background:"dark",frame:"festive",typography:"bold",animation:"pulse"},
  {key:"newyear_midnight",label:"Silvester Midnight",desc:"Marineblau, Gold und elegante Show",palette:"midnightGold",look:"bold",background:"dark",frame:"luxury",typography:"editorial",animation:"pop"},
  {key:"valentine_neon",label:"Valentine Neon",desc:"Hot Pink, Rot und moderner Glow",palette:"valentineNeon",look:"neon",background:"dark",frame:"soft",typography:"bold",animation:"pop"},
  {key:"birthday_confetti",label:"Birthday Confetti",desc:"Cyan, Gelb und Party-Energie",palette:"confetti",look:"bold",background:"gradient",frame:"holo",typography:"bold",animation:"pop"},
  {key:"party_laser",label:"Party Laser",desc:"Grün, Magenta und Club-Look",palette:"laserParty",look:"neon",background:"dark",frame:"electric",typography:"gaming",animation:"pulse"},
  {key:"autumn_ember",label:"Autumn Ember",desc:"Orange, Gold und warmer Glut-Look",palette:"autumnEmber",look:"bold",background:"dark",frame:"ember",typography:"editorial",animation:"calm"},
  {key:"winter_aurora",label:"Winter Aurora",desc:"Türkis, Violett und Polarlicht",palette:"aurora",look:"glass",background:"blueglass",frame:"frost",typography:"stream",animation:"calm"}
 ]},
 {key:"weather",label:"Wetter-Looks",description:"Nur Design – keine echten Wetterdaten.",packs:[
  {key:"sun_event",label:"Sonne",desc:"Gelb und warm",palette:"sun",look:"clean",background:"transparent",frame:"soft",typography:"stream",animation:"calm"},
  {key:"rain_event",label:"Regen",desc:"Kühles Blau und Slate",palette:"rain",look:"glass",background:"blueglass",frame:"wave",typography:"stream",animation:"calm"},
  {key:"snow_event",label:"Schnee",desc:"Hell, frostig und weich",palette:"snow",look:"glass",background:"blueglass",frame:"snow",typography:"stream",animation:"calm"},
  {key:"storm_event",label:"Gewitter",desc:"Electric und kräftiger Glow",palette:"storm",look:"neon",background:"dark",frame:"electric",typography:"gaming",animation:"pulse"}
 ]},
 {key:"creator",label:"Creator & Lifestyle",description:"Ruhige Stimmungen für Talk, Just Chatting und Community.",packs:[
  {key:"cozy_night",label:"Cozy Night",desc:"Warm und gemütlich",palette:"cozy",look:"glass",background:"dark",frame:"soft",typography:"editorial",animation:"calm"},
  {key:"lofi_chill",label:"Lo-Fi Chill",desc:"Pastellig und entspannt",palette:"lofi",look:"glass",background:"blueglass",frame:"wave",typography:"editorial",animation:"calm"},
  {key:"mint_talk",label:"Mint Talk",desc:"Hell, freundlich und clean",palette:"mint",look:"clean",background:"transparent",frame:"pill",typography:"stream",animation:"calm"},
  {key:"gold_lounge",label:"Gold Lounge",desc:"Dunkel, elegant und ruhig",palette:"gold",look:"bold",background:"dark",frame:"luxury",typography:"editorial",animation:"calm"},
  {key:"night_slate",label:"Night Slate",desc:"Neutral und gameplayfreundlich",palette:"graphite",look:"minimal",background:"dark",frame:"corner",typography:"compact",animation:"calm"}
 ]},
 {key:"worlds",label:"Fantasy & Comic",description:"Eigene generische Stilwelten ohne fremde Logos, Figuren oder geschützte Assets.",packs:[
  {key:"nordic_world",label:"Nordic Frost",desc:"Nordisch, kühl und metallisch",palette:"nordic",look:"bold",background:"dark",frame:"nordic",typography:"mono",animation:"calm"},
  {key:"nordic_forge",label:"Nordic Forge",desc:"Runen, Gold und Glut",palette:"nordicforge",look:"bold",background:"dark",frame:"rune",typography:"mono",animation:"calm"},
  {key:"comic_hero",label:"Comic Hero",desc:"Kräftig, plakativ, heroisch",palette:"comic",look:"bold",background:"dark",frame:"comic",typography:"gaming",animation:"pop"},
  {key:"tech_hero",label:"Tech Hero",desc:"Blau, Gold und High-Tech",palette:"heroTech",look:"bold",background:"dark",frame:"tech",typography:"gaming",animation:"pulse"},
  {key:"cosmic_hero",label:"Cosmic Hero",desc:"Blau, Magenta und Energie",palette:"cosmic",look:"neon",background:"gradient",frame:"holo",typography:"bold",animation:"pulse"},
  {key:"forest_myth",label:"Forest Myth",desc:"Smaragd, Natur und Mystik",palette:"forest",look:"clean",background:"dark",frame:"rune",typography:"editorial",animation:"calm"}
 ]},
 {key:"game_themes",label:"Game Themes",description:"Eigene Gaming-Stilwelten – inspiriert von Genres, nicht von geschützten Spiel-Assets.",groups:gameThemeGroups,packs:[
  {key:"game_fog_hunt",label:"Fog Hunt",desc:"Nebel, Rost und rote Warnakzente für Horror & Survival",palette:"foghunt",look:"bold",background:"dark",frame:"spooky",typography:"gaming",animation:"pulse"},
  {key:"game_night_pursuit",label:"Night Pursuit",desc:"Jagd bei Nacht mit düsterem Broadcast-Gefühl",palette:"nightpursuit",look:"glass",background:"dark",frame:"carbon",typography:"compact",animation:"calm"},
  {key:"game_dark_ritual",label:"Dark Ritual",desc:"Dunkle Runen, Magie und Ritual-Energie",palette:"darkritual",look:"neon",background:"gradient",frame:"rune",typography:"editorial",animation:"pulse"},
  {key:"game_abandoned_ward",label:"Abandoned Ward",desc:"Verlassene Klinik, Metall und Warnlicht",palette:"abandonedward",look:"glass",background:"dark",frame:"square",typography:"mono",animation:"calm"},
  {key:"game_command_grid",label:"Command Grid",desc:"Technisches HUD für Shooter und Taktik",palette:"commandgrid",look:"clean",background:"dark",frame:"hud",typography:"mono",animation:"calm"},
  {key:"game_night_ops",label:"Night Ops",desc:"Grüner Tactical-Look für Stealth und Recon",palette:"nightops",look:"minimal",background:"dark",frame:"tech",typography:"mono",animation:"calm"},
  {key:"game_target_lock",label:"Target Lock",desc:"Starke Zielmarken und Wettkampf-Spannung",palette:"targetlock",look:"bold",background:"dark",frame:"bracket",typography:"bold",animation:"pop"},
  {key:"game_stealth_scan",label:"Stealth Scan",desc:"Leichtes Scan-HUD mit stiller Präzision",palette:"stealthscan",look:"glass",background:"blueglass",frame:"outline",typography:"compact",animation:"slide"},
  {key:"game_dragon_keep",label:"Dragon Keep",desc:"Burgen, Gold und Fantasy-Abenteuer",palette:"dragonkeep",look:"bold",background:"dark",frame:"luxury",typography:"editorial",animation:"calm"},
  {key:"game_arcane_order",label:"Arcane Order",desc:"Magische Blau/Violett-Welt für RPG und Zauber",palette:"arcaneorder",look:"glass",background:"gradient",frame:"rune",typography:"editorial",animation:"pulse"},
  {key:"game_mystic_forest",label:"Mystic Forest",desc:"Wald, Natur und ruhige Quest-Energie",palette:"mysticforest",look:"clean",background:"dark",frame:"wave",typography:"editorial",animation:"calm"},
  {key:"game_runic_quest",label:"Runic Quest",desc:"Nordisch-magische Quest mit Runencharakter",palette:"runicquest",look:"bold",background:"dark",frame:"nordic",typography:"mono",animation:"calm"},
  {key:"game_orbital_core",label:"Orbital Core",desc:"Kühle Raumstations-Energie mit Sci-Fi-Glow",palette:"orbitalcore",look:"neon",background:"gradient",frame:"holo",typography:"mono",animation:"pulse"},
  {key:"game_mech_bay",label:"Mech Bay",desc:"Tech-Look für Roboter, Mechs und Action",palette:"mechbay",look:"bold",background:"dark",frame:"tech",typography:"gaming",animation:"pulse"},
  {key:"game_void_signal",label:"Void Signal",desc:"Leere des Weltraums mit violettem Signal",palette:"voidsignal",look:"glass",background:"dark",frame:"electric",typography:"compact",animation:"slide"},
  {key:"game_deep_colony",label:"Deep Colony",desc:"Kolonie/Habitat-Look für futuristische Streams",palette:"deepcolony",look:"clean",background:"blueglass",frame:"clean",typography:"stream",animation:"calm"},
  {key:"game_track_rush",label:"Track Rush",desc:"Schnell, sportlich und mit klaren Racing-Linien",palette:"trackrush",look:"bold",background:"dark",frame:"speed",typography:"bold",animation:"slide"},
  {key:"game_neon_drift",label:"Neon Drift",desc:"Leuchtender Nacht-Drift mit Club-Energie",palette:"neondrift",look:"neon",background:"dark",frame:"neon",typography:"gaming",animation:"pulse"},
  {key:"game_turbo_zone",label:"Turbo Zone",desc:"Hohes Tempo und knallige Motorsport-Akzente",palette:"turbozone",look:"bold",background:"gradient",frame:"speed",typography:"gaming",animation:"slide"},
  {key:"game_rally_pulse",label:"Rally Pulse",desc:"Robuster Offroad-Look mit sportlichem Kontrast",palette:"rallypulse",look:"clean",background:"dark",frame:"carbon",typography:"compact",animation:"pop"},
  {key:"game_cozy_cabin",label:"Cozy Cabin",desc:"Gemütlicher Stream-Look für entspannte Games",palette:"cozycabin",look:"glass",background:"dark",frame:"soft",typography:"editorial",animation:"calm"},
  {key:"game_sunny_farm",label:"Sunny Farm",desc:"Heller Farming-/Casual-Look mit freundlichen Farben",palette:"sunnyfarm",look:"clean",background:"transparent",frame:"pill",typography:"stream",animation:"calm"},
  {key:"game_village_walk",label:"Village Walk",desc:"Dorfig, ruhig und communityfreundlich",palette:"villagewalk",look:"clean",background:"blueglass",frame:"corner",typography:"editorial",animation:"calm"},
  {key:"game_forest_tea",label:"Forest Tea",desc:"Gemütlich, pastellig und ideal für Cozy-Content",palette:"foresttea",look:"glass",background:"gradient",frame:"wave",typography:"editorial",animation:"calm"}
 ]}
];
function themePackByKey(key){for(const cat of widgetThemeCategories){const pack=cat.packs.find(item=>item.key===key);if(pack)return pack}return null}
function themePackCardHtml(cat,pack){const p=studioPalettes[pack.palette]||studioPalettes.cfs,group=gameThemeGroupByTheme(pack.key),search=`${cat.label} ${group?.label||""} ${pack.label} ${pack.desc}`.toLowerCase();return `<button type="button" data-widget-theme="${esc(pack.key)}" data-theme-search="${esc(search)}" style="--theme-a:${p.accent};--theme-b:${p.second};--theme-text:${p.text}"><i></i><div><strong>${esc(pack.label)}</strong><small>${esc(pack.desc)}</small></div><b>ANWENDEN</b></button>`}
function themePackLibraryHtml(){const total=widgetThemeCategories.reduce((sum,cat)=>sum+cat.packs.length,0);return `<div class="ws-theme-tools"><label><span>THEMEN SUCHEN</span><input id="wsThemeSearch" type="search" placeholder="z. B. Halloween, Horror, Tactical, Racing"></label><b>${total} fertige Looks</b></div><div class="ws-theme-library">${widgetThemeCategories.map((cat,index)=>{const grouped=Array.isArray(cat.groups)&&cat.groups.length;const body=grouped?`<div class="ws-theme-subgroup-list">${cat.groups.map((group,groupIndex)=>{const packs=group.themeKeys.map(key=>cat.packs.find(pack=>pack.key===key)).filter(Boolean);return `<details class="ws-theme-subgroup" data-theme-group="${esc(group.key)}" ${groupIndex===0?"open":""}><summary><span>${esc(group.label)}</span><small>${esc(group.desc)} · ${packs.length}</small></summary><div class="ws-theme-grid">${packs.map(pack=>themePackCardHtml(cat,pack)).join("")}</div></details>`}).join("")}</div>`:`<div class="ws-theme-grid">${cat.packs.map(pack=>themePackCardHtml(cat,pack)).join("")}</div>`;return `<details class="ws-theme-category" data-theme-category="${esc(cat.key)}" ${index===0?"open":""}><summary><span>${esc(cat.label)}</span><small>${esc(cat.description)} · ${cat.packs.length} Looks</small></summary>${body}</details>`}).join("")}</div><div class="ws-theme-empty" id="wsThemeEmpty" hidden>Kein Themen-Look passt zu deiner Suche.</div>`}

function frameLibraryHtml(attribute){return `<div class="ws-frame-library"><div class="ws-frame-category ws-frame-recommended"><div class="ws-frame-category-head"><span>★ EMPFOHLEN</span><small>Schnell und vielseitig</small></div><div class="ws-frame-preset-grid">${frameButtons(popularFrameKeys,attribute)}</div></div>${frameCategoryDefs.map(cat=>`<details class="ws-frame-category"><summary><span>${esc(cat.label)}</span><small>${cat.keys.length} Stile</small></summary><div class="ws-frame-preset-grid">${frameButtons(cat.keys,attribute)}</div></details>`).join("")}</div>`}

function widgetPresetButtons(items,attribute){
 return items.map(([key,label,desc])=>`<button type="button" ${attribute}="${esc(key)}"><strong>${esc(label)}</strong>${desc?`<small>${esc(desc)}</small>`:""}</button>`).join("");
}
// ===== Widget-spezifische Starter =====
const widgetStarterPresets={
 follower_goal:{label:"Follower Goal",desc:"Fertige Einstiege für Community- und Meilenstein-Ziele.",items:[
  {key:"fg_road",label:"Road to Next",desc:"Klassischer Meilenstein",layout:"goal_balanced",title:"FOLLOWER ZIEL",sub:"Gemeinsam zum nächsten Meilenstein"},
  {key:"fg_community",label:"Community Mission",desc:"Community stärker im Fokus",layout:"goal_stage",title:"COMMUNITY ZIEL",sub:"Wir schaffen das gemeinsam"},
  {key:"fg_clean",label:"Clean Milestone",desc:"Ruhig und kompakt",layout:"goal_compact",title:"FOLLOWER",sub:"Nächster Meilenstein"}
 ]},
 follower_counter:{label:"Follower Counter",desc:"Vom Community-Zähler bis zur kleinen Stream-Ecke.",items:[
  {key:"fc_community",label:"Community Count",desc:"Community im Mittelpunkt",layout:"counter_card",title:"COMMUNITY",sub:"TikTok Follower"},
  {key:"fc_milestone",label:"Milestone Watch",desc:"Für Wachstum und Ziele",layout:"counter_focus",title:"FOLLOWER",sub:"Auf dem Weg zum nächsten Ziel"},
  {key:"fc_corner",label:"Corner Count",desc:"Kompakt in der Ecke",layout:"counter_corner",title:"FOLLOWER",sub:"Community Stand"}
 ]},
 profile_likes_counter:{label:"Profil Likes",desc:"Gesamten Profil-Support unterschiedlich darstellen.",items:[
  {key:"pl_support",label:"Profil Support",desc:"Saubere Support-Anzeige",layout:"counter_card",title:"PROFIL LIKES",sub:"Gesamter Support"},
  {key:"pl_big",label:"Like Wall",desc:"Großer Fokuswert",layout:"counter_focus",title:"LIKES",sub:"Auf deinem TikTok Profil"},
  {key:"pl_compact",label:"Compact Likes",desc:"Klein und unaufdringlich",layout:"counter_pill",title:"PROFIL LIKES",sub:""}
 ]},
 live_like_goal:{label:"LIVE Like Goal",desc:"Mehr Hype oder bewusst ruhig – passend zum LIVE.",items:[
  {key:"llg_hype",label:"Hype Meter",desc:"Aktiviert die Community",layout:"goal_hud",title:"LIVE LIKE ZIEL",sub:"Gemeinsam den LIVE pushen"},
  {key:"llg_stage",label:"Community Push",desc:"Großer Ziel-Moment",layout:"goal_stage",title:"LIKE MISSION",sub:"Jeder Tap zählt"},
  {key:"llg_clean",label:"Clean Goal",desc:"Schlicht und kompakt",layout:"goal_bar",title:"LIVE LIKES",sub:"Aktuelles Ziel"}
 ]},
 live_like_counter:{label:"LIVE Like Counter",desc:"Session-Likes als Hype-, HUD- oder Clean-Anzeige.",items:[
  {key:"ll_live",label:"LIVE Hype",desc:"Klarer Session-Zähler",layout:"counter_score",title:"LIVE LIKES",sub:"Aktuelle Session"},
  {key:"ll_hud",label:"Like Rush",desc:"Gaming-HUD für schnelle Streams",layout:"counter_hud",title:"LIKE RUSH",sub:"LIVE Support"},
  {key:"ll_small",label:"Compact Hype",desc:"Klein für volle Szenen",layout:"counter_pill",title:"LIVE LIKES",sub:""}
 ]},
 viewer_counter:{label:"Viewer Counter",desc:"Aktuelle Zuschauerzahl passend zur Szene anzeigen.",items:[
  {key:"vc_live",label:"Live Audience",desc:"Verständlich und direkt",layout:"counter_card",title:"ZUSCHAUER",sub:"Gerade live dabei"},
  {key:"vc_onair",label:"On Air",desc:"Broadcast-/HUD-Look",layout:"counter_hud",title:"ON AIR",sub:"Aktuelle Zuschauer"},
  {key:"vc_corner",label:"Corner Viewer",desc:"Kleine Stream-Ecke",layout:"counter_badge",title:"VIEWER",sub:""}
 ]},
 gift_goal:{label:"Gift Goal",desc:"Support-Ziele von clean bis präsent.",items:[
  {key:"gg_support",label:"Support Goal",desc:"Dankbar und klar",layout:"goal_balanced",title:"GIFT ZIEL",sub:"Danke für euren Support"},
  {key:"gg_mission",label:"Gift Mission",desc:"Gamifizierter Zielstand",layout:"goal_hud",title:"GIFT MISSION",sub:"Gemeinsam zum Ziel"},
  {key:"gg_stage",label:"Support Stage",desc:"Großer Goal-Moment",layout:"goal_stage",title:"COMMUNITY SUPPORT",sub:"Gift Goal"}
 ]},
 gift_counter:{label:"Gift Counter",desc:"Gifts als Support-, Score- oder Kompaktanzeige.",items:[
  {key:"gc_support",label:"Gift Support",desc:"Support im Mittelpunkt",layout:"counter_card",title:"GIFTS",sub:"Community Support"},
  {key:"gc_drop",label:"Gift Drop",desc:"Gaming-Score-Look",layout:"counter_score",title:"GIFT DROP",sub:"Aktuelle Session"},
  {key:"gc_small",label:"Compact Gifts",desc:"Klein und schnell lesbar",layout:"counter_badge",title:"GIFTS",sub:""}
 ]},
 share_goal:{label:"Share Goal",desc:"Shares als Community-Mission oder ruhiges Ziel.",items:[
  {key:"sg_mission",label:"Share Mission",desc:"Community-Aktion",layout:"goal_balanced",title:"SHARE ZIEL",sub:"Teilt den LIVE mit Freunden"},
  {key:"sg_push",label:"Community Boost",desc:"Mehr Fokus auf Fortschritt",layout:"goal_hud",title:"COMMUNITY BOOST",sub:"Jeder Share hilft"},
  {key:"sg_clean",label:"Clean Shares",desc:"Schlanke Zielanzeige",layout:"goal_bar",title:"SHARES",sub:"Aktuelles Ziel"}
 ]},
 share_counter:{label:"Share Counter",desc:"Shares passend zu Community- oder Gaming-Szenen.",items:[
  {key:"sc_boost",label:"Community Boost",desc:"Klarer Share-Zähler",layout:"counter_card",title:"SHARES",sub:"Danke fürs Teilen"},
  {key:"sc_hud",label:"Share Pulse",desc:"Technischer Live-Look",layout:"counter_hud",title:"SHARE PULSE",sub:"Aktuelle Session"},
  {key:"sc_corner",label:"Corner Shares",desc:"Für kleine Szenenbereiche",layout:"counter_corner",title:"SHARES",sub:""}
 ]},
 follower_gain_counter:{label:"Follower Gain",desc:"Neue Follower während des LIVE sichtbar machen.",items:[
  {key:"fgc_growth",label:"LIVE Growth",desc:"Wachstum der Session",layout:"counter_card",title:"NEUE FOLLOWER",sub:"In diesem LIVE"},
  {key:"fgc_score",label:"Growth Score",desc:"Gaming-orientiert",layout:"counter_score",title:"FOLLOWER GAIN",sub:"LIVE Wachstum"},
  {key:"fgc_badge",label:"Growth Badge",desc:"Kompakter Session-Wert",layout:"counter_badge",title:"+ FOLLOWER",sub:""}
 ]},
 follower_gain_goal:{label:"Follower Gain Goal",desc:"LIVE-Wachstum als Ziel oder Challenge.",items:[
  {key:"fgg_growth",label:"Growth Goal",desc:"Klares Session-Ziel",layout:"goal_balanced",title:"FOLLOWER GAIN ZIEL",sub:"Neue Follower in diesem LIVE"},
  {key:"fgg_challenge",label:"Growth Challenge",desc:"Challenge im Mittelpunkt",layout:"goal_stage",title:"LIVE GROWTH CHALLENGE",sub:"Wie weit kommen wir heute?"},
  {key:"fgg_sidebar",label:"Sidebar Growth",desc:"Für Hochkant und Sidebars",layout:"goal_sidebar",title:"NEUE FOLLOWER",sub:"LIVE Ziel"}
 ]},
 manual_goal:{label:"Manuelles Goal",desc:"Für Challenges, Punkte, Runden oder eigene Community-Ziele.",items:[
  {key:"mg_challenge",label:"Challenge Goal",desc:"Universell für eigene Ziele",layout:"goal_balanced",title:"CHALLENGE ZIEL",sub:"Manuell steuerbar"},
  {key:"mg_rounds",label:"Runden-Ziel",desc:"Für Matches und Runs",layout:"goal_hud",title:"RUNDEN ZIEL",sub:"Aktueller Fortschritt"},
  {key:"mg_community",label:"Community Mission",desc:"Für gemeinsame Aktionen",layout:"goal_stage",title:"COMMUNITY MISSION",sub:"Gemeinsam zum Ziel"}
 ]},
 manual_counter:{label:"Freier Counter",desc:"Starter für Punkte, Runden und eigene Challenges.",items:[
  {key:"mc_points",label:"Punkte",desc:"Universeller Score",layout:"counter_score",title:"PUNKTE",sub:"Manuell steuerbar"},
  {key:"mc_rounds",label:"Runden",desc:"Für Matches und Sessions",layout:"counter_hud",title:"RUNDEN",sub:"Aktueller Stand"},
  {key:"mc_challenge",label:"Challenge",desc:"Großer Fokuswert",layout:"counter_focus",title:"CHALLENGE",sub:"Aktueller Stand"}
 ]},
 wins_counter:{label:"Siege Counter",desc:"Vom Match-Score bis zum Win-Streak.",items:[
  {key:"wc_score",label:"Match Score",desc:"Klassisch für Gaming",layout:"counter_score",title:"SIEGE",sub:"Match Score"},
  {key:"wc_streak",label:"Win Streak",desc:"Serien im Mittelpunkt",layout:"counter_focus",title:"WIN STREAK",sub:"Aktuelle Serie"},
  {key:"wc_corner",label:"Corner Wins",desc:"Kompakt neben Gameplay",layout:"counter_corner",title:"WINS",sub:""}
 ]},
 deaths_counter:{label:"Tode Counter",desc:"Tode, Versuche oder Fails passend zum Content.",items:[
  {key:"dc_deaths",label:"Death Count",desc:"Direkter Gameplay-Zähler",layout:"counter_score",title:"TODE",sub:"Aktuelle Session"},
  {key:"dc_attempts",label:"Attempts",desc:"Für Challenges und Runs",layout:"counter_hud",title:"VERSUCHE",sub:"Noch ein Versuch"},
  {key:"dc_fails",label:"Fails",desc:"Kompakt und humorvoll",layout:"counter_badge",title:"FAILS",sub:""}
 ]},
 stream_timer:{label:"Stream Timer",desc:"Streamzeit, Challenge-Time oder Speedrun-Look.",items:[
  {key:"st_stream",label:"Streamzeit",desc:"Klassische große Uhr",layout:"timer_clock",title:"STREAMZEIT",sub:"Manueller Stream Timer"},
  {key:"st_challenge",label:"Challenge Time",desc:"Zeit im Mittelpunkt",layout:"timer_focus",title:"CHALLENGE TIME",sub:"Laufende Session"},
  {key:"st_speed",label:"Speedrun HUD",desc:"Technischer Timer",layout:"timer_hud",title:"RUN TIMER",sub:"Manuell steuerbar"}
 ]},
 live_timer:{label:"LIVE Timer",desc:"Automatische LIVE-Dauer in mehreren Kontexten.",items:[
  {key:"lt_live",label:"LIVE Dauer",desc:"Klassische Session-Uhr",layout:"timer_clock",title:"LIVE DAUER",sub:"TikTok LIVE"},
  {key:"lt_onair",label:"On Air Timer",desc:"Broadcast-orientiert",layout:"timer_bar",title:"ON AIR",sub:"LIVE Session"},
  {key:"lt_corner",label:"Corner LIVE",desc:"Klein für volle Szenen",layout:"timer_corner",title:"LIVE",sub:"Session Dauer"}
 ]},
 latest_follower:{label:"Latest Follower",desc:"Letzten Follower dauerhaft und ruhig zeigen.",items:[
  {key:"lf_welcome",label:"Welcome",desc:"Neues Community-Mitglied",layout:"alert_card",source:"NEUESTES COMMUNITY-MITGLIED",sub:"Willkommen in der Community"},
  {key:"lf_name",label:"Name Focus",desc:"Name besonders groß",layout:"alert_text",source:"LATEST FOLLOWER",sub:"Danke fürs Folgen"},
  {key:"lf_compact",label:"Compact Latest",desc:"Klein für Stream-Ecken",layout:"alert_compact",source:"LETZTER FOLLOWER",sub:""}
 ]},
 latest_gift:{label:"Latest Gift",desc:"Letztes Gift als Support- oder Kompaktkarte.",items:[
  {key:"lg_support",label:"Support Spotlight",desc:"Sender + Gift im Fokus",layout:"alert_card",source:"LETZTER SUPPORT",sub:"Danke für deinen Support"},
  {key:"lg_banner",label:"Gift Banner",desc:"Breit und gut lesbar",layout:"alert_banner",source:"LATEST GIFT",sub:"Community Support"},
  {key:"lg_compact",label:"Compact Gift",desc:"Klein und dauerhaft",layout:"alert_compact",source:"LETZTES GIFT",sub:""}
 ]},
 latest_share:{label:"Latest Share",desc:"Letzten Share als Community-Hinweis zeigen.",items:[
  {key:"ls_thanks",label:"Share Thanks",desc:"Dank an den letzten Sharer",layout:"alert_card",source:"LETZTER SHARE",sub:"Danke fürs Teilen"},
  {key:"ls_boost",label:"Community Boost",desc:"Breiter Community-Look",layout:"alert_banner",source:"COMMUNITY BOOST",sub:"LIVE geteilt"},
  {key:"ls_compact",label:"Compact Share",desc:"Kleine Stream-Ecke",layout:"alert_compact",source:"LATEST SHARE",sub:""}
 ]},
 chat_overlay:{label:"TikTok Chat",desc:"Direkt mit einer passenden Chat-Dichte starten.",items:[
  {key:"chat_community",label:"Community Chat",desc:"Ausgewogen für normale Szenen",layout:"chat_balanced"},
  {key:"chat_vertical_start",label:"Vertical Chat",desc:"Für 9:16 und Sidebars",layout:"chat_sidebar"},
  {key:"chat_clean_start",label:"Clean Chat",desc:"Wenig Rahmen, viel Inhalt",layout:"chat_minimal"}
 ]}
};
function widgetStarterLibraryForDef(d){if(!d||d.mode==="alert"||d.mode==="goal_alert")return null;return widgetStarterPresets[d.key]||null}
function widgetStarterLibraryHtml(){const d=def(state.widget?.widget_type),lib=widgetStarterLibraryForDef(d);if(!lib)return"";const family=widgetLayoutFamily(d);return `<div class="ws-starter-library"><div class="ws-global-design-heading"><div><span>STARTER-PRESETS</span><strong>${esc(lib.label)}</strong></div><b>${lib.items.length} Starts</b></div><small>${esc(lib.desc)} Inhalt und Layout werden vorbereitet; Farben und Themen bleiben frei.</small><div class="ws-starter-preset-grid">${lib.items.map(item=>`<button type="button" data-widget-starter="${esc(item.key)}"><span class="ws-layout-mini ws-layout-mini-${family} ws-layout-preview-${esc(item.layout)}"><i></i><i></i><i></i><i></i></span><div><strong>${esc(item.label)}</strong><small>${esc(item.desc)}</small></div><b>STARTEN</b></button>`).join("")}</div></div>`}
function setStarterText(id,value){const e=layoutElement(id);if(!e||value==null)return;e.visible=value!=="";e.data=e.data||{};e.data.text=String(value)}
function applyWidgetStarterPreset(key){if(!state.config)return;const d=def(state.widget?.widget_type),lib=widgetStarterLibraryForDef(d),preset=lib?.items?.find(item=>item.key===key);if(!preset)return;if(preset.layout)applyWidgetLayoutPreset(preset.layout,false);setStarterText("title",preset.title);setStarterText("sub",preset.sub);setStarterText("source",preset.source);setStarterText("event_source",preset.source);setStarterText("event_sub",preset.sub);if(d.mode==="chat"){const chat=layoutElement("chat");if(chat){chat.data=chat.data||{};chat.data.maxMessages=preset.layout==="chat_sidebar"?10:preset.layout==="chat_minimal"?6:6}}commitChange();message(`${preset.label} angewendet. Farben, Texte und Details kannst du weiter frei ändern.`)}
function widgetContentRoleElement(role){const elements=state.config?.elements||[],ids={title:["title","headline"],source:["source","event_source","badge"],sub:["sub","event_sub","message","info"],avatar:["avatar","event_avatar"],progress:["progress"],percent:["percent"],value:["counter"]}[role]||[];for(const id of ids){const found=elements.find(e=>e.id===id);if(found)return found}return null}
function widgetContentToggleButton(role,label){const element=widgetContentRoleElement(role);if(!element)return"";const active=element.visible!==false;return `<button type="button" class="ws-content-toggle ${active?"active":""}" data-widget-content-toggle="${esc(role)}" aria-pressed="${active?"true":"false"}"><span>${active?"✓":"＋"}</span><strong>${esc(label)}</strong><small>${active?"An":"Aus"}</small></button>`}
function widgetValuePresetButtons(d){const counter=widgetContentRoleElement("value");if(!counter)return"";let items=[];if(d.mode==="goal")items=[["goal_fraction","Aktuell / Ziel","420 / 500"],["goal_current","Nur aktuell","420"],["goal_percent","Prozent","84%"],["goal_remaining","Restwert","80 übrig"]];else if(d.mode==="timer"||d.mode==="manual_timer")items=[["timer_clock","Nur Zeit","01:42:18"],["timer_live","LIVE + Zeit","LIVE · 01:42:18"],["timer_stream","Streamzeit","01:42:18 STREAM"]];else if(d.mode==="counter"||d.mode==="manual_counter")items=[["counter_number","Nur Zahl","128"],["counter_x","Mit ×","× 128"],["counter_points","Punkte","128 Punkte"],["counter_live","LIVE Wert","128 LIVE"]];else return"";return `<div class="ws-content-choice-grid">${items.map(([key,label,preview])=>`<button type="button" data-widget-value-format="${key}"><strong>${esc(label)}</strong><small>${esc(preview)}</small></button>`).join("")}</div>`}
function widgetProgressPresetButtons(){if(!widgetContentRoleElement("progress"))return"";const items=[["slim","Slim","ruhig"],["pill","Pill","modern"],["bold","Bold","kräftig"],["neon","Neon","Glow"],["square","Square","kantig"],["glass","Glass","soft"]];return `<div class="ws-progress-style-grid">${items.map(([key,label,desc])=>`<button type="button" data-widget-progress-style="${key}"><i class="ws-progress-style-preview ws-progress-${key}"><b></b></i><span><strong>${label}</strong><small>${desc}</small></span></button>`).join("")}</div>`}
const widgetQuickCopyPresets={
 manual_counter:[["score","Punkte","PUNKTE","Dein aktueller Stand"],["rounds","Runden","RUNDE","Manuell im Stream steuern"],["challenge","Challenge","CHALLENGE","Dein Fortschritt"]],
 wins_counter:[["match","Match Score","SIEGE","Aktueller Match-Stand"],["streak","Win Streak","WIN STREAK","Läuft weiter"],["session","Session Wins","SESSION SIEGE","Heute im Stream"]],
 deaths_counter:[["deaths","Death Count","TODE","Aktueller Stand"],["attempts","Versuche","VERSUCHE","Noch ein Run"],["fails","Fails","FAILS","Challenge läuft"]],
 stream_timer:[["stream","Streamzeit","STREAMZEIT","Seit Streamstart"],["challenge","Challenge Time","CHALLENGE TIME","Zeit läuft"],["speedrun","Speedrun","SPEEDRUN","Aktueller Run"]],
 latest_follower:[["welcome","Willkommen","NEUSTER FOLLOWER","Willkommen in der Community!"],["community","Community","NEUES COMMUNITY-MITGLIED","Schön, dass du da bist!"],["clean","Clean","LATEST FOLLOWER",""]],
 latest_gift:[["thanks","Danke","LETZTES GIFT","Danke für deinen Support!"],["spotlight","Spotlight","SUPPORT SPOTLIGHT","Letztes Gift"],["clean","Clean","LATEST GIFT",""]],
 latest_share:[["thanks","Danke","LETZTER SHARE","Danke fürs Teilen!"],["boost","Community Boost","COMMUNITY BOOST","Zuletzt geteilt von"],["clean","Clean","LATEST SHARE",""]]
};
function widgetQuickCopyPresetHtml(d){
 const items=widgetQuickCopyPresets[d?.key]||[];if(!items.length)return"";
 return `<div class="ws-content-control-section ws-content-copy-presets"><span>SCHNELLER INHALT</span><div class="ws-content-choice-grid ws-content-choice-grid-3">${items.map(([key,label,title,sub])=>`<button type="button" data-widget-copy-preset="${esc(key)}" data-copy-title="${esc(title)}" data-copy-sub="${esc(sub)}"><strong>${esc(label)}</strong><small>${esc(title)}</small></button>`).join("")}</div></div>`
}
function applyWidgetQuickCopyPreset(key){
 const d=def(state.widget?.widget_type),items=widgetQuickCopyPresets[d?.key]||[],preset=items.find(item=>item[0]===key);if(!preset)return;
 const [,label,title,sub]=preset;setStarterText("title",title);setStarterText("headline",title);setStarterText("sub",sub);setStarterText("event_sub",sub);
 const value=widgetContentRoleElement("value");if(value){value.visible=true;value.data=value.data||{};if(d.key==="manual_counter")value.data.format=key==="score"?"{{current}} Punkte":"{{current}}";if(d.key==="stream_timer")value.data.format=key==="stream"?"{{timer}} STREAM":"{{timer}}";}
 commitChange();message(`${label} als Inhalt vorbereitet. Texte und Design bleiben frei anpassbar.`);
}
function widgetContentControlsHtml(){const d=def(state.widget?.widget_type);if(!state.config||d.mode==="static"||d.mode==="alert"||d.mode==="goal_alert")return"";if(d.mode==="chat"){const chat=(state.config.elements||[]).find(e=>e.type==="chat");if(!chat)return"";const count=Math.max(1,Math.min(12,Number(chat.data?.maxMessages||6)));return `<div class="ws-global-design-heading"><div><span>INHALT</span><strong>Chat-Anzeige</strong></div><b>Einfach</b></div><small>Nur die wichtigsten Entscheidungen. Farben und Layout bleiben getrennt einstellbar.</small><div class="ws-content-control-section"><span>NACHRICHTEN IM FENSTER</span><div class="ws-content-choice-grid ws-content-choice-grid-4">${[4,6,8,10].map(n=>`<button type="button" class="${count===n?"active":""}" data-widget-chat-count="${n}"><strong>${n}</strong><small>Nachrichten</small></button>`).join("")}</div></div><div class="ws-content-control-section"><span>SICHTBAR</span><div class="ws-content-toggle-grid"><button type="button" class="ws-content-toggle ${chat.data?.showAvatar!==false?"active":""}" data-widget-chat-option="avatar"><span>${chat.data?.showAvatar!==false?"✓":"＋"}</span><strong>Avatare</strong><small>${chat.data?.showAvatar!==false?"An":"Aus"}</small></button><button type="button" class="ws-content-toggle ${chat.data?.showTimestamp===true?"active":""}" data-widget-chat-option="timestamp"><span>${chat.data?.showTimestamp===true?"✓":"＋"}</span><strong>Zeit</strong><small>${chat.data?.showTimestamp===true?"An":"Aus"}</small></button></div></div>`}
 const latest=d.mode==="latest",copyPresets=widgetQuickCopyPresetHtml(d),valueButtons=latest?"":widgetValuePresetButtons(d),progressButtons=d.mode==="goal"?widgetProgressPresetButtons():"";
 const toggles=[widgetContentToggleButton("title","Titel"),widgetContentToggleButton("source","Datenquelle"),widgetContentToggleButton("sub","Unterzeile"),widgetContentToggleButton("avatar","Profilbild"),widgetContentToggleButton("progress","Progress")].filter(Boolean).join("");
 const sizeButtons=!latest&&widgetContentRoleElement("value")?`<div class="ws-content-choice-grid ws-content-choice-grid-3"><button type="button" data-widget-value-size="normal"><strong>Normal</strong><small>ausgewogen</small></button><button type="button" data-widget-value-size="large"><strong>Groß</strong><small>mehr Fokus</small></button><button type="button" data-widget-value-size="hero"><strong>Sehr groß</strong><small>Hauptwert</small></button></div>`:"";
 const labelButtons=widgetContentRoleElement("title")?`<div class="ws-content-choice-grid ws-content-choice-grid-3"><button type="button" data-widget-label-style="plain"><strong>Clean</strong><small>nur Text</small></button><button type="button" data-widget-label-style="chip"><strong>Badge</strong><small>runde Fläche</small></button><button type="button" data-widget-label-style="accent"><strong>Akzent</strong><small>Rahmen + Glow</small></button></div>`:"";
 return `<div class="ws-global-design-heading"><div><span>INHALT</span><strong>${latest?"Latest-Anzeige":"Wert & Anzeige"}</strong></div><b>Einfach</b></div><small>Bestimme, was der Zuschauer sieht. Alles wird direkt im echten Widget-Layout geändert.</small>${copyPresets}${valueButtons?`<div class="ws-content-control-section"><span>WERTDARSTELLUNG</span>${valueButtons}</div>`:""}${sizeButtons?`<div class="ws-content-control-section"><span>WERTGRÖSSE</span>${sizeButtons}</div>`:""}${progressButtons?`<div class="ws-content-control-section"><span>PROGRESS-BAR</span>${progressButtons}</div>`:""}${labelButtons?`<div class="ws-content-control-section"><span>TITEL-LOOK</span>${labelButtons}</div>`:""}${toggles?`<div class="ws-content-control-section"><span>SICHTBARE INHALTE</span><div class="ws-content-toggle-grid">${toggles}</div></div>`:""}`
}
function toggleWidgetContentRole(role){const element=widgetContentRoleElement(role);if(!element)return;element.visible=element.visible===false;commitChange();message(`${element.name||role}: ${element.visible!==false?"eingeblendet":"ausgeblendet"}.`)}
function applyWidgetValueFormat(key){const e=widgetContentRoleElement("value");if(!e||e.type!=="counter")return;const formats={goal_fraction:"{{current}} / {{target}}",goal_current:"{{current}}",goal_percent:"{{percent}}%",goal_remaining:"{{remaining}} übrig",timer_clock:"{{timer}}",timer_live:"LIVE · {{timer}}",timer_stream:"{{timer}} STREAM",counter_number:"{{current}}",counter_x:"× {{current}}",counter_points:"{{current}} Punkte",counter_live:"{{current}} LIVE"};if(!formats[key])return;e.data=e.data||{};e.data.format=formats[key];e.visible=true;commitChange()}
function applyWidgetValueSize(key){const e=widgetContentRoleElement("value");if(!e)return;e.style=e.style||{};const h=Math.max(60,Number(state.config?.canvas?.height||120)),sizes={normal:Math.max(16,Math.min(30,Math.round(h*.2))),large:Math.max(22,Math.min(44,Math.round(h*.3))),hero:Math.max(28,Math.min(64,Math.round(h*.42)))};if(!sizes[key])return;e.style.fontSize=sizes[key];e.visible=true;commitChange()}
function applyWidgetProgressStyle(key){const e=widgetContentRoleElement("progress");if(!e)return;e.style=e.style||{};const accent=normalizeHex(e.style.fillColor,null)||normalizeHex(e.style.borderColor,null)||"#148cff",styles={slim:{height:5,radius:999,border:0,glow:0,gradient:false,bg:"rgba(255,255,255,.12)"},pill:{height:12,radius:999,border:0,glow:4,gradient:true,bg:"rgba(255,255,255,.11)"},bold:{height:18,radius:7,border:1,glow:7,gradient:true,bg:"rgba(5,18,31,.82)"},neon:{height:12,radius:999,border:1,glow:16,gradient:true,bg:"rgba(5,18,31,.75)"},square:{height:10,radius:2,border:1,glow:2,gradient:false,bg:"rgba(255,255,255,.10)"},glass:{height:14,radius:999,border:1,glow:6,gradient:true,bg:"rgba(151,210,244,.13)"}}[key];if(!styles)return;const center=Number(e.position?.y||0)+Number(e.size?.height||styles.height)/2;e.size.height=styles.height;e.position.y=Math.max(0,Math.round(center-styles.height/2));e.style.borderRadius=styles.radius;e.style.borderWidth=styles.border;e.style.borderColor=styles.border?accent:"transparent";e.style.glowBlur=styles.glow;e.style.glowColor=accent;e.style.gradientEnabled=styles.gradient;e.style.gradientFrom=accent;e.style.gradientTo=e.style.gradientTo||"#20d4e6";e.style.backgroundColor=styles.bg;e.visible=true;commitChange()}
function applyWidgetLabelStyle(key){const e=widgetContentRoleElement("title");if(!e)return;e.style=e.style||{};const accent=normalizeHex((state.config.elements||[]).find(frameCapable)?.style?.borderColor,null)||"#148cff";if(key==="plain"){e.style.backgroundColor="transparent";e.style.borderWidth=0;e.style.borderColor="transparent";e.style.borderRadius=0;e.style.padding=0;e.style.glowBlur=0}else if(key==="chip"){e.style.backgroundColor="rgba(20,140,255,.12)";e.style.borderWidth=1;e.style.borderColor=accent;e.style.borderRadius=999;e.style.padding=6;e.style.glowBlur=0}else if(key==="accent"){e.style.backgroundColor="rgba(4,18,31,.68)";e.style.borderWidth=1;e.style.borderColor=accent;e.style.borderRadius=8;e.style.padding=6;e.style.glowColor=accent;e.style.glowBlur=7}else return;e.visible=true;commitChange()}
function applyWidgetChatCount(value){const chat=(state.config?.elements||[]).find(e=>e.type==="chat");if(!chat)return;chat.data=chat.data||{};chat.data.maxMessages=Math.max(1,Math.min(12,Math.round(Number(value)||6)));commitChange()}
function toggleWidgetChatOption(key){const chat=(state.config?.elements||[]).find(e=>e.type==="chat");if(!chat)return;chat.data=chat.data||{};if(key==="avatar")chat.data.showAvatar=chat.data.showAvatar===false;if(key==="timestamp")chat.data.showTimestamp=chat.data.showTimestamp!==true;commitChange()}

const simpleWidgetRecipeDefs={
 goal:[
  ["goal_clear","Klar & direkt","Wert / Ziel · ruhiger Balken"],
  ["goal_percent","Prozent-Fokus","Große Prozentzahl · Neon-Balken"],
  ["goal_remaining","Noch X übrig","Restwert · schlanker Balken"],
  ["goal_mission","Community Mission","Kräftiger Ziel-Look"]
 ],
 counter:[
  ["counter_clean","Clean Zahl","Nur der Wert im Fokus"],
  ["counter_big","Großer Wert","Gut aus Distanz lesbar"],
  ["counter_hud","Gaming HUD","Statistik-Look mit Akzent"],
  ["counter_badge","Badge","Kompakt mit Titel"]
 ],
 timer:[
  ["timer_clean","Clean Timer","Nur die Zeit"],
  ["timer_live","LIVE Timer","LIVE-Kennzeichnung + Zeit"],
  ["timer_speedrun","Speedrun","Kompakter Gaming-Look"],
  ["timer_focus","Session Fokus","Große Zeit im Mittelpunkt"]
 ],
 chat:[
  ["chat_compact","Kompakt","4 Nachrichten · ruhig"],
  ["chat_balanced","Ausgewogen","6 Nachrichten · Avatare"],
  ["chat_community","Community","8 Nachrichten · Avatar + Zeit"],
  ["chat_sidebar","Sidebar","10 Nachrichten · längere Ansicht"]
 ],
 latest:[
  ["latest_always","Dauerhaft","Bleibt bis zum nächsten Event sichtbar"],
  ["latest_compact","Kurz & kompakt","15 Sekunden · kleiner Event-Look"],
  ["latest_focus","Event Fokus","30 Sekunden · zentriert"],
  ["latest_banner","Breiter Hinweis","60 Sekunden · Banner-Look"]
 ]
};
function simpleOverlayRecipeDefs(d){
 if(d?.static_kind==="camera")return [["camera_rect","Clean Rahmen","Ruhiger rechteckiger Kamera-Look"],["camera_soft","Soft Rounded","Weicher moderner Rahmen"],["camera_hud","Gaming HUD","Technische Segmente"],["camera_neon","Neon Fokus","Stärkerer Gaming-Akzent"]];
 if(d?.static_kind==="scene_frame")return [["scene_clean","Clean Scene","Ruhiger Außenrahmen"],["scene_corners","Four Corners","Freie Mitte · klare Ecken"],["scene_hud","HUD Scene","Technischer Stream-Rahmen"],["scene_cyber","Cyber Grid","Segmentierte Special-Kanten"]];
 if(d?.static_kind==="screen")return [["screen_center","Center Stage","Klassisch zentriert"],["screen_minimal","Minimal","Ruhiger Screen"],["screen_top","Top Brand","Branding oben"],["screen_poster","Poster","Großer Titel im Fokus"]];
 if(d?.static_kind==="lower_third")return [["lower_classic","Classic","Name + Info"],["lower_compact","Compact","Klein und platzsparend"],["lower_center","Centered","Zentrierte Namenskarte"],["lower_tag","Side Tag","Markanter Seiten-Akzent"]];
 if(["social_bar","header","sidebar"].includes(d?.static_kind))return [["brand_clean","Clean","Klar und ruhig"],["brand_compact","Compact","Weniger Platz"],["brand_bold","Bold","Mehr Präsenz"],["brand_minimal","Minimal","Sehr reduziert"]];
 return [["overlay_media","Eigene Datei","Logo, PNG, GIF oder Video einsetzen"],["overlay_transparent","Transparent","Freier Layer ohne Hintergrund"],["overlay_clean","Clean Fläche","Dunkle ruhige Overlay-Fläche"],["overlay_brand","Creator-Baustein","Branding oder Info-Baustein hinzufügen"]];
}
function simpleWidgetFamilyKey(d=def(state.widget?.widget_type)){
 if(d.mode==="latest")return"latest";
 if(d.source_kind==="static")return"overlay";
 if(d.mode==="goal")return"goal";
 if(d.mode==="counter"||d.mode==="manual_counter")return"counter";
 if(d.mode==="timer"||d.mode==="manual_timer")return"timer";
 if(d.mode==="chat")return"chat";
 return""
}
function simpleWidgetRecipeItems(d,family){return family==="overlay"?simpleOverlayRecipeDefs(d):simpleWidgetRecipeDefs[family]}
function simpleWidgetFocusMeta(d,family){
 if(family==="overlay"){
  if(d.static_kind==="camera")return["KAMERA-RAHMEN SCHNELLSTART","Form auswählen, danach nur noch Farbe und Position.","Rahmen und Specials sind hier direkt sichtbar – die komplette Bibliothek bleibt unter „Mehr Designs entdecken“."];
  if(d.static_kind==="scene_frame")return["SZENEN-RAHMEN SCHNELLSTART","Außenrahmen für deine komplette Szene auswählen.","Clean, Corners, HUD und Special zuerst – Details kannst du danach weiter anpassen."];
  if(d.static_kind==="screen")return["STREAM-SCREEN SCHNELLSTART","Starting, Pause oder Ending schnell aufbauen.","Wähle zuerst die Anordnung. Text, Bilder und Branding bleiben danach frei editierbar."];
  if(["lower_third","social_bar","header","sidebar"].includes(d.static_kind))return["BRANDING SCHNELLSTART","Name, Socials und Stream-Infos klar platzieren.","Starte mit einer ruhigen Form und passe danach nur Text, Farbe und Größe an."];
  return["FREIES OVERLAY SCHNELLSTART","Mit Datei, transparentem Layer oder Creator-Baustein starten.","Eigene Bilder und Videos kannst du direkt einsetzen – ohne erst durch technische Optionen zu gehen."]
 }
 if(family==="latest")return["LATEST SCHNELLSTART","Das letzte LIVE-Event sichtbar und verständlich halten.","Wähle zuerst Anzeigezeit und Form. Der Event-Typ bleibt automatisch dein aktuelles Latest-Widget."];
 if(d.source_kind==="manual"){
  if(d.mode==="manual_counter")return["MANUELLER COUNTER SCHNELLSTART","Wert selbst steuern, Darstellung einfach wählen.","Ideal für Siege, Tode, Punkte oder Challenges. +/− steuerst du darunter direkt im Studio."];
  if(d.mode==="manual_timer")return["STREAM TIMER SCHNELLSTART","Zeit selbst starten, pausieren und anpassen.","Die Darstellung wählst du hier; Start, Pause und Zeitänderung steuerst du darunter."];
  if(d.mode==="goal")return["MANUELLES GOAL SCHNELLSTART","Aktuellen Wert und Ziel selbst steuern.","Für Challenges und Community-Ziele ohne TikTok- oder Twitch-Abhängigkeit."]
 }
 return {goal:["GOAL SCHNELLSTART","Ziel festlegen, Darstellung wählen, fertig.","Zielwert darunter setzen · Layout und Farben bleiben danach frei."],counter:["COUNTER SCHNELLSTART","Zahl zuerst – der Rest bleibt optional.","Wähle nur, wie stark der Wert im Stream auffallen soll."],timer:["TIMER SCHNELLSTART","Zeit verständlich und passend zum Stream zeigen.","Für Streamzeit, Challenge oder Speedrun ohne Technik-Menü."],chat:["CHAT SCHNELLSTART","Bestimme zuerst, wie viel Chat sichtbar sein soll.","Avatare und Zeit kannst du danach mit einem Klick ergänzen."]}[family]
}
function simpleWidgetFocusHtml(){
 const d=def(state.widget?.widget_type),family=simpleWidgetFamilyKey(d),items=simpleWidgetRecipeItems(d,family);if(!items?.length)return"";
 const meta=simpleWidgetFocusMeta(d,family);return `<div class="ws-simple-focus-head"><div><span>${meta[0]}</span><strong>${esc(d.label)}</strong><small>${meta[1]}</small></div><b>${items.length} SCHNELLSTARTS</b></div><p>${meta[2]}</p><div class="ws-simple-recipe-grid">${items.map(([key,label,desc],i)=>`<button type="button" data-simple-widget-recipe="${key}" ${i===0?'class="recommended"':''}><span>${i===0?'★':'◇'}</span><div><strong>${label}</strong><small>${desc}</small></div></button>`).join("")}</div><button class="ws-simple-to-pro" type="button" data-simple-open-pro>Mehr Kontrolle? Im Profi-Modus weiterbearbeiten →</button>`
}
function applySimpleWidgetRecipe(key){
 const d=def(state.widget?.widget_type),family=simpleWidgetFamilyKey(d),value=widgetContentRoleElement("value"),title=widgetContentRoleElement("title"),progress=widgetContentRoleElement("progress"),chat=(state.config?.elements||[]).find(e=>e.type==="chat");
 const setFormat=format=>{if(!value||value.type!=="counter")return;value.data=value.data||{};value.data.format=format;value.visible=true};
 const setSize=size=>{if(!value)return;value.style=value.style||{};const h=Math.max(60,Number(state.config?.canvas?.height||120)),sizes={normal:Math.max(16,Math.min(30,Math.round(h*.2))),large:Math.max(22,Math.min(44,Math.round(h*.3))),hero:Math.max(28,Math.min(64,Math.round(h*.42)))};value.style.fontSize=sizes[size]||sizes.normal;value.visible=true};
 const setLabel=mode=>{if(!title)return;title.style=title.style||{};const accent=normalizeHex((state.config.elements||[]).find(frameCapable)?.style?.borderColor,null)||"#148cff";if(mode==="plain"){Object.assign(title.style,{backgroundColor:"transparent",borderWidth:0,borderColor:"transparent",borderRadius:0,padding:0,glowBlur:0})}else if(mode==="chip"){Object.assign(title.style,{backgroundColor:"rgba(20,140,255,.12)",borderWidth:1,borderColor:accent,borderRadius:999,padding:6,glowBlur:0})}else{Object.assign(title.style,{backgroundColor:"rgba(4,18,31,.68)",borderWidth:1,borderColor:accent,borderRadius:8,padding:6,glowColor:accent,glowBlur:7})}title.visible=true};
 const setProgress=mode=>{if(!progress)return;progress.style=progress.style||{};const accent=normalizeHex(progress.style.fillColor,null)||normalizeHex(progress.style.borderColor,null)||"#148cff",styles={slim:{height:5,radius:999,border:0,glow:0,gradient:false,bg:"rgba(255,255,255,.12)"},pill:{height:12,radius:999,border:0,glow:4,gradient:true,bg:"rgba(255,255,255,.11)"},bold:{height:18,radius:7,border:1,glow:7,gradient:true,bg:"rgba(5,18,31,.82)"},neon:{height:12,radius:999,border:1,glow:16,gradient:true,bg:"rgba(5,18,31,.75)"}}[mode];if(!styles)return;const center=Number(progress.position?.y||0)+Number(progress.size?.height||styles.height)/2;progress.size.height=styles.height;progress.position.y=Math.max(0,Math.round(center-styles.height/2));Object.assign(progress.style,{borderRadius:styles.radius,borderWidth:styles.border,borderColor:styles.border?accent:"transparent",glowBlur:styles.glow,glowColor:accent,gradientEnabled:styles.gradient,gradientFrom:accent,gradientTo:progress.style.gradientTo||"#20d4e6",backgroundColor:styles.bg});progress.visible=true};
 if(key==="goal_clear"){setFormat("{{current}} / {{target}}");setSize("large");setProgress("pill");setLabel("plain")}
 else if(key==="goal_percent"){setFormat("{{percent}}%");setSize("hero");setProgress("neon");setLabel("plain")}
 else if(key==="goal_remaining"){setFormat("{{remaining}} übrig");setSize("large");setProgress("slim");setLabel("chip")}
 else if(key==="goal_mission"){setFormat("{{current}} / {{target}}");setSize("hero");setProgress("bold");setLabel("accent")}
 else if(key==="counter_clean"){setFormat("{{current}}");setSize("large");setLabel("plain")}
 else if(key==="counter_big"){setFormat("{{current}}");setSize("hero");setLabel("plain")}
 else if(key==="counter_hud"){setFormat("{{current}} LIVE");setSize("large");setLabel("accent")}
 else if(key==="counter_badge"){setFormat("{{current}}");setSize("normal");setLabel("chip")}
 else if(key==="timer_clean"){setFormat("{{timer}}");setSize("large");setLabel("plain")}
 else if(key==="timer_live"){setFormat("LIVE · {{timer}}");setSize("large");setLabel("chip")}
 else if(key==="timer_speedrun"){setFormat("{{timer}}");setSize("hero");setLabel("accent")}
 else if(key==="timer_focus"){setFormat("{{timer}} STREAM");setSize("hero");setLabel("plain")}
 else if(key.startsWith("chat_")&&chat){chat.data=chat.data||{};const map={chat_compact:[4,false,false],chat_balanced:[6,true,false],chat_community:[8,true,true],chat_sidebar:[10,true,true]},cfg=map[key];if(cfg){chat.data.maxMessages=cfg[0];chat.data.showAvatar=cfg[1];chat.data.showTimestamp=cfg[2]}}
 else if(family==="latest"){
  const cfg={latest_always:["alert_card",0,"calm"],latest_compact:["alert_compact",15000,"calm"],latest_focus:["alert_center",30000,"soft"],latest_banner:["alert_banner",60000,"stream"]}[key];if(!cfg)return;
  applyWidgetLayoutPreset(cfg[0],false);state.config.settings=state.config.settings||{};state.config.settings.latestTimeoutMs=cfg[1];applyWidgetEffectPreset(cfg[2],false)
 }
 else if(family==="overlay"){
  if(key==="overlay_media"){openAssetLibraryFiltered("image");return}
  if(key==="overlay_brand"){openContentBlocks();return}
  if(key==="overlay_transparent"){state.config.canvas.background="transparent";applyWidgetBackgroundPreset("transparent",false);applyWidgetEffectPreset("calm",false)}
  else if(key==="overlay_clean"){state.config.canvas.background="#06111f";applyWidgetBackgroundPreset("dark",false);applyWidgetEffectPreset("soft",false)}
  else{applyWidgetLayoutPreset(key,false)}
 }
 else return;
 commitChange();message("Schnellstart angewendet. Du kannst jedes Detail danach weiter anpassen.","success")
}
function simpleCategoryGuideHtml(){
 const filter=state.typeFilter;
 const button=(key,icon,label,note)=>`<button type="button" data-simple-guide-filter="${key}" class="${filter===key?'active':''}"><b>${icon}</b><span><strong>${label}</strong><small>${note}</small></span></button>`;
 if(["overlay","camera","scene","branding"].includes(filter))return `<div class="ws-simple-guide-head"><span>OVERLAYS SCHNELL FINDEN</span><small>Erst den Einsatz wählen – danach nur das konkrete Overlay.</small></div><div class="ws-simple-guide-grid">${button("camera","▣","Kamera","16:9 · 9:16 · 1:1")}${button("scene","⌗","Szenen","Frames & Screens")}${button("branding","@","Branding","Name · Socials · Infos")}${button("overlay","＋","Alle","Freies Overlay inklusive")}</div>`;
 if(["manual","manual_counter_only","manual_timer_only","manual_goal_only"].includes(filter))return `<div class="ws-simple-guide-head"><span>MANUELL = OHNE PLATTFORMDATEN</span><small>Wähle nur, was du selbst steuern möchtest.</small></div><div class="ws-simple-guide-grid ws-simple-guide-grid-3">${button("manual_counter_only","#","Counter","Siege · Tode · Punkte")}${button("manual_timer_only","◷","Timer","Start · Pause · Zeit")}${button("manual_goal_only","◎","Goal","Wert + Ziel selbst steuern")}${button("manual","＋","Alle","Alle manuellen Widgets")}</div>`;
 if(["latest","latest_follow","latest_gift","latest_share"].includes(filter))return `<div class="ws-simple-guide-head"><span>LATEST EVENTS</span><small>Wähle, welches letzte LIVE-Event sichtbar bleiben soll.</small></div><div class="ws-simple-guide-grid">${button("latest_follow","+","Follower","Letzter neuer Follower")}${button("latest_gift","◆","Gift","Letztes Gift + Sender")}${button("latest_share","↗","Share","Letzter Share")}${button("latest","＋","Alle","Alle Latest Widgets")}</div>`;
 return""
}
function renderSimpleCategoryGuide(){
 const host=$("#wsSimpleCategoryGuide");if(!host)return;const body=simpleCategoryGuideHtml();host.innerHTML=body;host.hidden=!body;
 $$("[data-simple-guide-filter]",host).forEach(button=>button.onclick=()=>{state.typeFilter=button.dataset.simpleGuideFilter;renderCreate()})
}
function proDesignFilterHtml(){const defs=[["start","Start & Layout"],["themes","Themes"],["appearance","Farben & Rahmen"],["motion","Bewegung"],["personal","Eigene Vorlagen"]];return `<div class="ws-pro-design-filter"><div><span>DESIGN-BIBLIOTHEK</span><strong>Nur den Bereich öffnen, den du gerade brauchst</strong></div><nav>${defs.map(([key,label])=>`<button type="button" data-pro-design-filter="${key}" class="${state.proDesignFilter===key?'active':''}">${label}</button>`).join("")}</nav></div>`}
function applyProDesignFilterVisibility(host){const key=["start","themes","appearance","motion","personal"].includes(state.proDesignFilter)?state.proDesignFilter:"start";state.proDesignFilter=key;$$('[data-pro-design-filter]',host).forEach(btn=>btn.classList.toggle('active',btn.dataset.proDesignFilter===key));$$('[data-pro-design-group]',host).forEach(node=>node.hidden=node.dataset.proDesignGroup!==key)}
function setProDesignFilter(key){if(!["start","themes","appearance","motion","personal"].includes(key))return;state.proDesignFilter=key;renderWidgetQuickDesign()}

// ===== Layout-Bibliotheken pro Widget-Familie =====
const widgetLayoutLibraries={
 camera:{label:"Kamera-Rahmen",desc:"Form zuerst wählen – Farben, Theme und Effekte bleiben danach frei kombinierbar. Der Rahmen liegt als transparentes Overlay über deiner Kamera; Square, Portrait und Circle schneidest du bei Bedarf in OBS passend zu.",categories:[
  {key:"shape",label:"Form & Clean",desc:"Klassische Facecam-Formen",items:[
   ["camera_rect","Clean Rectangle","Gerade, klassisch und ruhig"],["camera_soft","Soft Rounded","Weich & modern"],["camera_square","Square Focus","Kompakter quadratischer Look"],["camera_portrait","Portrait Frame","Schmal für Hochkant-Kamera"],["camera_circle","Circle Overlay","Runder Rahmen mit freier Mitte"],["camera_cut","Corner Cut","Abgeschnittene Tech-Ecken"]
  ]},
  {key:"gaming",label:"Gaming & Tech",desc:"Mehr Präsenz für Gaming-Szenen",items:[
   ["camera_corners","Corner Focus","Nur starke Ecken"],["camera_tech","Tech Frame","Technisch & kantig"],["camera_hud","HUD Frame","Segmentierter Broadcast-Look"],["camera_split","Split Accent","Zwei Seiten-Akzente"],["camera_neon","Neon Ring","Kräftiger Glow"],["camera_cyber","Cyber Rails","Doppelte Seitenleisten"],["camera_arcade","Arcade Frame","Retro-Spielhallen-Kanten"],["camera_minimal","Minimal","Sehr zurückhaltend"]
  ]},
  {key:"event",label:"Event & Special",desc:"Formvarianten für besondere Streams",items:[
   ["camera_nordic","Nordic Rune","Nordische Ecken & Runenlinien"],["camera_halloween","Halloween Spooky","Gezackte Horror-Akzente"],["camera_christmas","Christmas Frame","Festliche Corner-Bänder"],["camera_winter","Winter Frost","Eisige Doppel-Ecken"],["camera_party","Party Laser","Dynamische Laser-Akzente"]
  ]},
  {key:"game",label:"Game Themes",desc:"Genre-Formen passend zu den eigenen Game-Themen",items:gameLayoutItems("camera")}
 ]},
 scene_frame:{label:"Szenen-Rahmen",desc:"Passende Rahmen für Gameplay, komplette Stream-Flächen und 9:16-Szenen.",categories:[
  {key:"shape",label:"Clean & Broadcast",desc:"Ruhige Stream-Rahmen",items:[
   ["scene_clean","Clean Edge","Ruhiger Außenrahmen"],["scene_corners","Four Corners","Freie Mitte, starke Ecken"],["scene_cinema","Cinema","Breite obere/untere Akzente"],["scene_broadcast","Broadcast","TV-/Esports-inspirierte Kanten"],["scene_split","Split Edge","Asymmetrische Seitenakzente"],["scene_minimal","Minimal","Sehr dezenter Szenenrand"]
  ]},
  {key:"gaming",label:"Gaming & Tech",desc:"Technische und stärkere Szenen",items:[
   ["scene_hud","HUD Scene","Technischer Rahmen"],["scene_cyber","Cyber Grid","Segmentierte Tech-Kanten"],["scene_arcade","Arcade","Retro Corner Bars"],["scene_racing","Racing","Schnelle diagonale Akzente"]
  ]},
  {key:"event",label:"Event & Special",desc:"Passend zu saisonalen Themenwelten",items:[
   ["scene_nordic","Nordic","Runenartige Eckelemente"],["scene_halloween","Halloween","Gezackte Horror-Kanten"],["scene_christmas","Christmas","Festliche Rahmenbänder"],["scene_winter","Winter Frost","Doppelte Frostlinien"],["scene_party","Party Laser","Versetzte Lichtleisten"]
  ]}
 ]},
 lower_third:{label:"Nameplate-Layouts",desc:"Creator-Name, Rolle oder Game in verschiedenen Anordnungen.",items:[["lower_classic","Classic","Name + Info links"],["lower_compact","Compact","Klein und platzsparend"],["lower_center","Centered","Zentrierte Namenskarte"],["lower_tag","Side Tag","Markanter Seiten-Akzent"],["lower_minimal","Minimal Line","Fast nur Typografie"]]},
 screen:{label:"Stream-Screen-Layouts",desc:"Starting, Pause und Ending bleiben inhaltlich frei editierbar.",categories:[
  {key:"standard",label:"Standard",desc:"Universelle Starting-, BRB- und Ending-Aufbauten",items:[["screen_center","Center Stage","Klassisch zentriert"],["screen_poster","Poster","Großer Titel im Fokus"],["screen_top","Top Brand","Branding oben, Inhalt mittig"],["screen_minimal","Minimal","Ruhige reduzierte Szene"]]},
  {key:"game",label:"Game Themes",desc:"Genre-Screens passend zu den Game-Themen",items:gameLayoutItems("screen")}
 ]},
 alerts:{label:"Alert-Layouts",desc:"Für Follow, Gift, Share und Latest – Datenquelle bleibt unverändert.",items:[["alert_card","Creator Card","Avatar + Text"],["alert_banner","Wide Banner","Breit und kompakt"],["alert_center","Center Pop","Zentrierter Alert"],["alert_text","Text Focus","Ohne Avatar im Fokus"],["alert_compact","Compact","Klein für volle Szenen"]]},
 goal_alert:{label:"Goal-Reached-Layouts",desc:"Mehrere Varianten für den Moment, wenn ein Ziel erreicht wird.",items:[["goalalert_celebrate","Celebrate","Große Headline"],["goalalert_banner","Banner","Breit und direkt"],["goalalert_number","Number Focus","Zielstand im Mittelpunkt"],["goalalert_minimal","Minimal","Ruhiger Erfolgshinweis"]]},
 goals:{label:"Goal-Layouts",desc:"Progress, Zielstand und Titel passend zu deiner Szene gewichten.",categories:[
  {key:"clean",label:"Clean & Compact",desc:"Ruhig, klar und platzsparend",items:[["goal_balanced","Balanced","Ausgewogen mit Progress"],["goal_bar","Wide Progress","Breite Fortschrittsleiste"],["goal_compact","Compact","Platzsparend"]]},
  {key:"focus",label:"Gaming & Focus",desc:"Mehr Präsenz für Zielstände",items:[["goal_focus","Number Focus","Wert besonders groß"],["goal_split","Split Goal","Titel und Zahl klar getrennt"],["goal_hud","HUD Goal","Technischer Progress-Look"]]},
  {key:"vertical",label:"Vertical & Sidebar",desc:"Für Hochkant-Streams und Seitenbereiche",items:[["goal_vertical","Vertical","Klassisch hochkant"],["goal_sidebar","Sidebar Goal","Schmal und lang"],["goal_stage","Center Stage","Großer Goal-Moment"]]},
  {key:"game",label:"Game Themes",desc:"Genre-Layouts für Horror, Tactical, Fantasy, Sci-Fi, Racing und Cozy",items:gameLayoutItems("goal")}
 ]},
 counter:{label:"Counter-Layouts",desc:"Von kleinen Gameplay-Zählern bis zu großen Fokus-Werten.",categories:[
  {key:"clean",label:"Clean & Compact",desc:"Für ruhige Stream-Szenen",items:[["counter_card","Creator Card","Titel + großer Wert"],["counter_minimal","Minimal Row","Eine schlanke Zeile"],["counter_pill","Pill","Kompakter runder Look"]]},
  {key:"gaming",label:"Gaming & Score",desc:"Für Siege, Tode und freie Counter",items:[["counter_focus","Big Number","Wert im Mittelpunkt"],["counter_score","Scoreboard","Gameplay-Anzeige mit Score-Look"],["counter_hud","HUD Counter","Technisch und kantig"]]},
  {key:"vertical",label:"Vertical & Badge",desc:"Für Sidebars und kompakte Ecken",items:[["counter_vertical","Vertical","Für Seitenbereiche"],["counter_badge","Badge","Kleiner starker Counter"],["counter_corner","Corner Stat","Für Stream-Ecken"]]},
  {key:"game",label:"Game Themes",desc:"Genre-Layouts für Gameplay-Stats und manuelle Counter",items:gameLayoutItems("counter")}
 ]},
 timer:{label:"Timer-Layouts",desc:"Stream Timer und LIVE Timer bekommen eigene Uhr-Layouts.",categories:[
  {key:"clean",label:"Clean Clock",desc:"Gut lesbare Zeit ohne Ablenkung",items:[["timer_clock","Clock","Klassische große Uhr"],["timer_bar","Timer Bar","Breit und flach"],["timer_compact","Compact","Klein für volle Szenen"]]},
  {key:"focus",label:"Gaming & Focus",desc:"Mehr Präsenz für Challenge- und Speedrun-Streams",items:[["timer_focus","Focus Timer","Zeit besonders groß"],["timer_hud","HUD Timer","Technischer Timer-Look"],["timer_pill","Timer Pill","Rund und kompakt"]]},
  {key:"vertical",label:"Vertical",desc:"Für 9:16 und Seitenleisten",items:[["timer_vertical","Vertical Clock","Hochkant und klar"],["timer_corner","Corner Timer","Kompakt in einer Ecke"]]}
 ]},
 chat:{label:"Chat-Layouts",desc:"Form, Dichte und Platzbedarf des LIVE-Chats passend zur Szene wählen.",categories:[
  {key:"standard",label:"Standard",desc:"Universell für normale Stream-Szenen",items:[["chat_balanced","Balanced","Standard für Szenen"],["chat_wide","Wide","Breit und flach"],["chat_compact","Compact","Klein und dicht"]]},
  {key:"vertical",label:"Vertical & Sidebar",desc:"Für 9:16 und Seitenleisten",items:[["chat_vertical","Vertical","Für 9:16 & Sidebars"],["chat_sidebar","Sidebar Chat","Schmaler Chat-Kanal"]]},
  {key:"style",label:"Clean & Community",desc:"Alternative Chat-Darstellungen",items:[["chat_minimal","Minimal","Fast nur Nachrichten"],["chat_bubbles","Message Bubbles","Mehr Abstand und Community-Look"]]}
 ]},
 branding:{label:"Branding-Layouts",desc:"Schnelle Größen- und Formvarianten für Header, Social Bar und Sidebar.",items:[["brand_clean","Clean","Klar und ruhig"],["brand_compact","Compact","Weniger Platz"],["brand_bold","Bold","Mehr Präsenz"],["brand_minimal","Minimal","Sehr reduziert"]]}
};
function layoutLibraryItems(lib){return Array.isArray(lib?.categories)?lib.categories.flatMap(cat=>cat.items||[]):(lib?.items||[])}
function widgetLayoutLibraryForDef(d){
 if(d?.static_kind==="camera")return widgetLayoutLibraries.camera;
 if(d?.static_kind==="scene_frame")return widgetLayoutLibraries.scene_frame;
 if(d?.static_kind==="lower_third")return widgetLayoutLibraries.lower_third;
 if(d?.static_kind==="screen")return widgetLayoutLibraries.screen;
 if(["social_bar","header","sidebar"].includes(d?.static_kind))return widgetLayoutLibraries.branding;
 if(d?.mode==="goal_alert")return widgetLayoutLibraries.goal_alert;
 if(d?.mode==="alert"||d?.mode==="latest")return widgetLayoutLibraries.alerts;
 if(d?.mode==="goal")return widgetLayoutLibraries.goals;
 if(d?.mode==="timer"||d?.mode==="manual_timer")return widgetLayoutLibraries.timer;
 if(d?.mode==="counter"||d?.mode==="manual_counter")return widgetLayoutLibraries.counter;
 if(d?.mode==="chat")return widgetLayoutLibraries.chat;
 return null;
}
function widgetLayoutFamily(d){if(d?.static_kind==="camera")return"camera";if(d?.static_kind==="scene_frame")return"scene";if(d?.static_kind==="lower_third")return"lower";if(d?.static_kind==="screen")return"screen";if(["social_bar","header","sidebar"].includes(d?.static_kind))return"branding";if(d?.mode==="goal_alert"||d?.mode==="alert"||d?.mode==="latest")return"alert";if(d?.mode==="goal")return"goal";if(d?.mode==="timer"||d?.mode==="manual_timer")return"timer";if(d?.mode==="chat")return"chat";return"counter"}
function widgetLayoutLibraryHtml(){const d=def(state.widget?.widget_type),lib=widgetLayoutLibraryForDef(d);if(!lib)return"";const family=widgetLayoutFamily(d),allItems=layoutLibraryItems(lib),renderItems=items=>`<div class="ws-layout-preset-grid">${items.map(([key,label,desc])=>`<button type="button" data-widget-layout="${esc(key)}" data-layout-key="${esc(key)}"><span class="ws-layout-mini ws-layout-mini-${family} ws-layout-preview-${esc(key)}"><i></i><i></i><i></i><i></i></span><strong>${esc(label)}</strong><small>${esc(desc)}</small></button>`).join("")}</div>`;const activeTheme=String(state.config?.settings?.themePack||""),activeGame=gameThemeGroupByTheme(activeTheme),suggestedKey=activeGame&&["camera","goal","counter","screen"].includes(family)?`${family}_game_${activeGame.key}`:"",suggestion=suggestedKey&&allItems.some(item=>item[0]===suggestedKey)?`<div class="ws-game-layout-suggestion"><span>🎮 PASSEND ZUM AKTIVEN GAME-THEME</span><strong>${esc(activeGame.label)}</strong><small>${esc(activeGame.desc)}</small><button type="button" data-widget-layout="${esc(suggestedKey)}">PASSENDES LAYOUT ANWENDEN</button></div>`:"";const body=Array.isArray(lib.categories)?`<div class="ws-layout-category-list">${lib.categories.map((cat,index)=>`<details class="ws-layout-category" data-layout-category="${esc(cat.key||"standard")}" ${index===0?"open":""}><summary><span>${esc(cat.label)}</span><small>${esc(cat.desc)} · ${cat.items.length}</small></summary>${renderItems(cat.items)}</details>`).join("")}</div>`:renderItems(lib.items||[]);return `<div class="ws-layout-library"><div class="ws-global-design-heading"><div><span>LAYOUT-VORLAGEN</span><strong>${esc(lib.label)}</strong></div><b>${allItems.length} Varianten</b></div><small>${esc(lib.desc)} Ein Layout verändert nur Aufbau und Proportionen; deine Farbwelt kannst du danach unabhängig wählen.</small>${suggestion}${body}</div>`}
function layoutElement(id){return (state.config?.elements||[]).find(e=>String(e.id)===String(id))||null}
function layoutBox(id,x,y,width,height,visible=true){const e=layoutElement(id);if(!e)return null;e.position={x:Math.round(x),y:Math.round(y)};e.size={width:Math.max(1,Math.round(width)),height:Math.max(1,Math.round(height))};e.visible=visible;return e}
function layoutText(id,{size,align,weight,color}={}){const e=layoutElement(id);if(!e)return null;e.visible=true;e.style=e.style||{};if(size!=null)e.style.fontSize=size;if(align)e.style.textAlign=align;if(weight)e.style.fontWeight=weight;if(color)e.style.color=color;return e}
function isLayoutDecoration(e){return String(e?.id||"").startsWith("ws_layout_")}
function clearLayoutDecor(){if(!state.config)return;state.config.elements=(state.config.elements||[]).filter(e=>!isLayoutDecoration(e))}
function addLayoutShape(id,name,x,y,width,height,color,z=30,{radius=0,glow=0}={}){if(!state.config)return null;const e={id:`ws_layout_${id}`,type:"shape",name,visible:true,locked:false,position:{x:Math.round(x),y:Math.round(y)},size:{width:Math.max(1,Math.round(width)),height:Math.max(1,Math.round(height))},rotation:0,opacity:1,zIndex:z,animation:{enabled:true,enter:"fade",change:"none",durationMs:400},data:{shape:"rect"},style:{backgroundColor:color,borderRadius:radius,borderWidth:0,borderColor:"transparent",borderStyle:"solid",gradientEnabled:false,gradientFrom:color,gradientTo:color,gradientAngle:90,shadowColor:"rgba(0,0,0,.35)",shadowBlur:0,shadowX:0,shadowY:0,glowColor:color,glowBlur:glow}};state.config.elements.push(e);return e}
function layoutColors(){const elements=state.config?.elements||[],first=elements.find(frameCapable),a=normalizeHex(first?.style?.borderColor,null)||normalizeHex(first?.style?.glowColor,null)||"#148cff",other=elements.find(e=>normalizeHex(e.style?.backgroundColor,null)&&normalizeHex(e.style?.backgroundColor,null)!==a),b=normalizeHex(other?.style?.backgroundColor,null)||"#20d4e6";return{accent:a,second:b,text:"#f4f8ff"}}
function surfaceForLayout(ids=["bg"]){for(const id of ids){const e=layoutElement(id);if(e)return e}return null}
function styleSurface(e,{radius=18,border=1,glow=7,background}={}){if(!e)return;frameDefaults(e);e.visible=true;e.style.borderRadius=radius;e.style.borderWidth=border;e.style.borderStyle="solid";e.style.glowBlur=glow;if(background)e.style.backgroundColor=background}
function applyCameraLayout(key){
 const main=layoutElement("camera_frame"),tl=layoutElement("corner_tl"),br=layoutElement("corner_br"),{accent,second}=layoutColors();if(!main)return;clearLayoutDecor();
 const setCanvas=(w,h)=>{state.config.canvas.width=Math.round(w);state.config.canvas.height=Math.round(h);main.position={x:5,y:5};main.size={width:Math.max(1,Math.round(w-10)),height:Math.max(1,Math.round(h-10))};return{w:Math.round(w),h:Math.round(h)}};
 let w=Number(state.config.canvas?.width||640),h=Number(state.config.canvas?.height||360);if(key==="camera_square"||key==="camera_circle"){({w,h}=setCanvas(520,520))}else if(key==="camera_portrait"){({w,h}=setCanvas(420,620))}else{({w,h}=setCanvas(w,h))}
 main.visible=true;main.opacity=1;frameDefaults(main);main.style.backgroundColor="transparent";main.style.borderColor=accent;main.style.glowColor=accent;main.style.shadowBlur=0;main.style.shadowX=0;main.style.shadowY=0;
 const thick=Math.max(4,Math.round(Math.min(w,h)*.012)),len=Math.max(48,Math.round(w*.18)),hideBase=()=>{if(tl)tl.visible=false;if(br)br.visible=false},showBase=()=>{if(tl){tl.visible=true;tl.style.backgroundColor=accent;tl.style.glowColor=accent}if(br){br.visible=true;br.style.backgroundColor=second;br.style.glowColor=second}};showBase();
 if(key==="camera_rect"){Object.assign(main.style,{borderWidth:3,borderStyle:"solid",borderRadius:4,glowBlur:3});layoutBox("corner_tl",18,16,len,3);layoutBox("corner_br",w-len-18,h-19,len,3)}
 if(key==="camera_soft"){Object.assign(main.style,{borderWidth:3,borderStyle:"solid",borderRadius:Math.max(28,Math.round(Math.min(w,h)*.09)),glowBlur:10});layoutBox("corner_tl",20,18,len,thick);layoutBox("corner_br",w-len-20,h-thick-18,len,thick)}
 if(key==="camera_square"){Object.assign(main.style,{borderWidth:4,borderStyle:"solid",borderRadius:24,glowBlur:9});layoutBox("corner_tl",24,22,Math.round(w*.24),5);layoutBox("corner_br",w-Math.round(w*.24)-24,h-27,Math.round(w*.24),5)}
 if(key==="camera_portrait"){Object.assign(main.style,{borderWidth:4,borderStyle:"solid",borderRadius:30,glowBlur:10});layoutBox("corner_tl",22,20,Math.round(w*.38),5);layoutBox("corner_br",w-Math.round(w*.38)-22,h-25,Math.round(w*.38),5);addLayoutShape("portrait_left","Portrait Akzent",16,Math.round(h*.24),5,Math.round(h*.19),accent,31,{radius:999,glow:9});addLayoutShape("portrait_right","Portrait Akzent",w-21,Math.round(h*.57),5,Math.round(h*.19),second,31,{radius:999,glow:9})}
 if(key==="camera_circle"){hideBase();const inset=14;main.position={x:inset,y:inset};main.size={width:w-inset*2,height:h-inset*2};Object.assign(main.style,{borderWidth:7,borderStyle:"solid",borderRadius:999,glowBlur:18});addLayoutShape("circle_tick_top","Circle Akzent",Math.round(w*.39),8,Math.round(w*.22),5,second,32,{radius:999,glow:12});addLayoutShape("circle_tick_bottom","Circle Akzent",Math.round(w*.39),h-13,Math.round(w*.22),5,accent,32,{radius:999,glow:12})}
 if(key==="camera_cut"){hideBase();main.opacity=.12;Object.assign(main.style,{borderWidth:1,borderStyle:"solid",borderRadius:2,glowBlur:0});const c=Math.round(Math.min(w,h)*.18),t=Math.max(6,thick),d=Math.max(28,Math.round(c*.45));[[18,18,c,t,accent],[18,18,t,c,accent],[w-c-18,18,c,t,second],[w-t-18,18,t,c,second],[18,h-t-18,c,t,second],[18,h-c-18,t,c,second],[w-c-18,h-t-18,c,t,accent],[w-t-18,h-c-18,t,c,accent]].forEach((v,i)=>addLayoutShape(`cut_${i}`,"Corner Cut",...v,32,{radius:2,glow:7}));[[c-1,22,d,t,accent,45],[w-c-d+1,22,d,t,second,-45],[c-1,h-t-22,d,t,second,-45],[w-c-d+1,h-t-22,d,t,accent,45]].forEach((v,i)=>{const e=addLayoutShape(`cut_diag_${i}`,"Diagonal Cut",v[0],v[1],v[2],v[3],v[4],33,{radius:2,glow:7});if(e)e.rotation=v[5]})}
 if(key==="camera_corners"){Object.assign(main.style,{borderWidth:1,borderStyle:"solid",borderRadius:8,glowBlur:0});main.opacity=.18;hideBase();const c=Math.max(44,Math.round(Math.min(w,h)*.16)),t=Math.max(5,thick);[[12,12,c,t,accent],[12,12,t,c,accent],[w-c-12,12,c,t,second],[w-t-12,12,t,c,second],[12,h-t-12,c,t,second],[12,h-c-12,t,c,second],[w-c-12,h-t-12,c,t,accent],[w-t-12,h-c-12,t,c,accent]].forEach((v,i)=>addLayoutShape(`corner_${i}`,"Corner Akzent",...v,32,{radius:3,glow:9}))}
 if(key==="camera_tech"){Object.assign(main.style,{borderWidth:5,borderStyle:"double",borderRadius:8,glowBlur:15});layoutBox("corner_tl",18,16,Math.round(w*.30),Math.max(5,thick));layoutBox("corner_br",Math.round(w*.58),h-Math.max(5,thick)-16,Math.round(w*.36),Math.max(5,thick));addLayoutShape("tech_left","Tech Akzent",18,34,Math.max(5,thick),Math.round(h*.18),accent,31,{radius:3,glow:8});addLayoutShape("tech_right","Tech Akzent",w-Math.max(5,thick)-18,h-Math.round(h*.22)-34,Math.max(5,thick),Math.round(h*.22),second,31,{radius:3,glow:8})}
 if(key==="camera_hud"){hideBase();Object.assign(main.style,{borderWidth:2,borderStyle:"dashed",borderRadius:6,glowBlur:13});const t=Math.max(5,thick),seg=Math.round(w*.18);addLayoutShape("hud_top_a","HUD Segment",26,18,seg,t,accent,32,{radius:2,glow:10});addLayoutShape("hud_top_b","HUD Segment",w-seg-26,18,seg,t,second,32,{radius:2,glow:10});addLayoutShape("hud_bottom","HUD Segment",Math.round(w*.35),h-t-18,Math.round(w*.30),t,accent,32,{radius:2,glow:10});addLayoutShape("hud_left","HUD Rail",18,Math.round(h*.36),t,Math.round(h*.28),second,32,{radius:2,glow:8})}
 if(key==="camera_split"){Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:22,glowBlur:6});hideBase();addLayoutShape("split_left","Linker Akzent",7,Math.round(h*.15),Math.max(6,thick),Math.round(h*.70),accent,31,{radius:999,glow:12});addLayoutShape("split_right","Rechter Akzent",w-Math.max(6,thick)-7,Math.round(h*.15),Math.max(6,thick),Math.round(h*.70),second,31,{radius:999,glow:12})}
 if(key==="camera_neon"){hideBase();Object.assign(main.style,{borderWidth:4,borderStyle:"solid",borderRadius:32,glowBlur:34});addLayoutShape("neon_top","Neon Akzent",Math.round(w*.31),7,Math.round(w*.38),3,second,31,{radius:999,glow:24});addLayoutShape("neon_bottom","Neon Akzent",Math.round(w*.38),h-10,Math.round(w*.24),3,accent,31,{radius:999,glow:24})}
 if(key==="camera_cyber"){hideBase();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:5,glowBlur:10});const rail=Math.max(5,thick);addLayoutShape("cyber_left_a","Cyber Rail",12,Math.round(h*.10),rail,Math.round(h*.32),accent,32,{radius:2,glow:14});addLayoutShape("cyber_left_b","Cyber Rail",20,Math.round(h*.48),3,Math.round(h*.30),second,32,{radius:2,glow:10});addLayoutShape("cyber_right_a","Cyber Rail",w-rail-12,Math.round(h*.58),rail,Math.round(h*.32),second,32,{radius:2,glow:14});addLayoutShape("cyber_right_b","Cyber Rail",w-23,Math.round(h*.22),3,Math.round(h*.30),accent,32,{radius:2,glow:10})}
 if(key==="camera_arcade"){hideBase();Object.assign(main.style,{borderWidth:4,borderStyle:"solid",borderRadius:14,glowBlur:12});const bar=Math.round(w*.20);addLayoutShape("arcade_top","Arcade Bar",24,14,bar,7,accent,32,{radius:999,glow:13});addLayoutShape("arcade_top2","Arcade Bar",24+bar+8,14,Math.round(bar*.45),7,second,32,{radius:999,glow:13});addLayoutShape("arcade_bottom","Arcade Bar",w-bar-24,h-21,bar,7,second,32,{radius:999,glow:13})}
 if(key==="camera_minimal"){Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:10,glowBlur:0});layoutBox("corner_tl",16,14,Math.round(w*.12),3);layoutBox("corner_br",w-Math.round(w*.12)-16,h-17,Math.round(w*.12),3);if(tl)tl.style.glowBlur=0;if(br)br.style.glowBlur=0}
 if(key==="camera_nordic"){hideBase();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:7,glowBlur:8});const c=Math.max(52,Math.round(Math.min(w,h)*.17)),t=Math.max(5,thick);[[18,18,c,t,accent],[18,18,t,c,accent],[w-c-18,h-t-18,c,t,second],[w-t-18,h-c-18,t,c,second]].forEach((v,i)=>addLayoutShape(`nordic_${i}`,"Nordic Rune",...v,32,{radius:1,glow:9}));[[-34,34],[34,-34]].forEach((_,i)=>{const e=addLayoutShape(`nordic_slash_${i}`,"Rune Slash",i?w-78:40,i?h-29:20,46,4,i?second:accent,33,{radius:2,glow:9});if(e)e.rotation=i?-45:45})}
 if(key==="camera_halloween"){hideBase();main.opacity=.16;Object.assign(main.style,{borderWidth:1,borderStyle:"dashed",borderRadius:16,glowBlur:10});const t=Math.max(5,thick);for(let i=0;i<5;i++){const e=addLayoutShape(`spike_top_${i}`,"Spooky Spike",24+i*Math.round((w-80)/5),17,Math.round(w*.08),t,i%2?second:accent,32,{radius:1,glow:12});if(e)e.rotation=i%2?8:-8}for(let i=0;i<4;i++){const e=addLayoutShape(`spike_bottom_${i}`,"Spooky Spike",40+i*Math.round((w-100)/4),h-22,Math.round(w*.09),t,i%2?accent:second,32,{radius:1,glow:12});if(e)e.rotation=i%2?-7:7}}
 if(key==="camera_christmas"){hideBase();Object.assign(main.style,{borderWidth:3,borderStyle:"solid",borderRadius:22,glowBlur:9});const t=Math.max(7,thick);addLayoutShape("xmas_top_a","Festive Band",18,16,Math.round(w*.22),t,accent,32,{radius:999,glow:9});addLayoutShape("xmas_top_b","Festive Band",18+Math.round(w*.22)+7,16,Math.round(w*.10),t,second,32,{radius:999,glow:9});addLayoutShape("xmas_bottom_a","Festive Band",w-Math.round(w*.28)-18,h-t-16,Math.round(w*.18),t,second,32,{radius:999,glow:9});addLayoutShape("xmas_bottom_b","Festive Band",w-Math.round(w*.09)-18,h-t-16,Math.round(w*.09),t,accent,32,{radius:999,glow:9})}
 if(key==="camera_winter"){hideBase();Object.assign(main.style,{borderWidth:2,borderStyle:"double",borderRadius:28,glowBlur:16});addLayoutShape("frost_top","Frost Line",Math.round(w*.18),11,Math.round(w*.64),3,second,32,{radius:999,glow:17});addLayoutShape("frost_bottom","Frost Line",Math.round(w*.28),h-14,Math.round(w*.44),3,accent,32,{radius:999,glow:17})}
 if(key==="camera_party"){hideBase();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:14,glowBlur:18});[[24,16,Math.round(w*.25),4,accent,-4],[Math.round(w*.62),18,Math.round(w*.25),4,second,5],[18,Math.round(h*.78),Math.round(w*.22),4,second,5],[Math.round(w*.66),Math.round(h*.80),Math.round(w*.24),4,accent,-5]].forEach((v,i)=>{const e=addLayoutShape(`party_${i}`,"Laser Akzent",v[0],v[1],v[2],v[3],v[4],32,{radius:999,glow:22});if(e)e.rotation=v[5]})}
}
function applySceneLayout(key){
 const w=Number(state.config.canvas?.width||1280),h=Number(state.config.canvas?.height||720),main=layoutElement("scene_frame"),top=layoutElement("scene_top"),bottom=layoutElement("scene_bottom"),brand=layoutElement("brand"),{accent,second}=layoutColors();if(!main)return;clearLayoutDecor();main.opacity=1;main.visible=true;frameDefaults(main);Object.assign(main.position,{x:7,y:7});Object.assign(main.size,{width:w-14,height:h-14});main.style.backgroundColor="transparent";main.style.borderColor=accent;main.style.glowColor=accent;const hideBars=()=>{if(top)top.visible=false;if(bottom)bottom.visible=false},showBars=()=>{if(top){top.visible=true;top.style.backgroundColor=accent}if(bottom){bottom.visible=true;bottom.style.backgroundColor=second}};showBars();if(brand)brand.visible=true;
 if(key==="scene_clean"){Object.assign(main.style,{borderWidth:5,borderStyle:"solid",borderRadius:22,glowBlur:6});layoutBox("scene_top",32,28,Math.round(w*.16),5);layoutBox("scene_bottom",w-Math.round(w*.16)-32,h-33,Math.round(w*.16),5)}
 if(key==="scene_corners"){Object.assign(main.style,{borderWidth:1,borderStyle:"solid",borderRadius:8,glowBlur:0});main.opacity=.12;hideBars();const c=Math.max(70,Math.round(Math.min(w,h)*.12)),t=7;[[22,22,c,t,accent],[22,22,t,c,accent],[w-c-22,22,c,t,second],[w-t-22,22,t,c,second],[22,h-t-22,c,t,second],[22,h-c-22,t,c,second],[w-c-22,h-t-22,c,t,accent],[w-t-22,h-c-22,t,c,accent]].forEach((v,i)=>addLayoutShape(`scene_corner_${i}`,"Szenen Ecke",...v,28,{radius:2,glow:8}))}
 if(key==="scene_hud"){Object.assign(main.style,{borderWidth:4,borderStyle:"dashed",borderRadius:5,glowBlur:18});layoutBox("scene_top",36,30,Math.round(w*.28),6);layoutBox("scene_bottom",w-Math.round(w*.34)-36,h-36,Math.round(w*.34),6);if(brand)layoutBox("brand",52,42,300,34);addLayoutShape("scene_hud_left","HUD Rail",24,Math.round(h*.34),6,Math.round(h*.18),second,29,{radius:2,glow:10})}
 if(key==="scene_cinema"){Object.assign(main.style,{borderWidth:3,borderStyle:"solid",borderRadius:4,glowBlur:3});layoutBox("scene_top",Math.round(w*.12),24,Math.round(w*.76),8);layoutBox("scene_bottom",Math.round(w*.12),h-32,Math.round(w*.76),8);if(brand){layoutBox("brand",Math.round(w*.5)-155,46,310,34);layoutText("brand",{align:"center"})}}
 if(key==="scene_broadcast"){hideBars();Object.assign(main.style,{borderWidth:3,borderStyle:"solid",borderRadius:10,glowBlur:7});const t=7;addLayoutShape("broadcast_top","Broadcast Top",30,22,Math.round(w*.34),t,accent,29,{radius:3,glow:8});addLayoutShape("broadcast_top2","Broadcast Top",Math.round(w*.70),22,Math.round(w*.18),t,second,29,{radius:3,glow:8});addLayoutShape("broadcast_bottom","Broadcast Bottom",Math.round(w*.54),h-29,Math.round(w*.36),t,accent,29,{radius:3,glow:8});if(brand)layoutBox("brand",48,42,260,32)}
 if(key==="scene_split"){hideBars();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:14,glowBlur:5});addLayoutShape("scene_split_left","Split Edge",10,Math.round(h*.18),8,Math.round(h*.52),accent,29,{radius:999,glow:12});addLayoutShape("scene_split_right","Split Edge",w-18,Math.round(h*.35),8,Math.round(h*.46),second,29,{radius:999,glow:12})}
 if(key==="scene_minimal"){Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:8,glowBlur:0});hideBars();if(brand){layoutBox("brand",42,32,260,30);brand.style.glowBlur=0}}
 if(key==="scene_cyber"){hideBars();Object.assign(main.style,{borderWidth:2,borderStyle:"dashed",borderRadius:4,glowBlur:12});const t=6;[[28,22,Math.round(w*.22),t,accent],[Math.round(w*.62),22,Math.round(w*.26),t,second],[28,h-28,Math.round(w*.30),t,second],[Math.round(w*.70),h-28,Math.round(w*.18),t,accent]].forEach((v,i)=>addLayoutShape(`scene_cyber_${i}`,"Cyber Segment",...v,29,{radius:2,glow:13}));addLayoutShape("scene_cyber_l","Cyber Rail",22,Math.round(h*.27),t,Math.round(h*.22),accent,29,{radius:2,glow:10});addLayoutShape("scene_cyber_r","Cyber Rail",w-t-22,Math.round(h*.54),t,Math.round(h*.20),second,29,{radius:2,glow:10})}
 if(key==="scene_arcade"){hideBars();Object.assign(main.style,{borderWidth:5,borderStyle:"solid",borderRadius:14,glowBlur:11});const t=9;addLayoutShape("scene_arcade_a","Arcade Bar",28,20,Math.round(w*.18),t,accent,29,{radius:999,glow:12});addLayoutShape("scene_arcade_b","Arcade Bar",28+Math.round(w*.18)+10,20,Math.round(w*.08),t,second,29,{radius:999,glow:12});addLayoutShape("scene_arcade_c","Arcade Bar",w-Math.round(w*.24)-28,h-29,Math.round(w*.24),t,second,29,{radius:999,glow:12})}
 if(key==="scene_racing"){hideBars();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:6,glowBlur:8});[[40,24,Math.round(w*.23),6,accent,-4],[Math.round(w*.70),24,Math.round(w*.20),6,second,4],[34,h-32,Math.round(w*.28),6,second,4],[Math.round(w*.65),h-32,Math.round(w*.24),6,accent,-4]].forEach((v,i)=>{const e=addLayoutShape(`scene_racing_${i}`,"Racing Akzent",v[0],v[1],v[2],v[3],v[4],29,{radius:2,glow:11});if(e)e.rotation=v[5]})}
 if(key==="scene_nordic"){hideBars();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:7,glowBlur:7});const c=Math.round(Math.min(w,h)*.11),t=7;[[24,24,c,t,accent],[24,24,t,c,accent],[w-c-24,h-t-24,c,t,second],[w-t-24,h-c-24,t,c,second]].forEach((v,i)=>addLayoutShape(`scene_nordic_${i}`,"Nordic Ecke",...v,29,{radius:1,glow:9}));const a=addLayoutShape("scene_nordic_slash","Rune Slash",Math.round(w*.22),22,54,5,second,30,{radius:2,glow:10});if(a)a.rotation=45;const b=addLayoutShape("scene_nordic_slash2","Rune Slash",Math.round(w*.74),h-28,54,5,accent,30,{radius:2,glow:10});if(b)b.rotation=-45}
 if(key==="scene_halloween"){hideBars();main.opacity=.16;Object.assign(main.style,{borderWidth:1,borderStyle:"dashed",borderRadius:13,glowBlur:10});for(let i=0;i<7;i++){const e=addLayoutShape(`scene_spook_t_${i}`,"Spooky Edge",28+i*Math.round((w-90)/7),22,Math.round(w*.055),6,i%2?second:accent,29,{radius:1,glow:12});if(e)e.rotation=i%2?7:-7}for(let i=0;i<6;i++){const e=addLayoutShape(`scene_spook_b_${i}`,"Spooky Edge",45+i*Math.round((w-120)/6),h-28,Math.round(w*.06),6,i%2?accent:second,29,{radius:1,glow:12});if(e)e.rotation=i%2?-7:7}}
 if(key==="scene_christmas"){hideBars();Object.assign(main.style,{borderWidth:3,borderStyle:"solid",borderRadius:20,glowBlur:9});const t=9;addLayoutShape("scene_xmas_a","Festive Band",28,22,Math.round(w*.22),t,accent,29,{radius:999,glow:10});addLayoutShape("scene_xmas_b","Festive Band",28+Math.round(w*.22)+9,22,Math.round(w*.09),t,second,29,{radius:999,glow:10});addLayoutShape("scene_xmas_c","Festive Band",w-Math.round(w*.30)-28,h-31,Math.round(w*.19),t,second,29,{radius:999,glow:10});addLayoutShape("scene_xmas_d","Festive Band",w-Math.round(w*.09)-28,h-31,Math.round(w*.09),t,accent,29,{radius:999,glow:10})}
 if(key==="scene_winter"){hideBars();Object.assign(main.style,{borderWidth:3,borderStyle:"double",borderRadius:24,glowBlur:16});addLayoutShape("scene_frost_top","Frost Line",Math.round(w*.16),16,Math.round(w*.68),3,second,29,{radius:999,glow:17});addLayoutShape("scene_frost_bottom","Frost Line",Math.round(w*.27),h-19,Math.round(w*.46),3,accent,29,{radius:999,glow:17})}
 if(key==="scene_party"){hideBars();Object.assign(main.style,{borderWidth:2,borderStyle:"solid",borderRadius:12,glowBlur:15});[[35,20,Math.round(w*.22),5,accent,-3],[Math.round(w*.68),22,Math.round(w*.22),5,second,4],[28,h-28,Math.round(w*.24),5,second,4],[Math.round(w*.66),h-30,Math.round(w*.24),5,accent,-4]].forEach((v,i)=>{const e=addLayoutShape(`scene_party_${i}`,"Laser Edge",v[0],v[1],v[2],v[3],v[4],29,{radius:999,glow:20});if(e)e.rotation=v[5]})}
}
function applyLowerLayout(key){const plate=layoutElement("plate"),accentEl=layoutElement("accent");if(!plate)return;clearLayoutDecor();const {accent}=layoutColors();if(accentEl){accentEl.visible=true;accentEl.style.backgroundColor=accent}plate.visible=true;plate.opacity=1;const set=(w,h)=>{state.config.canvas.width=w;state.config.canvas.height=h;layoutBox("plate",4,8,w-8,h-16)};
 if(key==="lower_classic"){set(720,138);styleSurface(plate,{radius:22,border:2,glow:8});layoutBox("accent",16,20,7,98);layoutBox("name",38,27,648,35);layoutText("name",{size:24,align:"left",weight:900});layoutBox("info",38,68,648,24);layoutText("info",{size:11,align:"left"})}
 if(key==="lower_compact"){set(540,94);styleSurface(plate,{radius:18,border:1,glow:5});layoutBox("accent",15,18,5,58);layoutBox("name",32,20,480,28);layoutText("name",{size:19,align:"left"});layoutBox("info",32,51,480,18);layoutText("info",{size:9,align:"left"})}
 if(key==="lower_center"){set(620,118);styleSurface(plate,{radius:28,border:2,glow:9});layoutBox("accent",186,15,248,5);layoutBox("name",28,30,564,32);layoutText("name",{size:23,align:"center"});layoutBox("info",28,66,564,20);layoutText("info",{size:10,align:"center"})}
 if(key==="lower_tag"){set(580,116);styleSurface(plate,{radius:12,border:2,glow:6});layoutBox("accent",10,10,12,96);layoutBox("name",44,25,510,32);layoutText("name",{size:22,align:"left"});layoutBox("info",44,62,510,20);layoutText("info",{size:10,align:"left"})}
 if(key==="lower_minimal"){set(640,92);styleSurface(plate,{radius:0,border:0,glow:0});plate.opacity=0;layoutBox("accent",18,77,604,3);layoutBox("name",18,18,604,30);layoutText("name",{size:22,align:"left"});layoutBox("info",18,50,604,18);layoutText("info",{size:9,align:"left"})}}
function applyScreenLayout(key){const frame=layoutElement("screen_frame");clearLayoutDecor();state.config.canvas.width=1280;state.config.canvas.height=720;if(frame){frame.visible=true;frame.opacity=1}
 if(key==="screen_center"){layoutBox("screen_brand",70,82,1140,34);layoutText("screen_brand",{align:"center",size:18});layoutBox("screen_title",86,280,1108,70);layoutText("screen_title",{align:"center",size:42});layoutBox("screen_line",435,375,410,5);layoutBox("screen_sub",90,410,1100,36);layoutText("screen_sub",{align:"center",size:14});if(frame)styleSurface(frame,{radius:30,border:4,glow:9})}
 if(key==="screen_poster"){layoutBox("screen_brand",88,72,340,32);layoutText("screen_brand",{align:"left",size:16});layoutBox("screen_title",88,230,920,120);layoutText("screen_title",{align:"left",size:58});layoutBox("screen_line",88,382,520,6);layoutBox("screen_sub",88,414,920,34);layoutText("screen_sub",{align:"left",size:14});if(frame)styleSurface(frame,{radius:18,border:5,glow:12})}
 if(key==="screen_top"){layoutBox("screen_brand",70,72,1140,34);layoutText("screen_brand",{align:"center",size:18});layoutBox("screen_title",120,250,1040,84);layoutText("screen_title",{align:"center",size:48});layoutBox("screen_line",290,354,700,4);layoutBox("screen_sub",120,390,1040,40);layoutText("screen_sub",{align:"center",size:15});if(frame)styleSurface(frame,{radius:8,border:3,glow:5})}
 if(key==="screen_minimal"){layoutBox("screen_brand",90,100,1100,30);layoutText("screen_brand",{align:"center",size:14});layoutBox("screen_title",100,295,1080,68);layoutText("screen_title",{align:"center",size:38});layoutBox("screen_line",515,386,250,3);layoutBox("screen_sub",100,414,1080,30);layoutText("screen_sub",{align:"center",size:12});if(frame)styleSurface(frame,{radius:6,border:2,glow:0})}}
function ensureLayoutSurface(){let e=surfaceForLayout(["bg"]);if(e)return e;const {accent}=layoutColors();return addLayoutShape("surface","Layout Hintergrund",3,3,Math.max(1,Number(state.config.canvas.width||600)-6),Math.max(1,Number(state.config.canvas.height||120)-6),"rgba(6,17,31,.92)",0,{radius:20,glow:5})}
function applyAlertLayout(key){clearLayoutDecor();const {accent}=layoutColors();let bg=surfaceForLayout(["bg"]);const setCanvas=(w,h)=>{state.config.canvas.width=w;state.config.canvas.height=h;if(!bg)bg=ensureLayoutSurface();layoutBox(bg.id,3,3,w-6,h-6);bg.style.borderColor=accent;bg.style.glowColor=accent};const avatar=layoutElement("event_avatar");if(avatar)avatar.visible=true;
 if(key==="alert_card"){setCanvas(620,158);styleSurface(bg,{radius:22,border:1,glow:8});layoutBox("event_avatar",18,24,88,88);layoutBox("event_source",126,20,470,16);layoutText("event_source",{size:8,align:"left"});layoutBox("event_actor",126,44,470,36);layoutText("event_actor",{size:21,align:"left"});layoutBox("event_sub",126,91,470,20);layoutText("event_sub",{size:8,align:"left"})}
 if(key==="alert_banner"){setCanvas(760,104);styleSurface(bg,{radius:18,border:1,glow:6});layoutBox("event_avatar",16,16,72,72);layoutBox("event_source",108,14,626,15);layoutText("event_source",{size:8,align:"left"});layoutBox("event_actor",108,34,626,30);layoutText("event_actor",{size:19,align:"left"});layoutBox("event_sub",108,69,626,18);layoutText("event_sub",{size:8,align:"left"})}
 if(key==="alert_center"){setCanvas(520,220);styleSurface(bg,{radius:30,border:2,glow:12});layoutBox("event_avatar",210,18,100,100);layoutBox("event_source",30,124,460,16);layoutText("event_source",{size:8,align:"center"});layoutBox("event_actor",30,144,460,34);layoutText("event_actor",{size:21,align:"center"});layoutBox("event_sub",30,184,460,18);layoutText("event_sub",{size:8,align:"center"})}
 if(key==="alert_text"){setCanvas(620,104);styleSurface(bg,{radius:18,border:1,glow:5});if(avatar)avatar.visible=false;layoutBox("event_source",24,15,572,15);layoutText("event_source",{size:8,align:"center"});layoutBox("event_actor",24,35,572,30);layoutText("event_actor",{size:20,align:"center"});layoutBox("event_sub",24,71,572,17);layoutText("event_sub",{size:8,align:"center"})}
 if(key==="alert_compact"){setCanvas(440,96);styleSurface(bg,{radius:17,border:1,glow:5});layoutBox("event_avatar",14,15,64,64);layoutBox("event_source",94,12,326,14);layoutText("event_source",{size:7,align:"left"});layoutBox("event_actor",94,30,326,28);layoutText("event_actor",{size:15,align:"left"});layoutBox("event_sub",94,63,326,15);layoutText("event_sub",{size:7,align:"left"})}}
function applyGoalAlertLayout(key){clearLayoutDecor();let bg=surfaceForLayout(["bg"]),{accent}=layoutColors();const setCanvas=(w,h)=>{state.config.canvas.width=w;state.config.canvas.height=h;if(!bg)bg=ensureLayoutSurface();layoutBox(bg.id,3,3,w-6,h-6);bg.style.borderColor=accent;bg.style.glowColor=accent};
 if(key==="goalalert_celebrate"){setCanvas(640,166);styleSurface(bg,{radius:24,border:2,glow:12});layoutBox("badge",28,22,584,20);layoutText("badge",{size:10,align:"center"});layoutBox("headline",28,50,584,42);layoutText("headline",{size:30,align:"center"});layoutBox("counter",28,98,584,28);layoutText("counter",{size:18,align:"center"});layoutBox("message",28,130,584,18);layoutText("message",{size:9,align:"center"})}
 if(key==="goalalert_banner"){setCanvas(780,112);styleSurface(bg,{radius:18,border:2,glow:8});layoutBox("badge",22,18,180,18);layoutText("badge",{size:8,align:"left"});layoutBox("headline",22,42,300,36);layoutText("headline",{size:27,align:"left"});layoutBox("counter",330,30,220,36);layoutText("counter",{size:22,align:"center"});layoutBox("message",556,34,200,30);layoutText("message",{size:9,align:"right"})}
 if(key==="goalalert_number"){setCanvas(520,210);styleSurface(bg,{radius:28,border:2,glow:10});layoutBox("badge",24,22,472,18);layoutText("badge",{size:9,align:"center"});layoutBox("counter",24,53,472,58);layoutText("counter",{size:34,align:"center"});layoutBox("headline",24,119,472,36);layoutText("headline",{size:24,align:"center"});layoutBox("message",24,165,472,22);layoutText("message",{size:9,align:"center"})}
 if(key==="goalalert_minimal"){setCanvas(620,96);styleSurface(bg,{radius:14,border:1,glow:0});layoutBox("badge",20,14,180,16);layoutText("badge",{size:8,align:"left"});layoutBox("headline",20,34,220,30);layoutText("headline",{size:22,align:"left"});layoutBox("counter",250,29,170,32);layoutText("counter",{size:18,align:"center"});layoutBox("message",430,31,170,28);layoutText("message",{size:8,align:"right"})}}
function applyGoalLayout(key){clearLayoutDecor();let bg=surfaceForLayout(["bg"]),avatar=layoutElement("avatar"),source=layoutElement("source"),percent=layoutElement("percent"),{accent}=layoutColors();const setCanvas=(w,h)=>{state.config.canvas.width=w;state.config.canvas.height=h;if(bg)layoutBox(bg.id,3,3,w-6,h-6);else bg=ensureLayoutSurface();if(bg){bg.style.borderColor=accent;bg.style.glowColor=accent}};if(avatar)avatar.visible=true;if(source)source.visible=true;if(percent)percent.visible=false;
 if(key==="goal_balanced"){setCanvas(620,132);styleSurface(bg,{radius:22,border:1,glow:6});layoutBox("avatar",18,18,90,90);layoutBox("source",126,17,300,16);layoutText("source",{size:8,align:"left"});layoutBox("title",126,35,220,28);layoutText("title",{size:19,align:"left"});layoutBox("counter",350,35,244,29);layoutText("counter",{size:19,align:"right"});layoutBox("progress",126,78,468,12);layoutBox("sub",126,98,468,16);layoutText("sub",{size:9,align:"right"})}
 if(key==="goal_bar"){setCanvas(760,104);styleSurface(bg,{radius:18,border:1,glow:5});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",24,16,330,26);layoutText("title",{size:17,align:"left"});layoutBox("counter",420,14,316,30);layoutText("counter",{size:20,align:"right"});layoutBox("progress",24,58,712,12);layoutBox("sub",24,76,712,15);layoutText("sub",{size:8,align:"right"})}
 if(key==="goal_focus"){setCanvas(520,170);styleSurface(bg,{radius:26,border:2,glow:8});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",26,20,468,24);layoutText("title",{size:14,align:"center"});layoutBox("counter",26,48,468,50);layoutText("counter",{size:32,align:"center"});layoutBox("progress",46,112,428,12);layoutBox("sub",26,136,468,16);layoutText("sub",{size:8,align:"center"})}
 if(key==="goal_compact"){setCanvas(430,92);styleSurface(bg,{radius:18,border:1,glow:4});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",18,13,180,18);layoutText("title",{size:11,align:"left"});layoutBox("counter",205,12,207,22);layoutText("counter",{size:15,align:"right"});layoutBox("progress",18,49,394,9);layoutBox("sub",18,64,394,14);layoutText("sub",{size:7,align:"right"})}
 if(key==="goal_vertical"){setCanvas(340,220);styleSurface(bg,{radius:24,border:2,glow:7});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",24,24,292,24);layoutText("title",{size:15,align:"center"});layoutBox("counter",24,58,292,48);layoutText("counter",{size:29,align:"center"});layoutBox("progress",34,126,272,12);layoutBox("sub",24,151,292,30);layoutText("sub",{size:9,align:"center"})}
 if(key==="goal_split"){setCanvas(700,126);styleSurface(bg,{radius:18,border:2,glow:7});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",24,22,260,28);layoutText("title",{size:18,align:"left"});layoutBox("counter",390,18,286,38);layoutText("counter",{size:25,align:"right"});layoutBox("progress",24,69,652,13);layoutBox("sub",24,91,652,17);layoutText("sub",{size:8,align:"right"});addLayoutShape("goal_split_line","Goal Divider",350,18,3,40,accent,25,{radius:999,glow:9})}
 if(key==="goal_hud"){setCanvas(660,146);styleSurface(bg,{radius:8,border:2,glow:12});if(avatar)avatar.visible=false;layoutBox("source",24,17,210,16);layoutText("source",{size:7,align:"left"});layoutBox("title",24,38,280,26);layoutText("title",{size:16,align:"left"});layoutBox("counter",368,31,268,36);layoutText("counter",{size:24,align:"right"});layoutBox("progress",24,84,612,11);layoutBox("sub",24,105,612,16);layoutText("sub",{size:8,align:"right"});addLayoutShape("goal_hud_top","HUD Akzent",24,10,120,3,accent,25,{radius:2,glow:11});addLayoutShape("goal_hud_bottom","HUD Akzent",516,128,120,3,accent,25,{radius:2,glow:11})}
 if(key==="goal_sidebar"){setCanvas(260,360);styleSurface(bg,{radius:22,border:2,glow:6});if(avatar)avatar.visible=false;layoutBox("source",22,26,216,16);layoutText("source",{size:7,align:"center"});layoutBox("title",22,58,216,46);layoutText("title",{size:17,align:"center"});layoutBox("counter",22,126,216,64);layoutText("counter",{size:32,align:"center"});layoutBox("progress",34,222,192,14);layoutBox("sub",22,252,216,38);layoutText("sub",{size:9,align:"center"})}
 if(key==="goal_stage"){setCanvas(580,230);styleSurface(bg,{radius:30,border:3,glow:14});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",34,28,512,28);layoutText("title",{size:18,align:"center"});layoutBox("counter",34,68,512,70);layoutText("counter",{size:42,align:"center"});layoutBox("progress",70,158,440,14);layoutBox("sub",34,184,512,22);layoutText("sub",{size:10,align:"center"});addLayoutShape("goal_stage_left","Stage Accent",42,78,5,52,accent,25,{radius:999,glow:16});addLayoutShape("goal_stage_right","Stage Accent",533,78,5,52,accent,25,{radius:999,glow:16})}}
function applyCounterLayout(key){clearLayoutDecor();let bg=surfaceForLayout(["bg"]),avatar=layoutElement("avatar"),source=layoutElement("source"),{accent}=layoutColors();const setCanvas=(w,h)=>{state.config.canvas.width=w;state.config.canvas.height=h;if(bg)layoutBox(bg.id,3,3,w-6,h-6);else bg=ensureLayoutSurface();if(bg){bg.style.borderColor=accent;bg.style.glowColor=accent}};if(avatar)avatar.visible=true;if(source)source.visible=true;const sub=layoutElement("sub");if(sub)sub.visible=true;
 if(key==="counter_card"){setCanvas(620,112);styleSurface(bg,{radius:22,border:1,glow:6});layoutBox("avatar",18,18,72,72);layoutBox("source",126,17,300,16);layoutText("source",{size:8,align:"left"});layoutBox("title",126,35,220,28);layoutText("title",{size:18,align:"left"});layoutBox("counter",350,35,244,30);layoutText("counter",{size:22,align:"right"});layoutBox("sub",126,76,468,17);layoutText("sub",{size:8,align:"right"})}
 if(key==="counter_minimal"){setCanvas(460,72);styleSurface(bg,{radius:12,border:1,glow:0});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",16,18,200,28);layoutText("title",{size:14,align:"left"});layoutBox("counter",220,14,224,34);layoutText("counter",{size:23,align:"right"});if(sub)sub.visible=false}
 if(key==="counter_focus"){setCanvas(420,146);styleSurface(bg,{radius:26,border:2,glow:8});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",24,20,372,22);layoutText("title",{size:12,align:"center"});layoutBox("counter",24,48,372,54);layoutText("counter",{size:36,align:"center"});layoutBox("sub",24,110,372,18);layoutText("sub",{size:8,align:"center"})}
 if(key==="counter_pill"){setCanvas(500,78);styleSurface(bg,{radius:999,border:2,glow:8});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",28,19,190,28);layoutText("title",{size:13,align:"left"});layoutBox("counter",230,16,242,32);layoutText("counter",{size:23,align:"right"});if(sub)sub.visible=false}
 if(key==="counter_vertical"){setCanvas(300,176);styleSurface(bg,{radius:24,border:2,glow:7});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",20,24,260,24);layoutText("title",{size:13,align:"center"});layoutBox("counter",20,58,260,52);layoutText("counter",{size:34,align:"center"});layoutBox("sub",20,122,260,22);layoutText("sub",{size:8,align:"center"})}
 if(key==="counter_score"){setCanvas(520,128);styleSurface(bg,{radius:12,border:3,glow:10});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",22,18,210,24);layoutText("title",{size:15,align:"left"});layoutBox("counter",286,14,212,52);layoutText("counter",{size:38,align:"right"});layoutBox("sub",22,82,476,20);layoutText("sub",{size:8,align:"right"});addLayoutShape("counter_score_line","Score Line",22,61,476,4,accent,25,{radius:999,glow:11})}
 if(key==="counter_hud"){setCanvas(500,116);styleSurface(bg,{radius:6,border:2,glow:12});if(avatar)avatar.visible=false;layoutBox("source",20,14,180,14);layoutText("source",{size:7,align:"left"});layoutBox("title",20,35,230,24);layoutText("title",{size:14,align:"left"});layoutBox("counter",300,25,180,42);layoutText("counter",{size:31,align:"right"});layoutBox("sub",20,78,460,16);layoutText("sub",{size:7,align:"right"});addLayoutShape("counter_hud_a","HUD Akzent",20,8,92,3,accent,25,{radius:2,glow:10});addLayoutShape("counter_hud_b","HUD Akzent",388,101,92,3,accent,25,{radius:2,glow:10})}
 if(key==="counter_badge"){setCanvas(220,120);styleSurface(bg,{radius:28,border:2,glow:9});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",16,18,188,20);layoutText("title",{size:11,align:"center"});layoutBox("counter",16,43,188,48);layoutText("counter",{size:32,align:"center"});if(sub)sub.visible=false}
 if(key==="counter_corner"){setCanvas(320,100);styleSurface(bg,{radius:8,border:2,glow:6});if(avatar)avatar.visible=false;if(source)source.visible=false;layoutBox("title",18,17,150,20);layoutText("title",{size:11,align:"left"});layoutBox("counter",176,12,126,40);layoutText("counter",{size:29,align:"right"});layoutBox("sub",18,61,284,17);layoutText("sub",{size:7,align:"right"});addLayoutShape("counter_corner_mark","Corner Mark",12,10,5,70,accent,25,{radius:999,glow:10})}}
function applyTimerLayout(key){clearLayoutDecor();let bg=surfaceForLayout(["bg"]),avatar=layoutElement("avatar"),source=layoutElement("source"),sub=layoutElement("sub"),{accent}=layoutColors();const setCanvas=(w,h)=>{state.config.canvas.width=w;state.config.canvas.height=h;if(bg)layoutBox(bg.id,3,3,w-6,h-6);else bg=ensureLayoutSurface();if(bg){bg.style.borderColor=accent;bg.style.glowColor=accent}};if(avatar)avatar.visible=false;if(source)source.visible=true;if(sub)sub.visible=true;
 if(key==="timer_clock"){setCanvas(480,152);styleSurface(bg,{radius:26,border:2,glow:8});layoutBox("source",24,18,432,16);layoutText("source",{size:7,align:"center"});layoutBox("title",24,40,432,22);layoutText("title",{size:12,align:"center"});layoutBox("counter",24,65,432,54);layoutText("counter",{size:38,align:"center"});layoutBox("sub",24,124,432,16);layoutText("sub",{size:7,align:"center"})}
 if(key==="timer_bar"){setCanvas(700,92);styleSurface(bg,{radius:16,border:1,glow:5});if(source)source.visible=false;layoutBox("title",22,19,250,24);layoutText("title",{size:14,align:"left"});layoutBox("counter",374,13,304,40);layoutText("counter",{size:30,align:"right"});layoutBox("sub",22,58,656,15);layoutText("sub",{size:7,align:"right"})}
 if(key==="timer_compact"){setCanvas(360,78);styleSurface(bg,{radius:14,border:1,glow:3});if(source)source.visible=false;if(sub)sub.visible=false;layoutBox("title",16,19,140,22);layoutText("title",{size:11,align:"left"});layoutBox("counter",164,14,180,34);layoutText("counter",{size:25,align:"right"})}
 if(key==="timer_focus"){setCanvas(520,190);styleSurface(bg,{radius:30,border:3,glow:13});if(source)source.visible=false;layoutBox("title",28,25,464,24);layoutText("title",{size:14,align:"center"});layoutBox("counter",28,55,464,78);layoutText("counter",{size:48,align:"center"});layoutBox("sub",28,146,464,20);layoutText("sub",{size:8,align:"center"})}
 if(key==="timer_hud"){setCanvas(560,132);styleSurface(bg,{radius:7,border:2,glow:13});layoutBox("source",22,14,180,15);layoutText("source",{size:7,align:"left"});layoutBox("title",22,38,210,22);layoutText("title",{size:13,align:"left"});layoutBox("counter",292,25,246,50);layoutText("counter",{size:36,align:"right"});layoutBox("sub",22,88,516,17);layoutText("sub",{size:7,align:"right"});addLayoutShape("timer_hud_top","Timer HUD",22,8,100,3,accent,25,{radius:2,glow:11});addLayoutShape("timer_hud_bottom","Timer HUD",438,116,100,3,accent,25,{radius:2,glow:11})}
 if(key==="timer_pill"){setCanvas(470,86);styleSurface(bg,{radius:999,border:2,glow:8});if(source)source.visible=false;if(sub)sub.visible=false;layoutBox("title",28,21,150,24);layoutText("title",{size:11,align:"left"});layoutBox("counter",190,16,252,36);layoutText("counter",{size:27,align:"right"})}
 if(key==="timer_vertical"){setCanvas(280,220);styleSurface(bg,{radius:24,border:2,glow:8});layoutBox("source",20,22,240,15);layoutText("source",{size:7,align:"center"});layoutBox("title",20,54,240,24);layoutText("title",{size:13,align:"center"});layoutBox("counter",20,88,240,60);layoutText("counter",{size:37,align:"center"});layoutBox("sub",20,166,240,22);layoutText("sub",{size:8,align:"center"})}
 if(key==="timer_corner"){setCanvas(300,108);styleSurface(bg,{radius:9,border:2,glow:6});if(source)source.visible=false;layoutBox("title",18,16,116,20);layoutText("title",{size:10,align:"left"});layoutBox("counter",138,12,144,37);layoutText("counter",{size:26,align:"right"});layoutBox("sub",18,66,264,16);layoutText("sub",{size:7,align:"right"});addLayoutShape("timer_corner_mark","Timer Mark",11,10,5,78,accent,25,{radius:999,glow:10})}}
function applyChatLayout(key){const chat=layoutElement("chat");if(!chat)return;clearLayoutDecor();chat.data=chat.data||{};const apply=(w,h,radius,padding,gap)=>{state.config.canvas.width=w;state.config.canvas.height=h;layoutBox("chat",4,4,w-8,h-8);chat.style=chat.style||{};chat.style.borderRadius=radius;chat.style.padding=padding;chat.style.gap=gap};if(key==="chat_balanced"){apply(560,340,22,16,10);chat.style.avatarSize=36;chat.style.fontSize=15;chat.data.maxMessages=6}if(key==="chat_wide"){apply(760,260,18,14,8);chat.style.avatarSize=32;chat.style.fontSize=14;chat.data.maxMessages=5}if(key==="chat_vertical"){apply(380,620,24,16,11);chat.style.avatarSize=38;chat.style.fontSize=15;chat.data.maxMessages=9}if(key==="chat_compact"){apply(430,240,16,11,6);chat.style.avatarSize=28;chat.style.fontSize=13;chat.data.maxMessages=5}if(key==="chat_sidebar"){apply(320,680,20,14,10);chat.style.avatarSize=34;chat.style.fontSize=15;chat.data.maxMessages=10}if(key==="chat_minimal"){apply(560,300,8,8,4);chat.style.avatarSize=24;chat.style.fontSize=14;chat.data.maxMessages=6}if(key==="chat_bubbles"){apply(600,390,26,18,14);chat.style.avatarSize=40;chat.style.fontSize=16;chat.data.maxMessages=6}}
function applyBrandLayout(key){const d=def(state.widget?.widget_type),kind=d.static_kind,{accent}=layoutColors();clearLayoutDecor();const surface=surfaceForLayout(kind==="social_bar"?["bar"]:kind==="header"?["header_bg"]:["sidebar_bg"]);if(!surface)return;const compact=key==="brand_compact",bold=key==="brand_bold",minimal=key==="brand_minimal";styleSurface(surface,{radius:minimal?6:kind==="social_bar"?999:bold?10:18,border:minimal?1:bold?4:1,glow:minimal?0:bold?16:5});if(kind==="social_bar"){const w=compact?620:bold?980:840,h=compact?70:bold?98:86;state.config.canvas.width=w;state.config.canvas.height=h;layoutBox("bar",4,8,w-8,h-16);layoutBox("brand",24,Math.round(h*.32),Math.round(w*.28),26);layoutText("brand",{size:bold?18:compact?14:16});layoutBox("social_one",Math.round(w*.35),Math.round(h*.35),Math.round(w*.18),22);layoutBox("social_two",Math.round(w*.57),Math.round(h*.35),Math.round(w*.18),22);layoutBox("cta",Math.round(w*.77),Math.round(h*.35),Math.round(w*.2)-22,22)}else if(kind==="header"){const w=compact?720:bold?1180:960,h=compact?76:bold?108:92;state.config.canvas.width=w;state.config.canvas.height=h;layoutBox("header_bg",4,7,w-8,h-14);layoutBox("header_title",24,Math.round(h*.28),Math.round(w*.44),28);layoutText("header_title",{size:bold?20:compact?14:17});layoutBox("header_info",Math.round(w*.48),Math.round(h*.31),Math.round(w*.48),22)}else{const w=compact?250:bold?350:320,h=compact?600:bold?880:820;state.config.canvas.width=w;state.config.canvas.height=h;layoutBox("sidebar_bg",8,8,w-16,h-16);layoutBox("sidebar_brand",28,32,w-56,34);layoutText("sidebar_brand",{size:bold?23:compact?17:20});layoutBox("sidebar_line",28,82,w-56,bold?6:4);const line=layoutElement("sidebar_line");if(line)line.style.backgroundColor=accent;layoutBox("sidebar_title",28,112,w-56,24);layoutBox("sidebar_body",28,154,w-56,Math.min(220,h-190))}}
function applyGameLayoutDecor(groupKey,family){const group=gameThemeGroupByKey(groupKey);if(!group||!state.config)return;const {accent,second}=layoutColors(),w=Number(state.config.canvas?.width||600),h=Number(state.config.canvas?.height||120),t=Math.max(3,Math.round(Math.min(w,h)*.018));const add=(id,x,y,width,height,color=accent,rotation=0,radius=2,glow=8)=>{const e=addLayoutShape(`game_${groupKey}_${id}`,`${group.label} Akzent`,x,y,width,height,color,40,{radius,glow});if(e)e.rotation=rotation;return e};
 if(groupKey==="horror"){add("scar1",Math.round(w*.08),Math.round(h*.12),Math.round(w*.16),t,accent,-12,1,12);add("scar2",Math.round(w*.72),Math.round(h*.76),Math.round(w*.18),t,second,14,1,10);add("warning",Math.round(w*.04),Math.round(h*.33),t,Math.round(h*.34),accent,0,1,14)}
 if(groupKey==="tactical"){add("top",Math.round(w*.05),Math.round(h*.07),Math.round(w*.22),t,accent,0,1,10);add("right",Math.round(w*.92),Math.round(h*.18),t,Math.round(h*.28),second,0,1,8);add("bottom",Math.round(w*.66),Math.round(h*.90),Math.round(w*.26),t,accent,0,1,10)}
 if(groupKey==="fantasy"){const s=Math.max(12,Math.round(Math.min(w,h)*.09));add("rune1",Math.round(w*.08),Math.round(h*.16),s,s,accent,45,2,8);add("rune2",Math.round(w*.84)-s,Math.round(h*.68),s,s,second,45,2,8);add("line",Math.round(w*.34),Math.round(h*.07),Math.round(w*.32),t,accent,0,999,6)}
 if(groupKey==="scifi"){add("rail1",Math.round(w*.05),Math.round(h*.09),Math.round(w*.30),t,accent,0,2,16);add("rail2",Math.round(w*.62),Math.round(h*.88),Math.round(w*.30),t,second,0,2,16);add("node",Math.round(w*.48),Math.round(h*.05),Math.max(8,t*2),Math.max(8,t*2),second,45,2,18)}
 if(groupKey==="racing"){for(let i=0;i<3;i++)add(`speed${i}`,Math.round(w*(.06+i*.045)),Math.round(h*.78),Math.round(w*.16),t, i%2?second:accent,-18,1,10);add("finish",Math.round(w*.76),Math.round(h*.12),Math.round(w*.18),t,second,18,1,8)}
 if(groupKey==="cozy"){add("soft1",Math.round(w*.07),Math.round(h*.10),Math.round(w*.24),Math.max(5,t),accent,0,999,3);add("soft2",Math.round(w*.69),Math.round(h*.84),Math.round(w*.24),Math.max(5,t),second,0,999,3)}
}
function applyGameThemedLayout(family,groupKey){const bases={camera:{horror:"camera_halloween",tactical:"camera_hud",fantasy:"camera_nordic",scifi:"camera_cyber",racing:"camera_cut",cozy:"camera_soft"},goal:{horror:"goal_stage",tactical:"goal_hud",fantasy:"goal_split",scifi:"goal_focus",racing:"goal_bar",cozy:"goal_balanced"},counter:{horror:"counter_score",tactical:"counter_hud",fantasy:"counter_vertical",scifi:"counter_focus",racing:"counter_score",cozy:"counter_card"},screen:{horror:"screen_poster",tactical:"screen_top",fantasy:"screen_center",scifi:"screen_top",racing:"screen_poster",cozy:"screen_minimal"}};const base=bases[family]?.[groupKey];if(!base)return false;if(family==="camera")applyCameraLayout(base);if(family==="goal")applyGoalLayout(base);if(family==="counter")applyCounterLayout(base);if(family==="screen")applyScreenLayout(base);applyGameLayoutDecor(groupKey,family);return true}
function applyWidgetLayoutPreset(key,shouldCommit=true){if(!state.config)return;const d=def(state.widget?.widget_type),gameMatch=String(key).match(/^(camera|goal|counter|screen)_game_(horror|tactical|fantasy|scifi|racing|cozy)$/);if(gameMatch)applyGameThemedLayout(gameMatch[1],gameMatch[2]);else if(d.static_kind==="camera")applyCameraLayout(key);else if(d.static_kind==="scene_frame")applySceneLayout(key);else if(d.static_kind==="lower_third")applyLowerLayout(key);else if(d.static_kind==="screen")applyScreenLayout(key);else if(["social_bar","header","sidebar"].includes(d.static_kind))applyBrandLayout(key);else if(d.mode==="goal_alert")applyGoalAlertLayout(key);else if(d.mode==="alert"||d.mode==="latest")applyAlertLayout(key);else if(d.mode==="goal")applyGoalLayout(key);else if(d.mode==="timer"||d.mode==="manual_timer")applyTimerLayout(key);else if(d.mode==="chat")applyChatLayout(key);else applyCounterLayout(key);if(shouldCommit){commitChange();message("Layout angewendet. Farben, Rahmen und Inhalte bleiben weiter frei anpassbar.")}}
function applyWidgetLookPreset(key,shouldCommit=true){
 (state.config?.elements||[]).forEach(e=>{if(isLayoutDecoration(e)||!frameCapable(e))return;frameDefaults(e);
   if(key==="balanced"){e.style.borderWidth=Math.max(1,Number(e.style.borderWidth||0));e.style.borderStyle="solid";e.style.shadowBlur=14;e.style.shadowX=0;e.style.shadowY=5;e.style.glowBlur=5}
   if(key==="clean"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.shadowBlur=8;e.style.shadowX=0;e.style.shadowY=3;e.style.glowBlur=0}
   if(key==="neon"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.shadowBlur=10;e.style.shadowX=0;e.style.shadowY=3;e.style.glowBlur=30}
   if(key==="glass"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.borderRadius=Math.max(20,Number(e.style.borderRadius||0));e.style.shadowBlur=24;e.style.shadowX=0;e.style.shadowY=10;e.style.glowBlur=7}
   if(key==="bold"){e.style.borderWidth=5;e.style.borderStyle="solid";e.style.shadowBlur=22;e.style.shadowX=0;e.style.shadowY=7;e.style.glowBlur=4}
   if(key==="minimal"){e.style.borderWidth=0;e.style.shadowBlur=0;e.style.glowBlur=0}
 });
 if(shouldCommit)commitChange();
}
function applyWidgetBackgroundPreset(key,shouldCommit=true){
 const shapes=(state.config?.elements||[]).filter(e=>e.type==="shape");
 if(!shapes.length){if(shouldCommit)message("Dieses Widget hat aktuell keine Hintergrundfläche.","warn");return}
 const currentDef=def(state.config?.widgetType||state.widget?.widget_type);if(["camera","scene_frame"].includes(currentDef.static_kind)&&key!=="transparent"){key="transparent"}
 const backgrounds=shapes.filter(e=>/bg|hintergrund|rahmen/i.test(`${e.id||""} ${e.name||""}`)),targets=backgrounds.length?backgrounds:shapes;
 targets.forEach(e=>{e.style=e.style||{};e.style.gradientEnabled=false;
   if(key==="transparent")e.style.backgroundColor="transparent";
   if(key==="dark")e.style.backgroundColor="#06111f";
   if(key==="blueglass")e.style.backgroundColor="rgba(7,28,44,.72)";
   if(key==="cyan")e.style.backgroundColor="#0b3550";
   if(key==="gradient"){e.style.backgroundColor="#071321";e.style.gradientEnabled=true;e.style.gradientFrom="#071321";e.style.gradientTo="#0d4264";e.style.gradientAngle=135}
   if(key==="light")e.style.backgroundColor="#eef8ff";
 });
 if(key==="light")(state.config?.elements||[]).filter(e=>e.type==="text"||e.type==="counter"||e.type==="chat").forEach(e=>{e.style=e.style||{};if(e.type==="chat"){e.style.usernameColor="#071321";e.style.messageColor="#17324a"}else e.style.color="#071321"});
 if(shouldCommit)commitChange();
}
function applyWidgetTypographyPreset(key,shouldCommit=true){
 (state.config?.elements||[]).filter(e=>e.type==="text"||e.type==="counter"||e.type==="chat").forEach(e=>{e.style=e.style||{};
   if(key==="stream"){e.style.fontFamily="Inter";e.style.fontWeight=Math.max(700,Number(e.style.fontWeight||700));e.style.letterSpacing=0;e.style.textTransform="none"}
   if(key==="bold"){e.style.fontFamily="Arial Black";e.style.fontWeight=900;e.style.letterSpacing=.4;e.style.textTransform="uppercase"}
   if(key==="gaming"){e.style.fontFamily="Impact";e.style.fontWeight=900;e.style.letterSpacing=1.2;e.style.textTransform="uppercase"}
   if(key==="compact"){e.style.fontFamily="Arial";e.style.fontWeight=800;e.style.letterSpacing=-.4;e.style.textTransform="none"}
   if(key==="editorial"){e.style.fontFamily="Trebuchet MS";e.style.fontWeight=700;e.style.letterSpacing=.2;e.style.textTransform="none"}
   if(key==="mono"){e.style.fontFamily="Courier New";e.style.fontWeight=700;e.style.letterSpacing=.5;e.style.textTransform="uppercase"}
 });
 if(shouldCommit)commitChange();
}
function applyWidgetAnimationPreset(key,shouldCommit=true){
 (state.config?.elements||[]).forEach(e=>{e.animation=e.animation||{};
   if(key==="off"){e.animation.enabled=false;e.animation.enter="none";e.animation.change="none";e.animation.durationMs=400}
   if(key==="calm"){e.animation.enabled=true;e.animation.enter="fade";e.animation.change="none";e.animation.durationMs=500}
   if(key==="pop"){e.animation.enabled=true;e.animation.enter="pop";e.animation.change="pulse";e.animation.durationMs=420}
   if(key==="slide"){e.animation.enabled=true;e.animation.enter="slide-up";e.animation.change="glow";e.animation.durationMs=520}
   if(key==="pulse"){e.animation.enabled=true;e.animation.enter="fade";e.animation.change="pulse";e.animation.durationMs=650}
 });
 if(shouldCommit)commitChange();
}
function applyWidgetEffectPreset(key,shouldCommit=true){
 (state.config?.elements||[]).forEach(e=>{if(isLayoutDecoration(e)||!frameCapable(e))return;frameDefaults(e);
  if(key==="calm"){e.style.shadowBlur=0;e.style.shadowX=0;e.style.shadowY=0;e.style.glowBlur=0}
  if(key==="soft"){e.style.shadowBlur=14;e.style.shadowX=0;e.style.shadowY=5;e.style.glowBlur=4}
  if(key==="stream"){e.style.shadowBlur=18;e.style.shadowX=0;e.style.shadowY=6;e.style.glowBlur=10}
  if(key==="neon"){e.style.shadowBlur=14;e.style.shadowX=0;e.style.shadowY=4;e.style.glowBlur=34}
  if(key==="frost"){e.style.shadowBlur=9;e.style.shadowX=0;e.style.shadowY=2;e.style.glowBlur=20}
  if(key==="ember"){e.style.shadowBlur=28;e.style.shadowX=0;e.style.shadowY=10;e.style.glowBlur=24}
  if(key==="storm"){e.style.shadowBlur=20;e.style.shadowX=0;e.style.shadowY=7;e.style.glowBlur=48}
 });
 if(shouldCommit)commitChange();
}
function applyWidgetThemePack(key){
 const pack=themePackByKey(key);if(!pack)return;const p=studioPalettes[pack.palette]||studioPalettes.cfs;state.config.settings=state.config.settings||{};state.config.settings.themePack=pack.key;
 (state.config?.elements||[]).forEach(e=>setPaletteOnElement(e,p));
 applyWidgetLookPreset(pack.look,false);
 (state.config?.elements||[]).forEach(e=>{if(!isLayoutDecoration(e))setFrameOnElement(e,pack.frame)});
 applyWidgetBackgroundPreset(pack.background,false);applyWidgetTypographyPreset(pack.typography,false);applyWidgetAnimationPreset(pack.animation,false);
 applyWidgetEffectPreset(pack.look==="neon"?"neon":["frost","snow"].includes(pack.frame)?"frost":["ember","pumpkin"].includes(pack.frame)?"ember":["electric","hud","holo","retro"].includes(pack.frame)?"storm":pack.look==="bold"?"stream":"soft",false);
 commitChange();message(`${pack.label} auf das gesamte Widget angewendet.`);
}

function applyEffectPreset(key){
 const e=getSelected();if(!e)return;frameDefaults(e);
 if(key==="none"){e.style.shadowBlur=0;e.style.glowBlur=0}
 if(key==="soft"){e.style.shadowBlur=14;e.style.shadowX=0;e.style.shadowY=5;e.style.glowBlur=3}
 if(key==="glow"){e.style.shadowBlur=8;e.style.shadowX=0;e.style.shadowY=2;e.style.glowBlur=28}
 if(key==="strong"){e.style.shadowBlur=28;e.style.shadowX=0;e.style.shadowY=8;e.style.glowBlur=38}
 commitChange();
}

function designSnapshot(){
 const widgetType=state.config?.widgetType||state.widget?.widget_type||"";
 return {schema:"cfs-widget-design-v1",name:state.widget?.name||"Mein Design",widgetType,canvas:clone(state.config?.canvas||{}),elements:clone(state.config?.elements||[]),createdAt:new Date().toISOString()};
}
function cleanImportedElement(source,index){
 const types=["text","counter","progress","image","video","shape","chat"];if(!source||!types.includes(source.type))return null;
 const number=(v,min,max,fallback=0)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Number(v):fallback));
 const color=v=>{const x=String(v||"");return /^#[0-9a-f]{6}$/i.test(x)||/^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(x)||x==="transparent"?x:null};
 const fonts=new Set(fontOptions.map(x=>x[0])),font=fonts.has(source.style?.fontFamily)?source.style.fontFamily:"Inter";
 const e={id:`${source.type}_import_${Date.now().toString(36)}_${index}`,name:String(source.name||source.type).replace(/[<>]/g,"").slice(0,60),type:source.type,position:{x:number(source.position?.x,-4000,4000),y:number(source.position?.y,-4000,4000)},size:{width:number(source.size?.width,1,3840,100),height:number(source.size?.height,1,2160,40)},rotation:number(source.rotation,-360,360),zIndex:Math.round(number(source.zIndex,-1000,1000,index)),opacity:number(source.opacity,0,1,1),visible:source.visible!==false,locked:!!source.locked,data:{},style:{fontFamily:font},animation:{enabled:source.animation?.enabled!==false,enter:["none","fade","pop","slide-up"].includes(source.animation?.enter)?source.animation.enter:"none",change:["none","pulse","glow"].includes(source.animation?.change)?source.animation.change:"none",durationMs:number(source.animation?.durationMs,100,3000,500)}};
 const numericStyles={fontSize:[8,200],fontWeight:[100,900],letterSpacing:[-8,30],gradientAngle:[0,360],borderRadius:[0,999],borderWidth:[0,20],padding:[0,100],shadowBlur:[0,80],shadowX:[-80,80],shadowY:[-80,80],glowBlur:[0,80],gap:[0,40],avatarSize:[18,80]};
 for(const [key,[min,max]] of Object.entries(numericStyles)){if(source.style?.[key]!==undefined)e.style[key]=number(source.style[key],min,max,0)}
 for(const key of ["color","backgroundColor","fillColor","gradientFrom","gradientTo","borderColor","shadowColor","glowColor","usernameColor","messageColor","botColor","messageBackground"]){const safe=color(source.style?.[key]);if(safe)e.style[key]=safe}
 e.style.gradientEnabled=!!source.style?.gradientEnabled;
 e.style.textTransform=["none","uppercase","lowercase"].includes(source.style?.textTransform)?source.style.textTransform:"none";
 e.style.textAlign=["left","center","right"].includes(source.style?.textAlign)?source.style.textAlign:"left";
 e.style.borderStyle=["solid","dashed","dotted","double"].includes(source.style?.borderStyle)?source.style.borderStyle:"solid";
 e.style.objectFit=["cover","contain","fill"].includes(source.style?.objectFit)?source.style.objectFit:"cover";
 if(source.type==="text")e.data.text=String(source.data?.text||"Text").replace(/[<>]/g,"").slice(0,500);
 if(source.type==="counter")e.data.format=String(source.data?.format||"{{current}}").replace(/[<>]/g,"").slice(0,200);
 if(source.type==="chat"){e.data.maxMessages=Math.round(number(source.data?.maxMessages,1,12,6));e.data.showAvatar=source.data?.showAvatar!==false;e.data.showTimestamp=source.data?.showTimestamp===true;e.data.newestAtBottom=source.data?.newestAtBottom!==false;}
 if(source.type==="shape")e.data.shape=["rectangle","ellipse","line"].includes(source.data?.shape)?source.data.shape:"rectangle";
 if(source.type==="image"){
   const binding=["","tiktok.avatar","event.actor_avatar"].includes(source.data?.binding)?source.data.binding:"";
   const src=String(source.data?.src||""),safeSrc=/^(data:image\/(?:png|jpeg|webp|gif);base64,|https:\/\/|\/widget-assets\/[a-z0-9._~-]+$)/i.test(src)?src:"";
   e.data.binding=binding;e.data.src=safeSrc;
 }
 if(source.type==="video"){
   const src=String(source.data?.src||""),safeSrc=/^(https:\/\/|\/widget-assets\/[a-z0-9._~-]+$)/i.test(src)?src:"";
   e.data.src=safeSrc;e.data.muted=source.data?.muted!==false;e.data.loop=source.data?.loop!==false;e.data.autoplay=source.data?.autoplay!==false;
 }
 return e;
}
function sanitizedDesign(design){
 if(!design||design.schema!=="cfs-widget-design-v1")throw new Error("Keine gültige cfs_zockt Widget-Design-Datei.");
 const currentType=state.config?.widgetType||state.widget?.widget_type||"";
 if(String(design.widgetType)!==String(currentType))throw new Error(`Dieses Design ist für „${def(design.widgetType).label}“. Bitte öffne zuerst denselben Widget-Typ.`);
 const elements=(Array.isArray(design.elements)?design.elements:[]).slice(0,60).map(cleanImportedElement).filter(Boolean);if(!elements.length)throw new Error("Das Design enthält keine verwendbaren Elemente.");
 const width=Math.max(120,Math.min(1920,Number(design.canvas?.width)||Number(state.config.canvas?.width)||600));
 const height=Math.max(60,Math.min(def(currentType).source_kind==="static"?1920:1080,Number(design.canvas?.height)||Number(state.config.canvas?.height)||120));
 const background=design.canvas?.background==="transparent"?"transparent":normalizeHex(design.canvas?.background,"#050b12");
 return {canvas:{...state.config.canvas,...design.canvas,width,height,background},elements};
}
function applyDesignPackage(design){
 const clean=sanitizedDesign(design);state.config.canvas=clean.canvas;state.config.elements=clean.elements;setSelection([clean.elements[0].id],clean.elements[0].id);commitChange();message("Eigene Vorlage übernommen.");
}
async function savePersonalDesign(){
 const name=String(prompt("Name für deine Vorlage:",state.widget?.name?`${state.widget.name} Vorlage`:"Meine Vorlage")||"").trim();if(!name)return;
 const list=customDesigns(),normalized=name.toLocaleLowerCase("de-DE"),existing=list.find(item=>String(item.widgetType)===String(state.widget?.widget_type)&&String(item.name||"").trim().toLocaleLowerCase("de-DE")===normalized);
 if(existing&&!await confirmAction({title:"Vorlage ersetzen?",text:`Die Vorlage „${name}“ gibt es für diesen Widget-Typ bereits.`,detail:"Die bisherige Version dieser eigenen Vorlage wird überschrieben.",confirmText:"VORLAGE ERSETZEN"}))return;
 const entry={id:existing?.id||`d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`,name:name.slice(0,50),widgetType:state.widget?.widget_type,design:{...designSnapshot(),name:name.slice(0,50)},updatedAt:new Date().toISOString()};
 const next=[entry,...list.filter(item=>String(item.id)!==String(entry.id))].slice(0,MAX_CUSTOM_DESIGNS);
 if(!writeCreatorList(CUSTOM_DESIGN_KEY,next)){message("Vorlage konnte lokal nicht gespeichert werden.","danger");return}
 scheduleStudioPreferencesSync();renderWidgetQuickDesign();message("Als eigene Vorlage gespeichert. Sie wird mit deinem Creator-Account synchronisiert.");
}
async function deletePersonalDesign(id){const item=customDesigns().find(x=>String(x.id)===String(id));if(!item)return;const ok=await confirmAction({title:"Eigene Vorlage entfernen?",text:`„${item.name}“ aus deinen eigenen Vorlagen entfernen?`,detail:"Bereits erstellte Widgets bleiben unverändert. Die Löschung wird bei der nächsten Cloud-Synchronisierung berücksichtigt.",confirmText:"VORLAGE ENTFERNEN"});if(!ok)return;
 const remaining=customDesigns().filter(x=>String(x.id)!==String(id));const deleted=[{id:String(id),deletedAt:new Date().toISOString()},...deletedCustomDesigns().filter(x=>String(x.id)!==String(id))].slice(0,64);
 if(!writeCreatorList(DELETED_CUSTOM_DESIGN_KEY,deleted)){message("Löschmarkierung konnte nicht gespeichert werden. Keine Daten verändert.","danger");return}
 if(!writeCreatorList(CUSTOM_DESIGN_KEY,remaining)){message("Vorlage ist durch die Löschmarkierung ausgeblendet. Lokalen Speicher prüfen.","warn");return}
 if(state.selectedTemplate===`personal:${id}`)state.selectedTemplate=defaultTemplateForDef(def(state.selectedType));
 scheduleStudioPreferencesSync();renderR62PersonalGallery();if(state.view==="create")renderCreate();if(state.view==="editor")renderWidgetQuickDesign();message("Eigene Vorlage entfernt. Bereits erstellte Widgets bleiben unverändert.","success")}

let qualityWidgetBaseline=null,qualityWidgetId=null;
function refreshWidgetQualityIfVisible(){
 const node=document.getElementById('wsOutputAudit');
 if(node&&!node.hidden&&state.config)checkCurrentWidgetDesign({quiet:true});
}
function checkCurrentWidgetDesign({quiet=false}={}){
 const audit=window.CFSR41OutputAudit;if(!audit||!state.config){message("Qualitätsprüfung nicht verfügbar.","warn");return null}
 const currentWidgetId=String(state.widget?.id||'');
 if(qualityWidgetId!==currentWidgetId){qualityWidgetBaseline=null;qualityWidgetId=currentWidgetId;}
 const result=audit.analyzeWidget(state.config),node=document.getElementById("wsOutputAudit");
 if(!qualityWidgetBaseline)qualityWidgetBaseline=result;
 if(node){node.hidden=false;audit.populate(node,result,{onSelect:id=>{
   if(!state.config?.elements?.some(item=>String(item.id)===String(id))){message('Dieses Element existiert nicht mehr. Bitte erneut prüfen.','warn');return;}
   showView('editor');selectElement(id);message('Betroffenes Element markiert. Du kannst es jetzt korrigieren.','notice');
 },baseline:qualityWidgetBaseline,onResetBaseline:()=>{qualityWidgetBaseline=audit.analyzeWidget(state.config);checkCurrentWidgetDesign({quiet:true});}});}
 if(!quiet)message(result.summary,result.errors.length?"danger":result.warnings.length?"warn":"success");
 return result;
}
let r47MediaAuditRun=0;
async function checkWidgetImageFiles(){
 const checker=window.CFSR47MediaAudit,host=document.getElementById('wsMediaAudit'),button=document.getElementById('wsCheckImages');
 if(!checker||!state.config||!host){message('Bildprüfung aktuell nicht verfügbar.','warn');return;}
 const run=++r47MediaAuditRun,currentId=String(state.widget?.id||''),snapshot=clone(state.config);
 host.hidden=false;host.replaceChildren();host.textContent='Bilddateien werden geprüft …';if(button)button.disabled=true;
 try{
  const result=await checker.audit(snapshot);
  if(run!==r47MediaAuditRun||currentId!==String(state.widget?.id||'')||!host.isConnected)return;
  checker.populate(host,result,{onSelect:id=>{
   if(!state.config?.elements?.some(item=>String(item.id)===String(id))){message('Bild-Element nicht mehr vorhanden.','warn');return;}
   selectElement(id);message('Betroffenes Bild-Element ausgewählt.','notice');
  }});
  message(result.summary,result.errors.length?'danger':result.warnings.length?'warn':'success');
 }catch(error){if(run===r47MediaAuditRun&&host.isConnected){host.textContent='Bildprüfung fehlgeschlagen. Bitte erneut versuchen.';message('Bildprüfung fehlgeschlagen.','warn');}}
 finally{if(run===r47MediaAuditRun&&button?.isConnected)button.disabled=false;}
}
function downloadWidgetQuality(){
 if(!state.widget||!state.config){message('Bitte zuerst ein Widget öffnen.','warn');return;}
 const check=checkCurrentWidgetDesign({quiet:true}),exporter=window.CFSR45QualityReport;
 if(!check||!exporter){message('Prüfbericht momentan nicht verfügbar.','warn');return;}
 try{exporter.download(check,'widget',state.widget?.name||'widget');message('Widget-Prüfbericht als JSON heruntergeladen.','success');}
 catch(error){message(error.message||'Prüfbericht konnte nicht exportiert werden.','danger');}
}
let r48ExportRun=0;
function downloadDesignSnapshot(data,{draft=false}={}){
 const safe=(state.widget?.name||"widget-design").replace(/[^a-z0-9_-]+/gi,"-").replace(/^-+|-+$/g,"").toLowerCase()||"widget-design";
 const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`${safe}${draft?"-entwurf":""}.cfs-widget.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 message(draft?"Ungeprüften Entwurf als JSON heruntergeladen – keine Freigabe.":"Widget-Design nach Exportprüfung heruntergeladen.",draft?"warn":"success");
}
async function exportCurrentDesign(){
 const gate=window.CFSR48ExportGate,layoutChecker=window.CFSR41OutputAudit,mediaChecker=window.CFSR47MediaAudit;
 const host=document.getElementById('wsExportGate'),button=document.getElementById('wsExportDesign');
 if(!gate||!layoutChecker||!mediaChecker||!state.config||!state.widget||!host){message('Exportprüfung nicht verfügbar – bitte neu laden. Es wurde nichts exportiert.','danger');return;}
 const run=++r48ExportRun,widgetId=String(state.widget.id),before=clone(state.config),data=designSnapshot();
 const unchanged=()=>run===r48ExportRun&&gate.isUnchanged({widgetId:String(state.widget?.id||''),expectedId:widgetId,before,current:state.config});
 const stale=()=>{if(host.isConnected){host.hidden=false;host.textContent='Das Design wurde während der Prüfung verändert. Bitte Export erneut starten.';}message('Design verändert – Export bitte erneut prüfen.','warn');};
 if(button)button.disabled=true;
 host.hidden=false;host.dataset.status='checking';host.replaceChildren();host.textContent='Layout und Bilddateien werden geprüft …';
 try{
  const layout=layoutChecker.analyzeWidget(before);
  const media=await mediaChecker.audit(before);
  if(!host.isConnected||run!==r48ExportRun)return;
  if(!unchanged()){stale();return;}
  const decision=gate.review(layout,media);
  gate.populate(host,decision,{onSelect:id=>{
   if(!state.config?.elements?.some(el=>String(el.id)===String(id))){message('Element nicht mehr vorhanden.','warn');return;}
   selectElement(id);message('Betroffenes Bildelement ausgewählt.','notice');
  },onExportDraft:()=>{
   if(!unchanged()){stale();return;}
   downloadDesignSnapshot(data,{draft:true});host.hidden=true;
  }});
  if(decision.blocked){message(decision.summary,'danger');return;}
  if(!unchanged()){stale();return;}
  downloadDesignSnapshot(data);
  if(decision.warnings)message(`Export mit ${decision.warnings} Hinweisen. Bitte OBS-Darstellung zusätzlich prüfen.`,'warn');
 }catch(error){if(run===r48ExportRun&&host.isConnected){host.hidden=false;host.dataset.status='blocked';host.textContent='Exportprüfung fehlgeschlagen. Es wurde keine Datei heruntergeladen.';message('Exportprüfung fehlgeschlagen. Bitte erneut versuchen.','danger');}}
 finally{if(run===r48ExportRun&&button?.isConnected)button.disabled=false;}
}
function importDesignFile(file){
 if(!file)return;if(file.size>1024*1024){message("Design-Datei ist zu groß. Maximal 1 MB.","danger");return}
 const reader=new FileReader();reader.onload=()=>{try{applyDesignPackage(JSON.parse(String(reader.result||"{}")))}catch(e){message(e.message||"Design konnte nicht importiert werden.","danger")}};reader.onerror=()=>message("Design-Datei konnte nicht gelesen werden.","danger");reader.readAsText(file);
}
function setPaletteOnElement(e,p){if(!e||!p)return;frameDefaults(e);if(e.type==="text"||e.type==="counter"){e.style.color=p.text;e.style.borderColor=p.accent;e.style.glowColor=p.accent}if(e.type==="chat"){e.style.usernameColor=p.accent;e.style.messageColor=p.text;e.style.botColor=p.second||p.accent;e.style.borderColor=p.accent;e.style.glowColor=p.accent}if(e.type==="shape"){const accentShape=isLayoutDecoration(e)||/accent|corner|scene_top|scene_bottom|screen_line|sidebar_line|linie/i.test(`${e.id||""} ${e.name||""}`),secondary=/right|br|bottom|scene_bottom|_1|_2|_4|_5/i.test(String(e.id||""));e.style.borderColor=p.accent;e.style.glowColor=secondary?(p.second||p.accent):p.accent;e.style.gradientFrom=p.accent;e.style.gradientTo=p.second;if(accentShape&&e.style.backgroundColor!=="transparent")e.style.backgroundColor=secondary?(p.second||p.accent):p.accent}if(e.type==="progress"){e.style.fillColor=p.accent;e.style.borderColor=p.accent;e.style.glowColor=p.accent;e.style.gradientFrom=p.accent;e.style.gradientTo=p.second}if(e.type==="image"||e.type==="video"){e.style.borderColor=p.accent;e.style.glowColor=p.accent}}
function applyPalette(key){const e=getSelected(),p=paletteByKey(key);if(!e||!p)return;setPaletteOnElement(e,p);commitChange()}
function setFrameOnElement(e,key){if(!e||!frameCapable(e))return;frameDefaults(e);const accent=normalizeHex(e.style.borderColor,normalizeHex(e.style.glowColor,"#148cff"));if(key==="clean"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.borderRadius=Math.max(10,Number(e.style.borderRadius||0));e.style.glowBlur=0;e.style.shadowBlur=10}if(key==="soft"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.borderRadius=Math.max(22,Number(e.style.borderRadius||0));e.style.glowBlur=4;e.style.shadowBlur=22}if(key==="neon"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=Math.max(16,Number(e.style.borderRadius||0));e.style.glowBlur=22;e.style.glowColor=accent;e.style.shadowBlur=18}if(key==="outline"){e.style.borderWidth=3;e.style.borderStyle="solid";e.style.glowBlur=0;e.style.shadowBlur=0;if(e.type==="shape")e.style.backgroundColor="transparent"}if(key==="glass"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.borderRadius=Math.max(18,Number(e.style.borderRadius||0));e.style.glowBlur=7;e.style.glowColor=accent;e.style.shadowBlur=24}if(key==="glow"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.borderRadius=Math.max(14,Number(e.style.borderRadius||0));e.style.glowBlur=36;e.style.glowColor=accent;e.style.shadowBlur=8}if(key==="bold"){e.style.borderWidth=5;e.style.borderStyle="solid";e.style.borderRadius=Math.max(12,Number(e.style.borderRadius||0));e.style.glowBlur=0;e.style.shadowBlur=18}if(key==="minimal"){e.style.borderWidth=1;e.style.borderStyle="solid";e.style.borderRadius=6;e.style.glowBlur=0;e.style.shadowBlur=0}if(key==="dashed"){e.style.borderWidth=2;e.style.borderStyle="dashed";e.style.glowBlur=0}if(key==="dotted"){e.style.borderWidth=3;e.style.borderStyle="dotted";e.style.glowBlur=0}if(key==="double"){e.style.borderWidth=4;e.style.borderStyle="double";e.style.glowBlur=0}if(key==="square"){e.style.borderWidth=Math.max(1,Number(e.style.borderWidth||0));e.style.borderStyle="solid";e.style.borderRadius=0}if(key==="pill"){e.style.borderWidth=Math.max(1,Number(e.style.borderWidth||0));e.style.borderStyle="solid";e.style.borderRadius=999}if(key==="tech"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=4;e.style.glowBlur=12;e.style.shadowBlur=16;e.style.shadowY=6}if(key==="holo"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=Math.max(18,Number(e.style.borderRadius||0));e.style.glowBlur=30;e.style.shadowBlur=24;e.style.shadowY=8}if(key==="electric"){e.style.borderWidth=3;e.style.borderStyle="solid";e.style.borderRadius=10;e.style.glowBlur=42;e.style.shadowBlur=12;e.style.shadowY=4}if(key==="arcade"){e.style.borderWidth=3;e.style.borderStyle="double";e.style.borderRadius=3;e.style.glowBlur=24;e.style.shadowBlur=8;e.style.shadowX=4;e.style.shadowY=4}if(key==="carbon"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=6;e.style.glowBlur=2;e.style.shadowBlur=26;e.style.shadowY=10}if(key==="frost"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=Math.max(20,Number(e.style.borderRadius||0));e.style.glowBlur=20;e.style.shadowBlur=8;e.style.shadowY=2}if(key==="ember"){e.style.borderWidth=3;e.style.borderStyle="solid";e.style.borderRadius=14;e.style.glowBlur=28;e.style.shadowBlur=20;e.style.shadowY=8}if(key==="festive"){e.style.borderWidth=4;e.style.borderStyle="double";e.style.borderRadius=16;e.style.glowBlur=14;e.style.shadowBlur=18;e.style.shadowY=6}if(key==="spooky"){e.style.borderWidth=3;e.style.borderStyle="dashed";e.style.borderRadius=18;e.style.glowBlur=28;e.style.shadowBlur=22;e.style.shadowY=7}if(key==="comic"){e.style.borderWidth=6;e.style.borderStyle="solid";e.style.borderRadius=8;e.style.glowBlur=0;e.style.shadowBlur=0;e.style.shadowX=7;e.style.shadowY=7}if(key==="nordic"){e.style.borderWidth=4;e.style.borderStyle="double";e.style.borderRadius=2;e.style.glowBlur=12;e.style.shadowBlur=16;e.style.shadowY=6}if(key==="corner"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=12;e.style.glowBlur=4;e.style.shadowBlur=8}if(key==="bracket"){e.style.borderWidth=4;e.style.borderStyle="solid";e.style.borderRadius=0;e.style.glowBlur=10;e.style.shadowBlur=0}if(key==="hud"){e.style.borderWidth=2;e.style.borderStyle="dashed";e.style.borderRadius=5;e.style.glowBlur=16;e.style.shadowBlur=12;e.style.shadowY=4}if(key==="retro"){e.style.borderWidth=4;e.style.borderStyle="double";e.style.borderRadius=0;e.style.glowBlur=18;e.style.shadowBlur=0;e.style.shadowX=5;e.style.shadowY=5}if(key==="speed"){e.style.borderWidth=3;e.style.borderStyle="solid";e.style.borderRadius=3;e.style.glowBlur=8;e.style.shadowBlur=20;e.style.shadowX=8;e.style.shadowY=3}if(key==="snow"){e.style.borderWidth=3;e.style.borderStyle="dotted";e.style.borderRadius=Math.max(24,Number(e.style.borderRadius||0));e.style.glowBlur=24;e.style.shadowBlur=8}if(key==="candy"){e.style.borderWidth=5;e.style.borderStyle="dashed";e.style.borderRadius=18;e.style.glowBlur=10;e.style.shadowBlur=16}if(key==="pumpkin"){e.style.borderWidth=4;e.style.borderStyle="solid";e.style.borderRadius=20;e.style.glowBlur=26;e.style.shadowBlur=28;e.style.shadowY=10}if(key==="rune"){e.style.borderWidth=5;e.style.borderStyle="double";e.style.borderRadius=0;e.style.glowBlur=18;e.style.shadowBlur=14;e.style.shadowY=5}if(key==="wave"){e.style.borderWidth=2;e.style.borderStyle="solid";e.style.borderRadius=Math.max(32,Number(e.style.borderRadius||0));e.style.glowBlur=16;e.style.shadowBlur=20;e.style.shadowY=7}if(key==="luxury"){e.style.borderWidth=2;e.style.borderStyle="double";e.style.borderRadius=10;e.style.glowBlur=4;e.style.shadowBlur=26;e.style.shadowY=9}if(key==="none"){e.style.borderWidth=0;e.style.glowBlur=0;e.style.shadowBlur=0}}
function applyFramePreset(key){const e=getSelected();if(!e||!frameCapable(e))return;setFrameOnElement(e,key);commitChange()}
function applyWidgetPalette(key){const p=paletteByKey(key);if(!p)return;(state.config?.elements||[]).forEach(e=>setPaletteOnElement(e,p));commitChange()}
function setAccentOnElement(e,color){if(!e||!color)return;frameDefaults(e);if(e.type==="text"||e.type==="counter"){e.style.borderColor=color;e.style.glowColor=color}if(e.type==="chat"){e.style.usernameColor=color;e.style.borderColor=color;e.style.glowColor=color}if(e.type==="shape"){e.style.borderColor=color;e.style.glowColor=color;e.style.gradientFrom=color}if(e.type==="progress"){e.style.fillColor=color;e.style.borderColor=color;e.style.glowColor=color;e.style.gradientFrom=color}if(e.type==="image"||e.type==="video"){e.style.borderColor=color;e.style.glowColor=color}}
function applyWidgetCustomColor(value){const color=normalizeHex(value,null);if(!color){message("Bitte eine HEX-Farbe wie #148CFF eingeben.","warn");renderWidgetQuickDesign();return false}(state.config?.elements||[]).forEach(e=>setAccentOnElement(e,color));commitChange();return true}
function applyWidgetFramePreset(key){(state.config?.elements||[]).forEach(e=>{if(!isLayoutDecoration(e))setFrameOnElement(e,key)});commitChange()}
function applyWidgetFont(value){(state.config?.elements||[]).forEach(e=>{if(e.type==="text"||e.type==="counter"||e.type==="chat"){e.style=e.style||{};e.style.fontFamily=value}});commitChange()}
function applyWidgetGlobalStyle(prop,value){const num=Number(value);(state.config?.elements||[]).forEach(e=>{if(isLayoutDecoration(e))return;e.style=e.style||{};if(prop==="glow"&&frameCapable(e))e.style.glowBlur=Math.max(0,Math.min(80,num));if(prop==="shadow"&&frameCapable(e))e.style.shadowBlur=Math.max(0,Math.min(80,num));if(prop==="radius"&&frameCapable(e))e.style.borderRadius=Math.max(0,Math.min(500,num));if(prop==="opacity")e.opacity=Math.max(0,Math.min(1,num/100))});commitChange()}
function simplePersonalDesignHtml(){
 const designs=customDesigns().filter(x=>String(x.widgetType)===String(state.widget?.widget_type));
 return `<details class="ws-simple-discovery ws-simple-personal-library"><summary><span>MEINE VORLAGEN</span><small>${designs.length?`${designs.length} gespeichert · Cloud Sync`:'Eigenen Look wiederverwenden'}</small></summary><div class="ws-simple-discovery-body"><div class="ws-simple-personal-actions"><button type="button" id="wsSimpleSavePersonalDesign">AKTUELLEN LOOK SPEICHERN</button><small>Speichert Layout, Farben, Rahmen und Elemente für diesen Widget-Typ.</small></div>${designs.length?`<div class="ws-simple-personal-list">${designs.map(item=>`<article><div><strong>${esc(item.name)}</strong><small>${esc(def(item.widgetType).label)}</small></div><button type="button" data-apply-personal-design="${esc(item.id)}">ANWENDEN</button><button class="danger" type="button" data-delete-personal-design="${esc(item.id)}" aria-label="Vorlage entfernen">×</button></article>`).join("")}</div>`:'<div class="ws-personal-design-empty">Noch keine eigene Vorlage gespeichert. Wenn dein Widget gut aussieht, kannst du den Look hier für später sichern.</div>'}</div></details>`;
}
function simpleColorLookHtml(){
 const custom=customPalettes();
 return `<details class="ws-simple-discovery ws-simple-color-look"><summary><span>MEIN FARBLOOK</span><small>${custom.length?`${custom.length} eigene Palette${custom.length===1?'':'n'}`:'Eigene Farben speichern'}</small></summary><div class="ws-simple-discovery-body"><div class="ws-simple-subhead"><span>EIGENE FARBEN</span><small>Einmal speichern, danach auf andere Widgets anwenden</small></div>${custom.length?`<div class="ws-palette-grid ws-simple-custom-palettes">${paletteButtons(custom.map(p=>'custom:'+p.id),'data-widget-palette')}</div>`:'<div class="ws-palette-empty">Noch keine eigene Farbpalette gespeichert.</div>'}<div class="ws-simple-color-form"><label><span>Name</span><input id="wsCustomPaletteName" maxlength="40" value="Mein Stream-Look" placeholder="z. B. Mein Stream-Look"></label><label><span>Hauptfarbe</span><input id="wsCustomPaletteAccent" type="color" value="#148cff"></label><label><span>Zweitfarbe</span><input id="wsCustomPaletteSecond" type="color" value="#0b5fb8"></label><label><span>Text</span><input id="wsCustomPaletteText" type="color" value="#f7faff"></label><button type="button" id="wsSaveCustomPalette">FARBLOOK SPEICHERN</button></div><small class="ws-library-note">Eigene Farblooks werden wie deine Vorlagen mit den Widget-Studio-Daten synchronisiert.</small></div></details>`;
}
function applySimpleDesignSearch(host){
 const input=$("#wsSimpleDesignSearch",host),q=String(state.simpleDesignQuery||"").trim().toLowerCase();if(input&&input.value!==state.simpleDesignQuery)input.value=state.simpleDesignQuery;
 const selector='[data-widget-layout],[data-widget-theme],[data-widget-palette],[data-widget-frame],[data-widget-look],[data-widget-background],[data-widget-typography]';let visible=0;
 $$(selector,host).forEach(btn=>{const hay=`${btn.textContent||""} ${btn.dataset.themeSearch||""} ${btn.dataset.widgetLayout||""} ${btn.dataset.widgetTheme||""} ${btn.dataset.widgetPalette||""} ${btn.dataset.widgetFrame||""}`.toLowerCase(),show=!q||hay.includes(q);btn.hidden=!show;if(show)visible++});
 $$('.ws-simple-discovery,.ws-simple-design-group',host).reverse().forEach(group=>{const candidates=$$(selector,group);if(!candidates.length)return;const has=candidates.some(btn=>!btn.hidden);group.hidden=!!q&&!has;if(q&&has&&group.tagName==='DETAILS')group.open=true});
 const empty=$("#wsSimpleDesignEmpty",host);if(empty)empty.hidden=!q||visible>0;
}
function bindSimpleWidgetQuickDesign(host){
 $$('[data-pro-design-filter]',host).forEach(btn=>btn.onclick=()=>setProDesignFilter(btn.dataset.proDesignFilter));
 applyProDesignFilterVisibility(host);
 $$('[data-widget-starter]',host).forEach(btn=>btn.onclick=()=>applyWidgetStarterPreset(btn.dataset.widgetStarter));
 $$('[data-widget-content-toggle]',host).forEach(btn=>btn.onclick=()=>toggleWidgetContentRole(btn.dataset.widgetContentToggle));
 $$('[data-widget-copy-preset]',host).forEach(btn=>btn.onclick=()=>applyWidgetQuickCopyPreset(btn.dataset.widgetCopyPreset));
 $$('[data-widget-value-format]',host).forEach(btn=>btn.onclick=()=>applyWidgetValueFormat(btn.dataset.widgetValueFormat));
 $$('[data-widget-value-size]',host).forEach(btn=>btn.onclick=()=>applyWidgetValueSize(btn.dataset.widgetValueSize));
 $$('[data-widget-progress-style]',host).forEach(btn=>btn.onclick=()=>applyWidgetProgressStyle(btn.dataset.widgetProgressStyle));
 $$('[data-widget-label-style]',host).forEach(btn=>btn.onclick=()=>applyWidgetLabelStyle(btn.dataset.widgetLabelStyle));
 $$('[data-widget-chat-count]',host).forEach(btn=>btn.onclick=()=>applyWidgetChatCount(btn.dataset.widgetChatCount));
 $$('[data-widget-chat-option]',host).forEach(btn=>btn.onclick=()=>toggleWidgetChatOption(btn.dataset.widgetChatOption));
 $$('[data-widget-layout]',host).forEach(btn=>btn.onclick=()=>applyWidgetLayoutPreset(btn.dataset.widgetLayout));
 $$('[data-widget-theme]',host).forEach(btn=>btn.onclick=()=>applyWidgetThemePack(btn.dataset.widgetTheme));
 $$('[data-widget-palette]',host).forEach(btn=>btn.onclick=()=>applyWidgetPalette(btn.dataset.widgetPalette));
 $$('[data-widget-frame]',host).forEach(btn=>btn.onclick=()=>applyWidgetFramePreset(btn.dataset.widgetFrame));
 $$('[data-widget-look]',host).forEach(btn=>btn.onclick=()=>applyWidgetLookPreset(btn.dataset.widgetLook));
 $$('[data-widget-background]',host).forEach(btn=>btn.onclick=()=>applyWidgetBackgroundPreset(btn.dataset.widgetBackground));
 $$('[data-widget-typography]',host).forEach(btn=>btn.onclick=()=>applyWidgetTypographyPreset(btn.dataset.widgetTypography));
 $$('[data-widget-animation]',host).forEach(btn=>btn.onclick=()=>applyWidgetAnimationPreset(btn.dataset.widgetAnimation));
 $$('[data-widget-effect]',host).forEach(btn=>btn.onclick=()=>applyWidgetEffectPreset(btn.dataset.widgetEffect));
 $$('[data-simple-widget-recipe]',host).forEach(btn=>btn.onclick=()=>applySimpleWidgetRecipe(btn.dataset.simpleWidgetRecipe));
 $$('[data-simple-open-pro]',host).forEach(btn=>btn.onclick=()=>setExperienceMode('pro'));
 const simpleDesignSearch=$("#wsSimpleDesignSearch",host);if(simpleDesignSearch)simpleDesignSearch.oninput=()=>{state.simpleDesignQuery=simpleDesignSearch.value;applySimpleDesignSearch(host)};
 const simpleSavePalette=$("#wsSaveCustomPalette",host);if(simpleSavePalette)simpleSavePalette.onclick=saveCustomPalette;
 const simpleSaveDesign=$("#wsSimpleSavePersonalDesign",host);if(simpleSaveDesign)simpleSaveDesign.onclick=savePersonalDesign;
 $$('[data-apply-personal-design]',host).forEach(btn=>btn.onclick=()=>{const item=customDesigns().find(x=>String(x.id)===String(btn.dataset.applyPersonalDesign));if(item)try{applyDesignPackage(item.design)}catch(e){message(e.message,"danger")}});
 $$('[data-delete-personal-design]',host).forEach(btn=>btn.onclick=()=>deletePersonalDesign(btn.dataset.deletePersonalDesign));
 const themeSearch=$("#wsThemeSearch",host);if(themeSearch)themeSearch.oninput=()=>{const q=themeSearch.value.trim().toLowerCase(),categories=$$("[data-theme-category]",host);let visible=0;categories.forEach(cat=>{let catVisible=0;$$('[data-widget-theme]',cat).forEach(btn=>{const show=!q||String(btn.dataset.themeSearch||"").includes(q);btn.hidden=!show;if(show){visible++;catVisible++}});$$('[data-theme-group]',cat).forEach(group=>{const groupVisible=$$('[data-widget-theme]',group).some(btn=>!btn.hidden);group.hidden=!groupVisible;if(q&&groupVisible)group.open=true});cat.hidden=catVisible===0;if(q&&catVisible)cat.open=true});const empty=$("#wsThemeEmpty",host);if(empty)empty.hidden=visible>0};
 applySimpleDesignSearch(host);
}
function renderSimpleWidgetQuickDesign(host){
 const starter=widgetStarterLibraryHtml(),layouts=widgetLayoutLibraryHtml(),content=widgetContentControlsHtml();
 const simpleFrames=["none","clean","soft","outline","glass","neon","hud","tech"];
 const simpleEffects=widgetEffectPresets.filter(item=>["calm","soft","stream","neon"].includes(item[0]));
 host.innerHTML=`${starter?`<div class="ws-global-design-block ws-library-template ws-simple-starter-block">${starter}</div>`:""}
 <div class="ws-global-design-block ws-library-template ws-simple-design-hub">
   <div class="ws-global-design-heading"><div><span>GRUNDDESIGNS</span><strong>6 schnelle Looks</strong></div><b>Einfach</b></div>
   <small>Starte mit einem klaren Grundlook. Weitere Layouts und Themen bleiben darunter verfügbar, ohne dich direkt zu überladen.</small>
   <label class="ws-simple-design-search"><span aria-hidden="true">⌕</span><input id="wsSimpleDesignSearch" type="search" placeholder="Design suchen: z. B. HUD, Halloween, Blau, Neon…" autocomplete="off"><small>Durchsucht Looks, Layouts, Themes, Farben und Rahmen.</small></label>
   <div id="wsSimpleDesignEmpty" class="ws-simple-design-empty" hidden>Kein passendes Design gefunden. Lösche den Suchbegriff oder öffne die komplette Bibliothek.</div>
   <div class="ws-style-preset-grid ws-simple-base-look-grid">${widgetPresetButtons(widgetLookPresets,"data-widget-look")}</div>
   <details class="ws-simple-discovery">
     <summary><span>MEHR DESIGNS ENTDECKEN</span><small>Layouts, Game Themes, Saison & Specials</small></summary>
     <div class="ws-simple-discovery-body">${layouts||'<div class="ws-library-note">Für diesen Widget-Typ gibt es keine zusätzlichen Layoutvarianten.</div>'}<div class="ws-simple-theme-wrap"><div class="ws-simple-subhead"><span>THEMENWELTEN</span><small>Gaming, Events, Specials und Creator-Looks</small></div>${themePackLibraryHtml()}</div></div>
   </details>
 </div>
 ${simpleWidgetFocusHtml()?`<div class="ws-global-design-block ws-library-content ws-simple-focus-card">${simpleWidgetFocusHtml()}</div>`:""}
 ${content?`<div class="ws-global-design-block ws-library-content ws-simple-content-library">${content}</div>`:""}
 <div class="ws-global-design-block ws-library-design ws-simple-design-essentials">
   <div class="ws-global-design-heading"><div><span>DESIGN</span><strong>Farbe & Rahmen</strong></div><b>Empfohlen</b></div>
   <small>Die wichtigsten Entscheidungen zuerst. Alle weiteren Paletten und Rahmen findest du darunter aufgeklappt.</small>
   <div class="ws-simple-design-group"><div class="ws-simple-subhead"><span>EMPFOHLENE FARBEN</span><small>Gut lesbar im Stream</small></div><div class="ws-palette-grid">${paletteButtons(recommendedPaletteKeys.slice(0,8),'data-widget-palette')}</div></div>
   <div class="ws-simple-design-group"><div class="ws-simple-subhead"><span>SCHNELLE RAHMEN</span><small>Von clean bis Gaming-HUD</small></div><div class="ws-frame-preset-grid">${frameButtons(simpleFrames,'data-widget-frame')}</div></div>
   <details class="ws-simple-discovery"><summary><span>ALLE FARBEN & RAHMEN</span><small>Komplette Bibliothek kategorisiert</small></summary><div class="ws-simple-discovery-body">${paletteLibraryHtml('data-widget-palette',false)}${frameLibraryHtml('data-widget-frame')}</div></details>
   <details class="ws-simple-discovery"><summary><span>WEITERE DESIGNOPTIONEN</span><small>Hintergrund & Schrift</small></summary><div class="ws-simple-discovery-body"><div class="ws-simple-subhead"><span>HINTERGRUND</span><small>Fläche & Transparenz</small></div><div class="ws-style-preset-grid ws-style-preset-grid-compact">${widgetPresetButtons(widgetBackgroundPresets,'data-widget-background')}</div><div class="ws-simple-subhead"><span>SCHRIFTSTIL</span><small>Lesbarkeit & Charakter</small></div><div class="ws-style-preset-grid ws-style-preset-grid-compact">${widgetPresetButtons(widgetTypographyPresets,'data-widget-typography')}</div></div></details>
 </div>
 ${simpleColorLookHtml()}
 ${simplePersonalDesignHtml()}
 <div class="ws-global-design-block ws-library-effects ws-simple-effects-block">
   <div class="ws-global-design-heading"><div><span>EFFEKTE</span><strong>Bewegung & Stärke</strong></div><b>Einfach</b></div>
   <small>Wähle zuerst die Bewegung und danach eine Stärke. Exakte Glow-/Shadow-Werte bleiben bewusst im Profi-Modus.</small>
   <div class="ws-simple-design-group"><div class="ws-simple-subhead"><span>ANIMATION</span><small>Wie das Widget reagiert</small></div><div class="ws-style-preset-grid ws-style-preset-grid-compact">${widgetPresetButtons(widgetAnimationPresets,'data-widget-animation')}</div></div>
   <div class="ws-simple-design-group"><div class="ws-simple-subhead"><span>EFFEKSTÄRKE</span><small>Von ruhig bis Neon</small></div><div class="ws-style-preset-grid">${widgetPresetButtons(simpleEffects,'data-widget-effect')}</div></div>
 </div>`;
 bindSimpleWidgetQuickDesign(host);
}
function renderWidgetQuickDesign(){
 const host=$("#wsWidgetQuickDesign");if(!host||!state.config)return;
 if(state.experienceMode==="simple"){renderSimpleWidgetQuickDesign(host);return}
 const elements=state.config.elements||[],accent=normalizeHex(elements.find(e=>normalizeHex(e.style?.borderColor,null))?.style?.borderColor,"#148cff");
 const firstText=elements.find(e=>e.type==="text"||e.type==="counter"||e.type==="chat"),font=firstText?.style?.fontFamily||"Inter";
 const firstFrame=elements.find(frameCapable),glow=Math.round(Number(firstFrame?.style?.glowBlur||0)),shadow=Math.round(Number(firstFrame?.style?.shadowBlur||0)),radius=Math.round(Number(firstFrame?.style?.borderRadius||0));
 const avgOpacity=elements.length?Math.round(elements.reduce((sum,e)=>sum+Number(e.opacity??1),0)/elements.length*100):100;
 const custom=customPalettes(),designs=customDesigns().filter(x=>String(x.widgetType)===String(state.widget?.widget_type));
 host.innerHTML=`${proDesignFilterHtml()}${widgetStarterLibraryHtml()?`<div class="ws-global-design-block ws-library-template ws-starter-library-block ws-pro-design-group" data-pro-design-group="start">${widgetStarterLibraryHtml()}</div>`:""}${widgetContentControlsHtml()?`<div class="ws-global-design-block ws-library-content ws-widget-content-controls ws-pro-design-group" data-pro-design-group="start">${widgetContentControlsHtml()}</div>`:""}<div class="ws-global-design-block ws-library-template ws-layout-library-block ws-pro-design-group" data-pro-design-group="start">
   ${widgetLayoutLibraryHtml()}
 </div>
 <div class="ws-global-design-block ws-theme-library-block ws-library-template ws-pro-design-group" data-pro-design-group="themes">
   <div class="ws-global-design-heading"><div><span>THEMENWELTEN</span><strong>Event-, Gaming- & Special-Looks</strong></div><b>${widgetThemeCategories.reduce((sum,cat)=>sum+cat.packs.length,0)} Looks</b></div>
   <small>Ein Klick gestaltet das komplette Widget. Saison- und Wetter-Looks sind reine Designs; Comic/Fantasy nutzt ausschließlich eigene, generische Stilwelten.</small>
   ${themePackLibraryHtml()}
 </div>
 <div class="ws-global-design-block ws-color-library-block ws-library-design ws-pro-design-group" data-pro-design-group="appearance">
   <div class="ws-global-design-heading"><div><span>FARBWELT</span><strong>Farbe auswählen</strong></div><b>${paletteChoices.length}+ Farben</b></div>
   <small>Empfohlene Farben stehen zuerst. Öffne danach nur die Kategorie, die zu deinem Stream passt.</small>
   ${paletteLibraryHtml('data-widget-palette',true)}
   <details class="ws-custom-color-builder">
     <summary><span>＋ Eigene Farbpalette erstellen</span><small>3 Farben speichern und wiederverwenden</small></summary>
     <div class="ws-custom-color-body">
       <label class="ws-field"><span>Name</span><input id="wsCustomPaletteName" type="text" maxlength="40" placeholder="z. B. Mein Stream"></label>
       <div class="ws-custom-color-pickers">
         <label><span>Hauptfarbe</span><input id="wsCustomPaletteAccent" type="color" value="${accent}"><input id="wsCustomPaletteAccentHex" type="text" value="${accent.toUpperCase()}" maxlength="7"></label>
         <label><span>Zweitfarbe</span><input id="wsCustomPaletteSecond" type="color" value="#20d4e6"><input id="wsCustomPaletteSecondHex" type="text" value="#20D4E6" maxlength="7"></label>
         <label><span>Textfarbe</span><input id="wsCustomPaletteText" type="color" value="#f4f8ff"><input id="wsCustomPaletteTextHex" type="text" value="#F4F8FF" maxlength="7"></label>
       </div>
       <button class="ws-library-primary" id="wsSaveCustomPalette" type="button">FARBPALETTE SPEICHERN</button>
       ${custom.length?`<div class="ws-custom-library-list">${custom.map(p=>`<div><i style="--swatch:${p.accent};--swatch2:${p.second}"></i><span>${esc(p.label)}</span><button type="button" data-delete-custom-palette="${esc(p.id)}" title="Palette löschen">×</button></div>`).join("")}</div>`:""}
     </div>
   </details>
   <div class="ws-global-color-control ws-global-color-control-v2">
     <div><span>Schnelle Einzelfarbe</span><small>Nur die Akzentfarbe ändern</small></div>
     <input id="wsWidgetAccentColor" type="color" value="${accent}" aria-label="Eigene Akzentfarbe wählen">
     <input id="wsWidgetAccentHex" type="text" value="${accent.toUpperCase()}" maxlength="7" spellcheck="false" aria-label="Eigene Akzentfarbe als HEX">
   </div>
 </div>
 <div class="ws-global-design-block ws-library-design ws-pro-design-group" data-pro-design-group="appearance">
   <div class="ws-global-design-heading"><div><span>LOOK</span><strong>Gesamtstil</strong></div><b>6 Presets</b></div>
   <small>Ein Klick passt Rahmen, Schatten und Glow für das ganze Widget an. Danach kannst du weiter feinjustieren.</small>
   <div class="ws-style-preset-grid">${widgetPresetButtons(widgetLookPresets,"data-widget-look")}</div>
 </div>
 <div class="ws-global-design-block ws-library-design ws-pro-design-group" data-pro-design-group="appearance">
   <div class="ws-global-design-heading"><div><span>HINTERGRUND</span><strong>Fläche & Verlauf</strong></div><b>6 Looks</b></div>
   <small>Transparent ist ideal für Overlays. Dark, Glass und Gradient geben dem Widget mehr Präsenz.</small>
   <div class="ws-style-preset-grid ws-style-preset-grid-compact">${widgetPresetButtons(widgetBackgroundPresets,"data-widget-background")}</div>
 </div>
 <div class="ws-global-design-block ws-library-design ws-pro-design-group" data-pro-design-group="appearance">
   <div class="ws-global-design-heading"><div><span>RAHMEN</span><strong>Rahmen-Stil</strong></div><b>${framePresets.length} Stile</b></div>
   <small>Von clean über Gaming bis Saison/Fantasy – alle Rahmen bleiben frei mit Farbe, Dicke, Radius und Glow kombinierbar.</small>
   ${frameLibraryHtml('data-widget-frame')}
 </div>
 <div class="ws-global-design-block ws-library-design ws-pro-design-group" data-pro-design-group="appearance">
   <div class="ws-global-design-heading"><div><span>SCHRIFT</span><strong>Typografie-Stile</strong></div><b>6 Presets</b></div>
   <small>Wähle einen fertigen Stil oder darunter eine einzelne Schriftart.</small>
   <div class="ws-style-preset-grid ws-style-preset-grid-compact">${widgetPresetButtons(widgetTypographyPresets,"data-widget-typography")}</div>
   <label class="ws-field"><span>Schriftart</span><select id="wsWidgetFont">${fontOptions.map(([v,l])=>`<option value="${esc(v)}" ${v===font?"selected":""}>${esc(l)}</option>`).join("")}</select></label>
 </div>
 <div class="ws-global-design-block ws-library-effects ws-pro-design-group" data-pro-design-group="motion">
   <div class="ws-global-design-heading"><div><span>ANIMATION</span><strong>Bewegung im Stream</strong></div><b>5 Presets</b></div>
   <small>„Ruhig“ ist die sichere Empfehlung. Pop und Pulse eignen sich besonders für Counter und Alerts.</small>
   <div class="ws-style-preset-grid ws-style-preset-grid-compact">${widgetPresetButtons(widgetAnimationPresets,"data-widget-animation")}</div>
 </div>
 <div class="ws-global-design-block ws-library-effects ws-pro-design-group" data-pro-design-group="motion">
   <div class="ws-global-design-heading"><div><span>EFFEKTE</span><strong>Glow & Schatten</strong></div><b>${widgetEffectPresets.length} Presets</b></div>
   <small>Effektstärke separat vom Rahmen wählen – von ruhig bis Electric.</small>
   <div class="ws-style-preset-grid">${widgetPresetButtons(widgetEffectPresets,"data-widget-effect")}</div>
 </div>
 <div class="ws-global-design-block ws-library-pro ws-pro-design-group" data-pro-design-group="motion">
   <div class="ws-global-design-heading"><div><span>FEINABSTIMMUNG</span><strong>Radius, Glow, Schatten & Sichtbarkeit</strong></div></div>
   <div class="ws-quick-sliders"><label><span>Radius <b id="wsQuickRadiusValue">${radius}px</b></span><input id="wsQuickRadius" type="range" min="0" max="80" value="${Math.min(80,radius)}"></label><label><span>Glow <b id="wsQuickGlowValue">${glow}px</b></span><input id="wsQuickGlow" type="range" min="0" max="80" value="${glow}"></label><label><span>Schatten <b id="wsQuickShadowValue">${shadow}px</b></span><input id="wsQuickShadow" type="range" min="0" max="80" value="${shadow}"></label><label><span>Sichtbarkeit <b id="wsQuickOpacityValue">${avgOpacity}%</b></span><input id="wsQuickOpacity" type="range" min="10" max="100" value="${Math.max(10,avgOpacity)}"></label></div>
 </div>
 <div class="ws-global-design-block ws-personal-design-block ws-library-template ws-pro-design-group" data-pro-design-group="personal">
   <div class="ws-global-design-heading"><div><span>EIGENE VORLAGEN</span><strong>Speichern, hochladen, wiederverwenden</strong></div><b>${designs.length}/${MAX_CUSTOM_DESIGNS}</b></div>
   <small>Speichere dein aktuelles Widget-Layout oder importiere ein cfs_zockt Design als JSON. Kein HTML/JavaScript wird ausgeführt.</small>
   <div class="ws-personal-design-actions">
     <button type="button" id="wsSavePersonalDesign">ALS VORLAGE SPEICHERN</button>
     <button type="button" id="wsCheckDesign">DESIGN PRÜFEN</button>
     <button type="button" id="wsCheckImages">BILDER PRÜFEN</button>
     <button type="button" id="wsDownloadQuality">PRÜFBERICHT ↓</button>
     <button type="button" id="wsExportDesign">PRÜFEN & EXPORTIEREN</button>
     <label class="ws-design-upload">DESIGN HOCHLADEN<input id="wsDesignImport" type="file" accept=".json,.cfs-widget.json,application/json"></label>
   </div>
   <div id="wsOutputAudit" class="cfs-r41-widget-result" role="status" aria-live="polite" hidden></div>
   <div id="wsMediaAudit" class="cfs-r41-widget-result cfs-r47-media-audit" role="status" aria-live="polite" hidden></div>
   <div id="wsExportGate" class="cfs-r41-widget-result cfs-r48-export-gate" role="status" aria-live="polite" hidden></div>
   ${designs.length?`<div class="ws-personal-design-list">${designs.map(item=>`<article><div><span>${esc(item.name)}</span><small>${esc(def(item.widgetType).label)}</small></div><button type="button" data-apply-personal-design="${esc(item.id)}">ANWENDEN</button><button class="danger" type="button" data-delete-personal-design="${esc(item.id)}">×</button></article>`).join("")}</div>`:'<div class="ws-personal-design-empty">Noch keine eigene Vorlage gespeichert. Dein aktueller Look kann hier direkt als Vorlage abgelegt werden.</div>'}
   <div class="ws-library-note">Eigene Bilder kannst du weiterhin bei einem <b>Bild-Element</b> als PNG/JPG/WebP/GIF hochladen.</div>
 </div>`;
 $$("[data-widget-starter]",host).forEach(btn=>btn.onclick=()=>applyWidgetStarterPreset(btn.dataset.widgetStarter));
 $$("[data-widget-content-toggle]",host).forEach(btn=>btn.onclick=()=>toggleWidgetContentRole(btn.dataset.widgetContentToggle));
 $$("[data-widget-copy-preset]",host).forEach(btn=>btn.onclick=()=>applyWidgetQuickCopyPreset(btn.dataset.widgetCopyPreset));
 $$("[data-widget-value-format]",host).forEach(btn=>btn.onclick=()=>applyWidgetValueFormat(btn.dataset.widgetValueFormat));
 $$("[data-widget-value-size]",host).forEach(btn=>btn.onclick=()=>applyWidgetValueSize(btn.dataset.widgetValueSize));
 $$("[data-widget-progress-style]",host).forEach(btn=>btn.onclick=()=>applyWidgetProgressStyle(btn.dataset.widgetProgressStyle));
 $$("[data-widget-label-style]",host).forEach(btn=>btn.onclick=()=>applyWidgetLabelStyle(btn.dataset.widgetLabelStyle));
 $$("[data-widget-chat-count]",host).forEach(btn=>btn.onclick=()=>applyWidgetChatCount(btn.dataset.widgetChatCount));
 $$("[data-widget-chat-option]",host).forEach(btn=>btn.onclick=()=>toggleWidgetChatOption(btn.dataset.widgetChatOption));
 $$("[data-widget-layout]",host).forEach(btn=>btn.onclick=()=>applyWidgetLayoutPreset(btn.dataset.widgetLayout));
 $$("[data-widget-theme]",host).forEach(btn=>btn.onclick=()=>applyWidgetThemePack(btn.dataset.widgetTheme));
 const themeSearch=$("#wsThemeSearch",host);if(themeSearch)themeSearch.oninput=()=>{const q=themeSearch.value.trim().toLowerCase(),categories=$$("[data-theme-category]",host);let visible=0;categories.forEach(cat=>{let catVisible=0;$$('[data-widget-theme]',cat).forEach(btn=>{const show=!q||String(btn.dataset.themeSearch||"").includes(q);btn.hidden=!show;if(show){visible++;catVisible++}});$$('[data-theme-group]',cat).forEach(group=>{const groupVisible=$$('[data-widget-theme]',group).some(btn=>!btn.hidden);group.hidden=!groupVisible;if(q&&groupVisible)group.open=true});cat.hidden=catVisible===0;if(q&&catVisible)cat.open=true});const empty=$("#wsThemeEmpty",host);if(empty)empty.hidden=visible>0};
 $$("[data-widget-palette]",host).forEach(btn=>btn.onclick=()=>applyWidgetPalette(btn.dataset.widgetPalette));
 $$("[data-widget-frame]",host).forEach(btn=>btn.onclick=()=>applyWidgetFramePreset(btn.dataset.widgetFrame));
 $$("[data-widget-look]",host).forEach(btn=>btn.onclick=()=>applyWidgetLookPreset(btn.dataset.widgetLook));
 $$("[data-widget-background]",host).forEach(btn=>btn.onclick=()=>applyWidgetBackgroundPreset(btn.dataset.widgetBackground));
 $$("[data-widget-typography]",host).forEach(btn=>btn.onclick=()=>applyWidgetTypographyPreset(btn.dataset.widgetTypography));
 $$("[data-widget-animation]",host).forEach(btn=>btn.onclick=()=>applyWidgetAnimationPreset(btn.dataset.widgetAnimation));
 $$("[data-widget-effect]",host).forEach(btn=>btn.onclick=()=>applyWidgetEffectPreset(btn.dataset.widgetEffect));
 const picker=$("#wsWidgetAccentColor",host),hex=$("#wsWidgetAccentHex",host);if(picker)picker.onchange=()=>{if(applyWidgetCustomColor(picker.value)&&hex)hex.value=picker.value.toUpperCase()};if(hex)hex.onchange=()=>{const value=normalizeHex(hex.value,null);if(!value){message("Bitte eine HEX-Farbe wie #148CFF eingeben.","warn");renderWidgetQuickDesign();return}if(applyWidgetCustomColor(value)&&picker)picker.value=value};
 [["Accent","AccentHex"],["Second","SecondHex"],["Text","TextHex"]].forEach(([pickId,hexId])=>{const cp=$("#wsCustomPalette"+pickId,host),ch=$("#wsCustomPalette"+hexId,host);if(cp&&ch){cp.oninput=()=>ch.value=cp.value.toUpperCase();ch.onchange=()=>{const value=normalizeHex(ch.value,null);if(!value){message("Ungültige HEX-Farbe.","warn");ch.value=cp.value.toUpperCase();return}cp.value=value;ch.value=value.toUpperCase()}}});
 $("#wsSaveCustomPalette",host).onclick=saveCustomPalette;
 $$("[data-delete-custom-palette]",host).forEach(btn=>btn.onclick=()=>deleteCustomPalette(btn.dataset.deleteCustomPalette));
 const fontSelect=$("#wsWidgetFont",host);if(fontSelect)fontSelect.onchange=()=>applyWidgetFont(fontSelect.value);
 [["Radius","radius"],["Glow","glow"],["Shadow","shadow"],["Opacity","opacity"]].forEach(([id,prop])=>{const input=$("#wsQuick"+id,host),out=$("#wsQuick"+id+"Value",host);if(!input)return;input.oninput=()=>{if(out)out.textContent=input.value+(prop==="opacity"?"%":"px")};input.onchange=()=>applyWidgetGlobalStyle(prop,input.value)});
 $("#wsSavePersonalDesign",host).onclick=savePersonalDesign;
 $("#wsCheckDesign",host).onclick=checkCurrentWidgetDesign;
 $("#wsCheckImages",host).onclick=checkWidgetImageFiles;
 $("#wsDownloadQuality",host).onclick=downloadWidgetQuality;
 $("#wsExportDesign",host).onclick=exportCurrentDesign;
 $("#wsDesignImport",host).onchange=e=>{importDesignFile(e.target.files?.[0]);e.target.value=""};
 $$("[data-apply-personal-design]",host).forEach(btn=>btn.onclick=()=>{const item=customDesigns().find(x=>String(x.id)===String(btn.dataset.applyPersonalDesign));if(item)try{applyDesignPackage(item.design)}catch(e){message(e.message,"danger")}});
 $$("[data-delete-personal-design]",host).forEach(btn=>btn.onclick=()=>deletePersonalDesign(btn.dataset.deletePersonalDesign));
}
function normalizeHex(value,fallback){return /^#[0-9a-f]{6}$/i.test(String(value||""))?value:fallback}

// ===== Creator Media Studio · nicht-destruktive Bildbearbeitung =====
function ensureImageEditDefaults(e){
 if(!e||e.type!=="image")return null;e.style=e.style||{};e.data=e.data||{};
 const defaults={objectFit:"cover",objectPositionX:50,objectPositionY:50,imageScale:1,brightness:100,contrast:100,saturation:100,grayscale:0,blur:0,imageMask:"none"};
 Object.entries(defaults).forEach(([key,value])=>{if(e.style[key]==null)e.style[key]=value});
 return e;
}
function imageAssetMeta(e){if(!e)return null;const id=String(e.data?.assetId||"");return (state.assets||[]).find(a=>id&&String(a.id)===id)||(state.assets||[]).find(a=>e.data?.src&&String(a.url)===String(e.data.src))||null}
function imageSourceSize(e){const asset=imageAssetMeta(e),w=Number(e?.data?.sourceWidth||asset?.width||0),h=Number(e?.data?.sourceHeight||asset?.height||0);return w>0&&h>0?{width:w,height:h}:null}
function imageFilterPresetValues(key){return {original:{brightness:100,contrast:100,saturation:100,grayscale:0,blur:0},clear:{brightness:105,contrast:112,saturation:112,grayscale:0,blur:0},soft:{brightness:106,contrast:94,saturation:90,grayscale:0,blur:.4},vivid:{brightness:102,contrast:122,saturation:138,grayscale:0,blur:0},mono:{brightness:100,contrast:112,saturation:0,grayscale:100,blur:0}}[key]||null}
function imageMaskClip(mask){return mask==="hex"?"polygon(25% 4%,75% 4%,100% 50%,75% 96%,25% 96%,0 50%)":mask==="diamond"?"polygon(50% 0,100% 50%,50% 100%,0 50%)":mask==="circle"?"circle(50% at 50% 50%)":"none"}
function setImageEditDraft(key,value){const e=ensureImageEditDefaults(getSelected());if(!e)return;const n=Number(value);if(key==="imageScale")e.style.imageScale=Math.max(1,Math.min(3,n));else if(key==="objectPositionX"||key==="objectPositionY")e.style[key]=Math.max(0,Math.min(100,n));else if(key==="brightness"||key==="contrast"||key==="saturation")e.style[key]=Math.max(0,Math.min(300,n));else if(key==="grayscale")e.style.grayscale=Math.max(0,Math.min(100,n));else if(key==="blur")e.style.blur=Math.max(0,Math.min(40,n));else if(key==="opacity")e.opacity=Math.max(0,Math.min(1,n/100));else if(key==="rotation")e.rotation=Math.max(-360,Math.min(360,n));else if(key==="borderRadius")e.style.borderRadius=Math.max(0,Math.min(500,n));else if(key==="borderWidth")e.style.borderWidth=Math.max(0,Math.min(20,n));else if(key==="shadowBlur")e.style.shadowBlur=Math.max(0,Math.min(80,n));renderCanvas();renderImageEditor()}
function commitImageEdit(key,value){setImageEditDraft(key,value);commitChange();renderImageEditor()}
function applyImageFit(value){const e=ensureImageEditDefaults(getSelected());if(!e)return;e.style.objectFit=["cover","contain","fill"].includes(value)?value:"cover";commitChange();renderImageEditor()}
function applyImageAspect(key){const e=ensureImageEditDefaults(getSelected());if(!e)return;let ratio=null;if(key==="original"){const source=imageSourceSize(e);if(source)ratio=source.width/source.height}else if(key==="square")ratio=1;else if(key==="landscape")ratio=16/9;else if(key==="portrait")ratio=9/16;else if(key==="social")ratio=4/5;if(!ratio){message("Das Originalformat ist für dieses Bild nicht verfügbar.","notice");return}const width=Math.max(20,Number(e.size?.width)||200);e.size.height=Math.max(20,Math.round(width/ratio));e.style.objectFit="cover";commitChange();renderImageEditor()}
function applyImageFilterPreset(key){const e=ensureImageEditDefaults(getSelected()),preset=imageFilterPresetValues(key);if(!e||!preset)return;Object.assign(e.style,preset);commitChange();renderImageEditor()}
function applyImageMask(key){const e=ensureImageEditDefaults(getSelected());if(!e)return;const mask=["none","rounded","circle","hex","diamond"].includes(key)?key:"none";e.style.imageMask=mask;if(mask==="none")e.style.borderRadius=0;else if(mask==="rounded")e.style.borderRadius=Math.max(28,Number(e.style.borderRadius||0));else if(mask==="circle")e.style.borderRadius=999;else e.style.borderRadius=0;commitChange();renderImageEditor()}
function resetImageAdjustments(){const e=ensureImageEditDefaults(getSelected());if(!e)return;Object.assign(e.style,{objectFit:"cover",objectPositionX:50,objectPositionY:50,imageScale:1,brightness:100,contrast:100,saturation:100,grayscale:0,blur:0,imageMask:"none",borderRadius:0});commitChange();renderImageEditor();message("Bildanpassungen zurückgesetzt.","success")}
function imageEditorValue(id,value,suffix=""){const input=$(id),out=$(id+"Value");if(input)input.value=String(value);if(out)out.textContent=`${value}${suffix}`}
function renderImageEditorPreview(){const e=ensureImageEditDefaults(getSelected()),host=$("#wsImageEditorPreview");if(!e||!host)return;const box={width:520,height:320},ew=Math.max(1,Number(e.size?.width)||200),eh=Math.max(1,Number(e.size?.height)||120),scale=Math.min((box.width-40)/ew,(box.height-40)/eh,1.5),cloneEl=clone(e);cloneEl.position={x:Math.round((box.width-ew*scale)/2),y:Math.round((box.height-eh*scale)/2)};cloneEl.size={width:Math.round(ew*scale),height:Math.round(eh*scale)};cloneEl.rotation=Number(e.rotation||0);host.style.width=box.width+"px";host.style.height=box.height+"px";host.innerHTML=CFSWidgetRenderer.renderElement(cloneEl,runtimeData(state.config),{prefix:"ws-media-preview",animate:false});const title=$("#wsImageEditorName"),meta=$("#wsImageEditorMeta");if(title)title.textContent=e.name||"Eigenes Bild";if(meta)meta.textContent=`${Math.round(ew)} × ${Math.round(eh)} · ${e.style.objectFit==="cover"?"Crop":"Einpassen"} · ${Math.round(Number(e.style.imageScale||1)*100)}%`;}
function renderImageEditor(){const e=ensureImageEditDefaults(getSelected());if(!e||e.type!=="image")return;imageEditorValue("#wsImageZoom",Math.round(Number(e.style.imageScale||1)*100),"%");imageEditorValue("#wsImagePosX",Math.round(Number(e.style.objectPositionX??50)),"%");imageEditorValue("#wsImagePosY",Math.round(Number(e.style.objectPositionY??50)),"%");imageEditorValue("#wsImageBrightness",Math.round(Number(e.style.brightness??100)),"%");imageEditorValue("#wsImageContrast",Math.round(Number(e.style.contrast??100)),"%");imageEditorValue("#wsImageSaturation",Math.round(Number(e.style.saturation??100)),"%");imageEditorValue("#wsImageGrayscale",Math.round(Number(e.style.grayscale??0)),"%");imageEditorValue("#wsImageBlur",Number(e.style.blur??0),"px");imageEditorValue("#wsImageOpacity",Math.round(Number(e.opacity??1)*100),"%");imageEditorValue("#wsImageRotation",Math.round(Number(e.rotation||0)),"°");imageEditorValue("#wsImageRadius",Math.round(Number(e.style.borderRadius||0)),"px");imageEditorValue("#wsImageBorder",Math.round(Number(e.style.borderWidth||0)),"px");imageEditorValue("#wsImageShadow",Math.round(Number(e.style.shadowBlur||0)),"px");$$('[data-image-fit]',$("#wsImageEditorModal")).forEach(b=>b.classList.toggle("active",b.dataset.imageFit===e.style.objectFit));$$('[data-image-mask]',$("#wsImageEditorModal")).forEach(b=>b.classList.toggle("active",b.dataset.imageMask===String(e.style.imageMask||"none")));renderImageEditorPreview()}
function openImageEditor(){const e=getSelected();if(!e||e.type!=="image"){message("Wähle zuerst ein Bild-Element aus.","warn");return}ensureImageEditDefaults(e);renderImageEditor();showModal("#wsImageEditorModal","[data-action=\"close-image-editor\"]")}
function closeImageEditor(){hideModal("#wsImageEditorModal")}
function applyProp(prop,value){
 const e=getSelected();if(!e)return;const num=Number(value);e.style=e.style||{};
 if(prop==="Name")e.name=value;
 else if(prop==="X")e.position.x=num;
 else if(prop==="Y")e.position.y=num;
 else if(prop==="Breite")e.size.width=Math.max(1,num);
 else if(prop==="Höhe")e.size.height=Math.max(1,num);
 else if(prop==="Rotation")e.rotation=Math.max(-360,Math.min(360,num));
 else if(prop==="Ebene")e.zIndex=Math.max(-1000,Math.min(1000,Math.round(num)));
 else if(prop==="Deckkraft")e.opacity=Math.max(0,Math.min(1,num/100));
 else if(prop==="Transparenz")e.opacity=Math.max(0,Math.min(1,1-num/100));
 else if(prop==="Padding"&&(e.type==="text"||e.type==="counter"||e.type==="chat"))e.style.padding=Math.max(0,Math.min(100,num));
 else if(prop==="Text"&&e.type==="text")e.data.text=value;
 else if(prop==="Format"&&e.type==="counter")e.data.format=value;
 else if(prop==="Schnellbindung"&&(e.type==="text"||e.type==="counter")){if(value!=="custom"){if(e.type==="text")e.data.text=value;else e.data.format=value}}
 else if(prop==="Schriftart"&&(e.type==="text"||e.type==="counter"||e.type==="chat"))e.style.fontFamily=value;
 else if(prop==="Schriftgröße"&&(e.type==="text"||e.type==="counter"||e.type==="chat"))e.style.fontSize=e.type==="chat"?Math.max(9,Math.min(64,num)):Math.max(8,Math.min(200,num));
 else if(prop==="Gewicht"&&(e.type==="text"||e.type==="counter"||e.type==="chat"))e.style.fontWeight=Math.max(100,Math.min(900,num));
 else if(prop==="Zeichenabstand"&&(e.type==="text"||e.type==="counter"))e.style.letterSpacing=Math.max(-8,Math.min(30,num));
 else if(prop==="Schreibweise"&&(e.type==="text"||e.type==="counter"))e.style.textTransform=value;
 else if(prop==="Ausrichtung"&&(e.type==="text"||e.type==="counter"))e.style.textAlign=value;
 else if(prop==="Nachrichten"&&e.type==="chat")e.data.maxMessages=Math.max(1,Math.min(12,Math.round(num)));
 else if(prop==="Avatare"&&e.type==="chat")e.data.showAvatar=value==="yes";
 else if(prop==="Zeitstempel"&&e.type==="chat")e.data.showTimestamp=value==="yes";
 else if(prop==="Chat-Richtung"&&e.type==="chat")e.data.newestAtBottom=value!=="top";
 else if(prop==="Avatargröße"&&e.type==="chat")e.style.avatarSize=Math.max(18,Math.min(80,num));
 else if(prop==="Nachrichtenabstand"&&e.type==="chat")e.style.gap=Math.max(0,Math.min(40,num));
 else if(prop==="Username-Farbe"&&e.type==="chat")e.style.usernameColor=value;
 else if(prop==="Nachrichtenfarbe"&&e.type==="chat")e.style.messageColor=value;
 else if(prop==="Bot-Farbe"&&e.type==="chat")e.style.botColor=value;
 else if(prop==="Nachrichtenbox"&&e.type==="chat")e.style.messageBackground=value;
 else if(prop==="Chat-Hintergrund"&&e.type==="chat")e.style.backgroundColor=value;
 else if((prop==="Farbe"||prop==="Textfarbe")&&(e.type==="text"||e.type==="counter"))e.style.color=value;
 else if(prop==="Hintergrundfarbe"&&(e.type==="text"||e.type==="counter"||e.type==="chat"))e.style.backgroundColor=value;
 else if(prop==="Akzentfarbe"&&frameCapable(e)){e.style.borderColor=value;e.style.glowColor=value;if(e.type==="progress")e.style.fillColor=value}
 else if(prop==="Füllfarbe"&&e.type==="progress")e.style.fillColor=value;
 else if(prop==="Füllung"&&(e.type==="progress"||e.type==="shape"))e.style.gradientEnabled=value==="gradient";
 else if(prop==="Verlauf Start"&&(e.type==="progress"||e.type==="shape"))e.style.gradientFrom=value;
 else if(prop==="Verlauf Ende"&&(e.type==="progress"||e.type==="shape"))e.style.gradientTo=value;
 else if(prop==="Verlauf Winkel"&&(e.type==="progress"||e.type==="shape"))e.style.gradientAngle=Math.max(0,Math.min(360,num));
 else if(prop==="Hintergrund"&&(e.type==="progress"||e.type==="shape"))e.style.backgroundColor=value;
 else if(prop==="Radius"&&frameCapable(e))e.style.borderRadius=Math.max(0,Math.min(500,num));
 else if(prop==="Form"&&e.type==="shape")e.data.shape=value;
 else if(prop==="Randfarbe"&&frameCapable(e))e.style.borderColor=value;
 else if((prop==="Randbreite"||prop==="Rahmendicke")&&frameCapable(e))e.style.borderWidth=Math.max(0,Math.min(20,num));
 else if(prop==="Randstil"&&frameCapable(e))e.style.borderStyle=value;
 else if(prop==="Bildmodus"&&e.type==="image")e.style.objectFit=value;
 else if(prop==="Bild Fokus X"&&e.type==="image")e.style.objectPositionX=Math.max(0,Math.min(100,num));
 else if(prop==="Bild Fokus Y"&&e.type==="image")e.style.objectPositionY=Math.max(0,Math.min(100,num));
 else if(prop==="Bild Zoom"&&e.type==="image")e.style.imageScale=Math.max(1,Math.min(3,num));
 else if(prop==="Bildhelligkeit"&&e.type==="image")e.style.brightness=Math.max(0,Math.min(300,num));
 else if(prop==="Bildkontrast"&&e.type==="image")e.style.contrast=Math.max(0,Math.min(300,num));
 else if(prop==="Bildsättigung"&&e.type==="image")e.style.saturation=Math.max(0,Math.min(300,num));
 else if(prop==="Bildgraustufe"&&e.type==="image")e.style.grayscale=Math.max(0,Math.min(100,num));
 else if(prop==="Bildweichzeichnung"&&e.type==="image")e.style.blur=Math.max(0,Math.min(40,num));
 else if(prop==="Bildmaske"&&e.type==="image")e.style.imageMask=["none","rounded","circle","hex","diamond"].includes(value)?value:"none";
 else if(prop==="Bildquelle"&&e.type==="image"){e.data.binding=value;if(value)e.data.src=""}
 else if(prop==="Bild URL"&&e.type==="image"){e.data.binding="";e.data.src=String(value||"").trim()}
 else if(prop==="Videomodus"&&e.type==="video")e.style.objectFit=value;
 else if(prop==="Video URL"&&e.type==="video")e.data.src=String(value||"").trim();
 else if(prop==="Stumm"&&e.type==="video")e.data.muted=value!=="no";
 else if(prop==="Loop"&&e.type==="video")e.data.loop=value!=="no";
 else if(prop==="Autoplay"&&e.type==="video")e.data.autoplay=value!=="no";
 else if(prop==="Schatten")e.style.shadowBlur=Math.max(0,Math.min(80,num));
 else if(prop==="Glow")e.style.glowBlur=Math.max(0,Math.min(80,num));
 else if(prop==="Schatten X")e.style.shadowX=Math.max(-80,Math.min(80,num));
 else if(prop==="Schatten Y")e.style.shadowY=Math.max(-80,Math.min(80,num));
 else if(prop==="Schattenfarbe")e.style.shadowColor=value;
 else if(prop==="Glowfarbe")e.style.glowColor=value;
 else if(prop==="Einblenden"){e.animation=e.animation||{};e.animation.enter=value;e.animation.enabled=true}
 else if(prop==="Bei Änderung"){e.animation=e.animation||{};e.animation.change=value;e.animation.enabled=true}
 else if(prop==="Dauer"){e.animation=e.animation||{};e.animation.durationMs=Math.max(100,Math.min(3000,num));e.animation.enabled=true}
 commitChange();
}
function pushHistory(){state.history=state.history.slice(0,state.historyIndex+1);state.history.push(clone(state.config));if(state.history.length>60)state.history.shift();state.historyIndex=state.history.length-1}
function commitChange(){pushHistory();renderEditor();refreshWidgetQualityIfVisible();scheduleSave();r47MediaAuditRun++;r48ExportRun++}
function undo(){if(state.historyIndex<=0)return;state.historyIndex--;state.config=clone(state.history[state.historyIndex]);const valid=new Set(state.config.elements.map(e=>e.id)),ids=selectionIds().filter(id=>valid.has(id));setSelection(ids.length?ids:(state.config.elements[0]?[state.config.elements[0].id]:[]),ids.at(-1)||state.config.elements[0]?.id||null);renderEditor();refreshWidgetQualityIfVisible();scheduleSave();r47MediaAuditRun++;r48ExportRun++}
function redo(){if(state.historyIndex>=state.history.length-1)return;state.historyIndex++;state.config=clone(state.history[state.historyIndex]);const valid=new Set(state.config.elements.map(e=>e.id)),ids=selectionIds().filter(id=>valid.has(id));setSelection(ids.length?ids:(state.config.elements[0]?[state.config.elements[0].id]:[]),ids.at(-1)||state.config.elements[0]?.id||null);renderEditor();refreshWidgetQualityIfVisible();scheduleSave();r47MediaAuditRun++;r48ExportRun++}
function widgetHasUnsavedChanges(){const label=$("#wsSaveState")?.textContent;return state.saving||state.saveQueued||state.saveTimer!==null||label==="Ungespeichert"||label==="Fehler"}
function scheduleSave(){clearTimeout(state.saveTimer);$("#wsSaveState").textContent="Ungespeichert";state.saveTimer=setTimeout(()=>{state.saveTimer=null;void saveDraft()},650)}
async function saveDraft(){if(!state.widget||!state.config)return false;if(state.saving){state.saveQueued=true;return state.savePromise}clearTimeout(state.saveTimer);state.saveTimer=null;state.saving=true;state.saveQueued=false;$("#wsSaveState").textContent="Speichert…";const widgetId=state.widget.id,version=state.widget.version,snapshotConfig=clone(state.config),snapshotName=$("#wsWidgetName").value;const pending=(async()=>{let saved=false;try{const data=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(widgetId)}/draft`,{method:"PUT",body:JSON.stringify({name:snapshotName,config:snapshotConfig,expected_version:version})});state.widget=data.widget;const listIndex=state.widgets.findIndex(w=>String(w.id)===String(widgetId));if(listIndex>=0)state.widgets[listIndex]=state.widget;const unchanged=JSON.stringify(state.config)===JSON.stringify(snapshotConfig)&&$("#wsWidgetName").value===snapshotName;if(unchanged)state.config=clone(data.widget.draft_config);else state.saveQueued=true;updateEditorLifecycle(unchanged?"Gespeichert":"Ungespeichert");saved=true;if(unchanged&&designStudioEmbed&&window.parent!==window)window.parent.postMessage({type:"cfs:widget-saved",widgetId},location.origin)}catch(e){updateEditorLifecycle("Fehler");message(e.message,"danger")}finally{state.saving=false;state.savePromise=null}if(state.saveQueued){state.saveQueued=false;const nextSaved=await saveDraft();return saved&&nextSaved}return saved})();state.savePromise=pending;return pending}
window.addEventListener("beforeunload",event=>{if(!widgetHasUnsavedChanges())return;event.preventDefault();event.returnValue=""});
function createStudioElement(type,options={},indexOverride=null){
 const staticMode=def(state.widget?.widget_type).mode==="static";
 const idx=indexOverride==null?state.config.elements.length+1:indexOverride,id=options.id||`${type}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,6)}`,requested=options.size||{};
 const defaultWidth=type==="progress"?300:type==="image"?96:type==="video"?320:200,defaultHeight=type==="progress"?18:type==="image"?96:type==="video"?180:40;
 const common={id,type,name:options.name||(type==="text"?"Text":type==="counter"?"Zähler":type==="progress"?"Fortschritt":type==="image"?"Bild":type==="video"?"Video":"Form"),visible:options.visible!==false,locked:!!options.locked,position:{x:Number.isFinite(Number(requested.x))?Number(requested.x):30,y:Number.isFinite(Number(requested.y))?Number(requested.y):30+idx*4},size:{width:Math.max(1,Number(requested.width)||defaultWidth),height:Math.max(1,Number(requested.height)||defaultHeight)},rotation:Number(options.rotation||0),opacity:options.opacity==null?1:Math.max(0,Math.min(1,Number(options.opacity))),zIndex:Number.isFinite(Number(options.zIndex))?Number(options.zIndex):idx+10,animation:{enabled:true,enter:"fade",change:type==="counter"?"pulse":type==="progress"?"glow":"none",durationMs:500}};
 const textFrame={backgroundColor:"transparent",borderRadius:0,borderWidth:0,borderColor:"transparent",borderStyle:"solid",padding:0};
 let e;
 if(type==="text")e={...common,data:{text:"Neuer Text"},style:{...textFrame,fontFamily:"Inter",fontSize:20,fontWeight:800,letterSpacing:0,textTransform:"none",color:"#f4f8ff",textAlign:"left",shadowColor:"#000000",shadowBlur:0,shadowX:0,shadowY:0,glowColor:"#148cff",glowBlur:0}};
 else if(type==="counter")e={...common,data:{format:"{{current}}"},style:{...textFrame,fontFamily:"Inter",fontSize:18,fontWeight:800,letterSpacing:0,textTransform:"none",color:"#f4f8ff",textAlign:"right",shadowColor:"#000000",shadowBlur:0,shadowX:0,shadowY:0,glowColor:"#148cff",glowBlur:0}};
 else if(type==="progress")e={...common,data:{},style:{backgroundColor:"rgba(255,255,255,0.12)",fillColor:"#148cff",gradientEnabled:true,gradientFrom:"#148cff",gradientTo:"#20d4e6",gradientAngle:90,borderRadius:999,borderWidth:0,borderColor:"transparent",borderStyle:"solid",shadowColor:"#000000",shadowBlur:0,shadowX:0,shadowY:0,glowColor:"#148cff",glowBlur:0},animation:{enabled:true,enter:"fade",change:"glow",durationMs:600}};
 else if(type==="image")e={...common,data:{binding:options.src?"":staticMode?"":(def(state.widget?.widget_type).mode==="alert"||def(state.widget?.widget_type).mode==="latest")?"event.actor_avatar":"tiktok.avatar",src:options.src||"",assetId:options.assetId||"",sourceWidth:Number(options.sourceWidth||0),sourceHeight:Number(options.sourceHeight||0)},style:{objectFit:options.overlay?"contain":"cover",objectPositionX:50,objectPositionY:50,imageScale:1,brightness:100,contrast:100,saturation:100,grayscale:0,blur:0,imageMask:"none",borderRadius:18,borderWidth:0,borderColor:"transparent",borderStyle:"solid",shadowColor:"#000000",shadowBlur:options.background?0:10,shadowX:0,shadowY:options.background?0:4,glowColor:"#148cff",glowBlur:0}};
 else if(type==="video")e={...common,data:{src:options.src||"",muted:true,loop:true,autoplay:true},style:{objectFit:options.background?"cover":"contain",borderRadius:0,borderWidth:0,borderColor:"transparent",borderStyle:"solid",shadowColor:"#000000",shadowBlur:0,shadowX:0,shadowY:0,glowColor:"#148cff",glowBlur:0}};
 else e={...common,data:{shape:"rectangle"},style:{backgroundColor:"#071321",gradientEnabled:false,gradientFrom:"#148cff",gradientTo:"#20d4e6",gradientAngle:90,borderRadius:14,borderWidth:1,borderColor:"#173756",borderStyle:"solid",shadowColor:"#000000",shadowBlur:0,shadowX:0,shadowY:0,glowColor:"#148cff",glowBlur:0}};
 if(options.data)e.data={...(e.data||{}),...clone(options.data)};
 if(options.style)e.style={...(e.style||{}),...clone(options.style)};
 if(options.animation)e.animation={...(e.animation||{}),...clone(options.animation)};
 if(options.position)e.position={...e.position,...clone(options.position)};
 if(options.background){e.position={x:0,y:0};e.size={width:Number(state.config.canvas.width)||600,height:Number(state.config.canvas.height)||120};e.zIndex=Math.min(0,...state.config.elements.map(x=>Number(x.zIndex||0)))-1;}
 if(options.alert){e.position={x:Math.max(0,Math.round(((Number(state.config.canvas.width)||600)-e.size.width)/2)),y:Math.max(0,Math.round(((Number(state.config.canvas.height)||120)-e.size.height)/2))};e.zIndex=Math.max(20,...state.config.elements.map(x=>Number(x.zIndex||0)))+1;}
 return e;
}
function addElement(type,options={}){
 const staticMode=def(state.widget?.widget_type).mode==="static";
 if(staticMode&&(type==="counter"||type==="progress")){message("Daten-Zähler und Progress Bars gehören zu TikTok-Widgets. Für ein freies OBS-Overlay nutze Text, Form, Bild oder Video.","warn");return}
 const e=createStudioElement(type,options);state.config.elements.push(e);setSelection([e.id],e.id);commitChange();
}
function blockText(text,{x,y,width,height=28,size=18,weight=800,align="left",color="#f4f8ff",name="Text",zIndex}={}){return createStudioElement("text",{name,size:{x,y,width,height},zIndex,data:{text},style:{fontSize:size,fontWeight:weight,textAlign:align,color,letterSpacing:0,textTransform:"none",backgroundColor:"transparent",borderWidth:0,borderRadius:0,padding:0,glowBlur:0,shadowBlur:0}})}
function blockShape({x,y,width,height,color="#071321",borderColor="#173756",borderWidth=1,radius=14,glow=0,zIndex,name="Fläche",opacity=1}={}){return createStudioElement("shape",{name,size:{x,y,width,height},zIndex,opacity,data:{shape:"rectangle"},style:{backgroundColor:color,borderColor,borderWidth,borderRadius:radius,borderStyle:"solid",glowColor:borderColor,glowBlur:glow,shadowBlur:0}})}
function addContentBlock(key){
 const item=contentBlockByKey(key);if(!item||!state.config)return;if(!contentBlockFits(key)){const min=contentBlockMinimums[key]||[120,60];message(`${item.label} benötigt mindestens ${min[0]} × ${min[1]} Canvas.`,"warn");return}const cw=Math.max(1,Number(state.config.canvas?.width)||600),ch=Math.max(1,Number(state.config.canvas?.height)||120),baseZ=Math.max(10,...state.config.elements.map(e=>Number(e.zIndex||0)))+1,staticMode=def(state.widget?.widget_type).mode==="static",creator=staticMode?"CREATOR NAME":"{{displayName}}";let added=[];
 const push=(...items)=>{items.filter(Boolean).forEach((e,i)=>{e.zIndex=baseZ+added.length+i;added.push(e)})};
 const x=Math.max(8,Math.round(cw*.06)),maxW=Math.max(1,cw-x*2);
 if(key==="creator_badge"){const w=Math.min(maxW,430),h=Math.min(Math.max(78,ch*.58),108),y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.92)",borderColor:"#148cff",borderWidth:2,radius:18,glow:7,name:"Creator Badge Fläche"}),blockShape({x:x+12,y:y+12,width:6,height:h-24,color:"#20d4e6",borderColor:"#20d4e6",borderWidth:0,radius:6,name:"Creator Badge Akzent"}),blockText(creator,{x:x+30,y:y+17,width:w-46,height:30,size:22,weight:900,name:"Creator Name"}),blockText("CREATOR · cfs_zockt",{x:x+30,y:y+51,width:w-46,height:20,size:10,weight:700,color:"#82b8d8",name:"Creator Rolle"}))}
 if(key==="username_tag"){const w=Math.min(maxW,300),h=54,y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.92)",borderColor:"#20d4e6",borderWidth:1,radius:999,glow:5,name:"Username Fläche"}),blockText("@DEINNAME",{x:x+22,y:y+14,width:w-44,height:25,size:16,weight:900,name:"Username"}))}
 if(key==="game_tag"){const w=Math.min(maxW,360),h=72,y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.94)",borderColor:"#148cff",borderWidth:1,radius:14,glow:4,name:"Game Tag Fläche"}),blockText("JETZT LIVE",{x:x+18,y:y+11,width:w-36,height:16,size:9,weight:900,color:"#20d4e6",name:"Game Tag Label"}),blockText("DEIN GAME",{x:x+18,y:y+31,width:w-36,height:27,size:19,weight:900,name:"Game Name"}))}
 if(key==="stream_title"){const w=Math.min(maxW,620),h=Math.min(104,Math.max(82,ch*.7)),y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(4,13,23,.90)",borderColor:"#173756",borderWidth:1,radius:16,name:"Stream Titel Fläche"}),blockShape({x:x+16,y:y+16,width:5,height:h-32,color:"#148cff",borderColor:"#148cff",borderWidth:0,radius:5,name:"Stream Titel Akzent"}),blockText("HEUTIGER STREAM",{x:x+36,y:y+18,width:w-54,height:31,size:22,weight:900,name:"Stream Titel"}),blockText("CHALLENGE · COMMUNITY · GAMING",{x:x+36,y:y+54,width:w-54,height:20,size:10,weight:700,color:"#82b8d8",name:"Stream Untertitel"}))}
 if(key==="social_row"){const w=Math.min(maxW,650),h=64,y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.90)",borderColor:"#173756",borderWidth:1,radius:16,name:"Social Leiste"}),blockText("@DEINNAME",{x:x+18,y:y+19,width:Math.round(w*.32),height:24,size:15,weight:900,name:"Social Username"}),blockText("TIKTOK  ·  DISCORD  ·  COMMUNITY",{x:x+Math.round(w*.34),y:y+20,width:Math.round(w*.62),height:22,size:10,weight:800,align:"right",color:"#20d4e6",name:"Social Kanäle"}))}
 if(key==="info_card"){const w=Math.min(maxW,360),h=Math.min(128,Math.max(96,ch*.75)),y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.94)",borderColor:"#173756",borderWidth:1,radius:18,glow:3,name:"Info Karte"}),blockText("STREAM INFO",{x:x+18,y:y+15,width:w-36,height:20,size:10,weight:900,color:"#20d4e6",name:"Info Titel"}),blockText("GAME  ·  DEIN GAME",{x:x+18,y:y+43,width:w-36,height:20,size:13,weight:800,name:"Info Game"}),blockText("MODUS · COMMUNITY",{x:x+18,y:y+70,width:w-36,height:20,size:11,weight:700,color:"#82b8d8",name:"Info Modus"}))}
 if(key==="challenge_box"){const w=Math.min(maxW,390),h=Math.min(116,Math.max(90,ch*.72)),y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.94)",borderColor:"#148cff",borderWidth:2,radius:18,glow:7,name:"Challenge Box"}),blockText("HEUTIGE CHALLENGE",{x:x+18,y:y+15,width:w-36,height:18,size:9,weight:900,color:"#20d4e6",name:"Challenge Label"}),blockText("3 / 10 SIEGE",{x:x+18,y:y+40,width:w-36,height:35,size:24,weight:900,name:"Challenge Wert"}),blockText("Noch 7 bis zum Ziel",{x:x+18,y:y+79,width:w-36,height:18,size:10,weight:700,color:"#82b8d8",name:"Challenge Info"}))}
 if(key==="live_status"){const w=Math.min(maxW,180),h=48,y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.92)",borderColor:"#173756",borderWidth:1,radius:999,name:"LIVE Status Fläche"}),blockShape({x:x+15,y:y+17,width:14,height:14,color:"#ff4f66",borderColor:"#ff4f66",borderWidth:0,radius:999,glow:8,name:"LIVE Punkt"}),blockText("LIVE",{x:x+40,y:y+12,width:w-56,height:24,size:14,weight:900,name:"LIVE Status"}))}
 if(key==="partner_field"){const w=Math.min(maxW,420),h=Math.min(100,Math.max(82,ch*.66)),y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(6,17,31,.90)",borderColor:"#173756",borderWidth:1,radius:16,name:"Partner Feld"}),blockShape({x:x+14,y:y+14,width:70,height:h-28,color:"rgba(20,140,255,.10)",borderColor:"#28506e",borderWidth:1,radius:12,name:"Partner Logo Platz"}),blockText("LOGO",{x:x+25,y:y+Math.round(h/2)-10,width:48,height:20,size:9,weight:900,align:"center",color:"#6f99b5",name:"Logo Platzhalter"}),blockText("PARTNER / SPONSOR",{x:x+100,y:y+20,width:w-116,height:18,size:8,weight:900,color:"#20d4e6",name:"Partner Label"}),blockText("DEIN PARTNER",{x:x+100,y:y+44,width:w-116,height:28,size:18,weight:900,name:"Partner Name"}))}
 if(key==="promo_callout"){const w=Math.min(maxW,430),h=Math.min(92,Math.max(76,ch*.62)),y=Math.max(8,Math.round((ch-h)/2));push(blockShape({x,y,width:w,height:h,color:"rgba(7,26,43,.94)",borderColor:"#20d4e6",borderWidth:1,radius:16,glow:5,name:"Hinweis Box"}),blockText("WICHTIGE INFO",{x:x+18,y:y+13,width:w-36,height:18,size:9,weight:900,color:"#20d4e6",name:"Hinweis Label"}),blockText("DEIN HINWEIS ODER CODE",{x:x+18,y:y+37,width:w-36,height:28,size:17,weight:900,name:"Hinweis Text"}))}
 if(key==="accent_divider"){const w=Math.min(maxW,520),y=Math.max(12,Math.round(ch/2));push(blockShape({x,y,width:Math.round(w*.68),height:4,color:"#148cff",borderColor:"#148cff",borderWidth:0,radius:4,glow:4,name:"Akzent Linie Blau"}),blockShape({x:x+Math.round(w*.68)+8,y,width:Math.max(24,Math.round(w*.22)),height:4,color:"#20d4e6",borderColor:"#20d4e6",borderWidth:0,radius:4,glow:4,name:"Akzent Linie Cyan"}))}
 if(key==="corner_marks"){const w=Math.min(maxW,Math.max(180,Math.round(cw*.55))),h=Math.min(Math.max(80,Math.round(ch*.62)),260),bx=Math.max(8,Math.round((cw-w)/2)),by=Math.max(8,Math.round((ch-h)/2)),c=Math.max(24,Math.min(54,Math.round(Math.min(w,h)*.22))),t=4;[[bx,by,c,t],[bx,by,t,c],[bx+w-c,by,c,t],[bx+w-t,by,t,c],[bx,by+h-t,c,t],[bx,by+h-c,t,c],[bx+w-c,by+h-t,c,t],[bx+w-t,by+h-c,t,c]].forEach((v,i)=>push(blockShape({x:v[0],y:v[1],width:v[2],height:v[3],color:i<4?"#148cff":"#20d4e6",borderColor:i<4?"#148cff":"#20d4e6",borderWidth:0,radius:3,glow:5,name:`Corner Mark ${i+1}`})))}
 if(!added.length)return;state.config.elements.push(...added);const primary=added.find(e=>e.type==="text")||added.at(-1);setSelection(primary?[primary.id]:[],primary?.id||null);state.simpleSection="content";closeContentBlocks();commitChange();message(`${item.label} eingefügt. Du kannst jeden Teil einzeln bearbeiten.`)
}
function duplicateElement(){const items=getSelectedElements();if(!items.length)return;const maxZ=Math.max(...state.config.elements.map(x=>Number(x.zIndex||0)),0),ids=[];items.forEach((e,index)=>{const copy=clone(e);copy.id=`${e.type}_${Date.now().toString(36)}_${index}`;copy.name=e.name+" Kopie";copy.position.x+=12;copy.position.y+=12;copy.zIndex=maxZ+index+1;state.config.elements.push(copy);ids.push(copy.id)});setSelection(ids,ids.at(-1));commitChange()}
function deleteElement(){const ids=new Set(selectionIds());if(!ids.size)return;state.config.elements=state.config.elements.filter(x=>!ids.has(x.id));const next=state.config.elements[0]?.id||null;setSelection(next?[next]:[],next);commitChange()}
function copySelection(){const items=getSelectedElements();if(!items.length){message("Wähle zuerst ein Element aus.","warn");return}state.clipboard=clone(items);state.clipboardPasteCount=0;message(`${items.length} Element${items.length===1?"":"e"} kopiert.`)}
function pasteSelection(){if(!state.clipboard?.length){message("Zwischenablage ist leer.","warn");return}state.clipboardPasteCount=(state.clipboardPasteCount||0)+1;const offset=12*state.clipboardPasteCount,maxZ=Math.max(...state.config.elements.map(x=>Number(x.zIndex||0)),0),ids=[];state.clipboard.forEach((source,index)=>{const copy=clone(source);copy.id=`${source.type}_${Date.now().toString(36)}_${index}`;copy.name=source.name+" Kopie";copy.position.x+=offset;copy.position.y+=offset;copy.zIndex=maxZ+index+1;state.config.elements.push(copy);ids.push(copy.id)});setSelection(ids,ids.at(-1));commitChange()}
function changeLayerOrder(direction){const items=getSelectedElements();if(!items.length)return;items.forEach(e=>e.zIndex=Number(e.zIndex||0)+(direction>0?1:-1));[...state.config.elements].sort((a,b)=>(a.zIndex||0)-(b.zIndex||0)).forEach((e,i)=>e.zIndex=i);commitChange()}
async function handleImageUpload(file){const e=getSelected();if(!e||e.type!=="image"||!file)return;const asset=await uploadCreatorAsset(file,{quiet:true});if(!asset)return;if(asset.media_type!=="image"){message("Für ein Bild-Element benötigst du eine Bilddatei.","danger");return}e.data.binding="";e.data.src=asset.url;e.data.assetId=asset.id||"";e.data.sourceWidth=Number(asset.width||0);e.data.sourceHeight=Number(asset.height||0);if(e.name==="Bild")e.name=asset.name||"Eigenes Bild";const size=fitAssetSize(asset);e.size.width=size.width;e.size.height=size.height;ensureImageEditDefaults(e);commitChange();message(`${asset.name} wurde gespeichert, erkannt und dem Widget hinzugefügt.`);setTimeout(openImageEditor,0)}
function maybeShowOnboarding(){try{if(localStorage.getItem("cfs_ws_v7_onboarding")==="done")return;showModal("#wsHelpModal","[data-action=\"close-help\"]")}catch{}}
function closeHelp(){hideModal("#wsHelpModal");try{localStorage.setItem("cfs_ws_v7_onboarding","done")}catch{}}
async function publishNow(){try{const data=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(state.widget.id)}/publish`,{method:"POST",body:JSON.stringify({expected_version:state.widget.version})});state.widget=data.widget;const i=state.widgets.findIndex(w=>String(w.id)===String(state.widget.id));if(i>=0)state.widgets[i]=state.widget;renderEditor();const d=def(state.widget?.widget_type),areas=areasForDef(d);message(d.mode==="static"?"Freies Overlay veröffentlicht. Es bleibt ohne Plattformdaten.":areas.length>1?"Stream-Widget veröffentlicht. Es ist für TikTok LIVE und OBS vorbereitet.":"TikTok-LIVE-Widget veröffentlicht. Deine Ausgabe-URLs sind jetzt bereit.")}catch(e){message(e.message,"danger")}}
async function publish(){if(await saveDraft()!==true)return;await openStreamBoard({widgetId:state.widget.id,pendingPublish:true})}
async function duplicateWidget(id){try{const data=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(id)}/duplicate`,{method:"POST"});state.widgets.unshift(data.widget);touchRecentWidget(data.widget.id);renderDashboard();message(`„${data.widget.name}“ wurde als eigenständige Kopie erstellt.`)}catch(e){message(e.message,"danger")}}
async function deleteWidget(id){const w=state.widgets.find(x=>x.id===id);if(!w)return;const ok=await confirmAction({title:"Widget löschen?",text:`„${w.name}“ wirklich löschen?`,detail:"Veröffentlichte Scenes können dieses Widget verwenden. Der Server verhindert unsichere Löschvorgänge, wenn Abhängigkeiten bestehen.",confirmText:"WIDGET LÖSCHEN"});if(!ok)return;try{await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(id)}`,{method:"DELETE",body:JSON.stringify({expected_version:w.version,confirmation:"DELETE_WIDGET"})});state.widgets=state.widgets.filter(x=>x.id!==id);pruneWidgetShortcuts();renderDashboard();message("Widget gelöscht.","success")}catch(e){const detail=e.message==="WIDGET_REFERENCED_BY_SCENES"?"Dieses Widget wird noch in Szenen verwendet. Entferne zuerst die Verknüpfungen in den Szenen.":e.message==="WIDGET_VERSION_CONFLICT"?"Das Widget wurde inzwischen geändert. Lade die Liste neu und versuche es erneut.":e.message;message(detail,"danger")}}
function showPreview(){state.previewProfile=state.previewProfile||"obs";renderPreviewScene(state.previewProfile);showModal("#wsPreviewModal","[data-action=\"close-preview\"]")}
async function copyText(text,success){try{await navigator.clipboard.writeText(text);message(success)}catch{message("Kopieren nicht möglich.","danger")}}
function ago(value){if(!value)return"Nie";const ms=Date.now()-new Date(value).getTime();if(ms<15000)return"Gerade eben";if(ms<60000)return`${Math.max(1,Math.round(ms/1000))} Sek.`;if(ms<3600000)return`${Math.round(ms/60000)} Min.`;return new Date(value).toLocaleString("de-DE")}
async function refreshLiveStatus(){try{const data=await api("/api/creator/widget-studio/live");if(data.data?.profile){state.tiktok={...state.tiktok,connected:data.data.profile.connected,display_name:data.data.profile.display_name,avatar_url:data.data.profile.avatar_url,follower_count:data.data.profile.followers,likes_count:data.data.profile.likes_total,updated_at:data.data.profile.updated_at}}state.live=data.data?.live||state.live;state.bridge=data.bridge||data.data?.bridge||state.bridge;if(state.view==="dashboard")if(state.view==="dashboard"){try{const s=await api("/api/creator/widget-studio/live/sessions?limit=5");state.sessions=s.sessions||state.sessions}catch{}renderDashboard()}if(state.view==="editor"){const liveText=$("#wsLiveMetricText");if(liveText){const r=runtimeData(state.config);liveText.textContent=`${metricLabel(state.config?.data?.metric||def(state.widget?.widget_type).metric)} · ${r.status}`}renderCanvas()}}catch(e){console.warn("Widget Studio Live Refresh:",e.message)}}
function interactionLabel(type){return {follow:"FOLLOW AUTOTHANKS",gift:"GIFT AUTOTHANKS",share:"SHARE AUTOTHANKS"}[type]||type}
function renderInteractionsModal(){const host=$("#wsInteractionRules");host.innerHTML=(state.interactions||[]).map(rule=>`<article class="ws-interaction-rule" data-interaction="${esc(rule.event_type)}"><div class="ws-interaction-rule-head"><div><span>${interactionLabel(rule.event_type)}</span><strong>${rule.event_type==="gift"?"Gift bedanken":rule.event_type==="share"?"Share bedanken":"Follow bedanken"}</strong></div><label class="ws-rule-toggle"><input type="checkbox" data-rule-enabled ${rule.enabled?"checked":""}><i></i></label></div><label class="ws-field"><span>Text</span><input data-rule-template maxlength="280" value="${esc(rule.template_text||"")}"></label><div class="ws-property-row"><label class="ws-field"><span>Cooldown Sekunden</span><input type="number" min="0" max="3600" data-rule-cooldown value="${Number(rule.cooldown_seconds||0)}"></label><label class="ws-field"><span>${rule.event_type==="gift"?"Min. Gift-Anzahl":"Min. Anzahl"}</span><input type="number" min="1" max="1000000" data-rule-min value="${Number(rule.min_amount||1)}"></label></div><small>Variablen: {{actor}} · {{gift}} · {{amount}}. Output: Launcher Action Queue.</small><button type="button" data-save-rule>REGEL SPEICHERN</button></article>`).join("");$$('[data-save-rule]',host).forEach(btn=>btn.onclick=async()=>{const card=btn.closest('[data-interaction]'),type=card.dataset.interaction;try{const data=await api(`/api/creator/widget-studio/interactions/${encodeURIComponent(type)}`,{method:"PUT",body:JSON.stringify({enabled:$("[data-rule-enabled]",card).checked,cooldown_seconds:Number($("[data-rule-cooldown]",card).value||0),min_amount:Number($("[data-rule-min]",card).value||1),template_text:$("[data-rule-template]",card).value})});const idx=state.interactions.findIndex(x=>x.event_type===type);if(idx>=0)state.interactions[idx]={...state.interactions[idx],...data.rule};message("Interaction-Regel gespeichert.")}catch(e){message(e.message,"danger")}})}
async function openInteractionsModal(){showModal("#wsInteractionsModal","[data-action=\"close-interactions\"]");try{const data=await api("/api/creator/widget-studio/interactions");state.interactions=data.rules||state.interactions;renderInteractionsModal()}catch(e){message(e.message,"danger")}}
function renderBridgeModal(payload={}){const status=payload.status||state.bridge||{},bridges=payload.bridges||[],live=payload.live||state.live||{};state.bridge=status;state.live=live;const online=!!status.online,configured=!!status.configured;$("#wsBridgeModalStatus").textContent=live.connected?"LIVE SESSION AKTIV":online?"LAUNCHER ONLINE":configured?"LAUNCHER OFFLINE":"NICHT EINGERICHTET";$("#wsBridgeModalMeta").textContent=live.connected?`${fmt(live.likes)} Likes · ${fmt(live.gifts_count)} Gifts · ${fmt(live.shares)} Shares · ${fmt(live.viewers)} Viewer`:online?`${status.machine_name||"Creator Suite Launcher"}${status.client_version?` · v${status.client_version}`:""}`:configured?"Der Schlüssel ist aktiv, aber es kommt aktuell kein Heartbeat an.":"Erstelle einen Bridge-Schlüssel für den späteren Creator Suite Launcher.";const dot=$("#wsBridgeModalDot");dot.classList.toggle("offline",!(online||live.connected));$("#wsBridgeConfigured").textContent=configured?"AKTIV":"FEHLT";$("#wsBridgeOnline").textContent=online?"ONLINE":"OFFLINE";$("#wsBridgeLiveSession").textContent=live.connected?"AKTIV":"INAKTIV";$("#wsBridgeLastSeen").textContent=ago(status.last_seen_at);const host=$("#wsBridgeKeys");host.innerHTML=bridges.length?bridges.map(b=>`<div class="ws-bridge-key-row ${b.status!=="active"?"revoked":""}"><div><span>${esc(b.label||"Creator Suite Launcher")}</span><strong>${esc(b.token_prefix||"cfsb_…")}…</strong><small>${b.status==="active"?(b.online?"Online":"Aktiv · kein Heartbeat"):"Widerrufen"}</small></div>${b.status==="active"?`<button type="button" data-bridge-revoke="${esc(b.id)}">WIDERRUFEN</button>`:""}</div>`).join(""):'<div class="ws-bridge-empty">Noch kein Bridge-Schlüssel erstellt.</div>';$$('[data-bridge-revoke]',host).forEach(b=>b.onclick=()=>revokeBridgeKey(b.dataset.bridgeRevoke));renderDashboard()}
async function openBridgeModal(){showModal("#wsBridgeModal","[data-action=\"close-bridge\"]");$("#wsBridgeSecret").hidden=true;try{renderBridgeModal(await api("/api/creator/widget-studio/bridge"))}catch(e){message(e.message,"danger")}}
async function createBridgeKey(){const ok=await confirmAction({title:"Neuen Bridge-Schlüssel erstellen?",text:"Ein bisheriger aktiver Schlüssel wird dadurch widerrufen.",detail:"Ein bereits verbundener Launcher muss anschließend mit dem neuen Schlüssel erneut verbunden werden.",confirmText:"NEUEN SCHLÜSSEL ERSTELLEN",danger:false,kicker:"LAUNCHER BRIDGE"});if(!ok)return;try{const data=await api("/api/creator/widget-studio/bridge/keys",{method:"POST",body:JSON.stringify({label:"Creator Suite Launcher"})});$("#wsBridgeToken").value=data.token||"";$("#wsBridgeSecret").hidden=false;const fresh=await api("/api/creator/widget-studio/bridge");renderBridgeModal(fresh);$("#wsBridgeSecret").hidden=false;$("#wsBridgeToken").value=data.token||"";message("Bridge-Schlüssel erstellt. Bitte jetzt kopieren.","success")}catch(e){message(e.message,"danger")}}
async function revokeBridgeKey(id){const ok=await confirmAction({title:"Bridge-Schlüssel widerrufen?",text:"Der verbundene Launcher verliert sofort die Verbindung.",detail:"Widgets bleiben gespeichert; LIVE-Daten vom Launcher kommen erst nach einer neuen Verbindung wieder an.",confirmText:"SCHLÜSSEL WIDERRUFEN"});if(!ok)return;try{await api(`/api/creator/widget-studio/bridge/keys/${encodeURIComponent(id)}`,{method:"DELETE"});renderBridgeModal(await api("/api/creator/widget-studio/bridge"));message("Bridge-Schlüssel widerrufen.","success")}catch(e){message(e.message,"danger")}}
function refreshTimerPreview(){
 if(state.view!=="editor"||!state.config)return;
 const mode=def(state.widget?.widget_type).mode;
 if(mode!=="timer"&&mode!=="manual_timer")return;
 const r=runtimeData(state.config),liveText=$("#wsLiveMetricText");
 if(liveText)liveText.textContent=mode==="manual_timer"?`${r.timer} · STREAM TIMER · ${r.status}`:`${r.timer} · LIVE TIMER · ${r.status}`;
 if(mode==="manual_timer"){
  const value=$("#wsManualTimerValue"),stateLabel=$("#wsManualTimerState");
  if(value)value.textContent=r.timer;
  if(stateLabel)stateLabel.textContent=state.config.settings?.manualTimerRunning?"LÄUFT":"PAUSIERT";
 }
 renderCanvas();
}
async function controlManualCounter(action,amount=0){
 if(!state.widget)return;const currentDef=def(state.widget.widget_type);if(!(currentDef.mode==="manual_counter"||(currentDef.source_kind==="manual"&&currentDef.mode==="goal")))return;
 try{
  if(!await saveDraft())return;
  const data=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(state.widget.id)}/control`,{method:"POST",body:JSON.stringify({action,amount,expected_version:state.widget.version})});
  state.widget=data.widget;state.config=clone(data.widget.draft_config);state.testValue=null;
  const i=state.widgets.findIndex(w=>String(w.id)===String(data.widget.id));if(i>=0)state.widgets[i]=data.widget;
  state.history=[clone(state.config)];state.historyIndex=0;
  renderEditor();message(state.widget.status==="live"?"Wert aktualisiert – das veröffentlichte Widget übernimmt ihn sofort.":"Wert aktualisiert.");
 }catch(e){message(e.message,"danger")}
}
async function confirmManualReset(kind){const timer=kind==="timer",ok=await confirmAction({title:timer?"Timer zurücksetzen?":"Counter zurücksetzen?",text:timer?"Den manuellen Timer wirklich auf 00:00 zurücksetzen?":"Den manuellen Wert wirklich auf 0 zurücksetzen?",detail:"Diese Änderung betrifft den gespeicherten Widget-Zustand und ist bei einem veröffentlichten Widget sofort sichtbar.",confirmText:timer?"TIMER ZURÜCKSETZEN":"WERT ZURÜCKSETZEN"});if(!ok)return;if(timer)await controlManualTimer("reset");else await controlManualCounter("reset")}
async function controlManualTimer(action,amount=0){
 if(!state.widget||def(state.widget.widget_type).mode!=="manual_timer")return;
 try{
  if(!await saveDraft())return;
  const data=await api(`/api/creator/widget-studio/widgets/${encodeURIComponent(state.widget.id)}/control`,{method:"POST",body:JSON.stringify({action,amount,expected_version:state.widget.version})});
  state.widget=data.widget;state.config=clone(data.widget.draft_config);state.testValue=null;
  const i=state.widgets.findIndex(w=>String(w.id)===String(data.widget.id));if(i>=0)state.widgets[i]=data.widget;
  state.history=[clone(state.config)];state.historyIndex=0;
  renderEditor();
  const actionText=action==="start"?"gestartet":action==="pause"?"pausiert":action==="reset"?"zurückgesetzt":"aktualisiert";
  message(state.widget.status==="live"?`Timer ${actionText} – OBS übernimmt den Stand sofort.`:`Timer ${actionText}.`);
 }catch(e){message(e.message,"danger")}
}
function clampZoom(v){return Math.max(.1,Math.min(2,Math.round(v*100)/100))}
function setZoom(v,{fitted=false}={}){state.zoom=clampZoom(v);state.zoomFitted=fitted;renderCanvas();renderZoomUi()}
function renderZoomUi(){const pct=Math.round((state.zoom||1)*100);$("#wsZoomLabel").textContent=pct+"%";$("#wsZoomFooter").textContent=pct+"%";const fit=$('[data-zoom="fit"]');if(fit)fit.setAttribute("aria-pressed",String(Boolean(state.zoomFitted)))}
function fitCanvas(){
 if(state.view!=="editor"||!state.config)return;
 const wrap=$("#wsStageWrap");if(!wrap||!wrap.clientWidth||!wrap.clientHeight)return;
 const padding=24,aw=Math.max(40,wrap.clientWidth-padding*2),ah=Math.max(40,wrap.clientHeight-padding*2);
 const w=Math.max(1,Number(state.config.canvas.width)||600),h=Math.max(1,Number(state.config.canvas.height)||120);
 // Do not enlarge small widgets to 150%: that previously hid the start of the canvas.
 const exact=Math.min(1,aw/w,ah/h);setZoom(Math.floor(Math.max(.1,exact)*100)/100,{fitted:true});
 wrap.scrollLeft=0;wrap.scrollTop=0;
}function alignSelected(mode){const items=getSelectedElements();if(!items.length)return;const cw=state.config.canvas.width,ch=state.config.canvas.height,minX=Math.min(...items.map(e=>e.position.x)),minY=Math.min(...items.map(e=>e.position.y)),maxX=Math.max(...items.map(e=>e.position.x+e.size.width)),maxY=Math.max(...items.map(e=>e.position.y+e.size.height)),gw=maxX-minX,gh=maxY-minY;let dx=0,dy=0;if(mode==="left")dx=-minX;if(mode==="hcenter")dx=Math.round((cw-gw)/2-minX);if(mode==="right")dx=Math.round(cw-maxX);if(mode==="top")dy=-minY;if(mode==="vcenter")dy=Math.round((ch-gh)/2-minY);if(mode==="bottom")dy=Math.round(ch-maxY);items.filter(e=>!e.locked).forEach(e=>{e.position.x+=dx;e.position.y+=dy});commitChange()}
const r60Close=$("#wsR60PreviewClose");if(r60Close)r60Close.onclick=closeR60Preview;
 const r60Create=$("#wsR60PreviewCreate");if(r60Create)r60Create.onclick=()=>{const recipe=r60PreviewRecipe;if(!recipe||r60PreviewBusy||!r60PreviewConfig)return;const options={name:r61PersonalName(),previewConfig:clone(r60PreviewConfig)};closeR60Preview();createR59GalleryDraft(recipe.id,options)};
 const paletteControl=$("#wsR61PreviewPalette");if(paletteControl)paletteControl.onchange=r61RefreshPreview;
 const nameControl=$("#wsR61PreviewName");if(nameControl)nameControl.addEventListener("keydown",event=>{if(event.key==="Enter"&&r60Create&&!r60Create.disabled){event.preventDefault();r60Create.click()}});
 const savePersonalControl=$("#wsR61SavePersonal");if(savePersonalControl)savePersonalControl.onclick=r61SaveAsPersonal;
 const r62Search=$("#wsR62PersonalSearch");if(r62Search){r62Search.addEventListener("input",()=>{r62GalleryQuery=r62Search.value;renderR62PersonalGallery()});r62Search.addEventListener("keydown",event=>{if(event.key==="Escape"){r62GalleryQuery="";r62Search.value="";renderR62PersonalGallery()}})}
 const r60Modal=$("#wsR60PreviewModal");if(r60Modal)r60Modal.addEventListener("click",event=>{if(event.target===r60Modal)closeR60Preview()});
 document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("#wsR60PreviewModal")?.hidden)closeR60Preview()});
 window.addEventListener("resize",()=>{if(r60PreviewConfig)requestAnimationFrame(fitR60Preview)});
 $$('[data-action="open-bridge"]').forEach(b=>b.onclick=openBridgeModal);$('[data-action="close-bridge"]').onclick=()=>hideModal("#wsBridgeModal");$('[data-action="create-bridge-key"]').onclick=createBridgeKey;$('[data-action="copy-bridge-token"]').onclick=()=>copyText($("#wsBridgeToken").value,"Bridge-Schlüssel kopiert.");$$('[data-action="open-stream-board"]').forEach(b=>b.onclick=()=>openStreamBoard());$$('[data-quick-create]').forEach(b=>b.onclick=e=>{if(b.tagName==='A')e.preventDefault();return createQuickStart(b.dataset.quickCreate)});$$('[data-action="close-stream-board"]').forEach(b=>b.onclick=closeStreamBoard);$$('[data-action="reset-stream-board"]').forEach(b=>b.onclick=resetStreamBoard);$$('[data-action="confirm-stream-board"]').forEach(b=>b.onclick=confirmStreamBoard);$$('[data-action="save-board-scene"]').forEach(b=>b.onclick=()=>saveBoardScene({publish:false}));$$('[data-action="publish-board-scene"]').forEach(b=>b.onclick=()=>saveBoardScene({publish:true}));$$('[data-action="load-board-scene"]').forEach(b=>b.onclick=loadBoardScene);$$('[data-action="new-board-scene"]').forEach(b=>b.onclick=newBoardScene);$$('[data-action="preview-board-transition"]').forEach(b=>b.onclick=previewBoardTransition);const boardTransition=$("#wsBoardTransition");if(boardTransition)boardTransition.onchange=e=>{const layout=loadBoardLayout(),duration=Number($("#wsBoardTransitionDuration")?.value)||450;layout.transition=normalizeSceneTransition({...layout.transition,type:e.target.value,duration_ms:e.target.value==="cut"?0:duration});boardMarkDirty();renderStreamBoard()};const boardTransitionDuration=$("#wsBoardTransitionDuration");if(boardTransitionDuration)boardTransitionDuration.oninput=e=>{const layout=loadBoardLayout();layout.transition=normalizeSceneTransition({...layout.transition,duration_ms:Number(e.target.value)||450});boardMarkDirty();syncBoardTransitionControls(layout);renderBoardReadiness(layout,layout.sceneId?boardSceneById(layout.sceneId):null)};const boardTransitionEase=$("#wsBoardTransitionEase");if(boardTransitionEase)boardTransitionEase.onchange=e=>{const layout=loadBoardLayout();layout.transition=normalizeSceneTransition({...layout.transition,easing:e.target.value});boardMarkDirty();syncBoardTransitionControls(layout);renderBoardReadiness(layout,layout.sceneId?boardSceneById(layout.sceneId):null)};$$('[data-action="copy-board-output"]').forEach(b=>b.onclick=copyBoardOutput);$$('[data-action="refresh-board-connections"]').forEach(b=>b.onclick=async()=>{await refreshLiveStatus();renderStreamBoard();message("Output-Status aktualisiert.")});$$('[data-board-profile]').forEach(b=>b.onclick=()=>switchBoardProfile(b.dataset.boardProfile));const boardSceneName=$("#wsBoardSceneName");if(boardSceneName)boardSceneName.oninput=e=>{const layout=loadBoardLayout();layout.sceneName=String(e.target.value||"").slice(0,120);layout.dirty=true;persistBoardLayout();renderBoardReadiness(layout,layout.sceneId?boardSceneById(layout.sceneId):null)};$$('[data-board-position]').forEach(b=>b.onclick=()=>positionBoardWidget(b.dataset.boardPosition));$$('[data-action="remove-board-widget"]').forEach(b=>b.onclick=()=>confirmRemoveBoardItem());$$('[data-action="duplicate-board-widget"]').forEach(b=>b.onclick=()=>duplicateBoardItem());$$('[data-action="toggle-board-widget-visible"]').forEach(b=>b.onclick=()=>toggleBoardItemVisible());$$('[data-action="toggle-board-widget-lock"]').forEach(b=>b.onclick=()=>toggleBoardItemLock());$$('[data-action="board-layer-back"]').forEach(b=>b.onclick=()=>moveBoardLayer(-1));$$('[data-action="board-layer-front"]').forEach(b=>b.onclick=()=>moveBoardLayer(1));$$('[data-action="toggle-board-snap"]').forEach(b=>b.onclick=()=>{const layout=loadBoardLayout();layout.snap=!layout.snap;persistBoardLayout();renderStreamBoard()});$$('[data-action="toggle-board-grid"]').forEach(b=>b.onclick=()=>{const layout=loadBoardLayout();layout.grid=!layout.grid;persistBoardLayout();renderStreamBoard()});$$('[data-action="toggle-board-safe-area"]').forEach(b=>b.onclick=()=>{const layout=loadBoardLayout();layout.safeArea=!layout.safeArea;boardMarkDirty();renderStreamBoard()});$("#wsBoardScale").oninput=e=>{const item=boardSelectedItem();if(!item||item.locked)return;const config=boardConfig(item.widgetId);if(!config)return;item.scale=Math.max(.35,Math.min(1.8,Number(e.target.value||100)/100));clampBoardItem(item,config);boardMarkDirty();$("#wsBoardScaleValue").textContent=`${Math.round(item.scale*100)} %`;renderStreamBoard()};window.addEventListener("pointermove",onBoardPointerMove);window.addEventListener("pointerup",onBoardPointerUp);$$('[data-action="open-create"]').forEach(b=>b.onclick=()=>{if(state.experienceMode==="simple"&&state.typeFilter==="all")state.typeFilter="recommended";showView("create");requestAnimationFrame(()=>focusStudioWorkspace("create"))});$$('[data-action="open-latest-widget"]').forEach(b=>b.onclick=()=>{const recent=recentWidgetIds(),widget=recent.map(id=>state.widgets.find(w=>String(w.id)===String(id))).find(Boolean)||[...state.widgets].sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at))[0];if(widget)openEditor(widget.id);else{if(state.experienceMode==="simple")state.typeFilter="recommended";showView("create")}});$$('[data-action="open-brand"]').forEach(b=>b.onclick=openBrandProfile);$$('[data-action="close-brand"]').forEach(b=>b.onclick=closeBrandProfile);$$('[data-action="save-brand"]').forEach(b=>b.onclick=()=>saveBrandProfileFromForm({apply:false}));$$('[data-action="apply-brand"]').forEach(b=>b.onclick=()=>saveBrandProfileFromForm({apply:true}));$$('[data-action="dashboard"]').forEach(b=>b.onclick=async()=>{if(state.view==="editor")await saveDraft();showView("dashboard")});$("#mobileNavToggle").onclick=()=>$("#mainNav").classList.toggle("open");$$('[data-action="reset-dashboard-filters"]').forEach(b=>b.onclick=resetDashboardFilters);$$('[data-dashboard-filter]').forEach(b=>b.onclick=()=>{state.dashboardFilter=b.dataset.dashboardFilter;renderDashboard()});$$("[data-dashboard-platform]").forEach(b=>b.onclick=()=>{state.dashboardPlatformFilter=b.dataset.dashboardPlatform;renderDashboard()});$$("[data-platform-filter]").forEach(b=>b.onclick=()=>{state.platformFilter=b.dataset.platformFilter;if(["tiktok","twitch"].includes(state.platformFilter)){state.converterPlatform=state.platformFilter;state.converterType=converterDefaultType(state.converterPlatform)}state.typeFilter=state.experienceMode==="simple"?"recommended":"all";state.typeQuery="";const types=state.registry.filter(d=>isDefInArea(d,state.platformFilter));if(types.length){state.selectedType=types[0].key;state.selectedTemplate=defaultTemplateForDef(types[0])}renderCreate()});$("#wsWidgetSearch").oninput=e=>{state.dashboardQuery=e.target.value;renderDashboard()};$("#wsWidgetSort").onchange=e=>{state.dashboardSort=e.target.value;renderDashboard()};$$('[data-type-filter]').forEach(b=>b.onclick=()=>{state.typeFilter=b.dataset.typeFilter;renderCreate()});const wsTypeSearch=$("#wsTypeSearch");if(wsTypeSearch)wsTypeSearch.oninput=e=>{state.typeQuery=e.target.value;renderCreate()};const wsSimpleTypeSearch=$("#wsSimpleTypeSearch");if(wsSimpleTypeSearch)wsSimpleTypeSearch.oninput=e=>{state.typeQuery=e.target.value;if(String(state.typeQuery||"").trim())state.typeFilter="all";else if(state.experienceMode==="simple"&&state.typeFilter==="all")state.typeFilter="recommended";renderCreate()};$$('[data-add]').forEach(b=>b.onclick=()=>addElement(b.dataset.add));$$('[data-action="open-event-simulator"]').forEach(b=>b.onclick=openEventSimulator);$$('[data-action="close-event-simulator"]').forEach(b=>b.onclick=closeEventSimulator);$$('[data-sim-event]').forEach(b=>b.onclick=()=>applySimulatorEvent(b.dataset.simEvent));const wsSimRunAll=$("#wsSimRunAll");if(wsSimRunAll)wsSimRunAll.onclick=runEventSimulatorSequence;const wsSimBurst=$("#wsSimBurst");if(wsSimBurst)wsSimBurst.onclick=runEventSimulatorBurst;const wsSimVisualBurst=$("#wsSimVisualBurst");if(wsSimVisualBurst)wsSimVisualBurst.onclick=runEventSimulatorVisualBurst;const wsSimGoal=$("#wsSimGoal");if(wsSimGoal)wsSimGoal.onclick=()=>applySimulatorEvent("goal_reached");const wsSimRestart=$("#wsSimRestart");if(wsSimRestart)wsSimRestart.onclick=restartEventSimulator;const wsSimReset=$("#wsSimReset");if(wsSimReset)wsSimReset.onclick=()=>resetEventSimulator();$$('[data-test]').forEach(b=>b.onclick=()=>{const d=def(state.widget?.widget_type);if(d.mode==="alert"||d.mode==="latest"){if(b.dataset.test==="plus1")state.testEvent=sampleEvent(d.event_type||"follow",0);if(b.dataset.test==="plus10")state.testEvent=sampleEvent(d.event_type||"follow",1);if(b.dataset.test==="reset")state.testEvent=false;if(d.mode==="alert"&&b.dataset.test!=="reset")playStudioAlertSound(state.config.settings?.alertSound,state.config.settings?.alertVolume,state.config.settings?.alertSoundUrl)}else{const r=runtimeData(state.config),base=state.testValue==null?r.current:state.testValue,step1=d.mode==="timer"?60:1,step10=d.mode==="timer"?600:10;if(b.dataset.test==="plus1")state.testValue=base+step1;if(b.dataset.test==="plus10")state.testValue=base+step10;if(b.dataset.test==="goal"){state.testValue=Number(state.config.settings.goal||1000);if(d.mode==="goal_alert")playStudioAlertSound(state.config.settings?.alertSound,state.config.settings?.alertVolume,state.config.settings?.alertSoundUrl)}if(b.dataset.test==="reset")state.testValue=null}renderEditor()});$$('[data-manual-counter]').forEach(b=>b.onclick=()=>{const action=b.dataset.manualCounter;if(action==="reset")confirmManualReset("counter");else controlManualCounter("increment",Number(action)||0)});
$$('[data-manual-timer]').forEach(b=>b.onclick=()=>{const action=b.dataset.manualTimer;if(action==="reset")confirmManualReset("timer");else if(action==="start"||action==="pause")controlManualTimer(action);else controlManualTimer("increment",Number(action)||0)});$$('[data-zoom]').forEach(b=>b.onclick=()=>{if(b.dataset.zoom==="in")setZoom((state.zoom||1)+.1);if(b.dataset.zoom==="out")setZoom((state.zoom||1)-.1);if(b.dataset.zoom==="reset")setZoom(1);if(b.dataset.zoom==="fit")fitCanvas()});$$('[data-align]').forEach(b=>b.onclick=()=>alignSelected(b.dataset.align));$('[data-action="toggle-snap"]').onclick=()=>{state.snap=!state.snap;renderEditor()};$('[data-action="toggle-guides"]').onclick=()=>{state.guides=!state.guides;renderEditor()};$("#wsGridToggle").onclick=()=>{state.gridVisible=!state.gridVisible;renderGridOverlay();$("#wsGridToggle").setAttribute("aria-pressed",String(state.gridVisible))};$("#wsGridStep").onchange=ev=>{state.gridStep=window.CFSR58SmartGuides?.validStep(ev.target.value)||5;ev.target.value=String(state.gridStep);renderGridOverlay()};const saveTemplateButton=$('[data-action="save-template"]');if(saveTemplateButton)saveTemplateButton.onclick=savePersonalDesign;$('[data-action="preview"]').onclick=()=>{state.simplePreviewSeen=true;renderSimpleReadiness();showPreview()};$('[data-action="close-preview"]').onclick=()=>hideModal("#wsPreviewModal");$('[data-action="publish"]').onclick=publish;$('[data-action="undo"]').onclick=undo;$('[data-action="redo"]').onclick=redo;$$('[data-action="copy-elements"]').forEach(b=>b.onclick=copySelection);$$('[data-action="paste-elements"]').forEach(b=>b.onclick=pasteSelection);$("#wsLayerSearch").addEventListener("input",ev=>{state.layerSearch=ev.target.value;renderLayers()});
 $("#wsLayerSearch").addEventListener("keydown",ev=>{if(ev.key==="Escape"&&state.layerSearch){ev.preventDefault();state.layerSearch="";renderLayers()}});
 $("#wsLayerSelectFiltered").onclick=()=>{const ids=widgetLayerList().map(e=>e.id);if(!ids.length)return;setSelection(ids,ids.at(-1));state.layerAnchorId=ids[0];renderLayers();renderProperties();renderCanvas()};
 $("#wsLayerClearSelection").onclick=()=>{setSelection([]);renderLayers();renderProperties();renderCanvas()};
 $$('[data-r56-batch]').forEach(b=>b.onclick=()=>widgetLayerBatch(b.dataset.r56Batch));
 $$('[data-r57-transform]').forEach(b=>b.onclick=()=>widgetLayerTransform(b.dataset.r57Transform));
 $('[data-action="layer-front"]').onclick=()=>changeLayerOrder(1);$('[data-action="layer-back"]').onclick=()=>changeLayerOrder(-1);$('[data-action="duplicate-element"]').onclick=duplicateElement;$('[data-action="delete-element"]').onclick=deleteElement;$$('[data-action="open-interactions"]').forEach(b=>b.onclick=openInteractionsModal);$$('[data-action="close-interactions"]').forEach(b=>b.onclick=()=>hideModal("#wsInteractionsModal"));$$('[data-action="open-help"]').forEach(b=>b.onclick=()=>showModal("#wsHelpModal","[data-action=\"close-help\"]"));$$('[data-action="close-help"]').forEach(b=>b.onclick=closeHelp);$('[data-action="copy-obs"]').onclick=()=>copyText(state.widget.source_url,"OBS URL kopiert.");const obsInstallButton=$('[data-action="install-obs"]');if(obsInstallButton)obsInstallButton.onclick=installWidgetInObs;
 const journeyPublish=$("#wsMakerJourneyPublish"),journeyCopy=$("#wsMakerJourneyCopy"),journeyInstall=$("#wsMakerJourneyInstall");
 if(journeyPublish)journeyPublish.onclick=publish;
 if(journeyCopy)journeyCopy.onclick=()=>{const url=state.widget?.status==="live"?outputUrl("obs"):"";if(url)copyText(url,"OBS Browser-Quellen-URL kopiert.");else message("Widget erst veröffentlichen.","warn")};
 if(journeyInstall)journeyInstall.onclick=installWidgetInObs;
$('[data-action="copy-output"]').onclick=()=>{const url=outputUrl(state.outputProfile);if(url)copyText(url,`${outputLabel(state.outputProfile)} URL kopiert.`)};
$$("[data-preview-profile]").forEach(button=>button.onclick=()=>{state.previewProfile=button.dataset.previewProfile;renderPreviewScene(state.previewProfile)});
$("#wsOutputProfile").onchange=e=>{state.outputProfile=e.target.value;renderOutputInspector()};
$("#wsOutputAnchor").onchange=e=>{ensureOutputs();state.config.outputs[state.outputProfile].anchor=e.target.value;commitChange()};
$("#wsOutputX").onchange=e=>{ensureOutputs();state.config.outputs[state.outputProfile].offsetX=Math.round(Number(e.target.value)||0);commitChange()};
$("#wsOutputY").onchange=e=>{ensureOutputs();state.config.outputs[state.outputProfile].offsetY=Math.round(Number(e.target.value)||0);commitChange()};
$("#wsOutputScale").onchange=e=>{ensureOutputs();state.config.outputs[state.outputProfile].scale=Math.max(.25,Math.min(3,Number(e.target.value)||1));commitChange()};
$("#wsOutputSafeArea").onchange=e=>{ensureOutputs();state.config.outputs[state.outputProfile].safeArea=!!e.target.checked;commitChange()};
$$(`[data-action="open-content-blocks"]`).forEach(b=>b.onclick=openContentBlocks);$$(`[data-action="close-content-blocks"]`).forEach(b=>b.onclick=closeContentBlocks);$$(`[data-content-block-filter]`).forEach(b=>b.onclick=()=>{state.contentBlockCategory=b.dataset.contentBlockFilter;renderContentBlocks()});const wsContentBlockSearch=$("#wsContentBlockSearch");if(wsContentBlockSearch)wsContentBlockSearch.oninput=e=>{state.contentBlockQuery=e.target.value;renderContentBlocks()};$$(`[data-experience-mode]`).forEach(b=>b.onclick=()=>setExperienceMode(b.dataset.experienceMode));$$(`[data-editor-mode]`).forEach(b=>b.onclick=()=>setEditorMode(b.dataset.editorMode));$$('[data-simple-section]').forEach(b=>b.onclick=()=>setSimpleEditorSection(b.dataset.simpleSection));$$('[data-simple-step-direction]').forEach(b=>b.onclick=()=>moveSimpleEditorStep(b.dataset.simpleStepDirection));$$('[data-pro-section]').forEach(b=>b.onclick=()=>setProEditorSection(b.dataset.proSection));$$('[data-asset-shortcut]').forEach(b=>b.onclick=()=>openAssetLibraryFiltered(b.dataset.assetShortcut));$$('[data-simple-undo]').forEach(b=>b.onclick=undo);$$('[data-simple-redo]').forEach(b=>b.onclick=redo);$$('[data-simple-reset]').forEach(b=>b.onclick=resetEditorSession);$("#wsWidgetName").oninput=scheduleSave;for(const [colorId,hexId] of [["#wsBrandPrimary","#wsBrandPrimaryHex"],["#wsBrandSecondary","#wsBrandSecondaryHex"],["#wsBrandText","#wsBrandTextHex"]]){const color=$(colorId),hex=$(hexId);if(color)color.oninput=()=>{if(hex)hex.value=color.value.toUpperCase();renderBrandPreview(readBrandForm())};if(hex)hex.oninput=()=>{const safe=normalizeHex(hex.value,null);if(safe&&color)color.value=safe;renderBrandPreview(readBrandForm())}}["#wsBrandCreatorName","#wsBrandFont","#wsBrandLogo"].forEach(selector=>{const el=$(selector);if(el)el.oninput=()=>renderBrandPreview(readBrandForm())});$("#wsGoal").onchange=e=>{state.config.settings.goal=Math.max(1,Number(e.target.value)||1);commitChange()};$("#wsGoalMetric").onchange=e=>{state.config.data.metric=e.target.value;state.testValue=null;commitChange()};$("#wsAlertDuration").onchange=e=>{state.config.settings.alertDurationMs=Math.max(1000,Math.min(20000,Math.round((Number(e.target.value)||4.5)*1000)));commitChange()};$("#wsAlertSound").onchange=e=>{const preset=alertSoundPreset(e.target.value);if(preset==="custom"&&!state.config.settings?.alertSoundUrl){message("Wähle jetzt deinen eigenen Sound aus der Dateibibliothek.","notice");openAssetLibrary();return}state.config.settings.alertSound=preset;if(preset!=="custom")state.config.settings.alertSoundUrl="";commitChange()};$("#wsAlertVolume").oninput=e=>{$("#wsAlertVolumeValue").textContent=`${e.target.value}%`};$("#wsAlertVolume").onchange=e=>{state.config.settings.alertVolume=Math.max(0,Math.min(1,Number(e.target.value||0)/100));commitChange()};$("#wsAlertSoundTest").onclick=()=>playStudioAlertSound($("#wsAlertSound").value,Number($("#wsAlertVolume").value||70)/100,state.config.settings?.alertSoundUrl||"");$("#wsLatestTimeout").onchange=e=>{state.config.settings.latestTimeoutMs=Math.max(0,Math.min(3600000,Math.round((Number(e.target.value)||0)*1000)));commitChange()};$$('[data-latest-timeout-preset]').forEach(button=>button.onclick=()=>{const seconds=Math.max(0,Number(button.dataset.latestTimeoutPreset)||0);state.config.settings.latestTimeoutMs=seconds*1000;commitChange();message(seconds?`Latest bleibt ${seconds} Sekunden sichtbar.`:"Latest bleibt bis zum nächsten Event sichtbar.")});$("#wsOfflineBehavior").onchange=e=>{state.config.settings.offlineBehavior=e.target.value;commitChange()};$("#wsCanvasWidth").onchange=e=>{state.config.canvas.width=Math.max(120,Math.min(1920,Number(e.target.value)||600));commitChange()};$("#wsCanvasHeight").onchange=e=>{state.config.canvas.height=Math.max(60,Math.min(def(state.widget?.widget_type).source_kind==="static"?1920:1080,Number(e.target.value)||120));commitChange()};$("#wsCanvasBackground").onchange=e=>{const hex=normalizeHex(e.target.value,"#050b12");$("#wsCanvasBackgroundHex").value=hex.toUpperCase();if(!$("#wsCanvasTransparent").checked){state.config.canvas.background=hex;commitChange()}};$("#wsCanvasBackgroundHex").onchange=e=>{const hex=normalizeHex(e.target.value,null);if(!hex){message("Bitte eine HEX-Farbe wie #050B12 eingeben.","warn");renderEditor();return}$("#wsCanvasBackground").value=hex;$("#wsCanvasBackgroundHex").value=hex.toUpperCase();if(!$("#wsCanvasTransparent").checked){state.config.canvas.background=hex;commitChange()}};$("#wsCanvasTransparent").onchange=e=>{const disabled=e.target.checked;state.config.canvas.background=disabled?"transparent":$("#wsCanvasBackground").value;$("#wsCanvasBackground").disabled=disabled;$("#wsCanvasBackgroundHex").disabled=disabled;commitChange()};$("#wsCanvas").onpointerdown=e=>{if(e.target.id==="wsCanvas")clearSelection()};window.addEventListener("resize",()=>{if(state.view==="editor"&&state.zoomFitted)fitCanvas();if(!$("#wsStreamBoardModal")?.hidden)fitStreamBoard()});window.addEventListener("keydown",e=>{if(handleModalKeyboard(e))return;const tag=e.target?.tagName;if(["INPUT","TEXTAREA","SELECT"].includes(tag))return;if(e.key==="?"){e.preventDefault();showModal("#wsHelpModal","[data-action=\"close-help\"]");return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redo():undo();return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="c"){if(state.view==="editor"){e.preventDefault();copySelection()}return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="v"){if(state.view==="editor"){e.preventDefault();pasteSelection()}return}if((e.ctrlKey||e.metaKey)&&e.key==="]"){e.preventDefault();changeLayerOrder(1);return}if((e.ctrlKey||e.metaKey)&&e.key==="["){e.preventDefault();changeLayerOrder(-1);return}const items=getSelectedElements();if(!items.length||state.view!=="editor")return;if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();deleteElement();return}const step=e.shiftKey?10:1,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];if(delta){e.preventDefault();items.filter(x=>!x.locked).forEach(el=>{el.position.x+=delta[0];el.position.y+=delta[1]});commitChange()}});
$$('[data-action="open-image-editor"]').forEach(button=>button.onclick=openImageEditor);
$$('[data-action="close-image-editor"]').forEach(button=>button.onclick=closeImageEditor);
$$('[data-image-aspect]').forEach(button=>button.onclick=()=>applyImageAspect(button.dataset.imageAspect));
$$('[data-image-fit]').forEach(button=>button.onclick=()=>applyImageFit(button.dataset.imageFit));
$$('[data-image-filter-preset]').forEach(button=>button.onclick=()=>applyImageFilterPreset(button.dataset.imageFilterPreset));
$$('[data-image-mask]').forEach(button=>button.onclick=()=>applyImageMask(button.dataset.imageMask));
const imageEditorRangeMap=[["#wsImageZoom","imageScale",v=>Number(v)/100],["#wsImagePosX","objectPositionX",Number],["#wsImagePosY","objectPositionY",Number],["#wsImageBrightness","brightness",Number],["#wsImageContrast","contrast",Number],["#wsImageSaturation","saturation",Number],["#wsImageGrayscale","grayscale",Number],["#wsImageBlur","blur",Number],["#wsImageOpacity","opacity",Number],["#wsImageRotation","rotation",Number],["#wsImageRadius","borderRadius",Number],["#wsImageBorder","borderWidth",Number],["#wsImageShadow","shadowBlur",Number]];
imageEditorRangeMap.forEach(([selector,key,parse])=>{const input=$(selector);if(!input)return;input.oninput=()=>setImageEditDraft(key,parse(input.value));input.onchange=()=>commitImageEdit(key,parse(input.value))});
const wsImageEditorReset=$("#wsImageEditorReset");if(wsImageEditorReset)wsImageEditorReset.onclick=resetImageAdjustments;
$$('[data-action="open-assets"]').forEach(button=>button.onclick=openAssetLibrary);
$$('[data-action="close-assets"]').forEach(button=>button.onclick=closeAssetLibrary);
$$('[data-action="dismiss-asset-decision"]').forEach(button=>button.onclick=closeAssetDecision);$$('[data-action="reset-asset-filters"]').forEach(button=>button.onclick=resetAssetFilters);
$$('[data-converter-platform]').forEach(button=>button.onclick=()=>{state.converterPlatform=button.dataset.converterPlatform;state.converterType=converterDefaultType(state.converterPlatform);state.platformFilter=state.converterPlatform;state.typeFilter=state.experienceMode==="simple"?"recommended":"all";state.typeQuery="";renderCreate()});const wsConverterType=$("#wsConverterType");if(wsConverterType)wsConverterType.onchange=e=>{state.converterType=e.target.value;renderWidgetConverter()};const wsConverterLibrarySelect=$("#wsConverterLibrarySelect");if(wsConverterLibrarySelect)wsConverterLibrarySelect.onchange=e=>{const asset=state.assets.find(a=>String(a.id)===String(e.target.value)&&a.media_type==="image");state.converterAssetId=asset?.id||"";renderWidgetConverter()};const wsConverterLibrarySearch=$("#wsConverterLibrarySearch");if(wsConverterLibrarySearch){wsConverterLibrarySearch.oninput=()=>renderWidgetConverter();wsConverterLibrarySearch.addEventListener("keydown",e=>{if(e.key==="Escape"&&wsConverterLibrarySearch.value){e.stopPropagation();wsConverterLibrarySearch.value="";renderWidgetConverter()}})};for(const [selector,key] of [["#wsConverterThickness","converterThickness"],["#wsConverterRadius","converterRadius"],["#wsConverterTolerance","converterTolerance"],["#wsConverterFeather","converterFeather"]]){const input=$(selector);if(input)input.oninput=e=>{state[key]=Number(e.target.value);renderWidgetConverter()}}
const removeBgInput=$("#wsConverterRemoveBg");if(removeBgInput)removeBgInput.onchange=e=>{state.converterRemoveBg=!!e.target.checked;renderWidgetConverter()};
const fitImageInput=$("#wsConverterImageFit");if(fitImageInput)fitImageInput.onchange=e=>{state.converterImageFit=e.target.value==="contain"?"contain":"cover";renderWidgetConverter()};
const downloadPngButton=$("#wsConverterDownloadPng");if(downloadPngButton)downloadPngButton.onclick=downloadConverterPng;
const compareOriginalButton=$("#wsConverterCompareOriginal");if(compareOriginalButton)compareOriginalButton.onclick=()=>{if(compareOriginalButton.disabled)return;state.converterCompareOriginal=!state.converterCompareOriginal;syncConverterComparison()};
const resetConverterButton=$("#wsConverterResetSettings");if(resetConverterButton)resetConverterButton.onclick=resetConverterImageSettings;
$$('[data-converter-target]').forEach(button=>button.onclick=()=>{state.converterTarget=button.dataset.converterTarget;renderWidgetConverter()});const wsConverterFrameFormat=$("#wsConverterFrameFormat");if(wsConverterFrameFormat)wsConverterFrameFormat.onchange=e=>{state.converterFrameFormat=e.target.value;renderWidgetConverter()};const wsConverterUpload=$("#wsConverterUpload");if(wsConverterUpload)wsConverterUpload.onchange=async e=>{await uploadConverterAsset(e.target.files?.[0]);e.target.value=""};$$('input[name="wsConverterArtMode"]').forEach(input=>input.onchange=()=>{if(!input.checked)return;state.converterArtMode=input.value==="logo"?"logo":"motif";renderWidgetConverter()});const motifStyle=$("#wsMotifStyle");if(motifStyle)motifStyle.onchange=e=>{state.converterMotifStyle=["prism","ribbon","glass"].includes(e.target.value)?e.target.value:"prism"};const wsConverterCreate=$("#wsConverterCreate");if(wsConverterCreate)wsConverterCreate.onclick=convertAssetToWidget;const wsConverterBundle=$("#wsConverterBundle");if(wsConverterBundle)wsConverterBundle.onchange=e=>{state.converterBundleId=e.target.value;renderConverterBundles()};const wsConverterBundleCreate=$("#wsConverterBundleCreate");if(wsConverterBundleCreate)wsConverterBundleCreate.onclick=convertUniversalBundle;
$$(`[data-panel-platform]`).forEach(button=>button.onclick=()=>{state.panelPlatform=button.dataset.panelPlatform;state.panelAccent="";state.panelLogoPosition="left";state.panelDesignVariant="classic";const d=panelTypes(state.panelPlatform)[0];state.panelType=d?.key||"about";state.panelTitle=d?.title||"PANEL";state.panelBody=d?.body||"";renderPanelConverter()});const wsPanelType=$("#wsPanelType");if(wsPanelType)wsPanelType.onchange=e=>{state.panelType=e.target.value;const d=panelTypeDef();state.panelTitle=d?.title||"PANEL";state.panelBody=d?.body||"";renderPanelConverter()};const wsPanelTitle=$("#wsPanelTitle");if(wsPanelTitle)wsPanelTitle.oninput=e=>{state.panelTitle=String(e.target.value||"").slice(0,60);renderPanelPreview()};const wsPanelBody=$("#wsPanelBody");if(wsPanelBody)wsPanelBody.oninput=e=>{state.panelBody=String(e.target.value||"").slice(0,180);renderPanelPreview()};const wsPanelStyle=$("#wsPanelStyle");if(wsPanelStyle)wsPanelStyle.onchange=e=>{state.panelStyle=e.target.value;renderPanelConverter()};const wsPanelUpload=$("#wsPanelUpload");if(wsPanelUpload)wsPanelUpload.onchange=async e=>{await uploadPanelAsset(e.target.files?.[0]);e.target.value=""};const wsPanelDownload=$("#wsPanelDownload");if(wsPanelDownload)wsPanelDownload.onclick=downloadPanel;const wsPanelSave=$("#wsPanelSave");if(wsPanelSave)wsPanelSave.onclick=savePanelToAssets;
function validateStudioDropImage(file,area="Umwandler"){
 if(!file)return false;
 try{window.CFSR34MediaDrop.validate([file]);return true}
 catch(error){message(`${area}: ${error.message}`,"warn");return false}
}
function bindSingleImageDropzone(selector,handler){
 const zone=$(selector);if(!zone)return;
 window.CFSR34MediaDrop.bind(zone,{receive:handler,onError:error=>message(error.message,"warn")});
}
const wsAssetUpload=$("#wsAssetUpload");if(wsAssetUpload)wsAssetUpload.onchange=async e=>{await uploadCreatorFiles(e.target.files);e.target.value=""};
$$('[data-asset-type]').forEach(button=>button.onclick=()=>{state.assetTypeFilter=button.dataset.assetType;renderAssetLibrary()});
const wsAssetSearch=$("#wsAssetSearch");if(wsAssetSearch)wsAssetSearch.oninput=e=>{state.assetQuery=e.target.value;renderAssetLibrary()};
const wsAssetCategoryFilter=$("#wsAssetCategoryFilter");if(wsAssetCategoryFilter)wsAssetCategoryFilter.onchange=e=>{state.assetCategoryFilter=e.target.value;renderAssetLibrary()};const wsAssetSort=$("#wsAssetSort");if(wsAssetSort)wsAssetSort.onchange=e=>{state.assetSort=["newest","name","size"].includes(e.target.value)?e.target.value:"newest";renderAssetLibrary()};
$$('[data-confirm-cancel]').forEach(button=>button.onclick=()=>resolveConfirm(false));const wsConfirmAccept=$("#wsConfirmAccept");if(wsConfirmAccept)wsConfirmAccept.onclick=()=>resolveConfirm(true);const wsAssetsDropzone=$("#wsAssetsDropzone");if(wsAssetsDropzone){["dragenter","dragover"].forEach(type=>wsAssetsDropzone.addEventListener(type,e=>{e.preventDefault();wsAssetsDropzone.classList.add("dragging")}));["dragleave","drop"].forEach(type=>wsAssetsDropzone.addEventListener(type,e=>{e.preventDefault();wsAssetsDropzone.classList.remove("dragging")}));wsAssetsDropzone.addEventListener("drop",e=>uploadCreatorFiles(e.dataTransfer?.files));}
bindSingleImageDropzone("#wsConverterUploadLabel",uploadConverterAsset);bindSingleImageDropzone("#wsPanelUploadLabel",uploadPanelAsset);bindSingleImageDropzone("#wsPanelSetUploadLabel",uploadPanelSetLogo);
bindSingleImageDropzone("#wsWidgetConverter",uploadConverterAsset);bindSingleImageDropzone("#wsPanelConverter",uploadPanelAsset);
// Datei außerhalb eines Drop-Bereichs nicht als Webnavigation öffnen. Bestehende Canvas-Element-Drags bleiben unberührt.
document.addEventListener("dragover",e=>{if(Array.from(e.dataTransfer?.types||[]).includes("Files"))e.preventDefault()});
document.addEventListener("drop",e=>{if(!Array.from(e.dataTransfer?.types||[]).includes("Files"))return;e.preventDefault();if(!e.defaultPrevented||!e.target?.closest?.("#wsWidgetConverter,#wsPanelConverter,#wsPanelSetUploadLabel,#wsAssetsDropzone"))message("Bitte Dateien in die markierte Ablagefläche oder die Dateibibliothek ziehen.","warn")});
function applyBrandingTestProfile(){try{const raw=localStorage.getItem("cfs_branding_test_profile");if(!raw)return;const p=JSON.parse(raw);if(["tiktok","twitch"].includes(p.platform)){state.converterPlatform=p.platform;state.platformFilter=p.platform}if(["landscape","vertical","compact"].includes(p.format))state.converterFrameFormat=p.format;window.dispatchEvent(new CustomEvent("cfs:branding-profile-loaded",{detail:p}))}catch{}}

(async function init(){try{initializeModalAccessibility();restoreExperienceMode();renderExperienceUi();state.me=await CFS.requireAuth();if(!state.me)return;await loadStudioPreferences();applyBrandingTestProfile();await loadAll();await Promise.all([loadPanelSets({silent:true}),loadAssets({silent:true})]);const params=new URLSearchParams(location.search),requestedPlatform=params.get("platform"),requestedWidget=params.get("widget"),requestedPanelSet=params.get("panel_set"),requestedOpen=params.get("open"),makerAssetToken=params.get("maker_asset"),fromShop=params.get("source")==="shop",fromMaker=params.get("source")==="stream-maker",makerAsset=makerHandoffAsset(makerAssetToken);if(makerAsset&&requestedOpen==="converter"){state.converterAssetId=makerAsset.id;state.makerJourney=fromMaker;}if(["tiktok","twitch","obs"].includes(requestedPlatform)&&platformAvailable(requestedPlatform)){state.platformFilter=requestedPlatform;if(["tiktok","twitch"].includes(requestedPlatform)){state.converterPlatform=requestedPlatform;state.converterType=converterDefaultType(requestedPlatform)}}if(state.experienceMode==="simple"&&state.typeFilter==="all")state.typeFilter="recommended";showView("dashboard");if(makerAsset&&requestedOpen==="asset"){showView("create");renderAssetDecision(makerAsset,{duplicate:true});message(`Stream-Maker-Bild „${makerAsset.name||makerAsset.original_name||"Design"}“ ist bereit. Wähle unten „Neues Overlay damit erstellen“.`,"success")}else if(makerAsset&&requestedOpen==="converter"){showView("create");renderWidgetConverter();message(`Stream-Maker-Bild „${makerAsset.name||makerAsset.original_name||"Design"}“ ist im Widget-Umwandler ausgewählt.`,"success");requestAnimationFrame(()=>document.getElementById("wsWidgetConverter")?.scrollIntoView({behavior:"smooth",block:"start"}))}else if(fromMaker&&makerAssetToken&&!makerAsset){message("Das Stream-Maker-Bild wurde in deiner Medienbibliothek nicht gefunden. Öffne den Stream Maker erneut und wähle das Bild noch einmal.","warn")}else if(requestedWidget){const found=state.widgets.find(widget=>String(widget.id)===String(requestedWidget));if(found){await openEditor(found.id);if(fromShop)message(`Shop-Inhalt „${found.name||def(found.widget_type).label}“ ist direkt im Editor geöffnet.`,"success")}else message("Der verlinkte Shop-Inhalt ist nicht mehr vorhanden. Deine übrigen Widgets wurden nicht verändert.","warn")}else if(requestedPanelSet){const found=state.panelSets.find(set=>String(set.id)===String(requestedPanelSet));if(found){state.panelSetDraft=copyPanelSet(found);showView("create");renderPanelSets();requestAnimationFrame(()=>document.getElementById("wsPanelSets")?.scrollIntoView({behavior:"smooth",block:"start"}));if(fromShop)message(`Shop-Panel-Set „${found.name}“ ist zur Bearbeitung geöffnet.`,"success")}else message("Das verlinkte Shop-Panel-Set ist nicht mehr vorhanden. Deine übrigen Panel-Sets wurden nicht verändert.","warn")}if(!requestedWidget&&!requestedPanelSet&&!makerAsset&&!["asset"].includes(requestedOpen)){
  if(requestedOpen==="assets")await openAssetLibrary();
  else if(requestedOpen==="converter"){showView("create");renderWidgetConverter();window.dispatchEvent(new CustomEvent("cfs-r28-set-flow",{detail:{mode:"converter"}}));}
  else if(requestedOpen==="create"&&requestedPlatform==="obs"&&["manual","camera"].includes(params.get("quick"))){
   const quick=params.get("quick"),choice=quick==="camera"?quickStartDef("camera"):quickStartDef("counter");
   state.typeFilter=quick==="camera"?"camera":"manual";state.typeQuery="";
   if(choice){state.selectedType=choice.key;state.selectedTemplate=defaultTemplateForDef(choice)}
   showView("create");
   message(quick==="camera"?"Kamera-Rahmen: Vorlage wählen und als Entwurf bearbeiten.":"Manuelle Widgets: Ohne TikTok-Verbindung erstellen und zuerst testen.","success");
   requestAnimationFrame(()=>focusStudioWorkspace("create"));
  }
 }
 setInterval(refreshLiveStatus,10000);setInterval(refreshTimerPreview,1000)}catch(e){message(e.message,"danger")}})();
document.addEventListener('click',event=>{const button=event.target.closest?.('[data-pricing-plan]');if(!button)return;if(button.dataset.pricingPlan==='free')return;message(`${button.dataset.pricingPlan.toUpperCase()} ist vorbereitet. Die Zahlungsanbindung wird vor dem Livegang ergänzt.`,'warn');document.querySelector('#wsPricingTable')?.scrollIntoView({behavior:'smooth',block:'center'})});
document.addEventListener('change',event=>{if(event.target?.matches?.('[data-package-output]'))renderPackagePreview()});
document.addEventListener('click',event=>{if(event.target?.id==='wsPackageRefresh')renderPackagePreview();if(event.target?.id==='wsPackageSave')savePackageDraft()});
document.addEventListener('click',event=>{if(event.target?.id==='wsPricingApply')applyPricingPrototype()});
renderPackagePreview();
restorePricingPrototype();
})();

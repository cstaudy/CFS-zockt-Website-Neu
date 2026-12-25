(()=>{"use strict";
const $=s=>document.querySelector(s);const state={data:null,selected:null,betaCenter:null,production:null,billingCenter:null,paypalFinance:null,releaseOps:null,configDoctor:null,publicReviews:null,supportReports:null,cspTelemetry:null,adminElevation:null,adminAudit:null,incidentState:null,me:null};
function labelDynamicAdminControls(){const labels=[['[data-cohort-creator]','Beta-Cohort-Creator auswählen'],['[data-cohort-member-status]','Status der Beta-Cohort-Mitgliedschaft'],['[data-commerce-mode]','Angebotsart wählen'],['[data-commerce-price]','Einzelpreis in Cent'],['[data-cover-media-select]','Shop-Cover auswählen'],['[data-product-title]','Produktname bearbeiten'],['[data-product-description]','Produktbeschreibung bearbeiten'],['[data-product-pricing]','Produktpreis- oder Beta-Modell wählen']];for(const [selector,label] of labels)document.querySelectorAll(selector).forEach(el=>{if(!el.getAttribute('aria-label'))el.setAttribute('aria-label',label)});}
const adminControlObserver=new MutationObserver(labelDynamicAdminControls);
document.addEventListener('DOMContentLoaded',()=>{adminControlObserver.observe(document.body,{childList:true,subtree:true});labelDynamicAdminControls()},{once:true});
function toast(msg,bad=false){const e=$("#adminToast");e.textContent=msg;e.style.borderColor=bad?"#713541":"#1c5c86";e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2500)}
async function adminJson(url,options={}){try{return await CFS.json(url,options)}catch(error){if(error.status===428&&error.data?.code==="admin_reauth_required"){state.adminElevation={active:false,expires_at:null};renderAdminElevation();toast("Admin-Schutz gesperrt. Bitte Passwort oben erneut bestätigen.",true)}throw error}}
function renderAdminElevation(){const box=document.querySelector(".admin-security-stepup"),status=$("#adminElevationStatus"),meta=$("#adminElevationMeta");if(!box||!status||!meta)return;const active=Boolean(state.adminElevation?.active),until=state.adminElevation?.expires_at?new Date(state.adminElevation.expires_at):null,remaining=until?Math.max(0,Math.ceil((until-Date.now())/60000)):0;box.classList.toggle("is-unlocked",active&&remaining>0);status.textContent=active&&remaining>0?"ENTSPERRT":"GESPERRT";meta.textContent=active&&remaining>0?`Privilegierte Schreibaktionen sind noch ca. ${remaining} Min. freigegeben. Die Freigabe gilt nur für diese Login-Sitzung.`:"Änderungen an Creator-, Moderations-, Beta- und Release-Daten benötigen eine frische Passwortbestätigung."}
async function loadAdminElevation(){state.adminElevation=await CFS.json("/api/admin/creator-suite/elevation");renderAdminElevation()}
async function unlockAdminElevation(){const input=$("#adminElevationPassword"),password=String(input?.value||"");if(!password){toast("Bitte aktuelles Admin-Passwort eingeben.",true);return}try{state.adminElevation=await CFS.json("/api/admin/creator-suite/elevation",{method:"POST",body:JSON.stringify({password})});if(input)input.value="";renderAdminElevation();toast("Admin-Schreibschutz für 10 Minuten entsperrt.");await loadAdminAudit().catch(()=>{})}catch(error){if(input)input.value="";state.adminElevation={active:false};renderAdminElevation();toast(error.message,true)}}
async function lockAdminElevation(){try{await CFS.json("/api/admin/creator-suite/elevation",{method:"DELETE",body:"{}"});state.adminElevation={active:false};renderAdminElevation();toast("Admin-Schreibschutz gesperrt.")}catch(error){toast(error.message,true)}}
function renderAdminAudit(){const host=$("#adminAuditList"),meta=$("#adminAuditMeta"),badge=$("#adminAuditIntegrity"),data=state.adminAudit;if(!host)return;const rows=data?.events||[],integrity=data?.integrity||{};if(meta)meta.textContent=`${rows.length} letzte privilegierte Schreibaktionen · Aufbewahrung ${Number(data?.retention_days||0)} Tage · ohne Request-Body, IP oder User-Agent.`;if(badge){const ok=integrity.verified!==false;badge.classList.toggle("bad",!ok);badge.textContent=ok?`KETTE OK · ${Number(integrity.chained_events||0)} VERKETTET${Number(integrity.legacy_events||0)?` · ${Number(integrity.legacy_events)} LEGACY`:""}`:`INTEGRITÄTSFEHLER${integrity.first_bad_event_id?` · EVENT ${CFS.escape(String(integrity.first_bad_event_id))}`:""}`;}host.innerHTML=rows.length?rows.map(row=>`<div class="admin-audit-row"><strong>${CFS.escape(row.method||"")}</strong><span>${CFS.escape(row.admin_creator_id||"")}</span><code>${CFS.escape(row.route||"")}</code><b class="${row.outcome==="success"?"ok":"bad"}">${CFS.escape(String(row.status_code||""))}</b><small>${row.created_at?new Date(row.created_at).toLocaleString("de-DE"):"–"}${row.request_id?` · ${CFS.escape(row.request_id)}`:""}${Number(row.chain_version||0)===1&&row.event_hash?` · HMAC ${CFS.escape(String(row.event_hash).slice(0,10))}…`:" · LEGACY"}</small></div>`).join(""):'<div class="admin-empty">Noch keine privilegierte Admin-Schreibaktion protokolliert.</div>'}
async function loadAdminAudit(){state.adminAudit=await CFS.json("/api/admin/creator-suite/audit-events");renderAdminAudit()}
async function exportAdminAudit(){try{const data=await adminJson("/api/admin/creator-suite/audit-export",{method:"POST",body:"{}"});const payload=JSON.stringify(data.export||{},null,2),blob=new Blob([payload],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`cfs-admin-audit-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);toast("Forensik-Export erstellt.");await loadAdminAudit()}catch(error){toast(error.message,true)}}
// R135: incident drafts must survive refreshes and late saves. Server status and
// editable form state deliberately have separate lifecycles.
let incidentDirty=false,incidentRevision=0,incidentSaving=false;
function incidentFeedback(message,error=false){
  const el=$("#incidentSaveFeedback");
  if(!el)return;
  el.textContent=message;
  el.classList.toggle("is-error",Boolean(error));
}
function incidentEdit(){
  incidentDirty=true;
  incidentRevision++;
  if(!incidentSaving)incidentFeedback("Ungespeicherte Änderungen – bitte speichern.");
}
function renderIncidentState(){
  const data=state.incidentState?.incident||{},mode=String(data.mode||"normal"),panel=$("#adminIncidentPanel"),current=$("#incidentCurrentMode"),meta=$("#incidentCurrentMeta"),select=$("#incidentMode"),message=$("#incidentPublicMessage");
  if(panel){panel.classList.toggle("is-lockdown",mode==="security_lockdown");panel.classList.toggle("is-maintenance",mode==="maintenance")}
  if(current)current.textContent=mode==="security_lockdown"?"SECURITY LOCKDOWN":mode==="maintenance"?"WARTUNG":mode==="degraded"?"DEGRADED":"NORMAL";
  if(meta)meta.textContent=data.updated_at?`Zuletzt geändert ${new Date(data.updated_at).toLocaleString("de-DE")}${data.started_at?` · Incident seit ${new Date(data.started_at).toLocaleString("de-DE")}`:""}`:"Kein aktiver Incident.";
  if(!incidentDirty){
    if(select)select.value=mode;
    if(message)message.value=String(data.public_message||"");
  }
}
async function loadIncidentState(){
  const fresh=await adminJson("/api/admin/creator-suite/incident-state");
  state.incidentState=fresh;
  renderIncidentState();
  if(incidentDirty&&!incidentSaving)incidentFeedback("Serverstatus aktualisiert; deine ungespeicherten Eingaben bleiben erhalten.");
}
async function saveIncidentState(){
  if(incidentSaving)return;
  const button=$("#saveIncidentState"),refresh=$("#refreshIncidentState"),revoke=$("#incidentRevokeSessions");
  const mode=$("#incidentMode")?.value||"normal",public_message=String($("#incidentPublicMessage")?.value||""),revoke_other_sessions=Boolean(revoke?.checked);
  if(mode==="security_lockdown"&&!public_message.trim()){
    incidentFeedback("Bitte für den Security Lockdown eine kurze öffentliche Meldung setzen.",true);return;
  }
  if(revoke_other_sessions&&mode!=="security_lockdown"){
    incidentFeedback("Andere Sitzungen können nur im Security Lockdown widerrufen werden.",true);return;
  }
  if(revoke_other_sessions&&!window.confirm("Andere Login-Sitzungen wirklich beenden? Diese Aktion kann nicht rückgängig gemacht werden.")){
    incidentFeedback("Sitzungswiderruf abgebrochen; keine Änderung gespeichert.");return;
  }
  const revisionAtStart=incidentRevision;
  incidentSaving=true;
  if(button){button.disabled=true;button.setAttribute("aria-busy","true")}
  if(refresh)refresh.disabled=true;
  if(revoke)revoke.disabled=true;
  incidentFeedback("Speichert … bitte warten.");
  try{
    const saved=await adminJson("/api/admin/creator-suite/incident-state",{method:"PUT",body:JSON.stringify({mode,public_message,revoke_other_sessions})});
    state.incidentState=saved;
    if(revoke&&revoke_other_sessions)revoke.checked=false;
    const newerEdits=incidentRevision!==revisionAtStart;
    if(!newerEdits)incidentDirty=false;
    renderIncidentState();
    const successful=saved?.revoked_sessions?`Incident gespeichert · ${saved.revoked_sessions} andere Sitzungen beendet.`:"Incident-Status gespeichert.";
    incidentFeedback(newerEdits?successful+" Neuere Eingaben sind noch ungespeichert.":successful);
    await loadAdminAudit().catch(()=>{});
  }catch(error){
    // Never turn a failed PUT into a reported success; keep the complete draft.
    incidentDirty=true;
    incidentFeedback("Nicht gespeichert – bitte erneut versuchen. "+String(error?.message||"Serverfehler"),true);
  }finally{
    incidentSaving=false;
    if(button){button.disabled=false;button.removeAttribute("aria-busy")}
    if(refresh)refresh.disabled=false;
    if(revoke)revoke.disabled=false;
  }
}
function bindIncidentDraft(){
  for(const id of ["incidentMode","incidentPublicMessage","incidentRevokeSessions"]){
    const el=$("#"+id);
    if(el)el.addEventListener(id==="incidentPublicMessage"?"input":"change",incidentEdit);
  }
}

function age(value){if(!value)return"–";const ms=Date.now()-new Date(value).getTime(),m=Math.floor(ms/60000);if(m<1)return"gerade eben";if(m<60)return`${m} Min.`;const h=Math.floor(m/60);if(h<48)return`${h} Std.`;return`${Math.floor(h/24)} Tage`}
function stateClass(key){return["fresh","online"].includes(key)?"ok":["aging","recent"].includes(key)?"warn":"bad"}
function betaClass(key){return key==="active"?"ok":["paused","pending"].includes(key)?"warn":""}
function filtered(){if(!state.data)return[];const q=$("#adminSearch").value.trim().toLowerCase(),plan=$("#adminPlan").value,beta=$("#adminBeta").value,health=$("#adminHealth").value;return state.data.creators.filter(c=>{const hay=[c.display_name,c.email,c.tiktok.display_name].join(" ").toLowerCase();if(q&&!hay.includes(q))return false;if(plan!=="all"&&c.plan!==plan)return false;if(beta!=="all"&&c.beta.status!==beta)return false;if(health==="ready"&&c.readiness.score<75)return false;if(health==="attention"&&c.readiness.score>=75)return false;return true})}
function renderSummary(){const s=state.data?.summary||{},count=value=>value===null||value===undefined||value===""?"–":Number.isFinite(Number(value))?String(value):"–";$("#kCreators").textContent=count(s.creators);$("#kTikTok").textContent=count(s.tiktok_connected);$("#kSync").textContent=count(s.sync_fresh);$("#kLauncher").textContent=count(s.launcher_online);if($("#kBetaPending"))$("#kBetaPending").textContent=count(s.beta_pending);$("#kBeta").textContent=count(s.beta_active);$("#kLive").textContent=count(s.live_now)}
function renderRootAccess(){
  const me=state.me,account=me?.account||{};
  const name=$("#adminRootName"),text=$("#adminRootAccessText");
  if(name)name.textContent=account.display_name||account.email||"CFS Root";
  if(text)text.textContent=me?.access?.access_source==="root_admin"?"ROOT ACCESS AKTIV · Plan-Limits sind für dieses Admin-Konto aufgehoben.":"ADMIN AKTIV · Root-Freigaben werden vom Backend geprüft.";
}
function renderFocus(){
  const creators=state.data?.creators||[];
  const attention=creators.filter(c=>Number(c.readiness?.score||0)<75).length;
  const tiktok=creators.filter(c=>!c.tiktok?.connected||!["fresh","recent"].includes(c.tiktok?.sync?.key)).length;
  const launcher=creators.filter(c=>c.launcher?.connection?.key!=="online").length;
  const feedback=Number(state.betaCenter?.summary?.open_feedback||0);
  const reviews=Number(state.publicReviews?.moderation?.pending||0);
  const supportNew=Number(state.supportReports?.summary?.new||0);
  const supportCritical=Number(state.supportReports?.summary?.critical_open||0);
  if($("#focusAttention"))$("#focusAttention").textContent=attention;
  if($("#focusTikTok"))$("#focusTikTok").textContent=tiktok;
  if($("#focusLauncher"))$("#focusLauncher").textContent=launcher;
  if($("#focusFeedback"))$("#focusFeedback").textContent=feedback;
  if($("#focusReviews"))$("#focusReviews").textContent=reviews;
  if($("#focusSupportReports"))$("#focusSupportReports").textContent=supportCritical?`${supportNew}/${supportCritical}!`:supportNew;
}
function renderRows(){const rows=filtered();$("#adminRows").innerHTML=rows.length?rows.map(c=>`<tr data-id="${CFS.escape(c.id)}" class="${state.selected===c.id?"active":""}"><td><div class="creator-cell"><strong>${CFS.escape(c.display_name||"Creator")}</strong><small>${CFS.escape(c.email||"")}</small><span class="state plan-state">${CFS.escape(c.plan.toUpperCase())}</span></div></td><td><div class="connection-stack"><span class="state ${stateClass(c.tiktok.sync.key)}">TikTok · ${CFS.escape(c.tiktok.sync.label)}</span><span class="state ${stateClass(c.launcher.connection.key)}">Launcher · ${CFS.escape(c.launcher.connection.label)}</span></div></td><td><div class="content-counts"><strong>${c.widgets.live}/${c.widgets.total}</strong><small>Widgets</small><strong>${c.scenes.live}/${c.scenes.total}</strong><small>Scenes</small></div></td><td><span class="ready-score ${c.readiness.score>=75?"ready":"attention"}">${c.readiness.score}%</span></td><td><span class="state ${betaClass(c.beta.status)}">${c.beta.status==="none"?"–":CFS.escape(c.beta.status.toUpperCase())}</span></td></tr>`).join(""):'<tr><td colspan="5">Keine Creator für diesen Filter.</td></tr>'}
function selected(){return state.data?.creators.find(c=>c.id===state.selected)||null}
function renderDetail(){const c=selected(),host=$("#adminDetail");if(!c){host.innerHTML='<div class="admin-empty">Creator auswählen.</div>';return}const avatar=c.tiktok.avatar_url?`<img src="${CFS.escape(c.tiktok.avatar_url)}" alt="">`:`<div class="admin-avatar">${CFS.escape(String(c.display_name||"CF").slice(0,2).toUpperCase())}</div>`;host.innerHTML=`<div class="admin-profile"><div class="admin-profile-head">${avatar}<div><strong>${CFS.escape(c.display_name||"Creator")}</strong><small>${CFS.escape(c.email||"")}</small><small>${CFS.escape(c.plan.toUpperCase())} · registriert ${new Date(c.created_at).toLocaleDateString('de-DE')} · E-Mail ${c.email_verified?"bestätigt":"nicht bestätigt"}</small></div></div><div class="detail-grid"><div><span>TIKTOK</span><strong>${CFS.escape(c.tiktok.display_name||"OFFLINE")}</strong></div><div><span>FOLLOWER</span><strong>${c.tiktok.followers==null?"–":Number(c.tiktok.followers).toLocaleString('de-DE')}</strong></div><div><span>LAUNCHER</span><strong>${CFS.escape(c.launcher.connection.label)}</strong></div><div><span>VERSION</span><strong>${CFS.escape(c.launcher.client_version||"–")}</strong></div><div><span>WIDGETS</span><strong>${c.widgets.live}/${c.widgets.total} live</strong></div><div><span>SCENES</span><strong>${c.scenes.live}/${c.scenes.total} live</strong></div></div><div class="detail-section"><span>SYSTEMSTATUS</span><div class="notice">TikTok: ${CFS.escape(c.tiktok.sync.label)} · ${age(c.tiktok.updated_at)}<br>Launcher: ${CFS.escape(c.launcher.connection.label)} · ${age(c.launcher.last_seen_at)}<br>Gesamtbereitschaft: ${c.readiness.score}%</div><div class="detail-actions"><button class="btn" id="forceTikTokSync" ${c.tiktok.connected&&c.tiktok.sync_supported?'':'disabled'}>TIKTOK SYNC PRÜFEN</button></div></div><details class="detail-section detail-advanced"><summary>BETA & ADMIN-NOTIZEN</summary><div class="detail-advanced-body"><select id="betaStatus" disabled><option value="none" selected>NICHT VERFÜGBAR · KEINE BETA-TABELLE</option></select><textarea id="betaNotes" maxlength="1200" placeholder="Beta-Datenquelle ist noch nicht implementiert." disabled></textarea><div class="detail-actions"><button class="btn" id="saveBeta" disabled>BETA STATUS NICHT VERFÜGBAR</button></div></div></details></div>`;$("#forceTikTokSync").onclick=()=>syncTikTok(c.id);$("#saveBeta").onclick=()=>saveBeta(c.id)}
// The creator overview keeps the legacy renderer contract, while the additive
// beta read model upgrades the editor only when migration 031 is available.
function enhanceBetaEditor(){const c=selected(),select=$("#betaStatus"),notes=$("#betaNotes"),button=$("#saveBeta");if(!c||!select||!notes||!button)return;const available=c.beta?.available===true;const value=c.beta?.status==="active"?"active":c.beta?.status==="paused"?"revoked":"invited";select.disabled=!available;select.innerHTML='<option value="invited">EINGELADEN</option><option value="active">AKTIV</option><option value="revoked">WIDERRUFEN</option>';select.value=value;notes.disabled=!available;notes.placeholder=available?"Interne Beta-Notiz (nicht öffentlich)":"Beta-Tabelle ist auf diesem Zielsystem noch nicht verfügbar.";notes.value=String(c.beta?.notes||"");button.disabled=!available;button.textContent=available?"BETA STATUS SPEICHERN":"BETA STATUS NICHT VERFÜGBAR"}
const renderDetailBase=renderDetail;renderDetail=function(){renderDetailBase();enhanceBetaEditor()};
function feedbackFiltered(){const list=state.betaCenter?.feedback||[],filter=$("#feedbackFilter")?.value||"open";if(filter==="all")return list;if(filter==="open")return list.filter(item=>["new","reviewing"].includes(item.status));if(filter==="critical"||filter==="high")return list.filter(item=>item.severity===filter&&["new","reviewing"].includes(item.status));return list.filter(item=>item.status===filter)}
function renderRc(){const c=state.betaCenter;if(!c)return;const s=c.summary||{},rc=c.release_candidate||{};$("#kFeedbackOpen").textContent=s.open_feedback??0;$("#kFeedbackCritical").textContent=s.open_critical??0;$("#kFeedbackHigh").textContent=s.open_high??0;$("#kBetaSessions").textContent=s.completed_sessions??"–";$("#kTestedCreators").textContent=s.tested_creators??"–";$("#kRcScore").textContent=`${rc.score??0}%`;const card=$("#rcCard");card.className="rc-card "+(rc.ready?"ready":"blocked");$("#rcStatus").textContent=rc.ready?"BETA-DATEN BEREIT FÜR RC-ENTSCHEIDUNG":"NOCH BLOCKIERT";$("#rcChecks").innerHTML=(rc.checks||[]).map(x=>`<div class="rc-check ${x.ok?"ok":"bad"}"><span>${CFS.escape(x.label)}</span><b>${CFS.escape(String(x.value))} / ${CFS.escape(x.target)}</b></div>`).join("")}
// R136: preserve in-progress moderation across filters, data refreshes and late saves.
// Every row has its own draft, version and pending state; no edits are sent on input.
const feedbackDrafts=new Map(),feedbackSaving=new Set();
function feedbackRow(id){return (state.betaCenter?.feedback||[]).find(item=>String(item.id)===String(id))}
function feedbackDraft(id,remote){
  id=String(id);
  let draft=feedbackDrafts.get(id);
  if(!draft){
    draft={status:String(remote?.status||"new"),admin_notes:String(remote?.admin_notes||""),revision:0,dirty:false,message:"",error:false};
    feedbackDrafts.set(id,draft);
  }else if(!draft.dirty&&!feedbackSaving.has(id)&&!draft.message){
    // Only clean drafts without a fresh save result follow server refreshes.
    draft.status=String(remote?.status||"new");
    draft.admin_notes=String(remote?.admin_notes||"");
  }
  return draft;
}
function feedbackStatusText(draft){
  return draft.message||(draft.dirty?"Ungespeicherte Änderungen – bitte speichern.":"");
}
function renderFeedbackInbox(){
  const host=$("#feedbackInbox");if(!host||!state.betaCenter)return;
  const list=feedbackFiltered();
  host.innerHTML=list.length?list.map(f=>{
    const id=String(f.id),draft=feedbackDraft(id,f),busy=feedbackSaving.has(id);
    const choice=(val,label)=>`<option value="${val}" ${draft.status===val?'selected':''}>${label}</option>`;
    return `<article class="feedback-card ${CFS.escape(f.severity)}" data-feedback-row="${CFS.escape(id)}"><div class="feedback-card-head"><div><strong>${CFS.escape(f.title)}</strong><small>${CFS.escape(f.creator?.display_name||"Creator")} · ${new Date(f.created_at).toLocaleString("de-DE")}</small></div><span class="state ${f.status==="fixed"||f.status==="closed"?"ok":f.severity==="critical"||f.severity==="high"?"bad":"warn"}">${CFS.escape(f.status.toUpperCase())}</span></div><div class="feedback-meta"><span>${CFS.escape(f.kind.toUpperCase())}</span><span>${CFS.escape(f.severity.toUpperCase())}</span><span>${CFS.escape(f.category.toUpperCase())}</span><span>V${CFS.escape(f.launcher_version||"–")}</span></div><div class="feedback-body">${CFS.escape(f.description||"Keine Beschreibung")}${f.repro_steps?`<br><br><b>REPRO:</b><br>${CFS.escape(f.repro_steps)}`:""}</div><div class="feedback-actions"><select aria-label="Bearbeitungsstatus für ${CFS.escape(f.title)}" data-feedback-status="${CFS.escape(id)}">${choice("new","NEW")}${choice("reviewing","REVIEWING")}${choice("fixed","FIXED")}${choice("closed","CLOSED")}</select><input aria-label="Admin-Notiz für ${CFS.escape(f.title)}" data-feedback-note="${CFS.escape(id)}" value="${CFS.escape(draft.admin_notes)}" placeholder="Admin-Notiz"><button class="btn" type="button" data-save-feedback="${CFS.escape(id)}" ${busy?'disabled aria-busy="true"':''}>${busy?"SPEICHERT …":"SPEICHERN"}</button></div><small class="feedback-save-feedback ${draft.error?'is-error':''}" data-feedback-message="${CFS.escape(id)}" role="status" aria-live="polite">${CFS.escape(feedbackStatusText(draft))}</small></article>`;
  }).join(""):'<div class="admin-empty">Kein Feedback für diesen Filter.</div>';
}
function editFeedbackDraft(event){
  const el=event.target.closest('[data-feedback-note],[data-feedback-status]');
  if(!el)return;
  const id=el.getAttribute('data-feedback-note')||el.getAttribute('data-feedback-status');
  const remote=feedbackRow(id);if(!remote)return;
  const draft=feedbackDraft(id,remote);
  if(el.matches('[data-feedback-note]'))draft.admin_notes=el.value;
  else draft.status=el.value;
  draft.revision++;draft.dirty=true;draft.error=false;draft.message="";
  const message=document.querySelector(`[data-feedback-message="${CSS.escape(String(id))}"]`);
  if(message){message.textContent=feedbackStatusText(draft);message.classList.remove('is-error')}
}
function feedbackSaveMessage(id,text,isError=false){
  const draft=feedbackDrafts.get(String(id));if(draft){draft.message=text;draft.error=isError}
  const node=document.querySelector(`[data-feedback-message="${CSS.escape(String(id))}"]`);
  if(node){node.textContent=text;node.classList.toggle('is-error',isError)}
}

function renderBetaSessions(){const h=$("#betaSessionList");if(!h||!state.betaCenter)return;const list=state.betaCenter.sessions||[];h.innerHTML=list.length?list.map(s=>`<article class="beta-session-card"><strong>${CFS.escape(s.creator?.display_name||"Creator")} · ${CFS.escape(s.label||"Beta Test")}</strong><small>${new Date(s.started_at).toLocaleString("de-DE")} · ${CFS.escape(s.status.toUpperCase())} · V${CFS.escape(s.launcher_version||"–")}</small><small>${Math.round(Number(s.duration_seconds||0)/60)} Min. · ${CFS.escape(s.provider||"–")} · ${CFS.escape(s.platform||"–")}</small>${s.result_summary?`<div class="session-result">${CFS.escape(s.result_summary)}</div>`:""}</article>`).join(""):'<div class="admin-empty">Noch keine Beta-Testsession.</div>'}
function renderBetaHandbookAdmin(){const host=$("#betaHandbookAdminList"),data=state.betaCenter?.handbook;if(!host||!data)return;const catalog=new Map((data.catalog||[]).map(step=>[String(step.key),step])),list=data.results||[],summary=data.summary||{};if($("#betaHandbookAdminSummary"))$("#betaHandbookAdminSummary").textContent=`${Number(summary.passed||0)} OK · ${Number(summary.failed||0)} FEHLER · ${Number(summary.skipped||0)} SKIP · ${Number(summary.creators||0)} CREATOR`;host.innerHTML=list.length?list.map(item=>{const step=catalog.get(String(item.step_key))||{},d=item.diagnostics||{},gate=d.output_gate||{},preflight=d.preflight||{},status=item.result==="passed"?"GEKLAPPT":item.result==="failed"?"FUNKTIONIERT NICHT":"ÜBERSPRUNGEN",tech=[d.launcher_version?`Launcher ${d.launcher_version}`:"",d.platform||"",d.provider?`Provider ${d.provider}`:"",Object.keys(d).length?`Bridge ${d.bridge_connected?"online":"offline"}`:"",Object.keys(d).length?`LIVE ${d.live_active?"ja":"nein"}`:"",Object.keys(d).length?`Output ${d.local_output_running?(d.local_output_ready?"ready":"läuft"):"off"}`:"",Object.keys(gate).length?`Gate ${Number(gate.pass||0)}/${Number(gate.total||0)} pass`:"",Object.keys(preflight).length?`Preflight ${preflight.ok?"ok":"blockiert"}`:""] .filter(Boolean);return `<article class="beta-handbook-admin-card ${CFS.escape(item.result||"")}"><div class="beta-handbook-admin-head"><div><span>${CFS.escape(step.group||"TEST")}</span><strong>${CFS.escape(item.creator?.display_name||"Creator")} · ${CFS.escape(step.title||item.step_key)}</strong><small>${item.updated_at?new Date(item.updated_at).toLocaleString("de-DE"):"–"}${item.session_id?` · Session ${CFS.escape(String(item.session_id).slice(0,8))}…`:""}</small></div><b>${CFS.escape(status)}</b></div>${item.comment?`<div class="beta-handbook-admin-comment">${CFS.escape(item.comment)}</div>`:'<div class="beta-handbook-admin-comment empty">Kein Kommentar.</div>'}${tech.length?`<div class="beta-handbook-admin-tech">${tech.map(value=>`<span>${CFS.escape(value)}</span>`).join("")}</div>`:'<div class="beta-handbook-admin-tech empty">Keine technische Diagnose angehängt.</div>'}</article>`}).join(""):'<div class="admin-empty">Noch keine Ergebnisse aus dem Beta-Test-Handbuch.</div>'}
function renderBetaAdmin(){if(!state.betaCenter)return;renderRc();renderFeedbackInbox();renderBetaSessions();renderBetaHandbookAdmin();if(!Array.isArray(state.betaCenter.sessions))$("#betaSessionList").innerHTML='<div class="admin-empty">Beta-Testsessions sind in diesem Backend noch nicht erfasst.</div>';if(!state.betaCenter.handbook){$("#betaHandbookAdminSummary").textContent="Nicht angebunden";$("#betaHandbookAdminList").innerHTML='<div class="admin-empty">Das Beta-Testhandbuch ist hier noch nicht angebunden; es werden keine Sessionnachweise behauptet.</div>'}}
// R137: Keep private moderation notes while filtering, refreshing and saving.
// Changes remain draft-only until the corresponding moderation button is pressed.
const moderationDrafts={review:new Map(),support:new Map()};
const moderationPending={review:new Set(),support:new Set()};
let reviewReadVersion=0,supportReadVersion=0;
function moderationDraft(kind,id,remote){
  id=String(id);
  let draft=moderationDrafts[kind].get(id);
  if(!draft){
    draft={note:String(remote?.admin_note||""),revision:0,dirty:false,message:"",error:false};
    moderationDrafts[kind].set(id,draft);
  }else if(!draft.dirty&&!moderationPending[kind].has(id)&&!draft.message){
    draft.note=String(remote?.admin_note||"");
  }
  return draft;
}
function editModerationNote(kind,event){
  const target=event.target.closest(kind==='review'?'[data-review-note]':'[data-support-note]');
  if(!target)return;
  const id=target.getAttribute(kind==='review'?'data-review-note':'data-support-note');
  const draft=moderationDrafts[kind].get(String(id));if(!draft)return;
  draft.note=target.value;draft.revision++;draft.dirty=true;draft.message="";draft.error=false;
  const output=document.querySelector(`[data-moderation-message="${kind}:${CSS.escape(String(id))}"]`);
  if(output){output.textContent="Ungespeicherte Notiz – Aktion zum Speichern wählen.";output.classList.remove('is-error')}
}
function moderationMessage(kind,id,message,error=false){
  const draft=moderationDrafts[kind].get(String(id));
  if(draft){draft.message=message;draft.error=error}
  const node=document.querySelector(`[data-moderation-message="${kind}:${CSS.escape(String(id))}"]`);
  if(node){node.textContent=message;node.classList.toggle('is-error',error)}
}
function moderationRowStatus(kind,id,draft){
  const pending=moderationPending[kind].has(String(id));
  return `<small class="moderation-save-message ${draft.error?'is-error':''}" data-moderation-message="${kind}:${CFS.escape(String(id))}" role="status" aria-live="polite">${CFS.escape(draft.message||(draft.dirty?'Ungespeicherte Notiz – Aktion zum Speichern wählen.':''))}</small>`;
}
function reviewStatusClass(status){return status==="approved"?"ok":status==="rejected"?"bad":"warn"}
function reviewAppealLabel(value){return({yes:"Spricht mich an",maybe:"Interessant / unsicher",no:"Nicht mein Stil"})[value]||value||"–"}
function reviewVariantLabel(value){return({schwarz:"Schwarz",blau:"Blau",beide:"Beide",ueberarbeiten:"Noch überarbeiten"})[value]||value||"–"}
function renderPublicReviews(){
  const data=state.publicReviews,host=$("#reviewAdminList");if(!data||!host)return;
  const m=data.moderation||{};
  $("#kReviewsTotal").textContent=m.total??0;$("#kReviewsPending").textContent=m.pending??0;$("#kReviewsApproved").textContent=m.approved??0;$("#kReviewsRejected").textContent=m.rejected??0;$("#kReviewsComments").textContent=m.with_comment??0;
  const list=data.reviews||[];
  host.innerHTML=list.length?list.map(r=>{const draft=moderationDraft("review",r.id,r),busy=moderationPending.review.has(String(r.id));return `<article class="review-admin-card ${CFS.escape(r.status||"pending")}" data-review-id="${CFS.escape(r.id)}"><div class="review-admin-head"><div><div class="review-stars" aria-label="${Number(r.rating||0)} von 5 Sternen">${"★".repeat(Math.max(0,Math.min(5,Number(r.rating||0))))}${"☆".repeat(Math.max(0,5-Math.min(5,Number(r.rating||0))))}</div><strong>${CFS.escape(r.display_name||"Gast")}</strong><small>${r.updated_at?new Date(r.updated_at).toLocaleString("de-DE"):"–"}</small></div><span class="state ${reviewStatusClass(r.status)}">${CFS.escape(String(r.status||"pending").toUpperCase())}</span></div><div class="review-admin-meta"><span>${CFS.escape(reviewAppealLabel(r.appeal))}</span><span>${CFS.escape(reviewVariantLabel(r.variant))}</span><span>${Number(r.rating||0)}/5</span></div><div class="review-admin-comment ${r.comment?"":"empty"}">${r.comment?CFS.escape(r.comment):"Kein Freitext – diese strukturierte Bewertung benötigt normalerweise keine Textmoderation."}</div><label class="review-admin-note-field"><span>ADMIN-NOTIZ · NICHT ÖFFENTLICH</span><textarea maxlength="1000" data-review-note="${CFS.escape(r.id)}" placeholder="Optional: Grund, Prüfhinweis oder interne Notiz…">${CFS.escape(draft.note)}</textarea></label><div class="review-admin-actions"><button class="btn review-pending" type="button" data-review-status="pending" data-review-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>PENDING</button><button class="btn primary review-approve" type="button" data-review-status="approved" data-review-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>FREIGEBEN</button><button class="btn review-reject" type="button" data-review-status="rejected" data-review-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>ABLEHNEN</button></div>${moderationRowStatus("review",r.id,draft)}${r.moderated_at?`<small class="review-moderated">Zuletzt moderiert: ${new Date(r.moderated_at).toLocaleString("de-DE")}</small>`:""}</article>`}).join(""):'<div class="admin-empty">Keine Rezensionen für diesen Filter.</div>';
  renderFocus();
}
async function loadPublicReviews(){
  const version=++reviewReadVersion;
  const status=$("#reviewStatus")?.value||"pending",q=$("#reviewSearch")?.value.trim()||"";
  const params=new URLSearchParams();params.set("status",status);if(q)params.set("q",q);
  const data=await adminJson(`/api/admin/creator-suite/public-reviews?${params.toString()}`);
  if(version!==reviewReadVersion)return; // ignore an older filter/refresh response
  state.publicReviews=data;renderPublicReviews();
}
async function moderatePublicReview(id,status){
  id=String(id);
  if(moderationPending.review.has(id))return false;
  const draft=moderationDrafts.review.get(id);if(!draft)return false;
  const note=draft.note,revision=draft.revision;
  moderationPending.review.add(id);moderationMessage('review',id,'Speichert … bitte warten.');renderPublicReviews();
  try{
    await adminJson(`/api/admin/creator-suite/public-reviews/${encodeURIComponent(id)}`,{method:"PUT",body:JSON.stringify({status,admin_note:note})});
    const row=state.publicReviews?.reviews?.find(r=>String(r.id)===id);
    if(row){row.status=status;row.admin_note=note}
    draft.dirty=draft.revision!==revision;
    draft.message=draft.dirty?'Gespeichert. Neuere Eingaben sind noch ungespeichert.':'Moderation gespeichert.';
    draft.error=false;
    await loadPublicReviews().catch(()=>{});
    return true;
  }catch(error){
    draft.dirty=true;
    moderationMessage('review',id,'Nicht gespeichert – bitte erneut versuchen. '+String(error?.message||'Serverfehler'),true);
    return false;
  }finally{
    moderationPending.review.delete(id);renderPublicReviews();
  }
}

function supportCategoryLabel(value){return({security:"Sicherheit",account:"Account",privacy:"Datenschutz",technical:"Technik",other:"Sonstiges"})[value]||value||"–"}
function supportPriorityLabel(value){return({normal:"Normal",high:"Hoch",critical:"Kritisch"})[value]||value||"–"}
function supportStatusClass(status){return status==="resolved"?"ok":status==="rejected"?"bad":status==="reviewing"?"warn":"warn"}
function renderSupportReports(){
  const data=state.supportReports,host=$("#supportAdminList");if(!data||!host)return;
  const m=data.summary||{};
  $("#kSupportTotal").textContent=m.total??0;$("#kSupportNew").textContent=m.new??0;$("#kSupportReviewing").textContent=m.reviewing??0;$("#kSupportResolved").textContent=m.resolved??0;$("#kSupportSecurity").textContent=m.new_security??0;$("#kSupportCritical").textContent=m.critical_open??0;
  const list=data.reports||[];
  host.innerHTML=list.length?list.map(r=>{const draft=moderationDraft("support",r.id,r),busy=moderationPending.support.has(String(r.id));return `<article class="support-admin-card ${CFS.escape(r.priority||"normal")} ${CFS.escape(r.status||"new")}" data-support-id="${CFS.escape(r.id)}"><div class="support-admin-head"><div><span>${CFS.escape(supportCategoryLabel(r.category))} · ${CFS.escape(supportPriorityLabel(r.priority))}</span><strong>${CFS.escape(r.subject||"Ohne Thema")}</strong><small>${r.created_at?new Date(r.created_at).toLocaleString("de-DE"):"–"}${r.source_path?` · ${CFS.escape(r.source_path)}`:""}</small></div><span class="state ${supportStatusClass(r.status)}">${CFS.escape(String(r.status||"new").toUpperCase())}</span></div><div class="support-admin-message">${CFS.escape(r.message||"")}</div><div class="support-admin-contact"><b>KONTAKT</b><span>${r.contact_email?CFS.escape(r.contact_email):"keine E-Mail angegeben"}</span></div><label class="review-admin-note-field"><span>ADMIN-NOTIZ · NICHT ÖFFENTLICH</span><textarea maxlength="2000" data-support-note="${CFS.escape(r.id)}" placeholder="Prüfung, Entscheidung oder interner Hinweis…">${CFS.escape(draft.note)}</textarea></label><div class="support-admin-actions"><button class="btn" type="button" data-support-status="new" data-support-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>NEU</button><button class="btn" type="button" data-support-status="reviewing" data-support-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>IN PRÜFUNG</button><button class="btn primary" type="button" data-support-status="resolved" data-support-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>ERLEDIGT</button><button class="btn review-reject" type="button" data-support-status="rejected" data-support-action="${CFS.escape(r.id)}" ${busy?'disabled aria-busy="true"':''}>ABWEISEN</button></div>${moderationRowStatus("support",r.id,draft)}${r.handled_at?`<small class="review-moderated">Zuletzt bearbeitet: ${new Date(r.handled_at).toLocaleString("de-DE")}</small>`:""}</article>`}).join(""):'<div class="admin-empty">Keine Support-Meldungen für diesen Filter.</div>';
  renderFocus();
}
async function loadSupportReports(){
  const version=++supportReadVersion;
  const status=$("#supportReportStatus")?.value||"new",category=$("#supportReportCategory")?.value||"all",q=$("#supportReportSearch")?.value.trim()||"";
  const params=new URLSearchParams({status,category});if(q)params.set("q",q);
  const data=await adminJson(`/api/admin/creator-suite/support-reports?${params.toString()}`);
  if(version!==supportReadVersion)return;
  state.supportReports=data;renderSupportReports();
}
async function moderateSupportReport(id,status){
  id=String(id);
  if(moderationPending.support.has(id))return false;
  const draft=moderationDrafts.support.get(id);if(!draft)return false;
  const note=draft.note,revision=draft.revision;
  moderationPending.support.add(id);moderationMessage('support',id,'Speichert … bitte warten.');renderSupportReports();
  try{
    await adminJson(`/api/admin/creator-suite/support-reports/${encodeURIComponent(id)}`,{method:"PUT",body:JSON.stringify({status,admin_note:note})});
    const row=state.supportReports?.reports?.find(r=>String(r.id)===id);
    if(row){row.status=status;row.admin_note=note}
    draft.dirty=draft.revision!==revision;
    draft.message=draft.dirty?'Gespeichert. Neuere Eingaben sind noch ungespeichert.':'Moderation gespeichert.';
    draft.error=false;
    await loadSupportReports().catch(()=>{});
    return true;
  }catch(error){
    draft.dirty=true;
    moderationMessage('support',id,'Nicht gespeichert – bitte erneut versuchen. '+String(error?.message||'Serverfehler'),true);
    return false;
  }finally{
    moderationPending.support.delete(id);renderSupportReports();
  }
}

function renderCspTelemetry(){
  const data=state.cspTelemetry,host=$("#cspAdminList");if(!data||!host)return;
  const m=data.summary||{};
  $("#kCspOccurrences").textContent=m.occurrences??0;$("#kCspPatterns").textContent=m.unique_patterns??0;$("#kCspActive").textContent=m.active_patterns_24h??0;$("#kCspExternal").textContent=m.external_occurrences??0;
  const rows=data.reports||[];
  host.innerHTML=rows.length?rows.map(r=>`<article class="csp-admin-card"><div><strong>${CFS.escape(r.effective_directive||"unknown")}</strong><span>${CFS.escape(r.blocked_kind||"unknown")}${r.blocked_host?` · ${CFS.escape(r.blocked_host)}`:""}</span></div><div><b>${Number(r.occurrences||0)}×</b><small>${CFS.escape(r.document_route||"/")}${r.source_route&&r.source_route!=="unknown"?` ← ${CFS.escape(r.source_route)}`:""}</small><em>${r.last_seen?new Date(r.last_seen).toLocaleString("de-DE"):"–"}</em></div></article>`).join(""):'<div class="admin-empty">Keine CSP-Verstöße gespeichert.</div>';
}
async function loadCspTelemetry(){state.cspTelemetry=await adminJson('/api/admin/creator-suite/csp-reports');renderCspTelemetry()}

function renderAcceptanceEditor(){
  const protocols=state.releaseOps?.protocols||{},select=$("#acceptanceProtocol"),keys=Object.keys(protocols);
  const current=select.value;
  select.innerHTML=keys.map(key=>`<option value="${CFS.escape(key)}">${CFS.escape(protocols[key].label||key)}</option>`).join("");
  if(current&&keys.includes(current))select.value=current;
  const protocol=protocols[select.value]||protocols[keys[0]];
  if(!protocol){$("#acceptanceSteps").innerHTML="";return}
  const latest=state.releaseOps?.acceptances?.latest?.[protocol.key]||null,byId=new Map((latest?.step_results||[]).map(step=>[step.id,step]));
  $("#acceptanceSteps").innerHTML=(protocol.steps||[]).map(step=>{const status=byId.get(step.id)?.status||"pending";return `<div class="acceptance-step" data-acceptance-step="${CFS.escape(step.id)}"><label>${CFS.escape(step.label)}${step.required?" *":""}</label><select data-acceptance-status aria-label="Abnahmestatus: ${CFS.escape(step.label)}"><option value="pending" ${status==="pending"?"selected":""}>PENDING</option><option value="pass" ${status==="pass"?"selected":""}>PASS</option><option value="fail" ${status==="fail"?"selected":""}>FAIL</option><option value="skip" ${status==="skip"?"selected":""}>SKIP</option></select></div>`}).join("");
  $("#acceptanceTarget").value=latest?.target||"";
  $("#acceptanceReference").value=latest?.reference||"";
  $("#acceptanceNotes").value=latest?.notes||"";
}
function creatorOptions(){return (state.data?.creators||[]).map(c=>`<option value="${CFS.escape(c.id)}">${CFS.escape(c.display_name||c.email||c.id)}</option>`).join("")}
function renderReleaseOps(){
  const ops=state.releaseOps;if(!ops)return;
  const gate=ops.go_no_go||{};
  $("#releaseGoStatus").textContent=String(gate.recommendation||"hold").toUpperCase();
  $("#releaseGoStatus").className=`release-go-status ${gate.recommendation==="go"?"go":"hold"}`;
  $("#releaseGoScore").textContent=`${gate.score||0}% · ${gate.passed||0}/${gate.total||0}`;
  $("#releaseGoChecks").innerHTML=(gate.checks||[]).map(c=>`<div class="release-go-check ${c.ok?"ok":"bad"}"><span>${CFS.escape(c.label)}</span><b>${c.ok?"PASS":"BLOCK"}</b></div>`).join("");
  renderAcceptanceEditor();
  const cohorts=ops.cohorts?.items||[];
  $("#releaseCohortList").innerHTML=cohorts.length?cohorts.map(c=>`<article class="release-cohort"><div class="release-cohort-head"><div><strong>${CFS.escape(c.name)}</strong><small>${CFS.escape(String(c.stage).toUpperCase())} · ${CFS.escape(String(c.status).toUpperCase())}</small></div><b>${c.evaluation?.score||0}%</b></div><div class="release-go-check ${c.evaluation?.ready?"ok":"bad"}"><span>${c.evaluation?.active_members||0}/${c.evaluation?.target_testers||c.target_testers} Tester · ${c.evaluation?.completed_sessions??"–"} Sessions</span><b>${c.evaluation?.ready?"READY":"OFFEN"}</b></div><div class="cohort-members">${(c.members||[]).map(m=>`<div class="cohort-member"><span>${CFS.escape(m.creator?.display_name||m.creator_id)}</span><b>${CFS.escape(String(m.status||"").toUpperCase())}</b></div>`).join("")||'<small>Noch keine Creator zugewiesen.</small>'}</div><div class="cohort-member-actions"><select data-cohort-creator="${CFS.escape(c.id)}">${creatorOptions()}</select><select data-cohort-member-status="${CFS.escape(c.id)}"><option value="invited">INVITED</option><option value="active">ACTIVE</option><option value="completed">COMPLETED</option><option value="removed">REMOVED</option></select><button class="btn" data-save-cohort-member="${CFS.escape(c.id)}">CREATOR SETZEN</button></div></article>`).join(""):'<div class="admin-empty">Noch kein V39 Release Cohort.</div>';
  const decisions=ops.decisions||[];
  $("#releaseDecisionHistory").innerHTML=decisions.length?decisions.slice(0,12).map(d=>`<article class="release-decision-row"><strong>${CFS.escape(String(d.decision||"hold").toUpperCase())} · Empfehlung ${CFS.escape(String(d.recommendation||"hold").toUpperCase())}</strong><span>${CFS.escape(d.rationale||"")}</span><small>${d.created_at?new Date(d.created_at).toLocaleString("de-DE"):""}</small></article>`).join(""):'<div class="admin-empty">Noch keine finale Entscheidung.</div>';
}
async function loadReleaseOps(){state.releaseOps=await adminJson("/api/admin/creator-suite/release-operations");renderReleaseOps()}
async function saveAcceptance(){
  const protocol=$("#acceptanceProtocol").value,steps=[...$("#acceptanceSteps").querySelectorAll("[data-acceptance-step]")].map(row=>({id:row.dataset.acceptanceStep,status:row.querySelector("[data-acceptance-status]").value}));
  await adminJson("/api/admin/creator-suite/release-acceptance",{method:"POST",body:JSON.stringify({protocol,step_results:steps,target:$("#acceptanceTarget").value.trim(),reference:$("#acceptanceReference").value.trim(),notes:$("#acceptanceNotes").value.trim(),release_version:state.releaseOps?.release_version||""})});
  toast("Acceptance Snapshot gespeichert.");await Promise.all([loadReleaseOps(),loadProduction()]);
}
async function createCohort(){
  await adminJson("/api/admin/creator-suite/release-cohorts",{method:"POST",body:JSON.stringify({stage:$("#cohortStage").value,name:$("#cohortName").value.trim(),target_testers:Number($("#cohortTarget").value||5),status:"active"})});
  $("#cohortName").value="";toast("Release Cohort erstellt.");await loadReleaseOps();
}
async function saveCohortMember(cohortId){
  const creator=document.querySelector(`[data-cohort-creator="${CSS.escape(cohortId)}"]`)?.value,status=document.querySelector(`[data-cohort-member-status="${CSS.escape(cohortId)}"]`)?.value||"invited";
  if(!creator)throw new Error("Creator auswählen.");
  await adminJson(`/api/admin/creator-suite/release-cohorts/${encodeURIComponent(cohortId)}/members/${encodeURIComponent(creator)}`,{method:"PUT",body:JSON.stringify({status,sessions_required:1})});
  toast("Cohort-Mitglied aktualisiert.");await loadReleaseOps();
}
async function saveReleaseDecision(){
  await adminJson("/api/admin/creator-suite/release-decisions",{method:"POST",body:JSON.stringify({decision:$("#releaseDecision").value,rationale:$("#releaseDecisionRationale").value.trim()})});
  $("#releaseDecisionRationale").value="";toast("Go/No-Go Entscheidung gespeichert.");await loadReleaseOps();
}
function renderProduction(){
  const p=state.production?.readiness;if(!p)return;
  $("#prodScore").textContent=`${p.score||0}%`;
  const doctor=state.configDoctor?.runtime||null;
  if(doctor){
    $("#configDoctorScore").textContent=doctor.ready?`READY ${doctor.passed}/${doctor.total}`:`BLOCKED ${doctor.passed}/${doctor.total}`;
    $("#configDoctorScore").className=`config-doctor-score ${doctor.ready?"ready":"blocked"}`;
    $("#configDoctorChecks").innerHTML=(doctor.checks||[]).map(c=>`<div class="config-doctor-row ${CFS.escape(c.status||"missing")}"><span>${CFS.escape(c.name)}</span><b>${CFS.escape(String(c.status||"").toUpperCase())}</b></div>`).join("");
  }else{
    $("#configDoctorScore").textContent="–";$("#configDoctorScore").className="config-doctor-score";$("#configDoctorChecks").innerHTML="";
  }
  $("#prodChecks").innerHTML=(p.checks||[]).map(c=>`<div class="prod-check ${c.ok?"ok":"bad"}"><span>${CFS.escape(c.label)}</span><b>${c.ok?"PASS":"OFFEN"}</b></div>`).join("");
  const stripe=state.production?.stripe_testmode||{};
  $("#stripeTestmodeStatus").textContent=stripe.verified?`VERIFIED ${stripe.passed}/${stripe.total}`:`OFFEN ${stripe.passed||0}/${stripe.total||0}`;
  $("#stripeTestmodeChecks").textContent=(stripe.checks||[]).map(c=>`${c.ok?"✓":"○"} ${c.type}`).join(" · ");
  const list=state.billingCenter?.subscriptions||[];
  $("#billingAdminList").innerHTML=list.length?list.map(s=>`<div class="billing-admin-row"><div><strong>${CFS.escape(s.creator?.display_name||"Creator")}</strong><small>${CFS.escape(s.creator?.email||"")}</small></div><div><small>PLAN</small><strong>${CFS.escape(String(s.plan||"free").toUpperCase())}</strong></div><div><small>STATUS</small><strong>${CFS.escape(String(s.status||"none").toUpperCase())}</strong></div><div><small>ZUGRIFF</small><strong>${s.access_active?"AKTIV":"AUS"}</strong></div></div>`).join(""):'<div class="admin-empty">Noch keine Billing-Subscription.</div>';
  const finance=state.paypalFinance;
  $("#paypalFinanceTotals").innerHTML=finance?.ok?(finance.totals.length?finance.totals.map(row=>`<div><small>${CFS.escape(String(row.environment).toUpperCase())} · ${CFS.escape(String(row.status).toUpperCase())}</small><strong>${CFS.escape((Number(row.gross_cents)/100).toFixed(2))} ${CFS.escape(row.currency||"")}</strong><span>Fees ${CFS.escape((Number(row.fees_cents)/100).toFixed(2))} · Refunds ${CFS.escape((Number(row.refunded_cents)/100).toFixed(2))}</span></div>`).join(""):'<span>Noch keine PayPal-Transaktionen.</span>'):'<span>Finanzdaten nach Datenbankmigration 048 verfügbar.</span>';
  $("#paypalFinanceOrders").innerHTML=finance?.ok?(finance.orders||[]).slice(0,20).map(row=>`<div class="paypal-finance-order"><span>${CFS.escape(String(row.product_key||"Produkt"))}</span><span>${CFS.escape(String(row.environment).toUpperCase())}</span><span>${CFS.escape(String(row.status).toUpperCase())}</span><strong>${CFS.escape((Number(row.amount_cents)/100).toFixed(2))} ${CFS.escape(row.currency)}</strong>${row.environment==="sandbox"&&Number(row.refunded_cents)<Number(row.amount_cents)&&["captured","partially_refunded"].includes(row.status)?`<button class="btn paypal-refund-button" data-paypal-refund="${CFS.escape(row.id)}">SANDBOX RÜCKERSTATTEN</button>`:""}</div>`).join(""):'<span class="admin-empty">Keine freigegebenen Finanzdaten geladen.</span>';
  const kinds=state.production?.evidence?.kinds||[];
  const select=$("#prodEvidenceKind"),current=select.value;
  select.innerHTML=kinds.map(kind=>`<option value="${CFS.escape(kind)}">${CFS.escape(kind.toUpperCase())}</option>`).join("");
  if(current&&kinds.includes(current))select.value=current;
  const history=state.production?.evidence?.history||[];
  $("#prodEvidenceList").innerHTML=history.length?history.slice(0,40).map(e=>`<article class="prod-evidence-row ${CFS.escape(e.status||"")}"><div><strong>${CFS.escape(String(e.kind||"").toUpperCase())}</strong><small>Release ${CFS.escape(e.release_version||"–")}</small></div><strong>${CFS.escape(String(e.status||"").toUpperCase())}</strong><small>${CFS.escape(e.source||"manual")}</small><small>${e.observed_at?new Date(e.observed_at).toLocaleString("de-DE"):"–"}</small><small class="evidence-proof">${CFS.escape(e.reference||e.artifact_sha256||e.notes||"Keine Referenz")}</small></article>`).join(""):'<div class="admin-empty">Noch keine Production Evidence gespeichert.</div>';
}
async function loadProduction(){const [production,billing,doctor,paypalFinance]=await Promise.all([adminJson("/api/admin/creator-suite/production-readiness"),adminJson("/api/admin/creator-suite/billing-center"),adminJson("/api/admin/creator-suite/config-doctor"),adminJson("/api/admin/creator-suite/paypal-finance").catch(()=>null)]);state.production=production;state.billingCenter=billing;state.configDoctor=doctor;state.paypalFinance=paypalFinance;renderProduction()}
async function refundPayPalSandbox(orderId){if(!confirm("Diese PayPal-Sandbox-Transaktion vollständig rückerstatten? Live-Zahlungen sind hier ausgeschlossen."))return;await adminJson(`/api/admin/creator-suite/paypal-orders/${encodeURIComponent(orderId)}/refund`,{method:"POST",body:"{}"});toast("Sandbox-Rückerstattung verarbeitet.");await loadProduction()}
document.addEventListener("click",event=>{const button=event.target.closest("[data-paypal-refund]");if(button){button.disabled=true;refundPayPalSandbox(button.dataset.paypalRefund).catch(error=>toast(error.message,true)).finally(()=>{button.disabled=false});}});
async function loadBetaCenter(){state.betaCenter=await adminJson("/api/admin/creator-suite/beta-center");renderBetaAdmin();renderFocus();await loadBetaSessions()}
let adminBetaSessionCursor=null,adminBetaSessionsHaveMore=false,adminBetaSessionsLoading=false,adminBetaSessions=[];
async function loadBetaSessions(append=false){
  const host=$("#betaSessionList"),summary=$("#betaSessionSummary"),more=$("#loadMoreBetaSessions");
  if(!host||!summary)return;
  if(!append){adminBetaSessionCursor=null;adminBetaSessionsHaveMore=false;adminBetaSessions=[]}
  if(adminBetaSessionsLoading)return;
  if(more)more.onclick=()=>loadBetaSessions(true);
  adminBetaSessionsLoading=true;
  if(more){more.disabled=true;more.textContent="SESSIONS WERDEN GELADEN …"}
  try{
    const query=new URLSearchParams({limit:"50"});
    if(append&&adminBetaSessionCursor)query.set("cursor",adminBetaSessionCursor);
    const data=await adminJson("/api/admin/creator-suite/beta-sessions?"+query.toString());
    const s=data.summary||{};
    summary.innerHTML=`<div><b>${Number(s.total||0)}</b><span>SESSIONS</span></div><div><b>${Number(s.testers||0)}</b><span>TESTER</span></div><div><b>${Number(s.completed||0)}</b><span>ABGESCHLOSSEN</span></div><div><b>${Number(s.passed_steps||0)}</b><span>PASS</span></div><div><b>${Number(s.failed_or_blocked_steps||0)}</b><span>FEHLER / BLOCKER</span></div>`;
    const seen=new Set(adminBetaSessions.map(item=>String(item.id)));
    adminBetaSessions.push(...(data.sessions||[]).filter(item=>!seen.has(String(item.id))));
    adminBetaSessionCursor=data.pagination?.next_cursor||null;
    adminBetaSessionsHaveMore=data.pagination?.has_more===true;
    const rows=adminBetaSessions;
    host.innerHTML=rows.length?rows.map(item=>`<article class="beta-session-card"><strong>${CFS.escape(item.display_name||"Creator")} · ${CFS.escape(item.cohort_name||"Beta-Kohorte")}</strong><small>${CFS.escape(item.email||"")} · ${new Date(item.started_at).toLocaleString("de-DE")}</small><small>${CFS.escape(item.status.toUpperCase())} · App ${CFS.escape(item.app_version)} · Matrix ${CFS.escape(item.matrix_version)} · ${CFS.escape(item.environment)}</small><small>${Number(item.passed||0)}/${Number(item.step_count||0)} PASS · ${Number(item.issues||0)} FEHLER/BLOCKER · ${Number(item.pending||0)} OFFEN</small><button class="btn" type="button" data-beta-session-detail="${CFS.escape(item.id)}">SCHRITTE, NACHWEISE & KOMMENTARE</button><div data-beta-session-detail-host="${CFS.escape(item.id)}" hidden></div></article>`).join(""):'<div class="admin-empty">Noch keine persistenten Beta-Sessions.</div>';
    host.onclick=async event=>{const button=event.target.closest("[data-beta-session-detail]");if(!button)return;const id=button.dataset.betaSessionDetail,target=host.querySelector(`[data-beta-session-detail-host="${CSS.escape(id)}"]`);if(!target)return;if(!target.hidden){target.hidden=true;return}button.disabled=true;try{const detail=await adminJson(`/api/admin/creator-suite/beta-sessions/${encodeURIComponent(id)}`),session=detail.session;target.innerHTML=(session.steps||[]).map(step=>`<div class="beta-session-step"><strong>${CFS.escape(step.group)} · ${CFS.escape(step.title)} · ${CFS.escape(step.status.toUpperCase())}</strong><small>${CFS.escape(step.reference||"Kein Nachweis")}</small><p>${CFS.escape(step.notes||"Kein Kommentar")}</p></div>`).join("")||"<p>Keine Einzelschritte gespeichert.</p>";target.hidden=false}catch(error){toast(error.message,true)}finally{button.disabled=false}};
  }catch(error){summary.textContent="Persistente Sessions sind derzeit nicht verfügbar.";if(!append)host.innerHTML='<div class="admin-empty">Serverseitige Beta-Sessions nicht verfügbar; bestehende Feedbackdaten bleiben erhalten.</div>';adminBetaSessionsHaveMore=false}
  finally{adminBetaSessionsLoading=false;if(more){more.disabled=false;more.hidden=!adminBetaSessionsHaveMore;more.textContent="ÄLTERE SESSIONS LADEN"}}
}
async function saveFeedback(id){
  id=String(id);
  if(feedbackSaving.has(id))return false;
  const remote=feedbackRow(id);if(!remote)return false;
  const draft=feedbackDraft(id,remote),status=draft.status,admin_notes=draft.admin_notes,revision=draft.revision;
  feedbackSaving.add(id);
  const button=document.querySelector(`[data-save-feedback="${CSS.escape(id)}"]`);
  if(button){button.disabled=true;button.setAttribute('aria-busy','true');button.textContent="SPEICHERT …"}
  feedbackSaveMessage(id,"Speichert … bitte warten.");
  try{
    const storedStatus=({fixed:"resolved",closed:"rejected"})[status]||status;
    await adminJson(`/api/admin/owner-beta/feedback/${encodeURIComponent(id)}`,{method:"PUT",body:JSON.stringify({status:storedStatus,admin_notes})});
    // Keep the last confirmed values locally even if the next GET is slightly stale.
    const current=feedbackRow(id);if(current){current.status=status;current.admin_notes=admin_notes}
    if(draft.revision===revision){draft.dirty=false;draft.message="Feedback gespeichert."}
    else {draft.dirty=true;draft.message="Gespeichert. Neuere Eingaben sind noch ungespeichert."}
    draft.error=false;
    await loadBetaCenter().catch(()=>{});
    return true;
  }catch(error){
    draft.dirty=true;
    feedbackSaveMessage(id,"Nicht gespeichert – bitte erneut versuchen. "+String(error?.message||"Serverfehler"),true);
    return false;
  }finally{
    feedbackSaving.delete(id);
    renderFeedbackInbox();
  }
}
async function saveProductionEvidence(){
  const evidenceStatus={verified:"pass",failed:"fail",revoked:"blocked"};
  const payload={
    kind:$("#prodEvidenceKind").value,
    status:evidenceStatus[$("#prodEvidenceStatus").value]||$("#prodEvidenceStatus").value,
    source:$("#prodEvidenceSource").value.trim(),
    reference:$("#prodEvidenceReference").value.trim(),
    artifact_sha256:$("#prodEvidenceSha").value.trim(),
    notes:$("#prodEvidenceNotes").value.trim(),
    release_version:state.production?.release_version||""
  };
  await adminJson("/api/admin/creator-suite/production-evidence",{method:"POST",body:JSON.stringify(payload)});
  $("#prodEvidenceReference").value="";$("#prodEvidenceSha").value="";$("#prodEvidenceNotes").value="";
  toast("Production Evidence gespeichert.");
  await loadProduction();
}
function render(){renderSummary();renderRootAccess();renderAdminElevation();renderAdminAudit();renderIncidentState();renderFocus();renderRows();renderDetail();renderBetaAdmin();renderPublicReviews();renderSupportReports();renderCspTelemetry();renderProduction();renderReleaseOps()}
async function load(){state.data=await adminJson('/api/admin/creator-suite/overview');if(state.selected&&!state.data.creators.some(c=>c.id===state.selected))state.selected=null;render()}
async function saveBeta(id){try{await adminJson(`/api/admin/creator-suite/creators/${encodeURIComponent(id)}/beta`,{method:'PUT',body:JSON.stringify({status:$("#betaStatus").value,notes:$("#betaNotes").value})});toast('Beta-Status gespeichert.');await load()}catch(e){toast(e.message,true)}}
async function syncTikTok(id){const b=$("#forceTikTokSync");b.disabled=true;try{await adminJson(`/api/admin/creator-suite/creators/${encodeURIComponent(id)}/sync-tiktok`,{method:'POST',body:'{}'});toast('TikTok Profil aktualisiert.');await load()}catch(e){toast(e.message,true)}finally{if(document.body.contains(b))b.disabled=false}}
function bindAdminWorkspaceUx(){
  const panels=[...document.querySelectorAll('details.admin-workspace[id]')];
  const controls=[...document.querySelectorAll('[data-admin-open]')];
  const byId=new Map(panels.map(panel=>[panel.id,panel]));
  // Explicit associations keep large admin areas discoverable for keyboard/AT users.
  for(const control of controls){
    const panel=byId.get(control.dataset.adminOpen);
    if(!panel)continue;
    control.setAttribute('aria-controls',panel.id);
    control.setAttribute('aria-expanded',String(panel.open));
  }
  const sync=()=>{
    const opened=panels.filter(panel=>panel.open);
    controls.forEach(control=>{
      const panel=byId.get(control.dataset.adminOpen);
      if(!panel)return;
      control.setAttribute('aria-expanded',String(panel.open));
      control.classList.toggle('active',panel.open && opened[opened.length-1]===panel);
    });
  };
  const show=(id,{focus=false,scroll=true}={})=>{
    const panel=byId.get(id);
    if(!panel)return false;
    panel.open=true;
    sync();
    // Focusing the native summary announces the opened section and avoids a
    // stranded keyboard cursor in the quick-action row above the content.
    const summary=panel.querySelector(':scope > summary');
    if(focus && summary)summary.focus({preventScroll:true});
    if(scroll)panel.scrollIntoView({behavior:'auto',block:'start'});
    return true;
  };
  controls.forEach(control=>control.addEventListener('click',()=>{
    const id=control.dataset.adminOpen;
    if(!show(id,{focus:true}))return;
    // replaceState updates the deep link without creating a back-button entry
    // for every admin panel click or exposing any privileged server data.
    if(window.history?.replaceState)window.history.replaceState(null,'','#'+encodeURIComponent(id));
  }));
  panels.forEach(panel=>panel.addEventListener('toggle',sync));
  const openHash=()=>{
    let id='';
    try{id=decodeURIComponent(location.hash.slice(1))}catch{return}
    if(!byId.has(id))return; // #adminSecurity and ordinary anchors still work natively.
    show(id,{scroll:true});
  };
  window.addEventListener('hashchange',openHash);
  // The browser may have tried to jump before a closed <details> was opened.
  openHash();
  sync();
}

document.addEventListener('DOMContentLoaded',async()=>{bindAdminWorkspaceUx();bindIncidentDraft();const me=await CFS.requireAuth();if(!me)return;if(!me.admin){location.replace('/pages/dashboard.html');return}state.me=me;renderRootAccess();$("#adminElevationUnlock").onclick=unlockAdminElevation;$("#adminElevationLock").onclick=lockAdminElevation;$("#adminElevationPassword").addEventListener("keydown",e=>{if(e.key==="Enter")unlockAdminElevation()});$("#refreshAdminAudit").onclick=()=>loadAdminAudit().catch(e=>toast(e.message,true));$("#exportAdminAudit").onclick=exportAdminAudit;for(const id of ['adminSearch','adminPlan','adminBeta','adminHealth'])$("#"+id).addEventListener(id==='adminSearch'?'input':'change',()=>{renderRows();renderDetail()});$("#adminRows").onclick=e=>{const r=e.target.closest('[data-id]');if(r){state.selected=r.dataset.id;renderRows();renderDetail()}};$("#adminRefresh").onclick=()=>Promise.all([loadAdminElevation(),loadAdminAudit(),loadIncidentState(),load(),loadBetaCenter(),loadPublicReviews(),loadSupportReports(),loadCspTelemetry(),loadProduction(),loadReleaseOps()]).catch(e=>toast(e.message,true));$("#refreshReviews").onclick=()=>loadPublicReviews().catch(e=>toast(e.message,true));$("#reviewStatus").onchange=()=>loadPublicReviews().catch(e=>toast(e.message,true));let reviewSearchTimer=null;$("#reviewSearch").oninput=()=>{clearTimeout(reviewSearchTimer);reviewSearchTimer=setTimeout(()=>loadPublicReviews().catch(e=>toast(e.message,true)),250)};$("#reviewAdminList").addEventListener("input",e=>editModerationNote("review",e));$("#reviewAdminList").onclick=e=>{const b=e.target.closest("[data-review-action]");if(b)moderatePublicReview(b.dataset.reviewAction,b.dataset.reviewStatus).catch(err=>toast(err.message,true))};$("#refreshSupportReports").onclick=()=>loadSupportReports().catch(e=>toast(e.message,true));$("#refreshCspReports").onclick=()=>loadCspTelemetry().catch(e=>toast(e.message,true));$("#supportReportStatus").onchange=()=>loadSupportReports().catch(e=>toast(e.message,true));$("#supportReportCategory").onchange=()=>loadSupportReports().catch(e=>toast(e.message,true));let supportSearchTimer=null;$("#supportReportSearch").oninput=()=>{clearTimeout(supportSearchTimer);supportSearchTimer=setTimeout(()=>loadSupportReports().catch(e=>toast(e.message,true)),250)};$("#supportAdminList").addEventListener("input",e=>editModerationNote("support",e));$("#supportAdminList").onclick=e=>{const b=e.target.closest("[data-support-action]");if(b)moderateSupportReport(b.dataset.supportAction,b.dataset.supportStatus).catch(err=>toast(err.message,true))};$("#refreshBetaInbox").onclick=()=>loadBetaCenter().catch(e=>toast(e.message,true));$("#refreshProduction").onclick=()=>loadProduction().catch(e=>toast(e.message,true));$("#saveProductionEvidence").onclick=()=>saveProductionEvidence().catch(e=>toast(e.message,true));$("#refreshReleaseOps").onclick=()=>loadReleaseOps().catch(e=>toast(e.message,true));$("#acceptanceProtocol").onchange=renderAcceptanceEditor;$("#saveAcceptance").onclick=()=>saveAcceptance().catch(e=>toast(e.message,true));$("#createCohort").onclick=()=>createCohort().catch(e=>toast(e.message,true));$("#releaseCohortList").onclick=e=>{const b=e.target.closest("[data-save-cohort-member]");if(b)saveCohortMember(b.dataset.saveCohortMember).catch(err=>toast(err.message,true))};$("#saveReleaseDecision").onclick=()=>saveReleaseDecision().catch(e=>toast(e.message,true));$("#feedbackFilter").onchange=renderFeedbackInbox;$("#feedbackInbox").addEventListener("input",editFeedbackDraft);$("#feedbackInbox").addEventListener("change",editFeedbackDraft);$("#feedbackInbox").onclick=e=>{const b=e.target.closest("[data-save-feedback]");if(b)saveFeedback(b.dataset.saveFeedback).catch(err=>toast(err.message,true))};$("#refreshIncidentState").onclick=()=>loadIncidentState().catch(e=>toast(e.message,true));$("#saveIncidentState").onclick=()=>saveIncidentState().catch(e=>toast(e.message,true));try{await Promise.all([loadAdminElevation(),loadAdminAudit(),loadIncidentState(),load(),loadBetaCenter(),loadPublicReviews(),loadSupportReports(),loadCspTelemetry(),loadProduction(),loadReleaseOps()])}catch(e){toast(e.message,true)}});
setInterval(renderAdminElevation,30000);
})();

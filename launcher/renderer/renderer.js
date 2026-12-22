"use strict";

const api = window.cfsLauncher;
const $ = id => document.getElementById(id);
const websiteStatus = $("websiteStatus");
const obsStatus = $("obsStatus");
const jobStatus = $("jobStatus");
const globalStatus = $("globalStatus");

function setPill(element, value) {
  const label = String(value || "unbekannt").replaceAll("_", " ").toUpperCase();
  element.textContent = label;
  element.dataset.state = String(value || "unknown");
}

function showError(error) {
  const messages = {
    FFMPEG_NOT_CONFIGURED: "FFmpeg ist auf diesem Gerät nicht konfiguriert.",
    FFPROBE_NOT_CONFIGURED: "FFprobe ist auf diesem Gerät nicht konfiguriert.",
    FFMPEG_NOT_FOUND: "Die konfigurierte FFmpeg-Datei wurde nicht gefunden.",
    FFPROBE_NOT_FOUND: "Die konfigurierte FFprobe-Datei wurde nicht gefunden.",
    INVALID_RENDER_CLIP_RANGE: "Ein Clip hat ungültige Start- oder Endpunkte.",
    RENDER_TIMEOUT: "Der Export hat das Zeitlimit erreicht.",
    RENDER_CANCELED: "Der Export wurde abgebrochen.",
    RENDER_OUTPUT_INVALID: "Die erzeugte Videodatei konnte nicht validiert werden.",
    RENDER_PROCESS_FAILED: "FFmpeg konnte den Export nicht erfolgreich abschließen.",
    PROBE_PROCESS_FAILED: "FFprobe konnte die Exportdatei nicht prüfen."
  };
  const detail = messages[error?.code] || (error?.code ? error.code + ": " + (error.message || "Fehler") : "Unbekannter Launcher-Fehler");
  globalStatus.textContent = detail;
  globalStatus.dataset.state = "error";
}
function renderState(result) {
  if (!result?.ok) {
    showError(result?.error);
    return;
  }
  const state = result.state || {};
  const website = state.website || {};
  const obs = state.obs || {};
  const job = state.job || null;
  const visibleError = website.error || obs.error || null;
  setPill(websiteStatus, website.status);
  setPill(obsStatus, obs.status);
  setPill(jobStatus, job?.status || "kein_job");
  $("storageBadge").textContent = state.storage?.available ? "SECURE STORE AKTIV" : "SECURE STORE PRÜFEN";
  $("storageBadge").dataset.state = state.storage?.available ? "ready" : "error";
  $("configuredOrigin").textContent = website.origin || "—";
  $("deviceId").textContent = website.deviceId || "—";
  $("lastChecked").textContent = website.lastCheckedAt ? new Date(website.lastCheckedAt).toLocaleString("de-DE") : "—";
  $("obsVersion").textContent = obs.version || "—";
  $("currentScene").textContent = obs.currentScene || "—";
  $("sourceCount").textContent = String(Array.isArray(obs.sources) ? obs.sources.length : 0);
  $("jobId").textContent = job?.id || "—";
  $("jobKind").textContent = job?.kind || "—";
  const project = job?.payload?.manifest;
  $("jobProject").textContent = typeof project?.project_title === "string" && project.project_title.trim()
    ? project.project_title.trim()
    : "Kein Projekt zugeordnet";
  const projectId = $("jobProjectId");
  if (typeof project?.project_id === "string" && project.project_id.trim()) {
    projectId.textContent = "Projekt-ID: " + project.project_id.trim();
    projectId.hidden = false;
  } else {
    projectId.textContent = "";
    projectId.hidden = true;
  }
  const outputs = $("renderOutputs");
  if (outputs) {
    outputs.replaceChildren();
    for (const item of state.renderOutputs || []) {
      const row = document.createElement("article"); row.className = "render-output";
      const title = document.createElement("strong"); title.textContent = item.file_name || "Exportdatei";
      const details = document.createElement("div");
      details.textContent = [item.path, item.bytes ? String(item.bytes) + " Bytes" : "", item.duration_seconds ? Number(item.duration_seconds).toFixed(2) + " s" : "", item.width && item.height ? item.width + " × " + item.height : "", item.video_codec, item.audio_codec].filter(Boolean).join(" · ");
      row.append(title, details); outputs.append(row);
    }
  }
  if (state.registration?.userCode) {
    $("registration").classList.remove("hidden");
    $("userCode").textContent = state.registration.userCode;
  } else {
    $("registration").classList.add("hidden");
    $("userCode").textContent = "—";
  }
  globalStatus.textContent = visibleError ? `${visibleError.code}: ${visibleError.message}` : "Bereit. Netzwerkaktionen werden nur auf ausdrückliche Bedienung ausgeführt.";
  globalStatus.dataset.state = visibleError ? "error" : "ready";
  if (state.renderError?.code) showError(state.renderError);
  else if (job?.resumed) { globalStatus.textContent = "Dein noch nicht gestarteter Exportauftrag wurde wieder aufgenommen."; globalStatus.dataset.state = "ready"; }
  else if (!job) { globalStatus.textContent = "Bereit. Ein früherer eigener Auftrag kann ausdrücklich wieder aufgenommen werden."; globalStatus.dataset.state = "ready"; }
}

function showRenderProgress(progress) {
  if (!progress || typeof progress !== "object") return;
  const section = $("renderProgress"), label = $("renderProgressLabel"), bar = $("renderProgressBar"), cancel = $("cancelRender");
  section.hidden = false;
  const percent = Math.max(0, Math.min(100, Number(progress.percent) || 0));
  bar.value = percent;
  bar.setAttribute("aria-label", "Renderfortschritt " + Math.round(percent) + " Prozent");
  const count = Number(progress.clip_count) || 0, index = Number(progress.clip_index) || 0;
  const labels = { starting: "Render wird vorbereitet.", rendering: "Clip " + index + " von " + count + " · " + Math.round(percent) + " %", clip_complete: "Clip " + index + " von " + count + " validiert.", complete: "Render abgeschlossen und validiert.", cancel_requested: "Abbruch wird ausgeführt …", canceled: "Render abgebrochen.", failed: "Render fehlgeschlagen." };
  label.textContent = labels[progress.phase] || "Renderstatus: " + String(progress.phase || "unbekannt");
  cancel.hidden = !["starting", "rendering", "clip_complete"].includes(progress.phase);
  cancel.disabled = progress.phase === "cancel_requested";
}
function setRenderRunning(running) {
  $("claimJob").disabled = running;
  $("renderJob").disabled = running;
  $("failJob").disabled = running;
  $("cancelRender").hidden = !running;
  $("cancelRender").disabled = false;
  if (running) $("renderProgress").hidden = false;
}
if (typeof api.onRenderProgress === "function") api.onRenderProgress(showRenderProgress);

async function refresh() {
  try { renderState(await api.getState()); } catch (error) { showError(error); }
}

async function call(action) {
  try { renderState(await action()); }
  catch (error) { showError(error); }
}

$("configure").addEventListener("click", () => call(() => api.configure({
  origin: $("origin").value,
  machineName: $("machineName").value
})));
$("register").addEventListener("click", () => call(() => api.register({
  machineName: $("machineName").value,
  clientVersion: "Website-3 Electron 0.1.0"
})));
$("heartbeat").addEventListener("click", () => call(() => api.heartbeat()));
$("clearCredential").addEventListener("click", () => {
  if (window.confirm("Gespeichertes Gerätecredential wirklich löschen?")) call(() => api.clearCredential());
});
$("openVerification").addEventListener("click", () => call(() => api.openVerification()));
$("connectObs").addEventListener("click", () => {
  const password = $("obsPassword").value;
  call(() => api.connectObs({ url: $("obsUrl").value, password })).finally(() => { $("obsPassword").value = ""; });
});
$("disconnectObs").addEventListener("click", () => call(() => api.disconnectObs()));
$("claimJob").addEventListener("click", () => call(() => api.claimExport()));
$("resumeJob").addEventListener("click", () => call(() => api.resumeExport()));
$("renderJob").addEventListener("click", async () => {
  if ($("renderJob").disabled) return;
  setRenderRunning(true);
  showRenderProgress({phase:"starting",percent:0,clip_index:0,clip_count:0});
  try { await call(() => api.renderExport()); await refresh(); }
  finally { setRenderRunning(false); }
});
$("cancelRender").addEventListener("click", () => {
  $("cancelRender").disabled = true;
  showRenderProgress({phase:"cancel_requested",percent:Number($("renderProgressBar").value),clip_index:0,clip_count:0});
  call(() => api.cancelRender());
});
$("failJob").addEventListener("click", () => call(() => api.reportJob({ status: "failed", error: "Manuell als fehlgeschlagen gemeldet" })));

refresh();

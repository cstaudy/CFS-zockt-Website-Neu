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
  const detail = error?.code ? `${error.code}: ${error.message || "Fehler"}` : "Unbekannter Launcher-Fehler";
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
  if (state.registration?.userCode) {
    $("registration").classList.remove("hidden");
    $("userCode").textContent = state.registration.userCode;
  } else {
    $("registration").classList.add("hidden");
    $("userCode").textContent = "—";
  }
  globalStatus.textContent = visibleError ? `${visibleError.code}: ${visibleError.message}` : "Bereit. Netzwerkaktionen werden nur auf ausdrückliche Bedienung ausgeführt.";
  globalStatus.dataset.state = visibleError ? "error" : "ready";
}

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
$("renderJob").addEventListener("click", () => call(() => api.renderExport()));
$("failJob").addEventListener("click", () => call(() => api.reportJob({ status: "failed", error: "Manuell als fehlgeschlagen gemeldet" })));

refresh();

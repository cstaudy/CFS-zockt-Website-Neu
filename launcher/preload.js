"use strict";

const { contextBridge, ipcRenderer } = require("electron");

function invoke(channel, payload) {
  return ipcRenderer.invoke(channel, payload);
}

contextBridge.exposeInMainWorld("cfsLauncher", Object.freeze({
  getState: () => invoke("launcher:get-state"),
  configure: payload => invoke("launcher:configure", payload),
  register: payload => invoke("launcher:register", payload),
  heartbeat: () => invoke("launcher:heartbeat"),
  clearCredential: () => invoke("launcher:clear-credential"),
  connectObs: payload => invoke("launcher:obs-connect", payload),
  disconnectObs: () => invoke("launcher:obs-disconnect"),
  claimExport: () => invoke("launcher:claim-export"),
  renderExport: payload => invoke("launcher:render-export", payload),
  reportJob: payload => invoke("launcher:report-job", payload),
  openVerification: () => invoke("launcher:open-verification")
}));

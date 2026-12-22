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
  resumeExport: () => invoke("launcher:resume-export"),
  renderExport: payload => invoke("launcher:render-export", payload),
  cancelRender: () => invoke("launcher:cancel-render"),
  onRenderProgress: callback => {
    if (typeof callback !== "function") throw new TypeError("Progress callback is required");
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on("launcher:render-progress", listener);
    return () => ipcRenderer.removeListener("launcher:render-progress", listener);
  },
  reportJob: payload => invoke("launcher:report-job", payload),
  openVerification: () => invoke("launcher:open-verification")
}));

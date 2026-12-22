"use strict";

const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const {
  Website3Client,
  normalizeBackendUrl,
  safeVerificationUrl
} = require("./src/website3-client.js");
const { Website3LauncherRuntime } = require("./src/runtime.js");
const { createSafeStorageCredentialStore } = require("./src/credential-store.js");
const { ObsReadOnlyController, normalizeObsUrl } = require("./src/obs-readonly-controller.js");
const { trustedRendererEvent } = require("./src/ipc-trust.js");

const SMOKE_TEST = process.argv.includes("--cfs-smoke-test") || process.env.CFS_LAUNCHER_SMOKE_TEST === "1";
const SMOKE_BACKEND_URL = process.env.CFS_LAUNCHER_TEST_BACKEND_URL || "";
const SMOKE_USER_DATA = process.env.CFS_LAUNCHER_TEST_USER_DATA || "";
const RENDERER_PATH = path.join(__dirname, "renderer", "index.html");
const TRUSTED_RENDERER_URL = pathToFileURL(RENDERER_PATH).toString();
const WEB_PREFERENCES = {
  preload: path.join(__dirname, "preload.js"),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webSecurity: true,
  spellcheck: false
};

if (SMOKE_TEST && SMOKE_USER_DATA && path.isAbsolute(SMOKE_USER_DATA)) {
  app.setPath("userData", path.resolve(SMOKE_USER_DATA));
}

let mainWindow = null;
let credentialStore = null;
let client = null;
let runtime = null;
let obsController = null;
let credentialFilePath = null;
let activeRenderAbortController = null;

const state = {
  storage: { available: null },
  website: {
    status: "not_configured",
    origin: null,
    deviceId: null,
    lastCheckedAt: null,
    error: null
  },
  registration: null,
  obs: {
    status: "not_configured",
    connected: false,
    version: null,
    scenes: [],
    sources: [],
    currentScene: null,
    error: null
  },
  job: null,
  renderProgress: null,
  renderError: null,
  renderOutputs: []
};

function safeMessage(error) {
  const message = typeof error?.message === "string" ? error.message : "Launcher request failed";
  return message.replace(/[\r\n\t]+/g, " ").slice(0, 240);
}

function safeError(error, fallback = "LAUNCHER_ERROR") {
  const code = typeof error?.code === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code)
    ? error.code
    : fallback;
  return { code, message: safeMessage(error) };
}

function publishRenderProgress(progress) {
  const percent = Math.max(0, Math.min(100, Math.floor(Number(progress?.percent) || 0)));
  state.renderProgress = {
    phase: String(progress?.phase || "unknown").slice(0, 40), percent,
    clip_index: Math.max(0, Math.floor(Number(progress?.clip_index) || 0)),
    clip_count: Math.max(0, Math.floor(Number(progress?.clip_count) || 0))
  };
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("launcher:render-progress", state.renderProgress);
}

function safeState() {
  return JSON.parse(JSON.stringify(state));
}

function inputString(value, name, maxLength, { optional = false } = {}) {
  if (value === undefined && optional) return undefined;
  if (typeof value !== "string" || value.length > maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) {
    throw Object.assign(new TypeError(`${name} is invalid`), { code: "INVALID_INPUT" });
  }
  const result = value.trim();
  if (!optional && result.length === 0) throw Object.assign(new TypeError(`${name} is required`), { code: "INVALID_INPUT" });
  return result;
}

function assertTrustedRendererEvent(event) {
  if (!trustedRendererEvent(event, mainWindow?.webContents, TRUSTED_RENDERER_URL)) {
    throw Object.assign(new Error("Untrusted renderer IPC sender"), { code: "IPC_UNTRUSTED_SENDER" });
  }
}

function sanitizeJob(job) {
  if (!job || typeof job !== "object") return null;
  const preset = job.payload?.manifest?.export_preset && typeof job.payload.manifest.export_preset === "object"
    ? job.payload.manifest.export_preset : {};
  const scalarKeys = ["fps", "quality", "mode", "transition", "transition_ms", "encoder", "audio_normalize", "audio_bitrate_kbps",
    "source_audio_gain_db", "source_audio_mute", "source_audio_solo", "source_audio_pan", "music_enabled", "music_name",
    "music_gain_db", "music_start_ms", "music_loop", "music_fade_in_ms", "music_fade_out_ms", "music_mute", "music_solo", "music_pan",
    "voiceover_enabled", "voiceover_name", "voiceover_gain_db", "voiceover_start_ms", "voiceover_fade_in_ms", "voiceover_fade_out_ms",
    "voiceover_mute", "voiceover_solo", "voiceover_pan", "ducking_enabled", "ducking_ratio"];
  const safePreset = Object.fromEntries(scalarKeys.filter(key => Object.hasOwn(preset, key)).map(key => [key, preset[key]]));
  for (const [field, maximum] of [["music_tracks", 3], ["voice_tracks", 3], ["sfx_tracks", 8], ["source_tracks", 8]]) {
    if (!Array.isArray(preset[field])) continue;
    safePreset[field] = preset[field].slice(0, maximum).map(row => Object.fromEntries(
      ["id", "key", "label", "name", "enabled", "mute", "solo", "start_ms", "gain_db", "fade_in_ms", "fade_out_ms", "pan", "loop", "stream_index"]
        .filter(key => Object.hasOwn(row || {}, key)).map(key => [key, row[key]])
    ));
  }
  return {
    id: typeof job.id === "string" ? job.id.slice(0, 120) : null,
    kind: typeof job.kind === "string" ? job.kind.slice(0, 80) : null,
    status: typeof job.status === "string" ? job.status.slice(0, 40) : null,
    resumed: job.resumed === true,
    payload: job.payload && typeof job.payload === "object" ? {
      manifest: job.payload.manifest && typeof job.payload.manifest === "object" ? {
        project_id: typeof job.payload.manifest.project_id === "string" ? job.payload.manifest.project_id.slice(0, 120) : null,
        project_title: typeof job.payload.manifest.project_title === "string" ? job.payload.manifest.project_title.slice(0, 160) : null,
        format: typeof job.payload.manifest.format === "string" ? job.payload.manifest.format : null,
        source_name: typeof job.payload.manifest.source_name === "string" ? job.payload.manifest.source_name : null,
        export_preset: safePreset,
        clips: Array.isArray(job.payload.manifest.clips) ? job.payload.manifest.clips.slice(0, 100) : []
      } : null
    } : null
  };
}

function setWebsiteError(error) {
  state.website.error = safeError(error);
  if (error?.code === "DEVICE_NOT_REGISTERED") state.website.status = "not_found";
  else if (error?.code === "DEVICE_REVOKED") state.website.status = "revoked";
  else if (error?.code === "DEVICE_LINK_EXPIRED") state.website.status = "expired";
  else state.website.status = "unknown";
}

function setObsError(error) {
  state.obs.error = safeError(error);
  state.obs.status = "error";
  state.obs.connected = false;
}

function createClient(origin) {
  if (!credentialStore) throw Object.assign(new Error("Secure credential store is unavailable"), { code: "SECURE_STORE_REQUIRED" });
  const normalizedOrigin = normalizeBackendUrl(origin);
  if (client?.backendOrigin === normalizedOrigin && runtime) return normalizedOrigin;
  const originChanged = Boolean(client && client.backendOrigin !== normalizedOrigin);
  client = new Website3Client({ backendUrl: normalizedOrigin, credentialStore });
  runtime = new Website3LauncherRuntime({ client, obsController });
  state.website.origin = normalizedOrigin;
  if (originChanged) {
    state.website.status = "configured";
    state.website.deviceId = null;
    state.registration = null;
    state.job = null;
  } else if (!state.website.deviceId) state.website.status = "configured";
  state.website.error = null;
  return normalizedOrigin;
}

function requireRuntime() {
  if (!runtime || !client) {
    throw Object.assign(new Error("Configure a Website-3 origin first"), { code: "WEBSITE_NOT_CONFIGURED" });
  }
  return runtime;
}

function verificationUrlForOpen() {
  const value = state.registration?.verificationUrl;
  const origin = client?.backendOrigin;
  if (!value || !origin) throw Object.assign(new Error("No verification link is available"), { code: "VERIFICATION_LINK_UNAVAILABLE" });
  const url = new URL(value);
  if (url.origin !== origin || url.username || url.password || url.hash ||
      url.pathname !== "/pages/launcher-connect.html" || url.searchParams.size !== 1 ||
      typeof url.searchParams.get("code") !== "string") {
    throw Object.assign(new Error("Verification link was rejected"), { code: "VERIFICATION_LINK_REJECTED" });
  }
  return url.toString();
}

async function configureWebsite(payload = {}) {
  const origin = inputString(payload.origin, "Website origin", 2048);
  createClient(origin);
  return safeState();
}

async function registerDevice(payload = {}) {
  const activeRuntime = requireRuntime();
  const machineName = inputString(payload.machineName || "Creator PC", "Machine name", 120);
  const clientVersion = inputString(payload.clientVersion || "Website-3 Electron 0.1.0", "Client version", 80);
  const registration = await activeRuntime.register({ machineName, clientVersion });
  state.website.status = "pending";
  state.website.deviceId = registration.deviceId;
  state.website.lastCheckedAt = null;
  state.website.error = null;
  state.registration = registration;
  return safeState();
}

async function heartbeat() {
  const activeRuntime = requireRuntime();
  try {
    const result = await activeRuntime.heartbeat();
    state.website.status = result.status;
    state.website.lastCheckedAt = new Date().toISOString();
    state.website.error = null;
    if (result.device?.id) state.website.deviceId = result.device.id;
  } catch (error) {
    setWebsiteError(error);
    throw error;
  }
  return safeState();
}

async function clearCredential() {
  if (obsController) await disconnectObs();
  if (client) await client.clearCredential();
  state.website.status = state.website.origin ? "configured" : "not_configured";
  state.website.deviceId = null;
  state.website.lastCheckedAt = null;
  state.website.error = null;
  state.registration = null;
  state.job = null;
  return safeState();
}

async function connectObs(payload = {}) {
  const url = normalizeObsUrl(inputString(payload.url, "OBS URL", 2048));
  const password = inputString(payload.password || "", "OBS password", 512, { optional: true }) || "";
  if (typeof globalThis.WebSocket !== "function") {
    throw Object.assign(new Error("Electron main-process WebSocket is unavailable"), { code: "OBS_WEBSOCKET_UNAVAILABLE" });
  }
  if (obsController) await obsController.disconnect();
  obsController = new ObsReadOnlyController({ url, password, WebSocketImpl: globalThis.WebSocket });
  if (runtime) runtime.obsController = obsController;
  try {
    const snapshot = await obsController.connect();
    state.obs = {
      status: "connected",
      connected: snapshot.connected === true,
      version: snapshot.obsVersion || null,
      scenes: snapshot.scenes || [],
      sources: snapshot.sources || [],
      currentScene: snapshot.currentScene || null,
      error: null
    };
  } catch (error) {
    setObsError(error);
    throw error;
  }
  return safeState();
}

async function disconnectObs() {
  if (obsController) await obsController.disconnect();
  obsController = null;
  if (runtime) runtime.obsController = null;
  state.obs = { status: "disconnected", connected: false, version: null, scenes: [], sources: [], currentScene: null, error: null };
  return safeState();
}

async function claimExportJob() {
  const activeRuntime = requireRuntime();
  if (state.website.status !== "active") {
    throw Object.assign(new Error("An active Website-3 device is required"), { code: "WEBSITE_NOT_ACTIVE" });
  }
  const job = await activeRuntime.claimNextExportJob();
  state.job = sanitizeJob(job);
  return safeState();
}

async function resumeExportJob() {
  const activeRuntime = requireRuntime();
  if (state.website.status !== "active") {
    throw Object.assign(new Error("An active Website-3 device is required"), { code: "WEBSITE_NOT_ACTIVE" });
  }
  const job = await activeRuntime.resumeClaimedExportJob();
  state.job = sanitizeJob(job);
  return safeState();
}

async function renderClaimedExport() {
  const activeRuntime = requireRuntime();
  if (activeRenderAbortController) throw Object.assign(new Error("A native render is already running"), { code: "RENDER_ALREADY_ACTIVE" });
  if (state.website.status !== "active") throw Object.assign(new Error("An active Website-3 device is required"), { code: "WEBSITE_NOT_ACTIVE" });
  const manifest = state.job?.payload?.manifest;
  if (!manifest) throw Object.assign(new Error("The claimed job has no render manifest"), { code: "RENDER_MANIFEST_MISSING" });
  const controller = new AbortController();
  activeRenderAbortController = controller;
  state.renderOutputs = [];
  state.renderError = null;
  publishRenderProgress({ phase: "starting", percent: 0, clip_index: 0, clip_count: manifest.clips?.length || 0 });
  let heartbeatTimer = null;
  try {
    const processing = await activeRuntime.reportJob("processing");
    state.job = sanitizeJob(processing);
    let heartbeatInFlight = false;
    heartbeatTimer = setInterval(() => {
      if (heartbeatInFlight) return;
      heartbeatInFlight = true;
      activeRuntime.heartbeatJob().catch(() => controller.abort()).finally(() => { heartbeatInFlight = false; });
    }, 15_000);
    const timelineSources = [];
    let source = { filePaths: [] };
    if (manifest.render_timeline) {
      const timeline = manifest.render_timeline, required = new Map();
      for (const row of timeline.video) required.set(row.source_key, "video");
      for (const row of timeline.overlays) if (row.kind !== "text") required.set(row.source_key, "image");
      for (const row of timeline.audio) required.set(row.source_key, "audio");
      const extensions = { video:["mp4","mov","mkv","webm"], image:["png","jpg","jpeg","webp"], audio:["wav","mp3","m4a","aac","ogg","flac","opus"] };
      for (const [key, type] of required) {
        const selected = await dialog.showOpenDialog(mainWindow, { title: "Lokales Medium für " + key, properties:["openFile"], filters:[{ name:type, extensions:extensions[type] }] });
        if (selected.canceled || !selected.filePaths[0]) throw Object.assign(new Error("Render canceled"), { code:"RENDER_CANCELED" });
        timelineSources.push({ key, source_path:selected.filePaths[0] });
      }
    } else {
      source = await dialog.showOpenDialog(mainWindow, { title:"Lokale Videodatei wählen", properties:["openFile"], filters:[{ name:"Video", extensions:["mp4","mov","mkv","webm"] }] });
      if (source.canceled || !source.filePaths[0]) throw Object.assign(new Error("Render canceled"), { code:"RENDER_CANCELED" });
    }
    const preset = manifest.export_preset || {};
    const configuredAudio = [];
    const hasSolo = [preset.source_audio_solo, preset.music_solo, preset.voiceover_solo,
      ...(preset.source_tracks || []).map(row => row?.solo), ...(preset.music_tracks || []).map(row => row?.solo),
      ...(preset.voice_tracks || []).map(row => row?.solo), ...(preset.sfx_tracks || []).map(row => row?.solo)].some(Boolean);
    const addTrack = (key, title, enabled, muted, row = {}) => {
      if (!key || !enabled || muted === true || row.enabled === false || row.mute === true || (hasSolo && row.solo !== true)) return;
      configuredAudio.push({ key, title: String(title || key).slice(0, 120) });
    };
    addTrack("music", preset.music_name || "Musik", preset.music_enabled === true, preset.music_mute, { solo: preset.music_solo });
    for (const row of preset.music_tracks || []) addTrack(String(row.id || ""), row.name || "Musikspur", true, row.mute, row);
    addTrack("voiceover", preset.voiceover_name || "Voiceover", preset.voiceover_enabled === true, preset.voiceover_mute, { solo: preset.voiceover_solo });
    for (const row of preset.voice_tracks || []) addTrack(String(row.id || ""), row.name || "Voiceover-Spur", true, row.mute, row);
    for (const row of preset.sfx_tracks || []) addTrack(String(row.id || ""), row.name || "SFX", row.enabled === true, row.mute, row);
    const audioSources = [];
    for (const track of manifest.render_timeline ? [] : configuredAudio) {
      const selected = await dialog.showOpenDialog(mainWindow, { title: `Audiodatei fuer ${track.title} waehlen`, properties: ["openFile"], filters: [{ name: "Audio", extensions: ["wav", "mp3", "m4a", "aac", "ogg", "flac", "opus"] }] });
      if (selected.canceled || !selected.filePaths[0]) throw Object.assign(new Error(`Audiodatei fuer ${track.title} nicht ausgewaehlt.`), { code: "RENDER_CANCELED" });
      audioSources.push({ key: track.key, source_path: selected.filePaths[0] });
    }
    const destination = await dialog.showOpenDialog(mainWindow, { title: "Exportordner wÃ¤hlen", properties: ["openDirectory", "createDirectory"] });
    if (destination.canceled || !destination.filePaths[0]) throw Object.assign(new Error("Render canceled"), { code: "RENDER_CANCELED" });
    if (controller.signal.aborted) throw Object.assign(new Error("Render was canceled"), { code: "RENDER_CANCELED" });
    const result = await activeRuntime.renderClaimedJob({ ...manifest, source_path: source.filePaths[0], audio_sources: audioSources, timeline_sources:timelineSources, output_directory: destination.filePaths[0] }, {
      ffmpegPath: process.env.CFS_FFMPEG_PATH,
      ffprobePath: process.env.CFS_FFPROBE_PATH,
      validateWithFfprobe: true,
      signal: controller.signal,
      onProgress: publishRenderProgress
    });
    const outputs = result.outputs.map(output => {
      const streams = Array.isArray(output.probe?.streams) ? output.probe.streams : [];
      const video = streams.find(stream => stream.codec_type === "video");
      const audio = streams.find(stream => stream.codec_type === "audio");
      return { clip: output.clip, file_name: path.basename(output.path), bytes: output.bytes,
        duration_seconds: Number(output.probe?.format?.duration) || null,
        video_codec: video?.codec_name || null, audio_codec: audio?.codec_name || null,
        width: Number(video?.width) || null, height: Number(video?.height) || null };
    });
    state.renderOutputs = result.outputs.map((output, index) => ({
      path: output.path, file_name: outputs[index].file_name, bytes: output.bytes,
      duration_seconds: outputs[index].duration_seconds, video_codec: outputs[index].video_codec,
      audio_codec: outputs[index].audio_codec, width: outputs[index].width, height: outputs[index].height
    }));
    // Never send machine-local absolute paths or FFprobe's complete output to the server.
    const job = await activeRuntime.reportJob("completed", { result: { renderer: "ffmpeg-local", outputs } });
    state.job = sanitizeJob(job);
    state.renderError = null;
    publishRenderProgress({ phase: "complete", percent: 100, clip_index: outputs.length, clip_count: outputs.length });
    return safeState();
  } finally {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    activeRenderAbortController = null;
  }
}

async function cancelActiveRender() {
  if (!activeRenderAbortController) throw Object.assign(new Error("No native render is running"), { code: "RENDER_NOT_ACTIVE" });
  publishRenderProgress({ ...state.renderProgress, phase: "cancel_requested" });
  activeRenderAbortController.abort();
  return safeState();
}

const renderClaimedExportBase = renderClaimedExport;
renderClaimedExport = async function renderClaimedExportWithTerminalStatus() {
  try {
    return await renderClaimedExportBase();
  } catch (error) {
    // A claimed job must never remain stuck when the local file choice or
    // native renderer fails. Preserve the original error for the UI even if
    // the best-effort terminal status update also fails.
    const status = error?.code === "RENDER_CANCELED" ? "canceled" : "failed";
    state.renderError = safeError(error);
    try {
      const code = typeof error?.code === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code)
        ? error.code
        : "NATIVE_RENDER_FAILED";
      // Local process and filesystem errors can contain private machine paths.
      // Keep diagnostic details in this local UI state; send only a safe code.
      const job = await requireRuntime().reportJob(status, { error: `Native render ${status}: ${code}` });
      state.job = sanitizeJob(job);
    } catch (reportError) {
      error.reportError = String(reportError?.message || "Job status update failed").slice(0, 500);
    }
    publishRenderProgress({ phase: status, percent: state.renderProgress?.percent || 0, clip_index: state.renderProgress?.clip_index || 0, clip_count: state.renderProgress?.clip_count || 0 });
    throw error;
  }
};

async function reportExportJob(payload = {}) {
  const activeRuntime = requireRuntime();
  const status = inputString(payload.status, "Job status", 20);
  if (!["processing", "completed", "failed", "canceled"].includes(status)) {
    throw Object.assign(new TypeError("Job status is invalid"), { code: "INVALID_JOB_STATUS" });
  }
  const errorText = inputString(payload.error || "", "Job error", 500, { optional: true }) || null;
  const job = await activeRuntime.reportJob(status, { error: errorText });
  state.job = sanitizeJob(job);
  return safeState();
}

function registerIpc(channel, handler) {
  ipcMain.handle(channel, async (event, payload) => {
    assertTrustedRendererEvent(event);
    try {
      return { ok: true, state: await handler(payload) };
    } catch (error) {
      return { ok: false, error: safeError(error) };
    }
  });
}

function registerIpcHandlers() {
  registerIpc("launcher:get-state", async () => safeState());
  registerIpc("launcher:configure", configureWebsite);
  registerIpc("launcher:register", registerDevice);
  registerIpc("launcher:heartbeat", heartbeat);
  registerIpc("launcher:clear-credential", clearCredential);
  registerIpc("launcher:obs-connect", connectObs);
  registerIpc("launcher:obs-disconnect", disconnectObs);
  registerIpc("launcher:claim-export", claimExportJob);
  registerIpc("launcher:resume-export", resumeExportJob);
  registerIpc("launcher:render-export", renderClaimedExport);
  registerIpc("launcher:cancel-render", cancelActiveRender);
  registerIpc("launcher:report-job", reportExportJob);
  registerIpc("launcher:open-verification", async () => {
    const url = verificationUrlForOpen();
    await shell.openExternal(url);
    return safeState();
  });
}

async function initializeCredentialStore() {
  const userDataPath = app.getPath("userData");
  credentialFilePath = path.join(userDataPath, "device-credential.json");
  credentialStore = createSafeStorageCredentialStore({ safeStorage, fs, filePath: credentialFilePath, userDataPath });
  try {
    const record = await credentialStore.load();
    state.storage.available = true;
    if (record) {
      createClient(record.origin);
      state.website.status = "stored";
      state.website.deviceId = record.deviceId;
    }
  } catch (error) {
    state.storage.available = false;
    state.website.status = "storage_unavailable";
    state.website.error = safeError(error, "SECURE_STORE_UNAVAILABLE");
  }
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 760,
    minHeight: 620,
    show: false,
    backgroundColor: "#071421",
    autoHideMenuBar: true,
    webPreferences: WEB_PREFERENCES
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== TRUSTED_RENDERER_URL) event.preventDefault();
  });
  mainWindow.on("closed", () => { mainWindow = null; });
  await mainWindow.loadFile(RENDERER_PATH);
  mainWindow.once("ready-to-show", () => mainWindow?.show());
}

async function runSmokeTest() {
  if (!SMOKE_BACKEND_URL) throw new Error("CFS_LAUNCHER_TEST_BACKEND_URL is required");
  createClient(SMOKE_BACKEND_URL);
  const registration = await registerDevice({ machineName: "Synthetic Test Device", clientVersion: "electron-smoke" });
  const active = await heartbeat();
  const loaded = await credentialStore.load();
  const persisted = await fs.readFile(credentialFilePath, "utf8");
  const rendererChecks = await mainWindow.webContents.executeJavaScript(`({
    bridge: typeof window.cfsLauncher?.getState === "function",
    noRequire: typeof require === "undefined",
    localFile: location.protocol === "file:"
  })`);
  const ipcState = await mainWindow.webContents.executeJavaScript("window.cfsLauncher.getState()");
  const persistedPlaintextFree = !persisted.includes(loaded.token) && !persisted.includes("Synthetic Test Device");
  if (!rendererChecks.bridge || !rendererChecks.noRequire || !rendererChecks.localFile || !ipcState?.ok ||
      active.website.status !== "active" || !registration.registration || !persistedPlaintextFree) {
    throw new Error("Electron smoke assertions failed");
  }
  await clearCredential();
  console.log(`ELECTRON_SMOKE_PASS ${JSON.stringify({
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node,
    contextIsolation: WEB_PREFERENCES.contextIsolation,
    nodeIntegration: WEB_PREFERENCES.nodeIntegration,
    sandbox: WEB_PREFERENCES.sandbox,
    webSecurity: WEB_PREFERENCES.webSecurity,
    safeStorageAvailable: state.storage.available === true,
    persistedPlaintextFree,
    rendererBridge: rendererChecks.bridge,
    rendererNoRequire: rendererChecks.noRequire,
    localFile: rendererChecks.localFile,
    ipcState: ipcState.ok === true,
    credentialCleared: !(await fs.stat(credentialFilePath).then(() => true).catch(error => error?.code !== "ENOENT"))
  })}`);
  app.quit();
}

async function bootstrap() {
  registerIpcHandlers();
  await initializeCredentialStore();
  await createWindow();
  if (SMOKE_TEST) await runSmokeTest();
}

process.on("unhandledRejection", error => {
  if (SMOKE_TEST) {
    console.error(`ELECTRON_SMOKE_FAIL ${safeMessage(error)}`);
    app.exit(1);
  }
});

process.on("uncaughtException", error => {
  console.error(SMOKE_TEST ? `ELECTRON_SMOKE_FAIL ${safeMessage(error)}` : safeMessage(error));
  app.exit(1);
});

app.whenReady().then(bootstrap).catch(error => {
  console.error(SMOKE_TEST ? `ELECTRON_SMOKE_FAIL ${safeMessage(error)}` : safeMessage(error));
  app.exit(1);
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

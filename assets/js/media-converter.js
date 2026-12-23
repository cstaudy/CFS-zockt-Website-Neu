document.addEventListener("DOMContentLoaded", async () => {
  const auth = await CFS.requireAuth();
  if (!auth) return;
  const fileInput = document.getElementById("converterFile");
  const library = document.getElementById("converterLibrary");
  const output = document.getElementById("converterOutput");
  const nameInput = document.getElementById("converterName");
  const start = document.getElementById("converterStart");
  const cancel = document.getElementById("converterCancel");
  const preview = document.getElementById("converterPreview");
  const resultBox = document.getElementById("converterResult");
  const resultPreview = document.getElementById("converterResultPreview");
  const download = document.getElementById("converterDownload");
  const message = document.getElementById("converterMessage");
  const progress = document.getElementById("converterProgress");
  const progressLabel = document.getElementById("converterProgressLabel");
  const progressValue = document.getElementById("converterProgressValue");
  const state = { file: null, library: null, xhr: null, controller: null, busy: false, objectUrl: null };
  const setProgress = (value, label) => { const numeric = Math.max(0, Math.min(100, Number(value) || 0)); progress.value = numeric; progressValue.textContent = `${numeric}%`; progressLabel.textContent = label; };
  const setMessage = value => { message.textContent = value; };
  const escape = value => CFS.escape(String(value ?? ""));
  const baseName = file => String(file?.name || "CFS-Ausgabe").replace(/\.[^.]+$/, "").slice(0, 80) || "CFS-Ausgabe";
  const updateOutputOptions = () => { const file = state.file; const kind = (file?.type || state.library?.mime_type || "").split("/")[0]; [...output.options].forEach(option => { option.hidden = kind === "image" ? !option.value.startsWith("image_") : kind === "video" ? !option.value.startsWith("video_") : kind === "audio" ? !option.value.startsWith("audio_") : true; }); const first = [...output.options].find(option => !option.hidden); output.value = first?.value || ""; start.disabled = !(file || state.library) || !first || state.busy; };
  const showPreview = file => { if (state.objectUrl) URL.revokeObjectURL(state.objectUrl); state.objectUrl = URL.createObjectURL(file); preview.replaceChildren(); if (file.type.startsWith("image/")) { const image = new Image(); image.alt = "Vorschau der Quelldatei"; image.src = state.objectUrl; preview.append(image); } else if (file.type.startsWith("video/")) { const video = document.createElement("video"); video.controls = true; video.preload = "metadata"; video.src = state.objectUrl; preview.append(video); } else if (file.type.startsWith("audio/")) { const audio = document.createElement("audio"); audio.controls = true; audio.src = state.objectUrl; preview.append(audio); } else preview.textContent = "Nicht unterstuetztes Format."; };
  const upload = (url, file, headers = {}) => new Promise((resolve, reject) => { const xhr = new XMLHttpRequest(); state.xhr = xhr; xhr.open("POST", url); Object.entries(headers).forEach(([key, value]) => xhr.setRequestHeader(key, value)); xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 35), "Quelldatei wird gespeichert"); }; xhr.onerror = () => reject(new Error("UPLOAD_FAILED")); xhr.onabort = () => reject(new Error("MEDIA_CONVERSION_CANCELED")); xhr.onload = () => { try { const data = JSON.parse(xhr.responseText || "{}"); if (xhr.status < 200 || xhr.status >= 300) throw new Error(data.error || "UPLOAD_FAILED"); resolve(data); } catch (error) { reject(error); } }; xhr.send(file); });
  const readVideoDuration = file => new Promise(resolve => { const video = document.createElement("video"); const url = URL.createObjectURL(file); video.preload = "metadata"; video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : 0); }; video.onerror = () => { URL.revokeObjectURL(url); resolve(0); }; video.src = url; });
  const imageConvert = async () => { setProgress(10, "Bild wird lokal vorbereitet"); const image = new Image(); const url = URL.createObjectURL(state.file); await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; }); const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext("2d").drawImage(image, 0, 0); URL.revokeObjectURL(url); const type = output.value === "image_webp" ? "image/webp" : "image/png"; const blob = await new Promise(resolve => canvas.toBlob(resolve, type, .92)); if (!blob) throw new Error("IMAGE_CONVERSION_FAILED"); setProgress(65, "Bild wird in die Mediathek uebergeben"); return upload("/api/creator/widget-studio/assets", new File([blob], `${nameInput.value.trim() || baseName(state.file)}.${type === "image/webp" ? "webp" : "png"}`, { type }), { "content-type": type, "x-cfs-file-name": encodeURIComponent(`${nameInput.value.trim() || baseName(state.file)}.${type === "image/webp" ? "webp" : "png"}`) }); };
  const run = async () => { if ((!state.file && !state.library) || state.busy) return; state.busy = true; state.controller = new AbortController(); start.disabled = true; cancel.disabled = false; resultBox.hidden = true; setMessage(""); setProgress(0, "Wird vorbereitet"); try { let data; if (state.library) { setProgress(40, "Bibliotheksquelle wird konvertiert"); data = await CFS.json("/api/creator/media-converter/convert", { method: "POST", signal: state.controller.signal, body: JSON.stringify({ source_kind: state.library.kind, source_id: state.library.id, output: output.value, name: nameInput.value.trim() || baseName(state.library) }) }); } else if (state.file.type.startsWith("image/")) data = await imageConvert(); else if (state.file.type.startsWith("audio/")) { const source = await upload("/api/creator/widget-studio/assets", state.file, { "content-type": state.file.type, "x-cfs-file-name": encodeURIComponent(state.file.name) }); setProgress(40, "Audio wird nativ konvertiert"); data = await CFS.json("/api/creator/media-converter/convert", { method: "POST", signal: state.controller.signal, body: JSON.stringify({ source_kind: "asset", source_id: source.asset.id, output: output.value, name: nameInput.value.trim() || baseName(state.file) }) }); } else { const duration = await readVideoDuration(state.file); const source = await upload("/api/creator/media/videos", state.file, { "content-type": state.file.type, "x-cfs-file-name": encodeURIComponent(state.file.name), "x-cfs-duration-ms": String(duration) }); setProgress(40, "Video wird nativ konvertiert"); data = await CFS.json("/api/creator/media-converter/convert", { method: "POST", signal: state.controller.signal, body: JSON.stringify({ source_kind: "media", source_id: source.media.id, output: output.value, name: nameInput.value.trim() || baseName(state.file) }) }); } setProgress(100, "Konvertierung abgeschlossen"); const item = data.asset || data.media; if (!item) throw new Error("MEDIA_CONVERSION_FAILED"); download.href = item.url; download.download = item.name; resultPreview.replaceChildren(); const element = item.mime_type?.startsWith("image/") ? new Image() : item.mime_type?.startsWith("video/") ? document.createElement("video") : document.createElement("audio"); element.controls = element.tagName !== "IMG"; element.alt = element.tagName === "IMG" ? "Konvertierte Ausgabe" : ""; element.src = item.url; resultPreview.append(element); resultBox.hidden = false; setMessage("Ausgabe validiert und accountgebunden in der Mediathek gespeichert."); } catch (error) { setMessage(error.name === "AbortError" || error.message === "MEDIA_CONVERSION_CANCELED" ? "Konvertierung abgebrochen." : error.message || "Konvertierung fehlgeschlagen."); setProgress(0, "Bereit"); } finally { state.busy = false; state.controller = null; state.xhr = null; cancel.disabled = true; updateOutputOptions(); } };
  fileInput.addEventListener("change", () => { state.file = fileInput.files?.[0] || null; state.library = null; library.value = ""; document.getElementById("converterFileLabel").textContent = state.file?.name || "Datei auswaehlen"; if (state.file) { showPreview(state.file); nameInput.value = baseName(state.file); } updateOutputOptions(); });
  output.addEventListener("change", () => { start.disabled = !(state.file || state.library) || state.busy; });
  library.addEventListener("change", () => {
    state.library = library.selectedOptions[0]?.source || null;
    if (state.library) {
      state.file = null; fileInput.value = "";
      document.getElementById("converterFileLabel").textContent = "Datei auswählen";
      nameInput.value = baseName(state.library);
      preview.replaceChildren();
      const element = document.createElement(state.library.mime_type.startsWith("video/") ? "video" : "audio");
      element.controls = true; element.preload = "metadata";
      element.src = state.library.url; preview.append(element);
    }
    updateOutputOptions();
  });
  start.addEventListener("click", run);
  cancel.addEventListener("click", () => { state.controller?.abort(); state.xhr?.abort(); });
  try {
    const [assets, videos, clips] = await Promise.all([
      CFS.json("/api/creator/widget-studio/assets"),
      CFS.json("/api/creator/media/videos?limit=100"),
      CFS.json("/api/creator/media/clips?limit=100")
    ]);
    const sources = [...(assets.assets || []).map(item => ({ ...item, kind: "asset" })), ...(videos.media || []).map(item => ({ ...item, kind: "media" })), ...(clips.media || []).map(item => ({ ...item, kind: "media" }))];
    document.getElementById("converterLibraryCount").textContent = String(sources.length);
    for (const source of sources) {
      if (!/^(audio|video)\//.test(source.mime_type || "") || !source.url?.startsWith("/assets/uploads/")) continue;
      const option = document.createElement("option");
      option.value = source.kind + ":" + source.id;
      option.textContent = source.name;
      option.source = source; library.append(option);
    }
    if (videos.pagination?.has_more || clips.pagination?.has_more) setMessage("Es werden die neuesten 100 Videos und Clips je Bereich angezeigt.");
  } catch { document.getElementById("converterLibraryCount").textContent = "-"; }
});

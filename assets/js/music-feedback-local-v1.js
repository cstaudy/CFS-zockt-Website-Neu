import { interpretCfsAiCommand } from "/assets/js/cfs-ai-command-engine.js";
import { dispatchCfsAiMusicCommand } from "/assets/js/cfs-ai-music-bridge.js";

const DB_NAME = "cfs_zockt_music_feedback_local_v1";
const STORE = "projects";
const MAX_TRACKS = 10;
const MAX_BYTES = 100 * 1024 * 1024;
const $ = id => document.getElementById(id);
const audio = $("mfAudio");
const state = { id: crypto.randomUUID(), tracks: [], notes: [], selected: -1, objectUrl: "" };
const commandChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("cfs-ai-local-music-v1") : null;

function dbOpen() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Lokaler Projektspeicher ist nicht verfügbar."));
  });
}
async function dbAction(mode, action) {
  const db = await dbOpen();
  try { return await new Promise((resolve, reject) => { const tx = db.transaction(STORE, mode); const request = action(tx.objectStore(STORE)); let result; request.onsuccess = () => { result = request.result; }; request.onerror = () => reject(new Error("Lokale Projektdaten konnten nicht gelesen werden.")); tx.oncomplete = () => resolve(result); tx.onerror = () => reject(new Error("Lokale Projektspeicherung ist fehlgeschlagen.")); tx.onabort = () => reject(new Error("Lokale Projektspeicherung wurde abgebrochen.")); }); }
  finally { db.close(); }
}
function status(message) { $("mfStatus").textContent = message; }
function time(value) { const seconds = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0; return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
function currentTrack() { return state.tracks[state.selected] || null; }
async function runMusicAction(action, value) {
  if (["pause", "stop"].includes(action)) { audio.pause(); return true; }
  if (["resume", "play"].includes(action)) { try { await audio.play(); return true; } catch { return false; } }
  if (action === "set_volume" && Number.isInteger(value) && value >= 0 && value <= 100) { audio.volume = value / 100; return true; }
  if (["next", "previous"].includes(action)) { const next = state.selected + (action === "next" ? 1 : -1); if (!state.tracks[next]) return false; setTrack(next); return true; }
  return false;
}
function setTrack(index) {
  const track = state.tracks[index]; if (!track?.blob) return;
  if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
  state.objectUrl = URL.createObjectURL(track.blob); state.selected = index; audio.src = state.objectUrl;
  renderTracks(); status(`Wiedergabe bereit: ${track.name}`);
}
function renderTracks() {
  const host = $("mfTracks"); host.replaceChildren();
  if (!state.tracks.length) { const empty = document.createElement("li"); empty.textContent = "Noch keine Datei ausgewählt."; host.append(empty); return; }
  state.tracks.forEach((track, index) => { const row = document.createElement("li"), button = document.createElement("button"); button.type = "button"; button.setAttribute("aria-current", index === state.selected ? "true" : "false"); button.textContent = `${track.name} · ${(track.size / 1048576).toFixed(1)} MB`; button.addEventListener("click", () => setTrack(index)); row.append(button); host.append(row); });
}
function renderNotes() {
  const host = $("mfNotes"); host.replaceChildren();
  if (!state.notes.length) { const empty = document.createElement("li"); empty.textContent = "Noch keine Notizen."; host.append(empty); return; }
  state.notes.forEach((note, index) => { const row = document.createElement("li"), meta = document.createElement("div"), text = document.createElement("div"), actions = document.createElement("div"), jump = document.createElement("button"), remove = document.createElement("button"); meta.className = "mf-note-meta"; meta.textContent = `${note.track} · ${time(note.seconds)}`; text.className = "mf-note-text"; text.textContent = note.text; actions.className = "mf-note-actions"; jump.type = remove.type = "button"; jump.textContent = "Zeitmarke öffnen"; remove.textContent = "Notiz löschen"; jump.addEventListener("click", () => { const trackIndex = state.tracks.findIndex(track => track.id === note.trackId); if (trackIndex >= 0) setTrack(trackIndex); if (trackIndex >= 0 && Number.isFinite(note.seconds)) audio.currentTime = note.seconds; }); remove.addEventListener("click", () => { state.notes.splice(index, 1); renderNotes(); }); actions.append(jump, remove); row.append(meta, text, actions); host.append(row); });
}
function snapshot() { return { id: state.id, name: $("mfProjectName").value.trim().slice(0, 60) || "Hörsession", savedAt: new Date().toISOString(), tracks: state.tracks, notes: state.notes }; }
async function refreshSaved() { const selected = $("mfSaved").value; const rows = await dbAction("readonly", store => store.getAll()); const select = $("mfSaved"); select.replaceChildren(new Option("Gespeicherte Projekte", "")); for (const project of rows.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)))) select.add(new Option(project.name, project.id)); if ([...select.options].some(option => option.value === selected)) select.value = selected; }
$("mfFiles").addEventListener("change", event => {
  const files = [...event.target.files || []]; const bytes = files.reduce((sum, file) => sum + file.size, 0);
  if (!files.length) return;
  if (files.length > MAX_TRACKS || bytes > MAX_BYTES || files.some(file => !file.type.startsWith("audio/") && !/\.(aac|flac|m4a|mp3|oga|ogg|opus|wav|webm)$/i.test(file.name))) { status("Bitte höchstens 10 Audiodateien mit zusammen maximal 100 MB auswählen."); event.target.value = ""; return; }
  state.tracks = files.map(file => ({ id: crypto.randomUUID(), name: file.name.slice(0, 180), size: file.size, type: file.type || "application/octet-stream", blob: file })); state.notes = []; state.selected = -1; renderTracks(); renderNotes(); setTrack(0); event.target.value = "";
});
$("mfAddNote").addEventListener("click", () => { const track = currentTrack(), text = $("mfNote").value.trim(); if (!track || !text) { status("Wähle einen Titel und schreibe eine Notiz."); return; } state.notes.push({ trackId: track.id, track: track.name, seconds: Math.max(0, Number(audio.currentTime) || 0), text, createdAt: new Date().toISOString() }); $("mfNote").value = ""; renderNotes(); status("Zeitmarkierte Notiz hinzugefügt. Speichere das Projekt, um sie lokal zu behalten."); });
$("mfSave").addEventListener("click", async () => { if (!state.tracks.length) return status("Wähle zuerst mindestens eine Audiodatei aus."); try { await dbAction("readwrite", store => store.put(snapshot())); await refreshSaved(); $("mfSaved").value = state.id; status("Projekt samt Titeln und Feedback lokal gespeichert."); } catch (error) { status(error.message || "Lokale Speicherung fehlgeschlagen."); } });
$("mfOpen").addEventListener("click", async () => { const id = $("mfSaved").value; if (!id) return; try { const project = await dbAction("readonly", store => store.get(id)); if (!project) return status("Projekt nicht gefunden."); state.id = project.id; state.tracks = Array.isArray(project.tracks) ? project.tracks : []; state.notes = Array.isArray(project.notes) ? project.notes : []; state.selected = -1; $("mfProjectName").value = project.name || "Hörsession"; renderTracks(); renderNotes(); if (state.tracks.length) setTrack(0); status("Projekt aus dem lokalen Browserprofil geöffnet."); } catch (error) { status(error.message || "Projekt konnte nicht geöffnet werden."); } });
$("mfDelete").addEventListener("click", async () => { const id = $("mfSaved").value; if (!id) return status("Wähle ein gespeichertes Projekt aus."); await dbAction("readwrite", store => store.delete(id)); await refreshSaved(); status("Lokales Projekt und gespeicherte Dateien gelöscht."); });
$("mfExport").addEventListener("click", () => { const blob = new Blob([JSON.stringify({ format: "cfs_zockt_music_feedback_v1", name: $("mfProjectName").value, notes: state.notes }, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = "cfs_zockt-music-feedback-notes.json"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); });
$("mfRunCommand").addEventListener("click", async () => { const result = interpretCfsAiCommand($("mfCommand").value); if (result?.type !== "music" || !["play", "pause", "resume", "stop", "next", "previous", "set_volume"].includes(result.action)) { $("mfCommandStatus").textContent = "Befehl nicht erkannt. Verfügbare Beispiele: Musik pausieren, fortsetzen, nächster Titel, vorheriger Titel."; return; } if (!await runMusicAction(result.action, result.value)) { $("mfCommandStatus").textContent = "Wähle zuerst einen Titel oder einen nächsten Titel aus."; return; } $("mfCommandStatus").textContent = "Lokaler Befehl ausgeführt (regelbasiert)."; });
commandChannel?.addEventListener("message", async event => {
  const message = event.data;
  if (message?.type === "probe") { commandChannel.postMessage({ type: "ready" }); return; }
  if (message?.type !== "command" || typeof message.id !== "string" || message.id.length > 80) return;
  const allowed = new Set(["play", "pause", "resume", "stop", "next", "previous", "set_volume", "shuffle", "repeat", "open_playlist"]);
  const ok = allowed.has(message.action) && await runMusicAction(message.action, message.value);
  commandChannel.postMessage({ type: "ack", id: message.id, ok, reason: ok ? "executed" : "unavailable" });
});
audio.addEventListener("timeupdate", () => { $("mfCurrent").textContent = time(audio.currentTime); }); audio.addEventListener("loadedmetadata", () => { $("mfDuration").textContent = time(audio.duration); });
window.addEventListener("pagehide", () => { commandChannel?.close(); if (state.objectUrl) URL.revokeObjectURL(state.objectUrl); });
void refreshSaved().catch(() => status("Dieser Browser unterstützt den lokalen Projektspeicher nicht."));

import { interpretCfsAiCommand } from "/assets/js/cfs-ai-command-engine.js";
import { dispatchCfsAiMusicCommand } from "/assets/js/cfs-ai-music-bridge.js";

const DB_NAME = "cfs_zockt_music_feedback_local_v1";
const STORE = "projects";
const MAX_TRACKS = 10;
const MAX_BYTES = 100 * 1024 * 1024;
const $ = id => document.getElementById(id);
const audio = $("mfAudio");
const state = { id: crypto.randomUUID(), tracks: [], notes: [], selected: -1, objectUrl: "", library: [], libraryLoaded: false, pendingUpload: null, accountProjectsEnabled: false, accountProject: null };
let accountProjects = [];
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
function bytes(value) { const size = Number(value); return Number.isFinite(size) && size >= 0 ? `${(size / 1048576).toFixed(1)} MB` : "Größe unbekannt"; }
async function runMusicAction(action, value) {
  if (["pause", "stop"].includes(action)) { audio.pause(); return true; }
  if (["resume", "play"].includes(action)) { try { await audio.play(); return true; } catch { return false; } }
  if (action === "set_volume" && Number.isInteger(value) && value >= 0 && value <= 100) { audio.volume = value / 100; return true; }
  if (["next", "previous"].includes(action)) { const next = state.selected + (action === "next" ? 1 : -1); if (!state.tracks[next]) return false; setTrack(next); return true; }
  return false;
}
function setTrack(index) {
  const track = state.tracks[index]; if (!track || (!track.blob && !track.url)) return;
  if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
  state.objectUrl = track.blob ? URL.createObjectURL(track.blob) : ""; state.selected = index; audio.src = state.objectUrl || track.url;
  renderTracks(); status(`Wiedergabe bereit: ${track.name}`);
}
function renderTracks() {
  const host = $("mfTracks"); host.replaceChildren();
  if (!state.tracks.length) { const empty = document.createElement("li"); empty.textContent = "Noch keine Datei ausgewählt."; host.append(empty); return; }
  state.tracks.forEach((track, index) => { const row = document.createElement("li"), button = document.createElement("button"); button.type = "button"; button.disabled = !track.blob && !track.url; button.setAttribute("aria-current", index === state.selected ? "true" : "false"); button.textContent = `${track.name} · ${bytes(track.size)}${track.asset_id ? " · Medienbibliothek" : " · lokal"}`; button.addEventListener("click", () => setTrack(index)); row.append(button); host.append(row); });
}
function renderLibrary() {
  const host = $("mfLibraryAssets"), query = $("mfLibrarySearch").value.trim().toLocaleLowerCase("de");
  host.replaceChildren();
  const rows = state.library.filter(item => item.media_type === "audio" && (!query || `${item.name} ${item.mime_type} ${item.category}`.toLocaleLowerCase("de").includes(query)));
  if (!state.libraryLoaded) { const empty = document.createElement("li"); empty.textContent = "Bibliothek noch nicht geladen."; host.append(empty); return; }
  if (!rows.length) { const empty = document.createElement("li"); empty.textContent = query ? "Kein eigener Audiotitel passt zur Suche." : "Noch keine eigenen Audiodateien in der Medienbibliothek."; host.append(empty); return; }
  for (const asset of rows) {
    const row = document.createElement("li"), title = document.createElement("strong"), meta = document.createElement("span"), add = document.createElement("button");
    title.textContent = asset.name; meta.className = "mf-library-meta"; meta.textContent = `${asset.format?.toUpperCase() || asset.mime_type || "Audio"} · ${bytes(asset.size)}`;
    add.type = "button"; add.className = "btn"; const alreadyAdded = state.tracks.some(track => track.asset_id === asset.id);
    add.textContent = alreadyAdded ? "Bereits in der Hörsession" : "Zur Hörsession hinzufügen"; add.disabled = alreadyAdded || state.tracks.length >= MAX_TRACKS;
    add.addEventListener("click", () => {
      if (state.tracks.length >= MAX_TRACKS || state.tracks.some(track => track.asset_id === asset.id)) return;
      const track = { id: crypto.randomUUID(), asset_id: asset.id, name: String(asset.name || "Audiotitel").slice(0, 180), size: Number(asset.size) || 0, type: asset.mime_type || "application/octet-stream", url: asset.url };
      state.tracks.push(track); renderTracks(); renderLibrary(); if (state.selected < 0) setTrack(state.tracks.length - 1); status(`Eigener Bibliothekstitel hinzugefügt: ${track.name}`);
    });
    row.append(title, meta, add); host.append(row);
  }
}
async function loadLibrary() {
  $("mfLibraryStatus").textContent = "Eigene Audiodateien werden geladen …";
  try {
    const response = await fetch("/api/creator/widget-studio/assets", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
    if (response.status === 401) throw new Error("Bitte melde dich an, um deine kontogebundene Medienbibliothek zu öffnen.");
    if (!response.ok) throw new Error("Die Medienbibliothek ist gerade nicht erreichbar.");
    const payload = await response.json();
    state.library = Array.isArray(payload.assets) ? payload.assets.filter(item => item && typeof item.id === "string" && typeof item.url === "string" && item.media_type === "audio") : [];
    state.libraryLoaded = true;
    // Rehydrate saved references by owner-scoped asset ID; never trust a URL stored in an old local project.
    const byId = new Map(state.library.map(item => [item.id, item]));
    for (const track of state.tracks) if (track.asset_id) { const owned = byId.get(track.asset_id); track.url = owned?.url || ""; if (owned) { track.name = owned.name; track.size = Number(owned.size) || 0; track.type = owned.mime_type || track.type; } }
    $("mfLibraryStatus").textContent = `${state.library.length} eigene Audiodatei${state.library.length === 1 ? "" : "en"} verfügbar. Auswahl bleibt privat für dein Konto.`;
    renderLibrary(); renderTracks(); refreshOwnerFeedbackOptions(); await refreshMusicShares();
  } catch (error) {
    state.libraryLoaded = false; state.library = []; renderLibrary();
    $("mfLibraryStatus").textContent = error.message || "Medienbibliothek konnte nicht geladen werden.";
  }
}
function renderNotes() {
  const host = $("mfNotes"); host.replaceChildren();
  if (!state.notes.length) { const empty = document.createElement("li"); empty.textContent = "Noch keine Notizen."; host.append(empty); return; }
  state.notes.forEach((note, index) => { const row = document.createElement("li"), meta = document.createElement("div"), text = document.createElement("div"), actions = document.createElement("div"), jump = document.createElement("button"), remove = document.createElement("button"); meta.className = "mf-note-meta"; meta.textContent = `${note.track} · ${time(note.seconds)}`; text.className = "mf-note-text"; text.textContent = note.text; actions.className = "mf-note-actions"; jump.type = remove.type = "button"; jump.textContent = "Zeitmarke öffnen"; remove.textContent = "Notiz löschen"; jump.addEventListener("click", () => { const trackIndex = state.tracks.findIndex(track => track.id === note.trackId); if (trackIndex >= 0) setTrack(trackIndex); if (trackIndex >= 0 && Number.isFinite(note.seconds)) audio.currentTime = note.seconds; }); remove.addEventListener("click", () => { state.notes.splice(index, 1); renderNotes(); }); actions.append(jump, remove); row.append(meta, text, actions); host.append(row); });
}
function snapshot() { return { id: state.id, name: $("mfProjectName").value.trim().slice(0, 60) || "Hörsession", savedAt: new Date().toISOString(), tracks: state.tracks.map(({ url, ...track }) => track), notes: state.notes }; }
async function refreshSaved() { const selected = $("mfSaved").value; const rows = await dbAction("readonly", store => store.getAll()); const select = $("mfSaved"); select.replaceChildren(new Option("Gespeicherte Projekte", "")); for (const project of rows.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)))) select.add(new Option(project.name, project.id)); if ([...select.options].some(option => option.value === selected)) select.value = selected; }
async function refreshAccountProjects() {
  const select = $("mfAccountSaved"), save = $("mfAccountSave"), open = $("mfAccountOpen"), remove = $("mfAccountDelete"), selected = select.value;
  try {
    const response = await fetch("/api/creator/music-feedback/projects", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(response.status === 401 ? "Bitte melde dich für kontogebundene Projekte an." : "Kontogebundene Projekte sind in dieser Umgebung nicht freigeschaltet.");
    const payload = await response.json();
    state.accountProjectsEnabled = Array.isArray(payload.projects);
    accountProjects = payload.projects || [];
    select.replaceChildren(new Option("Kontoprojekt auswählen", ""));
    for (const project of payload.projects || []) { const option = new Option(`${project.name} · ${project.track_count} Titel · v${project.version}`, project.id); select.add(option); }
    if ([...select.options].some(option => option.value === selected)) select.value = selected;
    save.disabled = !state.accountProjectsEnabled; open.disabled = !state.accountProjectsEnabled || !select.value; remove.disabled = !state.accountProjectsEnabled || !select.value;
    $("mfAccountStatus").textContent = `${payload.projects.length} kontogebundene Hörprojekte verfügbar. Änderungen werden versionsgebunden gespeichert.`;
    await refreshMusicShares();
    refreshOwnerFeedbackOptions();
  } catch (error) {
    state.accountProjectsEnabled = false; select.replaceChildren(new Option("Kontoprojekt auswählen", "")); save.disabled = open.disabled = remove.disabled = true;
    $("mfAccountStatus").textContent = error.message || "Kontoprojekte sind derzeit nicht verfügbar.";
    $("mfSharePanel").hidden = true;
  }
}
function refreshOwnerFeedbackOptions() {
  const select = $("mfFeedbackProject"), selected = select.value;
  select.replaceChildren(new Option("Hörprojekt oder Audiotitel auswählen", ""));
  for (const project of accountProjects) select.add(new Option(project.name, "project:" + project.id));
  for (const asset of state.library.filter(item => item.media_type === "audio")) select.add(new Option("Audiotitel · " + asset.name, "asset:" + asset.id));
  if ([...select.options].some(option => option.value === selected)) select.value = selected;
  $("mfOwnerFeedback").hidden = !accountProjects.length;
}
async function loadOwnerFeedback() {
  const selected = $("mfFeedbackProject").value, host = $("mfFeedbackReviews"), analysisHost = $("mfFeedbackAnalysis");
  host.replaceChildren(); analysisHost.replaceChildren();
  if (!selected) { $("mfFeedbackStatus").textContent = "Hörprojekt oder Audiotitel auswählen."; return; }
  const parts = selected.split(":"), kind = parts[0], id = parts.slice(1).join(":");
  if (!id || !["project", "asset"].includes(kind)) { $("mfFeedbackStatus").textContent = "Ungültige Auswahl."; return; }
  const resourcePath = kind === "project" ? "/projects/" : "/assets/";
  $("mfFeedbackStatus").textContent = "Freigegebene Bewertungen werden geprüft …";
  try {
    const [reviewResponse, analysisResponse] = await Promise.all([
      fetch("/api/creator/music-feedback" + resourcePath + encodeURIComponent(id) + "/reviews", { credentials: "same-origin", cache: "no-store" }),
      fetch("/api/creator/music-feedback" + resourcePath + encodeURIComponent(id) + "/analysis", { credentials: "same-origin", cache: "no-store" }),
    ]);
    const reviews = await reviewResponse.json().catch(() => ({})), analysis = await analysisResponse.json().catch(() => ({}));
    if (!reviewResponse.ok || !analysisResponse.ok) throw new Error(analysis.error || reviews.error || "Feedback ist derzeit nicht verfügbar.");
    const result = analysis.analysis, summary = document.createElement("p");
    summary.textContent = "Regelbasiert · " + result.basis.valid_visible_review_count + " sichtbare Bewertung(en) · Gesamtmittel " + (result.overall.average === null ? "keine Gesamtbewertung" : Number(result.overall.average).toFixed(2) + " / 5") + (result.basis.low_sample_warning ? " · geringe Stichprobe" : "");
    analysisHost.append(summary);
    const categories = document.createElement("p");
    categories.textContent = Object.entries(result.categories || {}).filter(([, value]) => value.count).map(([name, value]) => name + ": " + value.average + " / 5 (" + value.count + ")").join(" · ") || "Noch keine Kategorien bewertet.";
    analysisHost.append(categories);
    for (const review of reviews.reviews || []) {
      const item = document.createElement("li"), heading = document.createElement("strong"), scores = document.createElement("p");
      heading.textContent = review.status === "visible" ? "Community-Feedback · " + new Date(review.source_updated_at).toLocaleString("de-DE") : "Feedbackstatus · " + review.status;
      scores.textContent = review.status === "visible" ? Object.entries(review.ratings || {}).map(([name, value]) => name + " " + value + "/5").join(" · ") : "Bewertungsdetails sind ausgeblendet.";
      item.append(heading, scores);
      for (const comment of review.status === "visible" ? review.comments || [] : []) { const text = document.createElement("p"); text.textContent = Math.floor(comment.time_ms / 60000) + ":" + String(Math.floor(comment.time_ms / 1000) % 60).padStart(2, "0") + " · " + comment.body; item.append(text); }
      host.append(item);
    }
    $("mfFeedbackStatus").textContent = (reviews.reviews || []).length + " synchronisierte Community-Bewertung(en).";
  } catch (error) { $("mfFeedbackStatus").textContent = error.message || "Feedback konnte nicht geladen werden."; }
}
async function refreshMusicShares() {
  try {
    const responses = await Promise.all([
      fetch("/api/creator/integrations/cfscord/linked-accounts", { credentials: "same-origin", cache: "no-store" }),
      fetch("/api/creator/music-feedback/shares", { credentials: "same-origin", cache: "no-store" }),
    ]);
    if (responses.some(response => !response.ok)) throw new Error("Die lokale Freigabeverwaltung ist nicht verfügbar.");
    const links = await responses[0].json(), shares = await responses[1].json();
    const recipient = $("mfShareRecipient"), resource = $("mfShareResource");
    recipient.replaceChildren(new Option("CFScord-Konto auswählen", ""));
    for (const link of links.links || []) recipient.add(new Option("CFScord · " + link.cfscord_account_id.slice(0, 12) + "…", link.cfscord_account_id));
    resource.replaceChildren(new Option("Hörprojekt oder Audiotitel auswählen", ""));
    for (const project of accountProjects) resource.add(new Option(project.name + " · " + project.track_count + " Titel", "project:" + project.id));
    for (const asset of state.library.filter(item => item.media_type === "audio")) resource.add(new Option("Audiotitel · " + asset.name, "asset:" + asset.id));
    $("mfShareCreate").disabled = !(links.links || []).length || !accountProjects.length;
    const host = $("mfShareList"); host.replaceChildren();
    for (const share of shares.shares || []) {
      const row = document.createElement("li"), title = document.createElement("strong"), meta = document.createElement("span"), revoke = document.createElement("button");
      title.textContent = share.resource_name || "Hörprojekt";
      meta.textContent = "CFScord · " + String(share.cfscord_account_id).slice(0, 12) + "… · " + share.status + (share.expires_at ? " · bis " + new Date(share.expires_at).toLocaleString("de-DE") : " · ohne Ablauf");
      revoke.type = "button"; revoke.className = "btn danger"; revoke.textContent = "Widerrufen"; revoke.disabled = share.status !== "active";
      revoke.addEventListener("click", async () => { try { const response = await fetch("/api/creator/music-feedback/shares/" + encodeURIComponent(share.id), { method: "DELETE", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ expected_version: share.version }) }); const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.error || "Freigabe konnte nicht widerrufen werden."); await refreshMusicShares(); } catch (error) { $("mfShareStatus").textContent = error.message || "Widerruf fehlgeschlagen."; } });
      row.append(title, meta, revoke); host.append(row);
    }
    $("mfSharePanel").hidden = false;
    $("mfShareStatus").textContent = (links.links || []).length + " aktive Kontoverknüpfung(en) · " + (shares.shares || []).filter(item => item.status === "active").length + " aktive Medienfreigabe(n). Kontoverknüpfungen erteilen selbst keine Medienrechte.";
  } catch (error) { $("mfSharePanel").hidden = true; $("mfShareStatus").textContent = error.message || "Freigaben derzeit nicht verfügbar."; }
}
function accountProjectPayload() {
  if (!state.tracks.length || state.tracks.some(track => !track.asset_id)) throw new Error("Speichere zuerst alle lokalen Titel in deiner Medienbibliothek und füge sie aus der Bibliothek zur Sitzung hinzu.");
  const tracks = state.tracks.map(track => ({ asset_id: track.asset_id }));
  const trackById = new Map(state.tracks.map(track => [track.id, track.asset_id]));
  const notes = state.notes.map(note => ({ id: note.id || crypto.randomUUID(), asset_id: trackById.get(note.trackId), time_ms: Math.round(Math.max(0, Number(note.seconds) || 0) * 1000), category: note.category || "general", body: note.text }));
  if (notes.some(note => !note.asset_id)) throw new Error("Eine Notiz verweist auf keinen Titel aus deiner Medienbibliothek.");
  return { name: $("mfAccountProjectName").value.trim(), expected_version: state.accountProject?.version ?? null, tracks, notes };
}
$("mfFiles").addEventListener("change", event => {
  const files = [...event.target.files || []]; const bytes = files.reduce((sum, file) => sum + file.size, 0);
  if (!files.length) return;
  if (files.length > MAX_TRACKS || bytes > MAX_BYTES || files.some(file => !file.type.startsWith("audio/") && !/\.(aac|flac|m4a|mp3|oga|ogg|opus|wav|webm)$/i.test(file.name))) { status("Bitte höchstens 10 Audiodateien mit zusammen maximal 100 MB auswählen."); event.target.value = ""; return; }
  state.pendingUpload = files[0]; $("mfLibraryUpload").disabled = false;
  state.tracks = files.map(file => ({ id: crypto.randomUUID(), name: file.name.slice(0, 180), size: file.size, type: file.type || "application/octet-stream", blob: file })); state.notes = []; state.selected = -1; renderTracks(); renderNotes(); setTrack(0); event.target.value = "";
});
$("mfLibrarySearch").addEventListener("input", renderLibrary);
$("mfLibraryReload").addEventListener("click", () => { void loadLibrary(); });
$("mfLibraryUpload").addEventListener("click", async () => {
  const file = state.pendingUpload;
  if (!file) return $("mfLibraryStatus").textContent = "Wähle zuerst eine Audiodatei im lokalen Importfeld aus.";
  try {
    const response = await fetch("/api/creator/widget-studio/assets", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": file.type || "application/octet-stream", "x-cfs-file-name": encodeURIComponent(file.name) }, body: file });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error === "MEDIA_UPLOADS_DISABLED" ? "Uploads sind derzeit gesperrt." : payload.error || "Upload konnte nicht abgeschlossen werden.");
    const localTrack = state.tracks.find(track => track.blob === file);
    if (localTrack && payload.asset?.id && payload.asset?.url) { localTrack.asset_id = payload.asset.id; localTrack.url = payload.asset.url; localTrack.name = payload.asset.name || localTrack.name; localTrack.size = Number(payload.asset.size) || localTrack.size; localTrack.type = payload.asset.mime_type || localTrack.type; delete localTrack.blob; }
    $("mfLibraryStatus").textContent = "Audiodatei sicher gespeichert."; state.pendingUpload = null; $("mfLibraryUpload").disabled = true; $("mfFiles").value = ""; await loadLibrary(); renderTracks();
  } catch (error) { $("mfLibraryStatus").textContent = error.message || "Upload fehlgeschlagen."; }
});
$("mfAddNote").addEventListener("click", () => { const track = currentTrack(), text = $("mfNote").value.trim(); if (!track || !text) { status("Wähle einen Titel und schreibe eine Notiz."); return; } state.notes.push({ trackId: track.id, track: track.name, seconds: Math.max(0, Number(audio.currentTime) || 0), text, createdAt: new Date().toISOString() }); $("mfNote").value = ""; renderNotes(); status("Zeitmarkierte Notiz hinzugefügt. Speichere das Projekt, um sie lokal zu behalten."); });
$("mfSave").addEventListener("click", async () => { if (!state.tracks.length) return status("Wähle zuerst mindestens eine Audiodatei aus."); try { await dbAction("readwrite", store => store.put(snapshot())); await refreshSaved(); $("mfSaved").value = state.id; status("Projekt samt Titeln und Feedback lokal gespeichert."); } catch (error) { status(error.message || "Lokale Speicherung fehlgeschlagen."); } });
$("mfOpen").addEventListener("click", async () => { const id = $("mfSaved").value; if (!id) return; try { const project = await dbAction("readonly", store => store.get(id)); if (!project) return status("Projekt nicht gefunden."); state.id = project.id; state.tracks = Array.isArray(project.tracks) ? project.tracks : []; state.notes = Array.isArray(project.notes) ? project.notes : []; state.selected = -1; $("mfProjectName").value = project.name || "Hörsession"; if (state.tracks.some(track => track.asset_id)) await loadLibrary(); renderTracks(); renderNotes(); if (state.tracks.length) setTrack(0); status("Projekt geöffnet. Bibliothekstitel werden nur geladen, wenn sie weiterhin deinem Konto gehören."); } catch (error) { status(error.message || "Projekt konnte nicht geöffnet werden."); } });
$("mfAccountSaved").addEventListener("change", () => { const enabled = state.accountProjectsEnabled && Boolean($("mfAccountSaved").value); $("mfAccountOpen").disabled = !enabled; $("mfAccountDelete").disabled = !enabled; });
$("mfShareCreate").addEventListener("click", async () => {
  const recipient = $("mfShareRecipient").value, selected = $("mfShareResource").value;
  if (!recipient || !/^(?:project|asset):[0-9a-f-]{36}$/i.test(selected)) return;
  const kind = selected.slice(0, selected.indexOf(":")), value = selected.slice(selected.indexOf(":") + 1);
  const body = { cfscord_account_id: recipient, [kind === "project" ? "project_id" : "asset_id"]: value, expires_at: $("mfShareExpiry").value ? new Date($("mfShareExpiry").value).toISOString() : null };
  $("mfShareCreate").disabled = true;
  try { const response = await fetch("/api/creator/music-feedback/shares", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }); const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.error || "Freigabe konnte nicht erstellt werden."); $("mfShareStatus").textContent = "Hörprojekt wurde gezielt freigegeben."; await refreshMusicShares(); }
  catch (error) { $("mfShareStatus").textContent = error.message || "Freigabe konnte nicht erstellt werden."; }
  finally { $("mfShareCreate").disabled = false; }
});
$("mfFeedbackProject").addEventListener("change", () => { void loadOwnerFeedback(); });
$("mfFeedbackReload").addEventListener("click", () => { void loadOwnerFeedback(); });
$("mfAccountSave").addEventListener("click", async () => {
  if (!state.accountProjectsEnabled) return;
  try {
    const payload = accountProjectPayload(), editing = state.accountProject?.id;
    const response = await fetch(editing ? `/api/creator/music-feedback/projects/${encodeURIComponent(editing)}` : "/api/creator/music-feedback/projects", { method: editing ? "PUT" : "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error === "MUSIC_PROJECT_VERSION_CONFLICT" ? "Das Projekt wurde parallel geändert. Lade es neu, bevor du weiter speicherst." : result.error || "Kontoprojekt konnte nicht gespeichert werden.");
    state.accountProject = { id: result.project.id, version: result.project.version }; $("mfAccountProjectName").value = result.project.name; $("mfAccountStatus").textContent = `Im Konto gespeichert · Version ${result.project.version}.`;
    await refreshAccountProjects(); $("mfAccountSaved").value = state.accountProject.id; $("mfAccountOpen").disabled = $("mfAccountDelete").disabled = false;
  } catch (error) { $("mfAccountStatus").textContent = error.message || "Kontoprojekt konnte nicht gespeichert werden."; }
});
$("mfAccountOpen").addEventListener("click", async () => {
  const id = $("mfAccountSaved").value; if (!id || !state.accountProjectsEnabled) return;
  try {
    const response = await fetch(`/api/creator/music-feedback/projects/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
    const result = await response.json().catch(() => ({})); if (!response.ok || !result.project) throw new Error(result.error || "Kontoprojekt konnte nicht geöffnet werden.");
    const project = result.project; state.accountProject = { id: project.id, version: project.version }; $("mfAccountProjectName").value = project.name;
    state.tracks = (project.tracks || []).map(track => ({ id: track.id, asset_id: track.asset_id, name: track.name, size: Number(track.size_bytes) || 0, type: track.mime_type, url: "" }));
    const trackByAsset = new Map(state.tracks.map(track => [track.asset_id, track.id]));
    state.notes = (project.notes || []).map(note => ({ id: note.id, trackId: trackByAsset.get(note.asset_id), track: state.tracks.find(track => track.asset_id === note.asset_id)?.name || "Titel", seconds: note.time_ms / 1000, text: note.body, category: note.category, createdAt: note.created_at }));
    state.selected = -1; await loadLibrary(); renderTracks(); renderNotes(); if (state.tracks.length) setTrack(0); $("mfAccountStatus").textContent = `Kontoprojekt geöffnet · Version ${project.version}.`;
  } catch (error) { $("mfAccountStatus").textContent = error.message || "Kontoprojekt konnte nicht geöffnet werden."; }
});
$("mfAccountDelete").addEventListener("click", async () => {
  const id = $("mfAccountSaved").value; if (!id || !state.accountProject?.id || state.accountProject.id !== id || !confirm("Dieses kontogebundene Hörprojekt löschen? Die Audiodateien in deiner Medienbibliothek bleiben erhalten.")) return;
  try {
    const response = await fetch(`/api/creator/music-feedback/projects/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json", Accept: "application/json" }, body: JSON.stringify({ expected_version: state.accountProject.version }) });
    const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.error || "Projekt konnte nicht gelöscht werden.");
    state.accountProject = null; await refreshAccountProjects(); $("mfAccountProjectName").value = "Neue Hörsession"; $("mfAccountStatus").textContent = "Hörprojekt gelöscht. Die Mediathekdateien wurden beibehalten.";
  } catch (error) { $("mfAccountStatus").textContent = error.message || "Projekt konnte nicht gelöscht werden."; }
});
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
void loadLibrary();
void refreshAccountProjects();

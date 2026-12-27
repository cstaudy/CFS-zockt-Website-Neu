const DB_NAME = "cfs-ai-local-music-v1";
const DB_VERSION = 1;
const STORE = "playlists";
const CHANNEL_NAME = "cfs-ai-local-music-v1";
const MAX_TRACKS = 50;
const MAX_PLAYLIST_BYTES = 100 * 1024 * 1024;
const AUDIO_EXTENSIONS = /\.(?:aac|flac|m4a|mp3|oga|ogg|opus|wav|webm)$/iu;

const $ = id => document.getElementById(id);
const audio = $("audioElement");
const fileInput = $("audioFiles");
const queueList = $("queueList");
const status = $("playerStatus");
const trackTitle = $("trackTitle");
const volumeControl = $("volumeControl");
const volumeOutput = $("volumeOutput");
const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(CHANNEL_NAME) : null;
audio.volume = Number(volumeControl.value) / 100;

let queue = [];
let currentIndex = -1;
let shuffle = false;
let repeat = false;
let currentUrl = null;
let currentPlaylistId = "";

function dbOpen() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("Lokaler Browser-Speicher ist nicht verfügbar."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Lokaler Browser-Speicher konnte nicht geöffnet werden."));
  });
}

async function dbRequest(mode, operation) {
  const db = await dbOpen();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error("Lokaler Playlist-Speicher ist fehlgeschlagen."));
      tx.onabort = () => reject(new Error("Lokaler Playlist-Speicher wurde abgebrochen."));
    });
  } finally { db.close(); }
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function releaseCurrentUrl() {
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = null;
}

function updateNowPlaying() {
  const current = queue[currentIndex];
  trackTitle.textContent = current?.name || "Noch kein Titel ausgewählt";
  $("playPause").textContent = audio.paused ? "▶" : "Ⅱ";
  $("playPause").setAttribute("aria-label", audio.paused ? "Wiedergabe starten" : "Wiedergabe pausieren");
  renderQueue();
  postState();
}

function renderQueue() {
  queueList.replaceChildren();
  if (!queue.length) {
    const empty = document.createElement("li");
    empty.className = "cfs-music-empty";
    empty.textContent = "Füge lokale Audiodateien hinzu.";
    queueList.append(empty);
    return;
  }
  queue.forEach((track, index) => {
    const row = document.createElement("li");
    row.setAttribute("aria-current", index === currentIndex ? "true" : "false");
    const play = document.createElement("button");
    play.type = "button";
    play.textContent = "▶";
    play.setAttribute("aria-label", `${track.name} abspielen`);
    play.addEventListener("click", () => { void selectTrack(index, true); });
    const name = document.createElement("span");
    name.className = "cfs-music-track-name";
    name.textContent = track.name;
    const size = document.createElement("small");
    size.textContent = formatBytes(track.size);
    row.append(play, name, size);
    queueList.append(row);
  });
}

function chooseNextIndex(direction) {
  if (!queue.length) return -1;
  if (shuffle && direction > 0 && queue.length > 1) {
    let next = currentIndex;
    while (next === currentIndex) next = Math.floor(Math.random() * queue.length);
    return next;
  }
  const next = currentIndex + direction;
  if (next >= 0 && next < queue.length) return next;
  return repeat ? (direction > 0 ? 0 : queue.length - 1) : -1;
}

async function selectTrack(index, startPlayback) {
  const track = queue[index];
  if (!track?.blob) {
    status.textContent = "Die Datei ist in dieser Playlist nicht verfügbar. Bitte erneut lokal auswählen.";
    return false;
  }
  releaseCurrentUrl();
  currentIndex = index;
  currentUrl = URL.createObjectURL(track.blob);
  audio.src = currentUrl;
  audio.load();
  updateNowPlaying();
  if (startPlayback) return playFromUserAction();
  status.textContent = "Titel bereit. Drücke Wiedergabe, um den Ton zu starten.";
  return true;
}

async function playFromUserAction() {
  if (currentIndex < 0 && queue.length) await selectTrack(0, false);
  if (currentIndex < 0 || !audio.src) {
    status.textContent = "Wähle zuerst eine Audiodatei aus.";
    return false;
  }
  try {
    await audio.play();
    status.textContent = `Wiedergabe: ${queue[currentIndex]?.name || "Titel"}`;
    updateNowPlaying();
    return true;
  } catch {
    status.textContent = "Der Browser hat die Wiedergabe blockiert. Drücke hier auf Wiedergabe.";
    return false;
  }
}

async function goNext(direction) {
  const index = chooseNextIndex(direction);
  if (index < 0) {
    audio.pause();
    status.textContent = "Ende der Warteschlange.";
    return false;
  }
  return selectTrack(index, true);
}

function setShuffle(value = !shuffle) {
  shuffle = Boolean(value);
  $("shuffleToggle").setAttribute("aria-pressed", String(shuffle));
  $("shuffleToggle").textContent = `Zufall ${shuffle ? "an" : "aus"}`;
}

function setRepeat(value = !repeat) {
  repeat = Boolean(value);
  $("repeatToggle").setAttribute("aria-pressed", String(repeat));
  $("repeatToggle").textContent = `Wiederholung ${repeat ? "an" : "aus"}`;
}

async function applyCommand(action, value) {
  if (action === "play" || action === "resume") return playFromUserAction();
  if (action === "pause") {
    audio.pause();
    status.textContent = "Wiedergabe pausiert.";
    updateNowPlaying();
    return true;
  }
  if (action === "stop") {
    audio.pause();
    try { audio.currentTime = 0; } catch {}
    status.textContent = "Wiedergabe gestoppt.";
    updateNowPlaying();
    return true;
  }
  if (action === "next") return goNext(1);
  if (action === "previous") {
    if (audio.currentTime > 3) { audio.currentTime = 0; return true; }
    return goNext(-1);
  }
  if (action === "set_volume" && Number.isInteger(value) && value >= 0 && value <= 100) {
    audio.volume = value / 100;
    volumeControl.value = String(value);
    volumeOutput.textContent = `${value} %`;
    status.textContent = `Lautstärke auf ${value} Prozent gesetzt.`;
    return true;
  }
  if (action === "shuffle") { setShuffle(); return true; }
  if (action === "repeat") { setRepeat(); return true; }
  if (action === "open_playlist") {
    $("savedPlaylists").focus();
    status.textContent = "Wähle eine lokal gespeicherte Playlist aus und drücke Öffnen.";
    return true;
  }
  return false;
}

function postState() {
  channel?.postMessage({ type: "state", playing: !audio.paused, track: queue[currentIndex]?.name || null,
    volume: Math.round(audio.volume * 100), shuffle, repeat });
}

if (channel) {
  channel.addEventListener("message", async event => {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "probe") {
      channel.postMessage({ type: "ready" });
      return;
    }
    if (data.type !== "command" || typeof data.id !== "string" || data.id.length > 80) return;
    const allowed = new Set(["play", "pause", "stop", "resume", "next", "previous", "set_volume", "shuffle", "repeat", "open_playlist"]);
    if (!allowed.has(data.action)) return;
    const ok = await applyCommand(data.action, data.value);
    const reason = ok ? "applied" : !queue.length ? "no_tracks" : "needs_user_action";
    channel.postMessage({ type: "ack", id: data.id, ok, reason });
  });
  channel.postMessage({ type: "ready" });
}

fileInput.addEventListener("change", () => {
  const files = [...fileInput.files || []];
  const accepted = files.filter(file => file.type.startsWith("audio/") || AUDIO_EXTENSIONS.test(file.name));
  const room = Math.max(0, MAX_TRACKS - queue.length);
  queue.push(...accepted.slice(0, room).map(file => ({ id: crypto.randomUUID(), name: file.name, size: file.size,
    type: file.type || "application/octet-stream", blob: file })));
  if (files.length > accepted.length) status.textContent = "Einige Dateien wurden übersprungen, weil sie nicht als Audiodateien erkannt wurden.";
  else if (accepted.length > room) status.textContent = `Die Warteschlange ist auf ${MAX_TRACKS} Titel begrenzt.`;
  else status.textContent = `${accepted.length} Audiodatei(en) lokal hinzugefügt. Nichts wurde hochgeladen.`;
  fileInput.value = "";
  if (currentIndex < 0 && queue.length) currentIndex = 0;
  updateNowPlaying();
});

$("playPause").addEventListener("click", () => {
  if (audio.paused) void playFromUserAction();
  else { audio.pause(); status.textContent = "Wiedergabe pausiert."; }
});
$("stopTrack").addEventListener("click", () => { void applyCommand("stop"); });
$("nextTrack").addEventListener("click", () => { void goNext(1); });
$("previousTrack").addEventListener("click", () => { void applyCommand("previous"); });
$("clearQueue").addEventListener("click", () => {
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  releaseCurrentUrl();
  queue = [];
  currentIndex = -1;
  currentPlaylistId = "";
  status.textContent = "Warteschlange geleert.";
  updateNowPlaying();
});
volumeControl.addEventListener("input", () => {
  audio.volume = Number(volumeControl.value) / 100;
  volumeOutput.textContent = `${volumeControl.value} %`;
  postState();
});
$("shuffleToggle").addEventListener("click", () => setShuffle());
$("repeatToggle").addEventListener("click", () => setRepeat());
audio.addEventListener("play", updateNowPlaying);
audio.addEventListener("pause", updateNowPlaying);
audio.addEventListener("ended", () => { if (repeat || currentIndex < queue.length - 1 || shuffle) void goNext(1); else updateNowPlaying(); });
audio.addEventListener("error", () => { if (audio.src) status.textContent = "Diese Audiodatei kann der Browser nicht abspielen."; });

async function refreshPlaylists(selectedId = "") {
  const select = $("savedPlaylists");
  select.replaceChildren(new Option("Keine Playlist ausgewählt", ""));
  try {
    const rows = await dbRequest("readonly", store => store.getAll());
    rows.sort((a, b) => a.name.localeCompare(b.name, "de"));
    for (const row of rows) select.add(new Option(`${row.name} (${row.tracks.length})`, row.id));
  } catch (error) { status.textContent = error.message; }
  select.value = selectedId;
}

$("savePlaylistForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!queue.length) { status.textContent = "Füge zuerst Titel zur Warteschlange hinzu."; return; }
  if (queue.length > MAX_TRACKS) { status.textContent = `Eine Playlist darf höchstens ${MAX_TRACKS} Titel enthalten.`; return; }
  const totalBytes = queue.reduce((sum, track) => sum + track.size, 0);
  if (totalBytes > MAX_PLAYLIST_BYTES) { status.textContent = `Diese Playlist überschreitet das Limit von ${formatBytes(MAX_PLAYLIST_BYTES)}.`; return; }
  const name = $("playlistName").value.trim();
  if (!name) return;
  try {
    const id = currentPlaylistId || crypto.randomUUID();
    await dbRequest("readwrite", store => store.put({ id, name, saved_at: Date.now(), tracks: queue.map(track => ({
      name: track.name, size: track.size, type: track.type, blob: track.blob
    })) }));
    currentPlaylistId = id;
    await refreshPlaylists(id);
    status.textContent = `Playlist „${name}“ lokal auf diesem Gerät gespeichert (${formatBytes(totalBytes)}).`;
  } catch (error) { status.textContent = `${error.message} Prüfe den freien Browser-Speicher.`; }
});

$("loadPlaylist").addEventListener("click", async () => {
  const id = $("savedPlaylists").value;
  if (!id) { status.textContent = "Wähle zuerst eine gespeicherte Playlist."; return; }
  try {
    const row = await dbRequest("readonly", store => store.get(id));
    if (!row || !Array.isArray(row.tracks) || row.tracks.length > MAX_TRACKS) throw new Error("Playlist ist ungültig oder nicht verfügbar.");
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    releaseCurrentUrl();
    queue = row.tracks.map(track => ({ id: crypto.randomUUID(), name: String(track.name || "Audiodatei"),
      type: String(track.type || "application/octet-stream"), size: Number(track.size) || track.blob?.size || 0, blob: track.blob }));
    currentIndex = queue.length ? 0 : -1;
    currentPlaylistId = row.id;
    $("playlistName").value = row.name;
    updateNowPlaying();
    status.textContent = `Playlist „${row.name}“ geöffnet. Drücke Wiedergabe.`;
  } catch (error) { status.textContent = error.message; }
});

$("deletePlaylist").addEventListener("click", async () => {
  const id = $("savedPlaylists").value;
  if (!id) { status.textContent = "Wähle zuerst eine gespeicherte Playlist."; return; }
  try {
    await dbRequest("readwrite", store => store.delete(id));
    if (currentPlaylistId === id) currentPlaylistId = "";
    await refreshPlaylists();
    status.textContent = "Playlist und lokal gespeicherte Audiodateien wurden von diesem Gerät entfernt.";
  } catch (error) { status.textContent = error.message; }
});

$("closePlayer").addEventListener("click", () => window.close());
window.addEventListener("pagehide", () => { audio.pause(); releaseCurrentUrl(); channel?.close(); });
void refreshPlaylists();
updateNowPlaying();

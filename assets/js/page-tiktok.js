let currentTikTok = null;
let currentTikTokCursor = null;

const byId = id => document.getElementById(id);

function formatCount(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number.toLocaleString("de-DE") : "–";
}

function formatDate(value) {
  if (!value) return "Noch nicht bestätigt";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString("de-DE") : "Zeitpunkt nicht verfügbar";
}

function safeVideoUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.search || url.hash) return "";
    if (!/^(?:www\.)?tiktok\.com\/@[A-Za-z0-9._-]{1,64}\/video\/[0-9]{1,64}\/?$/i.test(url.hostname + url.pathname)) return "";
    return url.href;
  } catch { return ""; }
}

function safeThumbnailUrl(value) {
  try {
    const url = new URL(String(value || ""));
    const host = url.hostname.toLowerCase();
    const allowed = host === "tiktokcdn.com" || host.endsWith(".tiktokcdn.com") || host.endsWith(".tiktokcdn-us.com") || host.endsWith(".tiktokcdn-eu.com") || host.endsWith(".tiktokcdn-asia.com");
    return url.protocol === "https:" && allowed ? url.href : "";
  } catch { return ""; }
}

function setProof(node, state, text) {
  if (!node) return;
  node.classList.remove("ok", "warn", "off");
  node.classList.add(state);
  node.textContent = text;
}

function renderTikTokConfirmation(data) {
  const panel = byId("ttConfirmation");
  if (!panel) return;
  const connected = data?.connected === true;
  const verified = data?.verified === true;
  const statsAllowed = data?.scopes?.stats === true;
  const followerCount = data?.stats?.follower_count ?? data?.profile?.follower_count;
  const hasFollowerData = connected && verified && statsAllowed && Number.isSafeInteger(Number(followerCount));
  panel.classList.remove("is-connected", "is-warning", "is-offline");
  const icon = byId("ttConfirmationIcon");
  const badge = byId("ttConfirmationBadge");
  const title = byId("ttConfirmationTitle");
  const copy = byId("ttConfirmationText");
  if (verified) {
    panel.classList.add("is-connected");
    if (icon) icon.textContent = "✓";
    if (badge) badge.textContent = "VERBINDUNG BESTÄTIGT";
    if (title) title.textContent = "TikTok-Profil ist bestätigt";
    if (copy) copy.textContent = "Das Profil wurde über user.info.open_id an dieses Creator-Konto gebunden. Fehlende Scopes bleiben sichtbar unbekannt.";
  } else if (connected) {
    panel.classList.add("is-warning");
    if (icon) icon.textContent = "!";
    if (badge) badge.textContent = data?.authorization_required ? "NEUAUTORISIERUNG NÖTIG" : "VERBINDUNG NICHT BESTÄTIGT";
    if (title) title.textContent = data?.authorization_required ? "TikTok benötigt eine erneute Autorisierung" : "TikTok-Verbindung ist gespeichert";
    if (copy) copy.textContent = "Ein gespeicherter Token allein ist kein Nachweis einer gültigen Providerverbindung.";
  } else {
    panel.classList.add("is-offline");
    if (icon) icon.textContent = "×";
    if (badge) badge.textContent = "NICHT VERBUNDEN";
    if (title) title.textContent = "TikTok-Profil ist noch nicht verbunden";
    if (copy) copy.textContent = "Verbinde deinen eigenen TikTok-Account, um bestätigte Profil- und Videodaten zu lesen.";
  }
  setProof(byId("ttProofAccount"), verified ? "ok" : connected ? "warn" : "off", verified ? "✓ BESTÄTIGT" : connected ? "PRÜFEN" : "NICHT VERBUNDEN");
  setProof(byId("ttProofStats"), hasFollowerData ? "ok" : connected ? "warn" : "off", hasFollowerData ? "✓ AKTIV" : connected ? "UNBEKANNT" : "INAKTIV");
  setProof(byId("ttProofSync"), data?.last_success_at ? "ok" : connected ? "warn" : "off", data?.last_success_at ? "✓ BESTÄTIGT" : connected ? "AUSSTEHEND" : "INAKTIV");
  const name = byId("ttProofName");
  const followers = byId("ttProofFollowers");
  const updated = byId("ttProofUpdated");
  if (name) name.textContent = verified ? (data?.profile?.display_name || data?.profile?.username || "TikTok Creator") : "–";
  if (followers) followers.textContent = hasFollowerData ? `${formatCount(followerCount)} Follower` : "–";
  if (updated) updated.textContent = formatDate(data?.last_success_at);
}

function renderTikTokVideos(data) {
  const root = byId("ttContentVideos");
  const state = byId("ttContentState");
  const more = byId("ttContentMore");
  if (!root) return;
  root.replaceChildren();
  const videos = Array.isArray(data?.videos) ? data.videos : [];
  const seen = new Set();
  const valid = videos.filter(video => {
    const url = safeVideoUrl(video?.url);
    const id = String(video?.id || "");
    if (!url || !id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  if (!valid.length) {
    const empty = document.createElement("p");
    empty.className = "notice";
    empty.textContent = data?.stale ? "Zuletzt bestätigte Videos sind veraltet; neue Cover werden nach dem nächsten Providerabruf erneuert." : "Keine bestätigten öffentlichen TikTok-Videos verfügbar.";
    root.append(empty);
  } else {
    for (const video of valid) {
      const card = document.createElement("a");
      card.className = "ref-video-card";
      card.href = safeVideoUrl(video.url);
      card.target = "_blank";
      card.rel = "noopener noreferrer";
      const cover = safeThumbnailUrl(video.thumbnail_url);
      if (cover) {
        const image = document.createElement("img");
        image.src = cover;
        image.alt = "";
        image.loading = "lazy";
        card.append(image);
      }
      const title = document.createElement("strong");
      title.textContent = video.title || video.description || "TikTok-Video";
      const meta = document.createElement("small");
      const views = Number.isSafeInteger(Number(video.view_count)) ? `${formatCount(video.view_count)} Aufrufe` : "Statistik nicht verfügbar";
      meta.textContent = `${views} · Video auf TikTok öffnen →`;
      card.append(title, meta);
      root.append(card);
    }
  }
  if (state) {
    const queryState = data?.video_query?.status === "refreshed" ? "Cover bestätigt" : "Cover-Aktualisierung offen";
    state.textContent = `${data?.stale ? "Veraltet · " : "Bestätigt · "}${queryState} · Stand ${formatDate(data?.last_success_at)}`;
  }
  if (more) {
    currentTikTokCursor = data?.pagination?.has_more ? data.pagination.cursor : null;
    more.hidden = !currentTikTokCursor;
  }
}

async function loadTikTokContent(cursor = null) {
  const root = byId("ttContentVideos");
  if (!currentTikTok?.verified || currentTikTok?.scopes?.videos !== true) {
    if (root) {
      root.replaceChildren();
      const note = document.createElement("p");
      note.className = "notice";
      note.textContent = currentTikTok?.connected ? "Für bestätigte Videos fehlt noch der Scope video.list." : "Verbinde TikTok, um bestätigte Videos zu laden.";
      root.append(note);
    }
    return;
  }
  try {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}&max_count=6` : "?max_count=6";
    renderTikTokVideos(await CFS.json(`/api/creator/tiktok/content${query}`));
  } catch (error) {
    if (root) {
      root.replaceChildren();
      const note = document.createElement("p");
      note.className = "notice";
      note.textContent = error?.status === 429 ? "TikTok begrenzt den Abruf gerade. Bitte später erneut versuchen." : "TikTok-Videos konnten nicht bestätigt geladen werden.";
      root.append(note);
    }
  }
}

async function loadTikTok() {
  const data = await CFS.json("/api/creator/tiktok/status");
  currentTikTok = data;
  const status = byId("ttStatus");
  const text = byId("ttText");
  const connect = byId("ttConnect");
  const sync = byId("ttSync");
  const disconnect = byId("ttDisconnect");
  const connected = data?.connected === true;
  const verified = data?.verified === true;
  if (status) status.textContent = data?.authorization_required ? "NEUAUTORISIERUNG" : verified ? "BESTÄTIGT" : connected ? "GESPEICHERT" : data?.configured ? "OFFLINE" : "KONFIG FEHLT";
  if (text) text.textContent = data?.error ? `TikTok-Status: ${data.error}` : verified ? "Profil und Provider-Identität wurden bestätigt." : connected ? "Verbindung gespeichert, aber noch nicht providerseitig bestätigt." : "Verbinde deinen eigenen TikTok-Account.";
  if (connect) connect.hidden = !data?.configured || (connected && !data.authorization_required);
  if (sync) sync.hidden = !connected;
  if (disconnect) disconnect.hidden = !connected;
  const stats = data?.stats || data?.profile || {};
  if (byId("ttFollowers")) byId("ttFollowers").textContent = formatCount(stats.follower_count);
  if (byId("ttLikes")) byId("ttLikes").textContent = formatCount(stats.likes_count);
  if (byId("ttVideos")) byId("ttVideos").textContent = formatCount(stats.video_count);
  if (byId("ttName")) byId("ttName").textContent = (data?.profile?.display_name || data?.profile?.username || (connected ? "TIKTOK CREATOR" : "NOCH NICHT VERBUNDEN.")).toUpperCase();
  if (byId("ttUpdated")) byId("ttUpdated").textContent = data?.last_success_at ? `Letzte Bestätigung: ${formatDate(data.last_success_at)}` : data?.updated_at ? `Verbindung geändert: ${formatDate(data.updated_at)}` : "Noch keine bestätigte Synchronisierung.";
  if (byId("ttScopeNotice")) byId("ttScopeNotice").textContent = `Scopes: ${data?.scopes?.granted_text || "keine"}. Fehlend: ${data?.scopes?.missing?.join(", ") || "keine"}. Unbekannte Zahlen bleiben unbekannt.`;
  if (byId("ttLiveNotice")) byId("ttLiveNotice").textContent = `LIVE-Status: ${data?.live?.status === "not_available" ? "offizieller Nachweis über die Display API nicht verfügbar" : "nicht bestätigt"}.`;
  renderTikTokConfirmation(data);
  await loadTikTokContent();
}

document.addEventListener("DOMContentLoaded", async () => {
  const me = await CFS.requireAuth();
  if (!me) return;
  try { await loadTikTok(); }
  catch (error) {
    const status = byId("ttStatus");
    const text = byId("ttText");
    if (status) status.textContent = "FEHLER";
    if (text) text.textContent = error?.message || "TikTok-Status konnte nicht geladen werden.";
    renderTikTokConfirmation({ connected: false });
  }
  const sync = byId("ttSync");
  if (sync) sync.onclick = async () => {
    sync.disabled = true;
    try { await CFS.json("/api/creator/tiktok/sync", { method: "POST", body: "{}" }); await loadTikTok(); }
    catch (error) { alert(error?.message || "TikTok-Synchronisierung fehlgeschlagen."); }
    finally { sync.disabled = false; }
  };
  const disconnect = byId("ttDisconnect");
  if (disconnect) disconnect.onclick = async () => {
    if (!confirm("TikTok-Verbindung für dein Creator-Konto wirklich trennen?")) return;
    disconnect.disabled = true;
    try {
      const result = await CFS.json("/api/creator/tiktok/disconnect", { method: "POST", body: "{}" });
      if (result?.remote_status === "unconfirmed") alert("Die lokale Verbindung wurde entfernt; der externe Widerruf konnte nicht bestätigt werden.");
      await loadTikTok();
    } catch (error) { alert(error?.message || "TikTok konnte nicht getrennt werden."); }
    finally { disconnect.disabled = false; }
  };
  const more = byId("ttContentMore");
  if (more) more.onclick = async () => { if (currentTikTokCursor) { more.disabled = true; await loadTikTokContent(currentTikTokCursor); more.disabled = false; } };
});

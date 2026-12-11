let currentTikTok = null;
let currentTikTokCursor = null;
const renderedTikTokVideoIds = new Set();

const byId = id => document.getElementById(id);

function formatCount(value) {
  if (value === null || value === undefined || value === "") return "–";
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
    if (url.protocol !== "https:" || url.username || url.password || url.port) return "";
    if (!/^(?:www\.)?tiktok\.com\/@[A-Za-z0-9._-]{1,64}\/video\/[0-9]{1,64}\/?$/i.test(url.hostname + url.pathname)) return "";
    return `${url.origin}${url.pathname}`;
  } catch { return ""; }
}

function safeProfileUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || url.port || !/^(?:www\.)?tiktok\.com$/i.test(url.hostname) || !/^\/@[A-Za-z0-9._-]{1,64}\/?$/i.test(url.pathname)) return "";
    return `${url.origin}${url.pathname}`;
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
  const hasFollowerData = connected && verified && statsAllowed && followerCount !== null && followerCount !== undefined && followerCount !== "" && Number.isSafeInteger(Number(followerCount));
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

function renderTikTokVideos(data, { append = false } = {}) {
  const root = byId("ttContentVideos");
  const state = byId("ttContentState");
  const more = byId("ttContentMore");
  if (!root) return;
  if (!append) {
    root.replaceChildren();
    renderedTikTokVideoIds.clear();
  }
  if (data?.ok !== true) {
    const error = document.createElement("p");
    error.className = "notice is-warning";
    error.setAttribute("role", "alert");
    const publicCode = /^[A-Z0-9_-]{1,80}$/.test(String(data?.error || "")) ? data.error : "TIKTOK_CONTENT_FAILED";
    const providerCode = /^[A-Za-z0-9_-]{1,64}$/.test(String(data?.provider_error_code || "")) ? data.provider_error_code : "";
    const upstreamStatus = Number.isInteger(data?.provider_http_status) ? ` · TikTok-HTTP ${data.provider_http_status}` : "";
    error.textContent = `TikTok-Videoabruf fehlgeschlagen: ${publicCode}${providerCode ? ` · TikTok-Code ${providerCode}` : ""}${upstreamStatus}.`;
    root.append(error);
    if (state) state.textContent = `API-Fehler · ${publicCode}${providerCode ? ` · ${providerCode}` : ""}${upstreamStatus}`;
    if (more) more.hidden = true;
    currentTikTokCursor = null;
    return;
  }
  const videos = Array.isArray(data?.videos) ? data.videos : [];
  const valid = videos.filter(video => {
    const url = safeVideoUrl(video?.url);
    const id = String(video?.id || "");
    if (!url || !id || renderedTikTokVideoIds.has(id)) return false;
    renderedTikTokVideoIds.add(id);
    return true;
  });
  if (!valid.length && !append) {
    const empty = document.createElement("p");
    empty.className = "notice";
    empty.textContent = videos.length
      ? "TikTok hat Inhalte geliefert, aber kein Video ließ sich sicher als offizieller TikTok-Link bestätigen."
      : data?.stale
        ? "Der letzte Providerabruf ist veraltet. TikTok konnte aktuell nicht neu abgefragt werden."
        : data?.pagination?.has_more === true
          ? "TikTok hat diese Seite erfolgreich leer beantwortet; weitere Ergebnisse können noch vorhanden sein."
          : "TikTok hat den Videoabruf erfolgreich beantwortet; es wurden keine öffentlichen Videos geliefert.";
    root.append(empty);
  } else {
    for (const video of valid) {
      const card = document.createElement("article");
      card.className = "ref-video-card";
      const cover = safeThumbnailUrl(video.thumbnail_url);
      if (cover) {
        const image = document.createElement("img");
        image.src = cover;
        image.alt = `Vorschaubild: ${video.title || video.description || "TikTok-Video"}`;
        image.loading = "lazy";
        card.append(image);
      } else {
        const missingCover = document.createElement("div");
        missingCover.className = "tiktok-video-cover-empty";
        missingCover.textContent = "Vorschaubild nicht verfügbar";
        card.append(missingCover);
      }
      const title = document.createElement("strong");
      title.textContent = video.title || "TikTok-Video";
      card.append(title);
      const description = document.createElement("p");
      description.className = "tiktok-video-description";
      description.textContent = video.description || "TikTok hat keine Videobeschreibung geliefert.";
      card.append(description);
      const date = document.createElement("small");
      date.className = "tiktok-video-meta";
      date.textContent = `Veröffentlicht: ${video.published_at ? formatDate(video.published_at) : "Datum nicht verfügbar"}`;
      const views = document.createElement("small");
      views.className = "tiktok-video-meta";
      const viewCount = formatCount(video.view_count);
      views.textContent = viewCount === "–" ? "Aufrufzahl nicht verfügbar" : `${viewCount} Aufrufe`;
      const link = document.createElement("a");
      link.href = safeVideoUrl(video.url);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Auf TikTok ansehen ↗";
      card.append(date, views, link);
      root.append(card);
    }
  }
  if (state) {
    const list = data?.provider_diagnostics?.video_list;
    const query = data?.provider_diagnostics?.video_query;
    const listState = list?.http_status ? `Liste HTTP ${list.http_status} / ${list.error_code || "Code fehlt"}` : "Listenstatus nicht verfügbar";
    const queryState = data?.video_query?.status === "refreshed"
      ? `Cover-Abfrage HTTP ${query?.http_status ?? "–"} / ${query?.error_code || "Code fehlt"}`
      : data?.video_query?.status === "not_needed_empty_list"
        ? "Cover-Abfrage nicht erforderlich (leere Videoliste)"
        : data?.video_query?.status === "unavailable" || data?.video_query?.status === "rate_limited"
          ? `Cover-Abfrage fehlgeschlagen · ${query?.error_code || data.video_query.status}${query?.http_status ? ` · HTTP ${query.http_status}` : ""}`
          : "Cover-Aktualisierung nicht bestätigt";
    const pagination = data?.pagination?.has_more ? " · weitere Seite verfügbar" : " · keine weitere Seite";
    state.textContent = `${data?.stale ? "Veraltet" : "Bestätigt"} · ${listState} · ${queryState} · ${renderedTikTokVideoIds.size} Videos angezeigt${pagination} · Stand ${formatDate(data?.last_success_at)}`;
  }
  if (more) {
    currentTikTokCursor = data?.pagination?.has_more ? data.pagination.cursor : null;
    more.hidden = !currentTikTokCursor;
  }
}

async function loadTikTokContent(cursor = null) {
  const root = byId("ttContentVideos");
  if (!currentTikTok?.verified || currentTikTok?.scopes?.videos !== true) {
    const state = byId("ttContentState");
    if (state) {
      state.textContent = currentTikTok?.connected
        ? currentTikTok?.scopes?.videos !== true ? "Berechtigung fehlt · video.list wurde nicht gewährt." : "Profilbestätigung steht aus; Videoabruf pausiert."
        : "Nicht verbunden · Videoabruf nur nach eigener TikTok-Autorisierung.";
    }
    if (root) {
      root.replaceChildren();
      const note = document.createElement("p");
      note.className = "notice";
      note.textContent = currentTikTok?.connected
        ? currentTikTok?.scopes?.videos !== true ? "Für bestätigte Videos fehlt noch der Scope video.list." : "TikTok-Profil konnte noch nicht bestätigt werden. Bitte später erneut versuchen."
        : "Verbinde TikTok, um bestätigte Videos zu laden.";
      root.append(note);
    }
    return;
  }
  try {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}&max_count=6` : "?max_count=6";
    renderTikTokVideos(await CFS.json(`/api/creator/tiktok/content${query}`), { append: Boolean(cursor) });
  } catch (error) {
    renderTikTokVideos({ ok: false, ...(error?.data || {}), error: error?.data?.error || (error?.status === 429 ? "TIKTOK_CONTENT_RATE_LIMITED" : error?.message), app_http_status: error?.status }, { append: Boolean(cursor) });
  }
}

function ensureTikTokEnhancements() {
  if (!document.querySelector('link[data-tiktok-display="v1"]')) {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = "/assets/css/cfs-tiktok-display-v1.css";
    stylesheet.dataset.tiktokDisplay = "v1";
    document.head.append(stylesheet);
  }
  if (!byId("ttFollowing")) {
    const reference = byId("ttLikes")?.closest("article");
    if (reference?.parentElement) {
      const card = document.createElement("article");
      card.className = "card";
      const label = document.createElement("div");
      label.className = "meta";
      label.textContent = "GEFOLGTE KONTEN";
      const value = document.createElement("div");
      value.className = "kpi";
      value.id = "ttFollowing";
      value.textContent = "–";
      const detail = document.createElement("p");
      detail.textContent = "Von TikTok gemeldete gefolgte Konten.";
      card.append(label, value, detail);
      reference.before(card);
    }
  }
  if (!byId("ttProfile")) {
    const syncSection = byId("ttScopeNotice")?.closest(".section");
    if (syncSection?.parentElement) {
      const section = document.createElement("section");
      section.className = "section tiktok-profile-section";
      section.id = "ttProfile";
      section.setAttribute("aria-labelledby", "ttProfileHeading");
      const kicker = document.createElement("div");
      kicker.className = "eyebrow";
      kicker.textContent = "VON TIKTOK BESTÄTIGTES PROFIL";
      const card = document.createElement("div");
      card.className = "tiktok-profile-card";
      const avatar = document.createElement("img");
      avatar.id = "ttAvatar";
      avatar.className = "tiktok-profile-avatar";
      avatar.alt = "";
      avatar.hidden = true;
      const copy = document.createElement("div");
      copy.className = "tiktok-profile-copy";
      const heading = document.createElement("h2");
      heading.id = "ttProfileHeading";
      const displayName = document.createElement("span");
      displayName.id = "ttDisplayName";
      const verified = document.createElement("span");
      verified.id = "ttVerified";
      verified.className = "tiktok-verified";
      verified.hidden = true;
      heading.append(displayName, verified);
      const username = document.createElement("p");
      username.id = "ttUsername";
      username.className = "tiktok-profile-username";
      const bio = document.createElement("p");
      bio.id = "ttBio";
      bio.className = "tiktok-profile-bio";
      const link = document.createElement("a");
      link.id = "ttProfileLink";
      link.className = "tiktok-profile-link";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.hidden = true;
      link.textContent = "Offizielles TikTok-Profil öffnen ↗";
      copy.append(heading, username, bio, link);
      card.append(avatar, copy);
      section.append(kicker, card);
      syncSection.before(section);
    }
  }
}

function renderTikTokProfile(profile) {
  const section = byId("ttProfile");
  if (!section) return;
  const hasProfile = Boolean(profile && (profile.display_name || profile.username || profile.bio_description || profile.avatar_url));
  section.hidden = !hasProfile;
  if (!hasProfile) return;
  const avatar = byId("ttAvatar");
  const avatarUrl = safeThumbnailUrl(profile.avatar_url);
  if (avatar) {
    if (avatarUrl) { avatar.src = avatarUrl; avatar.hidden = false; }
    else { avatar.removeAttribute("src"); avatar.hidden = true; }
    avatar.alt = profile.display_name ? `Profilbild von ${profile.display_name}` : "TikTok-Profilbild";
  }
  if (byId("ttDisplayName")) byId("ttDisplayName").textContent = profile.display_name || "TikTok-Name nicht verfügbar";
  if (byId("ttUsername")) byId("ttUsername").textContent = profile.username ? `@${profile.username}` : "TikTok-Nutzername nicht verfügbar";
  if (byId("ttBio")) byId("ttBio").textContent = profile.bio_description || "Keine Profilbeschreibung von TikTok bereitgestellt.";
  const verification = byId("ttVerified");
  if (verification) {
    verification.hidden = profile.is_verified == null;
    verification.textContent = profile.is_verified === true ? "Von TikTok verifiziert" : "Von TikTok nicht verifiziert";
  }
  const link = byId("ttProfileLink");
  const profileUrl = safeProfileUrl(profile.profile_deep_link);
  if (link) {
    link.hidden = !profileUrl;
    if (profileUrl) link.href = profileUrl;
    else link.removeAttribute("href");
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
  if (byId("ttFollowing")) byId("ttFollowing").textContent = formatCount(stats.following_count);
  if (byId("ttLikes")) byId("ttLikes").textContent = formatCount(stats.likes_count);
  if (byId("ttVideos")) byId("ttVideos").textContent = formatCount(stats.video_count);
  if (byId("ttName")) byId("ttName").textContent = (data?.profile?.display_name || data?.profile?.username || (connected ? "TIKTOK CREATOR" : "NOCH NICHT VERBUNDEN.")).toUpperCase();
  if (byId("ttUpdated")) byId("ttUpdated").textContent = data?.last_success_at ? `Letzte Bestätigung: ${formatDate(data.last_success_at)}` : data?.updated_at ? `Verbindung geändert: ${formatDate(data.updated_at)}` : "Noch keine bestätigte Synchronisierung.";
  if (byId("ttScopeNotice")) byId("ttScopeNotice").textContent = `Scopes: ${data?.scopes?.granted_text || "keine"}. Fehlend: ${data?.scopes?.missing?.join(", ") || "keine"}. Unbekannte Zahlen bleiben unbekannt.`;
  if (byId("ttLiveNotice")) byId("ttLiveNotice").textContent = `LIVE-Status: ${data?.live?.status === "not_available" ? "offizieller Nachweis über die Display API nicht verfügbar" : "nicht bestätigt"}.`;
  renderTikTokProfile(verified ? data.profile : null);
  renderTikTokConfirmation(data);
  await loadTikTokContent();
}

document.addEventListener("DOMContentLoaded", async () => {
  const me = await CFS.requireAuth();
  if (!me) return;
  ensureTikTokEnhancements();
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

document.addEventListener("DOMContentLoaded", async () => {
  const me = await CFS.requireAuth();
  if (!me) return;

  const actionError = (error, title = "Provider-Aktion nicht abgeschlossen") => {
    const message = error?.message || "Die Aktion konnte nicht abgeschlossen werden.";
    if (window.CFSCreatorUX?.announce) {
      window.CFSCreatorUX.announce(message, "error", { title });
      return;
    }
    console.error(title, error);
  };

  const twitchIntegrationBadge = document.getElementById("twitchIntegrationBadge");
  const twitchIntegrationStatus = document.getElementById("twitchIntegrationStatus");
  const twitchConnect = document.getElementById("twitchConnect");
  const twitchSync = document.getElementById("twitchSync");
  const twitchDisconnect = document.getElementById("twitchDisconnect");
  const twitchContentPanel = document.getElementById("twitchContentPanel");
  const twitchContentState = document.getElementById("twitchContentState");
  const twitchContentProfile = document.getElementById("twitchContentProfile");
  const twitchContentVideos = document.getElementById("twitchContentVideos");
  const twitchContentClips = document.getElementById("twitchContentClips");
  const youtubeIntegrationBadge = document.getElementById("youtubeIntegrationBadge");
  const youtubeIntegrationStatus = document.getElementById("youtubeIntegrationStatus");
  const youtubeConnect = document.getElementById("youtubeConnect");
  const youtubeSync = document.getElementById("youtubeSync");
  const youtubeDisconnect = document.getElementById("youtubeDisconnect");
  const youtubePublicVisibility = document.getElementById("youtubePublicVisibility");
  const youtubeVisibilityStatus = document.getElementById("youtubeVisibilityStatus");
  const instagramIntegrationBadge = document.getElementById("instagramIntegrationBadge");
  const instagramIntegrationStatus = document.getElementById("instagramIntegrationStatus");
  const instagramConnect = document.getElementById("instagramConnect");
  const instagramSync = document.getElementById("instagramSync");
  const instagramDisconnect = document.getElementById("instagramDisconnect");
  const instagramPublicVisibility = document.getElementById("instagramPublicVisibility");
  const instagramVisibilityStatus = document.getElementById("instagramVisibilityStatus");

  const twitchLink = value => {
    try {
      const url = new URL(String(value || ""));
      if (url.protocol !== "https:" || url.search || url.hash) return "";
      const target = url.hostname + url.pathname;
      if (/^www\.twitch\.tv\/videos\/[0-9]+$/i.test(target)) return url.href;
      if (/^clips\.twitch\.tv\/[A-Za-z0-9_-]+$/i.test(target)) return url.href;
      if (/^www\.twitch\.tv\/[a-z0-9_]{3,25}$/i.test(target)) return url.href;
      return "";
    } catch { return ""; }
  };

  function renderTwitchContentList(root, items, kind) {
    if (!root) return;
    root.replaceChildren();
    const list = Array.isArray(items) ? items : [];
    const valid = list.filter(item => twitchLink(item?.url));
    if (!valid.length) {
      const empty = document.createElement("small");
      empty.textContent = `Keine bestätigten Twitch-${kind} verfügbar.`;
      root.append(empty);
      return;
    }
    for (const item of valid) {
      const link = document.createElement("a");
      link.href = twitchLink(item.url);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = typeof item.title === "string" && item.title.trim() ? item.title : `Twitch-${kind}`;
      const meta = document.createElement("small");
      const views = Number.isSafeInteger(Number(item.view_count)) ? `${item.view_count} Aufrufe` : "Öffentlicher Inhalt";
      meta.textContent = views;
      const wrapper = document.createElement("div");
      wrapper.append(link, meta);
      root.append(wrapper);
    }
  }

  function renderTwitchContent(data) {
    if (!twitchContentPanel || !data?.ok) return;
    twitchContentPanel.hidden = false;
    if (twitchContentState) {
      const liveStatus = data.live?.status === "live" ? "LIVE bestätigt" : data.live?.status === "offline" ? "Offline bestätigt" : "LIVE-Status nicht bestätigt";
      const followerStatus = data.followers?.available && Number.isSafeInteger(Number(data.followers.total))
        ? ` · ${data.followers.total} Follower bestätigt`
        : " · Followerzahl nur mit passender Berechtigung verfügbar";
      twitchContentState.textContent = `${liveStatus}${followerStatus}`;
    }
    if (twitchContentProfile) {
      twitchContentProfile.replaceChildren();
      const name = document.createElement("strong");
      name.textContent = data.channel?.display_name || data.channel?.login || "Twitch-Kanal";
      twitchContentProfile.append(name);
      if (data.channel?.url) {
        const link = document.createElement("a");
        link.href = twitchLink(data.channel.url) || "https://www.twitch.tv/cfs_zockt";
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Kanal öffnen →";
        twitchContentProfile.append(link);
      }
      if (data.live?.game) {
        const game = document.createElement("span");
        game.textContent = `Aktuelles Spiel: ${data.live.game}`;
        twitchContentProfile.append(game);
      }
    }
    renderTwitchContentList(twitchContentVideos, data.videos, "VODs");
    renderTwitchContentList(twitchContentClips, data.clips, "Clips");
  }

  async function loadTwitchContent() {
    try {
      const content = await CFS.json("/api/creator/twitch/content?first=6");
      renderTwitchContent(content);
    } catch (error) {
      if (twitchContentPanel) twitchContentPanel.hidden = true;
      if (error?.status !== 401) console.warn("Twitch content unavailable", error);
    }
  }

  function renderPlatformCapabilities(caps) {
    const grid = document.getElementById("platformCapabilitiesGrid");
    const status = document.getElementById("platformCapabilitiesStatus");
    if (!grid || !status) return;
    grid.replaceChildren();
    if (caps?.integrations?.platforms_status !== "ok" || !Array.isArray(caps.integrations.platforms)) {
      status.textContent = "Plattformstatus derzeit nicht prüfbar. Keine Freigabe bestätigt.";
      return;
    }
    const names = {tiktok:"TikTok",twitch:"Twitch",youtube:"YouTube / Shorts",playstation:"PlayStation",discord:"Discord",obs:"OBS Studio",instagram:"Instagram",facebook:"Facebook",kick:"Kick",custom_rtmp:"Custom RTMP"};
    const liveLabels = {official_access_required:"Offizieller LIVE-Zugang erforderlich",runtime_acceptance_required:"Reale Launcher-Abnahme offen",planned:"Geplant",manual_setup:"Manuelle Einrichtung vorgesehen",not_supported:"Nicht in CFS unterstützt"};
    const publishLabels = {planned:"Geplant · keine Freigabe",not_supported:"Kein Datei-Direktupload in CFS"};
    const connectionLabels = {record_present:"Verbindung gespeichert",not_connected:"Nicht verbunden",not_configured:"Serverquelle nicht konfiguriert",not_implemented:"Noch nicht implementiert"};
    const tokenLabels = {not_expired_unverified:"Gültigkeitsdatum vorhanden, Token nicht geprüft",expired:"Token abgelaufen",expiry_unknown:"Ablauf unbekannt"};
    for (const p of caps.integrations.platforms) {
      if (!p || !Object.hasOwn(names,p.provider)) continue;
      const card = document.createElement("article");
      card.className = "management-summary-card";
      const title = document.createElement("h3");
      title.textContent = names[p.provider];
      card.append(title);
      const add = text => { const line = document.createElement("p"); line.textContent = text; card.append(line); };
      add("Konto: " + (connectionLabels[p.connection] || "Unbekannt"));
      if (p.connection_type) add("Verbindungstyp: " + p.connection_type.replaceAll("_", " "));
      if (Object.hasOwn(tokenLabels,p.token_status)) add(tokenLabels[p.token_status]);
      if (p.sync?.state) add("Synchronisierung: " + p.sync.state.replaceAll("_", " "));
      add("Live: " + (liveLabels[p.live?.status] || "Nicht geprüft"));
      add("Upload: " + (publishLabels[p.publishing?.status] || "Nicht freigegeben"));
      grid.append(card);
    }
    status.textContent = "Status aus gespeicherten Kontodaten; keine Live- oder Publishing-Freigabe bestätigt.";
  }

  try {
    const tt = await CFS.json("/api/creator/tiktok/status");
    const ttDetails = document.getElementById("tiktokIntegrationDetails");
    const betaBlocked = tt?.beta_access?.required === true && tt?.beta_access?.allowed !== true;
    ttStatus.textContent = betaBlocked ? "BETA AUSSTEHEND" : tt?.authorization_required ? "NEUAUTORISIERUNG" : tt.verified ? "BESTÄTIGT" : tt.connected ? "GESPEICHERT" : "OFFLINE";
    ttText.textContent = betaBlocked
      ? (tt?.beta_access?.email_verified === false ? "E-Mail zuerst bestätigen; danach kann der Admin TikTok freigeben." : "TikTok wartet auf deine Beta-Freigabe im Admin Control.")
      : tt.connected
        ? `${tt.profile?.display_name || tt.profile?.username || "TikTok"} · ${tt.verified ? "Provider-Identität bestätigt" : "Provider-Identität noch nicht bestätigt"}`
        : "TikTok ist aktuell nicht verbunden.";
    if (ttDetails) {
      const missing = Array.isArray(tt?.scopes?.missing) && tt.scopes.missing.length ? `Fehlende Scopes: ${tt.scopes.missing.join(", ")}.` : "Alle angeforderten Lese-Scopes vorhanden.";
      const followers = Number.isSafeInteger(Number(tt?.stats?.follower_count)) ? `${Number(tt.stats.follower_count).toLocaleString("de-DE")} Follower bestätigt.` : "Followerzahl unbekannt.";
      const live = tt?.live?.status === "not_available" ? "Offizieller LIVE-Status über die Display API nicht verfügbar." : "LIVE nicht bestätigt.";
      ttDetails.textContent = `${missing} ${followers} ${live}`;
    }
  } catch(error) {
    ttStatus.textContent = "FEHLER";
    ttText.textContent = error.message;
  }


  try {
    const caps = await CFS.json("/api/creator/integration-capabilities");
    renderPlatformCapabilities(caps);
    const oauth = Array.isArray(caps?.integrations?.oauth) ? caps.integrations.oauth : [];
    const twitch = oauth.find(item => item.provider === "twitch");
    if (twitch && twitchIntegrationStatus && !twitchIntegrationStatus.dataset.liveStatus) {
      const cfg = twitch.configuration || {};
      const configured = cfg.client_id && cfg.client_secret && cfg.redirect_uri;
      twitchIntegrationStatus.textContent = `${twitch.oauth_implemented ? "OAuth implementiert" : "OAuth-Grundlage vorbereitet"} · ${configured ? "Server-Konfiguration vorhanden" : "Server-Konfiguration noch offen"} · EventSub-Verträge und Chat-Berechtigung sind vorbereitet; reale Subscriptions und Chat-Ingestion bleiben deaktiviert.`;
    }
    if (obsIntegrationStatus && caps?.integrations?.obs_websocket) {
      obsIntegrationStatus.textContent = "OBS WebSocket ist code-seitig als lokaler Read-only-Leser vorbereitet: Version, Szenen und Quellen. Schreibende Szenen- oder Browser-Source-Änderungen bleiben gesperrt; reale OBS-Abnahme bleibt offen.";
    }
  } catch (_) { renderPlatformCapabilities(null); }

  const twitchRetryButton = document.getElementById("twitchRetry");
  let checkingTwitch = false;
  async function checkTwitchStatus() {
    if (checkingTwitch) return;
    checkingTwitch = true;
    if (twitchRetryButton) { twitchRetryButton.disabled = true; twitchRetryButton.hidden = true; }
    if (twitchIntegrationBadge) twitchIntegrationBadge.textContent = "PRÜFE…";
    if (twitchIntegrationStatus) twitchIntegrationStatus.textContent = "Twitch-Verbindungsstatus wird geprüft.";
    // Bis zur erfolgreichen Auth-Statusprüfung keine Provider-Aktion anbieten.
    for (const button of [twitchConnect, twitchSync, twitchDisconnect]) if (button) button.hidden = true;
    try {
    const tw = await CFS.json("/api/creator/twitch/status");
    const betaBlocked = tw?.beta_access?.required === true && tw?.beta_access?.allowed !== true;
    if (twitchIntegrationStatus) {
      twitchIntegrationStatus.dataset.liveStatus = "1";
      const name = tw.account?.display_name || tw.account?.login || "Twitch";
      twitchIntegrationStatus.textContent = betaBlocked
        ? (tw?.beta_access?.email_verified === false ? "E-Mail zuerst bestätigen; danach kann der cfs_zockt Admin Twitch freigeben." : "Twitch wartet auf deine Beta-Freigabe im Admin Control.")
        : tw.connected
          ? `${name} ist verbunden · ${tw.verified ? "Token validiert" : "Token nicht bestätigt"}. EventSub-Verträge und Chat-Berechtigung sind vorbereitet; reale Subscriptions und Chat-Ingestion bleiben deaktiviert.`
          : (tw.configured ? "Bereit zum Verbinden. Twitch OAuth ist auf dem Server konfiguriert." : "Twitch OAuth-Code ist vorhanden, aber TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET / TWITCH_REDIRECT_URI sind noch nicht vollständig gesetzt.");
    }
    if (twitchIntegrationBadge) twitchIntegrationBadge.textContent = betaBlocked ? "BETA AUSSTEHEND" : tw.connected ? "VERBUNDEN" : (tw.configured ? "BEREIT" : "KONFIG FEHLT");
    if (twitchConnect) twitchConnect.hidden = betaBlocked || tw.connected || !tw.configured;
    if (twitchSync) twitchSync.hidden = betaBlocked || !tw.connected;
    if (twitchDisconnect) twitchDisconnect.hidden = !tw.connected;
    if (tw.verified === true) await loadTwitchContent();
    if (twitchSync) twitchSync.onclick = async () => {
      twitchSync.disabled = true;
      try { await CFS.json("/api/creator/twitch/sync",{method:"POST",body:"{}"}); location.reload(); }
      catch(error){ actionError(error,"Twitch-Synchronisierung fehlgeschlagen"); twitchSync.disabled=false; }
    };
    if (twitchDisconnect) twitchDisconnect.onclick = async () => {
      if(!confirm("Twitch-Verbindung für dein Creator-Konto wirklich trennen?"))return;
      twitchDisconnect.disabled=true;
      try { await CFS.json("/api/creator/twitch/disconnect",{method:"POST",body:"{}"}); location.reload(); }
      catch(error){ actionError(error,"Twitch konnte nicht getrennt werden"); twitchDisconnect.disabled=false; }
    };
    } catch(error) {
      if (twitchIntegrationStatus) twitchIntegrationStatus.textContent = "Twitch-Status derzeit nicht prüfbar. Keine Verbindung wurde geändert. Bitte erneut prüfen.";
      if (twitchIntegrationBadge) twitchIntegrationBadge.textContent = "NICHT ERREICHBAR";
      if (twitchRetryButton) twitchRetryButton.hidden = false;
    } finally {
      checkingTwitch = false;
      if (twitchRetryButton) twitchRetryButton.disabled = false;
    }
  }
  if (twitchRetryButton) twitchRetryButton.addEventListener("click", checkTwitchStatus);
  await checkTwitchStatus();

  async function loadYouTubeVisibility() {
    if (!youtubePublicVisibility || !youtubeVisibilityStatus) return;
    try {
      const visibility = await CFS.json("/api/creator/youtube/visibility");
      youtubePublicVisibility.checked = visibility.youtube_enabled === true;
      youtubeVisibilityStatus.textContent = youtubePublicVisibility.checked ? "Öffentliche YouTube-Anzeige ist aktiviert." : "Privat: öffentliche YouTube-Anzeige ist deaktiviert.";
    } catch (error) {
      youtubePublicVisibility.checked = false;
      youtubePublicVisibility.disabled = true;
      youtubeVisibilityStatus.textContent = error?.message === "PUBLIC_VISIBILITY_SCHEMA_REQUIRED" ? "Öffentliche Sichtbarkeit benötigt Migration 030." : "Sichtbarkeit derzeit nicht prüfbar; privat bleibt aktiv.";
    }
  }

  async function checkYouTubeStatus() {
    if (youtubeIntegrationBadge) youtubeIntegrationBadge.textContent = "PRÜFE…";
    for (const button of [youtubeConnect, youtubeSync, youtubeDisconnect]) if (button) button.hidden = true;
    try {
      const yt = await CFS.json("/api/creator/youtube/status");
      if (youtubeIntegrationStatus) youtubeIntegrationStatus.textContent = yt.connected
        ? `${yt.channel?.title || "YouTube-Kanal"} ist verbunden · ${yt.verified ? "Kanal bestätigt" : "Bestätigung offen"}.`
        : (yt.configured ? "Bereit zum Verbinden. YouTube-OAuth ist serverseitig konfiguriert." : "YouTube-OAuth ist vorhanden, aber Server-Konfiguration oder Migration fehlt.");
      if (youtubeIntegrationBadge) youtubeIntegrationBadge.textContent = yt.connected ? "VERBUNDEN" : (yt.configured ? "BEREIT" : "KONFIG FEHLT");
      if (youtubeConnect) youtubeConnect.hidden = yt.connected || !yt.configured;
      if (youtubeSync) youtubeSync.hidden = !yt.connected;
      if (youtubeDisconnect) youtubeDisconnect.hidden = !yt.connected;
      if (yt.connected) await loadYouTubeVisibility();
      if (youtubeSync) youtubeSync.onclick = async () => {
        youtubeSync.disabled = true;
        try { await CFS.json("/api/creator/youtube/sync", { method: "POST", body: "{}" }); location.reload(); }
        catch (error) { actionError(error, "YouTube-Synchronisierung fehlgeschlagen"); youtubeSync.disabled = false; }
      };
      if (youtubeDisconnect) youtubeDisconnect.onclick = async () => {
        if (!confirm("YouTube-Verbindung für dein Creator-Konto wirklich trennen?")) return;
        youtubeDisconnect.disabled = true;
        try { await CFS.json("/api/creator/youtube/disconnect", { method: "POST", body: "{}" }); location.reload(); }
        catch (error) { actionError(error, "YouTube konnte nicht getrennt werden"); youtubeDisconnect.disabled = false; }
      };
      if (youtubePublicVisibility) youtubePublicVisibility.onchange = async () => {
        const next = youtubePublicVisibility.checked;
        youtubePublicVisibility.disabled = true;
        try {
          const result = await CFS.json("/api/creator/youtube/visibility", { method: "POST", body: JSON.stringify({ youtube_enabled: next }) });
          youtubePublicVisibility.checked = result.youtube_enabled === true;
          youtubeVisibilityStatus.textContent = youtubePublicVisibility.checked ? "Öffentliche YouTube-Anzeige ist aktiviert." : "Privat: öffentliche YouTube-Anzeige ist deaktiviert.";
        } catch (error) {
          youtubePublicVisibility.checked = !next;
          youtubeVisibilityStatus.textContent = "Änderung nicht gespeichert; YouTube bleibt privat.";
          actionError(error, "YouTube-Sichtbarkeit konnte nicht geändert werden");
        } finally { youtubePublicVisibility.disabled = false; }
      };
    } catch (error) {
      if (youtubeIntegrationBadge) youtubeIntegrationBadge.textContent = "NICHT ERREICHBAR";
      if (youtubeIntegrationStatus) youtubeIntegrationStatus.textContent = error?.message === "YOUTUBE_SCHEMA_REQUIRED" ? "YouTube benötigt die geprüfte additive Migration 028/033." : "YouTube-Status derzeit nicht prüfbar; keine Verbindung wurde geändert.";
    }
  }
  await checkYouTubeStatus();

  async function loadInstagramVisibility() {
    if (!instagramPublicVisibility || !instagramVisibilityStatus) return;
    try {
      const visibility = await CFS.json("/api/creator/instagram/visibility");
      instagramPublicVisibility.checked = visibility.instagram_enabled === true;
      instagramVisibilityStatus.textContent = instagramPublicVisibility.checked ? "Öffentliche Instagram-Anzeige ist aktiviert." : "Privat: öffentliche Instagram-Anzeige ist deaktiviert.";
    } catch (error) {
      instagramPublicVisibility.checked = false;
      instagramPublicVisibility.disabled = true;
      instagramVisibilityStatus.textContent = error?.message === "PUBLIC_VISIBILITY_SCHEMA_REQUIRED" ? "Öffentliche Sichtbarkeit benötigt die gesonderte Instagram-Schemafreigabe." : "Sichtbarkeit derzeit nicht prüfbar; privat bleibt aktiv.";
    }
  }

  async function checkInstagramStatus() {
    if (instagramIntegrationBadge) instagramIntegrationBadge.textContent = "PRÜFE…";
    for (const button of [instagramConnect, instagramSync, instagramDisconnect]) if (button) button.hidden = true;
    if (instagramPublicVisibility) instagramPublicVisibility.disabled = true;
    try {
      const ig = await CFS.json("/api/creator/instagram/status");
      const profile = ig.profile?.username || ig.profile?.name;
      if (instagramIntegrationStatus) instagramIntegrationStatus.textContent = ig.connected
        ? `${profile || "Instagram-Profil"} ist verbunden · ${ig.verified ? "Profil bestätigt" : "Profil gespeichert"}.`
        : (ig.configured ? "Bereit zum Verbinden. Instagram Business Login ist serverseitig konfiguriert." : "Instagram Business Login benötigt noch App-Konfiguration oder die gesonderte additive Schemafreigabe.");
      if (instagramIntegrationBadge) instagramIntegrationBadge.textContent = ig.connected ? "VERBUNDEN" : (ig.configured ? "BEREIT" : "KONFIG FEHLT");
      if (instagramConnect) instagramConnect.hidden = ig.connected || !ig.configured;
      if (instagramSync) instagramSync.hidden = !ig.connected;
      if (instagramDisconnect) instagramDisconnect.hidden = !ig.connected;
      if (ig.connected) {
        if (instagramPublicVisibility) instagramPublicVisibility.disabled = false;
        await loadInstagramVisibility();
      }
      if (instagramSync) instagramSync.onclick = async () => {
        instagramSync.disabled = true;
        try { await CFS.json("/api/creator/instagram/sync", { method: "POST", body: "{}" }); location.reload(); }
        catch (error) { actionError(error, "Instagram-Synchronisierung fehlgeschlagen"); instagramSync.disabled = false; }
      };
      if (instagramDisconnect) instagramDisconnect.onclick = async () => {
        if (!confirm("Instagram-Verbindung für dein Creator-Konto wirklich trennen?")) return;
        instagramDisconnect.disabled = true;
        try { await CFS.json("/api/creator/instagram/disconnect", { method: "POST", body: "{}" }); location.reload(); }
        catch (error) { actionError(error, "Instagram konnte nicht getrennt werden"); instagramDisconnect.disabled = false; }
      };
      if (instagramPublicVisibility) instagramPublicVisibility.onchange = async () => {
        const next = instagramPublicVisibility.checked;
        instagramPublicVisibility.disabled = true;
        try {
          const result = await CFS.json("/api/creator/instagram/visibility", { method: "POST", body: JSON.stringify({ instagram_enabled: next }) });
          instagramPublicVisibility.checked = result.instagram_enabled === true;
          instagramVisibilityStatus.textContent = instagramPublicVisibility.checked ? "Öffentliche Instagram-Anzeige ist aktiviert." : "Privat: öffentliche Instagram-Anzeige ist deaktiviert.";
        } catch (error) {
          instagramPublicVisibility.checked = !next;
          instagramVisibilityStatus.textContent = "Änderung nicht gespeichert; Instagram bleibt privat.";
          actionError(error, "Instagram-Sichtbarkeit konnte nicht geändert werden");
        } finally { instagramPublicVisibility.disabled = false; }
      };
    } catch (error) {
      if (instagramIntegrationBadge) instagramIntegrationBadge.textContent = error?.message === "INSTAGRAM_SCHEMA_REQUIRED" ? "SCHEMA OFFEN" : "NICHT ERREICHBAR";
      if (instagramIntegrationStatus) instagramIntegrationStatus.textContent = error?.message === "INSTAGRAM_SCHEMA_REQUIRED" ? "Instagram benötigt die gesonderte additive Migration 036." : "Instagram-Status derzeit nicht prüfbar; keine Verbindung wurde geändert.";
    }
  }
  await checkInstagramStatus();




});

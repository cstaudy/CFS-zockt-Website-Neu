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
  const ttStatus = document.getElementById("ttStatus");
  const ttText = document.getElementById("ttText");
  const obsIntegrationStatus = document.getElementById("obsIntegrationStatus");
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
  const facebookIntegrationBadge = document.getElementById("facebookIntegrationBadge");
  const facebookIntegrationStatus = document.getElementById("facebookIntegrationStatus");
  const facebookConnect = document.getElementById("facebookConnect");
  const facebookSync = document.getElementById("facebookSync");
  const facebookDisconnect = document.getElementById("facebookDisconnect");
  const facebookPublicVisibility = document.getElementById("facebookPublicVisibility");
  const facebookVisibilityStatus = document.getElementById("facebookVisibilityStatus");
  const facebookAnalyticsSummary = document.getElementById("facebookAnalyticsSummary");

  const boundedStatus = url => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    return CFS.json(url, { signal: controller.signal }).finally(() => clearTimeout(timeout));
  };
  // Start independent provider reads together. A slow provider can fail on its
  // own without holding back the other cards or the general capability view.
  const initialStatus = {
    tiktok: boundedStatus("/api/creator/tiktok/status"),
    capabilities: boundedStatus("/api/creator/integration-capabilities"),
    twitch: boundedStatus("/api/creator/twitch/status"),
    youtube: boundedStatus("/api/creator/youtube/status"),
    instagram: boundedStatus("/api/creator/instagram/status"),
    facebook: boundedStatus("/api/creator/facebook/status")
  };
  // Observe each request immediately, including failures, before individual
  // card handlers consume the promises. One provider cannot block another.
  const accountStatuses = Promise.allSettled(
    ["tiktok", "twitch", "youtube", "instagram"].map(async provider =>
      [provider, await initialStatus[provider]])
  );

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
    const connectionLabels = {record_present:"Verbindung gespeichert",not_connected:"Nicht verbunden",not_configured:"Serverquelle nicht konfiguriert",not_implemented:"Noch nicht implementiert"};
    const connectionTypeLabels = {oauth_user:"OAuth-Konto",public_authorized_read:"Öffentlicher Lesezugriff",server_service:"Serverdienst",launcher_device:"Launcher-Gerät",authorized_import:"Autorisierter Import",local_obs:"Lokales OBS"};
    const syncLabels = {not_implemented:"Noch nicht implementiert",not_configured:"Serverkonfiguration fehlt",not_connected:"Konto nicht verbunden",authorization_required:"Erneute Autorisierung erforderlich",connection_saved:"Verbindung gespeichert; noch nicht verifiziert",verified:"Provider-Identität bestätigt",sync_success:"Letzter Abruf erfolgreich",stale:"Letzter Abruf ist veraltet",temporarily_unavailable:"Vorübergehend nicht erreichbar",rate_limited:"Provider begrenzt Abrufe",sync_error:"Letzter Abruf fehlgeschlagen"};
    const syncBadgeLabels = {authorization_required:"Erneute Autorisierung nötig",sync_error:"Synchronisierung fehlgeschlagen",temporarily_unavailable:"Vorübergehend nicht erreichbar",rate_limited:"Abruf begrenzt",stale:"Status veraltet",sync_success:"Abruf erfolgreich",verified:"Identität bestätigt",connection_saved:"Verbindung gespeichert; nicht bestätigt"};
    const tokenLabels = {not_connected:"Kein verbundenes Konto",not_applicable:"Kein OAuth-Token erforderlich",not_expired_unverified:"Ablaufdatum vorhanden; Token nicht extern geprüft",expired:"Token abgelaufen",expiry_unknown:"Token-Ablauf unbekannt"};
    const liveLabels = {official_access_required:"Offizieller LIVE-Zugriff erfordert zusätzliche Freigabe",runtime_acceptance_required:"Praktische Geräteabnahme offen",launcher_acceptance_required:"Launcher-Abnahme offen",public_read_only:"Öffentlicher Lesezugriff",public_presence_read:"Öffentliche Präsenzdaten",read_only_local:"Lokaler Read-only-Zugriff",planned:"Geplant",manual_setup:"Manuelle Einrichtung vorgesehen",not_available:"Über diese API nicht verfügbar",not_supported:"Nicht unterstützt"};
    const publishLabels = {planned:"Geplant; nicht freigegeben",prepare_only:"Nur Vorbereitung; externe Freigabe offen",not_supported:"Nicht unterstützt",manual_setup:"Manuelle Einrichtung erforderlich"};
    const functionLabels = {profile_read:"Profil lesen",channel_read:"Kanal lesen",live_read:"Live-Status lesen",follower_read:"Followerdaten lesen",video_read:"Videos lesen",clip_read:"Clips lesen",stats_read:"Statistiken lesen",cover_refresh:"Vorschaubilder aktualisieren",playlist_read:"Playlists lesen",video_stats_read:"Videostatistiken lesen",authorized_import:"Autorisierter Import",catalog_read:"Katalog lesen",public_server_read:"Öffentliche Serverdaten lesen",presence_count_read:"Online-Präsenz lesen",version_read:"OBS-Version lesen",scenes_read:"Szenen lesen",sources_read:"Quellen lesen",media_read:"Medien lesen",media_metrics_read:"Medienkennzahlen lesen",page_read:"Facebook-Seite lesen",feed_read:"Feed lesen",analytics_read:"Analytics lesen",reels_publish_prepare:"Reels-Veröffentlichung vorbereiten"};
    const formatDate = value => {
      const date = value ? new Date(value) : null;
      return date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("de-DE", {dateStyle:"medium",timeStyle:"short"}).format(date) : "Kein erfolgreicher Abruf gespeichert";
    };
    for (const p of caps.integrations.platforms) {
      if (!p || !Object.hasOwn(names,p.provider)) continue;
      const card = document.createElement("article");
      card.className = "management-summary-card provider-capability-card";
      card.dataset.providerFilterCard = "";
      card.dataset.provider = p.provider;
      const heading = document.createElement("div");
      heading.className = "provider-capability-heading";
      const title = document.createElement("h3");
      title.textContent = names[p.provider];
      const badge = document.createElement("span");
      badge.className = "provider-state-chip";
      badge.textContent = syncBadgeLabels[p.sync?.state] || connectionLabels[p.connection] || "Status unbekannt";
      heading.append(title, badge);
      card.append(heading);
      const details = document.createElement("dl");
      details.className = "provider-capability-metadata";
      const addDetail = (label, value) => {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = label;
        description.textContent = value;
        row.append(term, description);
        details.append(row);
      };
      addDetail("Verbindungstyp", connectionTypeLabels[p.connection_type] || "Nicht angegeben");
      addDetail("Synchronisierung", syncLabels[p.sync?.state] || "Nicht geprüft");
      addDetail("Letzter erfolgreicher Abruf", formatDate(p.sync?.last_success_at));
      const readScope = p.read?.scope_recorded === true ? "Erforderliche Lese-Berechtigungen sind gespeichert" : p.read?.scope_recorded === false ? "Erforderliche Lese-Berechtigungen fehlen" : "Keine Kontoberechtigung dokumentiert";
      addDetail("Lesezugriff", readScope);
      addDetail("Token", tokenLabels[p.token_status] || "Tokenstatus nicht verfügbar");
      addDetail("LIVE", `${liveLabels[p.live?.status] || "Nicht geprüft"}${p.live?.ready === true ? " · freigegeben" : " · nicht freigegeben"}`);
      addDetail("Veröffentlichung", `${publishLabels[p.publishing?.status] || "Nicht freigegeben"}${p.publishing?.ready === true ? " · freigegeben" : " · nicht freigegeben"}`);
      card.append(details);
      const functions = Array.isArray(p.sync?.available_functions) ? p.sync.available_functions.filter(key => functionLabels[key]) : [];
      if (functions.length) {
        const featureNote = document.createElement("p");
        featureNote.className = "provider-capability-note";
        featureNote.textContent = "Im Code vorgesehene Funktionen; Verbindung und externe Freigabe werden separat geprüft.";
        const featureList = document.createElement("ul");
        featureList.className = "provider-capability-functions";
        for (const key of functions) {
          const item = document.createElement("li");
          item.textContent = functionLabels[key];
          featureList.append(item);
        }
        card.append(featureNote, featureList);
      }
      if (p.provider === "discord" && me.admin === true) {
        const check = document.createElement("button");
        check.type = "button"; check.className = "btn ghost"; check.textContent = "Bot-Zugriff prüfen";
        const result = document.createElement("p"); result.setAttribute("role", "status");
        check.addEventListener("click", async () => {
          check.disabled = true;
          try {
            const data = await boundedStatus("/api/admin/discord/bot-status");
            result.textContent = data.state === "verified" ? `${data.guild.name} · Mitglieder ca. ${data.guild.approximate_members ?? "unbekannt"} · Online ca. ${data.guild.approximate_online ?? "unbekannt"}`
              : data.state === "not_configured" ? "Bot-Lesezugriff ist deaktiviert oder nicht konfiguriert." : "Bot-Zugriff nicht bestätigt. Bitte Serverzuordnung und Berechtigung prüfen.";
          } catch { result.textContent = "Bot-Status derzeit nicht prüfbar."; }
          finally { check.disabled = false; }
        });
        card.append(check, result);
      }
      grid.append(card);
    }
    status.textContent = "Status aus gespeicherten Kontodaten; keine Live- oder Publishing-Freigabe bestätigt.";
  }

  async function checkTikTokStatus() {
    try {
      const tt = await initialStatus.tiktok;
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
      if (ttStatus) ttStatus.textContent = error?.message === "TIKTOK_SCHEMA_REQUIRED" ? "SCHEMA OFFEN" : "NICHT ERREICHBAR";
      if (ttText) ttText.textContent = error?.message === "TIKTOK_SCHEMA_REQUIRED" ? "TikTok benötigt die freigegebene additive Schemaänderung." : "TikTok-Status derzeit nicht prüfbar; keine Verbindung wurde geändert.";
    }
  }

  async function checkCapabilitiesStatus() {
    try {
      const caps = await initialStatus.capabilities;
      renderPlatformCapabilities(caps);
      const { integrationAccountSummary } = await import("/assets/js/integration-summary.js");
      const targets = { tiktok: "/pages/tiktok.html", twitch: "#twitchIntegrationCard", youtube: "#youtubeIntegrationCard", instagram: "#instagramIntegrationCard" };
      for (const result of await accountStatuses) {
        if (result.status !== "fulfilled") continue;
        const [provider, data] = result.value;
        const card = document.querySelector(`#platformCapabilitiesGrid [data-provider="${provider}"]`);
        if (!card || !Object.hasOwn(targets, provider)) continue;
        const summary = integrationAccountSummary(provider, data);
        const section = document.createElement("div");
        section.className = "provider-capability-account";
        const info = document.createElement("p");
        info.textContent = summary
          ? `Konto: ${summary.identity || "nicht bestätigt"} · Berechtigungen: ${summary.scopes.join(", ") || "nicht dokumentiert"}${summary.error ? ` · Fehler: ${summary.error}` : ""}`
          : "Kontostatus derzeit nicht prüfbar.";
        section.append(info);
        const action = document.createElement("a");
        action.className = "btn ghost";
        action.href = targets[provider];
        action.textContent = "Verbindung verwalten";
        section.append(action);
        card.append(section);
      }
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
  }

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
    const tw = await (initialStatus.twitch || boundedStatus("/api/creator/twitch/status"));
    initialStatus.twitch = null;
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

  async function setupPublisherPreview() {
    const form = document.getElementById("publisherPreviewForm");
    if (!form) return;
    const media = document.getElementById("publisherMedia"), preview = document.getElementById("publisherPreviewSubmit"), save = document.getElementById("publisherDraftSave"), queue = document.getElementById("publisherQueueSubmit");
    const status = document.getElementById("publisherPreviewStatus"), results = document.getElementById("publisherPreviewResults"), drafts = document.getElementById("publisherDraftList"), queueList = document.getElementById("publisherQueueList");
    let generation = 0, lastRequest = null, lastPreview = null, lastQueueJob = null, busy = false;
    const invalidate = () => { generation++; lastPreview = null; save.disabled = true; results.replaceChildren(); status.textContent = "Einstellungen geändert. Vorschau erneut prüfen."; };
    form.addEventListener("input", invalidate);
    form.addEventListener("input", () => { queue.disabled = true; lastQueueJob = null; });
    try {
      const lists = await Promise.all(["videos", "clips"].map(folder => CFS.json("/api/creator/media/" + folder)));
      const entries = lists.flatMap(list => Array.isArray(list?.media) ? list.media : []);
      media.replaceChildren(new Option("Video auswählen", ""));
      for (const item of entries) if (item?.id && item?.name) media.add(new Option(item.name, item.id));
      media.disabled = entries.length === 0; preview.disabled = entries.length === 0;
      status.textContent = entries.length ? "Wähle ein Video und mindestens ein Zielprofil." : "Noch keine Medien vorhanden. Importiere zuerst ein Video oder einen Clip.";
    } catch { status.textContent = "Mediathek derzeit nicht erreichbar. Keine Vorschau möglich."; return; }
    const names = { tiktok: "TikTok", youtube_shorts: "YouTube Shorts", youtube_video: "YouTube Video", instagram_reels: "Instagram Reels", facebook_reels: "Facebook Reels" };
    const labels = { PUBLISHING_NOT_IMPLEMENTED: "Publishing bleibt deaktiviert", PROVIDER_ACCEPTANCE_REQUIRED: "Plattformabnahme offen", USER_APPROVAL_REQUIRED: "Separate Veröffentlichungsfreigabe erforderlich", RENDERED_VARIANT_VALIDATION_REQUIRED: "Video-Variante noch nicht gerendert/geprüft", OAUTH_CONFIGURATION_REQUIRED: "Entwickler-App-Konfiguration offen", ACCOUNT_CONNECTION_REQUIRED: "Kontoverbindung erforderlich", TOKEN_REVALIDATION_REQUIRED: "Tokenprüfung erforderlich", PUBLISH_SCOPE_REQUIRED: "Publishing-Berechtigung fehlt", TIKTOK_CREATOR_INFO_REQUIRED: "Aktuelle TikTok-Creator-Optionen erforderlich", MEDIA_DURATION_UNVERIFIED: "Videodauer nicht bestätigt" };
    const request = () => ({ media_id: media.value, targets: [...form.querySelectorAll('input[name="publisherTarget"]:checked')].map(el => el.value), title: document.getElementById("publisherTitle").value, description: document.getElementById("publisherDescription").value, captions: document.getElementById("publisherCaptions").checked, brand_style: document.getElementById("publisherBrand").value });
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy) return; invalidate(); const body = request();
      if (!body.targets.length || (body.targets.includes("youtube_shorts") && body.targets.includes("youtube_video"))) { status.textContent = "Wähle mindestens ein Ziel und höchstens ein YouTube-Profil."; return; }
      const ticket = generation; busy = true; preview.disabled = true; status.textContent = "Vorschau wird geprüft…";
      try {
        const data = await CFS.json("/api/creator/publisher/preview", { method: "POST", body: JSON.stringify(body) });
        if (ticket !== generation || data?.mode !== "preview_only" || data.can_publish !== false || data.job_created !== false || !Array.isArray(data.targets)) throw Error("INVALID_PREVIEW");
        lastRequest = body; lastPreview = data; queue.disabled = false; results.replaceChildren();
        for (const target of data.targets) { const card = document.createElement("article"); card.className = "management-summary-card"; const title = document.createElement("h3"); title.textContent = names[target.target] || "Zielprofil"; card.append(title); const format = document.createElement("p"); format.textContent = `${target.format} · ${target.width} × ${target.height} · geplanter MP4-Export`; card.append(format); const list = document.createElement("ul"); for (const blocker of target.blockers || []) { const item = document.createElement("li"); item.textContent = labels[blocker] || "Weitere Prüfung erforderlich"; list.append(item); } card.append(list); results.append(card); }
        save.disabled = false; status.textContent = "Vorschau erstellt. Kein Auftrag gespeichert, kein Video veröffentlicht.";
      } catch { if (ticket === generation) status.textContent = "Vorschau fehlgeschlagen. Keine Veröffentlichung ausgelöst."; }
      finally { busy = false; preview.disabled = false; }
    });
    save.onclick = async () => { if (!lastPreview || !lastRequest) return; save.disabled = true; try { const result = await CFS.json("/api/creator/publisher/drafts", { method: "POST", body: JSON.stringify({ request_id: crypto.randomUUID(), draft: lastRequest }) }); status.textContent = result.created ? "Lokaler Multi-Publisher-Entwurf gespeichert." : "Vorhandener Entwurf wiederverwendet."; await loadDrafts(); } catch (error) { status.textContent = error.message || "Entwurf konnte nicht gespeichert werden."; } finally { save.disabled = false; } };
    async function loadDrafts() { try { const data = await CFS.json("/api/creator/publisher/drafts"); drafts.textContent = data.drafts?.length ? `${data.drafts.length} lokale Entwürfe gespeichert. Veröffentlichungsstatus: deaktiviert.` : "Noch kein lokaler Entwurf gespeichert."; } catch { drafts.textContent = "Lokale Entwürfe derzeit nicht abrufbar."; } }
    queue.onclick = async () => {
      if (!lastPreview || !lastRequest) return;
      queue.disabled = true;
      const schedule = document.getElementById("publisherSchedule").value;
      const targetMetadata = Object.fromEntries(lastRequest.targets.map(target => [target, { caption: document.getElementById("publisherCaption").value, privacy: document.getElementById("publisherPrivacy").value }]));
      try {
        const result = await CFS.json("/api/creator/publisher/jobs", { method: "POST", body: JSON.stringify({ request_id: crypto.randomUUID(), draft: lastRequest, schedule_at: schedule ? new Date(schedule).toISOString() : null, target_metadata: targetMetadata }) });
        lastQueueJob = result.job;
        status.textContent = result.created ? "Vorbereitungsjob eingereiht. Kein externer Upload." : "Vorhandener Vorbereitungsjob wiederverwendet.";
        await loadQueue();
      } catch (error) { status.textContent = error.message || "Vorbereitungsjob konnte nicht eingereiht werden."; }
      finally { queue.disabled = false; }
    };
    async function loadQueue() { try { const data = await CFS.json("/api/creator/publisher/jobs"); const jobs = Array.isArray(data.jobs) ? data.jobs : []; queueList.textContent = jobs.length ? `${jobs.length} lokale Vorbereitungsjobs. Externe Uploads: deaktiviert. Letzter Status: ${jobs[0].status}.` : "Noch kein Vorbereitungsjob eingereiht."; } catch { queueList.textContent = "Lokale Vorbereitungsjobs derzeit nicht abrufbar."; } }
    await loadDrafts();
    await loadQueue();
  }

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
      const yt = await (initialStatus.youtube || boundedStatus("/api/creator/youtube/status"));
      initialStatus.youtube = null;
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
      const ig = await (initialStatus.instagram || boundedStatus("/api/creator/instagram/status"));
      initialStatus.instagram = null;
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

  async function loadFacebookVisibility() {
    if (!facebookPublicVisibility || !facebookVisibilityStatus) return;
    try {
      const visibility = await CFS.json("/api/creator/facebook/visibility");
      facebookPublicVisibility.checked = visibility.facebook_enabled === true;
      facebookVisibilityStatus.textContent = facebookPublicVisibility.checked ? "Öffentliche Facebook-Anzeige ist aktiviert." : "Privat: öffentliche Facebook-Anzeige ist deaktiviert.";
    } catch (error) {
      facebookPublicVisibility.checked = false;
      facebookPublicVisibility.disabled = true;
      facebookVisibilityStatus.textContent = error?.message === "PUBLIC_VISIBILITY_SCHEMA_REQUIRED" ? "Öffentliche Sichtbarkeit benötigt die additive Facebook-Schemafreigabe." : "Sichtbarkeit derzeit nicht prüfbar; privat bleibt aktiv.";
    }
  }

  async function checkFacebookStatus() {
    if (facebookIntegrationBadge) facebookIntegrationBadge.textContent = "PRÜFE…";
    for (const button of [facebookConnect, facebookSync, facebookDisconnect]) if (button) button.hidden = true;
    if (facebookPublicVisibility) facebookPublicVisibility.disabled = true;
    try {
      const fb = await (initialStatus.facebook || boundedStatus("/api/creator/facebook/status"));
      initialStatus.facebook = null;
      const profile = fb.page?.name || fb.page?.username;
      if (facebookIntegrationStatus) facebookIntegrationStatus.textContent = fb.connected
        ? `${profile || "Facebook-Page"} ist verbunden · ${fb.verified ? "Page bestätigt" : "Page gespeichert"}.`
        : (fb.configured ? "Bereit zum Verbinden. Der Facebook-Page-Adapter ist serverseitig konfiguriert." : "Facebook benötigt noch Meta-App-Konfiguration oder die additive Schemafreigabe.");
      if (facebookIntegrationBadge) facebookIntegrationBadge.textContent = fb.connected ? "VERBUNDEN" : (fb.configured ? "BEREIT" : (fb.error === "FACEBOOK_SCHEMA_REQUIRED" ? "SCHEMA OFFEN" : "KONFIG FEHLT"));
      if (facebookConnect) facebookConnect.hidden = fb.connected || !fb.configured;
      if (facebookSync) facebookSync.hidden = !fb.connected;
      if (facebookDisconnect) facebookDisconnect.hidden = !fb.connected;
      if (facebookAnalyticsSummary) {
        const stats = fb.stats || {};
        facebookAnalyticsSummary.textContent = fb.connected
          ? `Follower: ${Number.isSafeInteger(Number(stats.follower_count)) ? stats.follower_count : "nicht freigegeben"} · Posts: ${Number.isSafeInteger(Number(stats.visible_post_count)) ? stats.visible_post_count : "nicht verfügbar"} · Interaktionen: ${Number.isSafeInteger(Number(stats.post_engagements)) ? stats.post_engagements : "nicht freigegeben"} · Reichweite: ${Number.isSafeInteger(Number(stats.reach)) ? stats.reach : "nicht freigegeben"}`
          : "Keine Facebook-Statistik ohne bestätigte Page-Verbindung.";
      }
      if (fb.connected) { if (facebookPublicVisibility) facebookPublicVisibility.disabled = false; await loadFacebookVisibility(); }
      if (facebookSync) facebookSync.onclick = async () => { facebookSync.disabled = true; try { await CFS.json("/api/creator/facebook/sync", { method: "POST", body: "{}" }); location.reload(); } catch (error) { actionError(error, "Facebook-Synchronisierung fehlgeschlagen"); facebookSync.disabled = false; } };
      if (facebookDisconnect) facebookDisconnect.onclick = async () => { if (!confirm("Facebook-Verbindung für dein Creator-Konto wirklich trennen?")) return; facebookDisconnect.disabled = true; try { await CFS.json("/api/creator/facebook/disconnect", { method: "POST", body: "{}" }); location.reload(); } catch (error) { actionError(error, "Facebook konnte nicht getrennt werden"); facebookDisconnect.disabled = false; } };
      if (facebookPublicVisibility) facebookPublicVisibility.onchange = async () => { const next = facebookPublicVisibility.checked; facebookPublicVisibility.disabled = true; try { const result = await CFS.json("/api/creator/facebook/visibility", { method: "POST", body: JSON.stringify({ facebook_enabled: next }) }); facebookPublicVisibility.checked = result.facebook_enabled === true; facebookVisibilityStatus.textContent = facebookPublicVisibility.checked ? "Öffentliche Facebook-Anzeige ist aktiviert." : "Facebook bleibt privat."; } catch (error) { facebookPublicVisibility.checked = !next; facebookVisibilityStatus.textContent = "Änderung nicht gespeichert; Facebook bleibt privat."; actionError(error, "Facebook-Sichtbarkeit konnte nicht geändert werden"); } finally { facebookPublicVisibility.disabled = false; } };
    } catch (error) {
      if (facebookIntegrationBadge) facebookIntegrationBadge.textContent = error?.message === "FACEBOOK_SCHEMA_REQUIRED" ? "SCHEMA OFFEN" : "NICHT ERREICHBAR";
      if (facebookIntegrationStatus) facebookIntegrationStatus.textContent = error?.message === "FACEBOOK_SCHEMA_REQUIRED" ? "Facebook benötigt die gesonderte additive Schemafreigabe." : "Facebook-Status derzeit nicht prüfbar; keine Verbindung wurde geändert.";
      if (facebookAnalyticsSummary) facebookAnalyticsSummary.textContent = "Keine bestätigten Facebook-Statistiken verfügbar.";
    }
  }
  await Promise.allSettled([
    checkTikTokStatus(),
    checkCapabilitiesStatus(),
    checkTwitchStatus(),
    setupPublisherPreview(),
    checkYouTubeStatus(),
    checkInstagramStatus(),
    checkFacebookStatus()
  ]);
});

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
    const betaBlocked = tt?.beta_access?.required === true && tt?.beta_access?.allowed !== true;
    ttStatus.textContent = betaBlocked ? "BETA AUSSTEHEND" : tt.connected ? "VERBUNDEN" : "OFFLINE";
    ttText.textContent = betaBlocked
      ? (tt?.beta_access?.email_verified === false ? "E-Mail zuerst bestätigen; danach kann der Admin TikTok freigeben." : "TikTok wartet auf deine Beta-Freigabe im Admin Control.")
      : tt.connected
        ? `${tt.profile?.display_name || "TikTok"} · Followerzahl wird erst nach verifizierter Synchronisierung angezeigt`
        : "TikTok ist aktuell nicht verbunden.";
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
      twitchIntegrationStatus.textContent = `${twitch.oauth_implemented ? "OAuth implementiert" : "OAuth-Grundlage vorbereitet"} · ${configured ? "Server-Konfiguration vorhanden" : "Server-Konfiguration noch offen"} · EventSub + Chat sind code-seitig implementiert; reale Twitch-Abnahme bleibt offen.`;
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
          ? `${name} ist verbunden · Token validiert${tw.validated_at ? " · " + new Date(tw.validated_at).toLocaleString("de-DE") : ""}. EventSub + Chat sind eingerichtet, sobald alle Twitch-Berechtigungen bestätigt wurden; reale Twitch-Abnahme bleibt offen.`
          : (tw.configured ? "Bereit zum Verbinden. Twitch OAuth ist auf dem Server konfiguriert." : "Twitch OAuth-Code ist vorhanden, aber TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET / TWITCH_REDIRECT_URI sind noch nicht vollständig gesetzt.");
    }
    if (twitchIntegrationBadge) twitchIntegrationBadge.textContent = betaBlocked ? "BETA AUSSTEHEND" : tw.connected ? "VERBUNDEN" : (tw.configured ? "BEREIT" : "KONFIG FEHLT");
    if (twitchConnect) twitchConnect.hidden = betaBlocked || tw.connected || !tw.configured;
    if (twitchSync) twitchSync.hidden = betaBlocked || !tw.connected;
    if (twitchDisconnect) twitchDisconnect.hidden = !tw.connected;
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




});

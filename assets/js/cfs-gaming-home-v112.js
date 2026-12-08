(() => {
  "use strict";

  let latestRecentGames = [];
  let latestLiveSession = null;


  const PLATFORM_LABELS = {
    playstation_5: "PS5",
    playstation_4: "PS4",
    pc: "PC",
    xbox_series: "XBOX SERIES",
    xbox_one: "XBOX ONE",
    switch: "NINTENDO SWITCH",
    twitch: "TWITCH",
    unknown: "PLATTFORM OFFEN"
  };

  const SOURCE_LABELS = {
    launcher_manual: "CFS Launcher",
    stream_capture: "Stream Capture",
    playstation_network: "PlayStation Network",
    twitch_api: "Twitch"
  };

  const compactNumber = value => {
    if (value === null || value === undefined || value === "") return "—";
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return "—";
    if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio.+`;
    if (n >= 10_000) return `${Math.floor(n / 1000).toLocaleString("de-DE")}.000+`;
    if (n >= 1000) return `${(n / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })}k`;
    return Math.floor(n).toLocaleString("de-DE");
  };

  const formatMinutes = minutes => {
    const n = Math.max(0, Math.round(Number(minutes) || 0));
    if (!n) return "0 min";
    if (n < 60) return `${n.toLocaleString("de-DE")} min`;
    const hours = Math.floor(n / 60);
    const rest = n % 60;
    return rest ? `${hours.toLocaleString("de-DE")} h ${rest} min` : `${hours.toLocaleString("de-DE")} h`;
  };

  const formatElapsed = seconds => {
    const minutes = Math.max(0, Math.floor((Number(seconds) || 0) / 60));
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  };

  const formatLastPlayed = value => {
    const date = new Date(String(value || ""));
    if (!Number.isFinite(date.getTime())) return "Zeitpunkt nicht verfügbar";
    return new Intl.DateTimeFormat("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  };

  const platformLabel = value => PLATFORM_LABELS[String(value || "unknown")] || PLATFORM_LABELS.unknown;
  const sourceLabel = value => SOURCE_LABELS[String(value || "")] || "CFS Spielaktivität";


  const initialsForGame = name => {
    const words = String(name || "GAME").trim().split(/\s+/).filter(Boolean);
    return words.slice(0, 3).map(word => word[0]).join("").toUpperCase().slice(0, 3) || "CFS";
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderRecentGameCard(game, index, windowDays) {
    const card = element("article", "gaming-game-card gaming-game-card-data");
    card.dataset.gameSlot = String(index);

    const media = element("div", "gaming-game-card-media");
    const remoteImage = /^https:\/\//i.test(String(game?.image_url || "")) ? String(game.image_url) : "";
    if (remoteImage) {
      const image = document.createElement("img");
      image.src = remoteImage;
      image.alt = `${game.name || "Game"} Cover`;
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      const handleImageError = () => {
        image.removeEventListener("error", handleImageError);
        image.remove();
        media.appendChild(element("span", "gaming-game-placeholder", initialsForGame(game?.name)));
      };
      image.addEventListener("error", handleImageError);
      media.appendChild(image);
    } else {
      media.appendChild(element("span", "gaming-game-placeholder", initialsForGame(game?.name)));
    }
    media.appendChild(element("span", "gaming-game-rank", String(index + 1).padStart(2, "0")));
    media.appendChild(element("span", "gaming-game-status", index === 0 ? "ZULETZT" : `#${index + 1}`));

    const copy = element("div", "gaming-game-card-copy");
    copy.appendChild(element("strong", "gaming-game-title", game?.name || "Unbekanntes Spiel"));

    const facts = element("div", "gaming-game-facts");
    facts.appendChild(element("span", "", platformLabel(game?.platform)));
    const hasMinutes = game?.minutes !== undefined && game?.minutes !== null &&
      Number.isFinite(Number(game.minutes)) && Number(game.minutes) >= 0;
    const hasSessions = game?.sessions !== undefined && game?.sessions !== null &&
      Number.isFinite(Number(game.sessions)) && Number(game.sessions) >= 0;
    if (hasMinutes) {
      const lifetimePlaytime = game?.source === "playstation_network" || game?.playtime_scope === "lifetime";
      facts.appendChild(element("span", "", lifetimePlaytime
        ? `GESAMT · ${formatMinutes(game.minutes)}`
        : `${formatMinutes(game.minutes)} · ${windowDays} TAGE`));
    }
    if (hasSessions) {
      const sessions = Math.max(0, Math.round(Number(game.sessions)));
      const sessionLabel = game?.source === "playstation_network" ? (sessions === 1 ? "Start" : "Starts") : (sessions === 1 ? "Session" : "Sessions");
      facts.appendChild(element("span", "", `${sessions} ${sessionLabel}`));
    }
    copy.appendChild(facts);

    const last = element("p", "gaming-game-last");
    last.append("Zuletzt gespielt: ");
    const time = document.createElement("time");
    if (game?.last_played_at) time.dateTime = String(game.last_played_at);
    time.textContent = formatLastPlayed(game?.last_played_at);
    last.appendChild(time);
    copy.appendChild(last);
    copy.appendChild(element("small", "gaming-game-source", `QUELLE · ${sourceLabel(game?.source)}`));

    card.append(media, copy);
    return card;
  }

  function renderEmptyGameCard(index, title, message) {
    const card = element("article", "gaming-game-card gaming-game-card-empty");
    card.dataset.gameSlot = String(index);
    const media = element("div", "gaming-game-card-media");
    media.appendChild(element("span", "gaming-game-placeholder", "CFS"));
    media.appendChild(element("span", "gaming-game-rank", String(index + 1).padStart(2, "0")));
    const copy = element("div", "gaming-game-card-copy");
    copy.appendChild(element("strong", "gaming-game-title", title));
    copy.appendChild(element("p", "gaming-game-last", message));
    copy.appendChild(element("small", "gaming-game-source", "KEINE DEMO-DATEN"));
    card.append(media, copy);
    return card;
  }

  // R107: four confirmed recent titles; existing additional games are expandable.
  // Never infer play history from marketing cards or insert demonstration titles.
  function r107GameIdentity(game) {
    return String(game?.concept_id || game?.title_id || game?.key || game?.name || "")
      .normalize("NFKC").replace(/[™®©]/g, "").toLocaleLowerCase("de-DE")
      .replace(/[^a-z0-9äöüß]+/gi, " ").replace(/\s+/g, " ").trim();
  }

  function r107SortGames(items) {
    const seen = new Set();
    return (Array.isArray(items) ? items : []).filter(game => game?.name).slice()
      .sort((a,b) => (Date.parse(b.last_played_at)||0)-(Date.parse(a.last_played_at)||0))
      .filter(game => {
        const key=r107GameIdentity(game);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  function renderOtherGame(game, windowDays, playtimeScope) {
    const row=element("article", "r107-other-game");
    const imageUrl=/^https:\/\//i.test(String(game?.image_url || "")) ? String(game.image_url) : "";
    const cover=element("div", "r107-other-cover");
    if(imageUrl){
      const img=document.createElement("img"); img.src=imageUrl; img.alt=""; img.loading="lazy"; img.referrerPolicy="no-referrer";
      img.addEventListener("error", () => {img.remove(); cover.append(element("span", "", initialsForGame(game.name)));}, {once:true});
      cover.append(img);
    } else cover.append(element("span", "", initialsForGame(game.name)));
    const description=element("div", "r107-other-description");
    description.append(element("strong", "", game.name));
    description.append(element("small", "", game.last_played_at && Number.isFinite(Date.parse(game.last_played_at))
      ? `${platformLabel(game.platform)} · Zuletzt ${formatLastPlayed(game.last_played_at)}`
      : `${platformLabel(game.platform)} · Im Katalog (kein Spielzeitpunkt bekannt)`));
    row.append(cover, description);
    if (game.minutes !== undefined && game.minutes !== null &&
        Number.isFinite(Number(game.minutes)) && Number(game.minutes) >= 0)
      row.append(element("span", "r107-other-time", formatMinutes(game.minutes)));
    return row;
  }

  function renderRecentGames(payload) {
    const grid=document.getElementById("recentGamesGrid");
    const meta=document.getElementById("recentGamesMeta");
    const count=document.getElementById("recentGamesCount");
    const more=document.getElementById("r107MoreGames");
    const moreGrid=document.getElementById("r107OtherGamesGrid");
    const moreCount=document.getElementById("r107MoreCount");
    const note=document.getElementById("r107GamesNote");
    if (!grid && !meta) return;

    // recent = chronological provider history; games = other confirmed titles.
    // Some older APIs return three or fewer recent games but provide more in games.
    const confirmed=r107SortGames([...(payload?.recent||[]), ...(payload?.games||[])]);
    const dated=confirmed.filter(game => game.last_played_at && Number.isFinite(Date.parse(game.last_played_at)));
    const recent=dated.slice(0,4);
    const recentKeys=new Set(recent.map(r107GameIdentity));
    const other=confirmed.filter(game => !recentKeys.has(r107GameIdentity(game)));
    const active=payload?.active?.game_name ? payload.active : null;
    const playtimeScope=String(payload?.playtime_scope || "rolling_window");
    const windowDays=Math.max(1,Math.round(Number(payload?.window_days)||14));
    latestRecentGames=recent;
    if(grid){
      grid.replaceChildren();
      if(recent.length) recent.forEach((game,index)=>grid.append(renderRecentGameCard({...game,playtime_scope:playtimeScope},index,windowDays)));
      else grid.append(element("p", "r107-games-empty", "Noch keine bestätigten Spiele. Verbinde PlayStation oder aktiviere die Spielaktivität im CFS Launcher."));
      grid.setAttribute("aria-busy", "false");
    }
    if(more&&moreGrid){
      moreGrid.replaceChildren();
      other.forEach(game=>moreGrid.append(renderOtherGame(game,windowDays,playtimeScope)));
      more.hidden=other.length===0;
      if(!other.length)more.open=false;
      if(moreCount)moreCount.textContent=String(other.length);
    }
    if(count)count.textContent=confirmed.length ? `${confirmed.length} ${confirmed.length===1?"Spiel":"Spiele"} erfasst` : "Keine Spiele erfasst";
    if(meta){
      if(active){meta.textContent=`JETZT AKTIV · ${active.game_name} · ${platformLabel(active.platform)} · ${formatElapsed(active.elapsed_seconds)}`; meta.classList.add("is-active");}
      else if(recent.length){
        const source=payload?.source==="playstation_network"?"PlayStation Network"
          : payload?.source==="launcher_playstation"?"PlayStation / CFS Launcher":"CFS Launcher";
        const freshness=payload?.sync_state==="offline"?" · Launcher offline"
          : payload?.sync_state==="stale"?" · Daten veraltet"
          : payload?.sync_state==="unavailable"?" · Aktualität nicht bestätigt"
          : payload?.stale?" · Daten möglicherweise veraltet":"";
        meta.textContent=`${source} · ${recent.length} zuletzt gespielt${freshness}`;
        meta.classList.remove("is-active");
      } else {meta.textContent="Noch keine bestätigte Spielaktivität";meta.classList.remove("is-active");}
    }
    if(note){note.textContent=payload?.source==="launcher_playstation"
      ? "PlayStation / Launcher: nur gespeicherte Historie, keine bestätigte Live-Aktivität oder Spielzeit."
      : payload?.source==="playstation_network"
        ? "PlayStation: verbundene Titel mit letzter Aktivität. Weitere Spiele erscheinen, soweit von der Schnittstelle geliefert."
        : `CFS Launcher: erfasste Sessions der letzten ${windowDays} Tage. Nicht erkannte Spiele werden nicht erfunden.`;}
  }

  function renderGamesError() {
    const grid=document.getElementById("recentGamesGrid");
    const meta=document.getElementById("recentGamesMeta");
    const more=document.getElementById("r107MoreGames");
    const count=document.getElementById("recentGamesCount");
    if(grid){grid.replaceChildren(element("p", "r107-games-empty", "Spieldaten sind gerade nicht erreichbar. Bitte später erneut versuchen."));grid.setAttribute("aria-busy","false");}
    if(meta){meta.textContent="Spieldaten momentan nicht erreichbar";meta.classList.remove("is-active");}
    if(more){more.hidden=true;more.open=false;}
    if(count)count.textContent="Status offen";
  }
  const normalizeGameTitle = value => String(value || "")
    .replace(/[™®©]/g, "")
    .toLocaleLowerCase("de-DE")
    .replace(/[^a-z0-9äöüß]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const formatLiveDuration = startedAt => {
    const started = new Date(String(startedAt || "")).getTime();
    if (!Number.isFinite(started) || started <= 0) return "—";
    const seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
    return formatElapsed(seconds);
  };

  function liveCoverForGame(gameName) {
    const normalized = normalizeGameTitle(gameName);
    if (!normalized) return "";
    const match = latestRecentGames.find(game => normalizeGameTitle(game?.name) === normalized);
    return /^https:\/\//i.test(String(match?.image_url || "")) ? String(match.image_url) : "";
  }

  function renderLiveSession(payload) {
    latestLiveSession = payload && typeof payload === "object" ? payload : null;
    const session = latestLiveSession || {};
    const liveStatus = session.live === true ? "live" : String(session.status || "unknown");
    const isLive = liveStatus === "live";
    const isOffline = liveStatus === "offline";
    const provider = String(session.provider || "none").toLowerCase();
    const twitchChannel = session?.channels?.twitch || {};
    const tiktokChannel = session?.channels?.tiktok || {};
    const twitchStatus = String(twitchChannel.status || "unknown").toLowerCase();
    const tiktokStatus = String(tiktokChannel.status || "unknown").toLowerCase();
    const isMulti = provider === "multistream" || (twitchStatus === "live" && tiktokStatus === "live");
    const isTwitch = provider === "twitch" || (!isMulti && twitchStatus === "live");
    const isTikTok = provider === "tiktok" || (!isMulti && tiktokStatus === "live");
    const current = session?.current_game?.name ? session.current_game : null;
    const fallback = latestRecentGames[0] || null;
    const displayedGame = current?.name || fallback?.name || "Aktuell kein Game erkannt";
    const platform = current?.platform ? platformLabel(current.platform) : (fallback?.platform ? platformLabel(fallback.platform) : "");
    const lastLiveAt = session.last_live_at || twitchChannel.last_live_at || tiktokChannel.last_live_at || null;

    const badge = document.getElementById("liveStatusBadge");
    const previewBadge = document.getElementById("livePreviewBadge");
    const game = document.getElementById("liveStatusGame");
    const previewGame = document.getElementById("livePreviewGame");
    const statusText = document.getElementById("liveStatusText");
    const meta = document.getElementById("liveStatusMeta");
    const previewViewers = document.getElementById("livePreviewViewers");
    const viewers = document.getElementById("liveViewers");
    const likes = document.getElementById("liveLikes");
    const shares = document.getElementById("liveShares");
    const duration = document.getElementById("liveDuration");
    const previewImage = document.getElementById("livePreviewImage");
    const liveDot = document.querySelector(".gaming-live-title .gaming-live-dot");
    const twitchButton = document.getElementById("twitchChannelButton");
    const tiktokButton = document.getElementById("tiktokChannelButton");

    if (twitchButton && /^https:\/\/www\.twitch\.tv\/[a-z0-9_]{3,25}\/?$/i.test(String(twitchChannel.url || ""))) {
      twitchButton.href = String(twitchChannel.url);
    }
    if (tiktokButton && /^https:\/\/(?:www\.)?tiktok\.com\/@[^/?#]+\/?$/i.test(String(tiktokChannel.url || ""))) {
      tiktokButton.href = String(tiktokChannel.url);
    }

    const renderPlatformState = (key, channel, label) => {
      const indicator = document.getElementById(`${key}LiveIndicator`);
      const detail = document.getElementById(`${key}LastLive`);
      const status = String(channel?.status || "unknown").toLowerCase();
      const live = status === "live";
      const offline = status === "offline";
      if (indicator) {
        indicator.textContent = live ? "LIVE" : (offline ? "OFFLINE" : "STATUS OFFEN");
        indicator.classList.toggle("is-live", live);
        indicator.classList.toggle("is-offline", offline);
        indicator.classList.toggle("is-unknown", !live && !offline);
      }
      if (!detail) return;
      if (live) {
        detail.textContent = key === "twitch"
          ? "Direkt über Twitch erkannt"
          : "Über CFS Launcher / TikTok-LIVE-Signal erkannt";
        return;
      }
      if (channel?.last_live_at) {
        detail.textContent = `Zuletzt live: ${formatLastPlayed(channel.last_live_at)}`;
        return;
      }
      if (key === "tiktok") {
        detail.textContent = channel?.tracking_ready
          ? "CFS TikTok-LIVE-Signal bereit"
          : (channel?.connected ? "TikTok verbunden · LIVE-Signal wird geprüft" : "TikTok noch nicht verbunden");
        return;
      }
      detail.textContent = channel?.connected ? `${label} verbunden · Status wird geprüft` : `${label} noch nicht verbunden`;
    };
    renderPlatformState("twitch", twitchChannel, "Twitch");
    renderPlatformState("tiktok", tiktokChannel, "TikTok");

    const badgeText = isLive ? "LIVE" : (isOffline ? "OFFLINE" : "STATUS OFFEN");
    [badge, previewBadge].forEach(node => {
      if (!node) return;
      node.textContent = badgeText;
      node.classList.toggle("is-live", isLive);
      node.classList.toggle("is-offline", isOffline);
      node.classList.toggle("is-unknown", !isLive && !isOffline);
    });
    if (liveDot) {
      liveDot.classList.toggle("is-offline", isOffline);
      liveDot.classList.toggle("is-unknown", !isLive && !isOffline);
    }
    if (game) game.textContent = isLive && current ? current.name : (isLive ? "LIVE · Game wird gerade erkannt" : displayedGame);
    if (previewGame) {
      const service = isMulti ? "Twitch & TikTok" : (isTwitch ? "Twitch" : (isTikTok ? "TikTok" : "Stream"));
      previewGame.textContent = isLive && current ? current.name : (isLive ? `LIVE auf ${service}` : displayedGame);
    }

    if (statusText) {
      if (isLive) {
        const service = isMulti ? "Twitch und TikTok" : (isTwitch ? "Twitch" : (isTikTok ? "TikTok" : "dem Stream"));
        statusText.textContent = current
          ? `cfs_zockt ist gerade auf ${service} live und spielt ${current.name}${platform && !["TWITCH","TIKTOK"].includes(platform) ? ` auf ${platform}` : ""}.`
          : `cfs_zockt ist gerade auf ${service} live. Das aktuelle Game wird noch abgeglichen.`;
      } else if (isOffline) {
        statusText.textContent = lastLiveAt
          ? `Aktuell offline. Zuletzt live: ${formatLastPlayed(lastLiveAt)}.`
          : (fallback ? `Aktuell offline. Zuletzt gespielt: ${fallback.name}.` : "Aktuell ist keine Live-Session aktiv.");
      } else {
        const tracked = [twitchChannel, tiktokChannel].filter(channel => channel?.connected || channel?.tracking_ready);
        statusText.textContent = tracked.length
          ? "Der LIVE-Status wird pro Plattform geprüft. Solange Twitch oder TikTok kein eindeutiges Signal liefern, zeigt die Website bewusst keinen falschen Offline-Status."
          : "Der LIVE-Status konnte gerade nicht eindeutig bestätigt werden. Die Website zeigt deshalb keinen falschen Offline-Status.";
      }
    }

    if (meta) {
      meta.replaceChildren();
      let providerText = "LIVE-Status · wird geprüft";
      if (isMulti) providerText = "Twitch + TikTok · LIVE erkannt";
      else if (isTwitch) providerText = isLive ? "Twitch LIVE · direkt erkannt" : (isOffline ? "Twitch · direkt offline erkannt" : "Twitch · Status wird geprüft");
      else if (isTikTok) providerText = isLive ? "TikTok LIVE · über CFS erkannt" : (isOffline ? "TikTok · über CFS beendet" : "TikTok · Status wird geprüft");
      else if (isOffline) providerText = "LIVE · beendet";
      const left = element("span", "", providerText);
      const right = element("span", "", isLive
        ? (current ? `${platform || "Game"} · ${formatElapsed(current.elapsed_seconds)}` : "Session aktiv")
        : (lastLiveAt ? `Zuletzt live: ${formatLastPlayed(lastLiveAt)}` : (fallback?.last_played_at ? `Zuletzt aktiv: ${formatLastPlayed(fallback.last_played_at)}` : "Noch kein letzter LIVE-Zeitpunkt gespeichert")));
      meta.append(left, right);
    }

    if (previewViewers) previewViewers.textContent = isLive ? `${compactNumber(session.viewers)} Zuschauer` : (isOffline ? "offline" : "Status offen");
    if (viewers) viewers.textContent = isLive ? compactNumber(session.viewers) : "—";
    const showTikTokMetrics = isLive && (isTikTok || isMulti);
    if (likes) likes.textContent = showTikTokMetrics ? compactNumber(session.likes) : "—";
    if (shares) shares.textContent = showTikTokMetrics ? compactNumber(session.shares) : "—";
    if (duration) duration.textContent = isLive ? formatLiveDuration(session.started_at) : "—";

    if (previewImage) {
      const remoteCover = current ? liveCoverForGame(current.name) : "";
      const fallbackCover = /^https:\/\//i.test(String(fallback?.image_url || "")) ? String(fallback.image_url) : "";
      const nextSrc = remoteCover || (isLive ? fallbackCover : "");
      if (nextSrc) {
        if (previewImage.getAttribute("src") !== nextSrc) previewImage.src = nextSrc;
        previewImage.alt = `${current?.name || fallback?.name || "Aktuelles Game"} Cover`;
        previewImage.hidden = false;
      } else {
        previewImage.hidden = true;
        previewImage.removeAttribute("src");
        previewImage.alt = "";
      }
    }
  }

  function applyCommunityStats(data) {
    const tiktok = document.getElementById("statTikTok");
    const discord = document.getElementById("statDiscord");
    const discordOnline = document.getElementById("statDiscordOnline");
    const gameTime = document.getElementById("statGameTime");
    const latestGame = document.getElementById("statLatestGame");
    const gameTimeLabel = document.getElementById("statGameTimeLabel");
    const latestGameLabel = document.getElementById("statLatestGameLabel");
    const footerTikTok = document.getElementById("footerTikTokFollowers");
    const footerDiscord = document.getElementById("footerDiscordMembers");
    const footerRecentGames = document.getElementById("footerRecentGames");

    const tiktokFollowers = data?.tiktok?.available ? compactNumber(data.tiktok.followers) : "—";
    const discordMembers = data?.discord?.available ? compactNumber(data.discord.members) : "—";
    const discordOnlineMembers = data?.discord?.available && Number.isFinite(Number(data.discord.online))
      ? `${compactNumber(data.discord.online)} online`
      : "— online";
    if (tiktok) tiktok.textContent = tiktokFollowers;
    if (discord) discord.textContent = discordMembers;
    if (discordOnline) discordOnline.textContent = discordOnlineMembers;
    if (footerTikTok) footerTikTok.textContent = tiktokFollowers;
    if (footerDiscord) footerDiscord.textContent = discordMembers;

    const games = Array.isArray(data?.recent_games?.games) ? data.recent_games.games : [];
    const recent = r107SortGames([...(Array.isArray(data?.recent_games?.recent) ? data.recent_games.recent : []), ...games]).slice(0, 4);
    latestRecentGames = recent;
    const visibleRecentGames = recent.length;
    if (footerRecentGames) footerRecentGames.textContent = visibleRecentGames ? String(visibleRecentGames) : "—";
    const minutes = recent.reduce((sum, game) => sum + Math.max(0, Number(game?.minutes) || 0), 0);
    const playStation = data?.recent_games?.source === "playstation_network";
    if (gameTime) gameTime.textContent = recent.length ? formatMinutes(minutes) : "—";
    if (latestGame) latestGame.textContent = data?.recent_games?.active?.game_name || recent[0]?.name || "—";
    if (gameTimeLabel) gameTimeLabel.textContent = playStation ? "Gesamtspielzeit · letzte 4" : "Spielzeit · letzte 4";
    if (latestGameLabel) latestGameLabel.textContent = data?.recent_games?.active?.game_name ? "gerade aktiv" : "zuletzt gespielt";

    renderRecentGames(data?.recent_games || {});
    if (latestLiveSession) renderLiveSession(latestLiveSession);
  }

  function renderCommunityError() {
    const discordOnline = document.getElementById("statDiscordOnline");
    const latestGame = document.getElementById("statLatestGame");
    const footerTikTok = document.getElementById("footerTikTokFollowers");
    const footerDiscord = document.getElementById("footerDiscordMembers");
    const footerRecentGames = document.getElementById("footerRecentGames");
    if (footerTikTok) footerTikTok.textContent = "—";
    if (footerDiscord) footerDiscord.textContent = "—";
    if (discordOnline) discordOnline.textContent = "— online";
    if (footerRecentGames) footerRecentGames.textContent = "—";
    if (latestGame) latestGame.textContent = "—";
    renderGamesError();
    if (!latestLiveSession) renderLiveSession({ live:false, status:"unknown" });
  }

  async function loadLiveSession() {
    try {
      const response = await fetch("/api/public/live-session", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      renderLiveSession(await response.json());
    } catch {
      renderLiveSession({ live:false, status:"unknown" });
    }
  }

  async function loadCommunityStats() {
    try {
      const response = await fetch("/api/public/community-stats", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      applyCommunityStats(await response.json());
    } catch {
      renderCommunityError();
    }
  }

  function adaptCreatorState(state) {
    const current = state?.game?.current || null;
    return {
      liveSession:{
        ok:state?.ok === true,
        live:state?.live?.active === true,
        status:state?.live?.status || "unknown",
        live_source:state?.live?.source || "none",
        provider:state?.live?.provider || "none",
        title:state?.live?.title || "",
        profile_name:state?.creator?.name || "cfs_zockt",
        profile_url:state?.creator?.profile_url || "",
        channels:state?.creator?.channels || {},
        viewers:state?.live?.viewers != null && Number.isFinite(Number(state.live.viewers)) ? Number(state.live.viewers) : null,
        likes:state?.live?.likes != null && Number.isFinite(Number(state.live.likes)) ? Number(state.live.likes) : null,
        shares:state?.live?.shares != null && Number.isFinite(Number(state.live.shares)) ? Number(state.live.shares) : null,
        followers_gained:state?.live?.followers_gained != null && Number.isFinite(Number(state.live.followers_gained)) ? Number(state.live.followers_gained) : null,
        started_at:state?.live?.started_at || null,
        updated_at:state?.live?.updated_at || null,
        last_live_at:state?.live?.last_live_at || null,
        last_live_started_at:state?.live?.last_live_started_at || null,
        last_live_provider:state?.live?.last_live_provider || "",
        signal:state?.live?.signal || {},
        current_game:current ? {
          name:current.name || "",
          platform:current.platform || "unknown",
          source:current.source || "",
          started_at:current.started_at || null,
          elapsed_seconds:Number(current.elapsed_seconds || 0)
        } : null
      },
      community:{
        ok:state?.ok === true,
        generated_at:state?.generated_at || null,
        refresh_seconds:Number(state?.refresh_seconds || 0),
        tiktok:state?.social?.tiktok || { available:false, followers:null },
        discord:state?.social?.discord || { available:false, members:null, online:null },
        recent_games:{
          available:Array.isArray(state?.game?.recent) && state.game.recent.length > 0,
          source:state?.game?.source || "",
          playtime_scope:state?.game?.playtime_scope || "",
          window_days:state?.game?.window_days ?? null,
          updated_at:state?.game?.updated_at || null,
          active:current ? {
            game_name:current.name || "",
            platform:current.platform || "unknown",
            source:current.source || "",
            started_at:current.started_at || null,
            elapsed_seconds:Number(current.elapsed_seconds || 0)
          } : null,
          recent:Array.isArray(state?.game?.recent) ? state.game.recent : [],
          games:Array.isArray(state?.game?.games) ? state.game.games : []
        }
      }
    };
  }

  function applyPublicGames(data) {
    if (!data || data.ok !== true) { renderGamesError(); return; }
    renderRecentGames(data);
    const dated = r107SortGames([...(data.recent || []), ...(data.games || [])])
      .filter(game => game.last_played_at && Number.isFinite(Date.parse(game.last_played_at)));
    const latestGame = document.getElementById("statLatestGame");
    const latestGameLabel = document.getElementById("statLatestGameLabel");
    const gameTime = document.getElementById("statGameTime");
    const gameTimeLabel = document.getElementById("statGameTimeLabel");
    const footerRecentGames = document.getElementById("footerRecentGames");
    if (gameTime) gameTime.textContent = "—";
    if (gameTimeLabel) gameTimeLabel.textContent = "Spielzeit nicht erfasst";
    if (latestGame) latestGame.textContent = dated[0]?.name || "—";
    if (latestGameLabel) latestGameLabel.textContent = dated.length ? "zuletzt gespielt" : "noch keine Aktivität";
    if (footerRecentGames) footerRecentGames.textContent = dated.length ? String(Math.min(dated.length, 4)) : "—";
    if (latestLiveSession) renderLiveSession(latestLiveSession);
  }

  async function loadPublicGames() {
    try {
      const response = await fetch("/api/public/games", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      applyPublicGames(await response.json());
    } catch {
      renderGamesError();
    }
  }

  async function loadCreatorState() {
    try {
      const response = await fetch("/api/public/creator-state", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const adapted = adaptCreatorState(await response.json());
      applyCommunityStats(adapted.community);
      renderLiveSession(adapted.liveSession);
    } catch {
      await Promise.allSettled([loadCommunityStats(), loadLiveSession()]);
    }
  }

  function initSectionNavigation() {
    const links = [...document.querySelectorAll(".gaming-nav a[href^='#']")];
    const sections = links
      .map(link => ({ link, section: document.querySelector(link.getAttribute("href")) }))
      .filter(item => item.section);
    if (!sections.length || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      links.forEach(link => link.classList.remove("active"));
      const current = sections.find(item => item.section === visible.target);
      current?.link.classList.add("active");
    }, { rootMargin: "-25% 0px -60% 0px", threshold: [0.05, 0.2, 0.5] });

    sections.forEach(item => observer.observe(item.section));
  }

  async function refreshPublicData() {
    await loadCreatorState();
    await loadPublicGames();
  }

  function init() {
    refreshPublicData();
    window.setInterval(refreshPublicData, 15000);
    initSectionNavigation();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();

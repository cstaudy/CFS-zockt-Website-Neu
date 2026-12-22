(() => {
  "use strict";

  const PROVIDER_NAMES = Object.freeze({ twitch: "Twitch", tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram" });
  const MAX_ITEMS = 24;
  const text = (value, limit = 240) => typeof value === "string" ? value.trim().slice(0, limit) : "";

  function safeExternalUrl(provider, value) {
    try {
      const url = new URL(String(value || ""));
      if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return "";
      const host = url.hostname.toLowerCase();
      const path = url.pathname;
      if (provider === "tiktok" && !url.search && (host === "www.tiktok.com" || host === "tiktok.com") && /^\/@[A-Za-z0-9._-]{1,64}\/video\/[0-9]{1,64}\/?$/.test(path)) return url.href;
      if (provider === "twitch" && !url.search && host === "www.twitch.tv" && (/^\/videos\/[0-9]{1,32}\/?$/.test(path) || /^\/[A-Za-z0-9_]{3,25}\/clip\/[A-Za-z0-9_-]{3,120}\/?$/.test(path))) return url.href;
      if (provider === "twitch" && !url.search && host === "clips.twitch.tv" && /^\/[A-Za-z0-9_-]{3,120}\/?$/.test(path)) return url.href;
      if (provider === "youtube" && ["youtube.com", "www.youtube.com"].includes(host)) {
        const isWatch = /^\/watch$/.test(path) && Array.from(url.searchParams.keys()).length === 1 && url.searchParams.has("v") && /^[A-Za-z0-9_-]{6,64}$/.test(url.searchParams.get("v") || "");
        const isPathVideo = !url.search && /^\/(?:shorts|live)\/[A-Za-z0-9_-]{6,64}\/?$/.test(path);
        if (isWatch || isPathVideo) {
          const id = isWatch ? url.searchParams.get("v") : path.split("/").filter(Boolean).at(-1);
          return "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
        }
      }
      if (provider === "youtube" && !url.search && host === "youtu.be" && /^\/[A-Za-z0-9_-]{6,64}\/?$/.test(path)) return "https://www.youtube.com/watch?v=" + encodeURIComponent(path.split("/").filter(Boolean)[0]);
      if (provider === "instagram" && !url.search && ["www.instagram.com", "instagram.com"].includes(host) && /^\/(?:p|reel|tv)\/[A-Za-z0-9_-]{3,128}\/?$/.test(path)) return url.origin + path;
      if (provider === "discord" && !url.search && (host === "discord.gg" || host === "www.discord.gg") && /^\/[A-Za-z0-9-]{2,128}\/?$/.test(path)) return url.origin + path;
      if (provider === "discord" && !url.search && host === "discord.com" && /^\/invite\/[A-Za-z0-9-]{2,128}\/?$/.test(path)) return url.origin + path;
    } catch { /* Invalid and untrusted provider URLs are omitted. */ }
    return "";
  }

  function safeEmbedParent(value) {
    const host = String(value || "").trim().toLowerCase().replace(/\.$/, "");
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") return host;
    if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*cfs-zockt\.de$/.test(host)) return host;
    if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+onrender\.com$/.test(host)) return host;
    return "";
  }

  function buildSocialPlayerUrl(provider, value, parentHost = "") {
    const url = safeExternalUrl(provider, value);
    if (!url) return "";
    if (provider === "tiktok") {
      const match = new URL(url).pathname.match(/\/video\/([0-9]{1,64})\/?$/);
      return match ? `https://www.tiktok.com/player/v1/${match[1]}` : "";
    }
    if (provider !== "twitch") return "";
    const parent = safeEmbedParent(parentHost);
    if (!parent) return "";
    const parsed = new URL(url);
    const video = parsed.pathname.match(/^\/videos\/([0-9]{1,32})\/?$/);
    if (video) {
      const player = new URL("https://player.twitch.tv/");
      player.searchParams.set("video", `v${video[1]}`);
      player.searchParams.set("parent", parent);
      player.searchParams.set("autoplay", "false");
      return player.href;
    }
    const clip = parsed.hostname === "clips.twitch.tv"
      ? parsed.pathname.match(/^\/([A-Za-z0-9_-]{3,120})\/?$/)
      : parsed.pathname.match(/^\/[A-Za-z0-9_]{3,25}\/clip\/([A-Za-z0-9_-]{3,120})\/?$/);
    if (!clip) return "";
    const player = new URL("https://clips.twitch.tv/embed");
    player.searchParams.set("clip", clip[1]);
    player.searchParams.set("parent", parent);
    player.searchParams.set("autoplay", "false");
    return player.href;
  }

  function buildTwitchLivePlayerUrl(parentHost = "") {
    const parent = safeEmbedParent(parentHost);
    if (!parent) return "";
    const player = new URL("https://player.twitch.tv/");
    player.searchParams.set("channel", "cfs_zockt");
    player.searchParams.set("parent", parent);
    player.searchParams.set("autoplay", "false");
    return player.href;
  }

  function buildTwitchChatUrl(parentHost = "") {
    const parent = safeEmbedParent(parentHost);
    if (!parent) return "";
    const chat = new URL("https://www.twitch.tv/embed/cfs_zockt/chat");
    chat.searchParams.set("parent", parent);
    chat.searchParams.set("darkpopout", "");
    return chat.href;
  }

  function safeInstagramProfile(value) {
    try {
      const url = new URL(String(value || ""));
      if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash || !["www.instagram.com", "instagram.com"].includes(url.hostname.toLowerCase())) return "";
      return /^\/[A-Za-z0-9._]{1,30}\/?$/.test(url.pathname) ? url.origin + url.pathname : "";
    } catch { return ""; }
  }

  function safeImageUrl(provider, value) {
    try {
      const url = new URL(String(value || ""));
      if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return "";
      const host = url.hostname.toLowerCase();
      const allowed = {
        tiktok: [".tiktokcdn.com", ".tiktokcdn-us.com", ".tiktokcdn-eu.com", ".tiktokcdn-asia.com"],
        twitch: [".jtvnw.net", ".twitch.tv", ".twitchcdn.net"],
        youtube: [".ytimg.com", ".ggpht.com"],
        instagram: [".cdninstagram.com", ".fbcdn.net", ".instagram.com"]
      }[provider] || [];
      return allowed.some(suffix => host.endsWith(suffix) && host.length > suffix.length) ? url.href : "";
    } catch { return ""; }
  }

  function asList(value) { return Array.isArray(value) ? value.slice(0, MAX_ITEMS) : []; }

  function normalizeSocialPayloads(payloads = {}) {
    const items = [];
    const push = (provider, source, kind, urlValue, titleValue, dateValue, imageValue, descriptionValue = "") => {
      const url = safeExternalUrl(provider, urlValue);
      if (!url) return;
      const published = dateValue && Number.isFinite(Date.parse(dateValue)) ? new Date(dateValue).toISOString() : null;
      const id = typeof source?.id === "string" && /^[0-9]{1,64}$/.test(source.id) ? source.id : "";
      items.push({
        provider,
        id,
        kind,
        url,
        title: text(titleValue, 180) || PROVIDER_NAMES[provider],
        description: text(descriptionValue, 300),
        published_at: published,
        thumbnail_url: safeImageUrl(provider, imageValue)
      });
    };

    const tiktok = payloads.tiktok;
    if (tiktok?.public === true && tiktok?.ok === true) {
      for (const item of asList(tiktok.videos)) push("tiktok", item, "Video", item?.url, item?.title || item?.description, item?.published_at, item?.thumbnail_url, item?.description);
    }
    const twitch = payloads.twitchMedia;
    if (twitch?.available === true) {
      for (const item of asList(twitch.videos)) push("twitch", item, "VOD", item?.url, item?.title, item?.published_at || item?.created_at, item?.thumbnail_url);
      for (const item of asList(twitch.highlights)) push("twitch", item, "Highlight", item?.url, item?.title, item?.published_at || item?.created_at, item?.thumbnail_url);
      for (const item of asList(twitch.clips)) push("twitch", item, "Clip", item?.url, item?.title, item?.created_at, item?.thumbnail_url);
    }
    const youtube = payloads.youtube;
    if (youtube?.available === true) {
      for (const item of asList(youtube.videos)) push("youtube", item, item?.live_status === "live" ? "LIVE" : "Video", item?.url, item?.title, item?.published_at, item?.thumbnail_url, item?.description);
    }
    const instagram = payloads.instagram;
    if (instagram?.public === true && instagram?.available === true) {
      for (const item of asList(instagram.media)) push("instagram", item, item?.media_product_type === "REELS" ? "Reel" : "Beitrag", item?.permalink, item?.caption, item?.timestamp, item?.thumbnail_url || item?.media_url);
    }

    return items.sort((a, b) => (Date.parse(b.published_at || "") || 0) - (Date.parse(a.published_at || "") || 0)).slice(0, MAX_ITEMS);
  }

  function friendlyProviderState(provider, payload, live = null) {
    if (provider === "instagram") return { label: "Profil verfügbar", state: "available", detail: "Öffentliches cfs_zockt-Profil · keine API-Verbindung nötig." };
    if (provider === "twitch" && live) {
      if (live.status === "live" && live.live === true) return { label: "LIVE", state: "available", detail: text(live.title, 120) || "Kanal ist live." };
      if (live.status === "offline" && live.live === false) return { label: "Offline", state: "available", detail: "Der offizielle Twitch-Status meldet derzeit offline." };
      return { label: "Unbekannt", state: "warning", detail: "Der Live-Status ist derzeit nicht bestätigt." };
    }
    if (provider === "discord" && payload?.available !== true && payload?.discord?.invite_source === "configured_public_invite" && safeExternalUrl("discord", payload?.discord?.invite_url)) {
      return { label: "Einladungslink", state: "warning", detail: "Community beitreten · Serverstatistik derzeit nicht bestätigt." };
    }
    const isAvailable = provider === "tiktok" ? payload?.public === true && payload?.ok === true
      : provider === "instagram" ? payload?.public === true && payload?.available === true
      : provider === "discord" ? payload?.available === true && payload?.discord?.available === true
      : payload?.available === true;
    if (isAvailable) {
      let detail = text(payload?.message, 180);
      if (provider === "discord") {
        const online = payload?.discord?.online == null || payload.discord.online === "" ? NaN : Number(payload.discord.online);
        const count = Number.isSafeInteger(online) && online >= 0 ? online.toLocaleString("de-DE") + " online" : "";
        detail = [text(payload?.discord?.name, 100), count].filter(Boolean).join(" · ") || detail;
      } else if (provider === "youtube") {
        detail = text(payload?.channel?.title, 120) || detail;
      } else if (provider === "instagram") {
        detail = text(payload?.profile?.username, 80) || detail;
      } else if (provider === "tiktok") {
        detail = text(payload?.profile?.display_name, 80) || text(payload?.profile?.username, 80) || detail;
      }
      return { label: payload?.stale === true ? "Zuletzt bestätigt" : "Verfügbar", state: payload?.stale === true ? "warning" : "available", detail };
    }
    const status = String(payload?.provider_status || payload?.state || "").toLowerCase();
    if (status.includes("privat")) return { label: "Privat", state: "warning", detail: "Der Kontoinhaber hat die öffentliche Anzeige nicht freigegeben." };
    if (status.includes("nicht konfiguriert") || status.includes("not_configured")) return { label: "Nicht verbunden", state: "warning", detail: "Für diese Plattform liegen noch keine öffentlichen Daten vor." };
    return { label: "Nicht verfügbar", state: "warning", detail: "Öffentliche Daten sind derzeit nicht bestätigt." };
  }

  function normalizeSocialStatuses(payloads = {}) {
    return {
      twitch: friendlyProviderState("twitch", payloads.twitchMedia, payloads.twitchLive),
      tiktok: friendlyProviderState("tiktok", payloads.tiktok),
      youtube: friendlyProviderState("youtube", payloads.youtube),
      instagram: friendlyProviderState("instagram", payloads.instagram),
      discord: friendlyProviderState("discord", payloads.discord)
    };
  }

  const api = Object.freeze({ safeExternalUrl, safeInstagramProfile, safeImageUrl, buildSocialPlayerUrl, buildTwitchLivePlayerUrl, buildTwitchChatUrl, normalizeSocialPayloads, normalizeSocialStatuses });
  if (typeof globalThis !== "undefined") globalThis.CFSSocialDashboard = api;
  if (typeof document !== "undefined") {
    const by = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    const setState = (provider, state) => {
      const badge = by(`[data-provider-status="${provider}"]`);
      const detail = by(`[data-provider-detail="${provider}"]`);
      if (badge) { badge.textContent = state.label; badge.dataset.state = state.state; }
      if (detail && state.detail) detail.textContent = state.detail;
    };
    const safeText = value => text(value, 300);
    const make = (name, className, value) => { const element = document.createElement(name); if (className) element.className = className; if (value) element.textContent = value; return element; };
    let currentItems = [];
    let loadThumbnails = false;
    const frame = (src, title, className = "social-player-frame") => {
      const iframe = document.createElement("iframe");
      iframe.className = className;
      iframe.src = src;
      iframe.title = title;
      iframe.loading = "lazy";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      return iframe;
    };
    const toggleFrame = (container, button, url, title, className) => {
      if (!container || !button || !url) return;
      const existing = container.querySelector("iframe");
      if (existing) {
        existing.remove();
        button.textContent = button.dataset.openLabel || "Player laden";
        button.setAttribute("aria-expanded", "false");
        return;
      }
      container.replaceChildren(frame(url, title, className));
      button.dataset.openLabel ||= button.textContent;
      button.textContent = "Player schließen";
      button.setAttribute("aria-expanded", "true");
    };
    const liveStatus = by("[data-twitch-live-status]");
    const liveDetail = by("[data-twitch-live-detail]");
    const livePlayer = by("[data-twitch-live-player]");
    const liveChat = by("[data-twitch-live-chat]");
    const livePlayerButton = by("[data-twitch-live-load]");
    const liveChatButton = by("[data-twitch-chat-load]");
    const renderLive = data => {
      const confirmedLive = data?.status === "live" && data?.live === true;
      const confirmedOffline = data?.status === "offline" && data?.live === false;
      if (liveStatus) liveStatus.textContent = confirmedLive ? "LIVE · bestätigt" : confirmedOffline ? "Offline · bestätigt" : "Status unbekannt";
      if (liveDetail) {
        const parts = [text(data?.title, confirmedLive ? "Kanal ist live." : confirmedOffline ? "Der Kanal ist derzeit offline." : "Der Live-Status konnte nicht bestätigt werden.")];
        if (confirmedLive && data?.game) parts.push(text(data.game, 80));
        if (confirmedLive && Number.isSafeInteger(data?.viewer_count) && data.viewer_count >= 0) parts.push(data.viewer_count.toLocaleString("de-DE") + " Zuschauer");
        liveDetail.textContent = parts.join(" · ");
      }
      if (livePlayerButton) livePlayerButton.hidden = !confirmedLive;
      if (!confirmedLive) {
        livePlayer?.replaceChildren();
        liveChat?.replaceChildren();
        if (liveChatButton) liveChatButton.hidden = true;
        if (livePlayerButton) livePlayerButton.setAttribute("aria-expanded", "false");
      }
    };
    if (livePlayerButton) livePlayerButton.addEventListener("click", () => {
      const src = buildTwitchLivePlayerUrl(globalThis.location?.hostname);
      toggleFrame(livePlayer, livePlayerButton, src, "Twitch-Livestream von cfs_zockt");
      const loaded = Boolean(livePlayer?.querySelector("iframe"));
      if (liveChatButton) liveChatButton.hidden = !loaded;
      if (!loaded) liveChat?.replaceChildren();
    });
    if (liveChatButton) liveChatButton.addEventListener("click", () => {
      const src = buildTwitchChatUrl(globalThis.location?.hostname);
      toggleFrame(liveChat, liveChatButton, src, "Twitch-Chat von cfs_zockt", "social-player-frame social-chat-frame");
    });

    const renderItems = items => {
      currentItems = items;
      const root = by("[data-social-feed]");
      if (!root) return;
      root.replaceChildren();
      if (!items.length) { root.append(make("p", "social-empty", "Noch keine bestätigten öffentlichen Inhalte verfügbar.")); return; }
      for (const item of items) {
        const article = make("article", "social-item");
        article.dataset.provider = item.provider;
        const link = make("a", "social-item-link");
        link.href = item.url; link.target = "_blank"; link.rel = "noopener noreferrer";
        const media = make("div", "social-item-media", item.provider === "instagram" ? "Instagram-Beitrag" : item.kind);
        if (item.thumbnail_url && loadThumbnails) {
          const image = make("img", "", "");
          image.src = item.thumbnail_url;
          image.alt = item.title ? `Vorschaubild: ${safeText(item.title)}` : "Beitragsvorschaubild";
          image.loading = "lazy"; image.decoding = "async";
          image.addEventListener("error", () => { image.remove(); });
          media.replaceChildren(image);
        }
        const body = make("div", "social-item-body");
        body.append(make("span", "social-item-provider", PROVIDER_NAMES[item.provider]));
        body.append(make("strong", "social-item-title", item.title));
        if (item.description) body.append(make("span", "social-item-date", item.description));
        const date = item.published_at ? new Date(item.published_at).toLocaleDateString("de-DE") : "Datum nicht verfügbar";
        body.append(make("time", "social-item-date", date));
        link.append(media, body); article.append(link);
        const playerUrl = buildSocialPlayerUrl(item.provider, item.url, globalThis.location?.hostname);
        if (playerUrl) {
          const controls = make("div", "social-item-actions");
          const button = make("button", "social-button social-player-toggle", "Hier abspielen");
          button.type = "button"; button.setAttribute("aria-expanded", "false"); button.setAttribute("aria-label", `${PROVIDER_NAMES[item.provider]}: ${item.kind} „${safeText(item.title)}“ hier abspielen`);
          const slot = make("div", "social-embed-slot");
          button.addEventListener("click", () => toggleFrame(slot, button, playerUrl, `${PROVIDER_NAMES[item.provider]}: ${item.kind} – ${safeText(item.title)}`));
          controls.append(button, slot); article.append(controls);
        }
        root.append(article);
      }
      applyFilter(activeFilter);
    };
    let activeFilter = "all";
    const applyFilter = filter => {
      activeFilter = filter;
      for (const button of all("[data-social-filter]")) button.setAttribute("aria-pressed", String(button.dataset.socialFilter === filter));
      for (const item of all(".social-item")) item.hidden = filter !== "all" && item.dataset.provider !== filter;
    };
    const getJson = async path => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      try {
        const response = await fetch(path, { headers: { Accept: "application/json" }, cache: "no-store", credentials: "omit", signal: controller.signal });
        if (!response.ok) throw new Error("PUBLIC_SOCIAL_REQUEST_FAILED");
        return await response.json();
      } finally { clearTimeout(timeout); }
    };
    const run = async () => {
      const notice = by("[data-social-updated]");
      const refresh = by("[data-social-refresh]");
      if (refresh) refresh.disabled = true;
      if (notice) notice.textContent = "Öffentliche Statusinformationen werden aktualisiert …";
      const names = ["tiktok", "twitchLive", "twitchMedia", "youtube", "discord"];
      const paths = ["/api/public/tiktok/videos", "/api/public/live-session", "/api/public/twitch/media", "/api/public/youtube", "/api/public/discord"];
      const results = await Promise.allSettled(paths.map(getJson));
      const data = { instagram: { profile: { url: "https://www.instagram.com/cfs_zockt/" } } };
      names.forEach((name, index) => { data[name] = results[index].status === "fulfilled" ? results[index].value : null; });
      renderLive(data.twitchLive);
      const statuses = normalizeSocialStatuses(data);
      for (const [provider, state] of Object.entries(statuses)) setState(provider, state);
      const invite = safeExternalUrl("discord", data.discord?.discord?.invite_url);
      const inviteLink = by("[data-discord-invite]");
      if (inviteLink) { inviteLink.hidden = !invite; if (invite) inviteLink.href = invite; }
      const instagramLink = by('[data-profile-link="instagram"]');
      if (instagramLink) { instagramLink.hidden = false; instagramLink.href = "https://www.instagram.com/cfs_zockt/"; }
      renderItems(normalizeSocialPayloads(data));
      if (notice) {
        const successful = results.filter(result => result.status === "fulfilled").length;
        notice.textContent = successful ? `Status aktualisiert · ${new Date().toLocaleTimeString("de-DE")}` : "Provider-Daten konnten nicht abgerufen werden. Bitte später erneut versuchen.";
      }
      if (refresh) refresh.disabled = false;
    };
    const thumbnailToggle = by("[data-social-thumbnails]");
    if (thumbnailToggle) thumbnailToggle.addEventListener("click", () => {
      loadThumbnails = !loadThumbnails;
      thumbnailToggle.setAttribute("aria-pressed", String(loadThumbnails));
      thumbnailToggle.textContent = loadThumbnails ? "Externe Vorschaubilder deaktivieren" : "Externe Vorschaubilder laden";
      renderItems(currentItems);
    });
    for (const button of all("[data-social-filter]")) button.addEventListener("click", () => applyFilter(button.dataset.socialFilter || "all"));
    const refresh = by("[data-social-refresh]");
    if (refresh) refresh.addEventListener("click", run);
    const toggle = by(".social-menu-toggle");
    const nav = by("#socialNav");
    if (toggle && nav) toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      nav.dataset.open = String(open);
    });
    run();
  }
})();

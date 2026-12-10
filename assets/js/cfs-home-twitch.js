(() => {
  const videoRoot = document.getElementById("refTwitchVideos");
  const highlightRoot = document.getElementById("refTwitchHighlights");
  const clipRoot = document.getElementById("refTwitchClips");
  if (!videoRoot || !highlightRoot || !clipRoot) return;

  const channelUrl = "https://www.twitch.tv/cfs_zockt";
  const safeUrl = (value, pattern) => {
    try {
      const url = new URL(String(value || ""));
      return url.protocol === "https:" && pattern.test(url.href) ? url.href : "";
    } catch { return ""; }
  };
  const safeImage = value => {
    try {
      const url = new URL(String(value || ""));
      return url.protocol === "https:" ? url.href : "";
    } catch { return ""; }
  };
  const text = (value, fallback) => typeof value === "string" && value.trim() ? value.trim() : fallback;
  const duration = seconds => Number.isSafeInteger(Number(seconds)) && Number(seconds) >= 0
    ? `${Math.floor(Number(seconds) / 60)}:${String(Number(seconds) % 60).padStart(2, "0")}`
    : "";

  function empty(root, message) {
    root.replaceChildren();
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    root.append(paragraph);
  }

  function render(root, items, kind) {
    const list = Array.isArray(items) ? items : [];
    const pattern = kind === "clip" ? /^https:\/\/clips\.twitch\.tv\/[A-Za-z0-9_-]+$/i : /^https:\/\/www\.twitch\.tv\/videos\/[0-9]+$/i;
    const valid = list.filter(item => safeUrl(item?.url, pattern));
    if (!valid.length) {
      empty(root, `Keine bestätigten Twitch-${kind === "video" ? "VODs" : kind === "highlight" ? "Highlights" : "Clips"} verfügbar. Öffentliche Inhalte werden erst nach einer erfolgreichen Providerabfrage angezeigt.`);
      return;
    }
    root.replaceChildren();
    for (const item of valid) {
      const link = document.createElement("a");
      link.className = "ref-video-card";
      link.href = safeUrl(item.url, pattern);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const image = safeImage(item.thumbnail_url);
      if (image) {
        const img = document.createElement("img");
        img.src = image;
        img.alt = "";
        img.loading = "lazy";
        link.append(img);
      }
      const title = document.createElement("strong");
      title.textContent = text(item.title, kind === "video" ? "Twitch-VOD" : kind === "highlight" ? "Twitch-Highlight" : "Twitch-Clip");
      link.append(title);
      const meta = document.createElement("small");
      const parts = [kind === "video" ? "VOD auf Twitch öffnen →" : kind === "highlight" ? "Highlight auf Twitch öffnen →" : "Clip auf Twitch öffnen →"];
      const length = duration(item.duration_seconds);
      if (length) parts.unshift(length);
      if (Number.isSafeInteger(Number(item.view_count)) && Number(item.view_count) >= 0) parts.push(`${item.view_count} Aufrufe`);
      meta.textContent = parts.join(" · ");
      link.append(meta);
      root.append(link);
    }
  }

  fetch("/api/public/twitch/media?first=6", { cache: "no-store" })
    .then(response => response.ok ? response.json() : Promise.reject(new Error("twitch-media-unavailable")))
    .then(data => {
      render(videoRoot, data?.videos, "video");
      render(highlightRoot, data?.highlights, "highlight");
      render(clipRoot, data?.clips, "clip");
    })
    .catch(() => {
      empty(videoRoot, `Keine bestätigten Twitch-VODs verfügbar. Öffentliche Inhalte findest du direkt auf Twitch.`);
      empty(highlightRoot, `Keine bestätigten Twitch-Highlights verfügbar. Öffentliche Inhalte findest du direkt auf Twitch.`);
      empty(clipRoot, `Keine bestätigten Twitch-Clips verfügbar. Öffentliche Inhalte findest du direkt auf Twitch.`);
      const links = [videoRoot, highlightRoot, clipRoot];
      for (const root of links) {
        const anchor = document.createElement("a");
        anchor.href = channelUrl;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.textContent = "Twitch-Kanal öffnen →";
        root.append(anchor);
      }
    });
})();

(() => {
  const root = document.getElementById("refInstagramMedia");
  const meta = document.getElementById("refInstagramMeta");
  const profileLink = document.getElementById("refInstagramProfile");
  if (!root) return;
  const allowedHosts = ["instagram.com", "cdninstagram.com", "fbcdn.net"];
  const safeUrl = value => {
    try {
      const url = new URL(String(value || ""));
      const host = url.hostname.toLowerCase();
      if (url.protocol !== "https:" || url.username || url.password || url.hash || !allowedHosts.some(suffix => host === suffix || host.endsWith(`.${suffix}`))) return "";
      return url.href;
    } catch { return ""; }
  };
  const text = value => typeof value === "string" && value.trim() ? value.trim() : "Instagram-Medium";
  const render = data => {
    const profile = data?.profile || null;
    const media = Array.isArray(data?.media) ? data.media.filter(item => safeUrl(item?.permalink)) : [];
    root.replaceChildren();
    if (profileLink) {
      const url = safeUrl(profile?.url);
      profileLink.hidden = !url;
      if (url) profileLink.href = url;
    }
    if (meta) {
      meta.textContent = data?.available
        ? `${profile?.username || "Instagram-Profil"} · ${profile?.followers_count == null ? "Followerzahl nicht verfügbar" : `${profile.followers_count.toLocaleString("de-DE")} Follower`} · bestätigte Daten`
        : data?.provider_status === "PRIVATE" ? "Instagram-Daten sind nicht öffentlich freigegeben." : "Keine bestätigten Instagram-Daten verfügbar.";
    }
    if (!media.length) {
      const empty = document.createElement("p");
      empty.textContent = data?.provider_status === "PRIVATE" ? "Die öffentliche Anzeige bleibt privat." : "Keine bestätigten Instagram-Beiträge oder Reels verfügbar.";
      root.append(empty);
      return;
    }
    for (const item of media.slice(0, 6)) {
      const link = document.createElement("a");
      link.className = "ref-video-card";
      link.href = safeUrl(item.permalink);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const imageUrl = safeUrl(item.thumbnail_url || item.media_url);
      if (imageUrl) {
        const image = document.createElement("img");
        image.src = imageUrl;
        image.alt = `Instagram-${item.media_product_type === "REELS" ? "Reel" : "Beitrag"}`;
        image.loading = "lazy";
        link.append(image);
      }
      const body = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = text(item.caption).slice(0, 100);
      const stats = document.createElement("small");
      const counts = [item.like_count == null ? null : `${item.like_count} Likes`, item.comments_count == null ? null : `${item.comments_count} Kommentare`, item.view_count == null ? null : `${item.view_count} Aufrufe`].filter(Boolean);
      stats.textContent = counts.length ? counts.join(" · ") : (item.media_product_type === "REELS" ? "Reel · Kennzahlen nicht verfügbar" : "Beitrag · Kennzahlen nicht verfügbar");
      body.append(title, stats);
      link.append(body);
      root.append(link);
    }
  };
  fetch("/api/public/instagram", { headers: { Accept: "application/json" }, cache: "no-store" })
    .then(response => response.ok ? response.json() : Promise.reject(new Error("Instagram nicht verfügbar")))
    .then(render)
    .catch(() => render({ available: false, provider_status: "UNAVAILABLE", media: [] }));
})();

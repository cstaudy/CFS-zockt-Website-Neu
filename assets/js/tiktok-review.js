(() => {
  const section = document.getElementById("ttReviewSection");
  if (!section) return;
  const status = document.getElementById("ttReviewStatus");
  const videos = document.getElementById("ttReviewVideos");
  const more = document.getElementById("ttReviewMore");
  let cursor = null;
  const api = "/api/integrations/tiktok/review/";
  fetch(api + "availability", { credentials: "same-origin", cache: "no-store" })
    .then(r => r.ok ? r.json() : null).then(data => { if (data?.available) section.hidden = false; }).catch(() => {});
  async function load(next = false) {
    status.textContent = "TikTok-Daten werden geladen.";
    try {
      const response = await fetch(api + "content" + (next && cursor ? "?cursor=" + encodeURIComponent(cursor) : ""), { credentials: "same-origin", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw Error();
      if (!next) videos.replaceChildren();
      status.textContent = (data.profile?.display_name || "TikTok") + " · Follower: " + (data.stats?.follower_count ?? "unbekannt");
      for (const video of data.videos || []) {
        const card = document.createElement("article");
        card.className = "card";
        if (video.thumbnail_url) {
          const image = document.createElement("img"); image.src = video.thumbnail_url; image.alt = ""; card.append(image);
        }
        const title = document.createElement("p"); title.textContent = video.title || video.description || "TikTok-Video"; card.append(title);
        if (video.url) {
          const link = document.createElement("a"); link.href = video.url; link.textContent = "Auf TikTok öffnen"; link.target = "_blank"; link.rel = "noopener noreferrer"; card.append(link);
        }
        videos.append(card);
      }
      cursor = data.pagination?.cursor || null;
      more.hidden = !cursor;
    } catch { status.textContent = "Abruf nicht möglich. Prüfe die Review-Verbindung."; }
  }
  document.getElementById("ttReviewRead").addEventListener("click", () => load());
  more.addEventListener("click", () => load(true));
  document.getElementById("ttReviewDisconnect").addEventListener("click", async () => {
    if (!confirm("Nur die lokale Review-Verbindung trennen?")) return;
    try {
      const response = await fetch(api + "disconnect", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw Error();
      videos.replaceChildren(); cursor = null; more.hidden = true; status.textContent = "Lokale Review-Verbindung getrennt.";
    } catch { status.textContent = "Trennung fehlgeschlagen."; }
  });
})();

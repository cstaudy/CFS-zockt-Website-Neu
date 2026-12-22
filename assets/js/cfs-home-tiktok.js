(() => {
  "use strict";

  const profileUrl = "https://www.tiktok.com/@cfs_zockt";
  const VIDEO_REQUEST_TIMEOUT_MS = 5000;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function safeVideoUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(String(value));
      if (url.protocol !== "https:" || !["www.tiktok.com", "tiktok.com"].includes(url.hostname)) return "";
      if (!/^\/@[^/]+\/video\/\d+\/?$/.test(url.pathname)) return "";
      return url.href;
    } catch { return ""; }
  }

  function safeThumbnailUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(String(value));
      const host = url.hostname.toLowerCase();
      const allowed = host === "tiktokcdn.com" || host.endsWith(".tiktokcdn.com") || host.endsWith(".tiktokcdn-us.com") || host.endsWith(".tiktokcdn-eu.com") || host.endsWith(".tiktokcdn-asia.com");
      return url.protocol === "https:" && allowed ? url.href : "";
    } catch { return ""; }
  }

  function count(value) {
    return Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value).toLocaleString("de-DE") : "–";
  }

  function renderMeta(data, node) {
    if (!node) return;
    const profile = data?.profile || {};
    const stats = data?.stats || profile;
    const name = profile.display_name || profile.username || "TikTok-Profil";
    if (data?.stale === true) {
      node.textContent = `${name} · zuletzt bestätigt, derzeit veraltet · ${count(stats.follower_count)} Follower`;
      return;
    }
    if (data?.ok !== true || data?.connected !== true) {
      node.textContent = "Keine bestätigten TikTok-Daten veröffentlicht.";
      return;
    }
    const freshness = data.last_success_at ? ` · Stand ${new Date(data.last_success_at).toLocaleString("de-DE")}` : "";
    node.textContent = `${name} · ${count(stats.follower_count)} Follower · ${count(stats.likes_count)} Profil-Likes${freshness}`;
  }

  function emptyMarkup() {
    // Never present an unrelated stock/design image as an actual TikTok video.
    return `<div class="ref-video-card ref-video-empty" role="status"><strong>Zurzeit keine bestätigten Videos verfügbar.</strong><p>Aktuelle Clips und Highlights findest du direkt auf TikTok.</p><a href="${profileUrl}" target="_blank" rel="noopener noreferrer">TikTok-Profil öffnen →</a></div>`;
  }

  function videoMarkup(data) {
    const videos = Array.isArray(data?.videos) ? data.videos : [];
    const usedIds = new Set();
    const usedUrls = new Set();
    const cards = [];
    for (const video of videos) {
      if (!video || typeof video !== "object") continue;
      const url = safeVideoUrl(video.url);
      if (!url || usedUrls.has(url)) continue;
      const id = video.id == null ? "" : String(video.id);
      if (id && usedIds.has(id)) continue;
      usedUrls.add(url);
      if (id) usedIds.add(id);
      const title = escapeHtml(String(video.title || "TikTok-Video").slice(0, 180));
      const thumbnail = safeThumbnailUrl(video.thumbnail_url);
      cards.push(`<a class="ref-video-card" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${thumbnail ? `<img src="${escapeHtml(thumbnail)}" alt="" loading="lazy">` : ""}<strong>${title}</strong><small>Video auf TikTok öffnen →</small></a>`);
      if (cards.length >= 6) break;
    }
    return cards.length ? cards.join("") : emptyMarkup();
  }

  async function init() {
    const container = document.getElementById("refTikTokVideos");
    if (!container) return;
    const meta = document.getElementById("refTikTokMeta");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), VIDEO_REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch("/api/public/tiktok/videos", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("TIKTOK_VIDEO_STATUS_UNAVAILABLE");
      const data = await response.json();
      renderMeta(data, meta);
      container.innerHTML = videoMarkup(data);
    } catch {
      renderMeta(null, meta);
      container.innerHTML = emptyMarkup();
    } finally {
      clearTimeout(timeout);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();

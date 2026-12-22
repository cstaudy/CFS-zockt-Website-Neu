document.addEventListener("DOMContentLoaded", async () => {
  const auth = await CFS.requireAuth();
  if (!auth) return;
  const grid = document.getElementById("analyticsGrid");
  const total = document.getElementById("analyticsTotal");
  const message = document.getElementById("analyticsMessage");
  const labels = { followers: "Follower", fans: "Fans", subscribers: "Abonnenten", following: "Folgt", likes: "Likes", videos: "Videos", views: "Aufrufe", media: "Medien", comments: "Kommentare", reach: "Reichweite", interactions: "Interaktionen", post_engagements: "Post-Interaktionen", impressions: "Impressions", media_views: "Medienaufrufe", follows: "Follows", members: "Mitglieder", online: "Online", live_viewers: "LIVE-Zuschauer", clips: "Clips", recent_games: "Letzte Spiele", games: "Spiele" };
  const escape = value => CFS.escape(String(value ?? ""));
  const render = providers => { total.textContent = String(providers.reduce((sum, provider) => sum + provider.metrics.length, 0)); grid.innerHTML = providers.map(provider => `<article class="cfs-analytics-card"><div class="cfs-analytics-head"><h2>${escape(provider.label)}</h2><span class="cfs-center-pill">${provider.verified ? "BESTÄTIGT" : provider.configured ? "KONFIGURIERT" : "NICHT VERBUNDEN"}</span></div><p class="cfs-center-muted">${escape(provider.source)}</p><div class="cfs-analytics-metrics">${provider.metrics.length ? provider.metrics.map(metric => `<div class="cfs-analytics-metric"><span>${escape(labels[metric.metric] || metric.metric)}</span><strong>${Number(metric.value).toLocaleString("de-DE")}</strong></div>`).join("") : '<div class="cfs-center-empty">Keine bestätigten Werte</div>'}</div><p class="cfs-analytics-note">${escape((provider.limitations || []).join(" · "))}</p></article>`).join(""); };
  const load = async () => { message.textContent = "Analytics werden geladen …"; try { const data = await CFS.json("/api/creator/analytics"); render(data.providers || []); message.textContent = data.source_policy || "Nur bestätigte Projektionen."; } catch (error) { grid.innerHTML = '<div class="cfs-center-empty">Analytics Center derzeit nicht verfügbar.</div>'; total.textContent = "0"; message.textContent = error.message || "Analytics konnten nicht geladen werden."; } };
  document.getElementById("analyticsRefresh")?.addEventListener("click", load); await load();
});

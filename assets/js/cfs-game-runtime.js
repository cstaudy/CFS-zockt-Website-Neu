(() => {
  "use strict";

  const root = document.getElementById("gameRuntime");
  const gameId = new URLSearchParams(location.search).get("game");
  if (!root || !gameId) return;
  const text = (tag, value, className = "") => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value == null ? "" : String(value);
    return node;
  };
  const formatTime = value => value ? new Date(value).toLocaleTimeString("de-DE") : "";
  const render = game => {
    root.replaceChildren();
    root.append(text("p", "CFS ZOCKT · GAME OUTPUT", "game-runtime-kicker"));
    root.append(text("h1", game.title || "Community Battle"));
    const status = text("p", `${String(game.status || "idle").toUpperCase()} · RUNDE ${game.round || 1}`, "game-runtime-status");
    root.append(status);
    const score = document.createElement("div");
    score.className = "game-runtime-score";
    for (const [label, value] of [[game.team_a_name || "TEAM A", game.score_a], [game.team_b_name || "TEAM B", game.score_b]]) {
      const card = document.createElement("div");
      card.append(text("span", label), text("strong", value || 0));
      score.append(card);
    }
    root.append(score);
    const rankings = document.createElement("section");
    rankings.append(text("h2", "Rangliste"));
    const list = document.createElement("ol");
    (game.participants || []).slice(0, 100).forEach(item => {
      const row = document.createElement("li");
      row.append(text("span", `${item.rank}. ${item.name}`), text("b", `${item.score} Punkte`));
      list.append(row);
    });
    rankings.append(list);
    root.append(rankings);
    const hits = document.createElement("section");
    hits.append(text("h2", "Letzte Treffer"));
    (game.recent_hits || []).slice(0, 10).forEach(item => {
      hits.append(text("p", `${String(item.event_type || "Event").toUpperCase()} → Team ${String(item.team || "a").toUpperCase()} · +${item.points || 0} · ${item.actor_name || "LIVE Event"} ${formatTime(item.created_at)}`));
    });
    root.append(hits);
  };
  fetch(`/api/public/games/runtime/${encodeURIComponent(gameId)}`, { credentials: "omit", cache: "no-store" })
    .then(response => response.ok ? response.json() : Promise.reject(new Error("GAME_OUTPUT_NOT_FOUND")))
    .then(payload => payload?.game ? render(payload.game) : Promise.reject(new Error("GAME_OUTPUT_NOT_FOUND")))
    .catch(() => {
      root.replaceChildren(text("p", "CFS ZOCKT · GAME OUTPUT", "game-runtime-kicker"), text("h1", "Keine veröffentlichte Game-Ausgabe"), text("p", "Diese Ausgabe ist nicht aktiv, wurde widerrufen oder ist nicht verfügbar."));
    });
})();

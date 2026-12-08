(() => {
  "use strict";

  // This is the creator's private workspace, never the public admin feed.
  const $ = id => document.getElementById(id);
  const status = $("psnStatus");
  const recent = $("psnRecent");
  const catalog = $("psnPurchased");
  const videos = $("psnVideos");
  const catalogSearch = $("psnCatalogSearch");
  const catalogPlatform = $("psnCatalogPlatform");
  const catalogSort = $("psnCatalogSort");
  const importFile = $("psnImportFile");
  const importPreviewButton = $("psnImportPreview");
  const importCommitButton = $("psnImportCommit");
  const importStatus = $("psnImportStatus");
  const publicVisibility = $("psnPublicVisibility");
  const visibilityStatus = $("psnVisibilityStatus");
  let loading = false;
  let hasSnapshot = false;
  let catalogGames = [];
  let importPayload = null;
  let importPreviewToken = null;

  const formatDate = value => {
    if (!value) return "Zeitpunkt nicht bekannt";
    const date = new Date(value);
    return Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" }).format(date)
      : "Zeitpunkt nicht bekannt";
  };

  function setStatus(label, current = false) {
    status.textContent = label;
    status.classList.toggle("connected", current);
  }

  function emptyList(root, message) {
    const p = document.createElement("p");
    p.className = "psn-empty";
    p.textContent = message;
    root.replaceChildren(p);
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(String(value || ""));
      if (url.protocol !== "https:" || url.username || url.password || url.hash || url.port) return "";
      return url.href;
    } catch { return ""; }
  }

  function metricsText(game) {
    const parts = [];
    if (Number.isSafeInteger(game.playtime_minutes)) parts.push(`${Math.floor(game.playtime_minutes / 60)} h ${game.playtime_minutes % 60} min`);
    if (Number.isSafeInteger(game.earned_trophy_count) || Number.isSafeInteger(game.trophy_count)) {
      parts.push(`Trophäen ${Number.isSafeInteger(game.earned_trophy_count) ? game.earned_trophy_count : "—"}/${Number.isSafeInteger(game.trophy_count) ? game.trophy_count : "—"}`);
    }
    if (Number.isSafeInteger(game.platinum_count)) parts.push(`Platin ${game.platinum_count}`);
    if (typeof game.progress_percent === "number" && Number.isFinite(game.progress_percent)) parts.push(`Fortschritt ${game.progress_percent}%`);
    return parts.length ? ` · ${parts.join(" · ")}` : "";
  }

  function renderGames(root, games, type) {
    if (!games.length) {
      emptyList(root, type === "recent"
        ? "Keine bestätigte Spielaktivität gespeichert."
        : "Keine Spiele im synchronisierten Katalog.");
      return;
    }
    const items = games.map(game => {
      const article = document.createElement("article");
      const title = document.createElement("strong");
      const meta = document.createElement("small");
      title.textContent = game.title || "Unbekannter Titel";
      meta.textContent = type === "recent"
        ? (game.platform || "PlayStation") + " · zuletzt gespielt: " + formatDate(game.last_played_at) + metricsText(game)
        : (game.platform || "PlayStation") + " · " + (game.source === "manual_import" ? "autorisierter Import" : "über Launcher gemeldet") + metricsText(game);
      if (type === "catalog") {
        article.className = "psn-game-row";
        const image = document.createElement("img");
        const imageUrl = safeImageUrl(game.cover_url);
        image.className = "psn-game-cover";
        image.alt = "";
        image.loading = "lazy";
        if (imageUrl) image.src = imageUrl;
        const copy = document.createElement("div");
        copy.append(title, meta);
        article.append(image, copy);
      } else {
        article.append(title, meta);
      }
      return article;
    });
    root.replaceChildren(...items);
  }

  function filteredCatalog() {
    const query = String(catalogSearch?.value || "").trim().toLocaleLowerCase("de-DE");
    const platform = catalogPlatform?.value || "all";
    const sort = catalogSort?.value || "title";
    const result = catalogGames.filter(game => {
      const haystack = `${game.title || ""} ${game.platform || ""}`.toLocaleLowerCase("de-DE");
      return (!query || haystack.includes(query)) && (platform === "all" || game.platform === platform);
    });
    return result.sort((a, b) => {
      if (sort === "recent") return (Date.parse(b.last_played_at || "") || 0) - (Date.parse(a.last_played_at || "") || 0) || String(a.title).localeCompare(String(b.title), "de");
      if (sort === "platform") return String(a.platform || "").localeCompare(String(b.platform || ""), "de") || String(a.title).localeCompare(String(b.title), "de");
      return String(a.title || "").localeCompare(String(b.title || ""), "de");
    });
  }

  function renderCatalog() {
    renderGames(catalog, filteredCatalog().slice(0, 500), "catalog");
  }

  function renderVideos(entries) {
    if (!entries.length) {
      emptyList(videos, "Noch keine bestätigten Videolinks gespeichert.");
      return;
    }
    const items = entries.flatMap(video => {
      try {
        const url = new URL(video.url);
        if (url.protocol !== "https:" || url.username || url.password) return [];
        const article = document.createElement("article");
        const title = document.createElement("a");
        const meta = document.createElement("small");
        title.href = url.href;
        title.target = "_blank";
        title.rel = "noopener noreferrer";
        title.textContent = video.title || "Video öffnen";
        meta.textContent = "Gemeldet: " + formatDate(video.published_at);
        article.append(title, meta);
        return [article];
      } catch {
        return [];
      }
    });
    if (items.length) videos.replaceChildren(...items);
    else emptyList(videos, "Keine gültigen Videolinks gespeichert.");
    $("psnVideoCount").textContent = String(items.length);
  }

  function render(data) {
    const state = ["current", "offline", "stale", "imported", "unavailable"].includes(data.sync_state)
      ? data.sync_state : "unavailable";
    const titles = {
      current: "LAUNCHER ONLINE · DATEN AKTUELL",
      offline: "LAUNCHER OFFLINE",
      stale: "DATEN VERALTET",
      imported: "IMPORT GESPEICHERT",
      unavailable: "NOCH NICHT SYNCHRONISIERT"
    };
    setStatus(titles[state], state === "current" && data.online === true);
    $("psnLastSync").textContent = "Letzte Synchronisierung: " +
      (data.last_synced_at ? formatDate(data.last_synced_at) : "noch keine");
    $("psnActiveTitle").textContent = "Kein bestätigter Live-Spielstatus";
    $("psnActiveMeta").textContent = state === "unavailable"
      ? "Bitte verbinde den Launcher. Es liegen noch keine gesicherten PlayStation-Daten vor."
      : (data.message || "Die Liste zeigt gespeicherte Aktivität, kein aktuell laufendes Spiel.");

    const last = Array.isArray(data.recent_games) ? data.recent_games.slice(0, 3) : [];
    catalogGames = Array.isArray(data.game_catalog)
      ? data.game_catalog.filter(game => game?.in_catalog === true).slice(0, 500) : [];
    const links = Array.isArray(data.videos) ? data.videos.slice(0, 100) : [];
    $("psnRecentCount").textContent = last.length + " / 3";
    $("psnPurchasedCount").textContent = String(catalogGames.length);
    $("psnVideoCount").textContent = "0";
    renderGames(recent, last, "recent");
    renderCatalog();
    renderVideos(links);
    hasSnapshot = true;
  }

  function clearPrivateData() {
    hasSnapshot = false;
    catalogGames = [];
    $("psnLastSync").textContent = "Letzte Synchronisierung: nicht verfügbar";
    $("psnActiveTitle").textContent = "Bitte anmelden";
    $("psnActiveMeta").textContent = "Diese Übersicht gehört zu deinem Creator-Konto.";
    $("psnRecentCount").textContent = "0 / 3";
    $("psnPurchasedCount").textContent = "0";
    $("psnVideoCount").textContent = "0";
    emptyList(recent, "Bitte melde dich an.");
    emptyList(catalog, "Bitte melde dich an.");
    emptyList(videos, "Bitte melde dich an.");
  }

  catalogSearch?.addEventListener("input", renderCatalog);
  catalogPlatform?.addEventListener("change", renderCatalog);
  catalogSort?.addEventListener("change", renderCatalog);

  function importMessage(text, error = false) {
    if (!importStatus) return;
    importStatus.textContent = text;
    importStatus.dataset.state = error ? "error" : "ok";
  }

  function visibilityMessage(text, error = false) {
    if (!visibilityStatus) return;
    visibilityStatus.textContent = text;
    visibilityStatus.dataset.state = error ? "error" : "ok";
  }

  async function refreshVisibility() {
    if (!publicVisibility) return;
    try {
      const response = await fetch("/api/creator/playstation/visibility", { credentials: "same-origin", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "VISIBILITY_UNAVAILABLE");
      publicVisibility.checked = data.playstation_enabled === true;
      visibilityMessage(publicVisibility.checked ? "Öffentliche Anzeige ist aktiviert." : "Privat: öffentliche Anzeige ist deaktiviert.");
    } catch (error) {
      publicVisibility.checked = false;
      publicVisibility.disabled = true;
      visibilityMessage(error.message === "PUBLIC_VISIBILITY_SCHEMA_REQUIRED"
        ? "Migration 030 ist für öffentliche Sichtbarkeit erforderlich." : "Öffentliche Sichtbarkeit konnte nicht geladen werden.", true);
    }
  }

  async function saveVisibility() {
    if (!publicVisibility) return;
    const next = publicVisibility.checked;
    publicVisibility.disabled = true;
    try {
      const result = await importRequest("/api/creator/playstation/visibility", { playstation_enabled: next });
      publicVisibility.checked = result.playstation_enabled === true;
      visibilityMessage(publicVisibility.checked ? "Öffentliche Anzeige ist aktiviert." : "Privat: öffentliche Anzeige ist deaktiviert.");
    } catch (error) {
      publicVisibility.checked = !next;
      visibilityMessage(error.message === "PUBLIC_VISIBILITY_SCHEMA_REQUIRED"
        ? "Migration 030 ist für öffentliche Sichtbarkeit erforderlich." : "Die Sichtbarkeit wurde nicht geändert.", true);
    } finally {
      publicVisibility.disabled = false;
    }
  }

  async function importRequest(path, payload) {
    const response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    let data = null;
    try { data = await response.json(); } catch {}
    if (!response.ok) throw new Error(data?.error || "IMPORT_FEHLER");
    return data;
  }

  async function previewImport() {
    importCommitButton && (importCommitButton.disabled = true);
    importPayload = null;
    importPreviewToken = null;
    const file = importFile?.files?.[0];
    if (!file) return importMessage("Bitte zuerst eine JSON-Datei auswählen.", true);
    if (file.size > 512 * 1024) return importMessage("Die JSON-Datei ist zu groß (maximal 512 KiB).", true);
    try {
      importPayload = JSON.parse(await file.text());
      const result = await importRequest("/api/creator/playstation/import/preview", importPayload);
      const preview = result.preview || {};
      importPreviewToken = typeof preview.preview_token === "string" ? preview.preview_token : null;
      importMessage(`${preview.total || 0} Titel geprüft · ${preview.creates || 0} neu · ${preview.updates || 0} werden aktualisiert · ${preview.duplicate_count || 0} doppelte Datei-Einträge zusammengeführt.`);
      if (importCommitButton) importCommitButton.disabled = preview.total === 0 || !importPreviewToken;
    } catch (error) {
      importPayload = null;
      importMessage(error.message === "AUTHENTICATION_REQUIRED" ? "Bitte zuerst anmelden." : "Die Importdatei konnte nicht geprüft werden.", true);
    }
  }

  async function commitImport() {
    if (!importPayload) return importMessage("Bitte zuerst die Vorschau prüfen.", true);
    if (!importPreviewToken) return importMessage("Importvorschau fehlt. Bitte zuerst erneut prÃ¼fen.", true);
    if (importCommitButton) importCommitButton.disabled = true;
    try {
      const result = await importRequest("/api/creator/playstation/import", { ...importPayload, preview_token: importPreviewToken });
      const imported = result.imported || {};
      importMessage(`${imported.total || 0} Titel gespeichert · ${imported.creates || 0} neu · ${imported.updates || 0} aktualisiert. Quelle: autorisierter JSON-Import.`);
      await refresh();
      importPayload = null;
      importPreviewToken = null;
    } catch (error) {
      importMessage(error.message === "PLAYSTATION_IMPORT_SCHEMA_REQUIRED"
        ? "Der Datenbankstand unterstützt den Import noch nicht. Migration 029 ist erforderlich."
        : error.message === "PLAYSTATION_IMPORT_PREVIEW_STALE" ? "Die Importvorschau ist veraltet; es wurde nichts gespeichert. Bitte erneut prÃ¼fen."
        : error.message === "AUTHENTICATION_REQUIRED" ? "Bitte zuerst anmelden." : "Der Import wurde nicht gespeichert.", true);
      if (importPayload && importCommitButton) importCommitButton.disabled = false;
    }
  }

  importPreviewButton?.addEventListener("click", previewImport);
  importCommitButton?.addEventListener("click", commitImport);
  publicVisibility?.addEventListener("change", saveVisibility);

  async function refresh() {
    if (loading) return;
    loading = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("/api/creator/playstation", {
        credentials: "same-origin", cache: "no-store", signal: controller.signal
      });
      if (response.status === 401) {
        clearPrivateData();
        setStatus("ANMELDUNG ERFORDERLICH");
        return;
      }
      if (!response.ok) throw new Error("PlayStation data unavailable: " + response.status);
      const data = await response.json();
      if (data?.ok !== true) throw new Error("Invalid PlayStation response");
      render(data);
    } catch (error) {
      console.error("PlayStation refresh failed", error);
      setStatus("SERVER NICHT ERREICHBAR");
      if (hasSnapshot) {
        $("psnActiveMeta").textContent =
          "Verbindung unterbrochen. Angezeigt werden nur zuletzt geladene Daten.";
      } else {
        $("psnActiveTitle").textContent = "Status nicht verfügbar";
        $("psnActiveMeta").textContent = "Die PlayStation-Daten konnten nicht geladen werden.";
      }
    } finally {
      clearTimeout(timeout);
      loading = false;
    }
  }

  refresh();
  refreshVisibility();
  setInterval(refresh, 60000);
})();

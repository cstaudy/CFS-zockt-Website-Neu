(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const toolLinks = Object.freeze({
    widget: "/pages/widget-studio.html",
    scene: "/pages/scene-studio.html",
    stream: "/pages/stream-studio.html",
    cut: "/pages/cut-studio.html",
    audio: "/pages/audio-studio.html",
    design: "/pages/universal-builder.html"
  });
  const kindLabels = Object.freeze({ widget: "Widget Studio", scene: "Scene Studio", stream: "Stream Studio", cut: "Cut Studio", audio: "Audio Studio", design: "Universal Builder" });
  let nextOffset = null;
  let loading = false;
  function projectLink(project) {
    const base = toolLinks[project.kind] || "/pages/creator-suite.html";
    if (typeof project.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(project.id)) return { href: base, direct: false };
    const query = project.kind === "widget" ? "widget" : project.kind === "scene" ? "scene"
      : project.kind === "design" && project.data?.type === "universal_bundle" ? "bundle" : null;
    return query ? { href: `${base}?${query}=${encodeURIComponent(project.id)}`, direct: true } : { href: base, direct: false };
  }
  const escape = value => CFS.escape(String(value ?? ""));
  const display = value => value === null || value === undefined || value === "" ? "–" : String(value);
  const date = value => value ? new Date(value).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }) : "–";
  const mediaCount = data => {
    if (Array.isArray(data?.media_ids)) return data.media_ids.length;
    if (Array.isArray(data?.media)) return data.media.length;
    if (Number.isSafeInteger(data?.media_count) && data.media_count >= 0) return data.media_count;
    return null;
  };
  function setStatus(message, error = false) { const el = $("creatorProjectsStatus"); if (!el) return; el.textContent = message; el.classList.toggle("is-error", error); }
  function render(projects) {
    const host = $("creatorProjectList"); if (!host) return;
    if (!projects.length) { host.innerHTML = '<div class="cfs-project-empty">Noch keine Projekte gespeichert. Lege oben ein Projekt an oder öffne eines der vorhandenen Werkzeuge.</div>'; return; }
    host.innerHTML = projects.map(project => {
      const link = projectLink(project);
      const data = project.data && typeof project.data === "object" ? project.data : {};
      const exportState = data.export_status ?? data.exported_at ?? null;
      return `<article class="cfs-project-card"><div><strong>${escape(project.name)}</strong><small>${escape(project.id)}</small></div><div><span class="cfs-project-kind">${escape(kindLabels[project.kind] || project.kind)}</span><small>${escape(project.status || "unbekannt")}</small></div><div><strong>${escape(date(project.updated_at))}</strong><small>Zuletzt geändert</small></div><div><strong>${escape(display(mediaCount(data)))}</strong><small>Medien</small></div><div><strong>${escape(display(exportState))}</strong><small>Exportstatus</small></div><a class="btn" href="${escape(link.href)}">${link.direct ? "WEITERBEARBEITEN" : "WERKZEUG ÖFFNEN"}</a></article>`;
    }).join("");
  }
  async function load(more = false) {
    if (loading || (more && nextOffset === null)) return;
    loading = true;
    const button = $("creatorProjectsMore");
    if (button) button.disabled = true;
    try {
      const result = await CFS.json(`/api/creator/projects?limit=50&offset=${more ? nextOffset : 0}`, { headers: { Accept: "application/json" } });
      const projects = Array.isArray(result.projects) ? result.projects : [];
      loadedProjects = more ? [...loadedProjects, ...projects] : projects;
      render(loadedProjects);
      nextOffset = result.pagination?.has_more === true && projects.length ? (more ? nextOffset : 0) + projects.length : null;
      if (button) button.hidden = nextOffset === null;
      setStatus(`${loadedProjects.length} Projekte geladen.`);
    } catch (error) {
      if (!more) { loadedProjects = []; nextOffset = null; render([]); if (button) button.hidden = true; }
      setStatus(error?.status === 401 ? "Bitte anmelden, um Projekte zu laden." : "Projekte konnten nicht geladen werden.", true);
    } finally { loading = false; if (button) button.disabled = false; }
  }
  let loadedProjects = [];
  async function create(event) {
    event.preventDefault(); const name = $("creatorProjectName")?.value.trim(); const kind = $("creatorProjectKind")?.value;
    if (!name) return setStatus("Bitte einen Projektnamen eingeben.", true);
    try { await CFS.json("/api/creator/projects", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ name, kind, data: {} }) }); event.target.reset(); setStatus("Projekt gespeichert."); await load(); }
    catch (error) { setStatus(error?.message || "Projekt konnte nicht gespeichert werden.", true); }
  }
  document.addEventListener("DOMContentLoaded", () => { $("creatorProjectCreateForm")?.addEventListener("submit", create); $("creatorProjectsRefresh")?.addEventListener("click", () => load()); $("creatorProjectsMore")?.addEventListener("click", () => load(true)); load(); }, { once: true });
})();

(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const state = { pages: [], availablePages: [], selected: null, version: null, history: [], historyIndex: -1, selectedPath: null, workspace: null, previewMode: "desktop", available: false, saving: false, lastSavedDocument: "" };
  let workspaceReady = Promise.resolve();
  const originalDesign = { background: "/assets/img/brand/cfs-site-background-r110.webp", logo: "/assets/img/brand/cfs-zockt-mark-clean-lossless.webp", font_family: "Inter, system-ui, sans-serif", colors: { accent: "#18d7f0", surface: "#071a2a", text: "#f4fbff", muted: "#a7bfd2" }, header: { title: "cfs_zockt", show_logo: "true" }, footer: { text: "Gaming. Streams. Designs." } };
  const components = ["section", "container", "heading", "text", "image", "button", "card", "hero", "divider", "notice", "product_grid", "community", "platform_stats", "creator_tool_link"];
  const componentLabels = Object.freeze({
    section: "Abschnitt", container: "Container", heading: "Überschrift", text: "Text", image: "Bild", button: "Schaltfläche", card: "Karte", hero: "Hero-Bereich", divider: "Trennlinie", notice: "Hinweis", product_grid: "Produktübersicht", community: "Community", platform_stats: "Plattform-Statistik", creator_tool_link: "Creator-Werkzeug-Link"
  });
  const componentGroups = [
    ["Struktur", ["section", "container", "divider"]],
    ["Inhalt", ["heading", "text", "image", "button", "card", "hero", "notice"]],
    ["Verbindungen", ["product_grid", "community", "platform_stats", "creator_tool_link"]]
  ];
  const componentLabel = type => componentLabels[type] || String(type).replaceAll("_", " ");
  const escape = value => window.CFS?.escape ? CFS.escape(String(value ?? "")) : String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[character]));
  const clone = value => JSON.parse(JSON.stringify(value));

  function notice(message, bad = false) {
    const element = $("#studioNotice");
    if (!element) return;
    element.textContent = message;
    element.classList.toggle("is-error", Boolean(bad));
  }

  function userFacingError(error) {
    const code = error?.data?.error || error?.code || error?.message;
    if (code === "WEBSITE_STUDIO_SCHEMA_REQUIRED") return "Website Studio ist auf dieser Umgebung noch nicht freigegeben. Die Tabellen der Migrationen 037–039 fehlen. Bitte zuerst die separate Schemafreigabe erteilen; es wurde nichts gespeichert.";
    if (error?.status === 401 || code === "AUTH_REQUIRED") return "Die Admin-Sitzung ist nicht mehr gültig. Bitte erneut anmelden.";
    if (error?.status === 403) return "Diese Website-Studio-Aktion ist für dein Admin-Konto nicht freigegeben.";
    return error?.message || "Website-Studio-Anfrage fehlgeschlagen.";
  }

  function setEditorAvailability(available) {
    state.available = Boolean(available);
    const main = document.querySelector("main");
    if (!main) return;
    main.dataset.studioAvailable = state.available ? "true" : "false";
    applyControlState();
  }

  function applyControlState() {
    const main = document.querySelector("main");
    if (!main) return;
    const hasPage = Boolean(state.selected && state.version);
    const design = state.workspace?.design;
    const workspaceHasDraft = Boolean(design && design.revision > (design.published_revision || 0)) || (state.workspace?.navigation || []).some(item => item.revision > (item.published_revision || 0));
    main.querySelectorAll("button, input, textarea, select").forEach(control => {
      if (control.id === "studioRefresh") return;
      control.disabled = !state.available;
    });
    if (!state.available) return;
    const setDisabled = (selector, disabled) => { const control = $(selector); if (control) control.disabled = Boolean(disabled); };
    setDisabled("#studioSave", !hasPage || state.saving);
    setDisabled("#studioPublish", !hasPage || state.saving || hasUnsavedPageChanges());
    setDisabled("#studioVersions", !state.selected);
    setDisabled("#studioUndo", state.historyIndex <= 0);
    setDisabled("#studioRedo", state.historyIndex < 0 || state.historyIndex >= state.history.length - 1);
    main.querySelectorAll("#studioComponents button").forEach(control => { control.disabled = !hasPage; });
    setDisabled("#studioSaveTemplate", !hasPage);
    setDisabled("#studioSaveComponent", !state.selectedPath?.length);
    setDisabled("#studioWorkspacePublish", !workspaceHasDraft);
    main.querySelectorAll("#studioProperties input, #studioProperties textarea, #studioProperties button").forEach(control => { control.disabled = !state.selectedPath?.length; });
    setDisabled("#studioPageBackground", !hasPage);
  }

  async function api(url, options = {}) {
    try { return await CFS.json(url, options); }
    catch (error) { notice(userFacingError(error), true); throw error; }
  }

  function emptyDocument() { return { version: 1, children: [{ type: "hero", title: "Neue Website-Seite", text: "Sicherer Entwurf im Website Studio." }] }; }

  function hasUnsavedPageChanges() {
    return Boolean(state.saving || (state.version?.document && JSON.stringify(state.version.document) !== state.lastSavedDocument));
  }
  window.addEventListener("beforeunload", event => {
    if (!hasUnsavedPageChanges()) return;
    event.preventDefault(); event.returnValue = "";
  });

  function selectedNode() {
    let node = state.version?.document;
    for (const index of state.selectedPath || []) node = node?.children?.[index] ?? node?.items?.[index];
    return node;
  }

  function pushHistory() {
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(JSON.stringify(state.version.document));
    state.historyIndex = state.history.length - 1;
    applyControlState();
  }

  function renderNode(node, path = []) {
    if (!node) return "";
    const selected = JSON.stringify(path) === JSON.stringify(state.selectedPath);
    const className = `studio-node${selected ? " selected" : ""}`;
    let inner = "";
    if (node.type === "heading" || node.type === "hero") inner = `<h2>${escape(node.title || node.text || "Überschrift")}</h2><p>${escape(node.text || node.description || "")}</p>`;
    else if (["text", "notice", "community", "platform_stats", "creator_tool_link"].includes(node.type)) inner = `<p><strong>${escape(node.title || node.label || "")}</strong><br>${escape(node.text || node.description || "Komponente")}</p>`;
    else if (node.type === "image") inner = `<img src="${escape(node.src || "/assets/img/brand/cfs-site-background-r110.webp")}" alt="${escape(node.alt || "")}">`;
    else if (node.type === "button") inner = `<a href="${escape(node.href || "/")}">${escape(node.label || node.text || "Button")}</a>`;
    else if (node.type === "divider") inner = "<hr>";
    else if (node.type === "spacer") inner = "<div class=\"studio-spacer\"></div>";
    else inner = `<h3>${escape(node.title || componentLabel(node.type))}</h3>`;
    if (Array.isArray(node.children)) inner += node.children.map((child, index) => renderNode(child, path.concat(index))).join("");
    return `<div class="${className}" data-node-path="${escape(JSON.stringify(path))}">${inner}</div>`;
  }

  function renderExistingPages() {
    const host = $("#studioExistingPages");
    if (!host) return;
    host.replaceChildren();
    const remaining = state.availablePages.filter(item => !state.pages.some(page => page.source_path === item.source_path));
    if (!remaining.length) { host.innerHTML = "<div class=\"studio-empty\">Alle vorgeschlagenen Seiten sind bereits übernommen.</div>"; return; }
    remaining.forEach(item => {
      const button = document.createElement("button");
      button.className = "studio-existing-page";
      button.dataset.importPage = item.source_path;
      button.innerHTML = `<strong>${escape(item.title)}</strong><small>${escape(item.route)}</small><span>ÜBERNEHMEN</span>`;
      host.append(button);
    });
  }

  function render() {
    const page = state.selected;
    const documentData = state.version?.document;
    renderExistingPages();
    $("#studioPageCount").textContent = String(state.pages.length);
    $("#studioPageList").innerHTML = state.pages.length ? state.pages.map(item => `<button class="studio-page-item${item.id === page?.id ? " active" : ""}" data-page-id="${escape(item.id)}"><span><strong>${escape(item.title)}</strong><small>/${escape(item.slug)}</small></span><small>${escape(item.status)}</small></button>`).join("") : "<div class=\"studio-empty\">Keine Website-Seiten angelegt.</div>";
    $("#studioCanvasTitle").textContent = page?.title || "Keine Seite ausgewählt";
    $("#studioRevision").textContent = page ? `Revision ${page.revision} · ${page.status}` : "–";
    const design = state.workspace?.design?.document || {};
    if (documentData?.background) design.background = documentData.background;
    const canvas = $("#studioCanvas");
    const pageBackground = $("#studioPageBackground");
    if (pageBackground) pageBackground.value = documentData?.background || "";
    canvas.innerHTML = documentData ? `<div class="studio-canvas-preview ${state.previewMode}" data-canvas-root>${(documentData.children || []).map((node, index) => renderNode(node, [index])).join("") || "<div class=\"studio-empty\">Leerer Entwurf. Komponente hinzufügen.</div>"}</div>` : "<div class=\"studio-empty\">Wähle eine Seite oder lege einen Entwurf an.</div>";
    const preview = canvas.querySelector(".studio-canvas-preview");
    if (preview && design.background) preview.style.backgroundImage = `linear-gradient(145deg,rgba(3,12,23,.84),rgba(7,29,44,.84)),url("${String(design.background).replaceAll('"', "")}")`;
    $("#studioSave").disabled = !page || !state.version;
    $("#studioPublish").disabled = !page || !state.version;
    $("#studioVersions").disabled = !page;
    applyControlState();
    renderProperties();
    renderWorkspace();
    applyControlState();
  }

  function renderProperties() {
    const node = selectedNode(), host = $("#studioProperties");
    if (!node) { host.innerHTML = "<div class=\"studio-empty\">Komponente im Canvas auswählen.</div>"; return; }
    host.innerHTML = `<div class="studio-selected-type">${escape(componentLabel(node.type))}</div><label>Titel<input data-prop="title" value="${escape(node.title || "")}"></label><label>Text<textarea data-prop="text">${escape(node.text || node.description || "")}</textarea></label>${["button", "image"].includes(node.type) ? `<label>${node.type === "image" ? "Bildpfad" : "Ziel"}<input data-prop="${node.type === "image" ? "src" : "href"}" value="${escape(node[node.type === "image" ? "src" : "href"] || "")}"></label>` : ""}<div class="studio-property-actions"><button class="btn" data-add-after type="button">KOMPONENTE DANACH</button><button class="btn" data-move-up type="button">NACH OBEN</button><button class="btn" data-move-down type="button">NACH UNTEN</button><button class="btn danger" data-remove-node type="button">ENTFERNEN</button></div>`;
  }

  function renderNavigation() {
    const host = $("#studioNavList"), workspace = state.workspace;
    if (!host || !workspace) return;
    host.replaceChildren();
    const locations = [["primary", "Header"], ["footer", "Footer"], ["mobile", "Smartphone"]];
    locations.forEach(([location, label]) => {
      const section = document.createElement("section"); section.className = "studio-nav-section";
      const heading = document.createElement("strong"); heading.textContent = label; section.append(heading);
      const rowData = workspace.navigation?.find(item => item.location === location)?.document || [];
      rowData.forEach(nav => { const row = document.createElement("div"); row.className = "studio-nav-row"; row.dataset.location = location; const labelInput = document.createElement("input"); labelInput.dataset.navLabel = ""; labelInput.value = nav.label || ""; labelInput.setAttribute("aria-label", `${label} Label`); const hrefInput = document.createElement("input"); hrefInput.dataset.navHref = ""; hrefInput.value = nav.href || ""; hrefInput.setAttribute("aria-label", `${label} Ziel`); const remove = document.createElement("button"); remove.type = "button"; remove.dataset.navRemove = ""; remove.textContent = "ENTFERNEN"; row.append(labelInput, hrefInput, remove); section.append(row); });
      if (!rowData.length) { const empty = document.createElement("div"); empty.className = "studio-empty"; empty.textContent = "Noch keine Links."; section.append(empty); }
      host.append(section);
    });
  }

  function renderWorkspace() {
    const workspace = state.workspace;
    if (!workspace) return;
    const design = workspace.design?.document || {};
    $("#studioDesignRevision").textContent = `Revision ${workspace.design?.revision || 0}`;
    $("#studioDesignBackground").value = design.background || "/assets/img/brand/cfs-site-background-r110.webp";
    $("#studioDesignLogo").value = design.logo || "/assets/img/brand/cfs-zockt-mark-clean-lossless.webp";
    $("#studioDesignFont").value = design.font_family || "Inter, system-ui, sans-serif";
    $("#studioDesignAccent").value = design.colors?.accent || "#18d7f0";
    $("#studioDesignSurface").value = design.colors?.surface || "#071a2a";
    $("#studioDesignText").value = design.colors?.text || "#f4fbff";
    $("#studioDesignMuted").value = design.colors?.muted || "#a7bfd2";
    $("#studioHeaderTitle").value = design.header?.title || "cfs_zockt";
    $("#studioFooterText").value = design.footer?.text || "Gaming. Streams. Designs.";
    renderNavigation();
    $("#studioMediaList").innerHTML = (workspace.media || []).length ? workspace.media.map(media => `<div class="studio-media-row"><img src="${escape(media.url)}" alt="${escape(media.alt_text)}"><span><strong>${escape(media.alt_text || media.asset_key)}</strong><small>${escape(media.url)}</small></span><div class="studio-media-actions"><button type="button" data-use-media="${escape(media.url)}">EINFÜGEN</button><button type="button" data-use-page-background="${escape(media.url)}">SEITE</button><button type="button" data-use-global-background="${escape(media.url)}">GLOBAL</button></div></div>`).join("") : "<div class=\"studio-empty\">Noch keine Website-Medien.</div>";
  }

  async function loadPages() {
    const data = await api("/api/admin/website-studio/pages");
    state.pages = data.pages || [];
    state.availablePages = data.available_pages || [];
    if (state.selected && !state.pages.some(page => page.id === state.selected.id)) state.selected = null;
    render();
    if (state.selected) await selectPage(state.selected.id); else notice(data.pages?.length ? "Seite auswählen oder neuen Entwurf anlegen." : "Noch keine Website-Studio-Seite vorhanden.");
  }

  async function loadWorkspace() {
    workspaceReady = api("/api/admin/website-studio/workspace").then(data => {
      state.workspace = data;
      renderWorkspace();
      return data;
    });
    return workspaceReady;
  }

  async function selectPage(id) {
    await workspaceReady;
    if (state.saving) { notice("Der aktuelle Entwurf wird noch gespeichert. Bitte warte vor dem Seitenwechsel.", true); return; }
    if (String(state.selected?.id || "") !== String(id) && hasUnsavedPageChanges() && !window.confirm("Der aktuelle Seitenentwurf enthält ungespeicherte Änderungen. Seite trotzdem wechseln und Änderungen verwerfen?")) return;
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(id)}`);
    state.selected = data.page;
    state.version = data.version || { revision: data.page.revision, document: emptyDocument() };
    state.lastSavedDocument = JSON.stringify(state.version.document);
    state.history = [JSON.stringify(state.version.document)];
    state.historyIndex = 0;
    state.selectedPath = null;
    notice(`Entwurf geladen: ${data.page.title}`);
    render();
  }

  function addComponent(type) {
    if (!state.version) return;
    state.version.document.children = state.version.document.children || [];
    state.version.document.children.push({ type, title: componentLabel(type), text: "Neue Komponente" });
    state.selectedPath = [state.version.document.children.length - 1];
    pushHistory();
    render();
  }

  function moveSelected(direction) {
    const path = state.selectedPath;
    if (!path?.length || !state.version) return;
    let parent = state.version.document;
    for (let index = 0; index < path.length - 1; index++) parent = parent.children[path[index]];
    const index = path.at(-1), next = index + direction;
    if (!Array.isArray(parent.children) || next < 0 || next >= parent.children.length) return;
    [parent.children[index], parent.children[next]] = [parent.children[next], parent.children[index]];
    state.selectedPath = path.slice(0, -1).concat(next);
    pushHistory();
    render();
  }

  function undo() { if (state.historyIndex <= 0) return; state.historyIndex--; state.version.document = JSON.parse(state.history[state.historyIndex]); render(); }
  function redo() { if (state.historyIndex >= state.history.length - 1) return; state.historyIndex++; state.version.document = JSON.parse(state.history[state.historyIndex]); render(); }

  async function save() {
    if (!state.selected || !state.version || state.saving) return false;
    const pageId = state.selected.id, expectedRevision = state.selected.revision;
    const submittedDocument = clone(state.version.document), submittedJson = JSON.stringify(submittedDocument);
    state.saving = true; applyControlState();
    try {
      const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(pageId)}`, { method: "PUT", body: JSON.stringify({ expected_revision: expectedRevision, document: submittedDocument }) });
      const changedDuringSave = JSON.stringify(state.version?.document) !== submittedJson;
      const persistedJson = JSON.stringify(data.version.document);
      state.selected = data.page;
      state.version = changedDuringSave ? { ...data.version, document: state.version.document } : data.version;
      state.lastSavedDocument = persistedJson;
      state.pages = state.pages.map(page => page.id === data.page.id ? data.page : page);
      if (!changedDuringSave) { state.history = [JSON.stringify(state.version.document)]; state.historyIndex = 0; }
      notice(changedDuringSave ? "Stand gespeichert. Weitere Änderungen bleiben als Entwurf offen; bitte erneut speichern." : "Entwurf gespeichert. Veröffentlichung bleibt ein separater Schritt.");
      render();
      return true;
    } finally { state.saving = false; applyControlState(); }
  }

  async function publish() {
    if (!state.selected || !window.confirm("Diesen aktuellen Entwurf lokal veröffentlichen?")) return;
    if (hasUnsavedPageChanges()) { notice("Bitte zuerst den aktuellen Entwurf speichern. Veröffentlicht wird nur der bestätigte Stand.", true); return; }
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}/publish`, { method: "POST", body: JSON.stringify({ expected_revision: state.selected.revision }) });
    state.selected = data.page; state.pages = state.pages.map(page => page.id === data.page.id ? data.page : page); notice("Entwurf veröffentlicht; externe Plattformaktionen wurden nicht ausgelöst."); render();
  }

  async function restoreVersion() {
    if (!state.selected) return;
    if (state.saving) { notice("Der aktuelle Entwurf wird noch gespeichert. Bitte warte vor dem Wiederherstellen.", true); return; }
    if (hasUnsavedPageChanges() && !window.confirm("Die ungespeicherten Änderungen verwerfen und eine frühere Revision wiederherstellen?")) return;
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}/versions`);
    const revision = window.prompt(`Welche Revision wiederherstellen? Verfügbar: ${(data.versions || []).map(item => item.revision).join(", ")}`);
    if (!revision) return;
    const result = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}/versions`, { method: "POST", body: JSON.stringify({ expected_revision: state.selected.revision, target_revision: Number(revision) }) });
    state.selected = result.page; state.version = result.version; state.lastSavedDocument = JSON.stringify(state.version.document); state.history = [state.lastSavedDocument]; state.historyIndex = 0; state.selectedPath = null; notice(`Revision ${revision} als neuer Entwurf wiederhergestellt.`); render();
  }

  function openNew() { $("#studioDialog").hidden = false; document.querySelector("#studioNewForm input")?.focus(); }

  async function createPage(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await api("/api/admin/website-studio/pages", { method: "POST", body: JSON.stringify({ slug: form.get("slug"), title: form.get("title"), document: emptyDocument() }) });
    $("#studioDialog").hidden = true; state.pages.unshift(data.page); await selectPage(data.page.id); render();
  }

  async function importPage(sourcePath) {
    const data = await api("/api/admin/website-studio/pages", { method: "POST", body: JSON.stringify({ source_path: sourcePath }) });
    state.pages.unshift(data.page); await selectPage(data.page.id); notice(`Bestehende Seite übernommen: ${data.page.title}`); render();
  }

  async function saveDesign() {
    const documentData = { background: $("#studioDesignBackground").value.trim(), logo: $("#studioDesignLogo").value.trim(), font_family: $("#studioDesignFont").value.trim(), colors: { accent: $("#studioDesignAccent").value.trim(), surface: $("#studioDesignSurface").value.trim(), text: $("#studioDesignText").value.trim(), muted: $("#studioDesignMuted").value.trim() }, header: { title: $("#studioHeaderTitle").value.trim(), show_logo: "true" }, footer: { text: $("#studioFooterText").value.trim() } };
    const saved = await api("/api/admin/website-studio/workspace", { method: "PUT", body: JSON.stringify({ design: { expected_revision: Number(state.workspace?.design?.revision || 0), document: documentData }, navigation: [] }) });
    state.workspace = saved; notice("Globaler Designentwurf gespeichert."); render(); renderNavigation();
  }

  async function restoreDesign() {
    $("#studioDesignBackground").value = originalDesign.background; $("#studioDesignLogo").value = originalDesign.logo; $("#studioDesignFont").value = originalDesign.font_family; $("#studioDesignAccent").value = originalDesign.colors.accent; $("#studioDesignSurface").value = originalDesign.colors.surface; $("#studioDesignText").value = originalDesign.colors.text; $("#studioDesignMuted").value = originalDesign.colors.muted; $("#studioHeaderTitle").value = originalDesign.header.title; $("#studioFooterText").value = originalDesign.footer.text;
    await saveDesign();
    notice("Ursprüngliches CFS-Design als neuer lokaler Entwurf gespeichert.");
  }

  async function saveNavigation() {
    const navigation = ["primary", "footer", "mobile"].map(location => { const current = (state.workspace?.navigation || []).find(item => item.location === location); const rows = [...document.querySelectorAll("#studioNavList .studio-nav-row[data-location='" + location + "']")].map(row => ({ label: row.querySelector("[data-nav-label]").value.trim(), href: row.querySelector("[data-nav-href]").value.trim(), visible: true })); return { location, expected_revision: Number(current?.revision || 0), document: rows }; });
    const saved = await api("/api/admin/website-studio/workspace", { method: "PUT", body: JSON.stringify({ navigation }) });
    state.workspace = saved; notice("Header-, Footer- und Smartphone-Navigation gespeichert."); render(); renderNavigation();
  }

  async function publishWorkspace() {
    const design = state.workspace?.design;
    const navigation = state.workspace?.navigation || [];
    if (!design || !window.confirm("Den aktuellen Design- und Navigationsentwurf lokal veröffentlichen?")) return;
    const data = await api("/api/admin/website-studio/workspace/publish", { method: "POST", body: JSON.stringify({
      design: { expected_revision: Number(design.revision || 0) },
      navigation: navigation.map(item => ({ location: item.location, expected_revision: Number(item.revision || 0) }))
    }) });
    state.workspace = data.workspace || state.workspace;
    notice("Design und Navigation atomar veröffentlicht; externe Plattformaktionen wurden nicht ausgelöst.");
    render();
    renderWorkspace();
  }

  async function uploadMedia() {
    const file = $("#studioMediaFile").files?.[0];
    if (!file) { notice("Bitte zuerst ein Bild auswählen.", true); return; }
    const response = await fetch("/api/admin/website-studio/media/upload", { method: "POST", credentials: "same-origin", headers: { "x-cfs-file-name": file.name, "x-cfs-alt-text": $("#studioMediaAlt").value.trim(), "origin": location.origin }, body: file });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { notice(data.error || "Bild konnte nicht gespeichert werden.", true); return; }
    state.workspace.media = [data.media, ...(state.workspace.media || [])]; $("#studioMediaFile").value = ""; $("#studioMediaAlt").value = ""; notice("Bild sicher als Website-Medium registriert."); renderWorkspace(); renderNavigation();
  }

  function addNavigationRow() {
    const host = $("#studioNavList");
    const location = $("#studioNavLocation").value;
    let section = [...host.querySelectorAll(".studio-nav-section")].find(item => item.querySelector("strong")?.textContent.toLowerCase().includes(location === "primary" ? "header" : location === "footer" ? "footer" : "smartphone"));
    if (!section) {
      renderNavigation();
      section = [...host.querySelectorAll(".studio-nav-section")].find(item => item.querySelector("strong")?.textContent.toLowerCase().includes(location === "primary" ? "header" : location === "footer" ? "footer" : "smartphone"));
    }
    if (!section) return;
    section.querySelector(".studio-empty")?.remove();
    const row = document.createElement("div"); row.className = "studio-nav-row"; row.dataset.location = location;
    row.innerHTML = "<input data-nav-label aria-label=\"Navigationslabel\" placeholder=\"Label\"><input data-nav-href aria-label=\"Navigationsziel\" placeholder=\"/pages/...\"><button data-nav-remove type=\"button\">ENTFERNEN</button>";
    section.append(row);
  }

  async function saveTemplate() {
    if (!state.version) return;
    const name = window.prompt("Name der Vorlage", state.selected?.title || "Meine Vorlage"); if (!name) return;
    const key = window.prompt("Technischer Vorlagen-Key", (state.selected?.slug || "vorlage") + "-template"); if (!key) return;
    await api("/api/admin/website-studio/templates", { method: "POST", body: JSON.stringify({ template_key: key, name, document: state.version.document }) });
    notice("Vorlage als Entwurf gespeichert.");
  }

  async function saveComponent() {
    const node = selectedNode(); if (!node) { notice("Bitte zuerst eine Komponente auswählen.", true); return; }
    const name = window.prompt("Name der Komponente", node.title || node.type); if (!name) return;
    const key = window.prompt("Technischer Komponenten-Key", node.type.replaceAll("_", "-") + "-custom"); if (!key) return;
    await api("/api/admin/website-studio/components", { method: "POST", body: JSON.stringify({ component_key: key, name, document: node }) });
    notice("Komponente als Entwurf gespeichert.");
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (!window.CFS) return;
    const me = await CFS.requireAuth();
    if (!me) return;
    if (!me.admin) { location.replace("/pages/dashboard.html"); return; }
    componentGroups.forEach(([groupLabel, types]) => {
      const group = document.createElement("section");
      group.className = "studio-component-group";
      const heading = document.createElement("h3");
      heading.textContent = groupLabel;
      group.append(heading);
      types.forEach(type => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.componentType = type;
        button.textContent = componentLabel(type);
        button.onclick = () => addComponent(type);
        group.append(button);
      });
      $("#studioComponents").append(group);
    });
    $("#studioRefresh").onclick = async () => {
      setEditorAvailability(false);
      try {
        await Promise.all([loadPages(), loadWorkspace()]);
        setEditorAvailability(true);
        notice(state.pages.length ? "Seite auswählen oder neuen Entwurf anlegen." : "Noch keine Website-Studio-Seite vorhanden.");
      } catch (error) {
        setEditorAvailability(false);
        notice(userFacingError(error), true);
      }
    };
    $("#studioNew").onclick = openNew;
    $("#studioDialogClose").onclick = () => $("#studioDialog").hidden = true;
    $("#studioNewForm").onsubmit = createPage;
    $("#studioUndo").onclick = undo; $("#studioRedo").onclick = redo; $("#studioSave").onclick = () => save().catch(() => {}); $("#studioPublish").onclick = () => publish().catch(() => {}); $("#studioVersions").onclick = () => restoreVersion().catch(() => {});
    $("#studioPreviewMode").onchange = event => { state.previewMode = event.target.value; render(); };
    $("#studioPageList").onclick = event => { const button = event.target.closest("[data-page-id]"); if (button) selectPage(button.dataset.pageId).catch(() => {}); };
    $("#studioExistingPages").onclick = event => { const button = event.target.closest("[data-import-page]"); if (button) importPage(button.dataset.importPage).catch(() => {}); };
    $("#studioCanvas").onclick = event => { const node = event.target.closest("[data-node-path]"); if (node) { try { state.selectedPath = JSON.parse(node.dataset.nodePath); render(); } catch {} } };
    $("#studioProperties").addEventListener("input", event => { const key = event.target.dataset.prop; if (!key || !state.selectedPath?.length) return; let node = state.version.document; for (let index = 0; index < state.selectedPath.length - 1; index++) node = node.children[state.selectedPath[index]]; node.children[state.selectedPath.at(-1)][key] = event.target.value; pushHistory(); });
    $("#studioProperties").onclick = event => { if (event.target.matches("[data-add-after]")) addComponent("text"); if (event.target.matches("[data-move-up]")) moveSelected(-1); if (event.target.matches("[data-move-down]")) moveSelected(1); if (event.target.matches("[data-remove-node]") && state.selectedPath?.length) { let parent = state.version.document; for (let index = 0; index < state.selectedPath.length - 1; index++) parent = parent.children[state.selectedPath[index]]; parent.children.splice(state.selectedPath.at(-1), 1); state.selectedPath = null; pushHistory(); render(); } };
    $("#studioPageBackground").onchange = event => { if (!state.version) return; const value = event.target.value.trim(); if (value) state.version.document.background = value; else delete state.version.document.background; pushHistory(); render(); };
    $("#studioDesignSave").onclick = () => saveDesign().catch(() => {}); $("#studioDesignRestore").onclick = () => restoreDesign().catch(() => {}); $("#studioNavAdd").onclick = addNavigationRow; $("#studioNavSave").onclick = () => saveNavigation().catch(() => {}); $("#studioWorkspacePublish").onclick = () => publishWorkspace().catch(() => {}); $("#studioMediaUpload").onclick = () => uploadMedia().catch(() => {}); $("#studioSaveTemplate").onclick = () => saveTemplate().catch(() => {}); $("#studioSaveComponent").onclick = () => saveComponent().catch(() => {});
    $("#studioNavList").onclick = event => { if (event.target.matches("[data-nav-remove]")) { event.target.closest(".studio-nav-row").remove(); } };
    $("#studioMediaList").onclick = event => {
      const button = event.target.closest("[data-use-media], [data-use-page-background], [data-use-global-background]");
      if (!button) return;
      const url = button.dataset.useMedia || button.dataset.usePageBackground || button.dataset.useGlobalBackground;
      if (button.hasAttribute("data-use-page-background")) {
        if (!state.version) return notice("Bitte zuerst eine Seite auswählen.", true);
        state.version.document.background = url;
        pushHistory(); render(); notice("Bild als Seitenhintergrund gesetzt. Bitte Entwurf speichern.");
        return;
      }
      if (button.hasAttribute("data-use-global-background")) {
        $("#studioDesignBackground").value = url;
        notice("Bild als globaler Hintergrund ausgewählt. Bitte Designentwurf speichern.");
        return;
      }
      const node = selectedNode();
      if (node?.type === "image") { node.src = url; pushHistory(); render(); notice("Bild im Entwurf eingesetzt. Bitte Entwurf speichern."); }
    };
    setEditorAvailability(false);
    try {
      await Promise.all([loadPages(), loadWorkspace()]);
      setEditorAvailability(true);
      notice(state.pages.length ? "Seite auswählen oder neuen Entwurf anlegen." : "Noch keine Website-Studio-Seite vorhanden.");
    } catch (error) {
      setEditorAvailability(false);
      notice(userFacingError(error), true);
    }
  });
})();


(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const state = { pages: [], selected: null, version: null, history: [], historyIndex: -1, selectedPath: null, workspace: null, previewMode: "desktop" };
  const components = ["section", "container", "heading", "text", "image", "button", "card", "hero", "divider", "notice", "product_grid", "community", "platform_stats", "creator_tool_link"];
  const escape = value => window.CFS?.escape ? CFS.escape(String(value ?? "")) : String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[character]));
  const clone = value => JSON.parse(JSON.stringify(value));

  function notice(message, bad = false) {
    const element = $("#studioNotice");
    if (!element) return;
    element.textContent = message;
    element.classList.toggle("is-error", Boolean(bad));
  }

  async function api(url, options = {}) {
    try { return await CFS.json(url, options); }
    catch (error) { notice(error.message || "Website-Studio-Anfrage fehlgeschlagen.", true); throw error; }
  }

  function emptyDocument() { return { version: 1, children: [{ type: "hero", title: "Neue Website-Seite", text: "Sicherer Entwurf im Website Studio." }] }; }

  function selectedNode() {
    let node = state.version?.document;
    for (const index of state.selectedPath || []) node = node?.children?.[index] ?? node?.items?.[index];
    return node;
  }

  function pushHistory() {
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(JSON.stringify(state.version.document));
    state.historyIndex = state.history.length - 1;
    $("#studioSave").disabled = false;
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
    else inner = `<h3>${escape(node.title || node.type.replaceAll("_", " "))}</h3>`;
    if (Array.isArray(node.children)) inner += node.children.map((child, index) => renderNode(child, path.concat(index))).join("");
    return `<div class="${className}" data-node-path="${escape(JSON.stringify(path))}">${inner}</div>`;
  }

  function render() {
    const page = state.selected;
    const documentData = state.version?.document;
    $("#studioPageCount").textContent = String(state.pages.length);
    $("#studioPageList").innerHTML = state.pages.length ? state.pages.map(item => `<button class="studio-page-item${item.id === page?.id ? " active" : ""}" data-page-id="${escape(item.id)}"><span><strong>${escape(item.title)}</strong><small>/${escape(item.slug)}</small></span><small>${escape(item.status)}</small></button>`).join("") : "<div class=\"studio-empty\">Keine Website-Seiten angelegt.</div>";
    $("#studioCanvasTitle").textContent = page?.title || "Keine Seite ausgewählt";
    $("#studioRevision").textContent = page ? `Revision ${page.revision} · ${page.status}` : "–";
    const design = state.workspace?.design?.document || {};
    const canvas = $("#studioCanvas");
    canvas.innerHTML = documentData ? `<div class="studio-canvas-preview ${state.previewMode}" data-canvas-root>${(documentData.children || []).map((node, index) => renderNode(node, [index])).join("") || "<div class=\"studio-empty\">Leerer Entwurf. Komponente hinzufügen.</div>"}</div>` : "<div class=\"studio-empty\">Wähle eine Seite oder lege einen Entwurf an.</div>";
    const preview = canvas.querySelector(".studio-canvas-preview");
    if (preview && design.background) preview.style.backgroundImage = `linear-gradient(145deg,rgba(3,12,23,.84),rgba(7,29,44,.84)),url("${String(design.background).replaceAll('"', "")}")`;
    $("#studioSave").disabled = !page || !state.version;
    $("#studioPublish").disabled = !page || !state.version;
    $("#studioVersions").disabled = !page;
    $("#studioUndo").disabled = state.historyIndex <= 0;
    $("#studioRedo").disabled = state.historyIndex < 0 || state.historyIndex >= state.history.length - 1;
    renderProperties();
    renderWorkspace();
  }

  function renderProperties() {
    const node = selectedNode(), host = $("#studioProperties");
    if (!node) { host.innerHTML = "<div class=\"studio-empty\">Komponente im Canvas auswählen.</div>"; return; }
    host.innerHTML = `<div class="studio-selected-type">${escape(node.type)}</div><label>Titel<input data-prop="title" value="${escape(node.title || "")}"></label><label>Text<textarea data-prop="text">${escape(node.text || node.description || "")}</textarea></label>${["button", "image"].includes(node.type) ? `<label>${node.type === "image" ? "Bildpfad" : "Ziel"}<input data-prop="${node.type === "image" ? "src" : "href"}" value="${escape(node[node.type === "image" ? "src" : "href"] || "")}"></label>` : ""}<div class="studio-property-actions"><button class="btn" data-add-after type="button">KOMPONENTE DANACH</button><button class="btn" data-move-up type="button">NACH OBEN</button><button class="btn" data-move-down type="button">NACH UNTEN</button><button class="btn danger" data-remove-node type="button">ENTFERNEN</button></div>`;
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
    $("#studioNavList").innerHTML = (workspace.navigation || []).filter(item => item.location === "primary").flatMap(item => (item.document || []).map((nav, index) => `<div class="studio-nav-row" data-location="primary" data-index="${index}"><input data-nav-label value="${escape(nav.label)}" aria-label="Navigationslabel"><input data-nav-href value="${escape(nav.href)}" aria-label="Navigationsziel"><button data-nav-remove type="button">ENTFERNEN</button></div>`)).join("") || "<div class=\"studio-empty\">Noch keine Primärnavigation gespeichert.</div>";
    $("#studioMediaList").innerHTML = (workspace.media || []).length ? workspace.media.map(media => `<div class="studio-media-row"><img src="${escape(media.url)}" alt="${escape(media.alt_text)}"><span><strong>${escape(media.alt_text || media.asset_key)}</strong><small>${escape(media.url)}</small></span><button type="button" data-use-media="${escape(media.url)}">EINFÜGEN</button></div>`).join("") : "<div class=\"studio-empty\">Noch keine Website-Medien.</div>";
  }

  async function loadPages() {
    const data = await api("/api/admin/website-studio/pages");
    state.pages = data.pages || [];
    if (state.selected && !state.pages.some(page => page.id === state.selected.id)) state.selected = null;
    render();
    if (state.selected) await selectPage(state.selected.id); else notice(data.pages?.length ? "Seite auswählen oder neuen Entwurf anlegen." : "Noch keine Website-Studio-Seite vorhanden.");
  }

  async function loadWorkspace() {
    state.workspace = await api("/api/admin/website-studio/workspace");
    renderWorkspace();
  }

  async function selectPage(id) {
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(id)}`);
    state.selected = data.page;
    state.version = data.version || { revision: data.page.revision, document: emptyDocument() };
    state.history = [JSON.stringify(state.version.document)];
    state.historyIndex = 0;
    state.selectedPath = null;
    notice(`Entwurf geladen: ${data.page.title}`);
    render();
  }

  function addComponent(type) {
    if (!state.version) return;
    state.version.document.children = state.version.document.children || [];
    state.version.document.children.push({ type, title: type.replaceAll("_", " "), text: "Neue Komponente" });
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
    if (!state.selected || !state.version) return;
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}`, { method: "PUT", body: JSON.stringify({ expected_revision: state.selected.revision, document: state.version.document }) });
    state.selected = data.page; state.version = data.version; state.history = [JSON.stringify(state.version.document)]; state.historyIndex = 0; state.pages = state.pages.map(page => page.id === data.page.id ? data.page : page);
    notice("Entwurf gespeichert. Veröffentlichung bleibt ein separater Schritt."); render();
  }

  async function publish() {
    if (!state.selected || !window.confirm("Diesen aktuellen Entwurf lokal veröffentlichen?")) return;
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}/publish`, { method: "POST", body: JSON.stringify({ expected_revision: state.selected.revision }) });
    state.selected = data.page; state.pages = state.pages.map(page => page.id === data.page.id ? data.page : page); notice("Entwurf veröffentlicht; externe Plattformaktionen wurden nicht ausgelöst."); render();
  }

  async function restoreVersion() {
    if (!state.selected) return;
    const data = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}/versions`);
    const revision = window.prompt(`Welche Revision wiederherstellen? Verfügbar: ${(data.versions || []).map(item => item.revision).join(", ")}`);
    if (!revision) return;
    const result = await api(`/api/admin/website-studio/pages/${encodeURIComponent(state.selected.id)}/versions`, { method: "POST", body: JSON.stringify({ expected_revision: state.selected.revision, target_revision: Number(revision) }) });
    state.selected = result.page; state.version = result.version; state.history = [JSON.stringify(state.version.document)]; state.historyIndex = 0; state.selectedPath = null; notice(`Revision ${revision} als neuer Entwurf wiederhergestellt.`); render();
  }

  function openNew() { $("#studioDialog").hidden = false; document.querySelector("#studioNewForm input")?.focus(); }

  async function createPage(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await api("/api/admin/website-studio/pages", { method: "POST", body: JSON.stringify({ slug: form.get("slug"), title: form.get("title"), document: emptyDocument() }) });
    $("#studioDialog").hidden = true; state.pages.unshift(data.page); await selectPage(data.page.id); render();
  }

  async function saveDesign() {
    const documentData = { background: $("#studioDesignBackground").value.trim(), logo: $("#studioDesignLogo").value.trim(), font_family: $("#studioDesignFont").value.trim(), colors: { accent: $("#studioDesignAccent").value.trim() } };
    const saved = await api("/api/admin/website-studio/workspace", { method: "PUT", body: JSON.stringify({ design: { expected_revision: Number(state.workspace?.design?.revision || 0), document: documentData }, navigation: [] }) });
    state.workspace = saved; notice("Globaler Designentwurf gespeichert."); render();
  }

  async function saveNavigation() {
    const current = (state.workspace?.navigation || []).find(item => item.location === "primary");
    const rows = [...document.querySelectorAll("#studioNavList .studio-nav-row")].map(row => ({ label: row.querySelector("[data-nav-label]").value.trim(), href: row.querySelector("[data-nav-href]").value.trim(), visible: true }));
    const saved = await api("/api/admin/website-studio/workspace", { method: "PUT", body: JSON.stringify({ navigation: [{ location: "primary", expected_revision: Number(current?.revision || 0), document: rows }] }) });
    state.workspace = saved; notice("Primärnavigation gespeichert."); render();
  }

  async function uploadMedia() {
    const file = $("#studioMediaFile").files?.[0];
    if (!file) { notice("Bitte zuerst ein Bild auswählen.", true); return; }
    const response = await fetch("/api/admin/website-studio/media/upload", { method: "POST", credentials: "same-origin", headers: { "x-cfs-file-name": file.name, "x-cfs-alt-text": $("#studioMediaAlt").value.trim(), "origin": location.origin }, body: file });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { notice(data.error || "Bild konnte nicht gespeichert werden.", true); return; }
    state.workspace.media = [data.media, ...(state.workspace.media || [])]; $("#studioMediaFile").value = ""; $("#studioMediaAlt").value = ""; notice("Bild sicher als Website-Medium registriert."); renderWorkspace();
  }

  function addNavigationRow() {
    const host = $("#studioNavList");
    if (host.querySelector(".studio-empty")) host.replaceChildren();
    const row = document.createElement("div"); row.className = "studio-nav-row"; row.dataset.location = "primary";
    row.innerHTML = "<input data-nav-label aria-label=\"Navigationslabel\" placeholder=\"Label\"><input data-nav-href aria-label=\"Navigationsziel\" placeholder=\"/pages/...\"><button data-nav-remove type=\"button\">ENTFERNEN</button>";
    host.append(row);
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (!window.CFS) return;
    const me = await CFS.requireAuth();
    if (!me) return;
    if (!me.admin) { location.replace("/pages/dashboard.html"); return; }
    components.forEach(type => { const button = document.createElement("button"); button.type = "button"; button.textContent = type.replaceAll("_", " "); button.onclick = () => addComponent(type); $("#studioComponents").append(button); });
    $("#studioRefresh").onclick = () => Promise.all([loadPages(), loadWorkspace()]).catch(() => {});
    $("#studioNew").onclick = openNew;
    $("#studioDialogClose").onclick = () => $("#studioDialog").hidden = true;
    $("#studioNewForm").onsubmit = createPage;
    $("#studioUndo").onclick = undo; $("#studioRedo").onclick = redo; $("#studioSave").onclick = () => save().catch(() => {}); $("#studioPublish").onclick = () => publish().catch(() => {}); $("#studioVersions").onclick = () => restoreVersion().catch(() => {});
    $("#studioPreviewMode").onchange = event => { state.previewMode = event.target.value; render(); };
    $("#studioPageList").onclick = event => { const button = event.target.closest("[data-page-id]"); if (button) selectPage(button.dataset.pageId).catch(() => {}); };
    $("#studioCanvas").onclick = event => { const node = event.target.closest("[data-node-path]"); if (node) { try { state.selectedPath = JSON.parse(node.dataset.nodePath); render(); } catch {} } };
    $("#studioProperties").addEventListener("input", event => { const key = event.target.dataset.prop; if (!key || !state.selectedPath?.length) return; let node = state.version.document; for (let index = 0; index < state.selectedPath.length - 1; index++) node = node.children[state.selectedPath[index]]; node.children[state.selectedPath.at(-1)][key] = event.target.value; pushHistory(); });
    $("#studioProperties").onclick = event => { if (event.target.matches("[data-add-after]")) addComponent("text"); if (event.target.matches("[data-move-up]")) moveSelected(-1); if (event.target.matches("[data-move-down]")) moveSelected(1); if (event.target.matches("[data-remove-node]") && state.selectedPath?.length) { let parent = state.version.document; for (let index = 0; index < state.selectedPath.length - 1; index++) parent = parent.children[state.selectedPath[index]]; parent.children.splice(state.selectedPath.at(-1), 1); state.selectedPath = null; pushHistory(); render(); } };
    $("#studioDesignSave").onclick = () => saveDesign().catch(() => {}); $("#studioNavAdd").onclick = addNavigationRow; $("#studioNavSave").onclick = () => saveNavigation().catch(() => {}); $("#studioMediaUpload").onclick = () => uploadMedia().catch(() => {});
    $("#studioNavList").onclick = event => { if (event.target.matches("[data-nav-remove]")) { event.target.closest(".studio-nav-row").remove(); } };
    $("#studioMediaList").onclick = event => { const button = event.target.closest("[data-use-media]"); const node = selectedNode(); if (button && node?.type === "image") { node.src = button.dataset.useMedia; pushHistory(); render(); notice("Bild im Entwurf eingesetzt. Bitte Entwurf speichern."); } };
    try { await Promise.all([loadPages(), loadWorkspace()]); } catch {}
  });
})();

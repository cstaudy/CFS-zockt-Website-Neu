(() => {
  "use strict";
  const source = "/assets/data/cfs-design-library.json";
  const assetVersion = "palette-grade-2-20261228";
  const versioned = path => `${path}?v=${assetVersion}`;
  const defaultKey = "cfs.designLibrary.default.v1";
  let catalogPromise;

  function slug(value) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value || "")); }
  async function catalog() {
    if (!catalogPromise) catalogPromise = fetch(source, { credentials: "same-origin", cache: "force-cache" }).then(async response => {
      if (!response.ok) throw new Error("Die CFS-Designbibliothek ist gerade nicht erreichbar.");
      const data = await response.json();
      if (data?.kind !== "cfs-design-library" || data?.counts?.designs !== 31 || data?.counts?.variants !== 496 || !Array.isArray(data.designs_list)) throw new Error("Der CFS-Designkatalog ist unvollständig.");
      const variants = data.designs_list.flatMap(row => row.variants || []);
      if (data.designs_list.length !== 31 || variants.length !== 496 || variants.some(row => typeof row.background !== "string" || !row.background.startsWith("/assets/img/cfs-design-library/backgrounds/") || typeof row.preview !== "string")) throw new Error("Für mindestens eine CFS-Farbvariante fehlt der vollständige Hintergrund.");
      return data;
    });
    return catalogPromise;
  }
  function getDefault(data) {
    try {
      const saved = JSON.parse(localStorage.getItem(defaultKey) || "null");
      const design = data.designs_list.find(row => row.id === saved?.design_id);
      const variant = design?.variants.find(row => row.id === saved?.color_id);
      if (!design || !variant) return null;
      const settings = saved?.background_settings || {};
      return { design_id: design.id, color_id: variant.id, background_settings: { scale: Math.max(100, Math.min(180, Number(settings.scale) || 100)), x: Math.max(0, Math.min(100, Number(settings.x) || 0)), y: Math.max(0, Math.min(100, Number(settings.y) || 0)), locked: settings.locked === true } };
    } catch { return null; }
  }
  function saveDefault(choice) {
    try { localStorage.setItem(defaultKey, JSON.stringify({ design_id: choice.design_id, color_id: choice.color_id, background_settings: choice.background_settings || {} })); return true; }
    catch { return false; }
  }
  async function mount(host, options = {}) {
    if (!(host instanceof HTMLElement)) throw new TypeError("Designauswahl benötigt einen gültigen Bereich.");
    const data = await catalog();
    host.replaceChildren();
    const section = document.createElement("section");
    section.className = "cfs-design-library-picker";
    section.setAttribute("aria-label", "CFS-Designbibliothek");
    section.innerHTML = `<div class="cfs-design-library-head"><div><span class="cfs-design-library-eyebrow">ZENTRALE DESIGNBIBLIOTHEK</span><h3>Hintergründe</h3><p>31 CFS-Designs · 16 vollständige Farbvarianten je Design. Nur die aktive Variante wird groß geladen.</p></div></div><div class="cfs-design-library-fields"><label>Design<select data-design aria-label="CFS-Design"></select></label><label>Farbvariante<select data-color aria-label="Farbvariante"></select></label></div><div class="cfs-design-library-design-grid" data-design-grid aria-label="Alle 31 CFS-Designs"></div><div class="cfs-design-library-variant-grid" data-variant-grid aria-label="16 Farbvarianten"></div><fieldset class="cfs-design-library-crop"><legend>Bildposition und Zuschnitt</legend><label>Zoom <output data-scale-value></output><input type="range" min="100" max="180" step="1" value="100" data-scale></label><label>Horizontal <output data-x-value></output><input type="range" min="0" max="100" step="1" value="50" data-position-x></label><label>Vertikal <output data-y-value></output><input type="range" min="0" max="100" step="1" value="50" data-position-y></label><button type="button" data-lock aria-pressed="false">Hintergrund sperren</button></fieldset><figure class="cfs-design-library-preview"><img data-preview loading="lazy" alt="Grafischer Hintergrund der ausgewählten Variante"><figcaption data-caption></figcaption></figure><div class="cfs-design-library-actions"><button type="button" data-apply>Auf aktuelles Projekt anwenden</button><button type="button" data-default>Als Standarddesign speichern</button><button type="button" data-reset>Hintergrund entfernen</button></div><p class="cfs-design-library-status" data-status role="status" aria-live="polite"></p>`;
    host.append(section);
    const designSelect = section.querySelector("[data-design]");
    const colorSelect = section.querySelector("[data-color]");
    const designGrid = section.querySelector("[data-design-grid]");
    const variantGrid = section.querySelector("[data-variant-grid]");
    const scaleInput = section.querySelector("[data-scale]");
    const xInput = section.querySelector("[data-position-x]");
    const yInput = section.querySelector("[data-position-y]");
    const lockButton = section.querySelector("[data-lock]");
    const crop = { scale: 100, x: 50, y: 50, locked: false };
    const preview = section.querySelector("[data-preview]");
    const caption = section.querySelector("[data-caption]");
    const status = section.querySelector("[data-status]");
    const applyButton = section.querySelector("[data-apply]");
    const defaultButton = section.querySelector("[data-default]");
    const resetButton = section.querySelector("[data-reset]");
    for (const design of data.designs_list) {
      designSelect.add(new Option(`${design.name} · ${design.collection}`, design.id));
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "cfs-design-library-design";
      tile.dataset.designTile = design.id;
      tile.setAttribute("aria-label", `Design ${design.name} auswählen`);
      const image = document.createElement("img");
      image.loading = "lazy";
      image.src = versioned(design.variants.find(row => row.id === design.default_color)?.preview || design.variants[0]?.preview || "");
      image.alt = "";
      const label = document.createElement("span");
      label.textContent = design.name;
      tile.append(image, label);
      designGrid.append(tile);
    }
    function current() {
      const design = data.designs_list.find(row => row.id === designSelect.value) || data.designs_list[0];
      const variant = design.variants.find(row => row.id === colorSelect.value) || design.variants[0];
      return { design, variant, design_id: design.id, color_id: variant.id, background: variant.background, background_settings: { ...crop } };
    }
    function renderColor(selected) {
      const design = data.designs_list.find(row => row.id === designSelect.value) || data.designs_list[0];
      colorSelect.replaceChildren();
      for (const variant of design.variants) colorSelect.add(new Option(variant.name, variant.id));
      colorSelect.value = design.variants.some(row => row.id === selected) ? selected : design.default_color;
      variantGrid.replaceChildren();
      for (const variant of design.variants) {
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "cfs-design-library-variant";
        tile.dataset.colorTile = variant.id;
        tile.setAttribute("aria-label", `${variant.name} auswählen`);
        tile.title = variant.name;
        const image = document.createElement("img");
        image.loading = "lazy";
        image.src = versioned(variant.preview);
        image.alt = "";
        const label = document.createElement("span");
        label.textContent = variant.name;
        tile.append(image, label);
        variantGrid.append(tile);
      }
      renderPreview();
      renderTiles();
    }
    function setCrop(value = {}) {
      crop.scale = Math.max(100, Math.min(180, Number(value.scale) || 100));
      crop.x = Math.max(0, Math.min(100, Number(value.x) || 0));
      crop.y = Math.max(0, Math.min(100, Number(value.y) || 0));
      crop.locked = value.locked === true;
      scaleInput.value = String(crop.scale); xInput.value = String(crop.x); yInput.value = String(crop.y);
      lockButton.setAttribute("aria-pressed", String(crop.locked));
      lockButton.textContent = crop.locked ? "Hintergrund entsperren" : "Hintergrund sperren";
      for (const input of [scaleInput, xInput, yInput]) input.disabled = crop.locked;
      renderPreview();
    }
    function renderTiles() {
      designGrid.querySelectorAll("[data-design-tile]").forEach(tile => {
        const selected = tile.dataset.designTile === designSelect.value;
        tile.classList.toggle("active", selected);
        tile.setAttribute("aria-pressed", String(selected));
      });
      variantGrid.querySelectorAll("[data-color-tile]").forEach(tile => {
        const selected = tile.dataset.colorTile === colorSelect.value;
        tile.classList.toggle("active", selected);
        tile.setAttribute("aria-pressed", String(selected));
      });
    }
    function renderPreview() {
      const { design, variant } = current();
      preview.src = variant.preview;
      preview.alt = `${design.name} in ${variant.name}`;
      preview.style.objectPosition = `${crop.x}% ${crop.y}%`;
      preview.style.transform = `scale(${crop.scale / 100})`;
      section.querySelector("[data-scale-value]").textContent = `${crop.scale} %`;
      section.querySelector("[data-x-value]").textContent = `${crop.x} %`;
      section.querySelector("[data-y-value]").textContent = `${crop.y} %`;
      caption.textContent = `${design.name} · ${variant.name} · Akzent ${variant.accent}`;
      renderTiles();
    }
    const initial = options.initial || getDefault(data) || {};
    setCrop(initial.background_settings || options.backgroundSettings || {});
    designSelect.value = data.designs_list.some(row => row.id === initial.design_id) ? initial.design_id : data.designs_list[0].id;
    renderColor(initial.color_id);
    designSelect.addEventListener("change", () => renderColor());
    colorSelect.addEventListener("change", renderPreview);
    scaleInput.addEventListener("input", () => { crop.scale = Number(scaleInput.value); renderPreview(); });
    xInput.addEventListener("input", () => { crop.x = Number(xInput.value); renderPreview(); });
    yInput.addEventListener("input", () => { crop.y = Number(yInput.value); renderPreview(); });
    lockButton.addEventListener("click", () => setCrop({ ...crop, locked: !crop.locked }));
    designGrid.addEventListener("click", event => {
      const tile = event.target.closest("[data-design-tile]");
      if (!tile) return;
      designSelect.value = tile.dataset.designTile;
      renderColor();
    });
    variantGrid.addEventListener("click", event => {
      const tile = event.target.closest("[data-color-tile]");
      if (!tile) return;
      colorSelect.value = tile.dataset.colorTile;
      renderPreview();
    });
    applyButton.addEventListener("click", async () => {
      applyButton.disabled = true;
      try { await options.onApply?.(current()); status.textContent = "Design auf das aktuelle Projekt angewendet. Speichere das Projekt, um die Auswahl dauerhaft zu übernehmen."; }
      catch (error) { status.textContent = error?.message || "Design konnte nicht angewendet werden."; }
      finally { applyButton.disabled = false; }
    });
    defaultButton.addEventListener("click", () => {
      const choice = current();
      if (!saveDefault(choice)) { status.textContent = "Der Standard konnte in diesem Browser nicht gespeichert werden."; return; }
      options.onDefault?.(choice);
      status.textContent = "Standarddesign auf diesem Gerät gespeichert. Es wird für neue Projekte vorgeschlagen.";
    });
    resetButton.addEventListener("click", async () => {
      try { await options.onReset?.(); status.textContent = "Projekt auf die Gestaltung ohne CFS-Bibliotheksauswahl zurückgesetzt."; }
      catch (error) { status.textContent = error?.message || "Designauswahl konnte nicht zurückgesetzt werden."; }
    });
    return { current, getDefault: () => getDefault(data), set: choice => { if (!choice) return; designSelect.value = choice.design_id; renderColor(choice.color_id); }, data };
  }
  window.CFSDesignLibrary = Object.freeze({ catalog, getDefault, mount, saveDefault, validSlug: slug });
})();

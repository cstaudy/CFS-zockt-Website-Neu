(() => {
  "use strict";
  const source = "/assets/data/cfs-design-library.json";
  const defaultKey = "cfs.designLibrary.default.v1";
  let catalogPromise;

  function slug(value) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value || "")); }
  async function catalog() {
    if (!catalogPromise) catalogPromise = fetch(source, { credentials: "same-origin", cache: "force-cache" }).then(async response => {
      if (!response.ok) throw new Error("Die CFS-Designbibliothek ist gerade nicht erreichbar.");
      const data = await response.json();
      if (data?.kind !== "cfs-design-library" || data?.counts?.designs !== 31 || data?.counts?.variants !== 496 || !Array.isArray(data.designs_list)) throw new Error("Der CFS-Designkatalog ist unvollständig.");
      return data;
    });
    return catalogPromise;
  }
  function getDefault(data) {
    try {
      const saved = JSON.parse(localStorage.getItem(defaultKey) || "null");
      const design = data.designs_list.find(row => row.id === saved?.design_id);
      const variant = design?.variants.find(row => row.id === saved?.color_id);
      return design && variant ? { design_id: design.id, color_id: variant.id } : null;
    } catch { return null; }
  }
  function saveDefault(choice) {
    try { localStorage.setItem(defaultKey, JSON.stringify(choice)); return true; }
    catch { return false; }
  }
  async function mount(host, options = {}) {
    if (!(host instanceof HTMLElement)) throw new TypeError("Designauswahl benötigt einen gültigen Bereich.");
    const data = await catalog();
    host.replaceChildren();
    const section = document.createElement("section");
    section.className = "cfs-design-library-picker";
    section.setAttribute("aria-label", "CFS-Designbibliothek");
    section.innerHTML = `<div class="cfs-design-library-head"><div><span class="cfs-design-library-eyebrow">ZENTRALE DESIGNBIBLIOTHEK</span><h3>CFS-Design auswählen</h3><p>31 vorhandene Designs mit 16 bereitgestellten Farbvarianten. Die Auswahl wird im aktuellen Projekt gespeichert.</p></div></div><div class="cfs-design-library-fields"><label>Design<select data-design aria-label="CFS-Design"></select></label><label>Farbvariante<select data-color aria-label="Farbvariante"></select></label></div><figure class="cfs-design-library-preview"><img data-preview loading="lazy" alt="Vorschau des ausgewählten CFS-Designs"><figcaption data-caption></figcaption></figure><div class="cfs-design-library-actions"><button type="button" data-apply>Auf aktuelles Projekt anwenden</button><button type="button" data-default>Als Standarddesign speichern</button><button type="button" data-reset>Designauswahl zurücksetzen</button></div><p class="cfs-design-library-status" data-status role="status" aria-live="polite"></p>`;
    host.append(section);
    const designSelect = section.querySelector("[data-design]");
    const colorSelect = section.querySelector("[data-color]");
    const preview = section.querySelector("[data-preview]");
    const caption = section.querySelector("[data-caption]");
    const status = section.querySelector("[data-status]");
    const applyButton = section.querySelector("[data-apply]");
    const defaultButton = section.querySelector("[data-default]");
    const resetButton = section.querySelector("[data-reset]");
    for (const design of data.designs_list) designSelect.add(new Option(`${design.name} · ${design.collection}`, design.id));
    function current() {
      const design = data.designs_list.find(row => row.id === designSelect.value) || data.designs_list[0];
      const variant = design.variants.find(row => row.id === colorSelect.value) || design.variants[0];
      return { design, variant, design_id: design.id, color_id: variant.id };
    }
    function renderColor(selected) {
      const design = data.designs_list.find(row => row.id === designSelect.value) || data.designs_list[0];
      colorSelect.replaceChildren();
      for (const variant of design.variants) colorSelect.add(new Option(variant.name, variant.id));
      colorSelect.value = design.variants.some(row => row.id === selected) ? selected : design.default_color;
      renderPreview();
    }
    function renderPreview() {
      const { design, variant } = current();
      preview.src = variant.preview;
      preview.alt = `${design.name} in ${variant.name}`;
      caption.textContent = `${design.name} · ${variant.name} · Akzent ${variant.accent}`;
    }
    const initial = options.initial || getDefault(data) || {};
    designSelect.value = data.designs_list.some(row => row.id === initial.design_id) ? initial.design_id : data.designs_list[0].id;
    renderColor(initial.color_id);
    designSelect.addEventListener("change", () => renderColor());
    colorSelect.addEventListener("change", renderPreview);
    applyButton.addEventListener("click", async () => {
      applyButton.disabled = true;
      try { await options.onApply?.(current()); status.textContent = "Design auf das aktuelle Projekt angewendet. Speichere das Projekt, um die Auswahl dauerhaft zu übernehmen."; }
      catch (error) { status.textContent = error?.message || "Design konnte nicht angewendet werden."; }
      finally { applyButton.disabled = false; }
    });
    defaultButton.addEventListener("click", () => {
      const choice = current();
      if (!saveDefault({ design_id: choice.design_id, color_id: choice.color_id })) { status.textContent = "Der Standard konnte in diesem Browser nicht gespeichert werden."; return; }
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

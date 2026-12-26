(function () {
  "use strict";
  const mount = document.getElementById("ub65Mount");
  if (!mount) return;
  const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const panel = document.createElement("section");
  panel.className = "cfs-design-integration";
  panel.setAttribute("aria-labelledby", "cfsDesignIntegrationTitle");
  panel.innerHTML = `<header><div><span>STUDIO-ÜBERGREIFENDER WORKFLOW</span><h2 id="cfsDesignIntegrationTitle">Gemeinsamer Design-Arbeitsbereich</h2><p>Wähle ein Widget aus deinem Bundle und bearbeite es direkt hier mit dem vorhandenen Widget-Studio-Editor.</p></div><button type="button" data-cfs-widget-refresh>Widgets aktualisieren</button></header>
    <div data-cfs-design-library aria-label="CFS-Designbibliothek"></div>
    <div class="cfs-design-integration-controls"><label>Eigenes Widget<select data-cfs-widget-select><option value="">Widget auswählen …</option></select></label><button type="button" data-cfs-widget-create>Leeres Widget erstellen</button><button type="button" data-cfs-widget-attach>Zum Bundle hinzufügen</button></div>
    <p class="cfs-design-integration-status" role="status" aria-live="polite" data-cfs-widget-status>Widget-Projekte werden geladen …</p><div class="cfs-design-widget-list" data-cfs-widget-list></div>
    <section class="cfs-design-editor" data-cfs-design-editor hidden aria-label="Widget im gemeinsamen Arbeitsbereich bearbeiten"><header><div><span>GEMEINSAMER ARBEITSBEREICH</span><strong data-cfs-design-editor-title>Widget bearbeiten</strong><small>Änderungen werden über den bestehenden Widget-Studio-Speicher im Creator-Konto gesichert.</small></div><button type="button" data-cfs-widget-editor-close>Editor schließen</button></header><iframe title="Widget im gemeinsamen Design-Arbeitsbereich" data-cfs-widget-editor-frame loading="lazy" referrerpolicy="same-origin"></iframe></section>
    <small>Bundle-Verweise bleiben kontogebunden und werden mit „Im Creator-Konto speichern“ im Bundle gesichert. Statische OBS-Exporte enthalten keine dynamischen Live-Widgets.</small>`;
  mount.querySelector(".ub65-work-area")?.append(panel);
  const select = panel.querySelector("[data-cfs-widget-select]");
  const status = panel.querySelector("[data-cfs-widget-status]");
  const list = panel.querySelector("[data-cfs-widget-list]");
  const editor = panel.querySelector("[data-cfs-design-editor]");
  const editorFrame = panel.querySelector("[data-cfs-widget-editor-frame]");
  const editorTitle = panel.querySelector("[data-cfs-design-editor-title]");
  let busy = false;
  let designLibraryMounted = false;
  let statusRevision = 0;
  let activeWidgetId = "";
  async function mountDesignLibrary() {
    if (designLibraryMounted || !window.CFSDesignLibrary || !window.CFSUniversalBuilder) return;
    const host = panel.querySelector("[data-cfs-design-library]");
    if (!host) return;
    const current = snapshot();
    const initial = current?.settings?.cfs_design_id ? { design_id: current.settings.cfs_design_id, color_id: current.settings.cfs_design_color, background_settings: { scale: current.settings.cfs_background_scale, x: current.settings.cfs_background_x, y: current.settings.cfs_background_y, locked: current.settings.cfs_background_locked } } : undefined;
    try {
      const picker = await window.CFSDesignLibrary.mount(host, {
        initial,
        onApply(choice) {
          window.CFSUniversalBuilder.settings({ accent: choice.variant.accent, cfs_design_id: choice.design_id, cfs_design_color: choice.color_id, cfs_background_scale: choice.background_settings.scale, cfs_background_x: choice.background_settings.x, cfs_background_y: choice.background_settings.y, cfs_background_locked: choice.background_settings.locked });
        },
        onDefault(choice) {
          window.CFSUniversalBuilder.settings({ accent: choice.variant.accent, cfs_design_id: choice.design_id, cfs_design_color: choice.color_id, cfs_background_scale: choice.background_settings.scale, cfs_background_x: choice.background_settings.x, cfs_background_y: choice.background_settings.y, cfs_background_locked: choice.background_settings.locked });
        },
        onReset() { window.CFSUniversalBuilder.settings({ cfs_design_id: "", cfs_design_color: "", cfs_background_scale: 100, cfs_background_x: 50, cfs_background_y: 50, cfs_background_locked: false }); }
      });
      const saved = picker.getDefault();
      if (!current?.bundleId && saved) {
        const design = picker.data.designs_list.find(row => row.id === saved.design_id);
        const variant = design?.variants.find(row => row.id === saved.color_id);
        if (design && variant) window.CFSUniversalBuilder.settings({ accent: variant.accent, cfs_design_id: design.id, cfs_design_color: variant.id, cfs_background_scale: saved.background_settings?.scale ?? 100, cfs_background_x: saved.background_settings?.x ?? 50, cfs_background_y: saved.background_settings?.y ?? 50, cfs_background_locked: saved.background_settings?.locked === true });
      }
      designLibraryMounted = true;
    } catch (error) {
      host.textContent = error?.message || "CFS-Designbibliothek konnte nicht geladen werden.";
    }
  }
  function snapshot() { return window.CFSUniversalBuilder?.snapshot?.() || null; }
  function openEditor(widget) {
    if (!widget?.id) return;
    activeWidgetId = String(widget.id);
    editorTitle.textContent = `${widget.name || "Widget bearbeiten"} · vorhandener Editor`;
    const nextSrc = `/pages/widget-studio.html?widget=${encodeURIComponent(activeWidgetId)}&from=design-studio&embed=design-studio`;
    if (editorFrame.getAttribute("src") !== nextSrc) editorFrame.src = nextSrc;
    editor.hidden = false;
    editor.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function render() {
    const data = snapshot();
    if (!data?.ready) return;
    const widgets = data.widgets || [];
    const attached = data.widget_refs || [];
    const selected = select.value;
    select.innerHTML = `<option value="">Widget auswählen …</option>` + widgets.map(widget => `<option value="${safe(widget.id)}">${safe(widget.name)} · ${safe(widget.status || "Entwurf")}</option>`).join("");
    if (widgets.some(widget => String(widget.id) === selected)) select.value = selected;
    list.innerHTML = attached.length ? attached.map(ref => {
      const current = widgets.find(widget => String(widget.id) === String(ref.widget_id));
      const name = current?.name || ref.name || "Nicht mehr verfügbares Widget";
      const version = current?.version ?? ref.version;
      return `<article><div><strong>${safe(name)}</strong><small>${current ? `Version ${safe(version)} · ${safe(current.status || "Entwurf")}` : "Widget nicht verfügbar · gespeicherte Referenz bleibt erhalten"}</small></div><button type="button" data-cfs-widget-edit="${safe(ref.widget_id)}" ${current ? "" : "disabled"}>Im Arbeitsbereich bearbeiten</button><button type="button" data-cfs-widget-remove="${safe(ref.widget_id)}" aria-label="${safe(name)} aus Bundle entfernen">Entfernen</button></article>`;
    }).join("") : `<p>Noch keine Widget-Referenzen in diesem Bundle.</p>`;
    if (activeWidgetId && !attached.some(ref => String(ref.widget_id) === activeWidgetId)) {
      activeWidgetId = "";
      editor.hidden = true;
      editorFrame.removeAttribute("src");
    }
    list.querySelectorAll("[data-cfs-widget-remove]").forEach(button => button.addEventListener("click", () => {
      try { window.CFSUniversalBuilder.detachWidget(button.dataset.cfsWidgetRemove); status.textContent = "Referenz entfernt. Bundle speichern, um die Änderung dauerhaft zu übernehmen."; render(); }
      catch (error) { status.textContent = error.message; }
    }));
    list.querySelectorAll("[data-cfs-widget-edit]").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.cfsWidgetEdit;
      if (!attached.some(ref => String(ref.widget_id) === id)) return;
      openEditor(widgets.find(widget => String(widget.id) === id));
    }));
  }
  async function act(work) {
    if (busy) return;
    busy = true;
    panel.querySelectorAll("button").forEach(button => { button.disabled = true; });
    try { await work(); render(); }
    catch (error) { status.textContent = error?.message || "Aktion fehlgeschlagen."; }
    finally { busy = false; panel.querySelectorAll("button").forEach(button => { button.disabled = false; }); }
  }
  panel.querySelector("[data-cfs-widget-refresh]").addEventListener("click", () => act(async () => {
    await window.CFSUniversalBuilder.refreshWidgets();
    status.textContent = "Widget-Projekte wurden aktualisiert.";
  }));
  panel.querySelector("[data-cfs-widget-attach]").addEventListener("click", () => act(async () => {
    if (!select.value) throw new Error("Bitte zuerst ein Widget auswählen.");
    window.CFSUniversalBuilder.attachWidget(select.value);
    status.textContent = "Widget hinzugefügt. Bundle speichern, damit die Referenz erhalten bleibt.";
  }));
  panel.querySelector("[data-cfs-widget-create]").addEventListener("click", () => act(async () => {
    const widget = await window.CFSUniversalBuilder.createWidget("Mein Design-Widget");
    window.CFSUniversalBuilder.attachWidget(widget.id);
    openEditor(widget);
    status.textContent = "Widget erstellt und dem Bundle zugeordnet. Bearbeite es hier und speichere anschließend das Bundle.";
  }));
  panel.querySelector("[data-cfs-widget-editor-close]").addEventListener("click", () => {
    editor.hidden = true;
    activeWidgetId = "";
    editorFrame.removeAttribute("src");
  });
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== editorFrame.contentWindow) return;
    const data = event.data;
    if (!data || data.type !== "cfs:widget-saved" || String(data.widgetId) !== activeWidgetId) return;
    const current = snapshot();
    if (!current?.widget_refs?.some(ref => String(ref.widget_id) === activeWidgetId)) return;
    const refreshRevision = ++statusRevision;
    status.textContent = "Widget im Creator-Konto gespeichert. Änderungen am Bundle bitte separat speichern.";
    void window.CFSUniversalBuilder.refreshWidgets().then(render).catch(() => {
      if (statusRevision === refreshRevision) status.textContent = "Widget wurde gespeichert; die Bundle-Übersicht konnte nicht aktualisiert werden.";
    });
  });
  window.addEventListener("cfs:builder-save-started", () => {
    statusRevision += 1;
    status.textContent = "Bundle wird gespeichert …";
  });
  window.addEventListener("cfs:builder-save-failed", () => {
    statusRevision += 1;
    status.textContent = "Bundle nicht gespeichert. Prüfe die Builder-Fehlermeldung und versuche es erneut.";
  });
  window.addEventListener("cfs:builder-save-succeeded", () => {
    statusRevision += 1;
    status.textContent = "Bundle wurde erfolgreich gespeichert.";
  });
  window.addEventListener("cfs:builder-ready", () => { render(); void mountDesignLibrary(); });
  window.addEventListener("cfs:builder-changed", render);
  window.addEventListener("cfs:builder-session-expired", () => { select.replaceChildren(); list.replaceChildren(); editor.hidden = true; editorFrame.removeAttribute("src"); status.textContent = "Sitzung abgelaufen. Bitte erneut anmelden."; });
  if (window.CFSUniversalBuilder?.snapshot?.().ready) { render(); void mountDesignLibrary(); }
})();

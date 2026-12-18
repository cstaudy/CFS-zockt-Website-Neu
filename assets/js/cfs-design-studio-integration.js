(function () {
  "use strict";
  const mount = document.getElementById("ub65Mount");
  if (!mount) return;
  const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const panel = document.createElement("section");
  panel.className = "cfs-design-integration";
  panel.setAttribute("aria-labelledby", "cfsDesignIntegrationTitle");
  panel.innerHTML = `<header><div><span>STUDIO-ÜBERGREIFENDER WORKFLOW</span><h2 id="cfsDesignIntegrationTitle">Widgets in diesem Bundle</h2><p>Widget Studio bleibt der Editor. Dieses Bundle speichert sichere Verweise auf deine Widgets.</p></div><button type="button" data-cfs-widget-refresh>Widgets aktualisieren</button></header>
    <div class="cfs-design-integration-controls"><label>Eigenes Widget<select data-cfs-widget-select><option value="">Widget auswählen …</option></select></label><button type="button" data-cfs-widget-create>Leeres Widget erstellen</button><button type="button" data-cfs-widget-attach>Zum Bundle hinzufügen</button></div>
    <p class="cfs-design-integration-status" role="status" aria-live="polite" data-cfs-widget-status>Widget-Projekte werden geladen …</p><div class="cfs-design-widget-list" data-cfs-widget-list></div>
    <small>Referenzen bleiben kontogebunden und werden mit „Im Creator-Konto speichern“ im Bundle gesichert. Der statische OBS-ZIP-Export enthält weiterhin keine dynamischen Live-Widgets.</small>`;
  mount.querySelector(".ub65-work-area")?.append(panel);
  const select = panel.querySelector("[data-cfs-widget-select]");
  const status = panel.querySelector("[data-cfs-widget-status]");
  const list = panel.querySelector("[data-cfs-widget-list]");
  let busy = false;
  function snapshot() { return window.CFSUniversalBuilder?.snapshot?.() || null; }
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
      const href = `/pages/widget-studio.html?widget=${encodeURIComponent(ref.widget_id)}&from=design-studio`;
      return `<article><div><strong>${safe(name)}</strong><small>${current ? `Version ${safe(version)} · ${safe(current.status || "Entwurf")}` : "Widget nicht verfügbar · gespeicherte Referenz bleibt erhalten"}</small></div><a href="${href}" target="_blank" rel="noopener">Im Widget Studio bearbeiten</a><button type="button" data-cfs-widget-remove="${safe(ref.widget_id)}" aria-label="${safe(name)} aus Bundle entfernen">Entfernen</button></article>`;
    }).join("") : `<p>Noch keine Widget-Referenzen in diesem Bundle.</p>`;
    list.querySelectorAll("[data-cfs-widget-remove]").forEach(button => button.addEventListener("click", () => {
      try { window.CFSUniversalBuilder.detachWidget(button.dataset.cfsWidgetRemove); status.textContent = "Referenz entfernt. Bundle speichern, um die Änderung dauerhaft zu übernehmen."; render(); }
      catch (error) { status.textContent = error.message; }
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
    status.textContent = "Leeres Widget erstellt und zugeordnet. Öffne den Editor in einem neuen Tab; nach dem Speichern hier das Bundle sichern.";
  }));
  window.addEventListener("cfs:builder-ready", render);
  window.addEventListener("cfs:builder-changed", render);
  window.addEventListener("cfs:builder-session-expired", () => { select.replaceChildren(); list.replaceChildren(); status.textContent = "Sitzung abgelaufen. Bitte erneut anmelden."; });
  if (window.CFSUniversalBuilder?.snapshot?.().ready) render();
})();

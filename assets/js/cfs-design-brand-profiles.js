(() => {
  "use strict";
  const fields = { accent: "Akzent", text_color: "Textfarbe", background: "Hintergrund", font_family: "Schrift" };
  let profiles = [], version = null, ready = false, busy = false;
  const endpoint = "/api/creator/brand-profiles";
  function mount() {
    const host = document.querySelector(".cfs-design-integration");
    if (!host || document.getElementById("cfsBrandProfiles")) return;
    const panel = document.createElement("section");
    panel.id = "cfsBrandProfiles";
    panel.innerHTML = `<h3>Meine Marke</h3><p>Farb- und Schriftprofile im Creator-Konto speichern und gezielt auf dieses Bundle anwenden.</p>
      <label>Markenprofil <select data-profile><option value="">Neues Profil</option></select></label>
      <label>Profilname <input data-name maxlength="80" placeholder="Meine Marke"></label>
      <fieldset><legend>Beim Anwenden übernehmen</legend>${Object.entries(fields).map(([key, label]) => `<label><input type="checkbox" value="${key}" checked> ${label}</label>`).join("")}</fieldset>
      <div class="cfs-design-integration-controls"><button type="button" data-save>Aktuelle Gestaltung als Profil speichern</button>
      <button type="button" data-apply>Ausgewählte Eigenschaften anwenden</button><button type="button" data-delete>Profil löschen</button></div>
      <p role="status" aria-live="polite" data-status>Profile werden geladen …</p>`;
    host.append(panel);
    const select = panel.querySelector("[data-profile]"), name = panel.querySelector("[data-name]"), status = panel.querySelector("[data-status]");
    const buttons = [...panel.querySelectorAll("button")];
    function render(selected = "") {
      select.replaceChildren(new Option("Neues Profil", ""));
      for (const profile of profiles) select.add(new Option(profile.name, profile.id));
      select.value = profiles.some(p => p.id === selected) ? selected : "";
      name.value = profiles.find(p => p.id === select.value)?.name || "";
      buttons.forEach(button => { button.disabled = !ready || busy; });
    }
    async function request(body) {
      const response = await fetch(endpoint, { credentials: "same-origin", ...(body ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
      const data = await response.json();
      if (!response.ok || !data.ok || !data.valid || !Array.isArray(data.profiles)) throw new Error(response.status === 409 ? "Profile wurden zwischenzeitlich geändert. Bitte neu laden." : "Markenprofile konnten nicht gespeichert oder geladen werden.");
      profiles = data.profiles; version = data.version; ready = true;
    }
    async function run(action) {
      if (busy) return;
      busy = true; render(select.value);
      try { await action(); } catch (error) { status.textContent = error.message; }
      finally { busy = false; buttons.forEach(button => { button.disabled = !ready; }); }
    }
    select.addEventListener("change", () => { name.value = profiles.find(p => p.id === select.value)?.name || ""; });
    panel.querySelector("[data-save]").addEventListener("click", () => {
      const selected = select.value, title = name.value.trim();
      void run(async () => {
        if (!title) throw new Error("Bitte einen Profilnamen eingeben.");
        const settings = window.CFSUniversalBuilder?.snapshot().settings || {};
        const id = selected || crypto.randomUUID();
        const profile = { id, name: title, accent: settings.accent, text_color: settings.text_color, background: settings.background, font_family: settings.font_family };
        const next = [...profiles.filter(p => p.id !== id), profile];
        await request({ profiles: next, expected_version: version }); render(id); status.textContent = "Markenprofil gespeichert.";
      });
    });
    panel.querySelector("[data-apply]").addEventListener("click", () => {
      const profile = profiles.find(p => p.id === select.value);
      if (!profile) { status.textContent = "Bitte ein Profil auswählen."; return; }
      const patch = {};
      panel.querySelectorAll("input[type=checkbox]:checked").forEach(input => { patch[input.value] = profile[input.value]; });
      window.CFSUniversalBuilder?.settings(patch);
      status.textContent = "Ausgewählte Eigenschaften übernommen. Bundle bei Bedarf speichern.";
    });
    panel.querySelector("[data-delete]").addEventListener("click", () => {
      const id = select.value;
      if (!id || !confirm("Dieses Markenprofil endgültig löschen? Gespeicherte Bundles bleiben unverändert.")) return;
      void run(async () => { await request({ profiles: profiles.filter(p => p.id !== id), expected_version: version }); render(); status.textContent = "Markenprofil gelöscht."; });
    });
    buttons.forEach(button => { button.disabled = true; });
    request().then(() => { render(); status.textContent = "Markenprofile geladen."; }).catch(error => { status.textContent = error.message; });
  }
  window.addEventListener("cfs:builder-ready", mount);
})();

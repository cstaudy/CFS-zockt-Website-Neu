(() => {
  const form = document.getElementById("creator-invite-admin-form");
  if (!form) return;
  const cohort = document.getElementById("creator-invite-cohort");
  const email = document.getElementById("creator-invite-email");
  const status = document.getElementById("creator-invite-admin-status");
  const panel = document.getElementById("creator-invite-panel");
  const gate = document.getElementById("creator-invite-gate");
  const gateStatus = document.getElementById("creator-invite-gate-status");
  let gateOpen = false, elevated = false;
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...options,
      headers: { "content-type": "application/json", ...(typeof CFS !== "undefined" && CFS.csrfToken?.() ? { "X-CSRF-Token": CFS.csrfToken() } : {}), ...(options.headers || {}) } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "ERROR");
    return data;
  }
  async function refreshGate() {
    const data = await request("/api/admin/owner-beta/testers");
    gateOpen = data.invitation_gate?.approved === true;
    gate.textContent = gateOpen ? "Einladungsphase stoppen" : "Einladungsphase freigeben";
    gate.disabled = !elevated;
    gateStatus.textContent = (gateOpen ? "Persönliche Einladungen freigegeben." : "Persönliche Einladungen gesperrt.") +
      (elevated ? "" : " Bitte zuerst den Admin-Schutz entsperren.");
  }
  (async () => {
    try {
      const elevation = await request("/api/admin/creator-suite/elevation");
      if (!elevation.ok) return;
      elevated = elevation.active === true;
      await refreshGate();
      panel.hidden = false;
    } catch { /* Leave the panel hidden without verified admin access. */ }
  })();
  gate.addEventListener("click", async () => {
    if (!elevated) return;
    const phrase = gateOpen ? "BETA STOPPEN" : "BETA STARTEN";
    if (prompt("Zur Bestätigung " + phrase + " eingeben.") !== phrase) return;
    gate.disabled = true;
    try {
      await request("/api/admin/owner-beta/invitation-gate", { method: "PUT", body: JSON.stringify({ approved: !gateOpen, confirmation: phrase }) });
      await refreshGate();
    } catch { gateStatus.textContent = "Freigabe fehlgeschlagen. Admin-Schutz erneut prüfen."; gate.disabled = !elevated; }
  });
  document.getElementById("creator-invite-load").addEventListener("click", async () => {
    try {
      const data = await request("/api/admin/creator-suite/release-operations");
      cohort.replaceChildren(new Option("Gruppe auswählen", ""));
      for (const item of data.cohorts?.items || []) if (item.status === "active") cohort.add(new Option(item.name, item.id));
      status.textContent = cohort.options.length > 1 ? "Aktive Gruppen geladen." : "Keine aktive Gruppe vorhanden. Gruppe in Creator Control anlegen.";
    } catch { status.textContent = "Gruppen nicht verfügbar. Admin-Schutz prüfen."; }
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!confirm("Persönliche Einladung an " + email.value + " senden?")) return;
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      await request("/api/admin/creator-invitations", { method: "POST", body: JSON.stringify({ email: email.value, cohort_id: cohort.value }) });
      status.textContent = "Einladung an den Maildienst übergeben."; email.value = "";
    } catch (error) {
      const messages = { BETA_INVITATIONS_DISABLED: "Bitte zuerst die private Einladungsphase freigeben.",
        ADMIN_REAUTH_REQUIRED: "Bitte den Admin-Schutz erneut entsperren.",
        USE_EXISTING_ACCOUNT_APPROVAL: "Konto vorhanden. Bitte über die Gruppenverwaltung freigeben.",
        BETA_COHORT_INACTIVE: "Die Gruppe ist nicht aktiv.", INVITATION_RATE_LIMITED: "Zu viele Einladungen an diese Adresse." };
      status.textContent = messages[error.message] || "Einladung konnte nicht versandt werden. Bitte Konfiguration prüfen.";
    } finally { button.disabled = false; }
  });
})();

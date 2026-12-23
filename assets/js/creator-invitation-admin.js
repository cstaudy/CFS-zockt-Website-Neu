(() => {
  const form = document.getElementById("creator-invite-admin-form");
  if (!form) return;
  const cohort = document.getElementById("creator-invite-cohort");
  const email = document.getElementById("creator-invite-email");
  const status = document.getElementById("creator-invite-admin-status");
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...options,
      headers: { "content-type": "application/json", ...(options.headers || {}) } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "ERROR");
    return data;
  }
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

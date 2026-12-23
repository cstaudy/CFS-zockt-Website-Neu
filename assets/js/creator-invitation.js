(() => {
  const form = document.getElementById("creator-invitation-form");
  const status = document.getElementById("creator-invitation-status");
  const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
  history.replaceState(null, "", location.pathname);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    form.hidden = true;
    status.textContent = "Bitte öffne den vollständigen persönlichen Einladungslink erneut.";
    return;
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(form);
    if (data.get("password") !== data.get("confirmation")) { status.textContent = "Die Passwörter stimmen nicht überein."; return; }
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const response = await fetch("/api/creator/invitations/accept", { method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: JSON.stringify({ token,
          display_name: data.get("display_name"), password: data.get("password"),
          terms_accepted: data.has("terms_accepted"), privacy_acknowledged: data.has("privacy_acknowledged"),
          beta_acknowledged: data.has("beta_acknowledged"), age_18_confirmed: data.has("age_18_confirmed") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "ERROR");
      form.hidden = true; status.textContent = "Konto erstellt. Du kannst dich jetzt anmelden.";
    } catch (error) {
      status.textContent = error.message === "INVITATION_INVALID_OR_EXPIRED" ? "Einladung ungültig oder abgelaufen. Bitte eine neue Einladung anfordern."
        : error.message === "EMAIL_ALREADY_REGISTERED" ? "Dieses Konto existiert bereits. Bitte den Betreiber um Freigabe des bestehenden Kontos."
          : "Konto konnte nicht erstellt werden. Bitte Angaben prüfen oder den Betreiber kontaktieren.";
    } finally { button.disabled = false; }
  });
})();

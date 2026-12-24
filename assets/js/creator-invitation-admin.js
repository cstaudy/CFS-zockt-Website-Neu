(() => {
  const panel = document.getElementById("creator-invite-panel");
  if (!panel) return;
  const $ = id => document.getElementById(id);
  const gate = $("creator-invite-gate"), gateStatus = $("creator-invite-gate-status");
  const status = $("creator-invite-admin-status"), groupList = $("creator-invite-groups");
  const rowsHost = $("creator-invite-rows"), accessResults = $("creator-access-results");
  const modal = $("creator-invite-confirm"), modalText = $("creator-invite-confirm-text");
  const modalPhraseWrap = $("creator-invite-confirm-phrase-wrap"), modalPhrase = $("creator-invite-confirm-phrase");
  let gateOpen = false, elevated = false, data = { invitations: [], access_grants: [], cohorts: [] }, pending = null;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const dateText = value => value ? new Date(value).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }) : "—";
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...options,
      headers: { "content-type": "application/json", ...(typeof CFS !== "undefined" && CFS.csrfToken?.() ? { "X-CSRF-Token": CFS.csrfToken() } : {}), ...(options.headers || {}) } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "REQUEST_FAILED");
    return result;
  }
  function showConfirm(message, action, phrase = "") {
    pending = action;
    modalText.textContent = message;
    modalPhraseWrap.hidden = !phrase;
    modalPhrase.required = Boolean(phrase);
    modalPhrase.value = "";
    $("creator-invite-confirm-submit").textContent = phrase ? "Bestätigen" : "Fortfahren";
    if (typeof modal.showModal === "function") modal.showModal();
    else status.textContent = "Dieser Browser unterstützt den Bestätigungsdialog nicht. Aktion wurde nicht ausgeführt.";
  }
  function renderCohorts() {
    const active = data.cohorts.filter(item => item.status === "active");
    for (const id of ["creator-invite-cohort", "creator-invite-bulk-cohort"]) {
      const select = $(id), previous = select.value;
      select.replaceChildren(new Option("Ohne Gruppe · individueller Zugang", ""));
      for (const item of active) select.add(new Option(item.name, item.id));
      if (active.some(item => item.id === previous)) select.value = previous;
    }
    groupList.innerHTML = data.cohorts.length ? data.cohorts.map(item => {
      const next = item.status === "active" ? "paused" : "active";
      const actionLabel = item.status === "active" ? "Pausieren" : "Aktivieren";
      return `<div class="cia-row"><div class="cia-row-main"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.status)} · erstellt ${escapeHtml(dateText(item.created_at))}</span></div><div class="cia-row-actions"><button type="button" data-cohort-id="${escapeHtml(item.id)}" data-cohort-status="${next}">${actionLabel}</button><button type="button" class="cia-danger" data-cohort-id="${escapeHtml(item.id)}" data-cohort-status="closed">Schließen</button></div></div>`;
    }).join("") : '<p class="cia-empty">Noch keine Gruppen angelegt.</p>';
  }
  function renderInvitations() {
    const q = $("creator-invite-search").value.trim().toLowerCase();
    const filter = $("creator-invite-filter").value;
    const items = data.invitations.filter(item => (filter === "all" || item.status === filter) &&
      (!q || [item.display_name, item.email, item.cohort_name].some(value => String(value || "").toLowerCase().includes(q))));
    rowsHost.innerHTML = items.length ? items.map(item => {
      const actions = item.status === "pending" || item.status === "expired"
        ? `<button type="button" data-invitation-action="resend" data-invitation-id="${escapeHtml(item.id)}">Erneut senden</button>${item.status === "pending" ? `<button type="button" class="cia-danger" data-invitation-action="revoke" data-invitation-id="${escapeHtml(item.id)}">Widerrufen</button>` : ""}`
        : "—";
      const accessLabel = ({ not_accepted: "Noch nicht freigegeben", active: "Aktiv", suspended: "Gesperrt", inactive: "Nicht aktiv" })[item.access_status] || item.access_status;
      return `<tr><td><strong>${escapeHtml(item.display_name || "Noch nicht registriert")}</strong><small>${escapeHtml(item.email)}</small></td><td>${escapeHtml(item.cohort_name || "Einzelzugang")}</td><td>${escapeHtml(dateText(item.created_at))}</td><td>${escapeHtml(dateText(item.expires_at))}</td><td><span class="cia-badge" data-state="${escapeHtml(item.status)}">${escapeHtml(({ pending: "Offen", accepted: "Angenommen", expired: "Abgelaufen", revoked: "Widerrufen" })[item.status] || item.status)}</span></td><td><span class="cia-badge" data-state="${escapeHtml(item.access_status)}">${escapeHtml(accessLabel)}</span></td><td><div class="cia-row-actions">${actions}</div></td></tr>`;
    }).join("") : '<tr><td colspan="6"><span class="cia-empty">Keine passenden Einladungen.</span></td></tr>';
  }
  function renderGrants() {
    const grants = data.access_grants;
    const host = $("creator-access-grants");
    host.innerHTML = grants.length ? `<h4>Verwaltete Einzelzugänge</h4>` + grants.map(item => {
      const active = item.status === "active" && (!item.expires_at || new Date(item.expires_at) > new Date());
      return `<div class="cia-row"><div class="cia-row-main"><strong>${escapeHtml(item.display_name || item.email)}</strong><span>${escapeHtml(item.email)} · ${active ? "Aktiv" : "Gesperrt"}</span><small>${item.expires_at ? `Ablauf ${escapeHtml(dateText(item.expires_at))}` : "Kein Ablaufdatum"}</small></div><div class="cia-row-actions"><button type="button" class="${active ? "cia-danger" : ""}" data-access-account="${escapeHtml(item.account_id)}" data-access-status="${active ? "suspended" : "active"}">${active ? "Zugang sperren" : "90 Tage freigeben"}</button></div></div>`;
    }).join("") : '<p class="cia-empty">Noch keine Einzelzugänge verwaltet.</p>';
  }
  async function refresh() {
    try {
      const [elevation, result] = await Promise.all([
        request("/api/admin/creator-suite/elevation"),
        request("/api/admin/creator-invitations")
      ]);
      elevated = elevation.active === true;
      data = result;
      gateOpen = result.invitation_gate?.approved === true;
      gate.textContent = gateOpen ? "Einladungsphase stoppen" : "Einladungsphase freigeben";
      gate.disabled = !elevated;
      gateStatus.textContent = (gateOpen ? "Einzelne Einladungen sind freigegeben." : "Einladungen sind gesperrt.") + (elevated ? "" : " Admin-Schutz zuerst entsperren.");
      for (const formId of ["creator-invite-admin-form", "creator-invite-bulk-form", "creator-invite-group-form"]) $(formId).querySelectorAll("button[type=submit]").forEach(button => { button.disabled = !elevated; });
      panel.querySelectorAll("[data-invitation-action], [data-cohort-id], [data-access-account]").forEach(button => { button.disabled = !elevated; });
      panel.hidden = false;
      if (location.hash === "#creator-invite-panel") requestAnimationFrame(() => panel.scrollIntoView({ behavior: "auto", block: "start" }));
      renderCohorts(); renderInvitations(); renderGrants();
    } catch { panel.hidden = true; }
  }
  function splitEmails(value) {
    return [...new Set(String(value || "").split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
  }
  $("creator-invite-confirm-form").addEventListener("submit", async event => {
    event.preventDefault();
    const phrase = modalPhraseWrap.hidden ? "" : modalPhrase.value.trim();
    if (pending?.phrase && phrase !== pending.phrase) { modalPhrase.setCustomValidity("Bitte gib die angezeigte Bestätigung exakt ein."); modalPhrase.reportValidity(); return; }
    modalPhrase.setCustomValidity("");
    const action = pending; pending = null; modal.close();
    try { await action?.run(); await refresh(); }
    catch (error) { status.textContent = `Aktion fehlgeschlagen: ${error.message}`; }
  });
  $("creator-invite-confirm-cancel").addEventListener("click", () => { pending = null; modal.close(); });
  modal.addEventListener("close", () => { pending = null; modalPhrase.value = ""; });
  gate.addEventListener("click", () => {
    if (!elevated) return;
    const approved = !gateOpen, phrase = approved ? "BETA STARTEN" : "BETA STOPPEN";
    showConfirm(`Private Einladungsphase ${approved ? "freigeben" : "stoppen"}? Gib ${phrase} zur Bestätigung ein.`, {
      phrase, run: () => request("/api/admin/owner-beta/invitation-gate", { method: "PUT", body: JSON.stringify({ approved, confirmation: phrase }) })
    }, phrase);
  });
  $("creator-invite-admin-form").addEventListener("submit", event => {
    event.preventDefault();
    const email = $("creator-invite-email").value.trim(), cohortId = $("creator-invite-cohort").value || null;
    showConfirm(`Einladung an ${email} senden? Der einmalige Link läuft nach 24 Stunden ab.`, {
      run: async () => { await request("/api/admin/creator-invitations", { method: "POST", body: JSON.stringify({ email, cohort_id: cohortId }) }); status.textContent = "Einladung an den Maildienst übergeben."; event.target.reset(); }
    });
  });
  $("creator-invite-bulk-form").addEventListener("submit", event => {
    event.preventDefault();
    const emails = splitEmails($("creator-invite-bulk-emails").value), cohortId = $("creator-invite-bulk-cohort").value || null;
    if (!emails.length || emails.length > 50) { status.textContent = "Bitte 1 bis 50 gültige E-Mail-Adressen eingeben."; return; }
    showConfirm(`${emails.length} Einladungen an die angezeigten Adressen senden?`, {
      run: async () => { const result = await request("/api/admin/creator-invitations/bulk", { method: "POST", body: JSON.stringify({ emails, cohort_id: cohortId }) }); status.textContent = `${result.sent} an den Maildienst übergeben, ${result.failed} fehlgeschlagen. Zustellung ist damit noch nicht bestätigt.`; event.target.reset(); }
    });
  });
  $("creator-invite-group-form").addEventListener("submit", event => {
    event.preventDefault();
    const name = $("creator-invite-group-name").value.trim(), target = Number($("creator-invite-group-size").value || 5);
    showConfirm(`Gruppe „${name}“ als Entwurf anlegen?`, {
      run: async () => { await request("/api/admin/creator-suite/release-cohorts", { method: "POST", body: JSON.stringify({ name, stage: "pilot", target_testers: target, status: "draft" }) }); event.target.reset(); status.textContent = "Gruppe als Entwurf angelegt. Aktivierung erfolgt separat."; }
    });
  });
  groupList.addEventListener("click", event => {
    const button = event.target.closest("[data-cohort-id]");
    if (!button) return;
    const { cohortId, cohortStatus } = button.dataset, cohort = data.cohorts.find(item => item.id === cohortId);
    showConfirm(`Gruppe „${cohort?.name || "Creator"}“ auf ${cohortStatus} setzen? Einladungen prüfen den Gruppenstatus beim Einlösen.`, {
      run: () => request(`/api/admin/creator-suite/release-cohorts/${encodeURIComponent(cohortId)}`, { method: "PATCH", body: JSON.stringify({ status: cohortStatus }) })
    });
  });
  rowsHost.addEventListener("click", event => {
    const button = event.target.closest("[data-invitation-action]");
    if (!button) return;
    const item = data.invitations.find(row => row.id === button.dataset.invitationId);
    const action = button.dataset.invitationAction;
    showConfirm(`${action === "resend" ? "Neue Einladung an" : "Offene Einladung für"} ${item?.email || "diese Person"} ${action === "resend" ? "senden? Der alte Link wird ersetzt." : "widerrufen?"}`, {
      run: async () => { await request(`/api/admin/creator-invitations/${encodeURIComponent(button.dataset.invitationId)}/${action}`, { method: "POST", body: "{}" }); status.textContent = action === "resend" ? "Neue Einladung an den Maildienst übergeben." : "Einladung widerrufen."; }
    });
  });
  let searchTimer;
  $("creator-access-search").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      const q = $("creator-access-search").value.trim();
      if (q.length < 3) { accessResults.replaceChildren(); return; }
      try {
        const result = await request(`/api/admin/creator-access?q=${encodeURIComponent(q)}`);
        accessResults.innerHTML = result.accounts.map(item => {
          const active = item.grant_status === "active" && (!item.expires_at || new Date(item.expires_at) > new Date());
          return `<div class="cia-row"><div class="cia-row-main"><strong>${escapeHtml(item.display_name || item.email)}</strong><span>${escapeHtml(item.email)} · ${item.email_verified_at ? "E-Mail bestätigt" : "Nicht bestätigt"}</span><small>${active ? "Einzelzugang aktiv" : "Kein aktiver Einzelzugang"}${item.expires_at ? ` · Ablauf ${escapeHtml(dateText(item.expires_at))}` : ""}</small></div><div class="cia-row-actions"><button type="button" data-access-account="${escapeHtml(item.id)}" data-access-status="${active ? "suspended" : "active"}" ${elevated && item.email_verified_at ? "" : "disabled"}>${active ? "Zugang sperren" : "90 Tage freigeben"}</button></div></div>`;
        }).join("") || '<p class="cia-empty">Keine passenden bestätigten Konten.</p>';
      } catch (error) { accessResults.textContent = `Suche fehlgeschlagen: ${error.message}`; }
    }, 250);
  });
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-access-account]");
    if (!button) return;
    const id = button.dataset.accessAccount, next = button.dataset.accessStatus;
    showConfirm(next === "suspended" ? "Zugang dieses Creators sperren? Die nächste Anfrage wird abgewiesen." : "Einzelzugang für 90 Tage freigeben?", {
      run: () => request(`/api/admin/creator-access/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: next, days: 90 }) })
    });
  });
  $("creator-invite-refresh").addEventListener("click", () => refresh().catch(() => {}));
  $("creator-invite-search").addEventListener("input", renderInvitations);
  $("creator-invite-filter").addEventListener("change", renderInvitations);
  refresh().catch(() => { panel.hidden = true; });
})();

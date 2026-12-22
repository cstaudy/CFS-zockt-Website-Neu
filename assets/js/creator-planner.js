document.addEventListener("DOMContentLoaded", async () => {
  const auth = await CFS.requireAuth();
  if (!auth) return;
  const form = document.getElementById("plannerForm");
  const list = document.getElementById("plannerList");
  const count = document.getElementById("plannerCount");
  const message = document.getElementById("plannerMessage");
  const escape = value => CFS.escape(String(value ?? ""));
  const render = items => {
    count.textContent = String(items.length);
    if (!items.length) { list.innerHTML = '<div class="cfs-center-empty">Noch keine Planungseinträge. Der erste Schritt bleibt lokal und unveröffentlicht.</div>'; return; }
    list.innerHTML = items.map(item => `<article class="cfs-center-item"><div><strong>${escape(item.title)}</strong><small>${escape(item.description || "Keine Beschreibung")}</small><div class="cfs-center-item-meta"><span class="cfs-center-pill">${escape(item.status)}</span><span>${escape(item.kind)}</span>${item.scheduled_at ? `<span>${escape(new Date(item.scheduled_at).toLocaleString("de-DE"))}</span>` : ""}${(item.targets || []).map(target => `<span>${escape(target)}</span>`).join("")}</div></div><button class="btn ghost" data-cancel="${escape(item.id)}" data-version="${Number(item.version) || 1}" type="button">ABBRECHEN</button></article>`).join("");
    list.querySelectorAll("[data-cancel]").forEach(button => button.addEventListener("click", async () => { button.disabled = true; try { await CFS.json(`/api/creator/planner/${encodeURIComponent(button.dataset.cancel)}/cancel`, { method: "POST", body: JSON.stringify({ expected_version: Number(button.dataset.version) }) }); await load(); } catch (error) { message.textContent = error.message || "Eintrag konnte nicht abgebrochen werden."; button.disabled = false; } }));
  };
  const load = async () => { try { const data = await CFS.json("/api/creator/planner"); render(data.items || []); message.textContent = data.pagination?.has_more ? "Weitere Einträge können nachgeladen werden." : "Nur accountgebundene Planung wird angezeigt."; } catch (error) { render([]); message.textContent = error.message === "PLANNER_SCHEMA_REQUIRED" ? "Planner-Schema ist als additive Migration vorbereitet, aber noch nicht freigegeben." : "Planner derzeit nicht verfügbar."; } };
  form?.addEventListener("submit", async event => { event.preventDefault(); const data = new FormData(form); const scheduled = data.get("scheduled_at"); const body = { title: data.get("title"), description: data.get("description"), notes: data.get("notes"), kind: data.get("kind"), targets: data.getAll("target") }; if (scheduled) body.scheduled_at = new Date(scheduled).toISOString(); try { await CFS.json("/api/creator/planner", { method: "POST", body: JSON.stringify(body) }); form.reset(); message.textContent = "Planungseintrag lokal gespeichert."; await load(); } catch (error) { message.textContent = error.message || "Planungseintrag konnte nicht gespeichert werden."; } });
  await load();
});

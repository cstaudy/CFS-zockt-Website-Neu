document.addEventListener("DOMContentLoaded", async () => {
  const list = document.getElementById("contentDraftList");
  const message = document.getElementById("contentDraftMessage");
  const refresh = document.getElementById("contentDraftRefresh");
  if (!list || !message || !refresh || !await CFS.requireAuth()) return;
  const load = async () => {
    refresh.disabled = true;
    message.textContent = "Entwürfe werden geladen …";
    try {
      const data = await CFS.json("/api/creator/publisher/drafts");
      list.replaceChildren();
      for (const draft of data.drafts || []) {
        const row = document.createElement("article"), body = document.createElement("div"), title = document.createElement("strong"), detail = document.createElement("small"), button = document.createElement("button");
        row.className = "cfs-center-item";
        title.textContent = draft.draft?.title || draft.name;
        detail.textContent = (draft.targets || []).map(target => `${target.target}: ${target.state}`).join(" · ") || "Keine Ziele";
        button.type = "button";
        button.className = "btn ghost";
        button.textContent = "ARCHIVIEREN";
        button.addEventListener("click", async () => {
          if (!window.confirm("Diesen lokalen Entwurf archivieren? Es wird nichts veröffentlicht.")) return;
          button.disabled = true;
          try {
            await CFS.json(`/api/creator/publisher/drafts/${encodeURIComponent(draft.id)}/cancel`, { method: "POST", body: JSON.stringify({ expected_version: draft.version }) });
            await load();
          } catch (error) {
            message.textContent = error.message === "PUBLISHER_DRAFT_VERSION_CONFLICT" ? "Entwurf wurde geändert. Bitte neu laden." : "Archivierung fehlgeschlagen.";
            button.disabled = false;
          }
        });
        body.append(title, detail);
        row.append(body, button);
        list.append(row);
      }
      message.textContent = data.drafts?.length ? "Accountgebundene Entwürfe · Veröffentlichung deaktiviert." : "Noch keine lokalen Publisher-Entwürfe.";
    } catch { message.textContent = "Entwürfe derzeit nicht abrufbar."; }
    finally { refresh.disabled = false; }
  };
  refresh.addEventListener("click", load);
  await load();
});

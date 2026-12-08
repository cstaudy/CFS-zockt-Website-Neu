(() => {
  "use strict";
  const cards = new WeakSet();
  const esc = value => String(value || "").replace(/[^a-z0-9._-]/gi, "-").slice(0, 80) || "asset";
  function addDownloadControls() {
    document.querySelectorAll(".ws-asset-card[data-asset-card]").forEach(card => {
      if (cards.has(card)) return;
      cards.add(card);
      const body = card.querySelector(".ws-asset-card-body");
      const id = card.dataset.assetCard;
      if (!body || !id) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cfs-asset-download";
      button.textContent = "HERUNTERLADEN";
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          const result = await CFS.json("/api/creator/widget-studio/assets", { headers: { Accept: "application/json" } });
          const asset = (result.assets || []).find(item => String(item.id) === String(id));
          if (!asset?.url) throw new Error("Datei nicht gefunden.");
          const anchor = document.createElement("a");
          anchor.href = asset.url;
          anchor.download = esc(asset.name || "asset");
          document.body.appendChild(anchor); anchor.click(); anchor.remove();
        } catch (error) {
          button.textContent = "DOWNLOAD NICHT MÖGLICH";
          window.setTimeout(() => { button.textContent = "HERUNTERLADEN"; }, 2500);
        } finally { button.disabled = false; }
      });
      body.appendChild(button);
    });
  }
  const observer = new MutationObserver(addDownloadControls);
  document.addEventListener("DOMContentLoaded", () => { addDownloadControls(); observer.observe(document.body, { childList: true, subtree: true }); }, { once: true });
})();

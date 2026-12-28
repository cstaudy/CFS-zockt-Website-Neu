(() => {
  "use strict";
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/pages/admin-service-worker.js", { scope: "/pages/", updateViaCache: "none" }).catch(() => {});
  }
  const button = document.querySelector("[data-cfs-admin-install]");
  if (!button) return;
  let promptEvent = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event;
    button.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    button.hidden = true;
  });
  button.addEventListener("click", async () => {
    if (!promptEvent) return;
    const current = promptEvent;
    promptEvent = null;
    button.disabled = true;
    try {
      await current.prompt();
      const choice = await current.userChoice;
      if (choice?.outcome !== "accepted") button.hidden = true;
    } finally {
      button.disabled = false;
    }
  });
})();

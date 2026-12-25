(() => {
  "use strict";
  window.addEventListener("cfs:builder-ready", () => {
    const id = new URLSearchParams(location.search).get("bundle");
    if (!id) return;
    const status = document.getElementById("ubStatus");
    const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    // The builder opens only bundles already returned by the account-scoped API.
    if (!valid || !window.CFSUniversalBuilder?.open(id)) {
      if (status) status.textContent = "Dieses Bundle ist für dein Konto nicht verfügbar. Deine anderen Designs bleiben erhalten.";
    }
  }, { once: true });
})();

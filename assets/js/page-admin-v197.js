(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const loginTarget = "/pages/login.html?returnTo=" + encodeURIComponent("/pages/admin.html");
  const terminalLinks = {
    creators: "/pages/admin-creators.html#adminCreatorsPanel",
    website: "/pages/admin-creators.html#adminControlCenterPanel",
    shop: "/pages/shop.html",
    production: "/pages/admin-creators.html#adminProductionPanel",
    releases: "/pages/admin-creators.html#adminReleasePanel"
  };
  function terminalWrite(text, kind = "") {
    const output = $("adminTerminalOutput");
    if (!output) return;
    const line = document.createElement("div");
    if (kind) line.className = `terminal-${kind}`;
    line.textContent = String(text ?? "");
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  }
  function terminalCommandList() {
    return ["help                 verfügbare Befehle anzeigen", "status               Website-Status prüfen", "summary              Creator-/Shop-/Website-Kennzahlen laden", "open creators|shop    passenden Bereich öffnen", "clear                Terminal leeren"].join("\n");
  }
  async function runTerminalCommand(rawCommand) {
    const command = String(rawCommand || "").trim().toLowerCase();
    if (!command) return;
    terminalWrite(`admin@cfs:~$ ${command}`, "command");
    if (command === "clear") { const output = $("adminTerminalOutput"); if (output) output.replaceChildren(); return; }
    if (command === "help") { terminalWrite(terminalCommandList()); return; }
    if (command.startsWith("open ")) {
      const target = command.slice(5).trim();
      if (terminalLinks[target]) { terminalWrite(`Öffne ${target} …`); location.href = terminalLinks[target]; }
      else terminalWrite("Unbekannter Bereich. Nutze: open creators, open shop", "warn");
      return;
    }
    try {
      if (command === "summary" || command === "status") {
        const data = await CFS.json("/api/admin/control-center/summary", { headers: { Accept: "application/json" } });
        const display = value => value === null || value === undefined ? "–" : String(value);
        terminalWrite(`Website: ${display(data.website?.published)} veröffentlicht · offene Entwürfe: ${display(data.website?.dirty)}`);
        terminalWrite(`Shop: ${display(data.shop?.products)} Produkte · ${display(data.shop?.bundles)} Bundles · ${display(data.shop?.published)} live`);
        terminalWrite(`Creator: ${display(data.creators)} · Assets erfasst: ${display(data.assets?.total)}`);
        return;
      }
      terminalWrite("Befehl nicht erkannt. Nutze help für die sichere Befehlsliste.", "warn");
    } catch (error) { terminalWrite(`Fehler: ${error?.message || "Status konnte nicht geladen werden."}`, "error"); }
  }
  async function init() {
    try {
      const me = await CFS.json("/api/account/me", { headers: { Accept: "application/json" } });
      if (!me?.authenticated) return location.replace(loginTarget);
      if (me?.account?.admin !== true) return location.replace("/pages/dashboard.html");
      if ($("adminDisplayName")) $("adminDisplayName").textContent = me.account.display_name || "CFS Admin";
      if ($("adminEmail")) $("adminEmail").textContent = me.account.email || "Admin-Konto";
      const card = $("adminWebsiteStatus");
      if (card) { card.querySelector("strong")?.replaceChildren(document.createTextNode("API ERREICHBAR")); card.querySelector("small")?.replaceChildren(document.createTextNode("Admin-Konto wurde über die API geprüft.")); }
      const form = $("adminTerminalForm"); const input = $("adminTerminalInput");
      form?.addEventListener("submit", async event => { event.preventDefault(); const value = input?.value || ""; if (input) input.value = ""; await runTerminalCommand(value); });
      document.querySelectorAll("[data-admin-command]").forEach(button => button.addEventListener("click", () => runTerminalCommand(button.dataset.adminCommand)));
    } catch (error) {
      if (Number(error?.status) === 401) return location.replace(loginTarget);
      const box = $("adminHubError"); if (box) { box.hidden = false; box.textContent = error?.message || "Admin-Konto konnte nicht geprüft werden."; }
    }
  }
  document.addEventListener("DOMContentLoaded", init, { once: true });
})();

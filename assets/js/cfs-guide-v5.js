/* CFS Guide v6: local, rule-based help. No AI calls, no automatic popups. */
(() => {
  "use strict";

  const MARK = "/assets/img/brand/cfs-zockt-mark-clean-540.webp";
  const PREFS_KEY = "cfs_guide_preferences_v1";
  const MAX_MESSAGES = 20;
  const path = location.pathname.toLowerCase();

  const EXCLUDED_PATHS = new Set([
    "/pages/admin.html", "/pages/admin-creators.html", "/pages/cfs-ai.html",
    "/pages/widget-studio.html", "/pages/stream-studio.html", "/pages/scene-studio.html",
    "/pages/cut-studio.html", "/pages/audio-studio.html", "/pages/editor.html",
    "/pages/universal-builder.html", "/pages/stream-maker.html", "/pages/launcher.html",
    "/pages/launcher-connect.html", "/pages/launcher-download.html",
    "/pages/launcher-provider-connect.html", "/pages/technical-status.html",
    "/pages/obs-setup.html", "/pages/system-check.html", "/pages/cfson-lab.html"
  ]);

  const pageContext = Object.freeze({
    "/": ["Willkommen bei cfs_zockt", "Gaming, Streams, Community und der sichere Einstieg in die Creator Suite."],
    "/index.html": ["Willkommen bei cfs_zockt", "Gaming, Streams, Community und der sichere Einstieg in die Creator Suite."],
    "/pages/login.html": ["Account starten", "Registrieren, E-Mail bestätigen und danach sicher anmelden."],
    "/pages/verify-email.html": ["E-Mail bestätigen", "Fordere nur bei Bedarf einen neuen Link an und öffne den neuesten Link aus deinem Postfach."],
    "/pages/forgot-password.html": ["Passwort wiederherstellen", "Nutze ausschließlich den zeitlich begrenzten Recovery-Ablauf."],
    "/pages/reset-password.html": ["Neues Passwort setzen", "Setze dein Passwort nur über den offiziellen, einmaligen Link."],
    "/pages/dashboard.html": ["Creator Dashboard", "Hier findest du deinen nächsten sinnvollen Schritt und deine wichtigsten Werkzeuge."],
    "/pages/account.html": ["Account & Sicherheit", "Passkeys, 2FA, Sessions und Datenschutz bleiben im Account gebündelt."],
    "/pages/setup.html": ["Grundsetup", "Theme, Ziel und deinen bevorzugten Creator-Workflow einmal sauber festlegen."],
    "/pages/settings.html": ["Einstellungen", "Zentrale Account-, Setup- und Guide-Einstellungen ohne versteckte Aktionen."],
    "/pages/integrations.html": ["Integrationen", "Nur benötigte Dienste verbinden und ihren tatsächlichen Status prüfen."],
    "/pages/tiktok.html": ["TikTok", "TikTok ist optional; echte Daten hängen von offizieller Verbindung und Freigabe ab."],
    "/pages/games.html": ["Creator Games", "Lokale Spielmodule und Launcher-Abhängigkeiten getrennt betrachten."],
    "/pages/playstation.html": ["PlayStation", "Import, Katalog, Sichtbarkeit und Launcher-Datenstand unterscheiden."],
    "/pages/creator-suite.html": ["Creator Suite", "Technische Studios öffnest du bewusst selbst; der Guide überlagert sie nicht."],
    "/pages/shop.html": ["Technischer Shop", "Eigene Creator-Bundles und technische Produkte bleiben von entfernten Streamdesignpaketen getrennt."],
    "/pages/shop-product.html": ["Technische Produktdetails", "Produktstatus, Rechte und Auslieferungsgrenzen vor jeder Nutzung prüfen."],
    "/pages/plans.html": ["Pläne", "FREE, CREATOR und PRO nach konkretem Bedarf vergleichen; Billing bleibt geschützt."],
    "/pages/support.html": ["Support", "Fehler eingrenzen und niemals Passwörter, Tokens oder private Ausgabe-URLs mitsenden."],
    "/pages/security.html": ["Sicherheit", "Account-Schutz, Sessions und Berechtigungen nachvollziehbar prüfen."]
  });

  const faq = [
    { keys: ["start", "anfang", "beginnen", "loslegen", "erste schritte", "neu"], text: "Für den Grundstart reichen E-Mail-Bestätigung, Passkey oder 2FA, Grundsetup und ein erstes Widget.", actions: [["Dashboard", "/pages/dashboard.html", "primary"], ["Grundsetup", "/pages/setup.html", ""]] },
    { keys: ["passkey", "webauthn", "windows hello", "sicherheitsschlüssel"], text: "Öffne Account → Sicherheit → Passkeys. Der Guide führt nur zu den Einstellungen; er führt keine Sicherheitsaktion selbst aus.", actions: [["Passkeys", "/pages/account.html#account-security", "primary"]] },
    { keys: ["2fa", "totp", "authenticator", "recovery code"], text: "Unter Account → Sicherheit kannst du eine Authenticator-App einrichten. Recovery-Codes gehören sicher außerhalb des Browsers gespeichert.", actions: [["2FA", "/pages/account.html#account-security", "primary"]] },
    { keys: ["twitch", "streamstatus"], text: "Twitch-Status und Inhalte erscheinen nur aus bestätigten Providerdaten. Ohne Verbindung bleibt der Zustand neutral.", actions: [["Integrationen", "/pages/integrations.html", "primary"]] },
    { keys: ["tiktok", "oauth"], text: "TikTok ist optional. Profil-, Video- und Statusdaten hängen von offizieller Verbindung, Scopes und Providerfreigabe ab.", actions: [["TikTok", "/pages/tiktok.html", "primary"]] },
    { keys: ["youtube", "google", "kanal"], text: "YouTube ist als read-only Providerpfad vorbereitet. OAuth, Quota und Kanalbindung müssen real abgenommen sein, bevor Daten als live gelten.", actions: [["Integrationen", "/pages/integrations.html", "primary"]] },
    { keys: ["discord", "community"], text: "Discord kann ausschließlich den öffentlichen, freigegebenen Community-Read-Model-Status liefern. Es gibt keinen Discord-OAuth-Login und keine Mitgliederliste.", actions: [["Support", "/pages/support.html", ""]] },
    { keys: ["playstation", "psn", "spiele"], text: "Der öffentliche Spielekatalog stammt aus dem accountgebundenen Launcher-Import. Ein vollständiger PSN-Katalog oder eine direkte PSN-Livequelle ist nicht zugesagt.", actions: [["PlayStation", "/pages/playstation.html", "primary"]] },
    { keys: ["launcher", "desktop", "gerät", "device"], text: "Der Windows-Launcher ist für Desktop-, Medien- und Gerätepfade gedacht. Website-Funktionen arbeiten auch ohne ihn; echte Geräteabnahme bleibt separat.", actions: [["Account", "/pages/account.html", ""], ["Support", "/pages/support.html", ""]] },
    { keys: ["obs", "browser-quelle"], text: "OBS-Ausgaben werden nur als read-only bzw. signierte Browserquelle beschrieben. Keine automatische OBS-Aktion und keine privaten Ausgabe-URLs weitergeben.", actions: [["Support", "/pages/support.html", "primary"]] },
    { keys: ["shop", "vorlage", "bundle"], text: "Nutze eigene Maker-Bundles und technische Produkte. Vorgefertigte Streamdesignpakete sind nicht Bestandteil des aktiven Umfangs.", actions: [["Technischer Shop", "/pages/shop.html", "primary"]] },
    { keys: ["admin", "verwaltung", "berechtigung"], text: "Administration ist nur für berechtigte Admin-Accounts sichtbar. Der Guide erklärt keine Admin-Aktion und umgeht keine serverseitige Berechtigung.", actions: [["Support", "/pages/support.html", ""]] },
    { keys: ["passwort", "password", "vergessen", "recovery"], text: "Nutze für verlorene Passwörter ausschließlich den offiziellen Recovery-Ablauf. Links laufen ab und dürfen nicht weitergegeben werden.", actions: [["Recovery", "/pages/forgot-password.html", "primary"]] },
    { keys: ["hilfe", "help", "support", "problem", "fehler", "funktioniert nicht"], text: "Prüfe zuerst die sichtbare Fehlermeldung und den Status der betroffenen Funktion. Danach kannst du Support mit reproduzierbaren Schritten kontaktieren – ohne Geheimnisse.", actions: [["Support", "/pages/support.html", "primary"], ["Hilfe-Center", "help:start", ""]] }
  ];

  function escapeHtml(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  function normalize(value) {
    return String(value || "").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();
  }

  function readPrefs() {
    try {
      const value = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
      const x = Number(value?.position?.x); const y = Number(value?.position?.y);
      const position = Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
      const flowOffset = Number(value?.flowOffset);
      return { disabled: value?.disabled === true, open: value?.open === true, minimized: value?.minimized === true, position, flowOffset: Number.isFinite(flowOffset) ? Math.max(0, Math.min(flowOffset, 320)) : 0 };
    } catch { return { disabled: false, open: false, minimized: false, position: null, flowOffset: 0 }; }
  }

  function writePrefs(next) {
    const prefs = { ...readPrefs(), ...next, updated_at: new Date().toISOString() };
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {}
    return prefs;
  }

  function context() { return pageContext[path] || ["cfs_zockt Guide", "Frage nach dem nächsten sicheren Schritt dieser Seite."]; }

  function createRoot() {
    let host = document.getElementById("cfsGuideRoot");
    if (host) return host;
    host = document.createElement("div");
    host.id = "cfsGuideRoot";
    host.innerHTML = `
      <button class="cfs-guide-launcher" id="cfsGuideLauncher" type="button" aria-controls="cfsGuidePanel" aria-expanded="false" aria-label="cfs_zockt Guide öffnen" title="cfs_zockt Guide öffnen">
        <span class="cfs-guide-launcher-mark" aria-hidden="true"><img src="${MARK}" alt=""></span><span class="cfs-guide-question" aria-hidden="true">?</span>
      </button>
      <section class="cfs-guide-panel" id="cfsGuidePanel" role="dialog" aria-modal="false" aria-labelledby="cfsGuideTitle" hidden>
        <header class="cfs-guide-head" id="cfsGuideHead" tabindex="0" aria-label="Guide-Fenster verschieben; Pfeiltasten bewegen das Fenster">
          <span class="cfs-guide-head-mark" aria-hidden="true"><img src="${MARK}" alt=""></span>
          <div class="cfs-guide-head-copy"><strong id="cfsGuideTitle">cfs_zockt Guide</strong><span>Lokale, regelbasierte Hilfe</span></div>
          <div class="cfs-guide-controls">
            <button class="cfs-guide-reset-position" id="cfsGuideResetPosition" type="button" aria-label="Guide-Position zurücksetzen" title="Position zurücksetzen">↗</button>
            <button class="cfs-guide-minimize" id="cfsGuideMinimize" type="button" aria-label="Guide minimieren" aria-expanded="true" title="Minimieren">−</button>
            <button class="cfs-guide-close" id="cfsGuideClose" type="button" aria-label="cfs_zockt Guide schließen" title="Schließen">×</button>
          </div>
        </header>
        <div class="cfs-guide-body" id="cfsGuideBody">
          <div class="cfs-guide-context"><span>DU BIST HIER</span><strong id="cfsGuideContextTitle"></strong><p id="cfsGuideContextCopy"></p></div>
          <div class="cfs-guide-messages" id="cfsGuideMessages" aria-live="polite"></div>
        </div>
        <footer class="cfs-guide-footer">
          <div class="cfs-guide-suggestions" id="cfsGuideSuggestions"></div>
          <form class="cfs-guide-form" id="cfsGuideForm"><input class="cfs-guide-input" id="cfsGuideInput" type="text" maxlength="240" autocomplete="off" placeholder="Wobei brauchst du Hilfe?"><button class="cfs-guide-send" type="submit" aria-label="Nachricht senden">↑</button></form>
          <div class="cfs-guide-preferences"><button type="button" class="cfs-guide-preferences-toggle" id="cfsGuidePreferencesToggle" aria-expanded="false">Guide-Einstellungen</button><div id="cfsGuidePreferencesPanel" hidden><label><input id="cfsGuideEnabled" type="checkbox" checked> Hilfe-Symbol anzeigen</label><small>Die Einstellung wird nur lokal in diesem Browser gespeichert.</small></div></div>
          <div class="cfs-guide-footnote">Keine Passwörter, Tokens, Recovery-Codes oder Secrets eingeben.</div>
        </footer>
      </section>`;
    document.body.appendChild(host);
    return host;
  }

  function addMessage(text, who = "guide", actions = []) {
    const list = document.getElementById("cfsGuideMessages");
    if (!list) return;
    while (list.children.length >= MAX_MESSAGES) list.firstElementChild?.remove();
    const wrap = document.createElement("div");
    wrap.className = `cfs-guide-message ${who}`;
    wrap.textContent = text;
    if (actions.length) {
      const actionsNode = document.createElement("div");
      actionsNode.className = "cfs-guide-actions";
      for (const [label, href, style] of actions) {
        if (String(href).startsWith("help:")) {
          const button = document.createElement("button");
          button.type = "button"; button.className = `cfs-guide-chip${style === "primary" ? " primary" : ""}`; button.textContent = label;
          button.addEventListener("click", () => window.CFSHelpV6?.open?.(String(href).slice(5)));
          actionsNode.appendChild(button);
        } else {
          const link = document.createElement("a"); link.className = `cfs-guide-chip${style === "primary" ? " primary" : ""}`; link.href = href; link.textContent = label; actionsNode.appendChild(link);
        }
      }
      wrap.appendChild(actionsNode);
    }
    list.appendChild(wrap);
    const body = document.getElementById("cfsGuideBody");
    if (body) body.scrollTop = body.scrollHeight;
  }

  function setSuggestions(items) {
    const node = document.getElementById("cfsGuideSuggestions");
    if (!node) return;
    node.replaceChildren();
    for (const text of items.slice(0, 4)) {
      const button = document.createElement("button"); button.type = "button"; button.className = "cfs-guide-suggestion"; button.textContent = text;
      button.addEventListener("click", () => respond(text, true)); node.appendChild(button);
    }
  }

  async function accountAdvice() {
    if (!window.CFS?.me) return null;
    let me; try { me = await window.CFS.me(); } catch { return null; }
    if (!me?.authenticated || !me.account) return null;
    const safeJson = async url => { try { return await window.CFS.json(url); } catch { return null; } };
    const [passkeys, mfa] = await Promise.all([safeJson("/api/account/passkeys"), safeJson("/api/account/mfa")]);
    if (!passkeys || !mfa) return null;
    if (!me.account.email_verified) return { text: "Deine E-Mail-Adresse ist noch nicht bestätigt.", actions: [["E-Mail bestätigen", "/pages/verify-email.html", "primary"]] };
    const passkeyCount = Array.isArray(passkeys.passkeys) ? passkeys.passkeys.length : 0;
    if (!passkeyCount && !mfa.enabled) return { text: "Als Nächstes solltest du den Account mit einem Passkey oder einer Authenticator-App absichern.", actions: [["Sicherheit", "/pages/account.html#account-security", "primary"]] };
    return { text: "Dein Grundschutz sieht gut aus. Du kannst jetzt Dashboard, Setup oder Widget Studio selbst öffnen.", actions: [["Dashboard", "/pages/dashboard.html", "primary"], ["Setup", "/pages/setup.html", ""]] };
  }

  function findReply(raw) {
    const query = normalize(raw);
    if (!query || ["hilfe", "help", "was nun", "weiter", "nächster schritt", "nachster schritt"].includes(query)) return null;
    const match = faq.find(item => item.keys.some(key => query.includes(normalize(key))));
    if (match) return match;
    if (query.includes("wo bin") || query.includes("diese seite") || query.includes("hier machen")) { const [title, copy] = context(); return { text: `Du bist bei „${title}“. ${copy}`, actions: [] }; }
    return { text: `Dazu habe ich keine freie Antwort. Öffne das Hilfe-Center oder beschreibe den nächsten sicheren Schritt für „${context()[0]}“.`, actions: [["Hilfe-Center", "help:start", "primary"], ["Support", "/pages/support.html", ""]] };
  }

  async function respond(raw, fromSuggestion = false) {
    const value = String(raw || "").trim(); if (!value) return;
    if (!fromSuggestion) addMessage(value, "user");
    const reply = findReply(value) || await accountAdvice() || { text: `${context()[1]} Frag mich nach Account, Sicherheit, Plattformen, Shop oder Support.`, actions: [] };
    addMessage(reply.text, "guide", reply.actions || []);
  }

  async function welcome() {
    const [title, copy] = context();
    document.getElementById("cfsGuideContextTitle").textContent = title;
    document.getElementById("cfsGuideContextCopy").textContent = copy;
    const advice = await accountAdvice();
    addMessage(advice ? `Willkommen. ${advice.text}` : `Willkommen. ${copy}`, "guide", advice?.actions || []);
    setSuggestions(["Nächster Schritt", "Wie starte ich?", "Plattformen", "Hilfe-Center"]);
  }

  function setOpen(open, { focus = true, minimized = false } = {}) {
    const panel = document.getElementById("cfsGuidePanel"); const launcher = document.getElementById("cfsGuideLauncher");
    if (!panel || !launcher) return;
    if (open) setMinimized(minimized);
    else panel.classList.remove("is-minimized");
    panel.hidden = !open; launcher.setAttribute("aria-expanded", String(open)); document.body.classList.toggle("cfs-guide-open", open);
    writePrefs({ open: Boolean(open), minimized: Boolean(open && minimized) });
    if (!open && focus) requestAnimationFrame(() => launcher.focus());
    if (open) requestAnimationFrame(() => {
      applyStoredPosition();
      clampPanelPosition();
      if (window.matchMedia("(max-width: 700px)").matches) panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    if (open && !panel.dataset.welcomed) { panel.dataset.welcomed = "1"; welcome(); }
    if (open && focus) setTimeout(() => document.getElementById("cfsGuideInput")?.focus(), 30);
  }

  function setMinimized(minimized) {
    const panel = document.getElementById("cfsGuidePanel"); const button = document.getElementById("cfsGuideMinimize");
    if (!panel || !button) return;
    const value = Boolean(minimized);
    panel.classList.toggle("is-minimized", value);
    button.setAttribute("aria-expanded", String(!value));
    button.setAttribute("aria-label", value ? "Guide wieder öffnen" : "Guide minimieren");
    button.title = value ? "Wieder öffnen" : "Minimieren";
    button.textContent = value ? "□" : "−";
    if (value) {
      writePrefs({ open: true, minimized: true });
      requestAnimationFrame(clampPanelPosition);
    } else writePrefs({ minimized: false });
  }

  function applyStoredPosition() {
    const panel = document.getElementById("cfsGuidePanel"); const saved = readPrefs().position;
    if (!panel) return;
    if (window.matchMedia("(max-width: 700px)").matches) {
      const offset = readPrefs().flowOffset;
      panel.classList.toggle("is-flow-positioned", offset > 0);
      panel.style.setProperty("--cfs-guide-flow-offset", `${offset}px`);
      panel.style.removeProperty("left"); panel.style.removeProperty("top"); panel.style.removeProperty("right"); panel.style.removeProperty("bottom"); panel.style.removeProperty("width");
      return;
    }
    if (!saved) return;
    panel.classList.add("is-positioned");
    panel.style.right = "auto"; panel.style.bottom = "auto";
    panel.style.width = `${Math.max(200, Math.min(390, window.innerWidth - 16))}px`;
    panel.style.left = `${saved.x}px`; panel.style.top = `${saved.y}px`;
  }

  function setPanelPosition(x, y, { persist = true } = {}) {
    const panel = document.getElementById("cfsGuidePanel");
    if (!panel) return null;
    if (window.matchMedia("(max-width: 700px)").matches) {
      const root = document.getElementById("cfsGuideRoot");
      const rootTop = root?.getBoundingClientRect().top || 0;
      const flowOffset = Math.max(0, Math.min(320, Math.round(y - rootTop)));
      panel.classList.toggle("is-flow-positioned", flowOffset > 0);
      panel.style.setProperty("--cfs-guide-flow-offset", `${flowOffset}px`);
      if (persist) writePrefs({ flowOffset });
      return { x: 0, y: flowOffset };
    }
    panel.classList.add("is-positioned");
    panel.style.right = "auto"; panel.style.bottom = "auto";
    panel.style.width = `${Math.max(200, Math.min(390, window.innerWidth - 16))}px`;
    const rect = panel.getBoundingClientRect();
    const margin = 8;
    const nextX = Math.max(margin, Math.min(Math.round(x), Math.max(margin, window.innerWidth - rect.width - margin)));
    const viewportHeight = Math.round(window.visualViewport?.height || window.innerHeight);
    const viewportTop = Math.round(window.visualViewport?.offsetTop || 0);
    const nextY = Math.max(viewportTop + margin, Math.min(Math.round(y), Math.max(viewportTop + margin, viewportTop + viewportHeight - rect.height - margin)));
    panel.style.left = `${nextX}px`; panel.style.top = `${nextY}px`;
    if (persist) writePrefs({ position: { x: nextX, y: nextY } });
    return { x: nextX, y: nextY };
  }

  function clampPanelPosition() {
    const panel = document.getElementById("cfsGuidePanel");
    if (!panel || panel.hidden || !readPrefs().position) return;
    const rect = panel.getBoundingClientRect();
    setPanelPosition(rect.left, rect.top);
  }

  function resetPanelPosition() {
    const panel = document.getElementById("cfsGuidePanel");
    if (!panel) return;
    panel.classList.remove("is-positioned");
    panel.style.removeProperty("left"); panel.style.removeProperty("top");
    panel.style.removeProperty("right"); panel.style.removeProperty("bottom"); panel.style.removeProperty("width");
    panel.style.removeProperty("--cfs-guide-flow-offset"); panel.classList.remove("is-flow-positioned");
    writePrefs({ position: null, flowOffset: 0 });
  }

  function bindPanelMovement() {
    const panel = document.getElementById("cfsGuidePanel"); const head = document.getElementById("cfsGuideHead");
    if (!panel || !head || head.dataset.moveBound === "1") return;
    head.dataset.moveBound = "1";
    let drag = null;
    head.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button,a,input")) return;
      panel.classList.add("is-positioned");
      const rect = panel.getBoundingClientRect();
      drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: rect.left, y: rect.top };
      head.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    head.addEventListener("pointermove", event => {
      if (!drag || drag.id !== event.pointerId) return;
      setPanelPosition(drag.x + event.clientX - drag.startX, drag.y + event.clientY - drag.startY);
    });
    const stop = event => { if (drag?.id === event.pointerId) { drag = null; clampPanelPosition(); } };
    head.addEventListener("pointerup", stop); head.addEventListener("pointercancel", stop);
    head.addEventListener("keydown", event => {
      if (event.target !== head || !event.key.startsWith("Arrow")) return;
      event.preventDefault();
      const rect = panel.getBoundingClientRect(); const step = event.shiftKey ? 4 : 16;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      setPanelPosition(rect.left + dx, rect.top + dy);
    });
  }

  function mountSettingsControl() {
    const input = document.getElementById("cfsGuideSettingsEnabled");
    if (!input) return;
    input.checked = !readPrefs().disabled;
    input.addEventListener("change", () => { writePrefs({ disabled: !input.checked }); if (input.checked) location.reload(); });
  }

  function syncVisualViewport() {
    const viewport = window.visualViewport;
    const height = Math.max(1, Math.round(viewport?.height || window.innerHeight));
    const top = Math.max(0, Math.round(viewport?.offsetTop || 0));
    document.documentElement.style.setProperty("--cfs-guide-visual-height", `${height}px`);
    document.documentElement.style.setProperty("--cfs-guide-visual-top", `${top}px`);
  }

  function init() {
    mountSettingsControl();
    syncVisualViewport();
    window.addEventListener("resize", syncVisualViewport, { passive: true });
    window.visualViewport?.addEventListener("resize", syncVisualViewport, { passive: true });
    window.visualViewport?.addEventListener("scroll", syncVisualViewport, { passive: true });
    if (EXCLUDED_PATHS.has(path) || document.body.dataset.cfsGuide === "off" || readPrefs().disabled) return;
    if (document.getElementById("cfsGuideRoot")) return;
    createRoot();
    const launcher = document.getElementById("cfsGuideLauncher");
    const panel = document.getElementById("cfsGuidePanel");
    if (launcher && launcher.dataset.cfsGuideClickBound !== "1") {
      launcher.dataset.cfsGuideClickBound = "1";
      launcher.addEventListener("click", () => {
        if (panel?.classList.contains("is-minimized")) setMinimized(false);
        else setOpen(Boolean(panel?.hidden));
      });
    }
    document.getElementById("cfsGuideClose")?.addEventListener("click", () => setOpen(false));
    document.getElementById("cfsGuideMinimize")?.addEventListener("click", () => setMinimized(!panel?.classList.contains("is-minimized")));
    document.getElementById("cfsGuideResetPosition")?.addEventListener("click", resetPanelPosition);
    bindPanelMovement();
    document.getElementById("cfsGuideForm")?.addEventListener("submit", event => { event.preventDefault(); const input = document.getElementById("cfsGuideInput"); const value = input?.value || ""; if (!value.trim()) return; if (input) input.value = ""; respond(value); });
    document.getElementById("cfsGuidePreferencesToggle")?.addEventListener("click", event => { const button = event.currentTarget; const target = document.getElementById("cfsGuidePreferencesPanel"); const expanded = target.hidden; target.hidden = !expanded; button.setAttribute("aria-expanded", String(expanded)); });
    document.getElementById("cfsGuideEnabled")?.addEventListener("change", event => { if (!event.currentTarget.checked) { writePrefs({ disabled: true }); setOpen(false, { focus: false }); document.getElementById("cfsGuideRoot")?.remove(); } });
    document.addEventListener("keydown", event => { if (event.key === "Escape" && panel && !panel.hidden) setOpen(false); });
    window.addEventListener("resize", clampPanelPosition, { passive: true });
    window.visualViewport?.addEventListener("resize", clampPanelPosition, { passive: true });
    const saved = readPrefs();
    if (saved.open) {
      setOpen(true, { focus: false, minimized: saved.minimized });
      applyStoredPosition();
    }
  }

  window.CFSGuideV5 = Object.freeze({
    getPreferences: readPrefs,
    enable() { writePrefs({ disabled: false }); location.reload(); },
    disable() { writePrefs({ disabled: true }); location.reload(); }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true }); else init();
})();

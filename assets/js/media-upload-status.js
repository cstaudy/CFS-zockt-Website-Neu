/* Release UI hint only. The server remains the authority for upload availability. */
(function (root) {
  "use strict";

  function classify(payload) {
    if (payload?.ok !== true) return "unknown";
    const enabled = payload?.integrations?.storage?.uploadsEnabled;
    return enabled === true ? "enabled" : enabled === false ? "disabled" : "unknown";
  }

  function init(documentRef, fetcher) {
    const main = documentRef?.querySelector("main");
    if (!main || documentRef.querySelector("[data-cfs-media-upload-status]")) return;

    const notice = documentRef.createElement("aside");
    notice.className = "cfs-media-upload-status";
    notice.dataset.cfsMediaUploadStatus = "";
    notice.hidden = true;
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");
    const title = documentRef.createElement("strong");
    const detail = documentRef.createElement("p");
    notice.append(title, detail);
    main.insertBefore(notice, main.firstChild);

    const show = (state, heading, message) => {
      notice.dataset.state = state;
      title.textContent = heading;
      detail.textContent = message;
      notice.hidden = false;
    };
    const unknownMessage = "Lokale Dateiauswahl und Vorschau bleiben m\u00f6glich. Ohne ausdr\u00fcckliche Erfolgsmeldung ist eine Datei nicht in der Mediathek gespeichert.";

    show("unknown", "Uploadstatus wird gepr\u00fcft.", "Eine dauerhafte Speicherung ist erst nach einer ausdr\u00fccklichen Erfolgsmeldung best\u00e4tigt.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    Promise.resolve()
      .then(() => fetcher("/api/integrations/status", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal
      }))
      .then(async response => {
        if (response?.status === 401 || response?.status === 403) {
          show("unknown", "Bitte melde dich erneut an, um den Uploadstatus zu pr\u00fcfen.", unknownMessage);
          return "handled";
        }
        if (!response?.ok) throw new Error("upload_status_unavailable");
        return classify(await response.json());
      })
      .then(state => {
        if (state === "handled") return;
        if (state === "enabled") {
          notice.remove();
          return;
        }
        if (state === "disabled") {
          show(
            state,
            "Medienuploads sind derzeit deaktiviert.",
            "Bereits vorhandene eigene Medien k\u00f6nnen weiter genutzt werden, sofern sie verf\u00fcgbar sind. Lokale Dateiauswahl und Vorschau bleiben m\u00f6glich, speichern aber nichts in der Mediathek. Eine Datei gilt erst nach ausdr\u00fccklicher Erfolgsmeldung als hochgeladen."
          );
          return;
        }
        show("unknown", "Uploadstatus derzeit nicht verf\u00fcgbar.", unknownMessage);
      })
      .catch(() => show("unknown", "Uploadstatus derzeit nicht verf\u00fcgbar.", unknownMessage))
      .finally(() => clearTimeout(timeout));
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { classify, init };
  } else {
    init(root.document, root.fetch.bind(root));
  }
})(globalThis);

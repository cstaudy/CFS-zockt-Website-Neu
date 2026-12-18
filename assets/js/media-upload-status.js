/* Release UI hint only. The server remains the authority for upload availability. */
(function (root) {
  "use strict";

  function classify(payload) {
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

    Promise.resolve()
      .then(() => fetcher("/api/health", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      }))
      .then(async response => {
        if (!response?.ok) throw new Error("health_unavailable");
        return classify(await response.json());
      })
      .then(state => {
        if (state === "enabled") {
          notice.remove();
          return;
        }
        if (state === "disabled") {
          show(
            state,
            "Medienuploads sind derzeit deaktiviert.",
            "Bereits vorhandene eigene Medien können weiter genutzt werden, sofern sie verfügbar sind. Lokale Dateiauswahl und Vorschau bleiben möglich, speichern aber nichts in der Mediathek. Eine Datei gilt erst nach ausdrücklicher Erfolgsmeldung als hochgeladen."
          );
          return;
        }
        show(
          "unknown",
          "Uploadstatus derzeit nicht verfügbar.",
          "Lokale Dateiauswahl und Vorschau bleiben möglich. Ohne ausdrückliche Erfolgsmeldung ist eine Datei nicht in der Mediathek gespeichert."
        );
      })
      .catch(() => show(
        "unknown",
        "Uploadstatus derzeit nicht verfügbar.",
        "Lokale Dateiauswahl und Vorschau bleiben möglich. Ohne ausdrückliche Erfolgsmeldung ist eine Datei nicht in der Mediathek gespeichert."
      ));
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { classify, init };
  } else {
    init(root.document, root.fetch.bind(root));
  }
})(globalThis);

(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);

  function bytes(value) {
    const n = Number(value || 0);
    if (!Number.isFinite(n) || n <= 0) return "–";
    const units = ["B", "KB", "MB", "GB"];
    let size = n;
    let index = 0;
    while (size >= 1024 && index < units.length - 1) {
      size /= 1024;
      index += 1;
    }
    return `${size >= 100 ? size.toFixed(0) : size >= 10 ? size.toFixed(1) : size.toFixed(2)} ${units[index]}`;
  }

  function date(value) {
    if (!value) return "–";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "–" : parsed.toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function enable(id, asset) {
    const node = $(id);
    if (!node) return;
    if (asset?.url) {
      node.href = asset.url;
      node.target = "_blank";
      node.rel = "noopener";
      node.classList.remove("is-disabled");
      node.removeAttribute("aria-disabled");
    } else {
      node.href = "#";
      node.classList.add("is-disabled");
      node.setAttribute("aria-disabled", "true");
    }
  }

  function render(data) {
    const release = data?.release || null;
    const state = $("#launcherReleaseState");
    const target = data?.build_target_version || "nicht gesetzt";
    if (!state) return;
    if (release?.setup?.url) {
      state.className = "launcher-release-state ready";
      state.querySelector("strong").textContent = `Stable v${release.version} verf\u00fcgbar`;
      state.querySelector("small").textContent = "Offizieller Windows-Setup-Release ist ver\u00f6ffentlicht.";
      $("#launcherReleaseBadge").textContent = "VER\u00d6FFENTLICHT";
      $("#launcherReleaseVersion").textContent = `Launcher ${release.version}`;
      $("#launcherReleaseName").textContent = release.name || "cfs_zockt Creator Suite Launcher";
      $("#launcherReleaseDate").textContent = date(release.published_at);
      $("#launcherSetupSize").textContent = bytes(release.setup?.size);
      $("#launcherPortableSize").textContent = bytes(release.portable?.size);
      $("#launcherChecksumState").textContent = release.checksums?.url ? "verf\u00fcgbar" : "nicht ver\u00f6ffentlicht";
      enable("#launcherSetupDownload", release.setup);
      enable("#launcherSetupDownloadSecondary", release.setup);
      enable("#launcherPortableDownload", release.portable);
      enable("#launcherPortableDownloadSecondary", release.portable);
      enable("#launcherChecksumDownload", release.checksums);
      const page = $("#launcherReleasePage");
      if (release.page_url && page) {
        page.href = release.page_url;
        page.classList.remove("is-hidden");
      }
      return;
    }
    state.className = "launcher-release-state waiting";
    state.querySelector("strong").textContent = "Noch kein \u00f6ffentlicher Stable-Installer";
    state.querySelector("small").textContent = data?.message || "Der Download wird erst nach einem ver\u00f6ffentlichten Windows-Release freigeschaltet.";
    $("#launcherReleaseBadge").textContent = "PRIVATE BETA";
    $("#launcherReleaseVersion").textContent = `Build-Ziel ${target}`;
    $("#launcherReleaseName").textContent = "Der Launcher ist vorbereitet, aber noch nicht als \u00f6ffentlicher Stable-Download ver\u00f6ffentlicht.";
    $("#launcherChecksumState").textContent = "nach Release";
  }

  async function load() {
    try {
      const response = await fetch("/api/public/launcher/releases", { headers: { Accept: "application/json" } });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error("Release-Katalog nicht verf\u00fcgbar");
      render(data);
    } catch (_error) {
      render({ build_target_version: null, release: null, message: "Release-Katalog derzeit nicht verf\u00fcgbar." });
    }
  }

  document.addEventListener("DOMContentLoaded", load);
})();

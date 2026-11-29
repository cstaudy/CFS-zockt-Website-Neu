const CHANNELS = new Set(["stable", "beta"]);

function optionalVersion(value) {
  if (typeof value !== "string") return null;
  const version = value.trim();
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(version) ? version : null;
}

function channelName(value) {
  const channel = typeof value === "string" ? value.trim().toLowerCase() : "stable";
  return CHANNELS.has(channel) ? channel : "stable";
}

/**
 * Build the authenticated launcher status contract without claiming that a
 * downloadable release exists. A configured target alone is not release
 * evidence; a real release descriptor must be added by a separately approved
 * publishing flow.
 */
export function launcherReleasePolicy({ channel, targetVersion, currentVersion, configured, evidence } = {}) {
  const target = optionalVersion(targetVersion);
  const current = optionalVersion(currentVersion);
  const versionMismatch = Boolean(target && current && target !== current);
  const status = versionMismatch
    ? "update_required"
    : target && current
      ? "release_not_published"
      : target
        ? "device_version_unknown"
        : "target_not_configured";

  return {
    ok: true,
    channel: channelName(channel),
    configured: Boolean(configured),
    policy: {
      status,
      current_version: current,
      build_target_version: target,
      recommended_version: target,
      update_available: versionMismatch,
      update_required: versionMismatch,
      version_blocked: false,
      compatible: false,
      live_allowed: null,
      release_available: false
    },
    bridge: current ? { client_version: current } : null,
    release: null,
    evidence: {
      paired: evidence?.paired === true,
      online: evidence?.online === true,
      obs_connected: evidence?.obs_connected === true,
      status: typeof evidence?.status === "string" ? evidence.status : "unknown"
    },
    message: status === "update_required"
      ? "Die verbundene Launcher-Version benötigt ein freigegebenes Update."
      : "Es ist noch kein freigegebener Launcher-Download hinterlegt."
  };
}

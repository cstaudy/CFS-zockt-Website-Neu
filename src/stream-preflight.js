import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { readLauncherEvidence } from "./creator-status-evidence.js";
import { getStreamStudioState } from "./stream-studio-state.js";

const MAX_DESTINATIONS = 4;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

function check(key, label, ok, detail, severity = "blocking") { return { key, label, ok: ok === true, detail, severity: ok === true ? "ok" : severity }; }

export function buildStreamPreflight({ config = {}, scenes = [], launcher = {}, providerTargets = {}, maxDestinations = MAX_DESTINATIONS } = {}) {
  const sceneById = new Map((Array.isArray(scenes) ? scenes : []).map(scene => [String(scene.id), scene]));
  const preview = sceneById.get(String(config.preview_scene_id || ""));
  const program = sceneById.get(String(config.program_scene_id || ""));
  const sceneReady = [preview, program].some(scene => scene?.status === "live" && isObject(scene.published_config));
  const capture = Object.values(isObject(config.capture_sources) ? config.capture_sources : {}).some(Boolean);
  const audio = isObject(config.audio) ? config.audio : {};
  const microphone = isObject(audio.microphone) ? audio.microphone : {};
  const output = isObject(config.output) ? config.output : {};
  const destinations = Array.isArray(config.multistream?.destinations) ? config.multistream.destinations.filter(item => item?.enabled === true) : [];
  const destination = String(output.destination || "recording_only");
  const outputBitrate = Number(output.bitrate_kbps || 0);
  const providerReady = destinations.filter(item => providerTargets[item.provider]?.configured === true && providerTargets[item.provider]?.connected === true).length;
  const checks = [
    check("launcher", "Launcher verbunden", launcher.online === true, launcher.online === true ? "Lokale Engine erreichbar" : "Launcher koppeln, bevor Capture oder Encoding startet."),
    check("obs", "OBS read-only erreichbar", launcher.obs_connected === true, launcher.obs_connected === true ? "OBS-Status wurde lesend vom Launcher gemeldet." : "OBS-Handshake persönlich durchführen; Website führt keine OBS-Schreibaktion aus.", "advisory"),
    check("scene", "Veröffentlichte Scene bereit", sceneReady, sceneReady ? "Preview oder Program enthält eine veröffentlichte Scene." : "Eine Scene veröffentlichen und für Preview/Program auswählen."),
    check("source", "Bildquelle vorhanden", capture || sceneReady, capture || sceneReady ? "Capture- oder Scene-Quelle ist vorhanden." : "Mindestens eine Quelle oder veröffentlichte Scene aktivieren."),
    check("microphone", "Mikrofon geprüft", microphone.muted !== true && Number(microphone.level || 0) > 0, microphone.muted === true ? "Mikrofon ist stumm." : `Zielpegel ${Number(microphone.level || 0)}%.`),
    check("output", "Output gültig", outputBitrate >= 1000 && outputBitrate <= 30000, `${output.profile || "Profil offen"} · ${outputBitrate || 0} kbps · ${output.encoder || "auto"}.`),
    check("destination", "Ziel oder Aufnahme gewählt", destination === "recording_only" || destinations.length > 0 || ["twitch", "tiktok", "facebook", "custom_rtmp"].includes(destination), destinations.length ? `${destinations.length} lokale Zielprofile aktiviert.` : destination === "recording_only" ? "Nur lokale Aufnahme gewählt." : "Streaming-Ziel prüfen."),
    check("plan_limit", "Multistream innerhalb Planlimit", destinations.length <= maxDestinations, `${destinations.length} / ${maxDestinations} aktive Ziele.`),
    check("provider", "Providerstatus getrennt geprüft", destinations.length === 0 || providerReady === destinations.length, destinations.length === 0 ? "Kein Providerziel aktiviert." : `${providerReady} / ${destinations.length} Ziele haben eine bestätigte Verbindung.`, "advisory"),
    check("external_guard", "Externe Veröffentlichung gesperrt", true, "Preflight verändert keine Provider, startet keinen Stream und schreibt nicht in OBS.", "advisory")
  ];
  const blocking = checks.filter(item => !item.ok && item.severity !== "advisory");
  return { ok: true, ready: blocking.length === 0, passed: checks.filter(item => item.ok).length, total: checks.length, checks, guardrails: { external_publish: false, external_live: false, obs_write: false }, generated_at: new Date().toISOString() };
}

export async function getStreamPreflight(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const state = await getStreamStudioState(req);
  if (state.error) return state;
  const evidence = await readLauncherEvidence(getPool(), account.id);
  return buildStreamPreflight({ config: state.config, scenes: state.scenes, launcher: { online: evidence.online, obs_connected: evidence.obs_connected }, providerTargets: state.provider_targets, maxDestinations: state.multistream?.max_destinations || MAX_DESTINATIONS });
}

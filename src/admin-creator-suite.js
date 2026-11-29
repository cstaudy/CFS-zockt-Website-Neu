import { getPool } from "./db.js";
import { requireAdmin } from "./projects.js";
import { isAdminAccount } from "./admin-access.js";
import { launcherOnline } from "./creator-status-evidence.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const plans = new Set(["free", "creator", "pro"]);

// This query only reads account-owned metadata that the admin overview needs.
// Token columns, provider IDs and project JSON are deliberately excluded.
export const adminCreatorOverviewSql = `
  select
    a.id,
    a.email,
    a.display_name,
    a.role,
    a.plan,
    a.email_verified_at,
    a.created_at,
    tc.account_id as tiktok_account_id,
    tc.expires_at as tiktok_expires_at,
    tc.updated_at as tiktok_updated_at,
    ld.machine_name,
    ld.client_version,
    ld.status as launcher_status,
    ld.obs_connected,
    ld.last_seen_at,
    ld.updated_at as launcher_updated_at,
    coalesce(w.total, 0)::int as widget_total,
    coalesce(w.live, 0)::int as widget_live,
    coalesce(s.total, 0)::int as scene_total,
    coalesce(s.live, 0)::int as scene_live
  from accounts a
  left join tiktok_connections tc on tc.account_id = a.id
  left join lateral (
    select machine_name, client_version, status, obs_connected, last_seen_at, updated_at
      from launcher_devices
     where account_id = a.id
     order by (status = 'active') desc, updated_at desc nulls last
     limit 1
  ) ld on true
  left join lateral (
    select
      count(*)::int as total,
      count(*) filter (
        where status = 'published'
          and jsonb_typeof(data->'published_config') = 'object'
      )::int as live
      from creator_projects
     where account_id = a.id
       and kind = 'widget'
       and status <> 'archived'
  ) w on true
  left join lateral (
    select
      count(*)::int as total,
      count(*) filter (
        where status = 'published'
          and jsonb_typeof(data->'published_config') = 'object'
      )::int as live
      from creator_projects
     where account_id = a.id
       and kind = 'scene'
       and status <> 'archived'
  ) s on true
  order by a.created_at desc
`;

function timeValue(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  if (typeof value === "string" && value.trim()) return Date.parse(value);
  return NaN;
}

function isoOrNull(value) {
  const time = timeValue(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function tiktokState(row, now) {
  if (!row.tiktok_account_id) {
    return {
      connected: false,
      connection_state: "not_connected",
      display_name: null,
      avatar_url: null,
      followers: null,
      updated_at: null,
      expires_at: null,
      sync_supported: false,
      sync: { key: "not_connected", label: "Nicht verbunden", verified: false }
    };
  }

  const expiresAt = timeValue(row.tiktok_expires_at);
  const updatedAt = timeValue(row.tiktok_updated_at);
  let sync;
  if (Number.isFinite(expiresAt) && expiresAt <= now) {
    sync = { key: "expired", label: "Token abgelaufen · Provider prüfen", verified: false };
  } else if (!Number.isFinite(updatedAt)) {
    sync = { key: "unknown", label: "Zeitstempel unbekannt", verified: false };
  } else if (now - updatedAt <= DAY_MS) {
    sync = { key: "fresh", label: "Verbindung aktuell gespeichert", verified: false };
  } else if (now - updatedAt <= WEEK_MS) {
    sync = { key: "recent", label: "Verbindung kürzlich gespeichert", verified: false };
  } else {
    sync = { key: "aging", label: "Synchronisierung veraltet", verified: false };
  }

  return {
    connected: true,
    connection_state: "record_present_unverified",
    // The existing schema stores no current TikTok profile projection. Null is
    // intentional: the admin UI must not turn missing provider data into a
    // fabricated name, avatar or follower count.
    display_name: null,
    avatar_url: null,
    followers: null,
    updated_at: isoOrNull(row.tiktok_updated_at),
    expires_at: isoOrNull(row.tiktok_expires_at),
    sync_supported: false,
    sync
  };
}

function launcherState(row, now) {
  if (!row?.launcher_status) {
    return {
      connection: { key: "not_paired", label: "Nicht gekoppelt" },
      client_version: null,
      machine_name: null,
      last_seen_at: null,
      obs_connected: false
    };
  }
  const online = launcherOnline({ status: row.launcher_status, last_seen_at: row.last_seen_at }, now);
  const active = row.launcher_status === "active";
  return {
    connection: active
      ? online
        ? { key: "online", label: "Online" }
        : { key: "offline", label: "Gekoppelt · offline" }
      : row.launcher_status === "pending"
        ? { key: "pending", label: "Verknüpfung ausstehend" }
        : { key: "revoked", label: "Widerrufen" },
    client_version: typeof row.client_version === "string" && row.client_version.trim() ? row.client_version : null,
    machine_name: typeof row.machine_name === "string" && row.machine_name.trim() ? row.machine_name : null,
    last_seen_at: isoOrNull(row.last_seen_at),
    obs_connected: online && row.obs_connected === true
  };
}

function numericCount(value) {
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : 0;
}

function creatorReadiness(row, tiktok, launcher) {
  const checks = {
    email_verified: Boolean(row.email_verified_at),
    widget_ready: numericCount(row.widget_live) > 0,
    scene_ready: numericCount(row.scene_live) > 0,
    launcher_online: launcher.connection.key === "online"
  };
  const passed = Object.values(checks).filter(Boolean).length;
  return {
    score: Math.round((passed / Object.keys(checks).length) * 100),
    checks,
    basis: "E-Mail, veröffentlichtes Widget, veröffentlichte Szene und aktueller Launcher-Heartbeat; Provider-LIVE wird nicht daraus abgeleitet.",
    provider_connection_recorded: tiktok.connected
  };
}

export function buildAdminCreatorOverview(rows, now = Date.now()) {
  if (!Array.isArray(rows) || !Number.isFinite(now)) throw new Error("INVALID_CREATOR_OVERVIEW_ROWS");
  const creators = rows.map(row => {
    if (!row || typeof row.id !== "string" || !row.id) throw new Error("INVALID_CREATOR_OVERVIEW_ROW");
    const tiktok = tiktokState(row, now);
    const launcher = launcherState(row, now);
    const widgetTotal = numericCount(row.widget_total);
    const sceneTotal = numericCount(row.scene_total);
    const widgetLive = Math.min(widgetTotal, numericCount(row.widget_live));
    const sceneLive = Math.min(sceneTotal, numericCount(row.scene_live));
    return {
      id: row.id,
      display_name: typeof row.display_name === "string" ? row.display_name : "",
      email: typeof row.email === "string" ? row.email : "",
      plan: plans.has(row.plan) ? row.plan : "free",
      email_verified: Boolean(row.email_verified_at),
      is_admin: isAdminAccount({ email: row.email, role: row.role, email_verified_at: row.email_verified_at }),
      created_at: isoOrNull(row.created_at),
      tiktok,
      launcher,
      widgets: { total: widgetTotal, live: widgetLive },
      scenes: { total: sceneTotal, live: sceneLive },
      // No beta table exists in the approved 001–027 schema. Keep the UI
      // filter usable while making the absence explicit rather than inventing
      // a beta state or test result.
      beta: { status: "none", notes: "", available: false },
      readiness: creatorReadiness(row, tiktok, launcher)
    };
  });

  const summary = {
    creators: creators.length,
    tiktok_connected: creators.filter(creator => creator.tiktok.connected).length,
    sync_fresh: creators.filter(creator => ["fresh", "recent"].includes(creator.tiktok.sync.key)).length,
    launcher_online: creators.filter(creator => creator.launcher.connection.key === "online").length,
    // These states have no backing table or verified runtime signal in this
    // schema. null keeps the admin UI from presenting a false zero.
    beta_pending: null,
    beta_active: null,
    live_now: null
  };

  return {
    ok: true,
    generated_at: new Date(now).toISOString(),
    source: "accounts + creator_projects + launcher_devices + tiktok_connections",
    limitations: {
      provider_profile: "not_projected",
      beta_state: "not_available_in_schema",
      live_state: "not_verified_by_this_read_model"
    },
    summary,
    creators
  };
}

export async function adminCreatorOverview(req) {
  const admin = await requireAdmin(req);
  if (admin.error) return admin;
  const pool = getPool();
  if (!pool) return { error: "DATABASE_NOT_CONFIGURED", status: 503 };
  const result = await pool.query(adminCreatorOverviewSql);
  return buildAdminCreatorOverview(result.rows);
}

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

// Migration 031 is additive and may not exist on an older installation. The
// enriched query is attempted first; adminCreatorOverview falls back to the
// legacy read model on 42P01 instead of turning missing optional schema into a
// false beta state or a hard outage.
export const adminCreatorOverviewWithBetaSql = adminCreatorOverviewSql
  .replace("    ld.updated_at as launcher_updated_at,\n", "    ld.updated_at as launcher_updated_at,\n    beta.member_status as beta_member_status,\n    beta.cohort_status as beta_cohort_status,\n    beta.cohort_name as beta_cohort_name,\n")
  .replace("  order by a.created_at desc\n", "  left join lateral (\n    select bcm.status as member_status, bc.status as cohort_status, bc.name as cohort_name\n      from beta_cohort_members bcm\n      join beta_cohorts bc on bc.id = bcm.cohort_id\n     where bcm.account_id = a.id\n     order by case bc.status when 'active' then 0 when 'paused' then 1 when 'draft' then 2 else 3 end, bc.created_at desc\n     limit 1\n  ) beta on true\n  order by a.created_at desc\n");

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

function betaState(row) {
  const member = String(row.beta_member_status || "");
  const cohort = String(row.beta_cohort_status || "");
  if (!["invited", "active", "revoked"].includes(member)) {
    return { status: "none", notes: "", available: row.beta_member_status !== undefined || row.beta_cohort_status !== undefined };
  }
  if (member === "revoked") return { status: "paused", notes: "Mitgliedschaft widerrufen", available: true, cohort_status: cohort, cohort_name: row.beta_cohort_name || null };
  if (member === "active" && cohort === "active") return { status: "active", notes: "Beta-Mitgliedschaft aktiv", available: true, cohort_status: cohort, cohort_name: row.beta_cohort_name || null };
  return { status: "pending", notes: "Beta-Einladung wartet auf Aktivierung", available: true, cohort_status: cohort, cohort_name: row.beta_cohort_name || null };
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
      beta: betaState(row),
      readiness: creatorReadiness(row, tiktok, launcher)
    };
  });

  const summary = {
    creators: creators.length,
    tiktok_connected: creators.filter(creator => creator.tiktok.connected).length,
    sync_fresh: creators.filter(creator => ["fresh", "recent"].includes(creator.tiktok.sync.key)).length,
    launcher_online: creators.filter(creator => creator.launcher.connection.key === "online").length,
    beta_pending: creators.some(creator => creator.beta.available) ? creators.filter(creator => creator.beta.status === "pending").length : null,
    beta_active: creators.some(creator => creator.beta.available) ? creators.filter(creator => creator.beta.status === "active").length : null,
    live_now: null
  };

  return {
    ok: true,
    generated_at: new Date(now).toISOString(),
    source: creators.some(creator => creator.beta.available)
      ? "accounts + creator_projects + launcher_devices + tiktok_connections + beta_cohort_members"
      : "accounts + creator_projects + launcher_devices + tiktok_connections",
    limitations: {
      provider_profile: "not_projected",
      beta_state: creators.some(creator => creator.beta.available) ? "account_scoped_cohort_membership" : "not_available_in_schema",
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
  try {
    const result = await pool.query(adminCreatorOverviewWithBetaSql);
    return buildAdminCreatorOverview(result.rows);
  } catch (error) {
    if (error?.code !== "42P01") throw error;
    const legacy = await pool.query(adminCreatorOverviewSql);
    return buildAdminCreatorOverview(legacy.rows);
  }
}

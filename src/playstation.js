import { createHash } from "node:crypto";
import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { launcherAuthorized, UUID } from "./launcher-auth.js";
import { validatePlayStationSync } from "./playstation-validation.js";
import { projectPlayStationState } from "./playstation-state.js";
import { mergedPlayStationGame, summarizePlayStationImport, validatePlayStationImport } from "./playstation-import.js";

// One launcher sync is one atomic operation. An invalid entry cannot leave a
// partially updated profile, game catalog or public video list behind.
export async function syncPlayStationFromLauncher(req, body) {
  if (!launcherAuthorized(req)) return { error: "LAUNCHER_UNAUTHORIZED", status: 401 };
  const deviceId = req?.headers?.["x-cfs-device-id"];
  if (typeof deviceId !== "string" || !UUID.test(deviceId))
    return { error: "DEVICE_ID_REQUIRED", status: 400 };
  const input = validatePlayStationSync(body);
  if (input.error) return input;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Keep the device row locked through commit. A concurrent revoke cannot
    // invalidate a sync halfway through its transaction.
    const active = await client.query(
      "update launcher_devices set last_seen_at=now(),updated_at=now() where id=$1 and status='active' and account_id is not null returning account_id",
      [deviceId]
    );
    const accountId = active.rows[0]?.account_id;
    if (!accountId) {
      await client.query("ROLLBACK");
      return { error: "DEVICE_NOT_ACTIVE", status: 403 };
    }
    // Two different paired devices may sync the same creator at once.
    // Serialize them by account so URL-based video reuse stays race-free.
    await client.query("select id from accounts where id=$1 for update", [accountId]);
    await client.query(
      `insert into creator_playstation_profiles(account_id,provider,platform,display_name,connected,updated_at)
       values($1,'launcher',$2,$3,true,now())
       on conflict(account_id) do update set provider='launcher',
       platform=case when $4 then excluded.platform else creator_playstation_profiles.platform end,
       display_name=case when $4 then excluded.display_name else creator_playstation_profiles.display_name end,
       connected=true,updated_at=now()`,
      [accountId, input.profile.platform, input.profile.display_name, body.profile !== undefined]
    );
    if (input.hasGames) {
      for (const game of input.games) {
        await client.query(
          `insert into creator_playstation_games
           (account_id,title,platform,cover_url,last_played_at,in_catalog,source,updated_at)
           values($1,$2,$3,$4,$5,$6,'launcher',now())
           on conflict(account_id,title,coalesce(platform,'')) do update set
             cover_url=excluded.cover_url,last_played_at=excluded.last_played_at,
             in_catalog=excluded.in_catalog,updated_at=now()`,
          [accountId, game.title, game.platform, game.cover_url, game.last_played_at, game.in_catalog]
        );
      }
    }
    if (input.hasVideos) {
      // Preserve IDs for unchanged URLs. No old rows are deleted by this safety release.
      for (const video of input.videos) {
        const existing = await client.query(
          "select id from creator_playstation_videos where account_id=$1 and source='launcher' and url=$2 order by updated_at desc,id limit 1",
          [accountId, video.url]
        );
        let id;
        if (existing.rows[0]) {
          id = existing.rows[0].id;
          await client.query(
            "update creator_playstation_videos set title=$3,thumbnail_url=$4,published_at=$5,updated_at=now() where id=$1 and account_id=$2",
            [id, accountId, video.title, video.thumbnail_url, video.published_at]
          );
        } else {
          const created = await client.query(
            `insert into creator_playstation_videos(account_id,title,url,thumbnail_url,published_at,source)
             values($1,$2,$3,$4,$5,'launcher') returning id`,
            [accountId, video.title, video.url, video.thumbnail_url, video.published_at]
          );
          id = created.rows[0].id;
        }
      }
      // Deletion/pruning semantics are intentionally not enabled in this release.
      // In particular, an explicit empty array must not erase historical videos.
    }
    await client.query("COMMIT");
    return { ok: true, connected: true, games_synced: input.hasGames ? input.games.length : 0,
      videos_synced: input.hasVideos ? input.videos.length : 0,
      synced_at: new Date().toISOString() };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function loadPlayStationState(accountId, publicView = false) {
  const pool = getPool();
  const loadGames = async () => {
    try {
      return await pool.query(
        `select id,title,platform,cover_url,last_played_at,in_catalog,source,
                external_game_id,identity_source,library_state,playtime_minutes,
                trophy_count,earned_trophy_count,platinum_count,progress_percent,
                metrics_source,metrics_updated_at
           from creator_playstation_games
          where account_id=$1
          order by last_played_at desc nulls last,title asc limit 500`,
        [accountId]
      );
    } catch (error) {
      if (error?.code !== "42703") throw error;
      return pool.query(
        "select id,title,platform,cover_url,last_played_at,in_catalog,source from creator_playstation_games where account_id=$1 order by last_played_at desc nulls last,title asc limit 500",
        [accountId]
      );
    }
  };
  const [profiles, games, videos, launchers] = await Promise.all([
    pool.query(
      "select provider,platform,display_name,connected,updated_at from creator_playstation_profiles where account_id=$1",
      [accountId]
    ),
    loadGames(),
    pool.query(
      "select id,title,url,thumbnail_url,published_at,source from creator_playstation_videos where account_id=$1 order by published_at desc nulls last,title asc limit 100",
      [accountId]
    ),
    pool.query(
      "select max(last_seen_at) as last_seen_at from launcher_devices where account_id=$1 and status='active'",
      [accountId]
    )
  ]);
  return projectPlayStationState({
    profile: profiles.rows[0] || null, games: games.rows, videos: videos.rows,
    lastLauncherSeenAt: launchers.rows[0]?.last_seen_at || null,
    publicView
  });
}

function schemaRequired(error) {
  return error?.code === "42703" || error?.code === "42P01";
}

async function existingImportGames(pool, accountId) {
  return (await pool.query(
    `select id,title,platform,cover_url,last_played_at,in_catalog,source,
            external_game_id,identity_source,library_state,playtime_minutes,
            trophy_count,earned_trophy_count,platinum_count,progress_percent,
            metrics_source,metrics_updated_at
       from creator_playstation_games
      where account_id=$1
      order by title asc limit 500`,
    [accountId]
  )).rows;
}

function importPreviewToken(input, existing) {
  const rows = (Array.isArray(existing) ? existing : []).map(row => ({
    id: row.id, external_game_id: row.external_game_id || null, title: row.title,
    platform: row.platform, cover_url: row.cover_url || null, last_played_at: row.last_played_at || null,
    in_catalog: row.in_catalog === true, playtime_minutes: row.playtime_minutes ?? null,
    trophy_count: row.trophy_count ?? null, earned_trophy_count: row.earned_trophy_count ?? null,
    platinum_count: row.platinum_count ?? null, progress_percent: row.progress_percent ?? null
  })).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return createHash("sha256").update(JSON.stringify({ input, existing: rows }), "utf8").digest("base64url");
}

export async function previewPlayStationImport(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const input = validatePlayStationImport(body);
  if (input.error) return input;
  try {
    const existing = await existingImportGames(getPool(), account.id);
    const summary = summarizePlayStationImport(input, existing);
    return { ok: true, preview: { ...summary, operations: undefined, preview_token: importPreviewToken(input, existing) } };
  } catch (error) {
    if (schemaRequired(error)) return { error: "PLAYSTATION_IMPORT_SCHEMA_REQUIRED", status: 503 };
    throw error;
  }
}

export async function importPlayStationGames(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const input = validatePlayStationImport(body);
  if (input.error) return input;
  if (typeof body?.preview_token !== "string" || body.preview_token.length < 32) return { error: "PLAYSTATION_IMPORT_PREVIEW_REQUIRED", status: 409 };
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("select id from accounts where id=$1 for update", [account.id]);
    const existing = await existingImportGames(client, account.id);
    if (body.preview_token !== importPreviewToken(input, existing)) {
      await client.query("ROLLBACK");
      return { error: "PLAYSTATION_IMPORT_PREVIEW_STALE", status: 409 };
    }
    const summary = summarizePlayStationImport(input, existing);
    for (const operation of summary.operations) {
      const game = mergedPlayStationGame(operation.existing, operation.game);
      if (operation.existing) {
        await client.query(
          `update creator_playstation_games
              set title=$3,platform=$4,cover_url=$5,last_played_at=$6,in_catalog=$7,
                  source='manual_import',external_game_id=$8,identity_source=$9,
                  library_state=$10,playtime_minutes=$11,trophy_count=$12,
                  earned_trophy_count=$13,platinum_count=$14,progress_percent=$15,
                  metrics_source=$16,metrics_updated_at=$17,updated_at=now()
            where id=$1 and account_id=$2`,
          [operation.existing.id, account.id, game.title, game.platform, game.cover_url,
            game.last_played_at, game.in_catalog, game.external_game_id, game.identity_source,
            game.library_state, game.playtime_minutes, game.trophy_count,
            game.earned_trophy_count, game.platinum_count, game.progress_percent,
            game.metrics_source, game.metrics_updated_at]
        );
      } else {
        await client.query(
          `insert into creator_playstation_games
             (account_id,title,platform,cover_url,last_played_at,in_catalog,source,
              external_game_id,identity_source,library_state,playtime_minutes,
              trophy_count,earned_trophy_count,platinum_count,progress_percent,
              metrics_source,metrics_updated_at)
           values($1,$2,$3,$4,$5,$6,'manual_import',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
          [account.id, game.title, game.platform, game.cover_url, game.last_played_at,
            game.in_catalog, game.external_game_id, game.identity_source, game.library_state,
            game.playtime_minutes, game.trophy_count, game.earned_trophy_count,
            game.platinum_count, game.progress_percent, game.metrics_source,
            game.metrics_updated_at]
        );
      }
    }
    await client.query(
      `insert into creator_playstation_profiles(account_id,provider,platform,display_name,connected,updated_at)
       values($1,'manual_import',$2,$3,true,now())
       on conflict(account_id) do update set provider='manual_import',
       platform=coalesce(excluded.platform,creator_playstation_profiles.platform),
       display_name=coalesce(excluded.display_name,creator_playstation_profiles.display_name),
       connected=true,updated_at=now()`,
      [account.id, input.profile.platform, input.profile.display_name]
    );
    await client.query("COMMIT");
    return { ok: true, imported: { total: summary.total, creates: summary.creates, updates: summary.updates, duplicates: summary.duplicate_count }, source: "manual_import", imported_at: new Date().toISOString() };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (schemaRequired(error)) return { error: "PLAYSTATION_IMPORT_SCHEMA_REQUIRED", status: 503 };
    throw error;
  } finally {
    client.release();
  }
}

export async function getPlayStationState(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  return loadPlayStationState(account.id);
}

export async function getPlayStationVisibility(req) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  try {
    const row = (await getPool().query(
      "select playstation_enabled,updated_at from creator_public_visibility where account_id=$1",
      [account.id]
    )).rows[0];
    return { ok: true, playstation_enabled: row?.playstation_enabled === true, updated_at: row?.updated_at || null };
  } catch (error) {
    if (error?.code === "42P01") return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 };
    throw error;
  }
}

export async function setPlayStationVisibility(req, body) {
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.playstation_enabled !== "boolean") {
    return { error: "INVALID_PUBLIC_VISIBILITY", status: 400 };
  }
  try {
    const row = (await getPool().query(
      `insert into creator_public_visibility(account_id,playstation_enabled,updated_at)
       values($1,$2,now())
       on conflict(account_id) do update set playstation_enabled=excluded.playstation_enabled,updated_at=now()
       returning playstation_enabled,updated_at`,
      [account.id, body.playstation_enabled]
    )).rows[0];
    return { ok: true, playstation_enabled: row.playstation_enabled === true, updated_at: row.updated_at };
  } catch (error) {
    if (error?.code === "42P01") return { error: "PUBLIC_VISIBILITY_SCHEMA_REQUIRED", status: 503 };
    throw error;
  }
}

export async function publicPlayStationState() {
  const emails = [process.env.CFS_ADMIN_DESKTOP_OWNER_EMAIL,
    ...String(process.env.CFS_ADMIN_EMAILS || "").split(",")]
    .map(value => String(value || "").trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return {
    ...projectPlayStationState({ publicView: true }),
    message: "PlayStation Network ist noch nicht veröffentlicht."
  };
  const account = (await getPool().query(
    "select id from accounts where lower(email)=any($1::text[]) order by created_at asc limit 1",
    [emails]
  )).rows[0];
  if (!account) return {
    ...projectPlayStationState({ publicView: true }),
    message: "PlayStation Network ist noch nicht verbunden."
  };
  try {
    const visibility = (await getPool().query(
      "select playstation_enabled from creator_public_visibility where account_id=$1",
      [account.id]
    )).rows[0];
    if (visibility?.playstation_enabled !== true) return {
      ...projectPlayStationState({ publicView: true }),
      message: "PlayStation-Daten sind für die öffentliche Website nicht freigegeben."
    };
  } catch (error) {
    if (error?.code === "42P01") return {
      ...projectPlayStationState({ publicView: true }),
      message: "Öffentliche PlayStation-Sichtbarkeit ist noch nicht eingerichtet."
    };
    throw error;
  }
  return loadPlayStationState(account.id, true);
}

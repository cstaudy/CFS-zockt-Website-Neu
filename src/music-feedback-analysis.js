import { getPool } from "./db.js";
import { requireAccount } from "./projects.js";
import { analyzeCfsMusicFeedback } from "./cfs-ai-music-feedback-client.js";
import { musicFeedbackLocalEnabled } from "./music-feedback-projects.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function analyzeOwnerMusicFeedback(req, resourceId, resourceKind = "project") {
  if (!musicFeedbackLocalEnabled(req)) return { error: "NOT_FOUND", status: 404 };
  const account = await requireAccount(req);
  if (!account) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  if (!UUID.test(String(resourceId || "")) || !["project", "asset"].includes(resourceKind)) return { error: "MUSIC_RESOURCE_NOT_FOUND", status: 404 };
  const result = await getPool().query(`select r.source_review_id as id,r.source_version as version,r.moderation_status as status,
      r.ratings,r.comments,r.source_updated_at
    from creator_music_review_projection r
    join creator_music_share_grants g on g.id=r.share_id and g.status='active' and (g.expires_at is null or g.expires_at>now())
    join cfscord_account_links l on l.website_account_id=g.recipient_website_account_id and l.cfscord_account_id=g.recipient_cfscord_account_id and l.version=g.link_version and l.status='active' and l.revoked_at is null
    where r.owner_account_id=$1 and ${resourceKind === "project" ? "r.project_id" : "r.asset_id"}=$2 and r.moderation_status='visible'
    order by r.source_review_id`, [account.id, resourceId]);
  const reviews = result.rows.map(row => ({ id: row.id, version: Number(row.version), status: row.status, ratings: row.ratings, comments: row.comments, updated_at: row.source_updated_at instanceof Date ? row.source_updated_at.toISOString() : String(row.source_updated_at) }));
  try { return { ok: true, analysis: await analyzeCfsMusicFeedback(reviews) }; }
  catch { return { error: "CFS_MUSIC_ANALYSIS_UNAVAILABLE", status: 503 }; }
}

import { websiteLinkEventObjectId } from "./ecosystem-event-outbox.js";
import { revokeCFScordLinksInTransaction } from "./ecosystem-media.js";

const validFence = row => row && typeof row === "object" && /^[a-f0-9]{64}$/i.test(String(row.link_generation_id || ""))
  && Number.isSafeInteger(row.object_version) && row.object_version > 0 && ["active", "unlinked"].includes(row.status);

/**
 * Reconcile a restored Website snapshot against a separately obtained,
 * authenticated CFScord link-fence snapshot. Run only while the independent
 * restore safe-mode switch is on. Missing or inconsistent fences revoke access.
 * This helper never clears restore safe mode.
 */
export async function reconcileRestoredWebsiteLinks(client, { cfscordFences, env = process.env } = {}) {
  if (env.CFS_ECOSYSTEM_RUNTIME !== "local" || env.CFS_ECOSYSTEM_RESTORE_RECONCILIATION !== "local"
      || env.CFS_ECOSYSTEM_RESTORE_SAFE_MODE !== "true" || env.NODE_ENV === "production" || env.RENDER) {
    return { error: "RESTORE_RECONCILIATION_DISABLED", status: 503 };
  }
  if (!Array.isArray(cfscordFences) || cfscordFences.length > 10_000 || cfscordFences.some(row => !validFence(row))) return { error: "RESTORE_FENCE_SET_INVALID", status: 400 };
  const fences = new Map();
  for (const fence of cfscordFences) {
    if (fences.has(fence.link_generation_id)) return { error: "RESTORE_FENCE_DUPLICATE", status: 400 };
    fences.set(fence.link_generation_id, fence);
  }
  const links = (await client.query("select website_account_id,cfscord_account_id,version from cfscord_account_links where status='active' and revoked_at is null order by website_account_id,cfscord_account_id for update")).rows;
  let preserved = 0, revoked = 0;
  for (const link of links) {
    const version = Number(link.version);
    const id = websiteLinkEventObjectId(link.website_account_id, link.cfscord_account_id, version);
    const fence = fences.get(id);
    if (fence?.status === "active" && fence.object_version === version * 2) { preserved += 1; continue; }
    // Unknown, absent, terminal, stale, and inconsistent restore states deny access.
    const result = await revokeCFScordLinksInTransaction(client, { websiteAccountId: link.website_account_id, cfscordAccountId: link.cfscord_account_id }, env);
    if (result.error) return result;
    revoked += 1;
  }
  return { ok: true, checked: links.length, preserved, revoked, safe_mode_remains_enabled: true };
}

import { createServer } from "node:http";
import { requestId } from "./src/request-id.js";
import { requestOriginAllowed } from "./src/request-origin.js";
import { applySecurityHeaders } from "./src/http-security-headers.js";
import { readJson as readJsonBody } from "./src/request-json.js";
import { receiveRawToTemp, maxBufferedUploadBytes, cleanupStaleUploadTempDirs } from "./src/request-raw.js";
import { loginThrottle } from "./src/login-throttle.js";
import { createReadStream } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream";
import { access, readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { closeDatabase, databaseCheck, databasePoolOptions, getPool } from "./src/db.js";
import { runRuntimeDatabaseIdentityDiagnostic } from "./src/runtime-db-identity-diagnostic.js";
import { maintenanceEnabled, maintenanceBlocks, maintenancePayload, maintenanceReadyPayload } from "./src/maintenance-mode.js";
import { oauthStateCleanupEnabled, startOAuthStateCleanup } from "./src/oauth-state-cleanup.js";
import { currentAccount, sessionFromRequest, login, logout, register, cookie, sessionCookieName, requestPasswordReset, resetPassword, updateProfile, changePassword, listSessions, logoutAll, exportAccount, deleteAccount } from "./src/auth.js";
import { consumeLocalIdentityCode, createLocalIdentityCallbackRedirect, createLocalIdentityConsent, issueLocalIdentityCode, localIdentityConfig, localIdentityConsentCookieHeader, readLocalIdentityCookie, verifyLocalIdentityConsent } from "./src/cfscord-identity-transactions.js";
import { sameSecretValue } from "./src/provider-oauth.js";
import { askSharedCfsKnowledge } from "./src/cfs-knowledge-client.js";
import { deleteMusicFeedbackProject, getMusicFeedbackProject, listMusicFeedbackProjects, musicFeedbackLocalEnabled, saveMusicFeedbackProject } from "./src/music-feedback-projects.js";
import { activateCFScordLink, authorizeCFScordMedia, changeMusicShare, createMusicShare, ecosystemMediaLocalEnabled, listCFScordMusic, listOwnerCFScordLinks, listOwnerMusicReviews, listOwnerMusicShares, revokeCFScordLink, revokeCFScordLinkFromProduct, revokeMusicShare, syncCFScordReview } from "./src/ecosystem-media.js";
import { receiveCFScordAccountDeletionEvent } from "./src/cfscord-account-deletion-receiver.js";
import { accountAccessView } from "./src/admin-access.js";
import { mailStatus } from "./src/mail.js";
import { sendOwnerResendTest } from "./src/admin-test-mail.js";
import { requestEmailVerification as requestVerifiedEmail, verifyEmail as verifyVerifiedEmail } from "./src/email-verification.js";
import { registrationPolicy, publicRegistrationRequiresVerifiedEmail } from "./src/registration-policy.js";
import { registrationThrottle } from "./src/registration-throttle.js";
import { clientAddress } from "./src/client-address.js";
import { cleanupExpiredSharedRateLimits, consumeSharedRateLimits, sharedRateLimitsEnabled } from "./src/shared-rate-limit.js";
import { mfaStatus, mfaSetup, mfaEnable, mfaDisable, mfaRecovery } from "./src/mfa.js";
import { finishMfaLogin, pendingMfaCookie, clearPendingMfaCookie } from "./src/mfa-login.js";
import { createSupportReport, listSupportReports, updateSupportReport } from "./src/support.js";
import { gameState, gameRuntime, gameRules, getPublicGameRuntime } from "./src/games.js";
import { modulesState, launcherModuleState, audioModuleState } from "./src/modules.js";
import { readCreatorEvidence, readLauncherEvidence, streamReadiness, technicalStatus } from "./src/creator-status-evidence.js";
import { publicReviews } from "./src/reviews.js";
import { analyzeOwnerMusicFeedback } from "./src/music-feedback-analysis.js";
import { createProject, deleteProject, listProjects, updateProject, requireAdmin, requireAccount } from "./src/projects.js";
import { createScene, listScenes, updateScene } from "./src/studio-adapter.js";
import { getPublicScene } from "./src/scene-output.js";
import { controlManualWidget, createWidget, deleteWidget, getWidget, listWidgets, updateWidget } from "./src/widget-adapter.js";
import { getPublicWidget } from "./src/widget-output.js";
import { listAssets, uploadAsset, updateAsset, deleteAsset } from "./src/assets.js";
import { createPackage, listPackages, listShopCatalog, listPublicShopCatalog, getTechnicalShopProduct, convertBundle } from "./src/packages.js";
import { startTikTok, finishTikTok, tiktokConfigured, getTikTokStatus, getTikTokContent, disconnectTikTok, syncTikTok, publicTikTokVideos, clearTikTokCaches } from "./src/tiktok.js";
import { startTikTokReview, finishTikTokReview, reviewCallbackSelected, readTikTokReview, disconnectTikTokReview, tiktokReviewAvailable } from "./src/tiktok-review.js";
import { startTwitch, finishTwitch, twitchConfigured, getTwitchStatus, getTwitchContent, disconnectTwitch, syncTwitch } from "./src/twitch.js";
import { getPlayStationState, getPlayStationVisibility, importPlayStationGames, previewPlayStationImport, publicPlayStationState, setPlayStationVisibility, syncPlayStationFromLauncher } from "./src/playstation.js";
import { publicGamesFromPlayStation } from "./src/public-games.js";
import { clearYoutubePublicCache, publicYoutube, youtubePublicConfigured } from "./src/youtube-public.js";
import { startYouTube, finishYouTube, youtubeConfigured, getYouTubeStatus, getYouTubeContent, disconnectYouTube, syncYouTube, getYouTubeVisibility, setYouTubeVisibility } from "./src/youtube.js";
import { startInstagram, finishInstagram, instagramConfigured, getInstagramStatus, getInstagramContent, disconnectInstagram, syncInstagram, getInstagramVisibility, setInstagramVisibility, publicInstagram } from "./src/instagram.js";
import { startFacebook, finishFacebook, facebookConfigured, getFacebookStatus, getFacebookContent, disconnectFacebook, syncFacebook, getFacebookVisibility, setFacebookVisibility, publicFacebook } from "./src/facebook.js";
import { discordPublicConfigured, publicDiscordCommunity } from "./src/discord-public.js";
import { discordBotStatus } from "./src/discord-bot-status.js";
import { builderState, saveBundle, renameBundle, deleteBundle } from "./src/universal-builder.js";
import { listDevices, getDeviceLink, confirmDevice, revokeDevice, registerDevice, launcherHeartbeat } from "./src/launcher.js";
import { listToolProjects, getToolProject, saveToolProject, deleteToolProject, listClips, createClip, updateClip, deleteClip, orderClips } from "./src/tool-projects.js";
import { saveCutProjectAndClips } from "./src/cut-project-save.js";
import { getStreamStudioState, saveStreamStudioState } from "./src/stream-studio-state.js";
import { readProviderCapabilities } from "./src/provider-capabilities.js";
import { listMakerBundles, saveMakerBundle, controlMakerBundle, rotateMakerToken, deleteMakerBundle, getPublicMakerBundle } from "./src/stream-maker.js";
import { createCutProject, saveCutProject, archiveCutProject } from "./src/cut-project-crud.js";
import { listJobs, createJob, cancelJob, claimJobs, heartbeatLauncherJob, updateLauncherJob } from "./src/tool-jobs.js";
import { listUserMedia, uploadUserMedia, deleteUserMedia } from "./src/user-media.js";
import { abortUploadSession, createUploadSession, expireUploadSessions, getUploadSession, putUploadSessionPart, uploadSessionPolicy } from "./src/upload-sessions.js";
import { finalizeUploadSession } from "./src/upload-session-finalize.js";
import { uploadSessionHttpError } from "./src/upload-session-http-error.js";
import { deletePanelSet, duplicatePanelSet, listPanelSets, savePanelSet } from "./src/panel-sets.js";
import { convertMedia } from "./src/media-converter.js";
import { listPresets, savePreset, deletePreset } from "./src/creator-presets.js";
import { publicTwitchState, publicTwitchCommunity, publicTwitchMedia } from "./src/public-twitch.js";
import { receiveTwitchEventSub, eventSubIngestionConfigured } from "./src/twitch-eventsub-ingestion.js";
import { paypalStatus, createPayPalOrder, capturePayPalOrder } from "./src/paypal.js";
import { publicLiveControl } from "./src/public-live.js";
import { creatorSettings, creatorBrandProfiles } from "./src/creator-settings.js";
import { uploadRoot, uploadStorage, persistentUploadsConfigured, mediaUploadsEnabled, storageProviderStatus } from "./src/upload-storage.js";
import { mediaUploadStatusPayload } from "./src/media-upload-status.js";
import { uploadDeliveryHeaders } from "./src/upload-media-policy.js";
import { issueOwnedStorageAccess, verifyConfiguredStorageAccess } from "./src/storage-access.js";
import { launcherConfigured } from "./src/launcher-auth.js";
import { launcherReleasePolicy } from "./src/launcher-release-policy.js";
import { adminCreatorOverview } from "./src/admin-creator-suite.js";
import { recordRequest, requestFailureSummary, runtimeSnapshot } from "./src/runtime-metrics.js";
import { previewPublisher } from "./src/publisher-preview.js";
import { listPublisherDrafts, persistPublisherDraft, cancelPublisherDraft } from "./src/publisher-draft-store.js";
import { createPublisherQueueJob, listPublisherQueue, cancelPublisherQueueJob, preparePublisherQueueJob } from "./src/publisher-pipeline.js";
import { runLocalMultistreamTest } from "./src/local-multistream.js";
import { listPlannerItems, createPlannerItem, updatePlannerItem, cancelPlannerItem } from "./src/creator-planner.js";
import { getAnalyticsCenter } from "./src/analytics-center.js";
import { getStreamPreflight } from "./src/stream-preflight.js";
import { releaseOperations, adminBetaCenter, createReleaseCohort, updateReleaseCohort, saveCohortMember, saveReleaseAcceptance, saveReleaseDecision, creatorBetaFeedback, adminBetaFeedback, ownerBetaTesters, ownerBetaCandidates, ownerBetaGate, ownerBetaPreview, ownerBetaInvitations, ownerBetaCancel } from "./src/admin-beta.js";
import { listBetaTestSessions, startBetaTestSession, getBetaTestSession, updateBetaTestSession, adminBetaTestSessions, adminBetaTestSessionDetail } from "./src/beta-test-sessions.js";
import { listAdminCatalog, createAdminCatalogProduct, updateAdminCatalogProduct, duplicateAdminCatalogProduct, setAdminCatalogStatus, bumpAdminCatalogVersion } from "./src/admin-catalog.js";
import { readAdminElevation, grantAdminElevation, revokeAdminElevation, requireAdminMutation } from "./src/admin-elevation.js";
import { issueCreatorInvitation, issueCreatorInvitationsBulk, acceptCreatorInvitation, cleanupCreatorInvitations, listCreatorInvitationAdmin, resendCreatorInvitation, revokeCreatorInvitation, searchCreatorAccessAccounts, updateCreatorAccess } from "./src/creator-invitations.js";
import { exportAdminAudit, adminIncidentState, listAdminReviews, moderateAdminReview, adminCspReports, adminConfigDoctor, adminBillingCenter, adminProductionEvidence, adminProductionReadiness, updateCreatorBeta } from "./src/admin-operations.js";
import { listWebsitePages, getWebsitePage, createWebsitePage, saveWebsiteDraft, publishWebsitePage, listWebsiteVersions, restoreWebsiteVersion, getWebsiteStudioWorkspace, saveWebsiteStudioWorkspace, publishWebsiteStudioWorkspace, registerWebsiteMedia, saveWebsiteTemplate, saveWebsiteComponent, publicWebsiteContent } from "./src/website-studio.js";
import { cleanupOrphanUploadObjects } from "./src/upload-object-lifecycle.js";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
await cleanupStaleUploadTempDirs().catch(error => console.error("upload_temp_cleanup_failed", error?.code || "UNKNOWN"));
const uploadSessionCleanupTimer = setInterval(() => {
  expireUploadSessions(getPool()).catch(error => console.error("upload_session_cleanup_failed", error?.code || "UNKNOWN"));
}, 15 * 60 * 1000);
uploadSessionCleanupTimer.unref();
const port = Number(process.env.PORT || 10000);
const host = process.env.HOST || "0.0.0.0";
const startedAt = new Date().toISOString();
const version = process.env.RENDER_GIT_COMMIT || process.env.APP_VERSION || "local";
const maxBodyBytes = maxBufferedUploadBytes;
const maxJsonBytes = 1024 * 1024;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm"
};

function json(res, status, payload) {
  if (payload?.error === "ADMIN_REAUTH_REQUIRED" && !payload.code) {
    payload = { ...payload, code: "admin_reauth_required" };
  }
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(body);
}

async function receiveUploadTemp(req, res, sizeError, maxBytes = maxBufferedUploadBytes) {
  if (!mediaUploadsEnabled) {
    json(res, 503, { error: "MEDIA_UPLOADS_DISABLED", reason: "DURABLE_MEDIA_STORAGE_NOT_VERIFIED" });
    return null;
  }
  try { return await receiveRawToTemp(req, maxBytes); }
  catch (error) {
    if (error?.message === "UPLOAD_CLIENT_ABORTED" || req.aborted || (req.destroyed && req.complete !== true) || res.destroyed) return null;
    if (error?.message === "PAYLOAD_EMPTY") {
      json(res, 400, { error: sizeError });
      return null;
    }
    if (error?.message === "PAYLOAD_TOO_LARGE") {
      json(res, 413, { error: "PAYLOAD_TOO_LARGE" });
      return null;
    }
    if (error?.message === "UPLOAD_CONCURRENCY_LIMIT") {
      res.shouldKeepAlive = false;
      res.setHeader("connection", "close");
      json(res, 429, { error: error.message });
      return null;
    }
    if (error?.message === "UPLOAD_QUEUE_TIMEOUT") {
      res.shouldKeepAlive = false;
      res.setHeader("connection", "close");
      json(res, 429, { error: error.message });
      return null;
    }
    if (error?.message === "UPLOAD_TIMEOUT") {
      json(res, 408, { error: error.message });
      return null;
    }
    throw error;
  }
}

async function sharedLimit(req, res, scope, limit, windowSeconds, extraKey = "") {
  let enabled;
  try { enabled = sharedRateLimitsEnabled(); }
  catch { json(res, 503, { error: "RATE_LIMIT_CONFIGURATION_INVALID" }); return false; }
  if (!enabled) return true;
  try {
    const address = clientAddress(req);
    const buckets = [{ scope: `api-${scope}-ip`, key: address, limit, windowSeconds }];
    if (extraKey) buckets.push({ scope: `api-${scope}-pair`, key: `${address}\0${extraKey}`, limit: Math.max(1, Math.floor(limit / 2)), windowSeconds });
    const result = await consumeSharedRateLimits({ buckets });
    if (!result.allowed) {
      res.setHeader("retry-after", String(result.retryAfter));
      json(res, 429, { error: "RATE_LIMITED", code: "rate_limited" });
      return false;
    }
    return true;
  } catch {
    // Missing migration, untrusted proxy metadata, TLS or database outages
    // must not silently downgrade an explicitly enabled shared limiter.
    json(res, 503, { error: "SHARED_RATE_LIMIT_UNAVAILABLE" });
    return false;
  }
}

async function readJson(req) {
  return readJsonBody(req, maxJsonBytes);
}

async function countRows(pool, sql, values = []) {
  try {
    const result = await pool.query(sql, values);
    const value = Number(result.rows?.[0]?.count);
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  } catch (error) {
    if (error?.code === "42P01") return null;
    throw error;
  }
}

const publicRootFiles = new Set([
  "index.html", "favicon.ico", "app-icon.png",
  "robots.txt", "sitemap.xml", "site.webmanifest", "cfs-studio.webmanifest", "cfs-admin.webmanifest",
  "tiktokILFZkTytsqnXMDfhoe9ZXPaC1QNSYhgw.txt"
]);
const publicDirectories = new Set(["assets", "pages", "widgets", "games", "auth"]);

function safePath(urlPath) {
  let requested;
  try { requested = decodeURIComponent(urlPath === "/" ? "/index.html" : urlPath); }
  catch { return null; }
  if (!requested.startsWith("/") || requested.includes("\\") || requested.includes("\0")) return null;
  if (requested === "/.well-known/security.txt") return resolve(root, ".well-known", "security.txt");
  if (requested === "/config/monetization.json") return resolve(root, "config", "monetization.json");
  const segments = requested.slice(1).split("/");
  if (segments.some(segment => !segment || segment === "." || segment === ".." || segment.startsWith("."))) return null;
  if (segments.length === 1 ? !publicRootFiles.has(segments[0]) : !publicDirectories.has(segments[0])) return null;
  if (segments[0] === "assets" && segments[1] === "uploads") {
    if (segments.length < 3) return null;
    const uploadedFile = resolve(uploadRoot, ...segments.slice(2));
    return uploadedFile.startsWith(uploadRoot + sep) ? uploadedFile : null;
  }
  const candidate = resolve(root, ...segments);
  return candidate.startsWith(root + sep) ? candidate : null;
}

// Compress only repository-owned public styles/scripts, never authenticated
// uploads, API responses, HTML carrying capabilities, or user-generated data.
function acceptsStaticGzip(header) {
  const values = new Map();
  for (const entry of String(header || "").split(",")) {
    const [encoding, ...parameters] = entry.trim().toLowerCase().split(";");
    if (!encoding) continue;
    const quality = parameters.find(parameter => parameter.trim().startsWith("q="));
    const q = quality === undefined ? 1 : Number(quality.trim().slice(2));
    values.set(encoding, Number.isFinite(q) && q >= 0 && q <= 1 ? q : 0);
  }
  return (values.get("gzip") ?? values.get("*") ?? 0) > 0;
}

function parseUploadRange(header, size) {
  if (!header) return { range: null, status: 200 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!match || (!match[1] && !match[2]) || size <= 0) return { error: true };
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { error: true };
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return { error: true };
    end = Math.min(end, size - 1);
  }
  return { range: { start, end }, status: 206 };
}

async function serveStatic(req, res) {
  const requestUrl = new URL(req.url, "http://localhost");
  const pathname = requestUrl.pathname;
  const filePath = safePath(pathname);
  if (!filePath) return json(res, 403, { error: "FORBIDDEN", message: "Ungültiger Pfad." });
  const isUpload = pathname.startsWith("/assets/uploads/");
  const storagePath = isUpload ? pathname.slice("/assets/uploads/".length) : null;
  if (isUpload) {
    const pool = getPool();
    // Public widget assets are a deliberate exception, but only for an image
    // referenced as an exact string in a published project of the SAME owner.
    // Never expose user_media or another creator's unpublished files.
    let published = { rows: [{ allowed: false }] };
    if (pool) {
      let websiteStudioPublicAssetSchema = false;
      try {
        const schema = (await pool.query(
          "select to_regclass('public.website_studio_pages') as pages, to_regclass('public.website_studio_page_versions') as versions, to_regclass('public.website_studio_media') as media, to_regclass('public.website_studio_designs') as designs, to_regclass('public.website_studio_navigation') as navigation"
        )).rows[0];
        websiteStudioPublicAssetSchema = Boolean(schema?.pages && schema?.versions && schema?.media && schema?.designs && schema?.navigation);
      } catch { /* Missing optional schema must remain a neutral private-asset state. */ }
      const websiteStudioPublicAssetSql = websiteStudioPublicAssetSchema
        ? `union all
            select 1 from creator_assets asset
            join website_studio_pages page on page.account_id=asset.account_id and page.status='published'
            join website_studio_page_versions version on version.page_id=page.id and version.account_id=page.account_id and version.revision=page.published_revision and version.state='published'
            join website_studio_media website_media on website_media.account_id=asset.account_id and website_media.storage_path=asset.storage_path and website_media.visibility='published'
            where asset.storage_path=$1
              and (page.source_path is null or page.source_path in ('index.html','pages/shop.html','pages/merch.html','pages/support.html'))
              and not exists (
                select 1 from website_studio_pages other
                join website_studio_page_versions ov on ov.page_id=other.id and ov.account_id=other.account_id and ov.revision=other.published_revision and ov.state='published'
                where other.slug=page.slug and other.id<>page.id and other.status='published'
                  and (other.source_path is null or other.source_path in ('index.html','pages/shop.html','pages/merch.html','pages/support.html'))
              )
              and (
                jsonb_path_exists(version.document,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text))
                or exists (select 1 from website_studio_designs design where design.account_id=asset.account_id and design.published_revision is not null
                  and jsonb_path_exists(design.published_document,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text)))
                or exists (select 1 from website_studio_navigation nav where nav.account_id=asset.account_id and nav.published_revision is not null
                  and jsonb_path_exists(nav.published_document,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text)))
              )`
        : "";
      try {
        published = await pool.query(
          `select exists(
            select 1 from creator_assets asset
            join creator_projects project on project.account_id=asset.account_id
            where asset.storage_path=$1
              and project.status='published'
              and project.kind in ('widget','scene')
              and jsonb_path_exists(project.data,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text))
            ${websiteStudioPublicAssetSql}
          ) as allowed`,
          [storagePath, `/assets/uploads/${storagePath}`]
        );
      } catch (error) {
        if (error?.code !== "42P01") throw error;
        published = await pool.query(
          `select exists(
            select 1 from creator_assets asset
            join creator_projects project on project.account_id=asset.account_id
            where asset.storage_path=$1 and project.status='published' and project.kind in ('widget','scene')
              and jsonb_path_exists(project.data,'$.** ? (@ == $url)'::jsonpath,jsonb_build_object('url',$2::text))
          ) as allowed`,
          [storagePath, `/assets/uploads/${storagePath}`]
        );
      }
    }
    const publicWidgetAsset = published.rows[0]?.allowed === true;
    if (!publicWidgetAsset) {
      const account = await currentAccount(req);
      const accessGrant = account ? null : verifyConfiguredStorageAccess(requestUrl.searchParams.get("access_token"), storagePath);
      if (!account && !accessGrant) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
      const ownerId = account?.id || accessGrant.accountId;
      const owned = await pool.query(
        `select exists(
          select 1 from creator_assets where account_id=$1 and storage_path=$2
          union all
          select 1 from user_media where account_id=$1 and storage_path=$2
        ) as allowed`,
        [ownerId, storagePath]
      );
      if (!owned.rows[0]?.allowed) return json(res, 404, { error: "NOT_FOUND" });
    }
    if (!await sharedLimit(req, res, "asset-download", 120, 3600, storagePath)) return;
  }
  try {
    const info = isUpload ? await uploadStorage.head(storagePath) : await stat(filePath);
    const parsedRange = isUpload ? parseUploadRange(req.headers.range, info.size) : { range: null, status: 200 };
    if (parsedRange.error) {
      res.writeHead(416, isUpload ? { "content-range": `bytes */${info.size}`, "accept-ranges": "bytes" } : {});
      res.end();
      return;
    }
    // The Stream Maker OBS page carries a revocable signed bearer capability
    // in its URL query. Never send that URL as a Referer even to same-origin
    // CSS/JS/image requests, and never persist the page in browser caches.
    const signedObsPage = pathname === "/widgets/stream-maker.html";
    if (signedObsPage) {
      res.setHeader("referrer-policy", "no-referrer");
      res.setHeader("x-robots-tag", "noindex, nofollow, noarchive");
    }
    if (isUpload) {
      res.setHeader("referrer-policy", "no-referrer");
      res.setHeader("x-robots-tag", "noindex, nofollow, noarchive");
    }
    const compressible = !isUpload && /\.(css|js)$/i.test(filePath) && info.size >= 1024;
    const gzip = compressible && acceptsStaticGzip(req.headers["accept-encoding"]);
    const objectRead = isUpload && req.method !== "HEAD"
      ? await uploadStorage.openRead(storagePath, parsedRange.range) : null;
    res.writeHead(isUpload ? parsedRange.status : 200, {
      ...(compressible ? { "vary": "Accept-Encoding" } : {}),
      ...(gzip ? { "content-encoding": "gzip" } : {}),
      ...(isUpload ? uploadDeliveryHeaders(storagePath) :
        { "content-type": mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream" }),
      ...(isUpload ? { "accept-ranges": "bytes", "content-length": String(parsedRange.range ? parsedRange.range.end - parsedRange.range.start + 1 : info.size),
        ...(parsedRange.range ? { "content-range": `bytes ${parsedRange.range.start}-${parsedRange.range.end}/${info.size}` } : {}) } : {}),
      "cache-control": signedObsPage ? "no-store" :
        isUpload ? "private, no-store" : extname(filePath) === ".html" ? "no-cache" : "public, max-age=3600"
    });
    if (req.method === "HEAD") return res.end();
    if (isUpload) {
      pipeline(objectRead.stream, res, error => {
        if (error && !res.destroyed) res.destroy(error);
      });
      return;
    }
    const studioSlug = pathname === "/" ? "home" : pathname.match(/^\/pages\/([a-z0-9-]+)\.html$/i)?.[1];
    if (!isUpload && extname(filePath).toLowerCase() === ".html" && studioSlug) {
      const studio = await publicWebsiteContent(studioSlug);
      if (studio.available) {
        const html = await readFile(filePath, "utf8");
        const marked = html.replace(/<body(\s[^>]*)?>/i, match => `${match.replace(/>$/, "")} data-cfs-studio-page="${studioSlug}">`).replace(/<\/head>/i, match => html.includes("cfs-public-content-v181.js") ? match : '<script src="/assets/js/cfs-public-content-v181.js" defer></script></head>');
        res.end(marked);
        return;
      }
    }
    if (gzip) {
      pipeline(createReadStream(filePath), createGzip({ level: 6 }), res, error => {
        if (error && !res.destroyed) res.destroy(error);
      });
    } else {
      pipeline(createReadStream(filePath), res, error => {
        if (error && !res.destroyed) res.destroy(error);
      });
    }
  } catch (error) {
    if (res.headersSent) {
      if (!res.destroyed) res.destroy(error);
      return;
    }
    if (error?.status === 404 || error?.code === "ENOENT") {
      json(res, 404, { error: "NOT_FOUND", message: "Die angeforderte Ressource wurde nicht gefunden." });
    } else if (isUpload) {
      json(res, 503, { error: error?.message === "UPLOAD_INTEGRITY_CHECK_FAILED" ? "STORAGE_INTEGRITY_FAILED" : "STORAGE_UNAVAILABLE" });
    } else {
      json(res, 404, { error: "NOT_FOUND", message: "Die angeforderte Ressource wurde nicht gefunden." });
    }
  }
}

async function handle(req, res) {
  applySecurityHeaders(res);
  const id = requestId(req);
  req.cfsRequestId = id;
  res.setHeader("x-request-id", id);
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const method = req.method || "GET";
  if (maintenanceEnabled() && maintenanceBlocks(url.pathname)) {
    res.setHeader("retry-after", "300");
    return json(res, 503, maintenancePayload());
  }

  const isRateLimitExempt = url.pathname === "/api/health" || url.pathname === "/api/ready" ||
    url.pathname === "/api/webhooks/twitch/eventsub" || /\/api\/auth\/(?:tiktok|twitch|youtube|instagram|facebook)\/callback$/.test(url.pathname);
  if (url.pathname.startsWith("/api/") && !isRateLimitExempt &&
      !await sharedLimit(req, res, "request", 600, 300)) return;
  if (url.pathname === "/api/ecosystem/events/v1" && method === "POST") {
    const result = await receiveCFScordAccountDeletionEvent(req, getPool());
    return json(res, result.status, result.body);
  }
  if (["/api/auth/register", "/api/account/register"].includes(url.pathname) && method === "POST" &&
      !await sharedLimit(req, res, "registration", 12, 900)) return;
  if (["/api/auth/login", "/api/account/login"].includes(url.pathname) && method === "POST" &&
      !await sharedLimit(req, res, "login", 20, 900)) return;
  if (url.pathname === "/api/account/password/forgot" && method === "POST" &&
      !await sharedLimit(req, res, "password-reset", 5, 3600)) return;
  if (url.pathname === "/api/account/email/verification/request" && method === "POST" &&
      !await sharedLimit(req, res, "email-verification", 5, 3600)) return;
  if (/^\/api\/integrations\/(?:tiktok|twitch|youtube|instagram|facebook)\/start$/.test(url.pathname) && method === "GET" &&
      !await sharedLimit(req, res, "oauth-start", 20, 900)) return;
  if (url.pathname.startsWith("/api/") && method === "POST" && /upload|media/.test(url.pathname) &&
      !await sharedLimit(req, res, "upload", 30, 3600)) return;

  if (method === "OPTIONS") {
    res.writeHead(204, { "access-control-allow-methods": "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-allow-headers": "content-type,x-csrf-token" });
    return res.end();
  }
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !requestOriginAllowed(req)) {
    return json(res, 403, { error: "ORIGIN_NOT_ALLOWED", message: "Die Anfrage stammt nicht von dieser Website." });
  }

  if (url.pathname === "/api/health" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, { ok: true, service: "cfs-zockt", status: "healthy", started_at: startedAt, uptime_seconds: Math.floor(process.uptime()), version });
  }
  if (url.pathname === "/api/creator/invitations/accept" && method === "POST") {
    if (!req.headers.origin || !requestOriginAllowed(req)) return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    if (!await sharedLimit(req,res,"creator-invitation-accept",12,900)) return;
    if (!sharedRateLimitsEnabled()) {
      const limit = registrationThrottle.allow(req.socket.remoteAddress || "unknown", "creator-invitation");
      if (!limit.allowed) return json(res,429,{error:"RATE_LIMITED"});
    }
    const result = await acceptCreatorInvitation(await readJson(req));
    return json(res,result.error ? result.status : 201,result.error ? {error:result.error} : result);
  }
  if (url.pathname === "/api/admin/mail/test" && method === "POST") {
    if (!req.headers.origin || !requestOriginAllowed(req)) return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const result = await sendOwnerResendTest(req);
    return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result);
  }
  if (url.pathname === "/api/admin/creator-invitations" && method === "POST") {
    const result = await issueCreatorInvitation(req,await readJson(req));
    return json(res,result.error ? result.status : 201,result.error ? {error:result.error} : result);
  }
  if (url.pathname === "/api/admin/creator-invitations" && method === "GET") {
    const result = await listCreatorInvitationAdmin(req,url.searchParams.get("q")||"");
    return json(res,result.error ? result.status : 200,result);
  }
  if (url.pathname === "/api/admin/creator-invitations/bulk" && method === "POST") {
    const result = await issueCreatorInvitationsBulk(req,await readJson(req));
    return json(res,result.error ? result.status : result.failed ? 207 : 201,result);
  }
  const creatorInvitationAction=url.pathname.match(/^\/api\/admin\/creator-invitations\/([^/]+)\/(resend|revoke)$/);
  if (creatorInvitationAction && method === "POST") {
    const id=decodeURIComponent(creatorInvitationAction[1]);
    const result=creatorInvitationAction[2]==="resend"?await resendCreatorInvitation(req,id):await revokeCreatorInvitation(req,id);
    return json(res,result.error?result.status:200,result.error?{error:result.error}:result);
  }
  if (url.pathname === "/api/admin/creator-access" && method === "GET") {
    const result=await searchCreatorAccessAccounts(req,url.searchParams.get("q")||"");
    return json(res,result.error?result.status:200,result);
  }
  const creatorAccessMatch=url.pathname.match(/^\/api\/admin\/creator-access\/([^/]+)$/);
  if (creatorAccessMatch && method === "PUT") {
    const result=await updateCreatorAccess(req,decodeURIComponent(creatorAccessMatch[1]),await readJson(req));
    return json(res,result.error?result.status:200,result.error?{error:result.error}:result);
  }
  if (url.pathname === "/api/integrations/status" && ["GET", "HEAD"].includes(method)) {
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    return json(res, 200, mediaUploadStatusPayload(mediaUploadsEnabled));
  }
  if (url.pathname === "/api/creator/integration-capabilities" && method === "GET") {
    const account=await currentAccount(req); if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});
    const providerConfig={
      tiktok:tiktokConfigured(),
      twitch:twitchConfigured(),
      instagram:instagramConfigured(),
      facebook:facebookConfigured(),
      discord:discordPublicConfigured(),
      youtube:youtubeConfigured(),
      playstation:launcherConfigured() || Boolean(process.env.PSN_PROVIDER&&process.env.PSN_CLIENT_ID),
      obs:Boolean(process.env.OBS_WEBSOCKET_URL||process.env.OBS_WS_URL)
    };
    let platforms = null;
    try { platforms = await readProviderCapabilities(getPool(), account.id, providerConfig); }
    catch { /* Preserve the route contract; metadata failure never implies readiness. */ }
    return json(res,200,{ok:true,integrations:{platforms,platforms_status:platforms === null ? "unavailable" : "ok",oauth:[{provider:"tiktok",configured:tiktokConfigured(),oauth_implemented:true,configuration:{client_id:Boolean(process.env.TIKTOK_CLIENT_KEY),client_secret:Boolean(process.env.TIKTOK_CLIENT_SECRET),redirect_uri:Boolean(process.env.TIKTOK_REDIRECT_URI||process.env.APP_BASE_URL),session_secret:Boolean(process.env.SESSION_SECRET),provider_token_key:Boolean(process.env.PROVIDER_TOKEN_KEY)}},{provider:"twitch",configured:twitchConfigured(),oauth_implemented:true,configuration:{client_id:Boolean(process.env.TWITCH_CLIENT_ID),client_secret:Boolean(process.env.TWITCH_CLIENT_SECRET),redirect_uri:Boolean(process.env.TWITCH_REDIRECT_URI||process.env.APP_BASE_URL),session_secret:Boolean(process.env.SESSION_SECRET),provider_token_key:Boolean(process.env.PROVIDER_TOKEN_KEY)}},{provider:"youtube",configured:youtubeConfigured(),oauth_implemented:true,configuration:{client_id:Boolean(process.env.YOUTUBE_CLIENT_ID),client_secret:Boolean(process.env.YOUTUBE_CLIENT_SECRET),redirect_uri:Boolean(process.env.YOUTUBE_REDIRECT_URI||process.env.APP_BASE_URL),session_secret:Boolean(process.env.SESSION_SECRET),provider_token_key:Boolean(process.env.PROVIDER_TOKEN_KEY)}},{provider:"instagram",configured:instagramConfigured(),oauth_implemented:true,configuration:{client_id:Boolean(process.env.INSTAGRAM_APP_ID),client_secret:Boolean(process.env.INSTAGRAM_APP_SECRET),redirect_uri:Boolean(process.env.INSTAGRAM_REDIRECT_URI||process.env.APP_BASE_URL),session_secret:Boolean(process.env.SESSION_SECRET),provider_token_key:Boolean(process.env.PROVIDER_TOKEN_KEY)}},{provider:"facebook",configured:facebookConfigured(),oauth_implemented:true,configuration:{client_id:Boolean(process.env.FACEBOOK_APP_ID),client_secret:Boolean(process.env.FACEBOOK_APP_SECRET),redirect_uri:Boolean(process.env.FACEBOOK_REDIRECT_URI||process.env.APP_BASE_URL),session_secret:Boolean(process.env.SESSION_SECRET),provider_token_key:Boolean(process.env.PROVIDER_TOKEN_KEY),read_scopes:true,publish_scopes:false,stream_scopes:false}}],provider_config:providerConfig,obs_websocket:providerConfig.obs,launcher:launcherConfigured(),paypal:paypalStatus(),playstation:providerConfig.playstation}});
  }

  if (url.pathname === "/api/creator/publisher/preview" && method === "POST") {
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    const configured = { tiktok: tiktokConfigured(), twitch: twitchConfigured(), youtube: youtubeConfigured(), instagram: instagramConfigured(), facebook: facebookConfigured() };
    const result = await previewPublisher(getPool(), account.id, await readJson(req), configured);
    return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/publisher/drafts" && method === "GET") {
    const result = await listPublisherDrafts(req);
    return result.error ? json(res, result.status || 401, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/publisher/drafts" && method === "POST") {
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    const body = await readJson(req);
    const result = await persistPublisherDraft(getPool(), account.id, body?.request_id, body?.draft);
    return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, result.created ? 201 : 200, result);
  }
  const publisherDraftMatch = url.pathname.match(/^\/api\/creator\/publisher\/drafts\/([^/]+)\/cancel$/);
  if (publisherDraftMatch && method === "POST") {
    const body = await readJson(req);
    const result = await cancelPublisherDraft(req, decodeURIComponent(publisherDraftMatch[1]), body?.expected_version);
    return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/publisher/jobs" && method === "GET") {
    const result = await listPublisherQueue(req);
    return result.error ? json(res, result.status || 401, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/publisher/jobs" && method === "POST") {
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    const body = await readJson(req);
    const { request_id: requestId, ...queueBody } = body || {};
    const result = await createPublisherQueueJob(getPool(), account.id, requestId, queueBody);
    return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, result.created ? 201 : 200, result);
  }
  const publisherJobAction = url.pathname.match(/^\/api\/creator\/publisher\/jobs\/([^/]+)\/(prepare|cancel)$/);
  if (publisherJobAction && method === "POST") {
    const jobId = decodeURIComponent(publisherJobAction[1]);
    if (publisherJobAction[2] === "cancel") {
      const result = await cancelPublisherQueueJob(req, jobId);
      return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, 200, result);
    }
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    const body = await readJson(req);
    const result = await preparePublisherQueueJob(getPool(), account.id, jobId, { mock: body?.mock === true });
    return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/multistream/local-test" && method === "POST") {
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    const body = await readJson(req);
    const result = await runLocalMultistreamTest({ targets: body?.targets, payloadBytes: body?.payload_bytes, failureTarget: body?.failure_target ?? null });
    return result.error ? json(res, 400, { error: result.error }) : json(res, 200, result);
  }

  if (url.pathname === "/api/integrations/tiktok/start" && method === "GET") {
    const result = await startTikTok(req, res);
    if (result?.error) return json(res, result.status || 500, { error: result.error });
    return;
  }
  if (["/api/auth/tiktok/callback", "/auth/tiktok/callback"].includes(url.pathname) && method === "GET") { const result=await (url.pathname === "/api/auth/tiktok/callback" && await reviewCallbackSelected(req,url) ? finishTikTokReview(req,res,url) : finishTikTok(req,res,url)); if(result?.error)return json(res,result.status,{error:result.error,message:result.detail}); return; }
  if (url.pathname === "/api/integrations/tiktok/review/start" && method === "GET") { const result=await startTikTokReview(req,res); if(result?.error)return json(res,result.status,{error:result.error}); return; }
  if (url.pathname === "/api/integrations/tiktok/review/availability" && method === "GET") return json(res,200,{available:await tiktokReviewAvailable(req)});
  if (url.pathname === "/api/integrations/tiktok/review/content" && method === "GET") { const result=await readTikTokReview(req,url.searchParams.get("cursor")); return json(res,result.error ? result.status : 200,result); }
  if (url.pathname === "/api/integrations/tiktok/review/disconnect" && method === "POST") { if (!req.headers.origin || !requestOriginAllowed(req)) return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"}); const result=await disconnectTikTokReview(req); return json(res,result.error ? result.status : 200,result); }
  if (url.pathname === "/api/integrations/youtube/start" && method === "GET") { const result = await startYouTube(req, res); if (result?.error) return json(res, result.status || 500, { error: result.error }); return; }
  if (["/api/auth/youtube/callback", "/auth/youtube/callback"].includes(url.pathname) && method === "GET") { const result = await finishYouTube(req,res,url); if(result?.error)return json(res,result.status,{error:result.error}); return; }
  if (url.pathname === "/api/integrations/instagram/start" && method === "GET") { const result = await startInstagram(req, res); if (result?.error) return json(res, result.status || 500, { error: result.error }); return; }
  if (["/api/auth/instagram/callback", "/auth/instagram/callback"].includes(url.pathname) && method === "GET") { const result=await finishInstagram(req,res,url); if(result?.redirect){res.writeHead(302,{location:result.redirect});res.end();return;} if(result?.error)return json(res,result.status,{error:result.error}); return; }
  if (url.pathname === "/api/integrations/facebook/start" && method === "GET") { const result = await startFacebook(req, res); if (result?.error) return json(res, result.status || 500, { error: result.error }); return; }
  if (["/api/auth/facebook/callback", "/auth/facebook/callback"].includes(url.pathname) && method === "GET") { const result=await finishFacebook(req,res,url); if(result?.redirect){res.writeHead(302,{location:result.redirect});res.end();return;} if(result?.error)return json(res,result.status,{error:result.error}); return; }
  if (url.pathname === "/api/integrations/twitch/start" && method === "GET") {
    const result = await startTwitch(req, res);
    if (result?.error) return json(res, result.status || 500, { error: result.error });
    return;
  }
  if (url.pathname === "/api/webhooks/twitch/eventsub" && method === "POST") {
    const result = await receiveTwitchEventSub(req, res);
    if (result?.error) return json(res, result.status || 500, { error: result.error });
    if (result) return json(res, 204, result);
    return;
  }
  if (["/api/auth/twitch/callback", "/auth/twitch/callback"].includes(url.pathname) && method === "GET") { const result=await finishTwitch(req,res,url); if(result?.error)return json(res,result.status,{error:result.error}); return; }
  if (url.pathname === "/api/creator/playstation" && method === "GET") { const result=await getPlayStationState(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/playstation/visibility" && method === "GET") { const result=await getPlayStationVisibility(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/playstation/visibility" && method === "POST") { const result=await setPlayStationVisibility(req,await readJson(req)); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/playstation/import/preview" && method === "POST") { const result=await previewPlayStationImport(req,await readJson(req)); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/playstation/import" && method === "POST") { const result=await importPlayStationGames(req,await readJson(req)); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/tiktok/status" && method === "GET") { const result=await getTikTokStatus(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/tiktok/content" && method === "GET") { const result=await getTikTokContent(req,{cursor:url.searchParams.get("cursor"),maxCount:url.searchParams.get("max_count") || url.searchParams.get("maxCount") || 6}); return result.error ? json(res,result.status,result) : json(res,200,result); }
  if (url.pathname === "/api/creator/tiktok/disconnect" && method === "POST") { const result=await disconnectTikTok(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/tiktok/sync" && method === "POST") { const result=await syncTikTok(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/youtube/status" && method === "GET") { const result=await getYouTubeStatus(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/youtube/content" && method === "GET") { const result=await getYouTubeContent(req,{pageToken:url.searchParams.get("page_token"),maxResults:url.searchParams.get("max_results") || 6}); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/youtube/disconnect" && method === "POST") { const result=await disconnectYouTube(req); if(!result.error)clearYoutubePublicCache(); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/youtube/sync" && method === "POST") { const result=await syncYouTube(req); if(!result.error)clearYoutubePublicCache(); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/youtube/visibility" && method === "GET") { const result=await getYouTubeVisibility(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/youtube/visibility" && method === "POST") { const result=await setYouTubeVisibility(req,await readJson(req)); if(!result.error)clearYoutubePublicCache(); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/instagram/status" && method === "GET") { const result=await getInstagramStatus(req); return result.error ? json(res,result.status || 503,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/instagram/content" && method === "GET") { const result=await getInstagramContent(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/instagram/disconnect" && method === "POST") { const result=await disconnectInstagram(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/instagram/sync" && method === "POST") { const result=await syncInstagram(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/instagram/visibility" && method === "GET") { const result=await getInstagramVisibility(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/instagram/visibility" && method === "POST") { const result=await setInstagramVisibility(req,await readJson(req)); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/facebook/status" && method === "GET") { const result=await getFacebookStatus(req); return result.error ? json(res,result.status || 503,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/facebook/content" && method === "GET") { const result=await getFacebookContent(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/facebook/disconnect" && method === "POST") { const result=await disconnectFacebook(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/facebook/sync" && method === "POST") { const result=await syncFacebook(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/facebook/visibility" && method === "GET") { const result=await getFacebookVisibility(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/facebook/visibility" && method === "POST") { const result=await setFacebookVisibility(req,await readJson(req)); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/twitch/status" && method === "GET") { const result=await getTwitchStatus(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/twitch/content" && method === "GET") { const result=await getTwitchContent(req,{first:url.searchParams.get("first")}); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/twitch/disconnect" && method === "POST") { const result=await disconnectTwitch(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }
  if (url.pathname === "/api/creator/twitch/sync" && method === "POST") { const result=await syncTwitch(req); return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result); }

  if (url.pathname === "/api/ready" && ["GET", "HEAD"].includes(method)) {
    if (maintenanceEnabled()) return json(res, 200, maintenanceReadyPayload(process.env, version));
    const database = await databaseCheck();
    const ready = database.connected;
    return json(res, ready ? 200 : 503, { ok: ready, status: ready ? "ready" : database.configured ? "database_unavailable" : "waiting_for_database", checks: { configuration: true, database }, version });
  }

  if (url.pathname === "/api/public/site-content" && ["GET", "HEAD"].includes(method)) {
    const studioContent = await publicWebsiteContent(url.searchParams.get("slug") || "home");
    if (studioContent.available) return json(res, 200, studioContent);
    // Keep the explicit static fallback contract until the additive store is approved.
    return json(res, 200, { ok: true, available: false, source: "static_page_defaults", content: {} });
  }
  const publicGameRuntime = url.pathname.match(/^\/api\/public\/games\/runtime\/([^/]+)$/);
  if (publicGameRuntime && ["GET", "HEAD"].includes(method)) {
    const result = await getPublicGameRuntime(decodeURIComponent(publicGameRuntime[1]));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result.payload);
  }

  if (url.pathname === "/api/public/status" && ["GET", "HEAD"].includes(method)) {
    if (maintenanceEnabled()) return json(res, 200, { ok: true, service: "cfs-zockt", status: "maintenance" });
    // Public status reports real account-store readiness, not a synthetic green light.
    // Do not expose database connection strings or internal errors to visitors.
    const database = await databaseCheck();
    const accountsReady = database.connected === true;
    return json(res, 200, {
      ok: true,
      service: "cfs-zockt",
      environment: process.env.NODE_ENV || "production",
      api_version: "1",
      generated_at: new Date().toISOString(),
      status: accountsReady ? "online" : "degraded",
      message: accountsReady
        ? "Website und Datenbank sind erreichbar."
        : "Die Website ist erreichbar. Anmeldung und Creator-Speicherung sind derzeit möglicherweise eingeschränkt."
    });
  }

  if (url.pathname === "/api/public/live-session" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicTwitchState());
  }

  if (url.pathname === "/api/public/twitch/media" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicTwitchMedia({ first: url.searchParams.get("first") }));
  }

  if (url.pathname === "/api/public/youtube" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicYoutube());
  }

  if (url.pathname === "/api/public/instagram" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicInstagram());
  }
  if (url.pathname === "/api/public/facebook" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicFacebook());
  }

  if (url.pathname === "/api/admin/discord/bot-status" && method === "GET") {
    const admin=await requireAdmin(req);if(admin.error)return json(res,admin.status,{error:admin.error});
    return json(res,200,await discordBotStatus());
  }
  if (url.pathname === "/api/public/discord" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicDiscordCommunity());
  }

  if (url.pathname === "/api/public/community-stats" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, {...await publicTwitchCommunity(),...await publicDiscordCommunity(),instagram:await publicInstagram(),facebook:await publicFacebook(),tiktok_followers:null,message:"Nur bestätigte Providerdaten werden angezeigt."});
  }

  if (url.pathname === "/api/public/creator-state" && ["GET", "HEAD"].includes(method)) {
    const twitch = await publicTwitchState();
    const knownStatus = ["live", "offline"].includes(twitch?.status);
    return json(res, 200, {
      ok: true,
      available: knownStatus,
      online: twitch?.live === true,
      status: twitch?.status || "unknown",
      source: twitch?.source || "unavailable",
      stale: twitch?.stale === true,
      creator: {
        name: twitch?.channel_name || twitch?.channel || "cfs_zockt",
        profile_url: twitch?.channel_url || "https://www.twitch.tv/cfs_zockt",
        channels: twitch?.channels || {}
      },
      live: {
        active: twitch?.live === true,
        status: twitch?.status || "unknown",
        provider: twitch?.source === "twitch" ? "twitch" : "none",
        title: twitch?.title || "",
        viewers: twitch?.viewer_count ?? null,
        started_at: twitch?.started_at || null,
        updated_at: twitch?.last_success_at || null,
        last_live_at: null
      },
      game: {
        current: twitch?.game ? { name: twitch.game, platform: "twitch", source: "twitch_api", started_at: twitch?.started_at || null, elapsed_seconds: twitch?.duration_seconds ?? 0 } : null,
        recent: [],
        games: [],
        source: twitch?.source || "unavailable",
        updated_at: twitch?.last_success_at || null
      },
      social: {
        tiktok: { available: false, followers: null },
        discord: { available: false, members: null, online: null }
      }
    });
  }

  if (["/api/public/games", "/api/public/recent-games"].includes(url.pathname) && ["GET", "HEAD"].includes(method)) {
    const state = await publicPlayStationState();
    return json(res, 200, publicGamesFromPlayStation(state));
  }
  if (url.pathname === "/api/public/playstation" && ["GET", "HEAD"].includes(method)) {
    return json(res, 200, await publicPlayStationState());
  }
  // Signed capability: no cookie required, no raw project/account metadata.
  const publicMakerMatch = url.pathname.match(/^\/api\/public\/stream-maker\/([^/]+)$/);
  if (publicMakerMatch && ["GET", "HEAD"].includes(method)) {
    // This endpoint's path is a signed bearer capability. A direct browser
    // navigation to it must not carry that path into future Referer headers.
    // Set headers before any database work, including failure/404 responses.
    res.setHeader("referrer-policy", "no-referrer");
    res.setHeader("x-robots-tag", "noindex, nofollow, noarchive");
    res.setHeader("cache-control", "no-store");
    const result = await getPublicMakerBundle(publicMakerMatch[1]);
    return result.error
      ? json(res,result.status,{error:result.error})
      : json(res,200,result);
  }
  const publicWidgetMatch = url.pathname.match(/^\/api\/public\/widgets\/([^/]+)$/);
  if (publicWidgetMatch && ["GET", "HEAD"].includes(method)) {
    const result = await getPublicWidget(publicWidgetMatch[1]);
    return result.error
      ? json(res, result.status, { error: result.error })
      : json(res, 200, result.payload);
  }
  const publicSceneMatch = url.pathname.match(/^\/api\/public\/scenes\/([^/]+)$/);
  if (publicSceneMatch && ["GET", "HEAD"].includes(method)) {
    const result = await getPublicScene(publicSceneMatch[1]);
    return result.error
      ? json(res, result.status, { error: result.error })
      : json(res, 200, result.payload);
  }

  if (url.pathname === "/api/identity/cfscord/authorize" && method === "GET") {
    const config = localIdentityConfig();
    if (!config) return json(res, 404, { error: "IDENTITY_NOT_AVAILABLE" });
    const account = await currentAccount(req);
    if (!account) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    if (!account.email_verified) return json(res, 403, { error: "VERIFIED_ACCOUNT_REQUIRED" });
    const state = String(url.searchParams.get("state") || "");
    const challenge = String(url.searchParams.get("code_challenge") || "");
    if (url.searchParams.get("response_type") !== "code" || url.searchParams.get("client_id") !== config.clientId || url.searchParams.get("product") !== config.product || url.searchParams.get("redirect_uri") !== config.redirectUri || url.searchParams.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(state) || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return json(res, 400, { error: "IDENTITY_REQUEST_INVALID" });
    const issued = await issueLocalIdentityCode(getPool(), { accountId: account.id, sessionToken: sessionFromRequest(req), challenge });
    if (issued.error) return json(res, issued.status, { error: issued.error });
    const consent = createLocalIdentityConsent({ code: issued.code, state, accountId: account.id, sessionToken: sessionFromRequest(req), sessionSecret: config.sessionSecret });
    const escapeHtml = value => String(value).replace(/[&<>\"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]);
    const body = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CFScord verbinden</title><style>body{margin:0;background:#07111d;color:#eef6ff;font:16px system-ui,sans-serif;display:grid;min-height:100vh;place-items:center}.card{width:min(560px,calc(100% - 36px));padding:28px;border:1px solid #28465f;border-radius:20px;background:#0d1b2b;box-sizing:border-box}h1{font-size:1.55rem;margin:0 0 12px}p{line-height:1.55;color:#b9c9d8}.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:22px}button{border:0;border-radius:10px;padding:12px 18px;font:inherit;font-weight:700;cursor:pointer;background:#69c7ff;color:#061321}.cancel{background:#1b2b3c;color:#e5f1fb}.identity{padding:14px;border:1px solid #29445a;border-radius:12px;overflow-wrap:anywhere}</style><main class="card"><h1>Mit CFScord fortfahren?</h1><p>Du meldest dich mit deinem bestätigten cfs_zockt-Konto bei der lokalen CFScord-Installation an. Nur deine bestätigte E-Mail-Adresse, dein Anzeigename und eine stabile Konto-ID werden geteilt. Rollen, Adminrechte, Providerverbindungen und andere Kontodaten werden nicht übertragen.</p><div class="identity"><strong>${escapeHtml(account.display_name || "Konto")}</strong><br>${escapeHtml(account.email)}</div><form method="post" action="/api/identity/cfscord/authorize/consent"><input type="hidden" name="code" value="${escapeHtml(issued.code)}"><input type="hidden" name="state" value="${escapeHtml(state)}"><input type="hidden" name="csrf" value="${escapeHtml(consent.csrf)}"><div class="actions"><button name="decision" value="continue">Weiter zu CFScord</button><button class="cancel" name="decision" value="cancel">Abbrechen</button></div></form></main></html>`;
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "set-cookie": localIdentityConsentCookieHeader(consent.cookie, { secure: Boolean(req.socket.encrypted) }), "content-length": Buffer.byteLength(body) });
    res.end(body);
    return;
  }
  if (url.pathname === "/api/identity/cfscord/authorize/consent" && method === "POST") {
    const config = localIdentityConfig();
    if (!config) return json(res, 404, { error: "IDENTITY_NOT_AVAILABLE" });
    if (!req.headers.origin || !requestOriginAllowed(req)) return json(res, 403, { error: "CSRF_ORIGIN_REQUIRED" });
    const chunks = [];
    let size = 0;
    for await (const chunk of req) { size += chunk.length; if (size > 8192) return json(res, 413, { error: "IDENTITY_CONSENT_TOO_LARGE" }); chunks.push(chunk); }
    const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
    const code = String(form.get("code") || ""), state = String(form.get("state") || ""), csrf = String(form.get("csrf") || "");
    const account = await currentAccount(req);
    const valid = account && account.email_verified && verifyLocalIdentityConsent(readLocalIdentityCookie(req.headers.cookie, "cfs_cfscord_consent"), { code, state, accountId: account.id, sessionToken: sessionFromRequest(req), csrf, sessionSecret: config.sessionSecret });
    res.setHeader("set-cookie", localIdentityConsentCookieHeader("", { secure: Boolean(req.socket.encrypted), maxAge: 0 }));
    if (!valid) return json(res, 403, { error: "IDENTITY_CONSENT_INVALID_OR_EXPIRED" });
    let callback;
    try { callback = createLocalIdentityCallbackRedirect({ state, decision: form.get("decision"), code, redirectUri: config.redirectUri }); }
    catch { return json(res, 400, { error: "IDENTITY_CALLBACK_REDIRECT_INVALID" }); }
    res.writeHead(303, { location: callback, "cache-control": "no-store", "referrer-policy": "no-referrer" });
    res.end();
    return;
  }
  if (url.pathname === "/api/identity/cfscord/exchange" && method === "POST") {
    const config = localIdentityConfig();
    if (!config) return json(res, 404, { error: "IDENTITY_NOT_AVAILABLE" });
    const auth = String(req.headers.authorization || "");
    const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!sameSecretValue(supplied, config.exchangeSecret)) return json(res, 401, { error: "CLIENT_AUTHENTICATION_FAILED" });
    const body = await readJson(req);
    const result = await consumeLocalIdentityCode(getPool(), { code: String(body.code || ""), verifier: String(body.code_verifier || ""), clientId: String(body.client_id || ""), clientSecret: supplied, redirectUri: String(body.redirect_uri || "") });
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, { assertion: result.assertion, token_type: "identity_assertion", expires_in: 60 });
  }

  if (url.pathname === "/api/account/me" && ["GET", "HEAD"].includes(method)) {
    const account = await currentAccount(req);
    const view = accountAccessView(account);
    return json(res, 200, { authenticated: Boolean(view), account: view, admin: Boolean(view?.admin), email_verified: Boolean(view?.email_verified) });
  }
  if(url.pathname==="/api/account/mail/status"&&method==="GET")return json(res,200,mailStatus());
  if(url.pathname==="/api/account/registration-status"&&method==="GET")return json(res,200,registrationPolicy());
  if(url.pathname==="/api/account/password/forgot"&&method==="POST"){const body=await readJson(req);if(sharedRateLimitsEnabled()&&!await sharedLimit(req,res,"password-reset-identity",5,3600,String(body.email||"").trim().toLowerCase()))return;const result=await requestPasswordReset(body.email,req.socket.remoteAddress||"unknown");if(!result.error)return json(res,200,result);if(String(result.error).startsWith("MAIL_"))return json(res,200,{message:"Wenn ein passendes Konto existiert, kann eine E-Mail folgen. Die Antwort bleibt für alle Adressen gleich."});return json(res,result.status||502,{error:result.error});}
  if(url.pathname==="/api/account/password/reset"&&method==="POST"){const body=await readJson(req),result=await resetPassword(String(body.token||""),body.new_password);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/email/verification/request"&&method==="POST"){const body=await readJson(req),account=await currentAccount(req);if(sharedRateLimitsEnabled()&&!await sharedLimit(req,res,"email-verification-identity",5,3600,String(account?.email||body.email||"").trim().toLowerCase()))return;const result=await requestVerifiedEmail(account?.email||body.email);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/email/verify"&&method==="POST"){const result=await verifyVerifiedEmail(String((await readJson(req)).token||""));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/profile"&&method==="PATCH"){const result=await updateProfile(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/password"&&method==="POST"){const result=await changePassword(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/sessions"&&method==="GET"){const result=await listSessions(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/security-events"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});const events=(await getPool().query("select event_type,created_at from account_security_events where account_id=$1 order by created_at desc limit 100",[account.id])).rows;return json(res,200,{ok:true,events,summary:{last_login_at:null,suspicious_mfa_failures_30d:events.filter(x=>x.event_type==='mfa_failed').length}});}
  if(url.pathname==="/api/account/logout-all"&&method==="POST"){const result=await logoutAll(req);if(result.error)return json(res,result.status,{error:result.error});res.setHeader("set-cookie",cookie(sessionCookieName(),"",0));return json(res,200,result);}
  if(url.pathname==="/api/account/export"&&method==="POST"){const body=await readJson(req),result=await exportAccount(req,body.password);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account"&&method==="DELETE"){const account=await currentAccount(req),result=await deleteAccount(req,await readJson(req));if(result.error)return json(res,result.status,{error:result.error});if(account?.id)await clearTikTokCaches(account.id);res.setHeader("set-cookie",cookie(sessionCookieName(),"",0));return json(res,result.accepted?202:200,result);}
  if(url.pathname==="/api/account/mfa"&&method==="GET"){const result=await mfaStatus(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/mfa/setup"&&method==="POST"){const result=await mfaSetup(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/mfa/enable"&&method==="POST"){const result=await mfaEnable(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/mfa/disable"&&method==="POST"){const result=await mfaDisable(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/mfa/recovery-codes"&&method==="POST"){const result=await mfaRecovery(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/account/passkeys"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,200,{ok:true,available:false,passkeys:[],message:"Passkeys sind für diese Installation noch nicht aktiviert."});}
  if(url.pathname.startsWith("/api/account/passkeys/")&&(method==="POST"||method==="DELETE")){return json(res,503,{error:"PASSKEYS_NOT_CONFIGURED",message:"WebAuthn/Passkeys sind für diese Installation noch nicht aktiviert."});}
  if(url.pathname.startsWith("/api/account/mfa/passkey/")&&method==="POST"){return json(res,503,{error:"PASSKEYS_NOT_CONFIGURED",message:"WebAuthn/Passkeys sind für diese Installation noch nicht aktiviert."});}
  if(url.pathname==="/api/account/mfa/login"&&method==="POST"){
    const result=await finishMfaLogin(req,await readJson(req));
    if(result.error)return json(res,result.status,{error:result.error});
    res.setHeader("set-cookie",[cookie(sessionCookieName(),result.token,result.maxAge),clearPendingMfaCookie()]);
    return json(res,200,{authenticated:true,account:result.account,recovery_code_used:result.recovery_code_used});
  }
  if(url.pathname==="/api/public/support/report"&&method==="POST"){const result=await createSupportReport(await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  if(url.pathname==="/api/public/reviews/merch"&&(method==="GET"||method==="POST")){const result=await publicReviews(req,method==="POST"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,method==="POST"?201:200,result);}
  if(url.pathname==="/api/public/tiktok/videos"&&method==="GET")return json(res,200,await publicTikTokVideos({cursor:url.searchParams.get("cursor"),maxCount:url.searchParams.get("max_count") || url.searchParams.get("maxCount") || 6}));
  if(url.pathname==="/api/creator/modules"&&method==="GET"){const result=await modulesState(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/modules/launcher/state"&&(method==="GET"||method==="PUT")){const result=await launcherModuleState(req,method==="PUT"?await readJson(req):null,method==="PUT");return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/modules/audio_studio/state"&&(method==="GET"||method==="PUT")){const result=await audioModuleState(req,method==="PUT"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/stream-ready"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});const configured={tiktok:tiktokConfigured(),twitch:twitchConfigured(),bridge:launcherConfigured()};return json(res,200,streamReadiness(await readCreatorEvidence(getPool(),account.id,configured),configured));}
  if(url.pathname==="/api/creator/beta-web-feedback"&&(method==="GET"||method==="POST")){const result=await creatorBetaFeedback(req,method==="POST"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,method==="POST"?201:200,result);}
  if(url.pathname==="/api/creator/beta-test-sessions"&&method==="GET"){const result=await listBetaTestSessions(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/beta-test-sessions"&&method==="POST"){const result=await startBetaTestSession(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const betaSessionMatch=url.pathname.match(/^\/api\/creator\/beta-test-sessions\/([^/]+)$/);
  if(betaSessionMatch&&(method==="GET"||method==="PUT")){const id=decodeURIComponent(betaSessionMatch[1]);const result=method==="GET"?await getBetaTestSession(req,id):await updateBetaTestSession(req,id,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/technical-status"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});const configured={...{tiktok:tiktokConfigured(),twitch:twitchConfigured(),bridge:launcherConfigured()},mail:mailStatus().email_verification_available,paypal:paypalStatus().configured};return json(res,200,technicalStatus(await readCreatorEvidence(getPool(),account.id,configured),configured));}
  if(url.pathname==="/api/creator/brand-profiles"&&(method==="GET"||method==="PUT")){
    if(method==="PUT"&&(!req.headers.origin||!requestOriginAllowed(req)))return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const result=await creatorBrandProfiles(req,method==="PUT"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/creator/settings"&&(method==="GET"||method==="PUT")){const result=await creatorSettings(req,method==="PUT"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/security-readiness"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});const sessionSecret=Boolean(process.env.SESSION_SECRET);return json(res,200,{ok:true,ready:sessionSecret,security:{session_secret:sessionSecret,csrf_origin_check:true,headers:true,mfa_available:true},message:sessionSecret?"Sicherheits-Baseline aktiv; Provider- und Browser-Acceptance bleiben separat.":"SESSION_SECRET fehlt; OAuth ist gesperrt."});}
  if(url.pathname==="/api/creator/suite-readiness"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,200,{ok:true,ready:false,checks:{database:true,account:true,creator_tools:false,persistent_uploads:persistentUploadsConfigured},message:"Account-Datenbank erreichbar; Creator-Geräteabnahme und dauerhafte Medienspeicherung nicht bestätigt."});}
  if(url.pathname==="/api/creator/release-readiness"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,200,{ok:true,release:{local_ready:false,production_release_approved:false,production_deploy_required:true,provider_acceptance_pending:true},message:"Status-API erreichbar; lokale Abnahme, Datenbank-/Restore-Prüfung und externe Freigaben separat erforderlich."});}
  if(url.pathname==="/api/plans/catalog"&&method==="GET")return json(res,200,{ok:true,configured:false,plans:[],message:"Kein kostenpflichtiger Produktkatalog freigegeben. Statische Planübersicht bleibt verfügbar."});
  if(url.pathname==="/api/creator/billing/status"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,200,{ok:true,configured:false,subscription:{plan:account.plan||"free",configured:false,status:"not_configured",access_active:false},paypal:paypalStatus(),message:"Billing ist vorbereitet, aber kostenpflichtige Planwechsel sind noch gesperrt."});}
  if((url.pathname==="/api/creator/billing/checkout"||url.pathname==="/api/creator/billing/portal")&&method==="POST"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,503,{error:"BILLING_NOT_CONFIGURED",message:"Kostenpflichtige Billing-Funktionen sind bis zur Produkt- und Providerfreigabe gesperrt."});}
  if(url.pathname==="/api/creator/public-live-control"&&(method==="GET"||method==="POST")){const result=await publicLiveControl(req,method==="POST"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/stream-studio/runtime"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});const evidence=await readLauncherEvidence(getPool(),account.id);return json(res,200,{ok:true,runtime:{connected:evidence.online,paired:evidence.paired,launcher:evidence.device?{machine_name:evidence.device.machine_name,client_version:evidence.device.client_version}:null,obs_connected:evidence.obs_connected,status:evidence.status,live_ready:false}});}
  if (url.pathname === "/api/creator/stream-preflight" && method === "GET") { const result = await getStreamPreflight(req); return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result); }
  if(url.pathname==="/api/creator/launcher/releases"&&method==="GET"){
    const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});
    const evidence=await readLauncherEvidence(getPool(),account.id);
    return json(res,200,launcherReleasePolicy({
      channel:url.searchParams.get("channel"),
      targetVersion:process.env.LAUNCHER_VERSION,
      currentVersion:evidence.device?.client_version,
      configured:launcherConfigured(),
      evidence
    }));
  }
  if(url.pathname==="/api/creator/universal-builder/live-readiness"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,200,{ok:true,ready:false,providers:{tiktok:tiktokConfigured(),twitch:twitchConfigured()},message:"Live-Daten erscheinen nach Provider-Verbindung und Veröffentlichung des Widgets."});}
  // Creator's private Stream Maker workspace only. Public OBS token serving and
  // template/shop publication remain disabled pending separate acceptance.
  if (url.pathname === "/api/creator/stream-maker" && method === "GET") {
    const result = await listMakerBundles(req);
    return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result);
  }
  if (url.pathname === "/api/creator/stream-maker" && method === "POST") {
    const result = await saveMakerBundle(req,await readJson(req));
    return result.error ? json(res,result.status,{error:result.error}) : json(res,201,result);
  }
  const privateMakerMatch = url.pathname.match(/^\/api\/creator\/stream-maker\/([^/]+)(?:\/(control|rotate-token))?$/);
  if (privateMakerMatch) {
    const makerId=decodeURIComponent(privateMakerMatch[1]);
    const action=privateMakerMatch[2]||"";
    const result=action==="control"&&method==="POST"
      ?await controlMakerBundle(req,makerId,await readJson(req))
      :action==="rotate-token"&&method==="POST"
        ?await rotateMakerToken(req,makerId,await readJson(req))
        :!action&&method==="PUT"
          ?await saveMakerBundle(req,await readJson(req),makerId)
          :!action&&method==="DELETE"
            ?await deleteMakerBundle(req,makerId,await readJson(req))
            :{error:"METHOD_NOT_ALLOWED",status:405};
    return result.error ? json(res,result.status,{error:result.error}) : json(res,200,result);
  }
  if(url.pathname==="/api/creator/stream-maker-shop"&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});return json(res,200,{ok:true,enabled:false,templates:[],message:"Noch keine veröffentlichten Maker-Vorlagen vorhanden."});}
  if(url.pathname.startsWith("/api/creator/cfson/")&&method==="GET"){const account=await currentAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});if(url.pathname.endsWith("/status"))return json(res,200,{ok:true,mode:"private_alpha",integration:"ui_preview_only",version:"Alpha",enabled:false,message:"CFSON ist nur als lokaler, lesender Diagnosetest vorbereitet."});return json(res,503,{ok:false,state:"disabled",error:"CFSON_NOT_CONNECTED",liveIngestDisabled:true,message:"Kein CFSON-Dienst verbunden. Es werden keine Konto-, Medien- oder Live-Daten freigegeben."});}
  if(url.pathname==="/api/knowledge/v1/answer"&&method==="POST"){
    const account=await currentAccount(req);
    if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});
    const body=await readJsonBody(req,4096);
    if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(key=>key!=="query")||typeof body.query!=="string"||body.query.trim().length<1||body.query.trim().length>500)return json(res,400,{error:"KNOWLEDGE_REQUEST_INVALID"});
    try { const answer=await askSharedCfsKnowledge(body.query,{product:"website"}); return json(res,200,{ok:true,answer}); }
    catch { return json(res,503,{ok:false,error:"CFS_KNOWLEDGE_UNAVAILABLE"}); }
  }
  const musicReviewsMatch=url.pathname.match(/^\/api\/creator\/music-feedback\/projects\/([0-9a-f-]{36})\/reviews$/i);
  if(musicReviewsMatch&&method==="GET"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    const result=await listOwnerMusicReviews(req,musicReviewsMatch[1]);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  const musicAssetReviewsMatch=url.pathname.match(/^\/api\/creator\/music-feedback\/assets\/([0-9a-f-]{36})\/reviews$/i);
  if(musicAssetReviewsMatch&&method==="GET"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    const result=await listOwnerMusicReviews(req,musicAssetReviewsMatch[1],"asset");return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  const musicAnalysisMatch=url.pathname.match(/^\/api\/creator\/music-feedback\/projects\/([0-9a-f-]{36})\/analysis$/i);
  if(musicAnalysisMatch&&method==="GET"){
    const result=await analyzeOwnerMusicFeedback(req,musicAnalysisMatch[1]);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  const musicAssetAnalysisMatch=url.pathname.match(/^\/api\/creator\/music-feedback\/assets\/([0-9a-f-]{36})\/analysis$/i);
  if(musicAssetAnalysisMatch&&method==="GET"){
    const result=await analyzeOwnerMusicFeedback(req,musicAssetAnalysisMatch[1],"asset");return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname.startsWith("/api/creator/music-feedback/projects")){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    if(["POST","PUT","PATCH","DELETE"].includes(method)&&(!req.headers.origin||!requestOriginAllowed(req)))return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const root="/api/creator/music-feedback/projects";
    if(url.pathname===root&&method==="GET"){
      const result=await listMusicFeedbackProjects(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    if(url.pathname===root&&method==="POST"){
      const body=await readJsonBody(req,128*1024);const result=await saveMusicFeedbackProject(req,null,body);return result.error?json(res,result.status,{error:result.error}):json(res,201,result);
    }
    const match=url.pathname.match(/^\/api\/creator\/music-feedback\/projects\/([0-9a-f-]{36})$/i);
    if(match&&method==="GET"){
      const result=await getMusicFeedbackProject(req,match[1]);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    if(match&&method==="PUT"){
      const body=await readJsonBody(req,128*1024);const result=await saveMusicFeedbackProject(req,match[1],body);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    if(match&&method==="DELETE"){
      const body=await readJsonBody(req,4096);const result=await deleteMusicFeedbackProject(req,match[1],body?.expected_version);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    return json(res,405,{error:"METHOD_NOT_ALLOWED"});
  }
  if(url.pathname.startsWith("/api/ecosystem/media/v1/")){
    if(!ecosystemMediaLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    if(url.pathname==="/api/ecosystem/media/v1/identity/link"&&method==="POST"){
      const body=await readJsonBody(req,8192);const result=await activateCFScordLink(req,body,url.pathname);
      return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    if(url.pathname==="/api/ecosystem/media/v1/identity/revoke"&&method==="POST"){
      const body=await readJsonBody(req,4096);const result=await revokeCFScordLinkFromProduct(req,body,url.pathname);
      return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    if(url.pathname==="/api/ecosystem/media/v1/library"&&method==="POST"){
      if(!await sharedLimit(req,res,"ecosystem-media-library",60,60))return;
      const body=await readJsonBody(req,4096);const result=await listCFScordMusic(req,body,url.pathname);
      return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    if(url.pathname==="/api/ecosystem/media/v1/reviews"&&method==="POST"){
      if(!await sharedLimit(req,res,"ecosystem-media-reviews",120,60))return;
      const body=await readJsonBody(req,768*1024);const result=await syncCFScordReview(req,body,url.pathname);
      return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
    }
    const sharedStream=url.pathname.match(/^\/api\/ecosystem\/media\/v1\/shares\/([0-9a-f-]{36})\/stream$/i);
    if(sharedStream&&method==="POST"){
      if(!await sharedLimit(req,res,"ecosystem-media-stream",180,60,sharedStream[1]))return;
      const body=await readJsonBody(req,4096);const range=String(req.headers.range||"");
      const access=await authorizeCFScordMedia(req,body,sharedStream[1],url.pathname,range);
      if(access.error)return json(res,access.status,{error:access.error});
      const info=access.asset,parsed=parseUploadRange(range,Number(info.size_bytes));
      if(parsed.error||(parsed.range&&parsed.range.end-parsed.range.start+1>access.max_range_bytes)||(!parsed.range&&Number(info.size_bytes)>access.max_range_bytes)){
        res.writeHead(416,{"content-range":`bytes */${info.size_bytes}`,"accept-ranges":"bytes","cache-control":"private, no-store","x-content-type-options":"nosniff"});res.end();return;
      }
      let objectRead;
      try{objectRead=await uploadStorage.openRead(info.storage_path,parsed.range);}catch{return json(res,404,{error:"SHARED_MEDIA_NOT_AVAILABLE"});}
      res.writeHead(parsed.status,{
        "content-type":String(info.mime_type||"application/octet-stream"),
        "content-length":String(parsed.range?parsed.range.end-parsed.range.start+1:Number(info.size_bytes)),
        "accept-ranges":"bytes","cache-control":"private, no-store","referrer-policy":"no-referrer",
        "x-robots-tag":"noindex, nofollow, noarchive","x-content-type-options":"nosniff",
        ...(parsed.range?{"content-range":`bytes ${parsed.range.start}-${parsed.range.end}/${info.size_bytes}`}:{})
      });
      if(req.method==="HEAD"){res.end();return;}
      pipeline(objectRead.stream,res,error=>{if(error&&!res.destroyed)res.destroy(error);});
      return;
    }
    return json(res,405,{error:"METHOD_NOT_ALLOWED"});
  }
  if(url.pathname==="/api/creator/music-feedback/shares"&&method==="GET"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    const result=await listOwnerMusicShares(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/creator/integrations/cfscord/linked-accounts"&&method==="GET"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    const result=await listOwnerCFScordLinks(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/creator/music-feedback/shares"&&method==="POST"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    if(!req.headers.origin||!requestOriginAllowed(req))return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const result=await createMusicShare(req,await readJsonBody(req,8192));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);
  }
  const musicShareMatch=url.pathname.match(/^\/api\/creator\/music-feedback\/shares\/([0-9a-f-]{36})$/i);
  if(musicShareMatch&&method==="PATCH"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    if(!req.headers.origin||!requestOriginAllowed(req))return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const body=await readJsonBody(req,4096);const result=await changeMusicShare(req,musicShareMatch[1],body?.expected_version,body&&Object.hasOwn(body,"expires_at")?{expires_at:body.expires_at}:null);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(musicShareMatch&&method==="DELETE"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    if(!req.headers.origin||!requestOriginAllowed(req))return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const body=await readJsonBody(req,4096);const result=await revokeMusicShare(req,musicShareMatch[1],body?.expected_version);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/creator/integrations/cfscord/link"&&method==="DELETE"){
    if(!musicFeedbackLocalEnabled(req))return json(res,404,{error:"NOT_FOUND"});
    if(!req.headers.origin||!requestOriginAllowed(req))return json(res,403,{error:"CSRF_ORIGIN_REQUIRED"});
    const result=await revokeCFScordLink(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if((url.pathname.startsWith("/api/creator/cfs-ai/")||url.pathname.startsWith("/api/admin/cfs-ai/"))&&["GET","HEAD","POST","PUT","PATCH","DELETE"].includes(method))return json(res,410,{ok:false,error:"CFS_AI_DISABLED",message:"CFS AI ist derzeit deaktiviert. Eine spätere KI-Erweiterung wird innerhalb des CFS Guide entschieden."});
  if(url.pathname==="/api/public/launcher/releases"&&method==="GET"){return json(res,200,{ok:true,channel:String(url.searchParams.get("channel")||"stable"),build_target_version:process.env.LAUNCHER_VERSION||null,release:null,message:"Noch kein öffentlicher Launcher-Download hinterlegt."});}
  if(url.pathname==="/api/creator/modules/games/state"&&method==="GET"){const result=await gameState(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/modules/games/state"&&method==="PUT"){const result=await gameState(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/games/runtime"&&method==="GET"){const result=await gameRuntime(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const gameAction=url.pathname.match(/^\/api\/creator\/games\/runtime\/(start|stop|reset|score|pause|resume|next_round|participant|event|publish|revoke)$/);if(gameAction&&method==="POST"){const result=await gameRuntime(req,gameAction[1],await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/games/rules"&&(method==="GET"||method==="POST")){const result=await gameRules(req,method,null,method==="POST"?await readJson(req):{});return result.error?json(res,result.status,{error:result.error}):json(res,method==="POST"?201:200,result);}
  const gameRule=url.pathname.match(/^\/api\/creator\/games\/rules\/([^/]+)$/);if(gameRule&&(method==="PUT"||method==="DELETE")){const result=await gameRules(req,method,decodeURIComponent(gameRule[1]),method==="PUT"?await readJson(req):{});return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/support-reports"&&method==="GET"){const result=await listSupportReports(req,url);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/overview"&&method==="GET"){const result=await adminCreatorOverview(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/release-operations"&&method==="GET"){const result=await releaseOperations(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/release-cohorts"&&method==="POST"){const result=await createReleaseCohort(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const cohortUpdate=url.pathname.match(/^\/api\/admin\/creator-suite\/release-cohorts\/([^/]+)$/);
  if(cohortUpdate&&method==="PATCH"){const result=await updateReleaseCohort(req,decodeURIComponent(cohortUpdate[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const cohortMember=url.pathname.match(/^\/api\/admin\/creator-suite\/release-cohorts\/([^/]+)\/members\/([^/]+)$/);
  if(cohortMember&&method==="PUT"){const result=await saveCohortMember(req,decodeURIComponent(cohortMember[1]),decodeURIComponent(cohortMember[2]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/release-acceptance"&&method==="POST"){const result=await saveReleaseAcceptance(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  if(url.pathname==="/api/admin/creator-suite/release-decisions"&&method==="POST"){const result=await saveReleaseDecision(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  if(url.pathname==="/api/admin/creator-suite/beta-center"&&method==="GET"){const result=await adminBetaCenter(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/beta-sessions"&&method==="GET"){const result=await adminBetaTestSessions(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const adminBetaSessionMatch=url.pathname.match(/^\/api\/admin\/creator-suite\/beta-sessions\/([^/]+)$/);
  if(adminBetaSessionMatch&&method==="GET"){const result=await adminBetaTestSessionDetail(req,decodeURIComponent(adminBetaSessionMatch[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/owner-beta/feedback"&&method==="GET"){const result=await adminBetaFeedback(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const betaFeedbackItem=url.pathname.match(/^\/api\/admin\/owner-beta\/feedback\/([^/]+)$/);
  if(betaFeedbackItem&&method==="PUT"){const result=await adminBetaFeedback(req,await readJson(req),decodeURIComponent(betaFeedbackItem[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/owner-beta/testers"&&(method==="GET"||method==="POST")){const result=await ownerBetaTesters(req,method==="POST"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,method==="POST"?201:200,result);}
  if(url.pathname==="/api/admin/owner-beta/candidates"&&method==="GET"){const result=await ownerBetaCandidates(req,url.searchParams.get("q"));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/owner-beta/invitation-gate"&&method==="PUT"){const result=await ownerBetaGate(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/owner-beta/invitation-preview"&&method==="GET"){const result=await ownerBetaPreview(req,url.searchParams.get("email"));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/owner-beta/invitations"&&method==="POST"){const result=await ownerBetaInvitations(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,202,result);}
  const betaCancel=url.pathname.match(/^\/api\/admin\/owner-beta\/invitations\/([^/]+)\/cancel$/);
  if(betaCancel&&method==="POST"){const result=await ownerBetaCancel(req,decodeURIComponent(betaCancel[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/store/bundle-factory"&&method==="GET"){const result=await listAdminCatalog(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/store/catalog"&&method==="GET"){const result=await listAdminCatalog(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/store/catalog"&&method==="POST"){const result=await createAdminCatalogProduct(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  if(url.pathname==="/api/admin/store/media/upload"&&method==="POST"){
    const admin=await requireAdminMutation(req);if(admin.error)return json(res,admin.status,{error:admin.error,code:admin.code});
    const temp=await receiveUploadTemp(req,res,"INVALID_ASSET_SIZE");
    if(!temp)return;
    try {const uploaded=await uploadAsset(req,temp);return uploaded.error?json(res,uploaded.status,{error:uploaded.error}):json(res,201,{ok:true,media:uploaded.asset});}
    finally {await temp.cleanup();}
  }
  const catalogItem=url.pathname.match(/^\/api\/admin\/store\/catalog\/([^/]+)$/);
  if(catalogItem&&method==="PATCH"){const result=await updateAdminCatalogProduct(req,decodeURIComponent(catalogItem[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const catalogDuplicate=url.pathname.match(/^\/api\/admin\/store\/catalog\/([^/]+)\/duplicate$/);
  if(catalogDuplicate&&method==="POST"){const result=await duplicateAdminCatalogProduct(req,decodeURIComponent(catalogDuplicate[1]));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const bundleProduct=url.pathname.match(/^\/api\/admin\/store\/bundle-products\/([^/]+)$/);
  if(bundleProduct&&method==="PATCH"){const result=await updateAdminCatalogProduct(req,decodeURIComponent(bundleProduct[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const bundleProductAction=url.pathname.match(/^\/api\/admin\/store\/bundle-products\/([^/]+)\/(publish|unpublish|duplicate|version)$/);
  if(bundleProductAction&&method==="POST"){
    const productKey=decodeURIComponent(bundleProductAction[1]),action=bundleProductAction[2];
    const result=action==="duplicate"?await duplicateAdminCatalogProduct(req,productKey):action==="version"?await bumpAdminCatalogVersion(req,productKey,await readJson(req)):await setAdminCatalogStatus(req,productKey,action==="publish"?"ready":"paused");
    return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/admin/control-center/summary"&&method==="GET"){
    const admin=await requireAdmin(req);if(admin.error)return json(res,admin.status,{error:admin.error});
    const pool=getPool();if(!pool)return json(res,503,{error:"DATABASE_NOT_CONFIGURED"});
    try{
      const [accounts,creators,projects,openSupport,websiteTotal,websitePublished,websiteDirty,shopProducts,shopDraft,shopPublished,assetsTotal]=await Promise.all([
        countRows(pool,"select count(*)::int as count from accounts"),
        countRows(pool,"select count(*)::int as count from accounts where role='creator'"),
        countRows(pool,"select count(*)::int as count from creator_projects where status<>'archived'"),
        countRows(pool,"select count(*)::int as count from support_reports where status='new'"),
        countRows(pool,"select count(*)::int as count from website_studio_pages where status<>'archived'"),
        countRows(pool,"select count(*)::int as count from website_studio_pages where status='published'"),
        countRows(pool,"select count(*)::int as count from website_studio_pages where status<>'archived' and (published_revision is null or revision>coalesce(published_revision,0))"),
        countRows(pool,"select count(*)::int as count from shop_products where status<>'archived'"),
        countRows(pool,"select count(*)::int as count from shop_products where status='draft'"),
        countRows(pool,"select count(*)::int as count from shop_products where status='ready'"),
        countRows(pool,"select count(*)::int as count from creator_assets")
      ]);
      return json(res,200,{ok:true,summary:{accounts,creators,projects,open_support:openSupport,website:{total:websiteTotal,published:websitePublished,dirty:websiteDirty},shop:{products:shopProducts,draft:shopDraft,published:shopPublished,bundles:null},assets:{total:assetsTotal,approved:null,pending:null}}});
    }catch(error){console.error("admin_summary_unavailable",error?.code||"UNKNOWN");return json(res,503,{error:"ADMIN_SUMMARY_UNAVAILABLE"});}
  }
  if(url.pathname==="/api/admin/store/checkout-readiness"&&method==="GET"){const admin=await requireAdmin(req);if(admin.error)return json(res,admin.status,{error:admin.error});const paypal=paypalStatus(),reasons=[];if(!paypal.configured)reasons.push("PayPal-Katalog oder PayPal-Variablen fehlen.");reasons.push("Produktfreigabe und Zahlungsstatus müssen vor kostenpflichtigen Käufen geprüft werden.");return json(res,200,{ok:true,paid_checkout_enabled:false,paid_preview_products:0,stripe_subscription_mode:"not_configured",paypal, reasons});}
  if(url.pathname==="/api/admin/creator-suite/audit-events"&&method==="GET"){const admin=await requireAdmin(req);if(admin.error)return json(res,admin.status,{error:admin.error});const rows=(await getPool().query("select id,event_name,account_id,metadata,created_at from audit_events order by created_at desc limit 200")).rows;return json(res,200,{ok:true,events:rows});}
  if(url.pathname==="/api/admin/creator-suite/elevation"&&method==="GET"){const result=await readAdminElevation(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/elevation"&&method==="POST"){const result=await grantAdminElevation(req,await readJson(req));return result.error?json(res,result.status,{error:result.error,code:result.code}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/elevation"&&method==="DELETE"){const result=await revokeAdminElevation(req);return result.error?json(res,result.status,{error:result.error,code:result.code}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/workspace"&&method==="GET"){const result=await getWebsiteStudioWorkspace(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/workspace"&&method==="PUT"){const result=await saveWebsiteStudioWorkspace(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/workspace/publish"&&method==="POST"){const result=await publishWebsiteStudioWorkspace(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/templates"&&method==="POST"){const result=await saveWebsiteTemplate(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/components"&&method==="POST"){const result=await saveWebsiteComponent(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/media/upload"&&method==="POST"){
    const admin=await requireAdminMutation(req);
    if(admin.error)return json(res,admin.status,{error:admin.error,code:admin.code});
    const websitePool=getPool();
    if(!websitePool)return json(res,503,{error:"WEBSITE_STUDIO_SCHEMA_REQUIRED"});
    try { await websitePool.query("select 1 from website_studio_media limit 0"); }
    catch(error) { return json(res,error?.code==="42P01"?503:500,{error:error?.code==="42P01"?"WEBSITE_STUDIO_SCHEMA_REQUIRED":"WEBSITE_MEDIA_SCHEMA_CHECK_FAILED"}); }
    const temp=await receiveUploadTemp(req,res,"INVALID_ASSET_SIZE");
    if(!temp)return;
    try {
      const uploaded=await uploadAsset(req,temp);
      if(uploaded.error)return json(res,uploaded.status,{error:uploaded.error});
      const result=await registerWebsiteMedia(req,uploaded.asset,{alt_text:req.headers["x-cfs-alt-text"]});
      return result.error?json(res,result.status,{error:result.error}):json(res,201,result);
    } finally {await temp.cleanup();}
  }
  if(url.pathname==="/api/admin/website-studio/pages"&&method==="GET"){const result=await listWebsitePages(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/website-studio/pages"&&method==="POST"){const result=await createWebsitePage(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const websitePage=url.pathname.match(/^\/api\/admin\/website-studio\/pages\/([^/]+)$/);
  if(websitePage&&method==="GET"){const result=await getWebsitePage(req,decodeURIComponent(websitePage[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(websitePage&&method==="PUT"){const result=await saveWebsiteDraft(req,decodeURIComponent(websitePage[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const websitePagePublish=url.pathname.match(/^\/api\/admin\/website-studio\/pages\/([^/]+)\/publish$/);
  if(websitePagePublish&&method==="POST"){const result=await publishWebsitePage(req,decodeURIComponent(websitePagePublish[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const websitePageVersions=url.pathname.match(/^\/api\/admin\/website-studio\/pages\/([^/]+)\/versions$/);
  if(websitePageVersions&&method==="GET"){const result=await listWebsiteVersions(req,decodeURIComponent(websitePageVersions[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(websitePageVersions&&method==="POST"){const result=await restoreWebsiteVersion(req,decodeURIComponent(websitePageVersions[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/audit-export"&&method==="POST"){const result=await exportAdminAudit(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/incident-state"&&(method==="GET"||method==="PUT")){const result=await adminIncidentState(req,method==="PUT"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/public-reviews"&&method==="GET"){const result=await listAdminReviews(req,url);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const adminReview=url.pathname.match(/^\/api\/admin\/creator-suite\/public-reviews\/([^/]+)$/);
  if(adminReview&&method==="PUT"){const result=await moderateAdminReview(req,decodeURIComponent(adminReview[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/csp-reports"&&method==="GET"){const result=await adminCspReports(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/config-doctor"&&method==="GET"){const result=await adminConfigDoctor(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/runtime"&&method==="GET"){const admin=await requireAdmin(req);if(admin.error)return json(res,admin.status,{error:admin.error});return json(res,200,runtimeSnapshot());}
  if(url.pathname==="/api/admin/creator-suite/billing-center"&&method==="GET"){const result=await adminBillingCenter(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/production-readiness"&&method==="GET"){const result=await adminProductionReadiness(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/admin/creator-suite/production-evidence"&&(method==="GET"||method==="POST")){const result=await adminProductionEvidence(req,method==="POST"?await readJson(req):null);return result.error?json(res,result.status,{error:result.error}):json(res,method==="POST"?201:200,result);}
  const adminCreatorBeta=url.pathname.match(/^\/api\/admin\/creator-suite\/creators\/([^/]+)\/beta$/);
  if(adminCreatorBeta&&method==="PUT"){const result=await updateCreatorBeta(req,decodeURIComponent(adminCreatorBeta[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const adminCreatorTiktokSync=url.pathname.match(/^\/api\/admin\/creator-suite\/creators\/([^/]+)\/sync-tiktok$/);
  if(adminCreatorTiktokSync&&method==="POST"){const admin=await requireAdminMutation(req);return admin.error?json(res,admin.status,{error:admin.error,code:admin.code}):json(res,409,{error:"ADMIN_PROVIDER_ACTION_REQUIRES_CREATOR_CONTEXT",message:"Provider-Synchronisierung wird nur aus der accountgebundenen Creator-Session ausgeführt."});}
  if(url.pathname.startsWith("/api/admin/store/")&&method!=="GET"){const admin=await requireAdmin(req);if(admin.error)return json(res,admin.status,{error:admin.error});return json(res,503,{error:"SHOP_FACTORY_NOT_CONFIGURED",message:"Shop-/Bundle-Factory ist für diese Installation noch nicht aktiviert."});}
  const supportReport=url.pathname.match(/^\/api\/admin\/creator-suite\/support-reports\/([^/]+)$/);
  if(supportReport&&method==="PUT"){const result=await updateSupportReport(req,decodeURIComponent(supportReport[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}

  if (url.pathname === "/api/creator/launcher/devices" && method === "GET") { const result=await listDevices(req); return result.error?json(res,result.status,{error:result.error}):json(res,200,result); }
  const deviceMatch=url.pathname.match(/^\/api\/creator\/launcher\/devices\/([^/]+)$/);
  if(deviceMatch&&method==="DELETE"){const result=await revokeDevice(req,decodeURIComponent(deviceMatch[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const linkMatch=url.pathname.match(/^\/api\/creator\/launcher\/device-link\/([^/]+)$/);
  if(linkMatch&&method==="GET"){const result=await getDeviceLink(req,decodeURIComponent(linkMatch[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/launcher/device-link/confirm"&&method==="POST"){const result=await confirmDevice(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/shop/paypal/orders"&&method==="POST"){const result=await createPayPalOrder(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const paypalOrder=url.pathname.match(/^\/api\/creator\/shop\/paypal\/orders\/([^/]+)\/capture$/);
  if(paypalOrder&&method==="POST"){const result=await capturePayPalOrder(req,decodeURIComponent(paypalOrder[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}

  if(url.pathname==="/api/creator/stream-studio"&&method==="GET"){const result=await getStreamStudioState(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/stream-studio"&&method==="PUT"){const result=await saveStreamStudioState(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/cut-studio/projects"&&method==="GET"){const result=await listToolProjects(req,"cut",url);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/cut-studio/projects"&&method==="POST"){const result=await createCutProject(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const cutAtomicSave = url.pathname.match(/^\/api\/creator\/cut-studio\/projects\/([^/]+)\/save$/);
  if (cutAtomicSave && method === "PUT") {
    const result = await saveCutProjectAndClips(req, decodeURIComponent(cutAtomicSave[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  const clipList=url.pathname.match(/^\/api\/creator\/cut-studio\/projects\/([^/]+)\/clips$/);
  if(clipList&&method==="GET"){const result=await listClips(req,decodeURIComponent(clipList[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(clipList&&method==="POST"){const result=await createClip(req,decodeURIComponent(clipList[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const clipOrder=url.pathname.match(/^\/api\/creator\/cut-studio\/projects\/([^/]+)\/clips\/order$/);
  if(clipOrder&&method==="PUT"){const result=await orderClips(req,decodeURIComponent(clipOrder[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const clipItem=url.pathname.match(/^\/api\/creator\/cut-studio\/projects\/([^/]+)\/clips\/([^/]+)$/);
  if(clipItem){const projectId=decodeURIComponent(clipItem[1]),clipId=decodeURIComponent(clipItem[2]);const result=method==="PUT"?await updateClip(req,projectId,clipId,await readJson(req)):method==="DELETE"?await deleteClip(req,projectId,clipId,await readJson(req)):{error:"METHOD_NOT_ALLOWED",status:405};return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const toolProject=url.pathname.match(/^\/api\/creator\/(stream-studio|cut-studio)\/projects\/([^/]+)$/);
  if(toolProject){
    const kind=toolProject[1]==="stream-studio"?"stream":"cut",id=decodeURIComponent(toolProject[2]);
    const result=method==="GET"?await getToolProject(req,kind,id)
      :kind==="cut"&&method==="PUT"?await saveCutProject(req,id,await readJson(req))
      :kind==="cut"&&method==="DELETE"?await archiveCutProject(req,id,await readJson(req))
      :kind==="stream"&&method==="PUT"?await saveToolProject(req,kind,id,await readJson(req))
      :kind==="stream"&&method==="DELETE"?await deleteToolProject(req,kind,id,await readJson(req))
      :{error:"METHOD_NOT_ALLOWED",status:405};
    return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/creator/cut-studio/jobs"&&method==="GET"){const result=await listJobs(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/creator/upload-sessions"&&method==="POST"){
    const account=await requireAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});
    if(!mediaUploadsEnabled)return json(res,503,{error:"MEDIA_UPLOADS_DISABLED",reason:"DURABLE_MEDIA_STORAGE_NOT_VERIFIED"});
    try {const result=await createUploadSession(getPool(),account.id,await readJson(req));return json(res,201,{ok:true,session:result});}
    catch(error){const failure=uploadSessionHttpError(error,"UPLOAD_SESSION_UNAVAILABLE");return json(res,failure.status,{error:failure.error});}
  }
  const uploadSession=url.pathname.match(/^\/api\/creator\/upload-sessions\/([^/]+)(?:\/parts\/([^/]+)|\/finalize)?$/);
  if(uploadSession){
    const account=await requireAccount(req);if(!account)return json(res,401,{error:"AUTHENTICATION_REQUIRED"});
    const sessionId=decodeURIComponent(uploadSession[1]);
    if(uploadSession[2]!==undefined&&method==="PUT"){
      const partNumber=/^(0|[1-9][0-9]*)$/.test(uploadSession[2])?Number(uploadSession[2]):NaN;
      const temp=await receiveUploadTemp(req,res,"INVALID_UPLOAD_PART",uploadSessionPolicy.partBytes);if(!temp)return;
      try {const result=await putUploadSessionPart(getPool(),account.id,sessionId,partNumber,await readFile(temp.path));return json(res,200,{ok:true,session:result});}
      catch(error){const failure=uploadSessionHttpError(error,"UPLOAD_SESSION_UNAVAILABLE");return json(res,failure.status,{error:failure.error});}
      finally {await temp.cleanup();}
    }
    if(uploadSession[2]===undefined&&url.pathname===`/api/creator/upload-sessions/${uploadSession[1]}`&&method==="GET"){
      try{return json(res,200,{ok:true,session:await getUploadSession(getPool(),account.id,sessionId)});}
      catch(error){const failure=uploadSessionHttpError(error,"UPLOAD_SESSION_UNAVAILABLE");return json(res,failure.status,{error:failure.error});}
    }
    if(uploadSession[2]===undefined&&url.pathname===`/api/creator/upload-sessions/${uploadSession[1]}/finalize`&&method==="POST"){
      if(!mediaUploadsEnabled)return json(res,503,{error:"MEDIA_UPLOADS_DISABLED",reason:"DURABLE_MEDIA_STORAGE_NOT_VERIFIED"});
      try {const result=await finalizeUploadSession(getPool(),req,account.id,sessionId);return result.error?json(res,result.status||400,{error:result.error}):json(res,200,result);}
      catch(error){const failure=uploadSessionHttpError(error,"UPLOAD_FINALIZE_FAILED",500);const payload={error:failure.error};if(Array.isArray(error?.missing_parts))payload.missing_parts=error.missing_parts;return json(res,failure.status,payload);}
    }
    if(uploadSession[2]===undefined&&url.pathname===`/api/creator/upload-sessions/${uploadSession[1]}`&&method==="DELETE"){
      try{return json(res,200,await abortUploadSession(getPool(),account.id,sessionId));}
      catch(error){const failure=uploadSessionHttpError(error,"UPLOAD_SESSION_ABORT_FAILED");return json(res,failure.status,{error:failure.error});}
    }
  }
  const mediaList=url.pathname.match(/^\/api\/creator\/media\/(videos|clips)$/);
  if(mediaList&&method==="GET"){const result=await listUserMedia(req,mediaList[1],url);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(mediaList&&method==="POST"){
    if (!await requireAccount(req)) return json(res,401,{error:"AUTHENTICATION_REQUIRED"});
    const temp=await receiveUploadTemp(req,res,"INVALID_MEDIA_SIZE");
    if(!temp)return;
    try {const result=await uploadUserMedia(req,temp,mediaList[1]);return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
    finally {await temp.cleanup();}
  }
  if (url.pathname === "/api/creator/media-converter/convert" && method === "POST") {
    const result = await convertMedia(req, await readJson(req));
    return result.error ? json(res, result.status || 400, { error: result.error }) : json(res, 200, result);
  }
  const mediaItem=url.pathname.match(/^\/api\/creator\/media\/(videos|clips)\/([^/]+)$/);
  if(mediaItem&&method==="DELETE"){const result=await deleteUserMedia(req,decodeURIComponent(mediaItem[2]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const storageAccess=url.pathname.match(/^\/api\/creator\/storage-access\/(asset|media)\/([^/]+)$/);
  if(storageAccess&&method==="POST"){const result=await issueOwnedStorageAccess(req,storageAccess[1],decodeURIComponent(storageAccess[2]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const presetList=url.pathname.match(/^\/api\/creator\/presets(?:\/(caption|export|scene))?$/);
  if(presetList&&method==="GET"){const result=await listPresets(req,presetList[1]);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(presetList&&method==="POST"){const result=await savePreset(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  const presetItem=url.pathname.match(/^\/api\/creator\/presets\/([^/]+)$/);
  if(presetItem&&method==="PUT"){const result=await savePreset(req,await readJson(req),decodeURIComponent(presetItem[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(presetItem&&method==="DELETE"){const result=await deletePreset(req,decodeURIComponent(presetItem[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const exportJob=url.pathname.match(/^\/api\/creator\/cut-studio\/projects\/([^/]+)\/export-jobs$/);
  if(exportJob&&method==="POST"){const result=await createJob(req,decodeURIComponent(exportJob[1]),"cut_export",await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,202,result);}
  const cancelJobMatch=url.pathname.match(/^\/api\/creator\/cut-studio\/jobs\/([^/]+)\/cancel$/);
  if(cancelJobMatch&&method==="POST"){const result=await cancelJob(req,decodeURIComponent(cancelJobMatch[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/launcher/devices/register"&&method==="POST"){const result=await registerDevice(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
  if(url.pathname==="/api/launcher/heartbeat"&&method==="POST"){const result=await launcherHeartbeat(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/launcher/playstation/sync"&&method==="POST"){const result=await syncPlayStationFromLauncher(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(url.pathname==="/api/launcher/jobs"&&method==="GET"){const result=await claimJobs(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const launcherJob=url.pathname.match(/^\/api\/launcher\/jobs\/([^/]+)$/);
  if(launcherJob&&method==="PUT"){const result=await updateLauncherJob(req,decodeURIComponent(launcherJob[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const launcherJobHeartbeat=url.pathname.match(/^\/api\/launcher\/jobs\/([^/]+)\/heartbeat$/);
  if(launcherJobHeartbeat&&method==="POST"){const result=await heartbeatLauncherJob(req,decodeURIComponent(launcherJobHeartbeat[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}

  if (url.pathname === "/api/admin/status" && ["GET", "HEAD"].includes(method)) {
    const account = await requireAdmin(req);
    if (account.error) return json(res, account.status, { error: account.error });
    return json(res, 200, { ok: true, admin: true, account: { id: account.id, email: account.email, display_name: account.display_name, role: account.role } });
  }

  if (url.pathname === "/api/admin/accounts" && ["GET", "HEAD"].includes(method)) {
    const account = await requireAdmin(req);
    if (account.error) return json(res, account.status, { error: account.error });
    const pool = getPool();
    if (!pool) return json(res, 503, { error: "DATABASE_NOT_CONFIGURED" });
    const result = await pool.query("select id, email, display_name, role, plan, email_verified_at, created_at, updated_at from accounts order by created_at desc");
    return json(res, 200, { accounts: result.rows.map(accountAccessView), total: result.rowCount });
  }

  if (["/api/auth/register", "/api/account/register"].includes(url.pathname) && method === "POST") {
    const policy = registrationPolicy();
    if (!policy.enabled) {
      const status = policy.reason === "REGISTRATION_CLOSED" ? 403 : 503;
      return json(res, status, { error: policy.reason, code: policy.reason?.toLowerCase() });
    }
    const body = await readJson(req);
    if (policy.requires_email_verification) {
      if (sharedRateLimitsEnabled()) {
        if (!await sharedLimit(req, res, "registration-identity", 6, 3600, String(body.email || "").trim().toLowerCase())) return;
      } else {
        const limit = registrationThrottle.allow(req.socket.remoteAddress || "unknown", body.email);
        if (!limit.allowed) {
          res.setHeader("retry-after", String(limit.retryAfter));
          return json(res, 429, { error: "REGISTRATION_RATE_LIMITED", code: "registration_rate_limited" });
        }
      }
    }
    if (!["terms_accepted", "privacy_acknowledged", "beta_acknowledged", "age_18_confirmed"].every(key => body[key] === true)) return json(res, 400, { error: "LEGAL_ACCEPTANCE_REQUIRED", code: "legal_acceptance_required" });
    const result = await register(body);
    if (result.error) return json(res, result.status, { error: result.error });
    if (publicRegistrationRequiresVerifiedEmail()) {
      const verification = await requestVerifiedEmail(body.email);
      if (verification.error) {
        return json(res, verification.status || 503, {
          error: verification.error,
          code: String(verification.error).toLowerCase(),
          account_created: true,
          verification_required: true
        });
      }
      return json(res, 201, {
        authenticated: false,
        verification_required: true,
        message: "Konto angelegt. Bitte bestätige zuerst deine E-Mail-Adresse."
      });
    }
    const session = await login(body);
    if (session.error) return json(res, session.status, { error: session.error });
    res.setHeader("set-cookie", cookie(sessionCookieName(), session.token, session.maxAge));
    return json(res, 201, { authenticated: true, account: session.account, verification_required: false, message: "Konto erstellt." });
  }

  if (["/api/auth/login", "/api/account/login"].includes(url.pathname) && method === "POST") {
    const credentials = await readJson(req);
    if (sharedRateLimitsEnabled() &&
        !await sharedLimit(req, res, "login-identity", 8, 900, String(credentials.email || "").trim().toLowerCase())) return;
    // Never trust client-supplied forwarding headers for the source address.
    const address = req.socket.remoteAddress || "unknown";
    // Socket addresses can identify the shared Render reverse proxy rather than
    // the visitor. Never activate address-wide lockouts automatically.
    const throttleEnabled = process.env.CFS_LOGIN_THROTTLE_SOCKET_MODE === "enabled" && !sharedRateLimitsEnabled();
    const attempt = throttleEnabled
      ? loginThrottle.allow(address, credentials.email)
      : { allowed: true };
    if (!attempt.allowed) {
      res.setHeader("retry-after", String(attempt.retryAfter));
      return json(res, 429, { error: "LOGIN_RATE_LIMITED" });
    }
    const result = await login(credentials);
    if (result.error) {
      if (result.status === 429) res.setHeader("retry-after", "900");
      return json(res, result.status, { error: result.error, code: String(result.error).toLowerCase() });
    }
    if (throttleEnabled) loginThrottle.successful(address, credentials.email);
    if (result.mfa_required) {
      res.setHeader("set-cookie", pendingMfaCookie(result.pendingToken));
      return json(res, 200, { authenticated: false, mfa_required: true, mfa_methods: result.mfa_methods });
    }
    res.setHeader("set-cookie", [cookie(sessionCookieName(), result.token, result.maxAge), clearPendingMfaCookie()]);
    return json(res, 200, { authenticated: true, account: result.account });
  }

  if (["/api/auth/logout", "/api/account/logout"].includes(url.pathname) && method === "POST") {
    res.setHeader("set-cookie", await logout(req));
    return json(res, 200, { authenticated: false, account: null });
  }

  if (url.pathname === "/api/creator/projects" && method === "GET") {
    const result = await listProjects(req, url);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }

  if (url.pathname === "/api/creator/projects" && method === "POST") {
    const result = await createProject(req, await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 201, result);
  }

  if (url.pathname === "/api/creator/planner" && method === "GET") {
    const result = await listPlannerItems(req, url);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/planner" && method === "POST") {
    const result = await createPlannerItem(req, await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 201, result);
  }
  const plannerMatch = url.pathname.match(/^\/api\/creator\/planner\/([^/]+)(?:\/(cancel))?$/);
  if (plannerMatch && method === "PUT" && !plannerMatch[2]) {
    const result = await updatePlannerItem(req, decodeURIComponent(plannerMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (plannerMatch && method === "POST" && plannerMatch[2] === "cancel") {
    const result = await cancelPlannerItem(req, decodeURIComponent(plannerMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/analytics" && method === "GET") {
    const result = await getAnalyticsCenter(req);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }

  if (url.pathname === "/api/creator/universal-builder" && method === "GET") { const result=await builderState(req); return result.error?json(res,result.status,{error:result.error}):json(res,200,result); }
  if (url.pathname === "/api/creator/universal-builder/bundles" && method === "POST") { const result=await saveBundle(req,await readJson(req)); return result.error?json(res,result.status,{error:result.error}):json(res,201,result); }
  const builderBundle= url.pathname.match(/^\/api\/creator\/universal-builder\/bundles\/([^/]+)$/);
  if(builderBundle&&method==="PUT"){const result=await saveBundle(req,await readJson(req),decodeURIComponent(builderBundle[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(builderBundle&&method==="PATCH"){const result=await renameBundle(req,decodeURIComponent(builderBundle[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  const builderRename= url.pathname.match(/^\/api\/creator\/universal-builder\/bundles\/([^/]+)\/name$/);
  if(builderRename&&method==="PATCH"){const result=await renameBundle(req,decodeURIComponent(builderRename[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}
  if(builderBundle&&method==="DELETE"){const result=await deleteBundle(req,decodeURIComponent(builderBundle[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);}

  if (url.pathname === "/api/creator/widget-studio/scenes" && method === "GET") {
    const result = await listScenes(req);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/widget-studio/scenes" && method === "POST") {
    const result = await createScene(req, await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 201, result);
  }
  const sceneMatch = url.pathname.match(/^\/api\/creator\/widget-studio\/scenes\/([^/]+)(?:\/(publish))?$/);
  if (sceneMatch && method === "PUT") {
    const result = await updateScene(req, decodeURIComponent(sceneMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (sceneMatch && sceneMatch[2] === "publish" && method === "POST") {
    const result = await updateScene(req, decodeURIComponent(sceneMatch[1]), await readJson(req), true);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }

  if (url.pathname === "/api/creator/widget-studio/widgets" && method === "GET") {
    const result = await listWidgets(req);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }

  if(url.pathname==="/api/creator/widget-studio/panel-sets"&&method==="GET"){
    const result=await listPanelSets(req);return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(url.pathname==="/api/creator/widget-studio/panel-sets"&&method==="POST"){
    const result=await savePanelSet(req,await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);
  }
  const panelSetMatch=url.pathname.match(/^\/api\/creator\/widget-studio\/panel-sets\/([^/]+)(?:\/(duplicate))?$/);
  if(panelSetMatch&&panelSetMatch[2]==="duplicate"&&method==="POST"){
    const result=await duplicatePanelSet(req,decodeURIComponent(panelSetMatch[1]));return result.error?json(res,result.status,{error:result.error}):json(res,201,result);
  }
  if(panelSetMatch&&!panelSetMatch[2]&&method==="PUT"){
    const result=await savePanelSet(req,await readJson(req),decodeURIComponent(panelSetMatch[1]));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }
  if(panelSetMatch&&!panelSetMatch[2]&&method==="DELETE"){
    const result=await deletePanelSet(req,decodeURIComponent(panelSetMatch[1]),await readJson(req));return result.error?json(res,result.status,{error:result.error}):json(res,200,result);
  }

  if (url.pathname === "/api/creator/widget-studio/assets" && method === "GET") {
    const result = await listAssets(req);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/widget-studio/assets" && method === "POST") {
    if (!await requireAccount(req)) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" });
    const temp=await receiveUploadTemp(req,res,"INVALID_ASSET_SIZE");
    if(!temp)return;
    try {const result=await uploadAsset(req,temp);return result.error?json(res,result.status,{error:result.error}):json(res,201,result);}
    finally {await temp.cleanup();}
  }
  const creatorAssetMatch = url.pathname.match(/^\/api\/creator\/widget-studio\/assets\/([^/]+)$/);
  if (creatorAssetMatch && method === "PATCH") {
    const result = await updateAsset(req, decodeURIComponent(creatorAssetMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (creatorAssetMatch && method === "DELETE") {
    const result = await deleteAsset(req, decodeURIComponent(creatorAssetMatch[1]));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/widget-studio/packages" && method === "GET") {
    const result = await listPackages(req);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (url.pathname === "/api/creator/widget-studio/packages" && method === "POST") {
    const result = await createPackage(req, await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 201, result);
  }
  if (url.pathname === "/api/creator/shop/catalog" && method === "GET") { const result = await listShopCatalog(req); return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result); }
  if (url.pathname === "/api/public/shop/catalog" && method === "GET") { const result = await listPublicShopCatalog(); return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result); }
  const technicalShopProduct = url.pathname.match(/^\/api\/creator\/shop\/technical-products\/([^/]+)$/);
  if (technicalShopProduct && method === "GET") { const result = await getTechnicalShopProduct(req, decodeURIComponent(technicalShopProduct[1])); return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result); }
  const shopBundleMatch = url.pathname.match(/^\/api\/creator\/shop\/bundles\/([^/]+)\/convert$/);
  if (shopBundleMatch && method === "POST") { const result = await convertBundle(req, decodeURIComponent(shopBundleMatch[1])); return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result); }
  if (url.pathname === "/api/creator/widget-studio/widgets" && method === "POST") {
    const result = await createWidget(req, await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 201, result);
  }
  const widgetControlMatch = url.pathname.match(/^\/api\/creator\/widget-studio\/widgets\/([^/]+)\/control$/);
  if (widgetControlMatch && method === "POST") {
    const result = await controlManualWidget(req, decodeURIComponent(widgetControlMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, result) : json(res, 200, result);
  }
  const widgetMatch = url.pathname.match(/^\/api\/creator\/widget-studio\/widgets\/([^/]+)(?:\/(draft|publish))?$/);
  if (widgetMatch && !widgetMatch[2] && method === "DELETE") {
    const result = await deleteWidget(req, decodeURIComponent(widgetMatch[1]), await readJson(req));
    return json(res, result.status || 200, result);
  }
  if (widgetMatch && method === "GET") {
    const result = await getWidget(req, decodeURIComponent(widgetMatch[1]));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (widgetMatch && widgetMatch[2] && method === "PUT") {
    const result = await updateWidget(req, decodeURIComponent(widgetMatch[1]), await readJson(req), false);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (widgetMatch && widgetMatch[2] === "publish" && method === "POST") {
    const result = await updateWidget(req, decodeURIComponent(widgetMatch[1]), await readJson(req), true);
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }

  const projectMatch = url.pathname.match(/^\/api\/creator\/projects\/([^/]+)$/);
  if (projectMatch && method === "PATCH") {
    const result = await updateProject(req, decodeURIComponent(projectMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }
  if (projectMatch && method === "DELETE") {
    const result = await deleteProject(req, decodeURIComponent(projectMatch[1]), await readJson(req));
    return result.error ? json(res, result.status, { error: result.error }) : json(res, 200, result);
  }

  if (url.pathname.startsWith("/api/")) {
    return json(res, 501, { error: "API_NOT_IMPLEMENTED", message: "Dieser API-Bereich wird im nächsten Backend-Modul aktiviert.", path: url.pathname });
  }

  if (!["GET", "HEAD"].includes(method)) {
    res.setHeader("allow", "GET, HEAD");
    return json(res, 405, { error: "METHOD_NOT_ALLOWED", message: "Diese Ressource akzeptiert nur GET-Anfragen." });
  }
  return serveStatic(req, res);
}

const server = createServer((req, res) => {
  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > maxBodyBytes) return json(res, 413, { error: "PAYLOAD_TOO_LARGE" });
  const started = performance.now();
  handle(req, res).catch(error => {
    console.error("request_failed", requestFailureSummary({
      requestId: req.cfsRequestId,
      method: req.method,
      path: req.url,
      status: error?.status,
      error
    }));
    if (!res.headersSent) json(res, error.status || 500, { error: error.message === "INVALID_JSON" ? "INVALID_JSON" : error.status === 413 ? "PAYLOAD_TOO_LARGE" : "INTERNAL_SERVER_ERROR" });
    else res.destroy();
  }).finally(() => recordRequest(req.url, req.method, res.statusCode, performance.now() - started));
});

let uploadCleanupTimer = null;
let uploadCleanupRunning = false;
async function runUploadObjectCleanup() {
  if (uploadCleanupRunning) return;
  uploadCleanupRunning = true;
  try {
    const pool = getPool();
    if (!pool) return;
    const dryRun = process.env.CFS_UPLOAD_OBJECT_CLEANUP_APPLY !== "yes";
    const result = await cleanupOrphanUploadObjects(pool, uploadStorage, { dryRun, batchSize: 10 });
    console.log("upload_object_cleanup", JSON.stringify(result));
  } catch (error) {
    const code = /^[A-Z0-9_]{1,64}$/.test(String(error?.code || "")) ? error.code : "CLEANUP_PASS_FAILED";
    console.error("upload_object_cleanup", code);
  } finally {
    uploadCleanupRunning = false;
  }
}

server.listen(port, host, () => {
  void runRuntimeDatabaseIdentityDiagnostic({ getPool, databasePoolOptions });
  const invitationCleanup = setInterval(() => { cleanupCreatorInvitations().catch(() => {}); }, 15 * 60 * 1000);
  invitationCleanup.unref();
  cleanupCreatorInvitations().catch(() => {});
  if (oauthStateCleanupEnabled()) startOAuthStateCleanup({ poolProvider: getPool });
  if (process.env.CFS_SHARED_RATE_LIMITS_ENABLED === "yes") {
    const cleanupTimer = setInterval(() => {
      cleanupExpiredSharedRateLimits({ batchSize: 1000 }).catch(() => {});
    }, 15 * 60 * 1000);
    cleanupTimer.unref();
  }
  if (process.env.CFS_UPLOAD_OBJECT_CLEANUP_ENABLED === "yes") {
    void runUploadObjectCleanup();
    uploadCleanupTimer = setInterval(runUploadObjectCleanup, 15 * 60 * 1000);
    uploadCleanupTimer.unref?.();
  }
  console.log(`CFS Zockt server listening on ${host}:${port}`);
});

function shutdown(signal) {
  console.log(`${signal}: shutting down`);
  if (uploadCleanupTimer) clearInterval(uploadCleanupTimer);
  server.close(async () => { await closeDatabase().catch(() => {}); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));


import { createServer } from "node:http";
import { requestId } from "./src/request-id.js";
import { requestOriginAllowed } from "./src/request-origin.js";
import { readJson as readJsonBody } from "./src/request-json.js";
import { readRaw, maxBufferedUploadBytes } from "./src/request-raw.js";
import { loginThrottle } from "./src/login-throttle.js";
import { createReadStream } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream";
import { access, readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { closeDatabase, databaseCheck, getPool } from "./src/db.js";
import { oauthStateCleanupEnabled, startOAuthStateCleanup } from "./src/oauth-state-cleanup.js";
import { currentAccount, login, logout, register, cookie, requestPasswordReset, resetPassword, updateProfile, changePassword, listSessions, logoutAll, exportAccount, deleteAccount } from "./src/auth.js";
import { accountAccessView } from "./src/admin-access.js";
import { mailStatus } from "./src/mail.js";
import { requestEmailVerification as requestVerifiedEmail, verifyEmail as verifyVerifiedEmail } from "./src/email-verification.js";
import { registrationPolicy, publicRegistrationRequiresVerifiedEmail } from "./src/registration-policy.js";
import { registrationThrottle } from "./src/registration-throttle.js";
import { mfaStatus, mfaSetup, mfaEnable, mfaDisable, mfaRecovery } from "./src/mfa.js";
import { finishMfaLogin, pendingMfaCookie, clearPendingMfaCookie } from "./src/mfa-login.js";
import { createSupportReport, listSupportReports, updateSupportReport } from "./src/support.js";
import { gameState, gameRuntime, gameRules, getPublicGameRuntime } from "./src/games.js";
import { modulesState, launcherModuleState, audioModuleState } from "./src/modules.js";
import { readCreatorEvidence, readLauncherEvidence, streamReadiness, technicalStatus } from "./src/creator-status-evidence.js";
import { publicReviews } from "./src/reviews.js";
import { createProject, deleteProject, listProjects, updateProject, requireAdmin, requireAccount } from "./src/projects.js";
import { createScene, listScenes, updateScene } from "./src/studio-adapter.js";
import { getPublicScene } from "./src/scene-output.js";
import { controlManualWidget, createWidget, getWidget, listWidgets, updateWidget } from "./src/widget-adapter.js";
import { getPublicWidget } from "./src/widget-output.js";
import { listAssets, uploadAsset, updateAsset, deleteAsset } from "./src/assets.js";
import { createPackage, listPackages, listShopCatalog, listPublicShopCatalog, getTechnicalShopProduct, convertBundle } from "./src/packages.js";
import { startTikTok, finishTikTok, tiktokConfigured, getTikTokStatus, getTikTokContent, disconnectTikTok, syncTikTok, publicTikTokVideos, clearTikTokCaches } from "./src/tiktok.js";
import { startTwitch, finishTwitch, twitchConfigured, getTwitchStatus, getTwitchContent, disconnectTwitch, syncTwitch } from "./src/twitch.js";
import { getPlayStationState, getPlayStationVisibility, importPlayStationGames, previewPlayStationImport, publicPlayStationState, setPlayStationVisibility, syncPlayStationFromLauncher } from "./src/playstation.js";
import { publicGamesFromPlayStation } from "./src/public-games.js";
import { clearYoutubePublicCache, publicYoutube, youtubePublicConfigured } from "./src/youtube-public.js";
import { startYouTube, finishYouTube, youtubeConfigured, getYouTubeStatus, getYouTubeContent, disconnectYouTube, syncYouTube, getYouTubeVisibility, setYouTubeVisibility } from "./src/youtube.js";
import { startInstagram, finishInstagram, instagramConfigured, getInstagramStatus, getInstagramContent, disconnectInstagram, syncInstagram, getInstagramVisibility, setInstagramVisibility, publicInstagram } from "./src/instagram.js";
import { startFacebook, finishFacebook, facebookConfigured, getFacebookStatus, getFacebookContent, disconnectFacebook, syncFacebook, getFacebookVisibility, setFacebookVisibility, publicFacebook } from "./src/facebook.js";
import { discordPublicConfigured, publicDiscordCommunity } from "./src/discord-public.js";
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
import { convertMedia } from "./src/media-converter.js";
import { listPresets, savePreset, deletePreset } from "./src/creator-presets.js";
import { publicTwitchState, publicTwitchCommunity, publicTwitchMedia } from "./src/public-twitch.js";
import { receiveTwitchEventSub, eventSubIngestionConfigured } from "./src/twitch-eventsub-ingestion.js";
import { paypalStatus, createPayPalOrder, capturePayPalOrder } from "./src/paypal.js";
import { publicLiveControl } from "./src/public-live.js";
import { creatorSettings } from "./src/creator-settings.js";
import { uploadRoot, persistentUploadsConfigured } from "./src/upload-storage.js";
import { uploadDeliveryHeaders } from "./src/upload-media-policy.js";
import { launcherConfigured } from "./src/launcher-auth.js";
import { launcherReleasePolicy } from "./src/launcher-release-policy.js";
import { adminCreatorOverview } from "./src/admin-creator-suite.js";
import { recordRequest, runtimeSnapshot } from "./src/runtime-metrics.js";
import { previewPublisher } from "./src/publisher-preview.js";
import { listPublisherDrafts, persistPublisherDraft, cancelPublisherDraft } from "./src/publisher-draft-store.js";
import { createPublisherQueueJob, listPublisherQueue, cancelPublisherQueueJob, preparePublisherQueueJob } from "./src/publisher-pipeline.js";
import { runLocalMultistreamTest } from "./src/local-multistream.js";
import { listPlannerItems, createPlannerItem, updatePlannerItem, cancelPlannerItem } from "./src/creator-planner.js";
import { getAnalyticsCenter } from "./src/analytics-center.js";
import { getStreamPreflight } from "./src/stream-preflight.js";
import { releaseOperations, adminBetaCenter, createReleaseCohort, saveCohortMember, saveReleaseAcceptance, saveReleaseDecision, creatorBetaFeedback, adminBetaFeedback, ownerBetaTesters, ownerBetaCandidates, ownerBetaGate, ownerBetaPreview, ownerBetaInvitations, ownerBetaCancel } from "./src/admin-beta.js";
import { listBetaTestSessions, startBetaTestSession, getBetaTestSession, updateBetaTestSession, adminBetaTestSessions, adminBetaTestSessionDetail } from "./src/beta-test-sessions.js";
import { listAdminCatalog, createAdminCatalogProduct, updateAdminCatalogProduct, duplicateAdminCatalogProduct, setAdminCatalogStatus, bumpAdminCatalogVersion } from "./src/admin-catalog.js";
import { readAdminElevation, grantAdminElevation, revokeAdminElevation, requireAdminMutation } from "./src/admin-elevation.js";
import { exportAdminAudit, adminIncidentState, listAdminReviews, moderateAdminReview, adminCspReports, adminConfigDoctor, adminBillingCenter, adminProductionEvidence, adminProductionReadiness, updateCreatorBeta } from "./src/admin-operations.js";
import { listWebsitePages, getWebsitePage, createWebsitePage, saveWebsiteDraft, publishWebsitePage, listWebsiteVersions, restoreWebsiteVersion, getWebsiteStudioWorkspace, saveWebsiteStudioWorkspace, publishWebsiteStudioWorkspace, registerWebsiteMedia, saveWebsiteTemplate, saveWebsiteComponent, publicWebsiteContent } from "./src/website-studio.js";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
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

function securityHeaders(res) {
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("x-frame-options", "SAMEORIGIN");
  res.setHeader("referrer-policy", "strict-origin-when-cross-origin");
  res.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=()");
}

async function readJson(req) {
  return readJsonBody(req, maxJsonBytes);
}

async function countRows(pool, sql, values = []) {
  try {
    const result = await pool.query(sql, values);
    const value = Number(result.rows?.[0]?.
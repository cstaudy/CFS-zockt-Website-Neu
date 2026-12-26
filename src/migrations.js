import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export const migrationFiles = [
  '001_initial.sql', '002_project_versions.sql', '003_creator_assets.sql',
  '004_account_plan.sql', '005_tiktok_oauth.sql', '006_twitch_oauth.sql',
  '007_playstation_catalog.sql', '008_launcher_devices.sql', '009_tool_jobs.sql',
  '010_user_media.sql', '011_creator_presets.sql', '012_commerce_orders.sql',
  '013_password_recovery.sql', '014_launcher_obs.sql', '015_account_mfa.sql',
  '016_email_verification.sql', '017_support_reports.sql', '018_creator_games.sql',
  '019_merch_reviews.sql', '020_public_live_control.sql', '021_creator_settings.sql',
  '022_mfa_login_challenges.sql', '023_mfa_recovery_rotation.sql', '024_mfa_totp_replay.sql', '025_mfa_challenge_issuance_limit.sql',
  '026_password_recovery_rate_limit.sql', '027_launcher_job_claims.sql',
  '028_provider_sync_schema.sql', '029_twitch_eventsub_playstation_metrics.sql',
  '030_creator_public_visibility.sql', '031_beta_cohorts.sql', '032_shop_catalog.sql',
  '033_youtube_channel_projection.sql', '034_twitch_eventsub_ingestion.sql',
  '035_admin_elevation.sql', '036_instagram_read_model.sql',
  '037_resumable_upload_sessions.sql',
  '042_upload_object_lifecycle.sql', '043_beta_test_sessions.sql', '044_youtube_oauth_transactions.sql',
  '045_tiktok_review_connections.sql', '046_creator_invitations.sql', '047_creator_invitation_management.sql',
  '048_paypal_sandbox_lifecycle.sql'
];

export async function loadMigrationSql(file) {
  // Git checkout line endings differ between Windows and Linux. The ledger
  // always hashes the repository's LF SQL, matching the Linux deployment.
  return (await readFile(join(root, 'migrations', file), 'utf8')).replace(/\r\n/g, '\n');
}

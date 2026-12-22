# Production release – operator handover

## Release boundaries

The web process never runs migrations at startup. Hosted startup checks the
complete, ordered migration ledger and checksums read-only. In maintenance mode
the application skips that check and blocks application APIs and OAuth
callbacks. Health and readiness remain available. Drain all old instances and
workers before changing the database; a maintenance flag alone does not drain
requests already in flight.

The registered manifest contains 001–037 and 042–044. Files 038–041 are not
registered. On a legacy database without a ledger, first use the separately
guarded baseline for 001–021. The baseline verifies the historical shape and
transactional schema fingerprint. Never fabricate ledger entries. A database
with an existing ledger must pass the normal history checks.

## Operator sequence

1. Obtain explicit production window and change approval. Confirm the actual
   Render service, deployed commit, database identity, TLS, dedicated role,
   permissions, available capacity and an independently restorable encrypted
   backup. Record the backup hash and restore verification privately.
2. Verify Render auto-deploy remains off. Use the approved release commit.
   Enter maintenance on all instances and stop/drain other writers. Verify
   health and maintenance responses. Keep the old credential active until
   dependency checks and the protected replacement procedure are complete.
3. Configure the migration process in a protected operator context. Use the
   exact target host, database and role for CFS_MIGRATION_EXPECTED_HOST,
   CFS_MIGRATION_EXPECTED_DATABASE and CFS_MIGRATION_EXPECTED_ROLE. Set
   CFS_MAINTENANCE_MODE=true, CFS_MANUAL_MIGRATION_CONFIRM=apply-reviewed-manifest
   and CONFIRM_VERIFIED_DATABASE_BACKUP=yes only after the backup is verified.
   Obtain the reviewed digest from npm run migrate:manifest and set
   CFS_MIGRATION_EXPECTED_MANIFEST_SHA256 to that digest. Keep DATABASE_URL
   private and DATABASE_SSL=true with certificate verification enabled.
4. For a verified legacy schema without a ledger only, also set
   CONFIRM_MIGRATION_BASELINE=yes and CONFIRM_LEGACY_BASELINE_ONLY=yes, then
   run npm run migrate:baseline. Run npm run migrate manually. Do not put
   confirmation variables into persistent web-service configuration. Inspect
   the ledger and data integrity before reopening traffic. Stop on any error.
5. Start the approved application with maintenance still enabled, verify
   schema and health through a separate protected check, then remove maintenance
   with operator approval. Verify /api/ready, login, existing connections and
   authorized admin access. Never expose tokens or connection strings.

## Rollback

The schema-compatible rollback artifact retains the complete 044 manifest and
the same startup/maintenance guards. The earlier YouTube interface is restored
with new OAuth authorization temporarily disabled. Existing stored connections
remain in place. Do not roll back to the old 6f51092 web process: it has an
automatic migration path and lacks the current schema contract. Do not
reverse additive migrations or restore a dump over a live database. For an
application rollback, enter maintenance, drain writers, deploy the reviewed
rollback artifact only after separate authorization, verify ledger and read
paths, then reopen. A database restore requires a separate outage and explicit
approval with an assessment of intervening writes.

## Render and provider configuration

Keep auto-deploy off and use manual, commit-pinned deployments. Set the real
APP_BASE_URL, exact OAuth redirect URIs, and the intended public YouTube channel
selector. TikTok production callback is
https://cfs-zockt.de/api/auth/tiktok/callback and must be registered with
TikTok separately from staging. Keep the existing staging callback intact.
Verify separate production OAuth credentials and provider scopes. Preserve
PROVIDER_TOKEN_KEY and any legacy decryption key until encrypted rows have been
verified and any controlled re-encryption is complete. Do not generate a
replacement key over existing encrypted tokens.

Use a dedicated least-privilege Neon runtime role and a separately authorized
migration role with the necessary schema/object ownership and REFERENCES rights.
Confirm all consumers of the compromised role before disabling it. Stage the
new role, verify TLS and the intended database with a read-only probe, update
only the intended Render service after approval, verify runtime and existing
connections, then revoke the old role when no consumers remain. Check linked
environment groups and backup jobs. Never print values or store them in Git.

The operator must separately approve production deployment, migration,
credential revocation, OAuth portal changes and public operation. Confirm
privacy notice, imprint, terms, provider disclosures and TikTok review
requirements with the operator. Media uploads and public registration remain
closed until their separate operating gates are approved.

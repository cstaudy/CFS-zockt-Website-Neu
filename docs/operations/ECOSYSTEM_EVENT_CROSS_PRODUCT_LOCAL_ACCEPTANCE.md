# Website → CFScord revocation event: local acceptance

Status: locally exercised against two separate disposable PostgreSQL 18 databases. This is not a production migration or release authorization.

## Vertical path implemented

The Website producer handles `media_share.revoked` v1 and account-link generation events. Share status/version/revocation time, review-projection deletion, audit row and minimal outbox envelope use the same caller-owned Website transaction. Link revocation also revokes grants for the link and writes one `account.link.unlinked` event per revoked generation in that transaction. New link generations emit `account.link.version_changed` after the active link row is created, using the same transaction. Link event IDs are SHA-256 opaque generation identifiers; raw account identifiers are not sent. With the opt-in local outbox enabled, an insert failure aborts the caller transaction.

The Website local worker claims bounded leases, signs a loopback HTTP request and records completion only while its lease token remains current. The CFScord `POST /api/ecosystem/events/v1` receiver is disabled by default, rejects Production/Render and non-loopback configuration, bounds the request body, checks timestamp/request ID/HMAC and validates the expected product and event contract before applying the existing persistent inbox/version-fencing helper. Durable inbox/event IDs make retried delivery idempotent. Delivery is at-least-once; exactly-once delivery is not claimed.

The CFScord receiver validates HMAC, producer, timestamp, nonce, request ID, recipient, bounded body and the versioned contract, then atomically writes the persistent inbox, object-version fence and local opaque link-generation state (`active`/`unlinked`). A terminal unlinked generation cannot be reactivated by a delayed event. A later account relink uses a distinct opaque generation ID. `media_share.revoked` has a terminal inbox/version tombstone. Both products continue synchronous Website authorization checks for private media; events never grant access or replace the permission authority. This generic event harness covers Website→CFScord only. Separately, CFScord's durable `music_review.changed` outbox uses a signed Website media API receiver to persist the owner-facing review projection; it is not the reverse endpoint of the generic event inbox.

## Reproduction

From the CFScord worktree, with the Website worktree path set to the existing isolated checkout:

```powershell
$env:CFS_OUTBOX_PG18_ACCEPTANCE='yes'
$env:CFS_CROSS_PRODUCT_ACCEPTANCE='yes'
$env:CFS_WEBSITE_CHECKOUT='C:\Users\cstau\Documents\Codex\CFS-website-identity-spike-20261230'
node scripts/test-music-world-outbox-pg18.mjs
```

The harness provisions and tears down its own temporary local cluster and databases. It uses no Render/Neon or production credentials.

## Latest run

The run used PostgreSQL major 18, a 40 ms local receiver delay in the scaling series, five 100-event runs per worker setting, and a separate 1,000-event/four-worker run:

| Workers | Events/run | Repeats | Median drain | P95/P99* | Approx median throughput |
|---:|---:|---:|---:|---:|---:|
| 1 | 100 | 5 | 3,640 ms | 3,731 / 3,731 ms | 27 events/s |
| 2 | 100 | 5 | 2,097 ms | 2,199 / 2,199 ms | 48 events/s |
| 4 | 100 | 5 | 1,568 ms | 1,771 / 1,771 ms | 64 events/s |

*With five samples, P95/P99 are the sample maximum and are coarse diagnostics, not service-level estimates. A separate batch of 1,000 events drained in 1,966 ms with four workers claiming work. These are local process-start/poll/delivery measurements, not production capacity claims.

The same run passed: isolated product databases; authenticated signed HTTP delivery; atomic Website share and link state+outbox commit and rollback-on-event-insert-failure; CFScord link-generation state application; duplicate delivery without a repeated effect; stale pre-revocation/pre-unlink event rejected by terminal version tombstone; existing lease recovery, retry/dead-letter and process-abort checks. The account-link test proves the active generation then terminal unlink state and denial of a delayed old active event. It does not prove a full interactive account relink or media revocation during playback. No split-time backup reconciliation, account deletion flow, Linux SIGTERM run or all-event-family receiver was performed here.

## Local checks

* Website `npm run check`: exit 0. Existing opt-in PostgreSQL and Windows bash/Docker cases report their own skips; the separate cross-product PG18 harness above was run explicitly.
* Website producer/worker unit tests: 7/7.
* CFScord event-contract/outbox/receiver tests: 16/16.
* CFScord repository suite: 343/343.
* CFScord typecheck and Next.js 16.5.1 build: passed with a non-routable localhost dummy `DATABASE_URL` used only to satisfy local Prisma configuration.
* Remote CFScord Actions remains infrastructure-blocked/failed without downloadable job logs; local success does not replace remote CI.

Both PRs remain Drafts. No merge, production deployment, production migration, or product database access occurred.

## Auftrag 9 follow-up — current CI and Guide restore regression (2026-12-31)

* Website Actions run `52947319079` failed in `scripts/test-mobile-guide-overlap.mjs` at the navigation-persistence assertion: after a saved minimized Guide state was restored on `/pages/account.html`, the test did not observe `#cfsGuidePanel.is-minimized` before its 15-second deadline. This is a UI state-restoration race/regression, not the earlier Guide geometry timeout.
* The initialization path was changed so `setOpen` accepts the persisted minimized state and restores open/minimized preferences together instead of first resetting the minimized state and applying it in a second call. The actual browser regression passed locally for 37 cases, including the navigation/minimize/reopen path. A fresh Website `npm run check` then exited 0; its explicit PostgreSQL opt-in and Bash/Docker-only skips remain skips, not passes. Remote CI for the follow-up commit is not yet confirmed.
* Current CFScord Actions jobs for run `52947320200` are both reported failed, but the GitHub job-step API returned empty steps and downloading either job log returned `BlobNotFound`. The cause therefore remains unknown; no code or billing workaround is justified by the available diagnostics. The latest local CFScord checks remain separate evidence.
* No merge, deployment, production migration, production service/database access, or paid-resource change occurred. All three PRs remain Drafts.

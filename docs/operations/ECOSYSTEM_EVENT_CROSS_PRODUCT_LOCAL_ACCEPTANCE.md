# Website → CFScord revocation event: local acceptance

Status: locally exercised against two separate disposable PostgreSQL 18 databases. This is not a production migration or release authorization.

## Vertical path implemented

The Website producer handles `media_share.revoked` v1. The share update (status/version/revocation time), review-projection deletion, audit row and minimal outbox envelope are issued through the same caller-owned Website transaction. With the opt-in local outbox enabled, an insert failure aborts the caller transaction, including the share update. The payload contains the share identifier and version only.

The Website local worker claims bounded leases, signs a loopback HTTP request and records completion only while its lease token remains current. The CFScord `POST /api/ecosystem/events/v1` receiver is disabled by default, rejects Production/Render and non-loopback configuration, bounds the request body, checks timestamp/request ID/HMAC and validates the expected product and event contract before applying the existing persistent inbox/version-fencing helper. Durable inbox/event IDs make retried delivery idempotent. Delivery is at-least-once; exactly-once delivery is not claimed.

Both services continue to make live authorization checks for private media. The event is a downstream revocation notice and projection/tombstone update; it is not the permission authority. The receiver currently applies only `media_share.revoked`; no other event family or reverse-direction producer is claimed as implemented.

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
| 1 | 100 | 5 | 3,715 ms | 3,804 / 3,804 ms | 27 events/s |
| 2 | 100 | 5 | 2,145 ms | 2,285 / 2,285 ms | 47 events/s |
| 4 | 100 | 5 | 1,649 ms | 1,687 / 1,687 ms | 61 events/s |

*With five samples, P95/P99 are the sample maximum and are coarse diagnostics, not service-level estimates. A separate batch of 1,000 events drained in 1,856 ms with four workers claiming work. These are local process-start/poll/delivery measurements, not production capacity claims.

The same run passed: isolated product databases; authenticated signed HTTP delivery; atomic Website state+outbox commit and rollback-on-event-insert-failure; persisted CFScord inbox effect; duplicate delivery without a repeated effect; stale pre-revocation event rejected by terminal version tombstone; existing lease recovery, retry/dead-letter and process-abort checks. No full media playback/Range-request revocation test, split-time backup reconciliation, account unlink/deletion flow, Linux SIGTERM run or all-event-family receiver was performed here.

## Local checks

* Website `npm run check`: exit 0. Existing opt-in PostgreSQL and Windows bash/Docker cases report their own skips; the separate cross-product PG18 harness above was run explicitly.
* Website producer/worker unit tests: 5/5.
* CFScord event-contract/outbox/receiver tests: 15/15.
* CFScord repository suite: 343/343.
* CFScord typecheck and Next.js 16.5.1 build: passed with a non-routable localhost dummy `DATABASE_URL` used only to satisfy local Prisma configuration.
* Remote CFScord Actions remains infrastructure-blocked/failed without downloadable job logs; local success does not replace remote CI.

Both PRs remain Drafts. No merge, production deployment, production migration, or product database access occurred.

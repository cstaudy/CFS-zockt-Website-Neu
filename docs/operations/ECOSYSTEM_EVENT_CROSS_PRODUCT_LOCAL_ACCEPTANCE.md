# Website → CFScord revocation event: local acceptance

Status: locally exercised against two separate disposable PostgreSQL 18 databases. This is not a production migration or release authorization.

## Vertical path implemented

The Website producer handles `media_share.revoked`, account-link generation events, and terminal `listening_project.deleted` v1. Share status/version/revocation time, review-projection deletion, audit row and minimal outbox envelope use the same caller-owned Website transaction. Link revocation also revokes grants for the link and writes one `account.link.unlinked` event per revoked generation in that transaction. New link generations emit `account.link.version_changed` after the active link row is created, using the same transaction. Project deletion checks owner and expected version, revokes active shares, and inserts share-revocation plus terminal project-deletion outbox rows in the same transaction as the project deletion. Link/project event identifiers are opaque; raw account identifiers and private content are not sent. With the opt-in local outbox enabled, an insert error aborts the caller transaction.

The Website local worker claims bounded leases, signs a loopback HTTP request and records completion only while its lease token remains current. The CFScord `POST /api/ecosystem/events/v1` receiver is disabled by default, rejects Production/Render and non-loopback configuration, bounds the request body, checks timestamp/request ID/HMAC and validates the expected product and event contract before applying the existing persistent inbox/version-fencing helper. Durable inbox/event IDs make retried delivery idempotent. Delivery is at-least-once; exactly-once delivery is not claimed.

The CFScord receiver validates HMAC, producer, timestamp, nonce, request ID, recipient, bounded body and the versioned contract, then atomically writes the persistent inbox, object-version fence and local opaque link-generation state (`active`/`unlinked`). A terminal unlinked generation cannot be reactivated by a delayed event. A later account relink uses a distinct opaque generation ID. `media_share.revoked` has a terminal inbox/version tombstone. Both products continue synchronous Website authorization checks for private media; events never grant access or replace the permission authority. A separate process-environment control, `CFS_ECOSYSTEM_RESTORE_SAFE_MODE=true`, now causes Website cross-product media authorization and the CFScord event receiver to fail closed without relying on restored database content. It is an opt-in safety gate, not a reconciliation engine or production setting.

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
| 1 | 100 | 5 | 3,896 ms | 4,224 / 4,224 ms | 26 events/s |
| 2 | 100 | 5 | 3,110 ms | 3,964 / 3,964 ms | 32 events/s |
| 4 | 100 | 5 | 2,333 ms | 2,909 / 2,909 ms | 43 events/s |

*With five samples, P95/P99 are the sample maximum and are coarse diagnostics, not service-level estimates. A separate batch of 1,000 events drained in 2,552 ms with four workers claiming work. These are local process-start/poll/delivery measurements, not production capacity claims.

The latest run on 2026-12-31 passed on PostgreSQL 18 with separate disposable Website and CFScord databases and real worker processes. Five 100-event runs per 1/2/4 worker setting had medians 3,896 / 3,110 / 2,333 ms (sample-max P95/P99 4,224 / 3,964 / 2,909 ms); 1,000 events with four workers took 2,552 ms. The same run passed authenticated signed HTTP delivery; atomic Website share, link, and project state+outbox commit; rollback on outbox insertion failure; CFScord link, share, and terminal project tombstone application; duplicate delivery without a repeated effect; stale pre-revocation/pre-unlink events rejected by version fences; lease recovery, retry/dead-letter and process-abort checks. Project deletion locally revoked active grants and delivered share-revocation plus a terminal project version 5; CFScord persisted the terminal object-version fence so an older event cannot resurrect it. The CFScord effect is a tombstone fence, not a replicated project store. Delivery remains at-least-once and requires receiver idempotency. It does not prove a full interactive account relink, deletion of all project-associated reviews/comments, split-time backup reconciliation, account deletion, Linux SIGTERM or every event family.

## Local checks

* Website `npm run check`: exit 0. Existing opt-in PostgreSQL and Windows bash/Docker cases report their own skips; the separate cross-product PG18 harness above was run explicitly.
* Website producer/worker and restore-safe-mode unit tests: 9/9.
* CFScord event-contract/outbox/receiver tests: 17/17 after adding the project-deletion receiver case.
* CFScord repository suite: 343/343.
* CFScord typecheck and Next.js 16.5.1 build: passed with a non-routable localhost dummy `DATABASE_URL` used only to satisfy local Prisma configuration.
* Remote CFScord Actions remains infrastructure-blocked/failed without downloadable job logs; local success does not replace remote CI.

## Auftrag 10 — project deletion vertical slice (2026-12-31)

`deleteMusicFeedbackProjectInTransaction` performs the owner/version check, revokes active grants and emits terminal `listening_project.deleted` in the same Website transaction. The local PG18 cross-product harness exercised both real producer rows and signed receiver effects using two separate test databases. Draft-only Website outbox SQL now permits that event. Audio assets are intentionally retained; the current local flow does not claim complete review/comment cleanup or a product-wide account-deletion state machine. See the run values above; no production SQL manifest was changed.

Both PRs remain Drafts. No merge, production deployment, production migration, or product database access occurred.

## Auftrag 11 — local Website account-deletion slice (2026-12-31)

`CFS_ACCOUNT_DELETION_PG18_ACCEPTANCE=yes node scripts/test-account-deletion-workflow-pg18.mjs` started a new temporary PostgreSQL 18.6 cluster on loopback and tested the real Website workflow against a minimal isolated schema. It passed: duplicate requests returned one job; sessions were removed at request time; the same Website access predicate denied pending accounts; link and affected grant state changed to revoked in the workflow transaction; minimal start/link/share events were persisted; ordinary accounts stopped at `retention_review_required`; the explicitly enabled `@example.invalid` account was deleted and the job reached `completed`; start version 1 and terminal completed version 3 were recorded. The runner stopped and removed its own temporary cluster. No production service, database, or migration manifest was touched.

This does not prove split-time backup restoration, real media file cleanup, a killed-process resume, an end-to-end CFScord account-delete workflow, or legal retention/anonymization decisions. Those remain open.

## Auftrag 11 — separate-time product dump/restore rehearsal (2026-12-31)

The opt-in PostgreSQL-18.6 runner creates separate disposable `cfs_delete_website_source` and `cfs_delete_cfscord_source` databases, captures custom-format `pg_dump` files before and after a link revocation, then `pg_restore`s four snapshots into new databases. In the Website-old/CFScord-new direction, a newer CFScord `unlinked` object-version fence was compared to the restored Website active link while `CFS_ECOSYSTEM_RESTORE_SAFE_MODE=true`: the media gate denied before reconciliation, the local helper revoked the restored Website link/grant and removed its review projection, and it did not clear safe mode. In the reverse Website-new/CFScord-old direction, the newer Website snapshot remained revoked despite the old CFScord active fence; no active Website grant was recreated.

The test uses the real Website reconciliation helper, real PostgreSQL custom dumps and restores, and two product-separated test databases. For this isolated test only, the fence rows were read directly from the separate CFScord test database. A production-safe authenticated read-only reconciliation export, full product migrations, media bytes, real app processes, and operator approval to clear safe mode are not implemented or claimed. The helper is local-only, requires safe mode, fails closed for absent/mismatched fences, and never clears the gate.

## Auftrag 9 follow-up — current CI and Guide restore regression (2026-12-31)

* Website Actions run `52947319079` failed in `scripts/test-mobile-guide-overlap.mjs` at the navigation-persistence assertion: after a saved minimized Guide state was restored on `/pages/account.html`, the test did not observe `#cfsGuidePanel.is-minimized` before its 15-second deadline. This is a UI state-restoration race/regression, not the earlier Guide geometry timeout.
* The initialization path was changed so `setOpen` accepts the persisted minimized state and restores open/minimized preferences together instead of first resetting the minimized state and applying it in a second call. The actual browser regression passed locally for 37 cases, including the navigation/minimize/reopen path. A fresh Website `npm run check` then exited 0; its explicit PostgreSQL opt-in and Bash/Docker-only skips remain skips, not passes. Remote CI for the follow-up commit is not yet confirmed.
* Current CFScord Actions jobs for run `52947320200` are both reported failed, but the GitHub job-step API returned empty steps and downloading either job log returned `BlobNotFound`. The cause therefore remains unknown; no code or billing workaround is justified by the available diagnostics. The latest local CFScord checks remain separate evidence.
* No merge, deployment, production migration, production service/database access, or paid-resource change occurred. All three PRs remain Drafts.

## Auftrag 9 follow-up — durable share lifecycle projection

`createMusicShare` now writes the grant and a minimal `media_share.created` outbox row with the same transaction client. CFScord's signed event receiver persists this as a versioned local status projection; `media_share.revoked`/`expired` status is terminal at the inbox object-version layer. The projection is only for local state/UI invalidation and never grants media access. Website authorization remains synchronous and fail-closed. Unit checks currently pass 17/17 on this worktree; the paired CFScord contract/receiver checks pass 13/13. The separate PG18 end-to-end rerun is still in progress at the time of this note, so this entry does not claim that result.

## Auftrag 9 — paired PostgreSQL 18 result (2027-01-02)

The paired local run `node scripts/test-music-world-outbox-pg18.mjs` completed successfully against a disposable PostgreSQL 18.6 cluster, with separate Website and CFScord databases and a real signed loopback HTTP receiver. It passed Website share creation plus outbox in one transaction, revocation plus outbox atomicity, rollback on injected outbox failure, receiver persistence, duplicate delivery idempotency, stale active-event rejection after terminal revocation, existing link/unlink and project-delete cases, worker retries/dead-letter, stale lease acknowledgement rejection, process kill after receiver effect before ack (two deliveries, one receiver effect), and synthetic outbox dump/restore with lease recovery.

Measured local worker drains include process startup and the worker poll interval; five 100-event runs per worker count, loopback receiver delay configured by the test. Results: one worker median 4,027 ms / nearest-rank P95 and P99 4,263 ms (about 25 events/s); two workers 2,530 / 2,861 / 2,861 ms (40/s); four workers 3,512 / 3,983 / 3,983 ms (28/s). Four workers drained a separate 1,000-event batch in 4,278 ms and all four claimed work. These small local samples are diagnostics, not capacity guarantees; observed four-worker throughput was not monotonic. Delivery is at-least-once and relies on receiver idempotency; exactly-once delivery is not claimed. PostgreSQL 18.6 is the tested minor version.

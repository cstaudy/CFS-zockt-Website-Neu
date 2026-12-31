# CFS Ecosystem release-readiness draft

**Scope:** local development evidence only. No production authorization. Website PR #203, CFScord PR #4, and CFS-AI PR #19 remain Drafts.

| Area | Current evidence | State / remaining gate |
|---|---|---|
| Account linking and explicit media grants | Local isolated Website + CFScord browser acceptance on separate disposable PostgreSQL 18 databases; signed requests, PKCE/link consent, replay denial, range reads and revocation | Locally exercised; repeat after the new moderation/community changes. |
| Review integrity | Database unique key per grant/reviewer, category checks, strict request allowlist, optimistic version and tombstone | Moderated-review no-resurrection regression is in the refreshed synthetic acceptance. |
| Reporting and moderation | Draft-only SQL tables, rate-bounded report API, operator role checks, decision audit and hide/restore synchronization | Local acceptance required; schema remains outside all product migration manifests. |
| CFS AI feedback | Deterministic analysis, visible-only filtering, source/basis digest, low-sample warning, no audio inference or generative model | Unit tests run; local synthetic scaling measurement is being recorded. |
| Knowledge service | Local-only loopback, product-scoped authentication, versioned requests, replay checks, approved-source pinning | Local test suite; external model APIs and imported private feedback are excluded. |
| PostgreSQL / migrations | Additive Website and CFScord SQL drafts are separately applied to disposable PG18 databases | No production migration. Need DBA review, permission plan, backup/restore and rollback rehearsal before any later request. |
| Resilience | Bounded request timeout and outbox exponential backoff; hidden/expired/revoked items fail closed | Process restarts, storage interruption, database outage and partial-transaction recovery are not yet all exercised end to end. |
| Monitoring | Existing local operator status; new health work must report unknown/not-configured rather than fabricate cross-service values | Cross-product latency/error/rejection metrics and a protected operator diagnostic remain incomplete. |
| CI | Website main check, s3mock, loopback and Gitleaks were green at PR #203 base. CFScord Actions jobs were blocked before runner allocation by account spending/payment policy. CFS-AI local suite ran with explicit Compute checkouts. | New commits need CI. Do not retry billing-blocked jobs or alter the limit. |
| Backup/restore | Current task uses only disposable local databases | No new production backup claim in this task; later release needs current encrypted backup plus verified isolated restore. |
| Rollback | No product deployment occurred | Later release needs a tested application rollback compatible with any approved schema change. |

## Proposed later deployment order (not executed)

1. Approve both SQL drafts as separately numbered migrations and grant a least-privilege migration role.
2. Verify encrypted backup and isolated restore; rehearse forward and rollback behavior.
3. Deploy Website API/schema first while old readers remain compatible.
4. Deploy CFScord schema/API and then the operator UI; verify signed link, review sync, outbox, report and authorization states.
5. Enable only the intended local/product feature flag after health checks; keep uploads/registration/payment gates unchanged.
6. Observe idempotent review sync, denied access, error rates and pending outbox before considering any production request.

## Hard release criteria

* All three PRs remain Draft until their own complete CI is green; no merge or deployment in this work.
* CFScord CI must be allowed to start under existing billing policy; this report cannot substitute local checks for that blocked remote CI.
* The five-account PG18 synthetic flow, moderation decisions, account export/deletion and recovery cases must pass on disposable databases.
* Production migration manifests must not contain these SQL drafts until separately reviewed and approved.
* No secret, session token, private audio path or reviewer identity in logs, exported artifacts or PR text.
* Legal/privacy text must be separately reviewed; this engineering report does not assert legal compliance.

## Auftrag 5 update — local outbox and worker (draft, no release)

The CFScord branch now contains an initial local-only durable review outbox. Review state and the `music_review.changed` event are written in one transaction. Workers claim with expiring leases and `SKIP LOCKED`, deliver outside the claim transaction, use bounded exponential retries with jitter, dead-letter after bounded attempts, and support step-up-protected manual retry with append-only audit. The worker refuses Render and is disabled unless explicit local runtime, media and worker flags are set. Website grant checks remain synchronous/fail-closed.

| Area | Current status | Release gate |
|---|---|---|
| Review outbox | Implemented for review changes only; 6 focused unit tests and five-account PG18/browser acceptance pass | Add explicit revoke/link/delete event contracts; separate true multi-worker/crash integration remains open |
| Local worker | Implemented, opt-in and Render-blocked; build/typecheck pass | Start the long-running worker under disposable PG and measure real processing/heartbeat; verify SIGTERM recovery and hung-task handling |
| Health | Real queue counts and worker heartbeat when draft schema exists | Add bounded history/latency instrumentation; do not infer unavailable storage state |
| Data lifecycle | Existing draft describes review/media deletion; no automatic retention active | Decide retention and audit pseudonymization with legal/privacy owner; test account deletion propagation |
| Outage matrix | Some prior negative access/replay cases exist | Complete service/database/storage interruption, out-of-order delivery, duplicate delivery, restore and parallel-worker matrix |
| Performance | Existing in-process deterministic analysis benchmark only | Measure DB, serialization, API/network, media ranges and worker throughput on disposable local services |
| Own model research | No production generative model claimed | Reproducible bounded training experiment and retained-set evaluation remain open |
| Remote CI | CFScord workflow blocked before runner allocation by GitHub spending/payment gate | Re-run only after the external gate clears; no billing change or workaround |

No deployment, migration, merge, or production setting change was performed for this update. All three PRs remain Draft.

## Verification update — 2026-12-31

* The opt-in `scripts/test-cfscord-identity-pg18.mjs` run passed after aligning the Website CFS-AI client with the current `cfs-music-feedback-deterministic-v2` response contract. It applied draft SQL twice in separate disposable Website/CFScord PostgreSQL 18 databases, then passed the five-synthetic-account ecosystem browser flow and the authenticated Website browser matrix/persistent session flow. The runner stopped and removed only its own disposable cluster.
* The broader Website `npm run check` exited 0. It explicitly skipped (rather than passed) the normal non-opt-in identity database case and the Bash/Docker backup-refusal case unavailable on this Windows host; the dedicated PG18 opt-in run above covers the ecosystem identity/browser path, not the Bash-only refusal case.
* CFScord local checks: 343 unit tests passed, TypeScript check passed, and Next.js production build passed. CFS AI: 144 tests passed with 0 skips when supplied paths to existing local Compute checkouts. These local runs do not substitute for remote CI.
* Current changes remain uncommitted at the moment of this documentation edit. CFScord GitHub Actions remains blocked before job start by the account spending/payment policy; no billing setting was changed. Do not mark the three PRs release-ready until current GitHub CI and the remaining privacy/retention and operational resilience gates are reviewed.

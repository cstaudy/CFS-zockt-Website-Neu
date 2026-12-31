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
| Resilience | Bounded request timeout and outbox exponential backoff; hidden/expired/revoked items fail closed. Local PG18 process harness passed 2 workers/100 events and 4 workers/1,000 events, lease takeover/fencing, abrupt process death after receiver effect, lease recovery, duplicate delivery and dead-letter on 503. | Full service/database/storage outage matrix, backup/restore reconciliation, lease renewal and Linux SIGTERM run remain open. |
| Monitoring | Existing local operator status; new health work must report unknown/not-configured rather than fabricate cross-service values | Cross-product latency/error/rejection metrics and a protected operator diagnostic remain incomplete. |
| CI | Website main check, s3mock, loopback and Gitleaks were green at PR #203 base. CFScord local suite 343/343, outbox focused tests 6/6, local PG18 multiworker process harness, typecheck and Next build passed. CFS-AI local suite 149/149 with 0 skips using existing pinned Compute checkouts. | CFScord GitHub run 52889642885 has failed jobs but no step records/logs (logs endpoint returned missing blob); exact immediate cause is unavailable. New commits still need remote CI. Do not retry a billing-blocked job or alter the limit. |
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
| Review outbox | Implemented for review changes only; 6 focused unit tests, five-account PG18/browser acceptance and PG18 multiworker process harness pass | Add explicit revoke/link/delete event contracts |
| Local worker | Implemented, opt-in and Render-blocked; typecheck/build pass. Real worker process ran with 2 workers/100 and 4 workers/1,000; local drain times were 899 ms and 2,629 ms | Linux SIGTERM, lease renewal, and hung-task behavior remain unverified |
| Health | Real queue counts and worker heartbeat when draft schema exists | Add bounded history/latency instrumentation; do not infer unavailable storage state |
| Data lifecycle | Existing draft describes review/media deletion; no automatic retention active | Decide retention and audit pseudonymization with legal/privacy owner; test account deletion propagation |
| Outage matrix | Duplicate delivery after a killed worker, expired lease re-claim, stale-owner ACK rejection, graceful local stdin stop, and 503 dead-letter were exercised against PostgreSQL 18 | Website/CFScord/CFS-AI/worker/database/storage outages, backup/restore, delayed/out-of-order and partial cross-service recovery remain open |
| Performance | Existing in-process deterministic analysis benchmark only | Measure DB, serialization, API/network, media ranges and worker throughput on disposable local services |
| Own model research | CFS-AI now has bounded deterministic affine parameters/forward/MSE gradients, finite-difference gradient checks, a synthetic regression loss decrease and checksummed parameter round-trip; no model inference claimed | Compose multiple trainable layers, optimizer state/training loop, tokenizer/embeddings, sequence architecture and held-out generalization are still open |
| Remote CI | CFScord workflow blocked before runner allocation by GitHub spending/payment gate | Re-run only after the external gate clears; no billing change or workaround |

No deployment, migration, merge, or production setting change was performed for this update. All three PRs remain Draft.

## Verification update — 2026-12-31

* The opt-in `scripts/test-cfscord-identity-pg18.mjs` run passed after aligning the Website CFS-AI client with the current `cfs-music-feedback-deterministic-v2` response contract. It applied draft SQL twice in separate disposable Website/CFScord PostgreSQL 18 databases, then passed the five-synthetic-account ecosystem browser flow and the authenticated Website browser matrix/persistent session flow. The runner stopped and removed only its own disposable cluster.
* The broader Website `npm run check` exited 0. It explicitly skipped (rather than passed) the normal non-opt-in identity database case and the Bash/Docker backup-refusal case unavailable on this Windows host; the dedicated PG18 opt-in run above covers the ecosystem identity/browser path, not the Bash-only refusal case.
* CFScord local checks: 343 unit tests passed, TypeScript check passed, and Next.js production build passed. CFS AI: 144 tests passed with 0 skips when supplied paths to existing local Compute checkouts. These local runs do not substitute for remote CI.
* At the time of this earlier Auftrag-5 note, the changes had not yet been committed. CFScord GitHub Actions remains blocked before a recorded job step; no billing setting was changed. Do not mark the three PRs release-ready until current GitHub CI and the remaining privacy/retention and operational resilience gates are reviewed.

## Auftrag 6 update — actual multiworker and trainable primitive evidence (2026-12-31)

* CFScord's opt-in Windows PG18 harness applies the unregistered Music World draft SQL to its own disposable cluster, uses a signed loopback receiver with timestamp/nonce/signature checks, and launches the actual worker entry point as independent Node processes. Observed in the latest run: 2 workers/100 events, 767 ms; 4 workers/1,000 events, 1,856 ms. All seeded events were acknowledged and distinct workers claimed work. These are one local sample only.
* Forced process termination after the receiver applied an event but before returning HTTP caused the recovered worker to deliver the event again after lease expiry. The test receiver keyed the effect idempotently: two attempts, one effect. An expired owner could not ACK even before another claim; the next owner reclaimed and completed the event. Completion and retry predicates require owner match and `lease_until > now()`. One 503 recovered on retry; a separate 503 with max attempts set to one dead-lettered. A stale review version was superseded and only the current version delivered. An interrupted DB session rolled back both uncommitted review and outbox rows. Graceful local stdin shutdown wrote stopping/stopped heartbeats. Delivery is at-least-once, not exactly-once. A custom PostgreSQL dump restored synthetic CFScord draft state to a separate disposable database with delivered/dead-letter counts matching; the active-at-backup lease was reclaimed after expiry. This did not test Website, Media Storage, split-time product restores or reconciliation. Lease extension, Linux signal handling, end-to-end privileged retry, out-of-order domain contracts, and the rest of the outage matrix remain unverified.
* Local CFScord: 343/343 tests, 6/6 focused outbox tests, typecheck, Next build and the PG18 process harness passed. CFS-AI: 149 tests passed with 0 skips after mapping its r71 pinned-source test variable to the existing r76 checkout (whose tracked simulator blobs match that pin); r67, r76, r78 and trusted r78 checkout paths were provided explicitly. The initial mistaken r71→r78 mapping was caught by blob-hash checks and was not counted as a pass.
* A first CFS-AI numerical foundation is implemented in the existing package: bounded dense affine parameters, deterministic seeded initialization, forward evaluation, MSE weight/bias gradients, gradient step and checksummed parameter checkpoint bytes. Five tests verify finite-difference gradients, parameter updates/loss reduction on synthetic `y=2x+1`, deterministic initialization, bounds and restore integrity. This does not establish a language model, tokenizer, general autograd, generative inference or production capability.
* No production service/database changed. All PRs remain Drafts. GitHub CFScord run 52889642885 had failed jobs but no steps/log artifacts; immediate runner failure cause cannot be established from available run data. Remote CI is still a release gate.

## Auftrag 7 update — contract/inbox draft and multilayer CFS-AI research (2026-12-31)

* CFScord added a v1 identifier-only event-contract registry and a local PostgreSQL inbox helper plus an unregistered draft schema. The helper requires an explicit expected recipient, stores event ID/idempotency key and envelope digest, serializes per aggregate, fences object versions and terminal tombstones, and invokes a recipient-local effect inside the same transaction. The producer must authenticate before calling it; it has no HTTP route and does not add durable producers beyond the existing review outbox. PG18 synthetic tests exercised duplicate concurrency, replays, stale/terminal events and rollback of inbox plus effect.
* Latest reproducible local worker comparison ran five 100-event batches per setting on Windows/PostgreSQL 18.6 with a fixed 40 ms loopback receiver delay. Median/P95/P99 drain ms: 1 worker 3603/3734/3734; 2 workers 2104/2116/2116; 4 workers 1572/1591/1591. Five-sample P95/P99 are sample maxima and these include process startup/polling. Separate 4-worker/1,000-event run: 2094 ms. These measurements do not predict production capacity.
* CFS AI now has a bounded multilayer dense stack composed directly from the prior affine primitive, explicit backpropagation, linear/tanh/ReLU/sigmoid/softmax, MSE/softmax-cross-entropy, and checksummed network/training checkpoints for full-batch SGD. Synthetic XOR training MSE: 0.25073187034200733 → 0.0011185369593097172 in 6,000 steps; four interpolated held-out points MSE 0.0036668546676130566 and four expected classes. Gradients for hidden/output layers were checked against finite differences at absolute tolerance 2e-7. The latest Compute-backed local suite passed 156 tests with no skips. This remains a research component, not a language model or production inference.
* Website CI on documentation commit `0e1e52257eb72570c08f56e9981333f1e8b7a6a9` completed successfully (run 52895790757); Secret scan and media storage integration also passed. CFScord run 52895788145 failed with no step details or logs, so its immediate cause is unknown. No CFS-AI Actions run was returned for `d8301ca654e272e68c4230cc491bbc90895eeef7`.
* Remaining gates: authenticated product receiver routes, durable producers for new events, comprehensive outage/reconciliation across separate product databases and storage, full account deletion policy and legal review, service API performance/health instrumentation, and remote CI where available. All PRs remain Drafts; no merge, deployment, production migration, or production service/database access occurred.

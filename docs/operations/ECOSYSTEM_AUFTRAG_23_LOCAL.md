# Ecosystem Auftrag 23 — Website Share-Lifecycle Ergänzung

Stand: 2027-01-02. Draft-only change; no production DB, manifest, or service was touched.

## Changes

* The owner may change only `expires_at` through a same-origin, CSRF-protected `PATCH /api/creator/music-feedback/shares/:uuid` route. The request must include the expected share version. Expiry must be in the future and at most 365 days out, or `null` for an indefinite grant.
* `changeMusicShareInTransaction` applies an optimistic version compare-and-swap, verifies owner and active/unexpired grant state, and writes the new version, audit entry, and `media_share.changed` outbox event using the same transaction client.
* `expireMusicSharesInBatch` is a local-only opt-in batch operation. It uses database time and `FOR UPDATE SKIP LOCKED`, changes due active grants to terminal `expired`, removes their review projection, and writes audit and `media_share.expired` in the same transaction. The schema uses `revoked_at` as the non-active terminal timestamp for both revoked and expired states; this is a schema convention, not a claim that the owner manually revoked an expired grant.
* The local worker is opt-in and limited to 50 shares per pass with a 30-second polling interval. The Production path remains disabled by explicit local-runtime and non-Render guards. It is not in the application startup or a production manifest.
* Synchronous media authorization remains authoritative and rejects inactive or database-expired grants. Event delivery is for downstream projection and cleanup only; delayed delivery cannot re-authorize a grant.

## Verification

* `node --check server.js`, `node --check src/ecosystem-media.js`, `node --check scripts/music-share-expiry-worker.mjs`: passed.
* `node --test scripts/ecosystem-events.test.mjs`: 19/19 passed, no skips.
* `npm run check`: exit 0 on this source state. Its existing opt-in PostgreSQL identity test was skipped without the explicit isolated-database flag, and its Bash/Docker PG18 refusal check was skipped because Bash is unavailable on this Windows host. Those skips are not passes; separate PG18 worker/share evidence is from the CFScord test-owned harness.
* The real separate-database PG18 cross-product harness ran from CFScord with this Website checkout, and passed create/change/expiry/revoke, stale-version rejection, event-insert rollback and persisted recipient projection checks. See CFScord `docs/operations/AUFTRAG_23_ACCEPTANCE.md` for measured worker runs.

## Limits

The expiry worker was not separately launched as a long-running process in this turn; its batch function was exercised by the PG18 harness. End-to-end authenticated browser testing of the PATCH route, owner-vs-non-owner HTTP access matrix, and a production migration remain unperformed. The draft SQL remains outside the production manifest.

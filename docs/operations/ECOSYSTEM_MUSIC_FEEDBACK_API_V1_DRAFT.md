# Music Feedback local API and schema draft

Status: implemented and locally accepted only. SQL remains an unregistered draft; Production and Render are disabled.

## Runtime gate and authentication

The routes under `/api/creator/music-feedback/projects` are available only when `CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED=local`, `NODE_ENV` is not `production`, `RENDER` is absent, and both the request host and socket peer are loopback. The normal Website account session is required. Write requests require an allowed same-origin `Origin`. The existing global API rate limit applies. The route returns 404 if the local-only gate is closed.

## Account project contract

- `GET /api/creator/music-feedback/projects` returns up to 100 owner-scoped project summaries and title/note counts.
- `POST /api/creator/music-feedback/projects` creates a project. Body: `{ name, expected_version: null, tracks: [{ asset_id }], notes: [{ id?, asset_id, time_ms, category?, body }] }`.
- `GET /api/creator/music-feedback/projects/{id}` returns the project, ordered tracks and time-marked notes. Audio metadata is joined from the account-owned `creator_assets` row. No storage path or signed token is returned by this endpoint.
- `PUT /api/creator/music-feedback/projects/{id}` replaces the ordered track and note sets transactionally and requires the current `expected_version`. Stale parallel writes return HTTP 409 `MUSIC_PROJECT_VERSION_CONFLICT`.
- `DELETE /api/creator/music-feedback/projects/{id}` requires `{ expected_version }`; it deletes only that account's project and dependent feedback rows. The creator asset remains in the media library.

Track references are limited to at most 10 unique audio assets owned by the authenticated Website account. Notes are limited to 500, 1000 characters each, and 24 hours of timeline range. Server-side normalization rejects additional fields, foreign assets, invalid categories, invalid timestamps, and cross-project references. Updates lock the project row and owner assets in one database transaction.

The existing audio-library endpoint provides the user's own audio asset list. Playback uses the existing authenticated media delivery path. Uploads call the existing creator-assets route, which keeps its current signature checks, quotas, storage lifecycle and `mediaUploadsEnabled` gate. There is no new upload bypass or public URL.

## Local draft schema

`ECOSYSTEM_MUSIC_FEEDBACK_DRAFT.sql` defines account-owned projects, ordered audio references and timestamped notes. Composite owner/project/track foreign keys constrain the graph; audio-asset deletion is restricted while a project references the asset. Account deletion cascades project/track/note metadata. This SQL is directly applied only by the explicit disposable PG18 acceptance runner. It is not in `migrations.js`, the registered ledger, or any persistent database.

## Explicit product media grants (local only)

The Website remains the owner of assets, projects, grant state, link versions and owner-facing review projections. CFScord has its own user/review database and never connects to the Website database. A product identity link is necessary but does not grant access: the Website owner must create a separate grant for one project or audio asset and a particular active CFScord account link. Grants may have an expiry and can be revoked. Revoking the account link invalidates all grants tied to that link version and removes the Website review projection.

The Website's local-only routes live under `/api/ecosystem/media/v1/`: identity link/revoke, library lookup, review projection sync and authenticated stream. Requests are HMAC-authenticated with product, timestamp, nonce, method, exact path, range and canonical body digest. The Website accepts only fresh requests and records nonce hashes for replay rejection. Media is returned through a private, no-store route; no public URL or durable download capability is issued. Each range request rechecks the grant, active link, expiry and asset ownership. Range size is bounded. An authorization-service failure denies access.

CFScord Music World provides authenticated library/playback, review create/edit/delete, one review per user/share, categories with integer scores 1–5, and time-marked comments. Writes use same-origin Origin validation, account identity from the CFScord session, and optimistic version checks. CFScord owns source reviews. A small versioned Website projection lets the Website owner view authorized reviews; only the current review version is synced through an outbox and stale/equivocal versions are rejected. Revoking the grant removes the projection. The CFS AI endpoint receives only the owner's already-authorized visible review set and returns deterministic aggregates, not generative or audio-analysis claims.

## Local acceptance and boundaries

The explicit Windows PostgreSQL-18 opt-in runner created separate disposable Website and CFScord databases and a temporary asset root. Three synthetic accounts covered the owner, recipient/reviewer and unshared account. The browser flow passed the existing identity consent, cancellation, session/link revocation and cross-account checks plus asset upload, project persistence/reopen, explicit expiring grant, private-range playback (206), unshared direct request denial, review create/edit/delete, parallel stale-write rejection, Website review sync, deterministic analysis and grant revocation. The runner stopped and removed only its disposable PostgreSQL cluster after the run. No persistent database or Production service was used.

This remains local-only. The SQL files are not registered in `migrations.js`, no Production migration/deployment/merge occurred, and all three ecosystem PRs remain Draft. Previously issued bytes cannot be recalled after delivery. No private review text or music is sent into the shared CFS Knowledge index.

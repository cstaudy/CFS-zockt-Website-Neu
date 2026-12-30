# Music Feedback local API and schema draft

Status: local development only. No migration-manifest registration, Production enablement, or CFScord media share is included.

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

## Not included yet

Cross-product sharing requires an explicit grant/revoke table and a versioned product-authenticated media endpoint with active identity-link checks, short-lived one-use capabilities and bounded range delivery. It is not implemented here. A Website account link to CFScord does not grant CFScord access. CFScord Music World, community ratings and review aggregation remain open. No private feedback enters the shared CFS Knowledge index.

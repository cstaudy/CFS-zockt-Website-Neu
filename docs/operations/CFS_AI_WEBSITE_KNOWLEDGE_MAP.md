# CFS AI Website Knowledge Map

## Purpose and source revisions

This map defines where the CFS Guide gets website and technical facts. It is an index, not a second FAQ catalog or a copy of server behavior.

- Audited website baseline: `cstaudy/CFS-zockt-Website-Neu` `main` at `1419719f1b6812a2add5f267b179d5a24cf43237`.
- CFS Guide implementation being continued: `research/cfs-ai-website-intelligence`, based on the existing command/knowledge branch at `43324078db420d8faf5b547ad065066e9bbe8924`.
- Website PR #196 (creator navigation) and PR #197 (CFS AI website intelligence) are open. Open PR changes are not described as merged behavior. PRs #168, #189, #194 and #195 also remain separate review work.

## One source for each kind of knowledge

| Kind | Canonical source | CFS AI use |
| --- | --- | --- |
| User help and page destinations | `assets/js/cfs-guide-knowledge.js` | One deterministic local catalog. Each entry has a unique ID, unique normalized search keys, a local source page and allowlisted actions. |
| Supported text commands | `assets/js/cfs-ai-command-engine.js` | Fixed navigation, public status and music actions only. No shell, SQL, arbitrary URL or generated-code execution. |
| Detailed page help | `assets/js/cfs-help-v6.js` | Reused by the catalog when a matching help topic is already loaded; not copied into another FAQ list. |
| HTTP routes, methods and top-level access checks | `server.js` | Source for whether an endpoint exists and whether it is public, account-bound or admin-only. The Guide does not mirror these route implementations. |
| Feature validation and data projections | `src/*.js`, matching `scripts/test-*.mjs` | Source for exact validation, publication, upload, provider and read-only behavior. Knowledge answers stay high level and link to the owning page. |
| Database shape and rollout | `migrations/`, `CFS_MASTERPLAN.md`, release/operation docs | Used to distinguish implemented, draft, disabled and unverified functionality. No migration is applied by the Guide. |

## Page coverage

All 51 HTML files under `pages/` were inventoried. The Guide uses its local knowledge catalog for feature help and the command catalog for direct navigation; it does not duplicate each page's full copy.

| Area | Audited pages |
| --- | --- |
| Public products and catalog | `games.html`, `design-vorschau.html`, `original-design.html`, `shop.html`, `shop-product.html`, `merch.html`, `plans.html`, `roadmap.html` |
| Account, setup and legal | `login.html`, `verify-email.html`, `forgot-password.html`, `reset-password.html`, `account.html`, `setup.html`, `settings.html`, `security.html`, `datenschutz.html`, `nutzungsbedingungen.html`, `impressum.html` |
| Creator workspace and tools | `dashboard.html`, `creator-suite.html`, `widget-studio.html`, `scene-studio.html`, `universal-builder.html`, `stream-maker.html`, `editor.html`, `cut-studio.html`, `audio-studio.html`, `music-player.html`, `stream-studio.html`, `cfson-lab.html` |
| Providers, devices and output | `integrations.html`, `tiktok.html`, `playstation.html`, `launcher.html`, `launcher-connect.html`, `launcher-download.html`, `launcher-provider-connect.html`, `obs-setup.html` |
| Admin, support and operations | `admin.html`, `admin-creators.html`, `cfs-ai.html`, `support.html`, `technical-status.html`, `system-check.html`, `website-abnahme.html`, `beta-acceptance.html`, `beta-feedback.html`, `branding-test.html`, `error.html`, `not-found.html` |

The file list is complete for the audited `pages/` directory. A page may be private, experimental, a fallback, or a status/error surface; its existence alone does not mean a user feature is generally available.

## Technical facts and access boundaries

- `GET /api/public/status` returns a limited online/degraded summary. It does not expose database connection strings or internal errors. `/api/health` and `/api/ready` serve different operational checks; the Guide uses only the public status route.
- Public live, community, games, PlayStation, published widget, published scene and signed Stream Maker outputs use separate projections. Public visibility is intentional only for the selected published output; the Guide does not reveal private account IDs or raw project records.
- `/api/account/*` and `/api/creator/*` operations remain session/account-bound. Provider connections and creator status belong to the signed-in creator and are not fetched by the public Guide.
- `/api/admin/*` routes remain admin-authorized. The Guide may link to an admin page, but it does not read support reports, creator lists, financial values, audit rows or other admin-only data.
- Widget drafts and published snapshots are distinct. Public OBS widget output is allowlisted; anyone holding a published output identifier can see that selected projection. Never put secrets in published content.
- Current creator-media upload routes cover owner-authenticated video/clip workflows, not general music uploads. The local music player accepts files selected in the browser and stores optional playlists in that browser only.
- `/api/plans/catalog` currently reports no configured paid product catalog; the admin checkout-readiness route reports paid checkout disabled. The Merch page is marked planned. A catalog, preview or provider configuration is not proof of a completed sale or live payment.
- Authentication, CSRF/origin validation, request-size limits, owner checks, publication rules, provider verification and release gates stay in their existing server modules and tests. The Guide does not recreate or bypass those checks.

## Coverage and known gaps

The single 49-entry catalog covers account security and recovery, dashboard/setup, creator tools, widget and scene workflows, OBS, design catalog/import, Cut, Audio and local music, games, Twitch/TikTok/PlayStation, launcher, public technical status, readiness, security boundaries, shop/legal pages, support and admin boundaries.

The audited website does not currently expose standalone Creator Planner, Content Center or Analytics pages. Push-to-talk/voice control, admin ticket analysis through the Guide, shared licensed music storage and general audio upload are not implemented in the reviewed branch. These are recorded as unavailable or open; the Guide must not imply they exist.

## No-duplicate checks

`scripts/test-cfs-ai-command-engine.mjs` verifies unique catalog IDs, unique normalized search keys, existing source pages, valid action routes and working fragments. The active Guide and fallback import the same catalog with the same cache version. A new FAQ or API registry must extend these canonical sources rather than introduce another list.

# CFS AI Website Intelligence — Phase 1 inventory

## Checked-out revisions

- Website `origin/main`: `1419719f1b6812a2add5f267b179d5a24cf43237`.
- Existing CFS AI feature work: `codex/cfs-ai-website-intelligence` at `43324078db420d8faf5b547ad065066e9bbe8924`, five commits after the Website main baseline.
- This worktree branch: `research/cfs-ai-website-intelligence`, based on that five-commit feature branch so the existing command parser and Guide catalog are retained.
- The user's other local checkout contained staged/untracked website changes and was 109 commits behind `origin/main`; it was left unchanged.

## Existing implementation and boundaries

- The active website shell loads the consolidated CFS Guide from `assets/js/cfs-ui-v18.js`; `cfs-guide-v5.js` is the fallback. Both use the deterministic command engine and one shared 49-entry local knowledge catalog.
- Existing commands allowlist website routes and public status. The Guide does not fetch admin support data. The Admin CFS AI page is a distinct, protected proposal/chat surface.
- Audio Studio already has a browser-local sample editor and a preset endpoint. It does not have a general music player. The existing creator-media API only accepts owner-authenticated video/clip folders; no audio upload is enabled.
- No shared licensed track library or music source exists in the checkout. The player therefore accepts only files selected by the user in the browser. Files are not sent to server APIs; playlists are opt-in local IndexedDB data with per-playlist limits.
- Personal, billing and admin data continue to use existing authenticated website views and APIs. The new Guide bridge carries only allowlisted player commands across same-origin windows.

## PR and integration review

- Website PR #168 remains open Draft and requires confirmed storage before support success. This work does not change support submission or ticket APIs.
- Website PR #189 (PayPal 048), #194 (Website Studio 049) and #195 (design library) are open Drafts. Their migrations/assets are not included here.
- Website PR #196 is open for creator navigation; PR #197 is the open Draft for CFS AI website intelligence and the local player. Neither PR is treated as merged product behavior by the knowledge answers.
- Website `main` lacks `CFS_MASTERPLAN.md`; the current feature branch has a scoped masterplan supplement. This branch updates that supplement without adding or applying migrations 048/049.
- Older comparison ZIPs are absent from this checkout. Their contents were not ported; the existing handover comparison material was read as context.

## First implementation increment

- Added a standalone local music-player page and dedicated window so site navigation does not unload ongoing audio.
- Added local queue, pause/stop/resume, previous/next, volume, repeat, shuffle, and opt-in saved playlists.
- Added an allowlisted BroadcastChannel command bridge from the active/fallback Guide. It sends fixed action names and bounded volume values only.
- Added an Audio Studio link, shared guide knowledge update, command tests and local-player contract tests.
- No server routes, media upload policy, database migrations, OAuth, paid services or production flags changed.

## Verification state

- `npm ci`: 14 existing packages installed, no new dependency, 0 audit findings in this checkout.
- Command tests: 27 command inputs and 37 knowledge questions passed; catalog contains 49 entries with unique IDs and normalized aliases.
- Music-player static/bridge contract: passed.
- HTML integrity: 58 pages, 2,415 IDs and 92 local anchors passed.
- Local asset check: 52 pages, no missing local assets.
- Full `npm run check` completed on Windows after adding Git Bash to the test process PATH; its checks passed.
- A source-coverage map inventories all 51 HTML pages and the API/security source-of-truth modules. Three duplicated general aliases were consolidated into the existing Support entry.
- Actual browser/audio-device playback could not be captured because both available Windows Computer Use kernels failed during initialization (`failed to write kernel assets`, OS error 3). A short-lived local WAV test fixture was created outside the repository but not played or committed. Audio playback is therefore **not yet practically browser-verified**.

## Follow-up

1. Re-run the local-player browser test when Windows Computer Use is available; verify actual playback, playlist load/delete, Guide next/pause/volume actions, and mobile overflow.
2. Add a role/action inventory for all website data APIs before exposing any personalized status, support search or admin preparation through the Guide.
3. Decide whether an authorized shared music library is needed. This increment intentionally does not introduce server upload, shared account storage or licensed tracks.
4. Review the current CFS Guide and player against production CSP and accessibility in a real browser. No deploy or database action has been performed.

See [`CFS_AI_WEBSITE_KNOWLEDGE_MAP.md`](CFS_AI_WEBSITE_KNOWLEDGE_MAP.md) for the canonical-source and coverage map. It records gaps without copying the website's API implementation or maintaining a second FAQ list.

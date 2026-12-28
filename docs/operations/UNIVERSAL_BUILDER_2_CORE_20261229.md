# Universal Builder 2 core package

Date: 2026-12-29

## Implemented in this package

- A blank freeform canvas can be created, saved, reopened, and exported through the existing account-bound creator-project API.
- Text, rectangle, and ellipse layers can be added. Existing stage selection, drag, resize, group, lock, reorder, undo, and deletion controls are reused.
- Layer styling adds fill, border color/width, opacity, and rotation. The server validates bounds and color formats before saving.
- Canvas output supports the existing landscape, vertical, and square formats.
- The current account media library is shared with the builder. An uploaded image can be used as a canvas background or as a separate layer. Offline exports embed accessible local assets and use relative paths.
- Saved bundles remain account-bound and reusable. The maximum supported layers is 64; the 14 version-2 templates and legacy projects remain compatible.
- Existing CFS background variants remain unchanged; this package creates no new design assets.

## Verification

- `node --check` passed for the changed server and browser JavaScript files.
- `node scripts/test-creator-studios.mjs` passed, including empty-canvas validation, style bounds, local-background validation, and 64-layer capacity.
- `node scripts/test-r69-professional-templates.mjs` passed, including 14-template and legacy-project compatibility.
- `node scripts/test-cfs-design-library-assets.mjs` passed: all 496 background variants and 496 previews decoded in Chromium; checksums matched (48 MiB backgrounds total).
- `node scripts/test-cfs-design-library-browser.mjs` passed: mobile picker, variant preview, project application, reopen override, and reset.
- `node scripts/test-widget-element-validation.mjs` and `node scripts/test-scene-validation.mjs` passed.
- `git diff --check` passed.
- Dependencies were installed from `package-lock.json` with `npm ci --ignore-scripts`; no install scripts were run.

## Not claimed by this package

No authenticated live-browser session, real upload, cross-tool browser workflow, or rendered export was exercised in this worktree. No Production deployment, migration, provider authorization, or account data change occurred. The 12 new templates are a separate follow-up package.


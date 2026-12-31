# CFS Ecosystem data lifecycle draft

Status: engineering inventory and proposed controls. This is not a legal review or a claim of GDPR compliance. Retention periods below remain proposals until the operator and legal reviewer approve them.

| Product / owner | Data | Purpose and access | Storage | Deletion / revocation behavior |
|---|---|---|---|---|
| Website | Creator accounts, projects, audio assets, review-project notes, explicit share grants, account-link versions, review projections | Owner account access; a CFScord recipient sees only items covered by a current explicit grant and active link | Website PostgreSQL and configured private media storage | Owner can delete an unreferenced asset/project; active grants are revoked transactionally; link revocation revokes matching grants and removes their projections. Never infer a grant from a link alone. |
| CFScord | CFScord accounts/sessions, external identity mapping, submitted ratings/comments, report records, moderator decisions | User may edit/delete only their own visible review; reports and target content are visible only to operator roles with trust permissions | Separate CFScord PostgreSQL | Account/session revocation is product-local. Review deletion writes a versioned tombstone and syncs empty content. User deletion cascades user-authored reports/reviews; moderator audit actor IDs are pseudonymous strings with no FK so deletion is not blocked. |
| CFS AI | Reviewed public/product knowledge; deterministic analysis inputs and outputs | Knowledge service is local-only, authenticated, read-only and product-scoped. Feedback analysis receives only authorized visible review rows | Reviewed knowledge SQLite; analysis response is transient | Private feedback is not imported into general knowledge or used for training. Analysis has no persistent user-content cache in the current flow. |
| Cross-product link | Website subject, CFScord account ID, link version/status | Used only to verify product identity and grants | Website link table plus CFScord external identity mapping | Unlink/revoke invalidates authorization immediately; product accounts are not deleted together. |
| Moderation audit | Report/resource IDs, actor ID, status transitions, reason and timestamp | Operator-only | CFScord draft moderation audit table | Append-only draft trigger. Proposed retention is configurable and unapproved; avoid duplicating private audio or full content in audit. |

## Proposed retention, not approved policy

* Open reports: retain while investigated; closed report content: propose a short, operator-configurable period such as 180 days, subject to legal review.
* Audit metadata: propose 12 months, subject to legal review and a documented deletion exception process.
* Failed outbox rows: bounded retry/backoff; after a proposed 30-day terminal failure, retain only minimal status metadata until an operator resolves or removes it.
* Deleted review text: clear rating/comment payload immediately and retain only the minimal tombstone/version needed to prevent replay and stale resurrection.
* Expired grants: deny immediately by time predicate; cleanup is asynchronous and must not restore access after restart.

## Required lifecycle acceptance

The isolated PG18 flow covers asset/project ownership, explicit grant, foreign-account denial, review create/edit/delete, projection, analysis exclusion, share revocation and stale writes. Moderation report/hide/restore is now added to that synthetic flow. Dedicated tests for product-local account deletion, export, storage outage, process restart, and abandoned outbox cleanup remain release blockers until observed in the isolated environment.

No website or product has been legally declared compliant by this engineering note.

## Auftrag 11 — Website deletion workflow (local only, 2026-12-31)

`ACCOUNT_DELETION_LIFECYCLE_DRAFT.sql` remains outside the migration manifest. The local-only workflow requires both `CFS_ECOSYSTEM_RUNTIME=local` and `CFS_ACCOUNT_DELETION_ENABLED=local`, with production/Render explicitly rejected. A confirmed request is serialized per Website account, persisted once, immediately removes Website sessions and MFA challenges, and makes login/session and product-mediated authorization checks fail closed while any deletion job is not completed. Duplicate requests return the existing job.

The worker revokes all current Website↔CFScord links, recipient grants, and owner grants in a Website transaction; the existing minimal versioned link/share outbox events commit with those changes. The CFScord receiver stores the hashed deletion subject's object-version fence but does not delete the independent CFScord account. A synthetic account whose email ends in `@example.invalid` may reach the local purge path only with `CFS_ACCOUNT_DELETION_SYNTHETIC_PURGE=local`. Other accounts enter `retention_review_required`; no retention, audit-erasure, review-anonymization, report-evidence, or backup-expiry policy is guessed or automatically applied.

The disposable PG18 acceptance verified immediate session removal, the pending-account access predicate, duplicate request idempotency, link/share revocation, retention hold, synthetic account cascade, the `account.deletion.started` v1 event and terminal `account.deletion.completed` version fence. This is a Website product-local vertical slice, not a fully resumable CFScord deletion workflow or a complete legal erasure. Media-file cleanup is separately restartable via persisted opaque storage paths after account-row deletion; if the storage check fails, the job stays `cleanup_pending` and media is retained. The test did not simulate a process kill between cleanup attempts or verify real media bytes.

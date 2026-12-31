# Local website/CFScord restore reconciliation

Status: bounded local implementation; no complete live split-restore acceptance is claimed.

The website client batches up to 200 opaque account-link generation IDs and uses only CFScord's loopback HTTP v1 endpoint. Requests are signed with a Website Ed25519 private key; response signatures are checked with a separate CFScord public key. It checks request correlation, timestamps, contract version, response bounds, IDs, aggregate type, version and state. It has a 2-second default timeout, no redirects, no cookies, no cache, and no retries. A missing, invalid, stale, unavailable, or incomplete fence causes the website reconciliation helper to revoke active restored link grants and leave restore safe mode enabled. Existing safe-mode guards remain in force.

The opt-in CLI `scripts/reconcile-restored-ecosystem-links.mjs` requires local runtime and safe-mode flags, an explicit `CFS_ECOSYSTEM_RESTORE_RECONCILE_CONFIRM=local`, loopback PostgreSQL, and a loopback CFScord endpoint. It takes a PostgreSQL advisory transaction lock and wraps the reconciliation in one transaction. Output is aggregate-only. It never clears safe mode.

Example setup is intentionally omitted: operators must provide local-only connection values through their protected shell environment. Never point `DATABASE_URL` at Neon, Render, or any production database. The script refuses non-loopback database and endpoint hosts before making a connection.

Tests: `node --test scripts/test-restore-fence-client.mjs scripts/ecosystem-events.test.mjs`; CLI tests reject production markers, external DB hosts, external endpoints, missing confirmation and disabled safe mode before connecting. These checks do not substitute for running website and CFScord against distinct restored PostgreSQL 18 databases.

Known limitation: if CFScord returns a valid signed empty set, the website conservatively revokes all active restored links. This is safe but requires explicit reauthorization to restore a valid relationship. The HTTP fence currently covers account-link state only; it does not yet prove independent split-restore behavior for media shares, listening projects, review tombstones or account-deletion states.

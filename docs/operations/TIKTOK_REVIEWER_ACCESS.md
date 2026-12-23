# TikTok review access

The separate review route is available only to the configured owner or to one
explicitly configured, verified creator account. It is not a public registration
path. The reviewer session is limited to the TikTok review routes, account identity
and logout. Other API routes are denied. OAuth state remains bound to the session.

## Provisioning after separate production approval

1. Confirm TikTok's permitted sandbox reviewer authorization path. Sandbox target
   accounts must be added by their owner using TikTok's supported workflow.
2. Provision a distinct verified, non-admin CFS creator account through the approved
   account process. Do not share owner credentials or existing provider tokens.
3. Configure TIKTOK_REVIEWER_ACCOUNT_ID with that account ID and
   TIKTOK_REVIEWER_EXPIRES_AT with an ISO UTC timestamp no more than seven days
   ahead. Retain the separate existing TIKTOK_REVIEW_OWNER_ACCOUNT_ID.
4. Verify the review flow, denial of unrelated routes, and account separation.
   Real TikTok authorization must be performed by an eligible account holder.
5. Before removing the allowlist configuration, disable the dedicated account and
   revoke its sessions through the approved administrative procedure. Never remove
   the restriction while the account remains usable.

The automated PostgreSQL test uses a synthetic provider and a local HTTP server.
It does not establish a real TikTok authorization or approve production deployment.

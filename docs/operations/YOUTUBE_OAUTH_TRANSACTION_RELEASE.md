# Compatibility rollback for YouTube OAuth

This branch restores the previous cookie-based handler while retaining migration
044 in the manifest and database. It is a rollback option for application
availability. The original OAuth cookie problem may recur. Pending server-side
transactions expire naturally; existing connection records remain intact.

The browser retains only its normal authenticated CFS session. Each authorization
creates a random, short-lived server-side transaction. Its state and session
binding are hashed; the PKCE verifier is encrypted with the dedicated provider
key. The callback requires the same active account and session, checks expiry,
and atomically consumes the transaction before exchanging the code. Concurrent
callbacks cannot consume it twice. Existing YouTube connection rows are unchanged
until a successful exchange and projection transaction.

## Deployment

Register and apply additive migration 044 after 043 using the dedicated staging
role. Verify backup and restore, DDL and REFERENCES privileges, the exact
callback origin, the dedicated provider key and the normal session cookie.
An in-flight authorization started on the old version must be restarted.
After separate staging approval, test real first authorization and reauthorization,
reload, channel/video data and refresh. Synthetic provider tests do not establish
Google acceptance.

## Rollback

The previous application rejects a ledger containing unknown migration 044.
Do not blindly redeploy it after applying 044. Before rollout, retain a verified
staging backup and prepare a compatibility build that retains the 044 manifest
and schema while restoring the previous OAuth handler. Prefer that forward
rollback; it leaves existing connections and ledger entries intact. Pending
transactions expire after ten minutes. Restoring a pre-migration backup is a
separately approved last resort and can discard subsequent writes.

## Diagnostic exposure

The browser inventory unexpectedly displayed an OAuth callback URL and an
authorization-session URL in tool output. No values are reproduced here.
The observed callback failed before token exchange. Authorization codes are
short-lived and single-use; the previous flow also required the PKCE verifier
and client authentication. The available evidence does not establish misuse
or the full retention/access scope of the tool transcript. Restrict access to
that transcript and follow the operator's incident retention process. Application
request-error summaries strip query strings; external platform logs require
separate access review.

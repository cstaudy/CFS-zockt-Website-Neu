# PayPal sandbox lifecycle migration 048 — review handoff

## Current state

- The application code supports server-side order creation and capture, capture-ID and fee recording, PayPal-verified webhooks, event deduplication scoped by environment, sandbox-only elevated refunds, and a protected admin finance read view.
- Migration `048_paypal_sandbox_lifecycle.sql` is registered after migration 047. Registration only makes it part of the manual migration manifest; it has **not** been applied to any Production database. Production still requires the separate target, role, backup/restore, rollback and operator release checks documented below.
- Historical rows receive `environment = NULL`. They remain explicitly unclassified and cannot be captured/refunded by the new environment-bound routes. Do not silently label old rows Sandbox or Live.
- This change does not enable checkout or live payments. A real Sandbox run still needs verified sandbox credentials, `PAYPAL_MODE=sandbox`, `CFS_PAYPAL_SANDBOX_ACCEPTANCE=yes`, and `PAYPAL_SANDBOX_WEBHOOK_ID` for the same Sandbox app.

## Required access review before migration

The migration executor must own `commerce_orders` (PostgreSQL `ALTER TABLE` owner requirement) or receive narrowly granted ownership-equivalent authority for this table. It also needs `CREATE` in `public` to create the two new tables and indexes. Do not grant broad database administration.

After the migration, grant only the confirmed application runtime role:

```sql
GRANT SELECT, INSERT, UPDATE ON public.commerce_paypal_refunds TO <confirmed_runtime_role>;
GRANT SELECT, INSERT, UPDATE ON public.commerce_paypal_webhook_events TO <confirmed_runtime_role>;
```

The runtime service already requires its existing `SELECT`, `INSERT`, and `UPDATE` access on `commerce_orders`; confirm it rather than broadening privileges. No new serial sequence access is needed because these tables use UUID defaults. Finance reads are covered by `SELECT` on the two new tables and existing orders access.

## Rollback

Rollback is code-first and forward-compatible: redeploy the previous app commit while leaving the additive columns, tables, and data in place. Do not drop or truncate migration-048 objects during rollback. They do not remove or rename columns used by the prior application. Reversal of grants is a separate operator action after the old/new runtime role is confirmed.

## API behaviour

- Webhooks are limited to 1 MiB and checked by PayPal's `verify-webhook-signature` API. Sandbox and Live webhook IDs use separate environment variables.
- A repeated verified event is deduplicated by `(environment, event_id)`. Unmatched events remain visible for retry when PayPal redelivers them.
- Refund requests require the existing admin elevation and are restricted to `PAYPAL_MODE=sandbox`. An uncertain provider result keeps the original `PayPal-Request-Id`; operators must not create another refund request until that one is reconciled.
- The admin finance API labels environment, order status, gross amount, reported PayPal fee and completed refunds separately. It does not activate subscriptions or paid access.

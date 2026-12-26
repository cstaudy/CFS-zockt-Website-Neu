# Website Studio migration 049: isolated release evidence

Status: tested on an isolated local PostgreSQL 18.7 restore; not applied to Production.

## Checksums

The hashes below use the migration runner's LF-normalized SQL bytes. They are
for the exact current PR #189 PayPal draft at `c8ac9c058fcabc790c9909da90ed1960e3f63ad1`
and the migration file in this PR. Recompute the manifest if either file
changes.

| Item | SHA-256 |
|---|---|
| Migration 048 (current PR #189 draft) | `dc533eeca20780de8416751e375b6f1d20c3455ed64684251fb389f44c15e1f1` |
| Migration 049 | `156106a0e92f7d68ab94212aa26e2323c6459ad697d145f11ba4100b5fc28663` |
| Manifest with 049 registered (current branch; no 048 file registered) | `59e8ed75ff218353b36596046147e574295aa6b272411d5229d885fbf2c77740` (44 entries) |
| Projected manifest with 048 then 049 registered | `c9b1831c3239c07ba13aa2460b2644e4f710a68065ad7d5aff6cb09fe8bc1b10` (45 entries) |

## Restore and migration rehearsal

- Input: the current encrypted Production backup, verified locally by SHA-256 before restore.
- Backup SHA-256: `d6665e04cd544cff1e7e3014938b5fd2091df3ddab548b32ca2df5b3908e283e` (created 2026-12-26).
- Restored baseline: 53 public tables and 43 existing migration-ledger rows.
- Rehearsal copies: one copy for PayPal 048, one for Website Studio 049, and one for the combined 048 then 049 sequence.
- Both SQL files applied twice on their respective copies. Repeated application completed without changing the resulting schema.
- Before/after row counts for all 53 baseline tables matched, and the original migration ledger stayed at 43 rows.
- Migration 049 created eight tables, including the composite account/page foreign key and its account ownership constraints.
- All new objects were owned by the confirmed local rehearsal owner role. Existing `commerce_orders` ownership was preserved.
- Runtime grants were checked on the new tables only. Runtime had no `CREATE` privilege on `public`; Website Studio's audit sequence requires `USAGE, SELECT` in addition to table DML.
- Rollback 048, the guarded 049 rollback, and the combined rollback returned each rehearsal copy to the baseline table list, row counts, `commerce_orders` columns and constraints.
- Temporary migration-role `SET ROLE` membership was revoked. No direct schema `CREATE` or `REFERENCES` privilege remained for the migration role in the restored baseline.

These are local restore results only. They do not prove current Production grants or authorize a Production migration. Production execution still requires the separate approval and a current target-specific backup/restore check immediately before the maintenance window.

## Ordering and rollback

Migration 049 has no dependency on PayPal tables. If both are approved, the migration order is 048 followed by 049. The rollback is manual-only and first checks that all eight Website Studio tables are empty; it stops rather than deleting records. If any table contains data, take and validate a separate data backup and prepare a reviewed forward correction instead of running this rollback.

## Least-privilege grants to stage after approval

The migration owner runs the DDL through the reviewed temporary `SET ROLE` path. The application runtime role must receive only:

```sql
GRANT SELECT, INSERT, UPDATE ON public.commerce_paypal_refunds,
  public.commerce_paypal_webhook_events TO cfs_prod_runtime_20261222;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.website_studio_pages,
  public.website_studio_page_versions, public.website_studio_designs,
  public.website_studio_navigation, public.website_studio_templates,
  public.website_studio_components, public.website_studio_media,
  public.website_studio_audit TO cfs_prod_runtime_20261222;
GRANT USAGE, SELECT ON SEQUENCE public.website_studio_audit_id_seq
  TO cfs_prod_runtime_20261222;
```

No new `public` schema privileges are granted to the runtime role. The exact runtime grants must be checked against the service's live effective permissions before applying them; this rehearsal tested the proposed scope on local copies.

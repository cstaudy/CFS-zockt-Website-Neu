# Website Studio – gesammelte Schemafreigabe

## Gemeinsamer Entwurf

`docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql`

Der Gesamtentwurf bindet die drei Einzelentwürfe in der Reihenfolge Facebook, Creator Planner/Analytics/Preflight/Shop und Website Studio ein:

- `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` – SHA-256 `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623`
- `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` – SHA-256 `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45`
- `WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql` – SHA-256 `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA`
- Gesamtentwurf – SHA-256 `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D`

Der Gesamtentwurf ist additiv, nicht registriert und nicht angewendet. Er verwendet die vorhandenen `accounts`- und `gen_random_uuid()`-Grundlagen. Rückrollreihenfolge, Constraints, Indizes und Account-Isolation stehen in den Einzel-SQL-Dateien.

## Reihenfolge

Nach den bestehenden Migrationen 001–036: Facebook, Planner/Analytics/Preflight/Shop und danach Website Studio in einer Transaktion. `src/migrations.js` bleibt unverändert, bis die Freigabe vorliegt.

## Nachweise

Die statischen Bündel- und Sicherheitsverträge sind `npm.cmd run test:website3-schema-bundle` und `npm.cmd run test:website-studio`. Die echte isolierte PostgreSQL-Anwendung einschließlich Backup/Restore ist mit `scripts/test-pg18-windows.ps1` auszuführen; das Skript wendet den Gesamtentwurf jetzt ebenfalls an und nimmt Website-Studio-Tabellendigests in Dump/Restore auf. In der verwalteten Umgebung war der Windows-PG18-Init wegen Restricted Token blockiert. Keine Produktions- oder externe Staging-Datenbank wurde verwendet.


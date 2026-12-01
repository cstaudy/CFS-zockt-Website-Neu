# Website Studio – gesammelte Schemafreigabe

## Entwurf

`docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`

Der Entwurf ist additiv, nicht registriert und nicht angewendet. Er verwendet die vorhandenen `accounts`- und `gen_random_uuid()`-Grundlagen. Rückrollreihenfolge und Constraints stehen im SQL-Kopf.

## Reihenfolge

Nach den bestehenden Migrationen 001–036: Pages, Page Versions, Designs, Navigation, Media und Audit in einer Transaktion. `src/migrations.js` bleibt unverändert, bis die Freigabe vorliegt.

## Nachweise

Der statische Vertragstest ist `npm.cmd run test:website-studio`. Die echte isolierte PostgreSQL-Anwendung einschließlich Backup/Restore ist vor der Freigabe auszuführen; in der verwalteten Umgebung war der Windows-PG18-Init wegen Restricted Token blockiert. Keine Produktionsdatenbank wurde verwendet.

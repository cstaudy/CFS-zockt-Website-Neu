-- CFS Website 3 – gemeinsame additive Schemafreigabe.
-- Voraussetzungen: reguläre Migrationen 001–036 sind bereits in einer
-- separaten isolierten Testdatenbank angewendet. Dieser Entwurf ist kein
-- Migrationsledger-Eintrag und darf nicht gegen Produktion ausgeführt werden.
-- psql-Aufruf aus dem Repository: psql ... -f docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql
\set ON_ERROR_STOP on
begin;
\ir FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql
\ir CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql
\ir WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql
commit;
-- Rollback vor commit: rollback. Nach Freigabe nur über den geprüften
-- additiven Rückrollplan der drei Einzelentwürfe und mit Backup verwenden.

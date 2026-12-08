# Auftrag 14.16 â€“ gemeinsame Schemafreigabe

Stand: 02.12.2026 Â· Ausgangspunkt: `99070b83ab40250bfeceb2a7a04abb95163e9597`

## Freigabestatus

Der Gesamtentwurf ist vollstÃ¤ndig gebÃ¼ndelt, statisch geprÃ¼ft und nicht registriert. Es gibt keine Ã„nderung an `migrations/`, `src/migrations.js` oder `schema_migrations`. Migration 026 bleibt Produktionsfreigabeblocker.

AusfÃ¼hrungsreihenfolge nach einer ausdrÃ¼cklich freigegebenen isolierten PrÃ¼fung:

1. regulÃ¤re Migrationen 001â€“036 in einer separaten PostgreSQL-18.6-Testdatenbank;
2. `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`;
3. `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`;
4. `WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`;
5. Commit der Entwurfstransaktion; bei Fehlern vorher `ROLLBACK`.

Gesamtdatei: `docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql`

| Entwurf | Zweck | SHA-256 |
|---|---|---|
| `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` | Verbindungen, Profile, Posts, Insights | `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623` |
| `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` | Planner, Analytics, Preflight, Produktvisuals | `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45` |
| `WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql` | Seiten, Versionen, Design, Navigation, Vorlagen, Komponenten, Medien, Audit | `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA` |
| `WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql` | gebÃ¼ndelte Transaktion | `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D` |

## Tabellen, AbhÃ¤ngigkeiten und LÃ¶schregeln

- Facebook: `facebook_connections`, `facebook_profiles`, `facebook_posts`, `facebook_insights`; alle KontenbezÃ¼ge lÃ¶schen bei Account-LÃ¶schung per `CASCADE`.
- Planner/Analytics/Preflight: `creator_planner_items`, `creator_analytics_snapshots`, `creator_stream_preflight_runs`; Account-LÃ¶schung per `CASCADE`, optionale Projekt-/MedienbezÃ¼ge per `SET NULL`.
- Shop: `shop_product_visuals` hÃ¤ngt per `CASCADE` an `shop_products`; Produktbilder bleiben damit nicht als verwaiste Visualzeilen zurÃ¼ck.
- Website Studio: `website_studio_pages`, `website_studio_page_versions`, `website_studio_designs`, `website_studio_navigation`, `website_studio_templates`, `website_studio_components`, `website_studio_media`, `website_studio_audit`.
- Seiten, Versionen, Design, Navigation, Vorlagen, Komponenten und Medien werden beim LÃ¶schen des Accounts per `CASCADE` entfernt. AuditbezÃ¼ge und ErstellerbezÃ¼ge verwenden `SET NULL`, damit der PrÃ¼fpfad ohne personenbezogene FremdschlÃ¼sselreste erhalten bleiben kann.
- Versionen referenzieren `(page_id, account_id)` gemeinsam. Dadurch sind Cross-Account-Versionen und fremde Revisionen durch die Datenbank ausgeschlossen.

## Constraints und Indizes

GeprÃ¼ft sind Status-/Typ-Allowlisten, positive Revisionen und Sortierungen, JSON-Typen, nichtnegative Kennzahlen, leere Titel/Quellen, URL-/Pfadgrenzen, `external_action_performed = false`, eindeutige Account-/Slug-/Key-Kombinationen und `source_path`-Eindeutigkeit. Die vorgesehenen Indizes decken Ablauf-/Seitenabfragen, Account-Zeitreihen, Provider-/Statusfilter, Projekt-/MedienbezÃ¼ge und Produktvisualreihenfolge ab.

Die EntwÃ¼rfe enthalten bewusst keine `GRANT`, `REVOKE`, `DROP`, `TRUNCATE`- oder Ledger-Anweisung. Die Anwendung benÃ¶tigt die bereits vorhandenen Rechte der regulÃ¤ren Datenbankrolle; Betreiberrechte, Default-Privileges und Row-Level-Security sind vor einer spÃ¤teren Freigabe separat mit der normalen Benutzerrolle zu prÃ¼fen. Es gibt keine ACL- oder Sandbox-Umgehung.

## Nachweise und Blocker

- `npm.cmd run test:website3-schema-bundle`: bestanden; alle drei EntwÃ¼rfe und die Reihenfolge geprÃ¼ft, keine LedgerÃ¤nderung.
- `npm.cmd run test:website-studio-schema`: sicher Ã¼bersprungen, solange keine explizite lokale Test-`DATABASE_URL` gesetzt ist.
- `scripts/test-pg18-windows.ps1`: vorbereitet fÃ¼r PostgreSQL 18.6, Loopback, synthetische Konten, Gesamtentwurf, Dump/Restore, PrÃ¼fsummen, Schema- und Tabellendigest.
- Der Lauf vom 02.12.2026 wurde durch den Windows Restricted Token blockiert (`initdb`/`pg_ctl`, Win32 87/3). Das ist `BLOCKED` fÃ¼r diese Codex-Umgebung; ein normaler Benutzerlauf bleibt erforderlich.

Keine produktive, externe Staging- oder regulÃ¤re Datenbank wurde kontaktiert.


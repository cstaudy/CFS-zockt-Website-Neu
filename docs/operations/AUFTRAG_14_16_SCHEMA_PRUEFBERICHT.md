# Auftrag 14.16 – gemeinsame Schemafreigabe

Stand: 02.12.2026 · Ausgangspunkt: `99070b83ab40250bfeceb2a7a04abb95163e9597`

## Freigabestatus

Der Gesamtentwurf ist vollständig gebündelt, statisch geprüft und nicht registriert. Es gibt keine Änderung an `migrations/`, `src/migrations.js` oder `schema_migrations`. Migration 026 bleibt Produktionsfreigabeblocker.

Ausführungsreihenfolge nach einer ausdrücklich freigegebenen isolierten Prüfung:

1. reguläre Migrationen 001–036 in einer separaten PostgreSQL-18.6-Testdatenbank;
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
| `WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql` | gebündelte Transaktion | `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D` |

## Tabellen, Abhängigkeiten und Löschregeln

- Facebook: `facebook_connections`, `facebook_profiles`, `facebook_posts`, `facebook_insights`; alle Kontenbezüge löschen bei Account-Löschung per `CASCADE`.
- Planner/Analytics/Preflight: `creator_planner_items`, `creator_analytics_snapshots`, `creator_stream_preflight_runs`; Account-Löschung per `CASCADE`, optionale Projekt-/Medienbezüge per `SET NULL`.
- Shop: `shop_product_visuals` hängt per `CASCADE` an `shop_products`; Produktbilder bleiben damit nicht als verwaiste Visualzeilen zurück.
- Website Studio: `website_studio_pages`, `website_studio_page_versions`, `website_studio_designs`, `website_studio_navigation`, `website_studio_templates`, `website_studio_components`, `website_studio_media`, `website_studio_audit`.
- Seiten, Versionen, Design, Navigation, Vorlagen, Komponenten und Medien werden beim Löschen des Accounts per `CASCADE` entfernt. Auditbezüge und Erstellerbezüge verwenden `SET NULL`, damit der Prüfpfad ohne personenbezogene Fremdschlüsselreste erhalten bleiben kann.
- Versionen referenzieren `(page_id, account_id)` gemeinsam. Dadurch sind Cross-Account-Versionen und fremde Revisionen durch die Datenbank ausgeschlossen.

## Constraints und Indizes

Geprüft sind Status-/Typ-Allowlisten, positive Revisionen und Sortierungen, JSON-Typen, nichtnegative Kennzahlen, leere Titel/Quellen, URL-/Pfadgrenzen, `external_action_performed = false`, eindeutige Account-/Slug-/Key-Kombinationen und `source_path`-Eindeutigkeit. Die vorgesehenen Indizes decken Ablauf-/Seitenabfragen, Account-Zeitreihen, Provider-/Statusfilter, Projekt-/Medienbezüge und Produktvisualreihenfolge ab.

Die Entwürfe enthalten bewusst keine `GRANT`, `REVOKE`, `DROP`, `TRUNCATE`- oder Ledger-Anweisung. Die Anwendung benötigt die bereits vorhandenen Rechte der regulären Datenbankrolle; Betreiberrechte, Default-Privileges und Row-Level-Security sind vor einer späteren Freigabe separat mit der normalen Benutzerrolle zu prüfen. Es gibt keine ACL- oder Sandbox-Umgehung.

## Nachweise und Blocker

- `npm.cmd run test:website3-schema-bundle`: bestanden; alle drei Entwürfe und die Reihenfolge geprüft, keine Ledgeränderung.
- `npm.cmd run test:website-studio-schema`: sicher übersprungen, solange keine explizite lokale Test-`DATABASE_URL` gesetzt ist.
- `scripts/test-pg18-windows.ps1`: vorbereitet für PostgreSQL 18.6, Loopback, synthetische Konten, Gesamtentwurf, Dump/Restore, Prüfsummen, Schema- und Tabellendigest.
- Der Lauf vom 02.12.2026 wurde durch den Windows Restricted Token blockiert (`initdb`/`pg_ctl`, Win32 87/3). Das ist `BLOCKED` für diese Codex-Umgebung; ein normaler Benutzerlauf bleibt erforderlich.

Keine produktive, externe Staging- oder reguläre Datenbank wurde kontaktiert.


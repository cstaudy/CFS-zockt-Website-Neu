# Auftrag 14.16 â€“ vorbereitete regulÃ¤re Migrationen

Diese Nummerierung ist ausschlieÃŸlich ein Freigabeentwurf. Die Dateien sind noch nicht unter `migrations/` registriert, erzeugen keinen Ledger-Eintrag und werden nicht automatisch angewendet.

| Vorgesehene Nummer | Vorgesehener regulÃ¤rer Dateiname | Fachbereich | Quelle/PrÃ¼fsumme | Reihenfolge |
|---|---|---|---|---:|
| 037 | `037_facebook_read_model.sql` | Facebook Read-Model und accountgebundene Provider-Erweiterungen | `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` Â· `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623` | 1 |
| 038 | `038_creator_planner_analytics_preflight_shop.sql` | Creator Planner, Analytics Center, Stream-Preflight und Shop-Visuals | `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` Â· `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45` | 2 |
| 039 | `039_website_studio.sql` | Website Studio Seiten, Fassungen, Design, Navigation, Vorlagen, Komponenten, Medien und Audit | `WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql` Â· `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA` | 3 |

Der gemeinsame PrÃ¼fentwurf bleibt als Transaktionsvorschau mit der PrÃ¼fsumme `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D` erhalten. Die drei EinzelentwÃ¼rfe und der Gesamtentwurf wurden in der isolierten PostgreSQL-18.6-Abnahme erfolgreich geprÃ¼ft.

## Freigabesperren

Vor einer dauerhaften lokalen Anwendung mÃ¼ssen der konkrete Loopback-Host, Port, Datenbankname, aktuelle Ledgerstand, ein verifiziertes Backup und die persÃ¶nliche Zustimmung protokolliert werden. Migration 026 bleibt Produktionsfreigabeblocker. Keine bestehende Migration und kein Ledger-Eintrag darf verÃ¤ndert werden.

Die dauerhafte Vorbereitung im Control Center ist deshalb ein read-only Preflight. Sie zeigt die vorgesehenen Nummern und PrÃ¼fsummen, prÃ¼ft die lokale ZielidentitÃ¤t, zÃ¤hlt das Repository-Migrationsmanifest und nimmt optional nur den Hash eines ausdrÃ¼cklich gesetzten lokalen Backups auf. Sie fÃ¼hrt keine SQL-Datei aus.

Der maschinenlesbare Detailnachweis liegt in `docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json`. `scripts/test-prepared-migrations.mjs` prÃ¼ft daraus Reihenfolge, QuellprÃ¼fsummen, Tabellen, Constraints, Indizes, FremdschlÃ¼ssel-Ziele, `ON DELETE`-Regeln, fehlende BerechtigungsÃ¤nderungen, fehlende DML-Schreiboperationen und die weiterhin fehlende Registrierung unter `migrations/037.sql` bis `migrations/039.sql`. Der Test ist read-only und Ã¤ndert weder Ledger noch Datenbank.


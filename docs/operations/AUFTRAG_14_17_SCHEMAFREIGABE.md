# Auftrag 14.17 â€“ Schemafreigabe

Die regulÃ¤ren Migrationen 001â€“036 und ihre Ledger bleiben unverÃ¤ndert. Migration 026 bleibt Produktionsfreigabeblocker.

## Unregistrierte additive EntwÃ¼rfe

| Vorgesehene Migration | Entwurf | SHA-256 | Status |
|---|---|---|---|
| 037 | `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` | `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623` | unregistriert |
| 038 | `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` | `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45` | unregistriert |
| 039 | `WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql` | `D86EB2FC29989BBAD8B0F7135A1D70B47600C83688D070EB733DB31CA16D29EA` | unregistriert |
| Gesamtentwurf | `WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql` | `AAAAB817AB54A530C4E6F9F2E14DCE7570C4119E4EBDC03603347DFEE9A8D24D` | Vorschau/isolierter Test |

Die EntwÃ¼rfe bleiben additive-only. Der zentrale Preflight zeigt Reihenfolge, Hashes, ZielidentitÃ¤t, Backupstatus und vorhandenen Ledgerstand, erzeugt aber keinen Ledger-Eintrag.

## Anwendungssperre

Eine spÃ¤tere Anwendung benÃ¶tigt die ausdrÃ¼ckliche persÃ¶nliche Freigabe der genau geprÃ¼ften Dateien, eine verifizierte Loopback-Zieldatenbank, ein Backup, einen erfolgreichen Restore-Test, eine geplante Ã„nderungsanzeige und eine abschlieÃŸende BestÃ¤tigung. Es werden keine SQL-Dateien manuell kopiert oder ausgefÃ¼hrt.

## Aktueller Zielabgleich

- Lokale Zielquelle: `127.0.0.1:64549/postgres`, PostgreSQL 18.6, Ledger `001â€“036` vorhanden.
- Neon-Produktionsbranch `br-patient-wind-baf5d6mx` verwendet die Datenbank `cfs_zockt_render_import`; read-only besteht dort kein `public.schema_migrations`-Ledger.
- Deshalb bleiben 037â€“039 unregistrierte EntwÃ¼rfe und Migration 026 Produktionsfreigabeblocker. Der fehlende Neon-Ledgerstand darf nicht durch eine Baseline oder eine fingierte Registrierung geheilt werden.


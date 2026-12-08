# Auftrag 14.14 - Schema-Pruefbericht

## Umfang

Die beiden freigabepflichtigen Entwuerfe wurden in einer separaten, nur fuer diesen Lauf erzeugten PostgreSQL-18.6-Datenbank geprueft:

- `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`
- `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`

Die regulare Datenbank und `migrations/` blieben unveraendert. Die Testdatenbank wurde nach dem Lauf entfernt.

## Identitaet der Entwuerfe

Die im Test verwendeten Dateien wurden nicht veraendert:

| Datei | SHA-256 |
|---|---|
| `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql` | `633705021B1A9A8E736063BA97313AB73345A6D547095B9F2C8F5C9B6B3AE623` |
| `docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql` | `6D7EB1FF031A84FA866D2039A733DA53AE2DCBB8137A050FEBAC0E5DE63E3A45` |

## Tabellen, Abhaengigkeiten und Reihenfolge

Der vorhandene Migrations-Runner wendet 001 bis 036 in aufsteigender Reihenfolge an. Die Entwuerfe werden erst danach und weiterhin nur isoliert ausgefuehrt.

- `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`: `facebook_connections`, `facebook_profiles`, `facebook_posts`, `facebook_insights`; ergaenzt `creator_public_visibility.facebook_enabled` und erweitert den Provider-Constraint von `provider_sync_states`. Abhaengig von Accounts, Provider-Sync und Public-Visibility.
- `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`: `creator_planner_items`, `creator_analytics_snapshots`, `creator_stream_preflight_runs`, `shop_product_visuals`. Abhaengig von `accounts`, `creator_projects`, `user_media` und `shop_products`.
- Gemeinsame Testreihenfolge: Migrationen 001-036, Facebook-Entwurf, Planner-/Analytics-/Preflight-/Shop-Entwurf, synthetische Inserts, Cascade-Loeschung, anschliessend Entfernung der Testdatenbank.
- Rueckrollreihenfolge der neuen Tabellen: `shop_product_visuals`, `creator_stream_preflight_runs`, `creator_analytics_snapshots`, `creator_planner_items`; Facebook-Tabellen danach. Die bestehenden Migrationen werden nicht rueckgerollt.

Die acht geprueften Tabellen und die sechs zentralen Indexgruppen sind im isolierten Test nachgewiesen. Die Foreign Keys referenzieren Accounts mit `ON DELETE CASCADE`; Planner-Projekt/Medien sowie Shop-Visuals verhalten sich gemaess Entwurf mit `SET NULL` beziehungsweise `CASCADE`.

## Durchgefuehrte Pruefung

1. Migrationen 001 bis 036 in der Reihenfolge des vorhandenen Migration-Runners angewendet.
2. Beide Entwuerfe anschliessend erfolgreich ausgefuehrt.
3. Facebook-Verbindung, Profil, Posts und Insights sowie Planner, Analytics, Preflight und Shop-Visuals als Tabellen gefunden.
4. Die sechs zentralen Indexgruppen fuer Ablauf, Posts, Planner, Analytics, Preflight und Shop gefunden.
5. Der Provider-Constraint akzeptiert Facebook zusaetzlich zu den bestehenden Providern.
6. Synthetisches Konto mit Facebook-Profil, Planner-Eintrag und Preflight-Lauf angelegt.
7. Konto geloescht und Cascade-Loeschung in allen neuen Tabellen bestaetigt.

## Ergebnis

PASS. Die Entwuerfe sind syntaktisch und abhaengigkeitsseitig mit dem Stand 001-036 kompatibel. Sie bleiben trotzdem Entwuerfe: Es wurde keine Datei in `migrations/` registriert, kein Produktionsledger veraendert und keine produktive Datenbank angesprochen.

## Freigabepunkte vor spaeterer Registrierung

- SQL-Review und ausdrueckliche Freigabe durch den Auftraggeber.
- Backup-/Restore-Abnahme im vorgesehenen Staging.
- Festlegung der Migrationsnummern und des Rollback-Verfahrens.
- Separate Browserabnahme mit authentifiziertem Testkonto.

Der Testlauf ist reproduzierbar mit:

`npm run test:auftrag-14-14-schema`

Der Befehl erwartet nur eine lokale `DATABASE_URL` zur isolierten PG18-Instanz und entfernt seine Testdatenbank am Ende selbst.

## Backup/Restore

Der vorhandene PG18-Windows-Akzeptanztest prueft Dump-Pruefsumme, Tamper-Erkennung, sauberen Restore, Schema-Katalog und synthetische Tabellendigests. Der Lauf wurde in dieser Umgebung versucht, konnte aber wegen der verwalteten Sandbox nicht starten: `initdb.exe`/`pg_ctl.exe` scheitern beim Erzeugen des Windows-Restricted-Tokens. Das ist ein Ausfuehrungsumgebungs-Blocker; es wurden keine Schutzpruefungen abgeschaltet und kein alternativer Weg zur Sandbox-Umgehung verwendet. Der statische Backup-/Restore-Vertrag und der Workflow-Vertrag sind in der Regression PASS. Eine erneute Windows-Abnahme ist auf einem regulären lokalen Windows-Lauf ohne diese Sandbox-Beschraenkung erforderlich.

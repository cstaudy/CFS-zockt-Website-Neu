# Auftrag 14.14 - Schema-Pruefbericht

## Umfang

Die beiden freigabepflichtigen Entwuerfe wurden in einer separaten, nur fuer diesen Lauf erzeugten PostgreSQL-18.6-Datenbank geprueft:

- `FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`
- `CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`

Die regulare Datenbank und `migrations/` blieben unveraendert. Die Testdatenbank wurde nach dem Lauf entfernt.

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

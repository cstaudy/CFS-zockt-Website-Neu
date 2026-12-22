# Datenbank-Migrationen

Die Migrationen sind für PostgreSQL bei Render vorgesehen.

`001_initial.sql` aktiviert `pgcrypto` selbst:

```sql
create extension if not exists pgcrypto;
```

`npm start` führt bei gesetzter `DATABASE_URL` ausstehende Migrationen automatisch aus. Eine Datenbanksperre verhindert parallele Läufe; `schema_migrations` speichert Name und SHA-256-Prüfsumme. Bereits ausgeführte Dateien werden übersprungen. Eine nachträglich geänderte SQL-Datei stoppt den Start, statt unbemerkt erneut ausgeführt zu werden.

Bei einer bestehenden Datenbank ohne `schema_migrations` darf `npm run migrate:baseline` einmalig verwendet werden. Der Befehl benötigt die ausdrückliche Freigabe `CONFIRM_MIGRATION_BASELINE=yes`. Er führt alle Migrationen zunächst in einer Transaktion aus, vergleicht Tabellen, Spalten, Constraints, Indizes und Erweiterungen davor und danach und rollt den Test vollständig zurück. Nur wenn keine Migration das Schema verändern würde, werden die SHA-256-Prüfsummen registriert. Migrationen mit datenverändernden SQL-Befehlen werden grundsätzlich abgewiesen.

Auf Render kann der einmalige Baseline-Lauf beim Start mit `MIGRATION_BASELINE_ON_START=yes` und `CONFIRM_MIGRATION_BASELINE=yes` aktiviert werden. Ein identischer, bereits registrierter Stand wird sicher übersprungen; abweichende Prüfsummen stoppen den Start. Nach erfolgreicher Übernahme beide Variablen wieder entfernen, damit normale Migrationen über `npm start` laufen.

Vor diesem einmaligen Produktionsschritt weiterhin einen Datenbankexport anlegen. Die Zugangsdaten gehören ausschließlich in Render unter Environment Variables und niemals in GitHub.

## Aktuelle Sicherheitsmigrationen

`026_password_recovery_rate_limit.sql` ergänzt eine persistente, gehashte
Account-/IP-Begrenzung für Recovery-Anfragen. Der Anwendungscode verwendet
deterministische Advisory-Locks und rollt Versuch und Token zurück, wenn
Resend die Zustellung ablehnt.

`027_launcher_job_claims.sql` bindet einen Launcher-Export an die UUID des
Geräts, das ihn tatsächlich geclaimt hat. Ein anderes aktives Gerät desselben
Kontos kann den Job dadurch nicht mehr abschließen.

Die Migrationen `028` bis `035` sind neue, additive CFS-Zockt-Bausteine:
Provider-Sync-Metadaten, Twitch-EventSub-Deduplizierung, PlayStation-Identität
und optionale Metriken, explizite öffentliche Sichtbarkeit, Beta-Kohorten und
ein technischer Nicht-Billing-Katalog, die accountgebundene YouTube-
Kanalprojektion sowie ein ausdrücklich opt-in geschalteter Twitch-EventSub-
Empfang mit befristeter Chat-Leseprojektion. Sie erzeugen keine Zahlungen und
keine automatische
Veröffentlichung. Migration 026 bleibt ein separater Release-Blocker; alle
neuen Dateien benötigen vor einem Zielsystem-Lauf den isolierten PostgreSQL-18-
Restore-/Checksum-Nachweis und eine Betreiberfreigabe.

`037_resumable_upload_sessions.sql` fügt die kontoisolierten Resume-Upload-
Sessions und ihre unveränderlichen Upload-Parts additiv hinzu. Es enthält nur
DDL; die Application-API antwortet bis zur Ausführung dieser Migration mit
`UPLOAD_SESSION_SCHEMA_REQUIRED`, statt fehlende Tabellen offenzulegen. Der
isolierte PG18-Test prüft Neuaufbau, Upgrade aus Ledger 001–036, Wiederholung,
Kontentrennung und Session-Lebenszyklus. Das Registrieren im Laufzeitmanifest
heißt nicht, dass die Migration auf einem entfernten oder produktiven Ziel
freigegeben ist; `npm start` würde sie beim nächsten Start mit passendem Ledger
automatisch anwenden.
## Medienobjektjournal

`042_upload_object_lifecycle.sql` registriert ein dauerhaftes, kontogebundenes
Objektjournal fuer Medien- und Asset-Uploads. Der Runner nimmt 038-040 sowie
041 weiterhin nicht auf. Migration 042 ist additiv und bewahrt vorhandene
Medien. Bei fehlendem oder geaendertem Ledger wird der normale
Pruefsummen- und Transaktionsschutz des Runners angewendet. Das Registrieren
im Manifest ist keine Freigabe zur Anwendung auf Production oder Neon; bis zu
einer separaten Betreiberfreigabe ausschliesslich auf isolierten Wegwerf-
Datenbanken testen.


## Beta-Test-Sessions (Migration 043)

`043_beta_test_sessions.sql` aktiviert ausschließlich das zuvor unter `docs/operations/BETA_TEST_SESSIONS_MIGRATION_040_DRAFT.sql` geprüfte Beta-Sitzungsschema. Es hängt von `031_beta_cohorts.sql` sowie den bestehenden Konten ab und ergänzt Sitzungen, Prüfschritte, Indizes und die Prüfung aktiver Kohortenmitgliedschaft additiv. Konto-Löschung entfernt die eigenen Sitzungsdaten; Kohortenlöschung bleibt solange gesperrt, wie Nachweise existieren. Der Entwurf 040 bleibt unverändert und unregistriert; die Entwürfe 038, 039, 040 und 041 werden dadurch nicht aktiviert. Die Migration darf erst nach Prüfung der konkreten Datenbankrolle und separater Freigabe auf einem dauerhaften Ziel angewendet werden.

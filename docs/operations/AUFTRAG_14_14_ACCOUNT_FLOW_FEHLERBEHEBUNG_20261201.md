# Auftrag 14.14 - Account-Flow-Fehlerbehebung

## Ergebnis

Der grosse synthetische Account-/Creator-Flow-Harness ist nach einer testseitigen Korrektur PASS. Die Anwendung musste dafuer nicht abgeschwaecht werden: Readiness-, Session- und Sicherheitspruefungen blieben aktiv.

## Tatsächliche 503-Ursache

Der Harness startete `scripts/start.js` ohne `SESSION_SECRET`. Der Stream-Maker verweigert daraufhin seine geschuetzten Endpunkte korrekt mit `503 STREAM_MAKER_SECRET_NOT_CONFIGURED`. Der Harness erwartete an dieser Stelle faelschlich einen normalen Validierungsfehler `400` fuer einen ungueltigen Payload. Die Laufzeitmeldung war damit ein fehlendes Test-Secret in der Testumgebung, kein Datenbank- oder Migrationsfehler.

Die Korrektur setzt ausschliesslich fuer den Harness ein synthetisches, nicht produktives Fallback-Secret, falls kein Test-Secret vererbt wurde. Es wird nicht ausgegeben, nicht gespeichert und nicht in Produktionskonfigurationen verwendet.

## Zweite Harness-Korrektur

Die Medien-API paginiert korrekt mit maximal 100 Eintraegen pro Seite. Der alte Test verglich bei 499/500 synthetischen Medienobjekten nur die erste Seite und meldete dadurch `50 !== 499`. Der Harness zaehlt jetzt die Seiten bis `has_more=false` innerhalb eines begrenzten Fensters. Die API-Implementierung wurde dafuer nicht umgangen.

## Nachweis

Ausgefuehrt mit synthetischen Accounts und der isolierten lokalen PostgreSQL-18.6-Instanz:

- Registrierung, Duplikat-Ablehnung, Passwortpruefung, Session-Isolation, Creator-CRUD, Szenen-/Widget-Eigentum, Abmeldung und Admin-Ablehnung: PASS.
- Medienquoten und paginierte Creator-Medien: PASS.
- MFA-/TOTP-, Recovery-Code-, Login-Throttle-, E-Mail-Verifizierungs- und Passwort-Recovery-Vertraege: PASS.
- Vollständige Projektregression `npm.cmd run check`: PASS.
- Keine echten E-Mails, Provider-Autorisierungen, Veröffentlichungen oder OBS-Schreibaktionen.

## Account-Funktionsstatus

Registrierung, Anmeldung, E-Mail-Verifizierung, Passwort-Recovery, MFA/TOTP, Recovery-Codes, Sitzungen, Profileinstellungen, Rollen-/Berechtigungsprüfungen, Creator Dashboard, Account-Isolation und Abmeldung sind lokal synthetisch geprüft. Passkeys/WebAuthn sind in dieser Installation bewusst nicht aktiviert. Der GET-Status meldet `available:false`; schreibende Passkey-Endpunkte bleiben mit einem ehrlichen `503 PASSKEYS_NOT_CONFIGURED` fail-closed. Es wurde keine Passkey-Bereitschaft vorgetäuscht.

## Verbleibende externe/Umgebungsabhängigkeit

Der echte PG18-Windows-Dump/Restore-Lauf ist in der verwalteten Sandbox durch das fehlende Windows-Restricted-Token blockiert. Der vorhandene statische Backup-/Restore-Vertrag ist PASS. Migration 026 bleibt Produktionsfreigabeblocker; die beiden neuen SQL-Dateien bleiben unregistrierte Entwuerfe.

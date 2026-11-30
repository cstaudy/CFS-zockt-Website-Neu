# Auftrag 14.2 – PostgreSQL-18-Integration und technische Endabnahme

Stand: 30.11.2026 · Branch `security/staging-neon-tls-20261125` · lokaler
HEAD `99d1431` · nur lokale, synthetische Abnahme

## Sicherheitsrahmen

Die Abnahme lief ausschließlich gegen eine eigene, kurzlebige PostgreSQL-
18.6-Instanz unter Windows. Verwendet wurden eine eigene temporäre
Dateninstanz, ein eigener Testbenutzer, eine synthetische Datenbank und ein
zufälliger Loopback-Port. Die Instanz lauschte nachweislich nur auf
`127.0.0.1` und wurde im `finally`-Block beendet und entfernt.

Die vorhandenen Windows-Dienste `postgresql-x64-18` auf Port 5432 und
`postgresql-x64-19` auf Port 5433 wurden nur inventarisiert. Sie binden beide
an alle Interfaces und wurden deshalb nicht verwendet, nicht verbunden und
nicht verändert. Es wurden keine produktiven oder Staging-Datenbanken,
Secrets, Konten oder Migrationen verändert.

## Tatsächliche Ergebnisse

| Bereich | Ergebnis | Nachweis |
|---|---|---|
| PostgreSQL | PASS – 18.6, Loopback-only, eigene temporäre Dateninstanz | `scripts/test-pg18-windows.ps1` |
| Aktuelle Migrationen | PASS – 001 bis 035, 35 Ledgerzeilen | `npm run migrate` im isolierten Lauf |
| Migration 026 im Neubau | PASS – SQL, Constraints und Indizes wurden auf PG18 angewandt | `026_password_recovery_rate_limit.sql` |
| Historischer Altbestand | PASS – synthetische Tabellen 001–021 ohne Ledger, Shape-Drift abgewiesen, 21er-Baseline | `scripts/test-legacy-upgrade-pg18.mjs` |
| Historisches Upgrade | PASS – 022–035, inklusive 026, Datenbestand unverändert, Wiederholung idempotent | `scripts/test-legacy-upgrade-pg18.mjs` |
| Checksum-Guard | PASS – absichtlich veränderte bereits registrierte Migration wurde verweigert | `scripts/test-legacy-upgrade-pg18.mjs` |
| Auth-Concurrency | PASS – Recovery-One-Time-Use, Passwortänderungs-Serialisierung und Ablauf | `scripts/test-auth-concurrency-pg18.mjs` |
| Backend-/Creator-E2E | PASS – Registrierung, Sessions, Account-Isolation, CRUD, Szenen/Widgets, Creator-Studios, Logout, Admin-Verweigerung | `scripts/test-account-creator-flow.mjs` |
| Launcher/PlayStation | PASS – Pairing, Claims, konkurrierende Geräte, Rechte-/Revocation-Pfade, synthetischer PlayStation-Import | `scripts/test-account-creator-flow.mjs` |
| Backup | PASS – echter `pg_dump`-Custom-Archive auf synthetischem PG18-DB-Bestand | `scripts/test-pg18-windows.ps1` |
| Manipulation | PASS – veränderte Kopie erhielt einen anderen SHA-256-Digest und wurde nicht als Original akzeptiert | `scripts/test-pg18-windows.ps1` |
| Restore | PASS – frische Restore-Datenbank, `pg_restore --exit-on-error`, Katalog- und Tabellendigest identisch | `scripts/test-pg18-windows.ps1` |

Der erfolgreiche Lauf meldete konkret: PostgreSQL 18.6, temporärer
Loopback-Port 62812, 35 Migrationen, Auth-Concurrency und Creator-E2E sowie
Dump-/Tamper-/Restore-/Schema-/synthetische Tabellendigest-Prüfungen bestanden.
Der Port und die temporäre Dateninstanz wurden danach entfernt.

## Migration 026 und historische Varianten

Die aktuelle Datei bleibt unverändert. Ihre SHA-256-Prüfsumme ist
`86032E512E9390FC256822E3C627048AAB78308D6EEB6E542182F19E055202BA`.
Historisch nachvollziehbar sind außerdem die Varianten aus `244cd66` bzw.
`9ec25bc` mit SHA-256
`8890594F2B249A6E9E64E4142D0A03FBA72FFE92179C79462AFF684DFBBD5E2C` sowie
die CRLF-Ledger-Variante aus PR-123 mit dem bereits dokumentierten Hash
`58f7d968…`.

Der synthetische PG18-Lauf reproduzierte den relevanten Zustand ohne
Ledgermanipulation: Ein alter Bestand ohne `schema_migrations` wurde durch
den normalen Runner abgewiesen, die geprüfte 001–021-Baseline wurde separat
gesetzt, Migration 026 wurde danach angewandt, Wiederholung blieb idempotent
und eine absichtlich geänderte registrierte Datei wurde durch den
Checksum-Guard blockiert. Daraus folgt kein Freigabenachweis für ein echtes
Zielsystem. Migration 026 bleibt daher ein separater Release-Blocker, bis der
zuständige Betreiber den echten Ledger-/Backup-Abgleich freigibt.

## Änderungen für die Abnahme

- `scripts/test-pg18-windows.ps1` führt den opt-in-geschützten Windows-
  End-to-End-Lauf mit eigener PG18-Instanz, Migration, Legacy-Rehearsal,
  Backend-E2E und Dump/Restore aus.
- `scripts/test-legacy-upgrade-pg18.mjs` akzeptiert zusätzlich ausschließlich
  eine ausdrücklich freigegebene lokale Loopback-PG18-URL; die CI-URL bleibt
  weiterhin die unveränderte Standardroute.
- `scripts/test-account-creator-flow.mjs` verwendet die aktuelle
  Versions-/CAS-API in den betroffenen synthetischen Testfällen und prüft
  ungültige Launcher-Credentials fail-closed mit 401.
- `package.json` enthält den bewusst nicht in `npm run check` eingebundenen
  manuellen Befehl `npm run test:pg18-windows`.

## Weiter offene, absichtlich nicht freigegebene Bereiche

Die Abnahme beweist keine produktive oder Staging-Datenbank, keinen echten
Provider-/Mailzugang, keinen kostenpflichtigen Dienst, kein Deployment und
keine produktive Aktivierung. Geschützte Browser-Flows, native FFmpeg-/Cut-
Studio-Ausführung, ein echter verschlüsselter Betreiberbackup-Abgleich sowie
externe Providerfreigaben bleiben separat offen. Es gab keinen Push, keinen
Merge nach `main`, keine Historienumschreibung und keine Änderung an
produktiven Daten.


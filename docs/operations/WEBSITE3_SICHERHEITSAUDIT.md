# Website 3 – Sicherheitsaudit

Stand: 01.12.2026. Auditumfang: lokaler Anwendungscode, isolierte PostgreSQL-18.6-Testumgebung und Repository-Grenzen.

## Bestätigte Schutzmechanismen

- Creator-Projekte, Medien und Jobs filtern über die authentifizierte `account_id`; Provider-Tokens bleiben accountisoliert und verschlüsselt.
- Medienlisten sind nun zusätzlich begrenzt paginiert. Uploads bleiben größen-, MIME- und Signaturbegrenzt.
- FFmpeg-/FFprobe-Aufrufe nutzen weiterhin `spawn` ohne Shell und lokale Pfadprüfungen. Nicht-null-Exits werden nicht mehr als Erfolg behandelt; Timeouts beenden den Kindprozess.
- Admin-Laufzeitdaten enthalten keine Querystrings, Secrets, Tokenwerte oder Providerantworten und sind nur admin-authentifiziert erreichbar.
- Die bestehende Origin-, Session-, CSRF-, Request-ID-, Pfad- und Upload-Policy wurde nicht gelockert.
- Keine Produktionsdatenbank, keine Migrationen und keine ACL-/Sandbox-Grenzen wurden verändert.

## Ausgeführte Negativtests

`npm.cmd run test:technical-negative-paths` bestand für Pfad-Traversal, nicht authentifizierte Medien- und Adminzugriffe, fremde Origin bei Mutation und unbekannte API-Routen. Die bestehenden Regressionen decken zusätzlich Account-Isolation, Uploadsignaturen, Requestgrenzen, Session-/MFA-Regeln, Launcher-Header, Provider-Token-Grenzen und XSS-sichere Projektionen ab.

Der lokale PG18-Publisher-/Routentest und die Instagram-Persistenzprüfung bestanden mit synthetischen Konten. Native Medienverarbeitung behandelte auch Nicht-null-Exits und Timeouts korrekt. Kein echter OAuth- oder Provider-Write-Pfad wurde gestartet.

## Abhängigkeit / Blockierung

`npm.cmd audit --omit=dev --json` konnte wegen einer nicht erreichbaren npm-Sicherheits-Registry nicht online abgeschlossen werden. Das Ergebnis ist `BLOCKED`, kein Sicherheitsfreigabe- oder Entwarnungsnachweis. Ein erneuter Lauf mit erreichbarer Registry bleibt erforderlich.

Migration 026 bleibt Produktionsfreigabeblocker. Provider-OAuth, reale Veröffentlichungen, OBS und Commerce wurden absichtlich nicht gestartet.

## Restprüfung vor einer echten Freigabe

1. Abhängigkeitsaudit mit erreichbarer offizieller Registry wiederholen.
2. Separaten Clean-Checkout-Secret-Scan durchführen.
3. Migration-026-Ledgerentscheidung und Backup-Gate unabhängig freigeben lassen.
4. Nur danach persönliche Provider-/OBS-Abnahmen durchführen.

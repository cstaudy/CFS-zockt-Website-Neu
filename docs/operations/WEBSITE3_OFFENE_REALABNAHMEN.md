# Website 3 – offene externe und manuelle Realabnahmen

Stand: 30.11.2026, Analyseauftrag 14.5. Die Liste beschreibt Nachweise, die nicht durch lokale Vertrags- oder synthetische Tests ersetzt werden dürfen.

| ID | Abnahme | Vorhandener lokaler Nachweis | Noch erforderlicher Nachweis | Sicherheitsgrenze | Status |
|---|---|---|---|---|---|
| RA-001 | Authentifizierte Browser-/Studioabnahme | 408/408 synthetische Rollen-/Viewport-Ergebnisse, 0 A11y-/Screenshotfehler, 0 Overflow-Datensätze | isolierte Testkonten, manuelle Kernflüsse, Fehler-/Speicher-/Wiederherstellung und Screenshotreview | keine echten Kontodaten | OFFEN |
| RA-002 | Visueller Referenzvergleich | sechs freigegebene Bilder und lokale Screenshots vorhanden | 51 reguläre Seiten gegen Navy/Cyan/Weiß, Navigation, Typografie, Karten, Formulare, Fokus und responsive Zustände vergleichen | keine neuen Referenzbilder | OFFEN |
| RA-003 | Manuelle Accessibility | DOM-Namen, Alttexte, Fokus-/Fehler- und Layoutprüfungen | Tastatur-only, sichtbarer Fokus, Screenreader und Kontrastprüfung | keine personenbezogenen Testdaten | OFFEN |
| RA-004 | PostgreSQL-18-Zielprüfung | isolierter Loopback-Lauf, Migrationen 001–035, Backup/Restore/Checksums | freigegebene Zielumgebung, Migration-026-Ledger, Backup, Rollback und unabhängige Logs | keine DB ohne Betreiberfreigabe | BLOCKIERT |
| RA-005 | E-Mail und Recovery | Vertrags-/Concurrency-Tests | echte isolierte Mailzustellung, Tokenablauf, Rate-Limit und Rollback | keine echten Empfänger | OFFEN |
| RA-006 | Twitch | lokale Provider-/EventSub-Verträge | autorisiertes Testkonto, OAuth/Refresh, Live/VOD/Clip/EventSub und Revocation | keine Produktiv-Subscription | OFFEN |
| RA-007 | TikTok | lokale OAuth-/Content-/Sync-Verträge | offizielle Appfreigabe, Profil-/Video-Read-Model und Quota | keine inoffizielle API | OFFEN |
| RA-008 | YouTube | lokale Read-Only-/OAuth-Verträge | Google-OAuth, Kanalbindung, Quota und Sync mit Testprojekt | keine Tokens in Logs | OFFEN |
| RA-009 | Discord | öffentlicher Fallback und Integrationstest | freigegebene Guild-ID, Widgetdaten und Aktualität | kein Discord-OAuth-Login, keine Bot-Schreiboperation | OFFEN |
| RA-010 | PlayStation | Import-/Launcher-Verträge und Katalogtests | autorisierte Importquelle, Preview/Confirm, reale Katalogdarstellung | keine automatische Direktanbindung behaupten | OFFEN |
| RA-011 | OBS read-only | Allowlist-/IPC-/Redaction-Tests; dokumentierter fehlgeschlagener Realversuch | isoliertes lokales OBS-Profil, Handshake, Version, Szene, Quellen und Disconnect | ausschließlich read-only | BLOCKIERT |
| RA-012 | Windows Electron | Launcher 21/21 und Sicherheitsverträge | normaler Ziel-Windows-Lauf, Installer, safeStorage, IPC, Update und Gerätebindung | kein `--no-sandbox`, keine ACL-Änderung | OFFEN |
| RA-013 | Native Medien | echter synthetischer H.264/AAC-Export, 1080×1920, FFprobe | mehrere Eingaben, Timeline-/Cancel-/Fehlerfälle, Storage und Zielgerät | nur synthetische Medien | OFFEN |
| RA-014 | Shop-/Produktabnahme | Katalog-, Rechte- und Bundle-Verträge | vollständige Assetrechte, Produktdateien, Download- und Releaseprozess | Billing/Commerce deaktiviert | BLOCKIERT |
| RA-015 | Release/Deployment | lokale Release-Readiness- und Rollbackdokumente | Auftraggeberfreigabe, CI, Migration-026-Gate, unabhängige Review und explizite Veröffentlichung | kein Deployment in diesem Auftrag | BLOCKIERT |

## Nicht als Realabnahme gewertet

Ein HTML-Screenshot, ein neutraler `unconfigured`-Status, ein Mock-/Vertragstest, ein lokaler Loopback-Datenbanklauf oder ein synthetischer Testdatensatz belegt weder eine echte Providerverbindung noch eine produktive Freigabe. Die separate Haushalts-App ist kein Abnahmegegenstand.


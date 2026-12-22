# Integrierte Creator-Abnahme – Auftrag 05

Basis: Codex-Staging `3f9bd3a220890946def60ebb19604d2a36a4beb0`. PR #123 wurde als Draft read-only geprüft. Der zugehörige GitHub-Workflow `46152877978` ist vollständig erfolgreich.

## Selektiv übernommene PostgreSQL-HTTP-Fälle

Der vorhandene `scripts/test-account-creator-flow.mjs` deckt zusätzlich ab:

- Setup-Authentifizierung, erlaubte Werte, reservierten Namespace und Konto-Isolation;
- parallele Setup-Versionskonflikte (`200`/`409`);
- gleichzeitiges allgemeines Settings-Speichern und Setup-Speichern;
- exakte `claimed_by_device`-Bindung, zweites aktives Gerät desselben Kontos und konkurrierende Statusänderungen;
- historische ungebundene Claims ohne stillschweigende Geräteübernahme;
- Ausblendung fremder Jobtypen aus dem Export-Claim.

Die Fälle verwenden ausschließlich die synthetische PostgreSQL-18-CI-Datenbank. Keine reale Geräte-, Browser- oder Providerabnahme wird daraus abgeleitet.

## Migration 026 – read-only Konsolidierungsbefund

Der gemeldete Recovery-Ledger-Hash lautet `58f7d968386934ab145db5636400ba8476d9ca57ffe14a8126e721d46ae6ad07`. Die ursprüngliche SQL-Datei aus PR #103 hat in LF `8890594f2b249a6e9e64e4142d0a03fba72ffe92179c79462aff684dfbbd5e2c`; dieselben Bytes mit CRLF und finalem Zeilenende ergeben den Ledger-Hash. Die aktuelle Staging-Datei hat `86032e512e9390fc256822e3c627048aab78308d6eeb6e542182f19e055202ba` und zusätzlich abweichende Indexnamen.

Die sichere Strategie ist deshalb:

1. angewandte Ledgerzeile, Migrationbytes, Indexdefinitionen und Schemaform read-only inventarisieren;
2. die CRLF-Variante als historische Identität reproduzierbar archivieren, ohne die bereits angewandte Migration zu ändern;
3. eine neue, nummerierte Korrekturmigration nur für tatsächlich fehlende/abweichende Objekte entwerfen und in einer isolierten PG18-Kopie gegen Backup/Restore testen;
4. Prüfsummen- und Ledgerguards unverändert aktiv lassen;
5. erst nach separater Freigabe eine produktive Migration ausführen.

Kein Hash-Normalisieren, kein Ledger-Update, kein Umschreiben von Migration 026 und kein produktives SQL wurden ausgeführt.

## Launcher-/OBS-Bestandsaufnahme

| Bereich | Website 3 / PR #50 | Status | Entscheidung |
|---|---|---|---|
| Geräteverbindung | Device-Link, aktives Gerät, Heartbeat, Widerruf, UUID- und Bridge-Guards in `src/launcher.js` / `src/launcher-auth.js` | IMPLEMENTIERT / CI-getestet / statisch geprüft | Gemeinsame constant-time Secret-Prüfung, Ablaufprüfung und transaktionaler Widerruf; reale Desktopabnahme offen |
| Individuelle Geräteauthentifizierung | `x-cfs-launcher-secret` plus aktives, gepaartes `x-cfs-device-id`; Jobs sind an `claimed_by_device` gebunden | IMPLEMENTIERT / CI-getestet | Fail-closed bei fehlendem Konto/Gerät; keine alte Authentifizierung übernehmen |
| OBS WebSocket | Website meldet nur `obs_connected` aus dem Launcher-Heartbeat; keine Website-eigene WebSocket-Verbindung | VORBEREITET / nicht praktisch getestet | Nur mit echtem Launcher/OBS testen |
| Szenen- und Quellensteuerung | Widget-/Scene-Persistenz, Veröffentlichung und manuelle OBS-Browserquellen vorhanden | IMPLEMENTIERT / Browservertrag getestet | Keine automatische OBS-Freigabe behaupten |
| Audio-Steuerung | Audio-Presets und lokaler Browser-Sample-Editor; Live-Mixer ausdrücklich Roadmap | TEILWEISE | Desktop-Audio-Engine verschieben |
| Lokale Aufnahme | In UI-/PR-#50-Konzepten beschrieben, keine nachgewiesene Website- oder Launcher-Laufzeit im aktuellen Checkout | BLOCKIERT | Nicht portieren ohne konkrete Quelle und Test |
| Videoexport | Account-/Projektgebundene `cut_export`-Jobs mit Quoten und Gerätebindung | IMPLEMENTIERT / CI-getestet | Desktop-Worker und reales Exportformat offen |
| Installer/Updates | Release-Katalog und Download-Sicherheitsgrenzen vorhanden; kein veröffentlichter Installer | VORBEREITET | Kein Download als verfügbar ausgeben |
| Multistream | Stream-Studio-Zielprofile, Bitraten-/Plan-Preflight und Launcher-Grenze | LOKAL VORBEREITET | Kein Streamstart, Cloud-Relay und keine externe Credential-Übertragung in diesem Auftrag |
| Lokale Zugangsdaten | Website empfängt keine Desktop-Provider-Geheimnisse; lokale Verschlüsselung ist im alten Konzept, im aktuellen Repo nicht nachgewiesen | BLOCKIERT | Keine ungeprüfte Übernahme |

Die älteren Referenzarchive mit einer separaten Desktop-Laufzeit (`launcher/`, `tools/`, `ops/`) liegen in diesem Checkout nicht vor. PR #50 ist ein großer Draft mit Web-/Testcode, aber kein Beleg für eine verifizierte Windows-Desktop-Engine. Diese Grenze bleibt dokumentiert.

## Abnahmegrenzen

- Authentifizierte Browser-Screenshots der geschützten Seiten bleiben ohne isolierte synthetische PG18-Session und verfügbaren Browserhost `BLOCKED`.
- CI-Erfolg ersetzt keinen echten OBS-WebSocket-, Aufnahme-, Installer- oder Provider-Test.
- Multi-Publisher-Publishing, Produktion, produktive Datenbanken, Haushaltsapp und CFScord bleiben unberührt; die lokale Preview-/Draft-Stufe ist separat accountgebunden umgesetzt.

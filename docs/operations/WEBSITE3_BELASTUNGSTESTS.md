# Website 3 – Belastungs- und Stabilitätsnachweise

Stand: 01.12.2026. Alle Tests verwenden ausschließlich lokale oder synthetische Daten.

## Durchgeführt

- 100 parallele HTTP-Anfragen in Batches zu 20 an `/` und `/api/ready`: alle Antworten HTTP 200; Median/P95 siehe Performance-Audit.
- Repräsentative PostgreSQL-EXPLAIN-Analysen auf der isolierten PG18.6-Datenbank für accountgefilterte Projekte, Medien und Jobs. Die vorhandenen Account-/Zeitindizes wurden bestätigt; bei der kleinen synthetischen Datenmenge wählte PostgreSQL erwartungsgemäß teilweise SeqScan/Sort.
- PostgreSQL-18.6-Backup und Restore, Creator-End-to-End-Flows, Publisher-Idempotenz, Mock-Vorbereitung, lokaler Multistream-Failure-Isolation und native Medienverarbeitung wurden bereits bestanden.
- Pagination-, Prozess-Timeout- und Laufzeitdiagnose-Verträge bestanden.
- PG18-Synthetiklauf bestanden: 5.000 Projekte, 2.500 Medien, 1.000 Jobs; Projekt-/Medien-/Job-Execution-Time 0,089/0,078/0,073 ms; 50 parallele Projektabfragen Median 96,21 ms, p95 106,36 ms; Pool-Wartezeit 0.
- Sperrprobe mit zwei PG-Clients bestanden; die erwartete Wartezeit auf den kontogebundenen Lock betrug 115,41 ms.
- Der abgestufte HTTP-Test bestand mit 1/10/25/50 Benutzern; beim höchsten Niveau 150 Requests, 0 Fehler, p95 141,70 ms.
- Der 60-Sekunden-Dauertest bestand mit 168 Requests, 0 Fehlern, 28.672 Bytes RSS-Wachstum und ohne Handle-Wachstum.
- Der verbindliche 30-Minuten-Dauertest bestand mit 3.600 Requests, 0 Fehlern, Median 19,74 ms und p95 53,91 ms. Er umfasste 29 lokale Multistream-Läufe, zwei native Publisher-Läufe, Creator-Projekt-/Medien-/Launcher-Read-only-Abfragen, maximal 6 DB-Verbindungen, 10 Tempdateien, 0 aktive Leases und RSS-Rückgang um 2,60 MB.

## Wiederanlauf

`npm.cmd run test:restart-recovery` bestand: Ein vor dem kontrollierten Neustart persistierter Publisher-Auftrag blieb nach dem Neustart `queued` und wurde anschließend lokal als Mock-Auftrag abgeschlossen. Die Prüfung verwendete keine Migration, keinen Provider und keine Produktionsdatenbank.

## Bewusste Grenzen

Kein externer Lasttest, kein bezahlter Dienst, kein Provider-Upload, kein Live-Stream, keine OBS-Schreibaktion und keine Produktions- oder Staging-Datenbank. Ein echter Langzeitlauf mit realen Providerkonten ist deshalb `UNGETESTET`, nicht simuliert als bestanden.

## Beobachtung im lokalen Betrieb

Der geschützte Admin-Endpunkt `GET /api/admin/creator-suite/runtime` zeigt die seit Prozessstart aggregierten Requestdaten. Der Speicher- und Latenzstatus ist flüchtig und wird beim Neustart zurückgesetzt; es werden keine neuen Tabellen oder Migrationen benötigt.

## Fehler- und Aufräumpfade

Native Medienjobs begrenzen die Prozesslaufzeit und geben Fehlerzustände zurück. Der echte PG18-Publisher-/Routentest bestand einschließlich Native FFmpeg/FFprobe, Queue-Replay, Mock-Vorbereitung und drei isolierter Multistream-Ziele. Vorhandene Job-, Upload- und lokale Multistream-Logik behält ihre bestehende Aufräum- und Account-Isolation bei. Ein echter OBS-/Provider-Reconnect bleibt eine persönliche externe Abnahme.

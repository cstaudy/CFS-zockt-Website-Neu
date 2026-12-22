# Website 3 – technische Architektur

Stand: 01.12.2026.

## Schichten

1. `server.js` stellt die lokale HTTP-Grenze, Sicherheitsheader, Origin-Prüfung, Request-ID, statische Auslieferung und die expliziten API-Routen bereit.
2. `src/` enthält Authentifizierung, Datenbankzugriff, Creator-Projekte, Medien-/Upload-Policy, Studioadapter, Provideradapter, Jobs, Publisher, Multistream, Launcher und Admindiagnose.
3. `assets/js/` und `pages/` bilden die bestehende Website- und Creator-Oberfläche. Das gemeinsame Designsystem, das runde Logo und der Berg-/See-Hintergrund bleiben die visuellen Masterassets.
4. PostgreSQL 18.6 ist die lokale isolierte Persistenz. Migrationen sind append-only; in diesem Auftrag wurde keine Migration angelegt oder geändert.
5. Launcher und OBS sind lokale Integrationsgrenzen. OBS bleibt read-only; Providerpublishing und externe Liveübertragung bleiben deaktiviert.

## Daten- und Nebenläufigkeitsregeln

- Kontoabhängige Abfragen verwenden `account_id` und bestehende Owner-/Versionguards.
- Projekt- und Clipänderungen verwenden die vorhandenen Versions- und Transaktionsregeln.
- Medien- und Projektlisten sind begrenzt paginiert.
- Publisherjobs bleiben idempotent und prepare-only; kein externer Upload wird ausgelöst.
- FFmpeg-/FFprobe-Prozesse werden ohne Shell gestartet, überwacht und bei Timeout beendet.
- Laufzeitkennzahlen bleiben flüchtig im Prozess; keine neue Telemetriepersistenz wurde eingeführt.

## Betriebsgrenzen

Die Architektur ist für lokale isolierte Prüfung und vorbereitete externe Einrichtung geeignet. Produktionsfreigabe ist wegen Migration 026 sowie fehlender unabhängiger Provider-, OBS-, Launcher- und Commerce-Abnahmen nicht erteilt.

# Persönliche Gesamttestanleitung

1. Auf einem normalen Windows-Benutzerkonto `CFS_PG18_WINDOWS_ACCEPTANCE=yes` setzen und `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-pg18-windows.ps1` ausführen. Das Skript startet eine Wegwerf-PostgreSQL-18-Instanz auf Loopback, wendet Migrationen 001–036 plus den gemeinsamen additiven Entwurf an und prüft Dump/Restore. Bei Restricted-Token-Abbruch nicht umgehen, sondern den ausgegebenen Blocker dokumentieren.
2. Zusätzlich `npm.cmd run test:website3-schema-bundle` ausführen. Produktions-URLs und Produktionskonten nicht verwenden.
3. Website lokal starten, `/api/ready` prüfen und als synthetischer Admin anmelden.
4. `/pages/website-studio.html` öffnen: Seite anlegen, Text/Komponente ändern, verschieben, globale Gestaltung/Navi bearbeiten, Bild hochladen, speichern, neu laden, Versionsliste und Wiederherstellung prüfen.
5. Einen Entwurf veröffentlichen, Startseite neu laden und `/api/public/site-content` prüfen. Nur exakt veröffentlichte Studio-Inhalte und referenzierte Medien dürfen sichtbar werden; ohne freigegebenes Schema muss der statische Fallback erhalten bleiben.
6. `/pages/shop-admin.html` öffnen: Creator- oder Merch-Entwurf anlegen, Kategorien/Varianten/Bilder setzen, speichern, wieder öffnen und Detailseite prüfen. Keine Preise, Bestände, Käufe oder Billing anlegen.
7. Desktop und iPhone erst nach gesonderter LAN-Freigabe prüfen. Keine öffentliche Freigabe der Entwicklungswebsite.
8. Launcher-Gerätekopplung, FFmpeg/FFprobe und OBS-Read-only-Handshake persönlich ausführen. OBS-Schreibaktionen bleiben aus.
9. Provider-OAuth nur einzeln und nur nach ausdrücklicher Zustimmung durchführen; keine echten Veröffentlichungen oder LIVE-Streams.

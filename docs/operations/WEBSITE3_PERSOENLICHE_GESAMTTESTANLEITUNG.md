# Persönliche Gesamttestanleitung

1. Lokale isolierte PostgreSQL-18.6-Instanz auf Port 64549 starten; Produktions-URLs und Produktionskonten nicht verwenden.
2. Vor einer Schemafreigabe Dump/Restore des bestehenden Stands ausführen und den Website-Studio-Entwurf separat in einer Wegwerf-Testdatenbank anwenden.
3. Website lokal starten, `/api/ready` prüfen und als synthetischer Admin anmelden.
4. `/pages/website-studio.html` öffnen: Seite anlegen, Text/Komponente ändern, speichern, neu laden, Versionsliste und CAS-Konflikt prüfen.
5. Einen Entwurf veröffentlichen und `/api/public/site-content` prüfen. Ohne freigegebenes Schema muss der statische Fallback erhalten bleiben.
6. Desktop und iPhone erst nach gesonderter LAN-Freigabe prüfen. Keine öffentliche Freigabe der Entwicklungswebsite.
7. Launcher-Gerätekopplung, FFmpeg/FFprobe und OBS-Read-only-Handshake persönlich ausführen. OBS-Schreibaktionen bleiben aus.
8. Provider-OAuth nur einzeln und nur nach ausdrücklicher Zustimmung durchführen; keine echten Veröffentlichungen oder LIVE-Streams.

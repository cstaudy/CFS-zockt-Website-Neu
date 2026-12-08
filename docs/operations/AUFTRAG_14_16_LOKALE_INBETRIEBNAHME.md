# Auftrag 14.16 – lokale Inbetriebnahme

## Einmaliger lokaler Testlauf

```powershell
$env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-pg18-windows.ps1
npm.cmd run test:website3-schema-bundle
```

Das PG18-Skript verwendet ausschließlich eine temporäre Loopback-Instanz, synthetische Konten und ein temporäres Upload-Verzeichnis. Es verändert keine reguläre Migration, keinen Ledger-Eintrag und keine Produktions-/Staging-Datenbank. Bei Restricted Token beendet es sich sicher; es gibt keinen ACL- oder Sandbox-Bypass.

## Website und persönliche Abnahme

1. Lokale Website mit der isolierten `DATABASE_URL` starten und `/api/ready` prüfen.
2. Synthetischen Admin anmelden, Admin-Step-up ausführen und `/pages/website-studio.html` öffnen.
3. Seite, Komponenten, globale Gestaltung, Navigation und Bild-Upload speichern; Website neu laden.
4. Eine frühere Revision wiederherstellen und die Startseite nach dem lokalen Publish neu laden.
5. `/pages/shop-admin.html` öffnen und Creator-/Merch-Entwürfe mit Kategorien, Varianten und Medien bearbeiten. Commerce bleibt deaktiviert.
6. Bestehende Creator-Flows, Launcher und OBS read-only gemäß persönlicher Anleitung prüfen.

## Sicherheitsgrenzen

OAuth, Provider-Schreibaktionen, externe Veröffentlichungen, LIVE-Streams, OBS-Schreibaktionen, LAN-Freigabe, Produktionsmigrationen, Commerce, Billing, CFS AI und Passkeys bleiben deaktiviert oder ausdrücklich manuell freizugeben.

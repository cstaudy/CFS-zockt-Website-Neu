# Website 3 – Offene Produktmängel und Freigabegrenzen

## P0 / Produktionsfreigabeblocker

- Migration 026 ist am tatsächlichen Ziel-Ledger nicht abschließend nachgewiesen.
- Keine eigenständige Produktionsfreigabe ohne gemeinsame Gesamtabnahme.

## P1 / Vor gemeinsamer Gesamtabnahme zu klären

- Authentifizierte Browsermatrix ist wegen fehlendem Testkonto und beendetem Browserhost nicht abgeschlossen.
- Ende-zu-Ende-Workflows der Creator Suite sind lokal vertraglich, aber nicht als angemeldete Benutzerabläufe nachgewiesen.
- Echte Twitch-, TikTok- und YouTube-Verbindungen sind nicht autorisiert.
- PlayStation ist auf bestätigte Import-/Launcher-/manuelle Daten beschränkt.
- Discord liefert nur öffentliche, erlaubte Read-Model-Daten.
- Windows-Launcher-GUI, native FFmpeg- und OBS-Geräteabnahme fehlen in dieser Produktprüfung.

## P2 / Qualitätsprüfung

- Vollständiger manueller Abgleich aller regulären Seiten mit den sechs Referenzbildern fehlt.
- Manuelle Smartphone-, Tablet- und Screenreaderprüfung fehlt.
- Einzelne technische Seiten besitzen bewusst eigene Arbeitsflächen; sie dürfen nicht mit der normalen Website-Hilfe überlagert werden.
- Die direkte CFS-AI-Statusseite ist bewusst minimal und nicht Teil der aktiven Navigation.

## Kein Produktmangel

- Neutrale „nicht verbunden“-/„nicht synchronisiert“-/„nicht konfiguriert“-Zustände sind beabsichtigt und verhindern erfundene Live-Daten.
- CFS AI ist absichtlich deaktiviert.
- Vorgefertigte Streamdesignpakete bleiben absichtlich aus dem Umfang entfernt.
- Billing, Commerce und Multi-Publisher bleiben absichtlich deaktiviert bzw. pausiert.

## Browserblocker

Der reguläre lokale Startweg bleibt:

```powershell
$env:HOST = "127.0.0.1"
$env:PORT = "10000"
$env:DATABASE_URL = ""
node server.js
```

Der Browserhost beendete die Computer-Use-Prüfung mit der Meldung, dass die aktuelle Windows-Browser-URL nicht sicher genug erkannt werden konnte. Erforderlicher nächster Schritt: erneuter lokaler Browserlauf in einer stabilen, isolierten Browser-/CDP-Umgebung oder manuelle Übernahme durch den Auftraggeber; keine Sicherheitsmechanismen abschwächen.

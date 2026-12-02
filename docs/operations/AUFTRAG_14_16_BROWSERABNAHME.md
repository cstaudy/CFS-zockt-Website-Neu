# Auftrag 14.16 – persönliche Browserabnahme

Diese Abnahme wird vom Auftraggeber in der normalen lokalen Windows-Benutzerumgebung durchgeführt. Codex hat keine Zugangsdaten und darf keine persönlichen OAuth-, LAN-, iPhone- oder OBS-Freigaben automatisieren.

## Zentrale URLs

- Website: `http://127.0.0.1:10001/`
- Website Studio: `http://127.0.0.1:10001/pages/website-studio.html`
- Creator Suite: `http://127.0.0.1:10001/pages/creator-suite.html`
- Shop-Verwaltung: `http://127.0.0.1:10001/pages/shop-admin.html`
- Integrationen: `http://127.0.0.1:10001/pages/integrations.html`
- Launcher: `http://127.0.0.1:10001/pages/launcher.html`
- OBS-Setup: `http://127.0.0.1:10001/pages/obs-setup.html`

Admin-Zugangsdaten werden ausschließlich persönlich eingegeben. Sie gehören nicht in Dokumente, Screenshots, Logs oder Git.

## Prüfreihenfolge

1. Startseite, Login und Admin-Anmeldung öffnen.
2. Website Studio öffnen, eine bestehende Seite importieren, Text ändern und Desktop-/Smartphone-Vorschau prüfen.
3. Globales Design und individuellen Seitenhintergrund ändern, speichern, lokal übernehmen und nach Browserneustart kontrollieren.
4. Navigation in Header, Footer und Smartphone-Ansicht ändern.
5. Bild hochladen, ersetzen und im Entwurf verwenden.
6. Vorlage und eigene Komponente speichern.
7. Frühere Fassung wiederherstellen und danach `URSPRÜNGLICHES DESIGN` prüfen.
8. Creator Suite, Mediathek, Planner, Analytics, Medien-Konverter, Publisher, Multistreaming, Account und Administration öffnen.
9. Creator- und Merch-Entwurf im Shop anlegen, Varianten, Galerie und interne Preisnotiz prüfen.
10. Integrationsstatus, Launcher und OBS nur lesend prüfen.

## Nachweisregeln

Nur tatsächlich durchgeführte Browser- und iPhone-Prüfungen als bestanden markieren. Screenshots mit Datum, URL, Viewport und Commit-SHA versehen; keine Secrets oder Token in Screenshots erfassen. LAN-Zugriff erst nach gesonderter Freigabe aktivieren und danach wieder deaktivieren. OBS nicht steuern und keinen Stream starten.

Zu dokumentieren: Datum/Uhrzeit, lokaler Commit, verwendete lokale Ports, sichtbare Änderung nach Neustart, wiederhergestellte Fassung, offene Provider-Autorisierungen und eventuelle Readiness-/Datenbankfehler.

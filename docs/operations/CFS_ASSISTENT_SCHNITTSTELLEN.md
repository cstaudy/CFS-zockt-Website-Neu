# Interne Schnittstellen fuer den spaeteren persoenlichen CFS-Assistenten

Der persoenliche Assistent ist vorbereitet, aber nicht aktiviert. CFS AI bleibt deaktiviert; CFS Guide bleibt eine freiwillige, regelbasierte Hilfe.

## Freigegebene lokale Vertraege

- `GET/POST/PUT /api/creator/planner` - accountgebundene Planung mit Versionspruefung.
- `POST /api/creator/planner/:id/cancel` - lokales Abbrechen ohne externe Aktion.
- `GET /api/creator/analytics` - Providerkennzahlen aus bestaetigten Projektionen oder neutraler Nicht-verfuegbar-Zustand.
- `GET /api/creator/stream-preflight` - read-only Status fuer Launcher, OBS, Scene, Output und Provider.
- `POST /api/creator/media-converter/convert` - validierte lokale Konvertierung mit Mediathek-Referenz.
- bestehende Projekt-, Medien-, Studio-, Publisher-Preview- und Multistream-Local-Test-Vertraege.

Alle Vertraege verwenden bestehende Session-/Account-Grenzen, Allowlisten und neutrale Fehlerzustaende. Provider-Schreibaktionen, OAuth-Entscheidungen und OBS-Schreibzugriffe sind nicht implizit ausloesbar.

## Sicherheitsgrenzen

Der Assistent darf keine Secrets lesen oder ausgeben, keine privaten Kennzahlen veroeffentlichen, keine Migrationen anwenden, keine externen Provideraktionen starten und keine Commerce-/Billing-Funktion aktivieren. Jede spaetere Erweiterung benoetigt einen separaten, expliziten Auftrag.

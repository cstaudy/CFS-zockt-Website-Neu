# Lokale Testanleitung Auftrag 14.14

## Voraussetzungen

- Node.js 20 oder neuer.
- Isolierte PostgreSQL-18.6-Instanz.
- Fuer native Medien: lokale Pfade in `CFS_FFMPEG_PATH` und `CFS_FFPROBE_PATH`.
- Keine Produktions- oder Provider-Zugangsdaten erforderlich.

## Vertrags- und UI-Tests

```powershell
npm.cmd run test:media-converter
npm.cmd run test:auftrag-14-14-drafts
npm.cmd run test:html-integrity
npm.cmd run test:responsive-contract
npm.cmd run check
```

## Isolierte Schema-Pruefung

`DATABASE_URL` auf die lokale PG18-Instanz setzen und danach ausfuehren:

```powershell
npm.cmd run test:auftrag-14-14-schema
```

Das Skript erzeugt eine eigene Testdatenbank, wendet 001-036 und beide Entwuerfe an, prueft Constraints/Indizes/Cascades und entfernt die Datenbank anschliessend.

## Native Medien

```powershell
$env:CFS_NATIVE_MEDIA_ACCEPTANCE = 'yes'
npm.cmd run test:native-render-e2e
```

Der Test erzeugt nur synthetische lokale Medien. Publishing, Live-Streaming, OAuth und OBS-Schreibzugriffe werden nicht ausgefuehrt.

## Browserabnahme

Die vorhandenen aktuellen Aufnahmen liegen unter `docs/operations/browser-captures/20261201-authenticated/`. Fuer die neue Konverterseite ist ein authentifizierter lokaler Lauf mit einer eigenen Testdatei erforderlich; ohne Testkonto wird nur der Login-Redirect als korrekt bewertet.

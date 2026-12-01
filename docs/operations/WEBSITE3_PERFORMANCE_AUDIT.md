# Website 3 – Performance-Audit

Stand: 01.12.2026. Messung auf dem lokalen Windows-Arbeitsstand, ohne Produktionsdaten.

## Baseline

| Messung | Ergebnis |
|---|---:|
| HTML-Seiten | 49 |
| Lokale CSS-/JS-Referenzen, Median | 23 |
| Lokale CSS-/JS-Bytes, Median | 946.976 |
| Lokale CSS-/JS-Bytes, P95 | 1.215.396 |
| Größte Seite | `pages/widget-studio.html`, 2.207.953 Bytes |
| HTTP `/`, 100 Requests, Median | 25,46 ms |
| HTTP `/`, 100 Requests, P95 | 89,03 ms |
| HTTP `/api/ready`, 100 Requests, Median | 12,51 ms |
| HTTP `/api/ready`, 100 Requests, P95 | 77,75 ms |

Die großen Studio-Seiten laden bewusst mehrere bestehende Funktionsschichten. Eine pauschale Bündelung oder Entfernung wurde wegen des Risikos für vorhandene Creator-Werkzeuge nicht vorgenommen.

## Umgesetzte Maßnahmen

- Unbegrenzte Listenabfragen für Projekte und Medien wurden durch Limit/Offset plus `has_more` ersetzt. Account-Filter und Sortierung bleiben Bestandteil jeder Abfrage.
- Native Medienprozesse sind zeitlich begrenzt; ein hängendes FFmpeg-/FFprobe-Kind blockiert damit nicht unbegrenzt einen Job.
- Die Laufzeitdiagnose macht langsame und fehlerhafte Routen im geschützten Admin-Bereich sichtbar, ohne Telemetrie- oder Fremddienstabhängigkeit.

## Verifikation

- `npm.cmd run test:pagination` bestanden.
- `npm.cmd run test:media-process-guard` bestanden.
- `npm.cmd run test:runtime-metrics` bestanden.
- `npm.cmd run test:publisher-preview` bestanden.
- Die native FFmpeg-/FFprobe-Installation 9.0.1 wurde bereits mit Cut- und Publisher-Ausgaben einschließlich H.264/AAC, Audio, Untertiteln, vertikaler/horizontaler Variante und FFprobe geprüft.

## Weitere Optimierung bewusst zurückgestellt

Die große Widget-Studio-Assetkette und ältere CSS-/JS-Schichten werden erst nach einer visuellen Einzelabnahme konsolidiert. Das schützt bestehende Studio-Flows und entspricht der Master-Regel, keine parallele oder blind gemergte Website aufzubauen.

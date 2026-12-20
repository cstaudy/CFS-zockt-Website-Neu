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

## Reproduzierbarer aktueller Lauf

Der isolierte DB-freie Messprozess auf dem aktuellen Arbeitsstand (`npm.cmd run measure:local-performance`) lieferte 49/49 HTTP-200-Seiten. Median/P95 lagen bei 13,66/33,36 ms. Je 100 API-Wiederholungen ergaben sich:

| API | Status | Median | p95 |
|---|---:|---:|---:|
| `/api/health` | 200 | 8,79 ms | 14,18 ms |
| `/api/ready` | 503 ohne DB im Messprozess | 14,58 ms | 61,62 ms |
| `/api/integrations/status` | 200 (damaliger anonymer Vertrag) | 7,57 ms | 11,80 ms |
| `/api/public/shop/catalog` | 503 ohne DB im Messprozess | 10,64 ms | 17,17 ms |

Der Statuswert ist ein historischer Wert vom 01.12.2026 und liegt vor dem
heutigen Sitzungsschutz der Route. Er ist kein aktueller erfolgreicher
Endpunktnachweis. Das Messskript behandelt anonyme HTTP-401-Antworten separat;
eine Uploadstatus-Latenz wird nur mit einer gültigen synthetischen lokalen
Sitzung als HTTP 200 erfasst.

Die 503-Werte sind der absichtlich DB-freien Testkonfiguration geschuldet und keine falsche Bereitschaftsmeldung. Im laufenden isolierten PG18-Betrieb meldete `/api/ready` weiterhin 200 und `database.connected=true`.

Die Bilddatei-Gesamtmenge sank durch die Entfernung unreferenzierter Alt-Brandingbilder von 9.016.038 auf 5.768.641 Bytes (-36,0 %). Die referenzierte Ressourcensumme blieb unverändert bei 7.148.704 Bytes; aktive Seiten erhielten dadurch keine Bild- oder Designänderung. Der aktuelle statische Scan umfasst 135 JavaScript- und 142 CSS-Dateien sowie 123 Timer-, 66 Fetch- und 528 Event-Listener-Referenzen im geprüften `assets/js`-/`pages`-Bereich.

Der isolierte Prozess lag nach dem Seiten-/API-Lauf bei rund 82,4 MB Working Set; der Laufanstieg gegenüber dem Start betrug 6,7 MB bei 31,25 ms CPU-Zeit. Diese Werte sind Prozessmesswerte des lokalen DB-freien Vergleichs und keine Produktions-SLOs.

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
- `npm.cmd run test:local-load` bestand mit 1/10/25/50 simulierten Benutzern und ohne HTTP-/Netzwerkfehler. Im letzten 50er-Lauf lagen Median/P95 bei 100,92/141,70 ms.
- `npm.cmd run test:local-stability` bestand über 60 Sekunden mit 168 Requests, 42 Prozessproben, 0 Fehlern, 28.672 Bytes RSS-Wachstum und -1 Handle-Differenz.

## Weitere Optimierung bewusst zurückgestellt

Die große Widget-Studio-Assetkette und ältere CSS-/JS-Schichten werden erst nach einer visuellen Einzelabnahme konsolidiert. Das schützt bestehende Studio-Flows und entspricht der Master-Regel, keine parallele oder blind gemergte Website aufzubauen. Der Browser-CDP-Host war für eine neue visuelle Messung weiterhin nicht verfügbar; deshalb werden keine echten Gerätewerte behauptet.

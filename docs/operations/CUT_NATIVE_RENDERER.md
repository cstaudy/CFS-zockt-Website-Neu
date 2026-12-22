# Cut Studio – nativer Renderer

Stand: 30.11.2026 · lokaler Arbeitsbaum, kein Deployment

Der Cut-Export ist jetzt technisch bis zur ausdrücklich gestarteten lokalen
Renderer-Grenze umgesetzt:

- `src/tool-jobs.js` legt beim Claim ein begrenztes, accountgebundenes
  `cut_export`-Manifest mit Projekt, Format und Clips im Job ab.
- `launcher/src/native-renderer.js` validiert absolute lokale Eingabe- und
  Ausgabeordner, Clipgrenzen, Dateinamen und das Format.
- FFmpeg wird ohne Shell-Interpolation mit festen Argumenten, `-nostdin`,
  Timeout und Abbruchsignal gestartet. Ausgaben werden nach der Ausführung
  auf eine nichtleere lokale Datei geprüft.
- Der Launcher bietet den nativen Lauf erst nach einem manuellen Claim und
  einer manuellen Auswahl der lokalen Quelldatei und des Ausgabeordners an.
- Bricht die Dateiauswahl ab oder schlägt FFmpeg fehl, wird der bereits
  beanspruchte Job best-effort als `canceled` bzw. `failed` zurückgemeldet;
  dadurch bleibt kein `claimed`-Job absichtlich hängen.
- Die Website erhält keine lokalen Dateipfade und startet keinen Prozess.

Der Contract ist mit `launcher/test/native-renderer.test.mjs` und
`npm --prefix launcher run check` geprüft. Auf dem aktuellen Windows-Rechner
war kein FFmpeg im PATH vorhanden; eine echte Medienausgabe wurde daher nicht
vorgetäuscht und bleibt für die Windows-/FFmpeg-Abnahme offen.

Rollback: neue Renderer-Datei, Launcher-IPC-Vertrag und Manifest-Erweiterung
separat zurücknehmen; bestehende Migrationen und produktive Daten bleiben
unangetastet.

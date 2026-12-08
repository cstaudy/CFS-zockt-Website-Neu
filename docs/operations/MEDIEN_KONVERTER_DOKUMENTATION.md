# CFS Medien-Konverter

## Bedienung

Der Konverter ist unter `/pages/media-converter.html` erreichbar und accountgeschuetzt.

- Bilder werden im Browser als PNG oder WebP erzeugt, vor dem Upload als Vorschau angezeigt und anschliessend als Creator-Asset gespeichert.
- Videos werden zuerst in `user_media` gespeichert und anschliessend nativ ueber die vorhandenen FFmpeg-/FFprobe-Pfade als 16:9 oder 9:16 H.264/AAC-Ausgabe erzeugt.
- Audio wird als eigenes Creator-Asset gespeichert und nativ als MP3 oder WAV konvertiert.
- Fortschritt, Abbruch, Vorschau, Download und Mediathek-Referenz sind Bestandteil des Flows.
- Die Ausgaben bleiben privat. Es gibt keinen Upload zu einem Provider, keinen Streamstart und keine OBS-Schreibaktion.

## Backend-Vertrag

`POST /api/creator/media-converter/convert`

Der Body enthaelt `source_kind` (`media` oder `asset`), `source_id`, `output` und optional `name`. Die Quelle wird immer mit der Creator-Session und dem Konto abgeglichen. Erlaubte Ausgaben sind `video_landscape`, `video_vertical`, `audio_mp3` und `audio_wav`. Bildausgaben bleiben bewusst im Browser, weil dafuer keine native Verarbeitung erforderlich ist.

Der Server validiert FFmpeg und FFprobe, begrenzt den Prozess, prueft die Ausgabe mit FFprobe und registriert sie erst danach in der accountgebundenen Mediathek. Bei Abbruch oder Fehler wird die nicht registrierte Datei entfernt.

## Tests

- `scripts/test-media-converter.mjs`
- `scripts/test-native-render-e2e.mjs` fuer die native FFmpeg-/FFprobe-Abnahme
- `scripts/test-publisher-pipeline.mjs` fuer die bestehende Publisher-Variante und Wiederholbarkeit

Ohne gesetzte `CFS_FFMPEG_PATH` und `CFS_FFPROBE_PATH` bleibt der native Pfad gesperrt und wird nicht als erfolgreich ausgegeben.

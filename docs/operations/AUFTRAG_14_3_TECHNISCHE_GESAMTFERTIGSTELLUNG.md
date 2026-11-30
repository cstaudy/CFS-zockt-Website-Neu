# Auftrag 14.3 – Authentifizierte Browserprüfung und native Medienverarbeitung

Stand: 30.11.2026 · Branch `security/staging-neon-tls-20261125` · lokaler HEAD `99d1431`

## Sicherheitsrahmen

Die Nachweise liefen ausschließlich lokal gegen eine kurzlebige PostgreSQL-18.6-Instanz auf `127.0.0.1`. Verwendet wurden synthetische Konten für Standard, Creator, Beta, zweiten Creator und Admin. Der Adminzugang erfüllte nur in dieser Wegwerf-Datenbank die drei bestehenden Bedingungen: Betreiber-E-Mail, Rolle `admin` und bestätigte E-Mail. Beta-Mitgliedschaft und Admin-Elevation wurden per echter API-/Datenbankinteraktion geprüft.

Es wurden keine produktiven oder Staging-Datenbanken, Providerkonten, Secrets, kostenpflichtigen Dienste, Windows-Dienste oder Systemkonfigurationen verwendet. FFmpeg/FFprobe wurden als lokales, checksum-geprüftes Portable-Paket außerhalb des Repositorys abgelegt. Es gab keinen Push, kein Deployment, keinen Merge nach `main` und keine Historienumschreibung.

## Ergebnisse

| Bereich | Ergebnis | Nachweis |
|---|---|---|
| Authentifizierte API- und UI-Prüfung | PASS | `scripts/test-authenticated-browser.mjs` |
| Admin-Elevation und Beta-Kohorte | PASS | synthetische API-/PG18-Sitzungen |
| Browsermatrix | 408/408 ausgeführt | 51 Seiten, 2 Sitzungen, 4 Viewports |
| Accessibility-DOM-Scope | PASS | 0 sichtbare Controls ohne Namen, 0 Bilder ohne `alt`; kein Screenreader-PASS behauptet |
| Screenshots | PASS | 44 PNGs unter `docs/operations/browser-captures/20261130-authenticated/`; Betreiberadresse wird nicht ausgegeben |
| Responsive Restbefund | PASS | Auftrag-14.4-Korrektur, 408er Matrix ohne Layout-Overflow |
| Native Medienrendering | PASS | synthetisches MP4 mit Bild und Ton, zwei echte Clip-Ausgaben |
| FFprobe/Dekodierung | PASS | H.264/AAC, 1080×1920, 1,52 s je Clip, erneute Dekodierung erfolgreich |
| Abort-/Fehlerpfad | PASS | ungültige Quelle und `AbortController` fail-closed |
| Launcher-Regression | PASS | `npm.cmd --prefix launcher test`, 21/21 |

## Native Renderer

`launcher/src/native-renderer.js` validiert optional über eine lokale FFprobe-Binärdatei. Die Ausführung bleibt `shell:false`, akzeptiert nur absolute lokale Pfade und bekannte Binärnamen, begrenzt Clipanzahl und Laufzeit und prüft Videoausgabe sowie Dateigröße. Ein vorhandener Filterfehler wurde korrigiert: FFmpeg erhält Breite und Höhe jetzt als getrennte Dimensionsausdrücke (`scale=1080:1920` statt `scale=1080x1920`).

`scripts/test-native-render-e2e.mjs` erzeugt lokal ein synthetisches Testvideo mit synthetischem Sinuston, inspiziert die Ergebnisse mit FFprobe und dekodiert sie erneut. Es werden keine Platzhalterdateien als Mediennachweis verwendet.

Die [offizielle FFmpeg-Downloadseite](https://ffmpeg.org/download.html) verlinkt die [Windows-Builds](https://www.gyan.dev/ffmpeg/builds/). Verwendet wurde der verlinkte Release-Essentials-Build 9.1; der Archiv-Hash wurde vor der Extraktion geprüft. Die Binärdateien sind nicht im Repository.

## Browserbericht

Der maschinelle Bericht liegt unter `docs/operations/browser-captures/20261130-authenticated/authenticated-browser-results.json`. Die Aufnahmen stammen aus der laufenden Website, nicht aus einer HTML-Vorschau. Geprüft wurden 1280×900, 1024×768, 768×1024 und 390×844.

Der Accessibility-Scope umfasst sichtbare Bildalternativtexte, sichtbare Formelemente, DOM-Fokusziele, sichtbare Fehlermeldungen und horizontale Layoutbreite. Eine manuelle Screenreader- oder vollständige WCAG-Konformitätsaussage ist ausdrücklich nicht enthalten.

## Offene Grenzen

- Der echte Betreiber-Ledger-/Backup-Abgleich für Migration 026 bleibt Release-Blocker.
- Externe Provider-, Mail-, Google-OAuth-, Twitch-EventSub- und Discord-Freigaben wurden nicht aktiviert.
- OBS bleibt read-only; ein echter OBS-Desktop- und Installerlauf ist nicht freigegeben.
- Android/iOS-native Geräteabnahme und manuelle Screenreader-Abnahme bleiben offen.
- Die beiden Admin-Overflowpunkte aus Auftrag 14.3 wurden in Auftrag 14.4 korrigiert und in der vollständigen 408er Matrix nicht mehr beobachtet.

## Rollback und Sicherung

Die Änderungen sind auf Renderer-, Test-, Dokumentations- und kleine Admin-UI-/CSS-Ergänzungen begrenzt. Bestehende SQL-Migrationen wurden nicht verändert. Der stabile lokale Sicherungspunkt bleibt `C:\Users\cstau\CFS-Zockt-Backups\cfs-zockt-checkpoint-latest`.

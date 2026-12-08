# CFS Zockt – Originaldesign-Arbeitspaket

Stand: 01.12.2026
Ausgangscommit: `35ce236b9ae84cea0ccd57067f9c6aa1d6805370`

## Fehlendes Landschaftsasset: technische Spezifikation

Das benötigte Bild darf ausschließlich Landschaft enthalten. Texte, Logos, Menüs, Buttons, Karten, UI-Rahmen und eingebrannte Kennzahlen sind ausgeschlossen.

| Merkmal | Vorgabe |
|---|---|
| Desktop-Auflösung | mindestens `2880 × 1620 px`; bevorzugt `3840 × 2160 px` für 2×-Darstellung auf einer 1448px-Referenzfläche |
| Desktop-Seitenverhältnis | 16:9 |
| Mobilvariante | mindestens `1440 × 1920 px`, 3:4; separater Zuschnitt statt erzwungenem Desktop-Cover |
| Komposition | dunkler, weiter Vordergrund; Bergkette im mittleren bis unteren Drittel; ruhige obere Zone für Header und Text; keine zentral eingebrannte Wortmarke |
| Berge | markante dunkle Silhouette links und rechts, offene Sichtachse zur Mitte; cyan/blau akzentuierte Kanten |
| See/Horizont | reflektierende Wasserfläche im unteren Drittel, Horizont ungefähr bei 58–65% der Bildhöhe |
| Licht | kühles cyanblaues Gegenlicht beziehungsweise Lichtbogen im oberen rechten Bereich; keine warmen Farbstiche |
| Farbwelt | Marineblau/Schwarz als Basis, Cyan/Blau als Licht, Weiß nur als Reflexion; matte Kontraste, wenig Glow |
| Sicherheitszone | linkes Drittel für helle Texte mit dunkler Lesefläche; rechter Bereich darf ein Markenzeichen als separates HTML-/Bildasset aufnehmen |
| Dateiformat | WebP für die Website, PNG/TIFF nur als verlustarme Masterquelle; sRGB, ohne Metadaten mit personenbezogenen Informationen |
| Aktiver Projektpfad | `assets/img/brand/cfs-site-background-reconstruction-v1.png` |
| Mobile Darstellung | responsiver Zuschnitt des textfreien Masterbilds; kein zweites Motiv erfunden |

Die historische Datei `assets/img/brand/cfs-site-background-r110.webp` ist nicht mehr aktiver Website-Hintergrund. Die Website verwendet die klar als Rekonstruktion bezeichnete Datei `cfs-site-background-reconstruction-v1.png`; die alte abstrakte Szene bleibt ausschließlich im read-only Übergabepaket.

## Logo-Prüfung

Die vorhandenen Varianten wurden unmittelbar angesehen:

- `assets/img/brand/cfs-zockt-mark-clean.png`: bestes verfügbares rundes Markenzeichen als verlustarme PNG-Quelle.
- `assets/img/brand/cfs-zockt-mark-clean-lossless.webp`: byte-/pixelnahe WebP-Auslieferungsvariante für die Website.
- Historische Varianten (`cfs-zockt-mark-original.png`, `cfs-zockt-mark.png`, `cfs-zockt-wordmark-transparent.png`, `cfs-zockt-logo.png`) wurden aus `assets/img/brand/` entfernt; ihre Bestandsnamen bleiben nur in älteren Übergabe-/Vergleichsdokumenten nachvollziehbar.

Die Referenzen zeigen ein rundes CFS-Zeichen neben `cfs_zockt`. Es wurde keine neue Logovariante erstellt. Die aktive Website verwendet ausschließlich `cfs-zockt-mark-clean.png` beziehungsweise dieselbe runde Marke als verlustarme WebP-Auslieferung. Historische PNG-/Wordmark-Dateien sind aus den aktiven Assets entfernt; die Referenzkopien im Übergabepaket bleiben erhalten.

## Schriftprüfung und Proben

Im Repository sind keine lokalen `.woff`, `.woff2`, `.ttf` oder `.otf`-Dateien vorhanden. Die Referenzbilder enthalten keine maschinenlesbare Fontmetadaten. Die typografische Anmutung ist eine klare, geometrische Sans-Serif mit kräftigen Überschriften, hoher x-Höhe, engem Überschriftenabstand und normaler, gut lesbarer Laufweite im Fließtext.

Der tatsächlich aktive reguläre Font-Stack lautet:

```css
"Segoe UI", Inter, ui-sans-serif, system-ui, -apple-system, Roboto, "Noto Sans", Arial, sans-serif
```

Die Referenzbilder zeigen eine geometrische, kräftige Sans-Serif; sie enthalten keine maschinenlesbare Fontmetadaten. Auf Windows wird deshalb zuerst Segoe UI verwendet, mit Inter/system-ui als plattformabhängigem Fallback. Das nähert die Referenzen bei Gewicht, x-Höhe und enger Überschriftenführung an, behauptet aber keine Originalschrift. Es werden keine Fonts aus dem Internet geladen. Die lokale Probenansicht liegt unter `docs/design/ORIGINALDESIGN_FONT_PROBEN.html`.

## Umgesetzte sichere Korrekturen

`assets/css/cfs-original-reference-v1.css` wird durch `assets/js/cfs-shell-v3.js` als letzte gemeinsame Designschicht geladen. Die Korrekturen sind auf eindeutig sichtbare Referenzmerkmale begrenzt:

- öffentliche Navigation: großzügigerer Abstand, ruhiger Header und Cyan-Unterstreichung für die aktive Seite;
- öffentliche Hero-Fläche: referenznahe Höhe, Textbreite, Buttonradius und Cyan-/Blau-Primärgradient;
- Karten und Panels: dünne Cyanlinie, ruhige Marinefläche, 12px-Radius, keine schwere Glow-Schicht;
- Creator-Sidebar: stabile Referenzbreite und heller, cyanbetonter aktiver Eintrag;
- Creator-Hero: vorhandenes Websitebild wird sichtbar als atmosphärische Fläche genutzt, ohne es als fehlendes Originalbild auszugeben;
- Fokuszustände: sichtbarer Cyan-Fokus für Tastaturbedienung;
- Mobile: schmalere Shell, kleinere Navigation und ein eigenständiger vertikaler Hero-Fluss.

Funktionen, Datenmodelle, APIs, Migrationen, Guide, CFS AI, Streamdesignkataloge, Provider und OBS wurden nicht verändert.

## Offene Freigabeentscheidungen

1. Freigabe des tatsächlichen Berg-/See-Originals und der vorgesehenen beiden Auslieferungsvarianten.
2. Freigabe einer lizenzierten Originalschrift oder eines konkreten lizenzierten Ersatzes.
3. Bestätigung, dass eingebrannte Referenztexte und Kennzahlen Illustrationen bleiben und nicht als reale Websitewerte übernommen werden.

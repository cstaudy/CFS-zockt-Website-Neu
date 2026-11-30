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
| Vorgesehener Projektpfad | `assets/img/brand/cfs-site-background-original.webp` |
| Mobile Projektpfad | `assets/img/brand/cfs-site-background-original-mobile.webp` |

Die vorhandene Datei `assets/img/brand/cfs-site-background-r110.webp` wird nicht umbenannt oder überschrieben. Sie ist die derzeit verwendete, aber visuell abweichende abstrakte CFS-Szene.

## Logo-Prüfung

Die vorhandenen Varianten wurden unmittelbar angesehen:

- `assets/img/brand/cfs-zockt-mark-clean.png`: bestes verfügbares rundes Markenzeichen als verlustarme PNG-Quelle.
- `assets/img/brand/cfs-zockt-mark-clean-lossless.webp`: byte-/pixelnahe WebP-Auslieferungsvariante für die Website.
- `assets/img/brand/cfs-zockt-mark-original.png`: historische/ursprüngliche runde Variante, im aktuellen Shell-Lockup nicht die bevorzugte Auslieferung.
- `assets/img/brand/cfs-zockt-mark.png`: weitere vorhandene runde Variante.
- `assets/img/brand/cfs-zockt-wordmark-transparent.png`: vorhandene transparente Wortmarke für Shell-/Footer-Lockups.
- `assets/img/brand/cfs-zockt-logo.png`, `assets/img/logo-header.png`, `assets/img/logo-footer.png`: zusätzliche historische bzw. kontextgebundene Logo-Dateien.

Die Referenzen zeigen ein rundes CFS-Zeichen neben `cfs_zockt`. Es wurde keine neue Logovariante erstellt. Die praktische CSS-Korrektur verwendet weiterhin die vorhandenen, freigegebenen Mark-/Wortmarken-Dateien.

## Schriftprüfung und Proben

Im Repository sind keine lokalen `.woff`, `.woff2`, `.ttf` oder `.otf`-Dateien vorhanden. Die Referenzbilder enthalten keine maschinenlesbare Fontmetadaten. Die typografische Anmutung ist eine klare, geometrische Sans-Serif mit kräftigen Überschriften, hoher x-Höhe, engem Überschriftenabstand und normaler, gut lesbarer Laufweite im Fließtext.

Der aktuelle lizenzneutrale Fallback bleibt:

```css
Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif
```

Geeignete, aber noch nicht freigegebene Kandidaten sind Inter, Manrope und DM Sans, jeweils nur nach Lizenz-/Assetfreigabe. Keine dieser Alternativen wird als Originalschrift bezeichnet oder automatisch aus dem Internet geladen. Die lokale Probenansicht liegt unter `docs/design/ORIGINALDESIGN_FONT_PROBEN.html`.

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

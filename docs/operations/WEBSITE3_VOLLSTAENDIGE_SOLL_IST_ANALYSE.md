# Website 3 – vollständige Soll-Ist-Analyse

Stand: 30.11.2026  
Repository: `cstaudy/CFS-zockt-Website-Neu`  
Branch: `security/staging-neon-tls-20261125`  
Lokaler HEAD: `99d1431`  
Auftragsart: ausschließlich Bestandsaufnahme nach Auftrag 14.5

## Zusammenfassung für den Auftraggeber

**Fortschreibung:** Auftrag 14.6.2 hat den historischen 31/16/496-Streamdesignbestand vollständig aus dem aktiven Website-Umfang entfernt. Die folgenden historischen Zählungen und Schlussfolgerungen zur früheren Assetlage bleiben als Vergleichsnachweis bestehen; für den aktuellen Produktumfang gelten der Entfernungstest und `docs/operations/AUFTRAG_14_6_2_FINALER_ENTWICKLUNGSABSCHLUSS.md`.

Der aktuelle Checkout ist eine umfangreiche Website-3-Codebasis mit öffentlicher Website, Account-/Admin-Bereichen, Creator Suite, mehreren Studios, Provider-Verträgen, PostgreSQL-Migrationen und einem Windows-Launcher. Die lokale technische Regression ist weit fortgeschritten und die isolierte PostgreSQL-18-, Medien- und Launcher-Prüfung aus Auftrag 14.4 liegt als Nachweis vor.

Die ursprüngliche Gesamtvision ist trotzdem nicht vollständig erfüllt. Hauptgründe sind fehlende echte Provider-/Geräteabnahmen, die offene Zielprüfung für Migration 026, die bewusst read-only gehaltene OBS-Anbindung, die deaktivierte Billing-/Commerce-Strecke, fehlende nachgewiesene Original-Streamdesignpakete und offene manuelle Accessibility-/Native-Abnahmen. Die Website darf daher nicht als produktionsfertig oder als vollständig entsprechend dem Gesamtplan bezeichnet werden.

Diese Analyse hat keine Produktdateien, Migrationen, Designs oder Funktionen verändert. Die separate Haushalts-App wurde nicht untersucht und bleibt außerhalb der Projektgrenze.

## Untersuchungsgrundlage und Grenzen

Ausgewertet wurden die verbindlichen Projektanweisungen, Entwicklungs- und Abnahmepläne, vorhandenen Funktions- und Creator-Matrizen, Provider-Dokumentation, Designkataloge, Referenzbilder, aktuelle HTML-/JavaScript-/CSS-/Backend-Dateien, Migrationen, Tests, lokale Abnahmereports und die Git-Historie. Historische Archive bleiben Vergleichsquellen und wurden nicht zur Überschreibung verwendet.

Nicht durchgeführt wurden: neue Funktionalität, Designänderungen, Fehlerkorrekturen, Migrationen, externe Provider-Logins, produktive oder bestehende externe Datenbankzugriffe, Billing, Deployment, Push, Merge und Gesamtabnahme. OBS wurde nur anhand der vorhandenen read-only-Verträge und der dokumentierten fehlgeschlagenen Realverbindung bewertet.

## Aktueller Bestand

| Gegenstand | Nachgewiesener Ist-Stand |
|---|---|
| Reguläre Website-Seiten | `index.html` plus 50 Dateien unter `pages/` = 51 Seiten |
| Technische HTML-Oberflächen | Launcher-Renderer, Widgets, Runtime, TikTok-Callback und OBS-Probe; nicht als reguläre Referenzseiten gezählt |
| Backend | `server.js`, `src/`, Provider- und Creator-Services, accountgebundene Routen |
| Datenbank | 35 vorhandene SQL-Migrationen, 001–035; keine externe DB geöffnet |
| Streamdesign-Katalog | 31 katalogisierte Designwelten, je 16 benannte Varianten |
| Streamdesign-Dateien | 496 WebP-Vorschauen; 32 unterschiedliche SHA-256-Bildinhalte |
| Browsernachweis | 408/408 synthetische authentifizierte Rollen-/Viewport-Ergebnisse, 0 Accessibility-Fehler, 0 Screenshot-Fehler, kein Overflow-Datensatz |
| Sonstige lokale Nachweise | Root-Regression PASS, Projektgrenzen PASS, PG18-Loopback-Lauf PASS, native H.264/AAC-Ausgabe PASS, Launcher 21/21 PASS |
| Git-Zustand | HEAD `99d1431`; Arbeitsbaum mit 110 Statuszeilen uncommitted; kein neuer Commit in diesem Auftrag |

Der Browsernachweis prüft Bedienbarkeit, DOM-Accessibility und Layoutbreite synthetisch. Er ist kein vollständiger manueller Screenreader-, Markenvergleich-, Provider-, Geräte- oder Produktionsnachweis.

## Statusmodell

Die Matrizen verwenden ausschließlich die vorgegebenen Kategorien:

| Kategorie | Bedeutung |
|---|---|
| A | vollständig vorhanden und technisch nachgewiesen |
| B | implementiert, externe Realabnahme offen |
| C | teilweise implementiert |
| D | nur vorbereitet |
| E | nicht vorhanden |
| F | Originalasset fehlt |
| G | externe Machbarkeitsgrenze |
| H | bewusst pausiert |
| I | nicht im freigegebenen Umfang |
| J | nicht ausreichend nachgewiesen |

## Soll-Ist-Befund nach Funktionsbereich

### Öffentliche Website und Navigation

Startseite, rechtliche Seiten, Games-/PlayStation-Projektion, Community-/Provider-Status, Shopkatalog und neutrale Fehler-/Nicht-verfügbar-Zustände sind im Code vorhanden. Die 51 regulären Seiten verwenden wiederkehrende Navy-/Cyan-/Weiß-Komponenten und das freigegebene Referenzsystem, aber viele Seiten laden zusätzlich ältere, versionsweise gewachsene CSS-Schichten. Eine vollständige visuelle Einzelprüfung gegen alle sechs Referenzbilder ist nicht nachgewiesen. Deshalb werden Seiten in der Designinventur nicht pauschal als vollständig gleich gestaltet bewertet.

Die aktuellen Nachweise belegen responsive Layoutprüfungen bei 320, 375, 390, 430, 768, 1280 und 1920 px für priorisierte öffentliche Ansichten sowie 51 × 4 Viewports × 2 synthetische Rollen im authentifizierten Browserlauf. Das ist ein technischer Layoutnachweis, kein Ersatz für die noch ausstehende gemeinsame Design- und Nutzungsabnahme.

### Creator Dashboard, Suite und Studios

Dashboard, Projektverwaltung, Versionierung/CAS, Quoten, private Entwürfe, Vorschauen, signierte öffentliche Ausgaben und accountgebundene Creator-Routen sind technisch angelegt und umfangreich regressionsgeprüft. Die Studios sind dennoch nicht alle vollständig: insbesondere native Schnitt-/Renderfunktionen, Live-Audio, echte Storage-/Gerätewege, vollständige Originaldesignpakete und manuelle End-to-End-Abnahmen fehlen oder sind bewusst pausiert. Die Detailbewertung steht in `docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv` und der Soll-Ist-Matrix.

### Provider

Twitch, TikTok, YouTube, Discord, PlayStation und OBS besitzen unterschiedliche Reifegrade. Lokale HTTP-/OAuth-/Token-/Fallback-Verträge sind kein Beleg für eine echte Verbindung mit Betreiberzugang. Twitch und TikTok sind technisch weiter als YouTube und Discord; PlayStation ist ein sicherer Import-/Launcher-Vertrag, keine nachgewiesene automatische PSN-Direktanbindung. OBS bleibt ausdrücklich read-only.

### Account, Sicherheit und Administration

Registrierung, Login, Sessions, E-Mail-Verifizierung, Passwort-Recovery, MFA, Account-Export/-Löschung, Rollenprüfung, Admin-Elevation, Audit-/Creator-Admin-Verträge und Schutz gegen fremde Accounts sind technisch vorhanden und lokal synthetisch geprüft. Passkeys sind in dieser Installation nicht aktiviert. E-Mail-, Geräte-, externe Provider- und manuelle Sicherheitsabnahmen stehen noch aus. Schreibende Admin- und Shop-/Release-Aktionen bleiben durch Bestätigungspflichten bzw. Betriebsgrenzen geschützt.

### Shop, Produkte und Commerce

Katalog-, Produkt-, Rechte-, Bundle- und Admin-Fabrik-Verträge sind vorhanden. Die technische Commerce-/Billing-Vorbereitung darf nicht mit einem vollständigen Shop verwechselt werden: kostenpflichtige Planwechsel, Checkout, echte Käufe und Auslieferung sind deaktiviert bzw. nicht freigegeben. Die vorhandenen Streamdesign-Dateien sind überwiegend Vorschauen; vollständige, lizenzgeprüfte und exportierbare Produktpakete sind nicht nachgewiesen.

### Datenbank und Infrastruktur

Die Migrationen 001–035 und isolierte PostgreSQL-18-Läufe wurden lokal bzw. im Testpfad geprüft. Backup/Restore, Prüfsummen, Legacy-Baseline, Account-Isolation, Concurrency und Integritätsverträge sind nachgewiesen. Die Zielprüfung für Migration 026 sowie eine externe oder produktionsnahe Gesamtabnahme bleiben Release-Blocker. Es wurden keine produktiven oder bestehenden externen Datenbanken geöffnet.

## Design- und Assetbefund

Das gemeinsame Referenzsystem, Markenlogo und ein dunkler Berg-/See-Hintergrund liegen vor und werden im Projekt referenziert. Die regulären Seiten sind nicht als einheitlich vollständig abgenommen: die konkrete Abweichung entsteht vor allem durch seit Jahren gewachsene, seitenabhängige CSS-/JS-Schichten, technische Sonderseiten und noch nicht vollständig verglichene Komponentenzustände. Technische Runtime-/Widget-/Launcher-Seiten werden nach ihrer Funktion beurteilt, nicht als Marketingseiten.

Die Designkatalogdatei enthält 31 Motivwelten und 16 Variantennamen pro Welt. Unter `assets/img/cfs-original-design-previews/` liegen 496 WebP-Dateien, deren Hashprüfung nur 32 verschiedene Bildinhalte ergibt. Im Checkout ist kein vollständiges animiertes Originalarchiv mit eigenständigen Overlays, Alerts, Szenen und Exportpaketen nachgewiesen. Daher sind 0 vollständig nachgewiesene, produktionsverwendbare Designwelten und 0 vollständig exportierbare Designpakete aus diesem Assetbestand ableitbar; die 496 Dateien werden korrekt als Vorschauen und nicht als 496 einzigartige Originalmotive geführt.

## Nachweise und offene Grenzen

- `docs/operations/AUFTRAG_14_4_TECHNISCHER_ABSCHLUSS.md`: lokaler Abnahmekandidat, aber keine Gesamtabnahme.
- `docs/operations/BROWSER_ABNAHME_20261130.md` und `docs/operations/browser-captures/20261130-authenticated/`: synthetische Browser-/Screenshotnachweise.
- `docs/operations/GESAMTABNAHME_MASTERPLAN.md`: technische Abnahmematrix mit offenen externen und manuellen Gates.
- `docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv`: Studio- und Persistenzbefund.
- `docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md`: Provider-Soll und lokale Grenzen.
- `codex_handover/designkatalog/31_hauptdesigns_motive.csv`: verbindlicher Motivkatalog.
- `codex_handover/referenzbilder/01_startseite.png` bis `06_admin_bereich.png`: visuelle Freigaben; keine zusätzliche Bildsuche verwendet.

## Abschlussfragen 1–32

1. **Was war ursprünglich insgesamt geplant?** Eine vollständige CFS-Zockt Website 3 mit öffentlicher Community-/Gaming-Seite, sicheren Accounts, Creator Dashboard/Suite, Studios und Designbibliothek, Provider-Integrationen, PlayStation-/Launcher-/OBS-Unterstützung, Shopvorbereitung, Administration, PostgreSQL-Persistenz, responsive Referenzoptik und dokumentierter technischer Abnahme.
2. **Was haben wir aktuell tatsächlich?** Eine umfangreiche lokale Website- und Backend-Codebasis mit 51 regulären Seiten, Creator-/Admin-/Account-Funktionen, 35 Migrationen, lokalen Provider-/Security-Verträgen, 496 Vorschauen, Launcher-Code und synthetischen Nachweisen. Externe Verbindungen, produktive Daten und vollständige Originaldesignpakete sind nicht nachgewiesen.
3. **Welche Funktionen sind vollständig fertig?** Lokal technisch nachgewiesen sind Kernbereiche der öffentlichen Navigation, Auth-/Recovery-/MFA-Verträge, Projekt-/Versions-/Quota-Verträge, viele Creator-Studio-Verträge, Provider-Fallbacks, PG18-Testläufe, Backup-/Restore-Teststrecke, native Testausgabe, Projektgrenzen und Launcher-Vertragstests. „Fertig“ gilt hier nur im jeweiligen lokalen Nachweisumfang.
4. **Welche sind teilweise fertig?** Authentifizierte praktische Website-/Studio-Abnahme, Provider-Livefunktionen, PlayStation-Darstellung jenseits des Imports, native Medien-/Exportlebenszyklen, Shopproduktbereitstellung, Admin-/Beta-/Release-End-to-End und visuelle Einheitlichkeit.
5. **Welche sind nur vorbereitet?** YouTube-OAuth-Realbetrieb, Discord-Serverdaten, externe Mail-/Providerabnahmen, Windows-Installer/Update, echte OBS-Verbindung, vollständige Commerce-Auslieferung und Teile der Originaldesignpakete.
6. **Welche fehlen vollständig?** Nachgewiesene vollständige Original-Streamdesignarchive, vollständige animierte Designpakete, eine freigegebene produktive Commerce-/Billing-Strecke, aktive Passkeys sowie nicht freigegebene Provider wie Instagram, Facebook und Kick.
7. **Haben alle Seiten das gleiche vorgesehene Design?** Nein, das ist nicht vollständig nachgewiesen. Gemeinsame Bausteine sind vorhanden, aber seitenabhängige ältere CSS-Schichten und technische Sonderseiten bestehen fort.
8. **Welche Seiten weichen ab?** Sicher als Sonder-/abweichende Funktionsseiten einzuordnen sind `pages/branding-test.html`, `pages/design-vorschau.html`, `pages/website-abnahme.html`, `pages/system-check.html`, `pages/technical-status.html`, `pages/error.html`, die rechtlichen Seiten sowie die technischen Runtime-/Widget-/Launcher-Seiten. Bei den übrigen Seiten ist der exakte Referenzvergleich noch offen und in der Designinventur als J/C geführt.
9. **Welche Originalbilder fehlen?** Die vollständigen Originalmotive der 31 Designwelten, Animationen und die dazugehörigen Szene-/Overlay-/Alert-/Webcam-Dateien sind nicht nachgewiesen.
10. **Welche sonstigen Assets fehlen?** Nachgewiesene vollständige Produktdateien, animierte Exportmedien, lizenzgeprüfte Shoppakete, Audio-/Video-Originale und ein vollständiges natives Assetarchiv fehlen oder sind nicht ausreichend belegt. Vorhandene WebP-Vorschauen ersetzen diese nicht.
11. **Wie viele vollständige Streamdesigns haben wir?** 0 vollständig nachgewiesene, produktionsverwendbare Designwelten; 31 Katalogeinträge und Vorschauen sind vorhanden.
12. **Wie viele verwendbare Farbvarianten haben wir?** 0 vollständig als eigenständige, exportierbare Produktvarianten nachgewiesen; 16 Variantennamen je Katalogwelt und 496 Vorschau-Dateien sind vorhanden.
13. **Wie viele der vorgesehenen 496 Kombinationen sind tatsächlich verwendbar?** 0 als vollständige Designpakete nachgewiesen. 496 Vorschau-Dateien existieren, aber nur 32 unterschiedliche Bildinhalte.
14. **Welche Designpakete sind vollständig exportierbar?** Kein vollständiges Originaldesignpaket ist im aktuellen Assetnachweis belegt. Lokale Builder-/Bundle-Exporte können technische Vorschau-/Manifestpakete erzeugen, nicht automatisch das fehlende Originalarchiv.
15. **Welche Creator-Studios sind vollständig?** Kein Studio ist für die gesamte ursprüngliche Produkt- und Realabnahmekette vollständig. Lokal am weitesten sind Stream Studio, Widget Studio, Scene Studio, Stream Maker und Universal Builder bei ihren Vertrags-/Vorschaufunktionen; jeweils mit den in der Studio-Matrix genannten Grenzen.
16. **Welche Studio-Funktionen fehlen?** Native Renderer-/Exportlebenszyklen, echte Storage-/Geräteabnahmen, vollständige Designassets, Live-Audio/Mixer, echte OBS-/Providerkopplung, teils Wiederherstellung/End-to-End und manuelle Browserabnahmen.
17. **Was funktioniert bei Twitch?** OAuth-/Status-/Content-/Disconnect-/Sync-Routen, sichere Projektion, lokale Verträge und read-only öffentliche Datenpfade sind vorhanden. Echte App-, Token-, Refresh-, EventSub-, Quota- und Liveabnahme bleiben offen.
18. **Was funktioniert bei TikTok?** OAuth-/Callback-, Status-, Content-, Sync- und Trennungswege sowie neutrale öffentliche Videofallbacks sind vorhanden. Echte Providerfreigabe, Quota, Live-/Eventdaten und Realabnahme fehlen.
19. **Was funktioniert bei YouTube?** Öffentliche Read-only-Projektion, Creator-Status-/Content-/Sync-/Visibility-Verträge und OAuth-Routen sind vorbereitet bzw. lokal getestet. Google-OAuth, echte Tokens, Quota und Realabnahme sind offen.
20. **Was funktioniert bei Discord?** Community-Verlinkung und öffentliches Widget-Read-Model mit neutralem Fallback sind vorhanden. Echte Serverkonfiguration, aktuelle Mitglieder-/Onlinezahlen und Realabnahme sind offen; Discord-OAuth-Login gibt es nicht.
21. **Was funktioniert bei PlayStation?** Sichere Launcher-/Importverträge, Vorschau, Bestätigung, Speicherung und öffentliche Projektion sind vorhanden. Eine automatische autorisierte PSN-Direktquelle und vollständiger automatischer Katalogabgleich sind nicht nachgewiesen.
22. **Welche weiteren Plattformen fehlen?** Instagram, Facebook, Kick, Custom RTMP und Multi-Publisher sind nicht als freigegebene vollständige Website-3-Funktionen vorhanden; nicht freigegebene Teile bleiben pausiert oder außerhalb des Umfangs.
23. **Was funktioniert beim Windows-Launcher?** Electron-Main/Preload/Renderer, IPC-Grenzen, safeStorage-Vertrag, Gerätebindung, Heartbeat, Widerruf, Job-Claim, native Renderstrecke und PlayStation-Importverträge sind lokal geprüft. Installer, Update, Zielgerät- und vollständige externe Abnahme fehlen.
24. **Was funktioniert bei OBS?** Read-only-Verträge, URL-/Origin-Prüfung, Allowlist, Status-/Szenen-/Quellenprojektion und Fehler-/Secret-Redaction sind vorhanden. Der echte WebSocket-/Desktoplauf ist nicht erfolgreich nachgewiesen; Schreiboperationen bleiben verboten.
25. **Ist der Shop vollständig?** Nein. Katalog, Rechteprüfung, Produktentwürfe und technische Verwaltung sind vorhanden; Billing, Checkout, Käufe und vollständige Auslieferung sind deaktiviert oder offen.
26. **Sind alle vorgesehenen Produkte und Dateien vorhanden?** Nein. Vorschauen und Katalogeinträge sind vorhanden, vollständige Original-, Animations-, Export- und lizenzierte Produktdateien nicht ausreichend belegt.
27. **Sind Account und Administration vollständig?** Lokal technisch weitgehend abgesichert, aber nicht vollständig realabgenommen. Passkeys sind nicht aktiviert; Mail-, Geräte-, Provider-, manuelle Browser- und Releaseabnahmen stehen offen.
28. **Welche Sicherheitslücken oder Blockaden bestehen?** Die Analyse weist keine neu bestätigte Sicherheitslücke aus. Blockaden sind vor allem fehlende externe Nachweise, Migration-026-Zielprüfung, fehlende Originalassets, nicht aktivierte Passkeys, OBS-/Windows-/Provider-Realabnahmen und deaktiviertes Billing. Die bestehende Arbeitsbaumverschmutzung ist ein Übergaberisiko, kein Anlass für eine automatische Bereinigung.
29. **Welche Funktionen benötigen ausschließlich noch echte Realabnahme?** Vor allem bereits lokal vertragsgeprüfte Browser-/Studioflüsse, Providerzugänge, E-Mail-/OAuth-Flows, Windows-/Electron-/safeStorage-/Gerätelauf, OBS read-only, PlayStation-Import am Zielgerät und manuelle Tastatur-/Screenreaderprüfung. Technisch fehlende Assets oder Funktionen werden dadurch nicht fertig.
30. **Welche Entwicklungsarbeiten müssen vor der Gesamtabnahme durchgeführt werden?** Fehlende Originalassets klären, ausstehende technische Lücken je Studio schließen oder bewusst abgrenzen, Migration-026-Zielprozess freigeben, Release-/Rollbackpaket vervollständigen, offene Browser-/A11y-/Native-Verträge organisatorisch vorbereiten und Provider-/Gerätetestkonten bereitstellen.
31. **Welche ursprünglichen Unterlagen fehlen?** Ein vollständiges Originaldesign-/Animationsarchiv, belastbare Produkt-/Lizenzlisten, vollständige Provider-/Quota-/OAuth-Freigaben, verbindliche Windows-Installer-/Update-Spezifikation, vollständige externe Abnahmeprotokolle und teilweise die nachweisbare ursprüngliche Priorisierung einzelner später erwogener Plattformen fehlen im Checkout.
32. **Ist die Website entsprechend dem ursprünglichen Gesamtplan fertig?** Nein. Sie ist ein umfangreicher lokaler technischer Abnahmekandidat, aber der Gesamtplan ist wegen offener Realabnahmen, Assets, bewusster Pausierungen, Commerce-/Providergrenzen und Release-Blockern nicht vollständig erfüllt.

## Verbindliche Folgeunterlagen

- Funktionsmatrix: `docs/WEBSITE3_SOLL_IST_FUNKTIONSMATRIX.csv`
- Design-/Assetinventar: `docs/WEBSITE3_DESIGN_ASSET_INVENTAR.csv`
- Streamdesignmatrix: `docs/STREAMDESIGNS_VOLLSTAENDIGKEITSMATRIX.csv`
- Providermatrix: `docs/PROVIDER_FUNKTIONSVOLLSTAENDIGKEIT.csv`
- Technische Restarbeiten: `docs/operations/WEBSITE3_OFFENE_ENTWICKLUNGSARBEITEN.md`
- Echte Realabnahmen: `docs/operations/WEBSITE3_OFFENE_REALABNAHMEN.md`


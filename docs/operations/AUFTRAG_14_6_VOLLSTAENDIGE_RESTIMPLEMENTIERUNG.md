# Auftrag 14.6 – technische Restimplementierung

Stand: 30.11.2026  
Repository: `cstaudy/CFS-zockt-Website-Neu`  
Branch: `security/staging-neon-tls-20261125`  
Lokaler HEAD: `99d1431`

## Ergebnis in Kürze

Ein unabhängiges, sicher umsetzbares Paket aus der 14.5-Soll-Ist-Analyse wurde implementiert: Der vorhandene Designbestand wird in Datenmodell, Galerie, Creator-Import, Status-API und Download-Gate jetzt ausdrücklich als **Vorschaukatalog ohne bestätigte Originalpakete** behandelt. Die fehlenden Originalassets werden weder simuliert noch als verfügbar behauptet.

Der Gesamtauftrag 14.6 ist damit **nicht vollständig abnahmefähig**. Die technische Umsetzung wurde begonnen und geprüft; mehrere externe oder ausdrücklich gesperrte Abnahmeschritte bleiben offen. Es wurde kein Commit erstellt, nichts gepusht, kein Merge durchgeführt und keine produktive oder externe Datenbank geöffnet.

Die nachfolgende Auftraggeberentscheidung 14.6.2 entfernt die vorgefertigten Streamdesignpakete vollständig aus dem aktiven Umfang. Der zuvor offene Originalasset-Blocker entfällt deshalb; die historische Evidenz bleibt ausschließlich archiviert.

Für den aktuellen Stand ist der Abschlussbericht `AUFTRAG_14_6_2_FINALER_ENTWICKLUNGSABSCHLUSS.md` maßgeblich. Die nachfolgende Umsetzungstabelle beschreibt den historischen Zwischenstand vor dieser Scope-Entfernung.

Die separate Haushalts-App wurde in diesem Auftrag nicht bearbeitet und nicht in die CFS-Zockt-Codebasis übernommen.

## Umgesetztes Paket

| Bereich | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Designkatalog | 31 Designwelten und 496 Varianten konnten wie vollständige Originaldesigns wirken | Metadaten kennzeichnen `preview_only`, fehlendes Archiv und fehlende Downloadpakete explizit | `assets/data/original-design-catalog-v32065.json` |
| Galerie | Untertitel enthielt „Originalarchiv · Vorschau“ ohne klare Verfügbarkeitsaussage | Alt-Texte und Untertitel nennen eine Katalogvorschau; das Originalarchiv wird als nicht bestätigt ausgewiesen | `assets/js/cfs-design-gallery-r13.js` |
| R90-Import | Creator-UI stellte PNG-Ebenen nach Login grundsätzlich in Aussicht | UI meldet, dass Original-PNG-Ebenen in diesem Checkout nicht bestätigt sind; bestehende Auswahl- und Sicherheitslogik bleibt erhalten | `assets/js/cfs-r90-original-import.js` |
| Status-API | Status lieferte keine vollständige maschinenlesbare Trennung der Assetarten | API liefert Vorschau-, Original- und Paketstatus sowie 496/32-Evidenzwerte | `server.js` |
| Original-Layer-API | Nicht implementierte Route konnte wie eine nur noch zu aktivierende Funktion wirken | Authentifizierte Route antwortet bei fehlendem Archiv explizit mit `503 ORIGINAL_DESIGN_ASSETS_UNAVAILABLE`; keine synthetischen Ebenen | `server.js` |
| Download-Gate | Client prüfte einen nicht vom Status-Contract gelieferten Feldnamen | Download wird ausschließlich bei `download_packages_available === true` aktiviert; aktuell bleibt er gesperrt | `assets/js/r88-original-design-readiness.js` |
| Regression | Assetumfang war nur über allgemeine Inventur belegt | Neuer Test prüft 496 Vorschauen, 32 Hashinhalte, Metadaten und Sperrpfade | `scripts/test-original-design-evidence.mjs` |

Der Entfernungstest ist Bestandteil von `npm.cmd run check`. Die aktuelle Funktionsmatrix weist den historischen Katalog als entfernt aus: aktive Kataloge, Vorschauen, Paketdownloads und Original-Layer-Importe sind nicht mehr vorhanden; eigene Uploads, Creator-Bundles, Builder-Export und technischer Shop bleiben erhalten.

## Prüfung und Testergebnisse

In diesem Umsetzungsschritt erfolgreich:

- `node --check server.js`
- `node --check assets/js/universal-builder.js`
- `node --check assets/js/widget-studio.js`
- `node scripts/test-original-design-evidence.mjs`
- `npm.cmd run check` – erfolgreich, einschließlich des neuen Evidenztests
- `git diff --check` – keine inhaltlichen Whitespace-Fehler; vorhandene Zeilenendewarnungen sind rein CRLF/LF-bezogen

Der aktuelle Entfernungstest meldet: aktive Kataloge, Vorschauen, Paket- und Importangebote entfernt. Der Vorher-Bestand ist separat mit SHA-256 archiviert.

Aus der bestehenden 14.4/14.5-Evidenz bleiben zusätzlich dokumentiert:

- 51 HTML-Seiten und vollständige lokale Assetprüfung
- authentifizierte Browsermatrix 408/408 PASS für den damaligen 14.5-Stand; sie ist kein aktueller Nachweis der entfernten Seiten
- keine gemeldeten Accessibility-Fehler und keine Layout-Overflow-Aufzeichnungen in dieser Matrix
- isolierter PostgreSQL-18-Loopback-Lauf mit Migrationen 001–035, Backup/Restore-, Checksum- und Digest-Prüfung
- Launcher-Prüfung 21/21 PASS
- Projektgrenzenprüfung PASS
- Provider-, Creator-, Admin-, Shop-, Widget-, Scene-, Stream-Maker- und Sicherheitsverträge im Root-Check PASS

Das lokale Windows-System kann die Bash-/Docker-Teile des PostgreSQL-18-Backup-Refusal-Tests nicht ausführen; diese bleiben CI-seitig erforderlich. Das ist kein produktiver Datenbankzugriff.

## Noch offen und nicht eigenmächtig aktiviert

1. **Originaldesigns:** Die vorgefertigten Streamdesignpakete, Kataloge, Vorschauen, Shopprodukte und Original-Layer-Importe sind durch Auftrag 14.6.2 aus dem aktiven Umfang entfernt. Es ist keine neue Assetfreigabe für diesen Umfang erforderlich.
2. **Creator-Integration:** Eigene Medien, Uploads, Creator-Bundles, Builder-Export und technische Shop-Infrastruktur bleiben aktiv; eine erneute Prüfung betrifft nur diese eigenen Werkzeuge, nicht ein fehlendes Originalarchiv.
3. **Zwei-AVD-Szenarien:** Konkurrierende Änderungen, Konfliktlösung, Offline-Replay, Löschsynchronisierung, Rechteentzug und Haushaltstrennung wurden in diesem Schritt nicht als reale Zwei-AVD-Abnahme ausgeführt. Sie benötigen zwei lokale Testinstanzen mit kontrollierter Testdatenbasis.
4. **Externe Provider:** TikTok, Twitch, YouTube, Discord, OBS und Launcher-Bridge bleiben ohne echte freigegebene Testkonten bzw. Geräte in den dokumentierten Vertrags-/Readiness-Zuständen. Keine echten Zugangsdaten wurden verwendet.
5. **Datenbankfreigabe:** Keine externe oder produktive Datenbank wurde geöffnet. Migration 026 bleibt der separate Release-Blocker; bestehende Migrationen wurden nicht verändert und es wurde keine Migration ausgeführt.
6. **Shop und Commerce:** Produktive Käufe, Billing, Checkout und kostenpflichtige Aktivierung bleiben absichtlich deaktiviert.
7. **Manuelle visuelle Abnahme:** Echte Screenshots der laufenden Website und der Creator-Ansichten bleiben für die Gesamtabnahme offen. Sie müssen die aktuelle Website prüfen; historische Originaldesign-Screenshots sind kein neuer Funktionsnachweis.

## Sicherheits- und Projektgrenzen

- Keine echten Finanzdaten, privaten Haushaltsdaten oder Secrets wurden ausgegeben oder verwendet.
- Keine Datenbanktabellen wurden gelöscht, keine Migration zurückgesetzt und keine Git-Historie umgeschrieben.
- Kein Deployment, Push, Merge nach `main` oder produktive Aktivierung.
- Keine erfundenen Originaldesigns, Animationen, Provider-Ergebnisse oder Abnahmeergebnisse.
- Die Haushalts-App ist kein Bestandteil dieses Projekts; die Bereinigung und Trennung bleibt durch die vorhandenen Projektgrenzen-Dokumente abgesichert.

## Arbeitsbaum und Rollback

Der Arbeitsbaum war bereits vor diesem Paket umfangreich uncommitted. Der aktuelle HEAD blieb unverändert bei `99d1431`; dadurch ist kein sicherer globaler Rollback per Reset zulässig. Das neue Paket ist auf folgende Änderungen begrenzt:

- `assets/data/original-design-catalog-v32065.json`
- `assets/js/cfs-design-gallery-r13.js`
- `assets/js/cfs-r90-original-import.js`
- `assets/js/r88-original-design-readiness.js`
- `server.js`
- `scripts/test-original-design-evidence.mjs`
- `package.json`
- `docs/WEBSITE3_SOLL_IST_FUNKTIONSMATRIX.csv`
- `docs/operations/WEBSITE3_OFFENE_ENTWICKLUNGSARBEITEN.md`

Bei einem gezielten Rückbau sind ausschließlich diese Hunks anhand der lokalen Diff-Ansicht rückgängig zu machen; die übrigen bereits vorhandenen Änderungen dürfen nicht überschrieben werden. Vor einem späteren Commit ist der gesamte Arbeitsbaum erneut zu sichten und der Commit-Inhalt ausdrücklich freizugeben.

## Empfehlung für die nächste Abnahme

Dieses Paket kann als **technisch geprüftes Teilpaket „ehrliche Originaldesign-Evidenz“** übernommen werden. Eine gemeinsame Gesamtabnahme von Auftrag 14.6 sollte erst nach Assetfreigabe, Zwei-AVD-Ausführung, manueller Browser-/Accessibility-Nachprüfung und den offenen externen/CI-Gates beantragt werden.

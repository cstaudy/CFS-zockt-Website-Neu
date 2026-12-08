# Projektgrenze CFS Zockt Website 3 / separate Haushalts-App

Stand: 30.11.2026  
Repository: `CFS-zockt-Website-Neu`  
Branch: `security/staging-neon-tls-20261125`  
Prüf-HEAD: `99d1431` (`feat: complete tiktok integration read model`)

## Ergebnis

Im aktuellen CFS-Checkout wurde kein eindeutig identifizierter
Haushalts-App-Fremdcode gefunden. Es wurde deshalb keine aktive CFS-Datei und
keine Migration gelöscht oder zurückgesetzt.

Die Prüfung umfasste den aktiven Quellcode, Seiten, Assets, Scripts, Launcher,
Migrationen, Paketdateien, Dokumentation, erreichbare Git-Historie und die
Änderungsmenge vom geschützten Staging-Remote bis zum Prüf-HEAD. Die separate
Haushalts-App liegt außerhalb dieses Repositories und wurde nicht in den
CFS-Codepfad übernommen.

## Befund nach Kategorie

| Kategorie | Befund | Maßnahme |
|---|---|---|
| Legitime CFS-Funktionen | Creator Suite, Launcher, OBS-read-only, Twitch, TikTok, PlayStation, Shop-/Account-/Adminpfade und CFS-Finanz-/Commerce-Vorbereitung | erhalten |
| Bestätigter Haushalts-App-Fremdcode | Keine Treffer für `mobile/`, `backend/`, `public-demo/`, Expo/React Native, Haushaltsdatenbank oder bekannte Haushaltsmodule | keine Löschung |
| Gemeinsam nutzbare Technik | Keine isolierte Haushalts-Komponente im aktiven CFS-Code identifiziert; Provider-, Auth- und Sicherheitshelfer bleiben CFS-eigene Bestandteile | erhalten |
| Unklare Herkunft | Keine Datei mit belastbarem Haushalts-App-Herkunftsnachweis gefunden | keine unkontrollierte Bereinigung |

## Herkunft und Auswirkungen

Die erreichbare Git-Historie enthält keine Commit- oder Pfadtreffer für
Haushalts-App-, Expo-, React-Native- oder Haushaltsdatenbank-Bestandteile. Die
18 lokalen Commits seit `3f9bd3a` betreffen CFS-Provider, Creator, Launcher,
OBS, Authentifizierung, Dokumentation und Tests. Der aktuelle HEAD war vor
dieser Prüfung sauber; produktive Datenbanken, Migrationen und Konten wurden
nicht geöffnet oder verändert.

Die Suchbegriffe `budget`, `finance` und `account` sind im CFS-Produkt nicht
pauschal fremd: Shop-/Commerce-Vorbereitung, Creator-Statistiken,
Accountverwaltung und Admin-Funktionen gehören zum Produkt. Sie wurden daher
nicht als Löschkriterium verwendet.

## Dauerhafte Absicherung

`scripts/test-project-boundaries.mjs` prüft über den dedizierten Befehl
`npm.cmd run test:project-boundaries` auf bekannte,
hochsignifikante Haushalts-App-Pfade und Marker. Der Test ist bewusst eng
gefasst: Er sperrt keine legitimen CFS-Begriffe wie Account, Budget oder
Creator-Finanzen und ersetzt keine Herkunftsprüfung.

## Tests und Status

- `npm.cmd run check`: Baseline PASS.
- `npm.cmd run test:project-boundaries`: PASS.
- `npm.cmd --prefix launcher run check`: PASS.
- `npm.cmd --prefix launcher test`: 19/19 PASS.
- `node scripts/test-website-function-inventory.mjs`: 60 HTML-Seiten und 24 Kernabläufe PASS.
- `git diff --check`: PASS vor der Änderung.
- PostgreSQL-/Provider-/Browser-Realabnahmen bleiben entsprechend der bestehenden Matrix separat blockiert.

## Rollback

Die technische Ergänzung besteht aus dem Projektgrenzentest, dem npm-Skript,
der verbindlichen Regel in `AGENTS.md` und dieser Dokumentation. Rollback ist
über `git revert <lokaler-commit>` möglich; es wurde keine Datenbankmigration
angewendet und kein produktiver Zustand verändert.

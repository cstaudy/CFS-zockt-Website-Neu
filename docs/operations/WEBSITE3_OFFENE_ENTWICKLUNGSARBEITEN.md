# Website 3 – offene technische Entwicklungsarbeiten

Stand: 30.11.2026, Analyseauftrag 14.5. Diese Liste ist keine Freigabe zur Umsetzung. Sie trennt technische Lücken von reinen Realabnahmen und enthält keine Haushalts-App-Arbeiten.

## P0 – Sicherheits-, Datenverlust- und Release-Gates

| Arbeit | Befund | Nächster sichere Schritt | Abhängigkeit |
|---|---|---|---|
| Migration 026 | Ziel-Ledger und Betreiberfreigabe offen; lokale isolierte Tests ersetzen die Zielprüfung nicht | Read-only-Vorprüfung, Backup-Gate, explizite Ledgerentscheidung und erst danach freigegebener Testlauf | Betreiber, freigegebene Zielumgebung |
| Release-/Rollbackpaket | Lokaler Kandidat ist dokumentiert, aber keine Releasefreigabe | aktuelle Artefakte, Commit-/Stagingliste, Rollback und unabhängige Review zusammenführen | Auftraggeberfreigabe |
| Secret-/Datenhygiene | Keine neue bestätigte Offenlegung; Arbeitsbaum enthält viele uncommitted Änderungen | unabhängigen Clean-Checkout-Scan und Review vor jeder Freigabe durchführen | sauberer Review-Checkout |
| Billing/Commerce | Guards sind absichtlich aktiv; keine produktive Zahlung | nur nach separatem Rechts-, Provider- und Produktauftrag weiterplanen | PayPal/Commerce-Freigabe |

## P1 – Fehlende Kernfunktionen oder unvollständige technische Nachweise

| Bereich | Offener Umfang | Nicht als erledigt zählen |
|---|---|---|
| Originaldesigns | **ERLEDIGT / AUS SCOPE ENTFERNT**: keine vorgefertigten Originalmaster, Animationen, Pakete oder Shopprodukte mehr im aktiven Umfang | Auftraggeberentscheidung 14.6.2; Vorher-Bestand separat archiviert |

## Fortschreibung Auftrag 14.6 – technisches Evidenzpaket

Auftrag 14.6.2 ersetzt diese offene Assetbeschaffung durch eine verbindliche Scope-Entfernung. Katalog, Status-API, Galerie, Downloadangebote, Detailseiten und Original-Layer-Import sind aus der aktiven Website entfernt. `scripts/test-original-design-evidence.mjs` prüft die Entfernung und bestätigt gleichzeitig den Erhalt eigener Creator-Uploads, Bundles, Builder-Export und technischem Shopkatalog. Der Vorher-Bestand bleibt unter `docs/operations/archives/` mit SHA-256 gesichert.
| Cut-/Native-Medien | Timeline-Lebenszyklus, Cancel, Fehlerpfade, Storage und Zielgeräte zusammenhängend abnehmen | ein einzelner synthetischer MP4-Export |
| Creator-Suite | isolierten PG18-End-to-End-Lauf und authentifizierte Browserflüsse mit Testkonten ausführen | Seitenladung oder reine Vertragsprüfung |
| Twitch | OAuth, Refresh, EventSub, Quota, Live-/VOD-/Clipdaten real abnehmen | lokale Fallbacks und Mock-/Vertragstests |
| TikTok | offizielle Appfreigabe, Profil-/Videodaten und Quota abnehmen | Callback- und Statusroute ohne Providerkonto |
| YouTube | Google-OAuth, Kanalbindung, Quota und Sync abnehmen | vorhandene OAuth-Routen ohne echte Credentials |
| Discord | Guild-ID, Widgetfreigabe, Aktualität und Fehlerzustände abnehmen | Einladungslink allein |
| PlayStation | autorisierte Importquelle, Zielgerät und Darstellung der importierten Daten abnehmen | Katalog-/Importvertrag allein |
| OBS | read-only WebSocket im isolierten lokalen Profil reproduzierbar abnehmen | Allowlist-Tests allein |
| Launcher | Windows-GUI, Installer, Update-/Integritäts- und Zielgerätlauf | Node-/Vertragstest allein |

## P2 – Funktions- und Qualitätslücken

- Passkeys sind in dieser Installation bewusst nicht aktiviert und brauchen einen eigenen Sicherheitsauftrag.
- Vollständige manuelle Tastatur-, Screenreader- und WCAG-Prüfung fehlt.
- Die 51 regulären Seiten benötigen eine explizite visuelle Einzelmatrix gegen die sechs Referenzbilder; automatischer Overflow- und DOM-Nachweis genügt dafür nicht.
- Seitenabhängige ältere CSS-/JS-Schichten sollten erst nach Auftraggeberentscheidung konsolidiert werden. Im Analyseauftrag wurden sie nicht verändert.
- Shopproduktdateien, Rechte-/Lizenznachweise und tatsächliche Downloadpakete sind nicht vollständig belegt.
- Audio-Live-Mixer, Cloud-Audio, OBS-Audio, Multi-Publisher und weitere nicht freigegebene Plattformen bleiben pausiert bzw. außerhalb des aktuellen Umfangs.

## P3 – Bedienbarkeit und Dokumentation

- Designabweichungen, alte Komponenten und Platzhalter nach der visuellen Einzelabnahme priorisieren.
- Fehlende Assets mit Eigentümer, Lizenzstatus und Beschaffungsentscheidung versehen.
- Matrizeneinträge nach jedem freigegebenen Entwicklungsschritt mit Testnachweis und Rollbackpfad fortschreiben.
- Statusbegriffe „technisch implementiert“, „externe Abnahme offen“ und „vollständig produktiv“ in allen Übergabedokumenten konsistent halten.

## Ausdrücklich ausgeschlossen

Keine Änderungen an der separaten Haushalts-App, keine produktiven Datenbanken, keine bestehenden Migrationen ändern, keine neuen Migrationen, kein Deployment, kein Push, kein Merge und keine Aktivierung pausierter Provider-, OBS-, Billing- oder Multi-Publisher-Funktionen.


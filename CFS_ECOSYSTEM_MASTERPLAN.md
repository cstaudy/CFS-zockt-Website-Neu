# GENERALAUFTRAG B – MASTERPLAN 2.0
# cfs_zockt Creator Ecosystem

## 1. Verbindliches neues Hauptziel

Die bisher getrennten Projekte werden zukünftig als zusammenhängendes cfs_zockt Creator Ecosystem weiterentwickelt.

Bestandteile:

- cfs_zockt Creator Suite.
- CFScord.
- CFS AI.
- CFS Compute.
- CFS Launcher.
- Gemeinsames CFS Account-System.
- Gemeinsame Administration.
- Gemeinsames Downloadcenter.
- Gemeinsame Medien- und Projektverwaltung.
- Gemeinsame Plattformanbindungen.

Keine vollständige Neuentwicklung vorhandener Anwendungen.

Alle bisherigen Entwicklungsleistungen, Funktionen und technischen Nachweise erhalten.

Die offizielle Markenschreibweise der Hauptplattform lautet cfs_zockt.

## 2. Bisherigen Masterplan übernehmen

Den bestehenden CFS_MASTERPLAN.md vollständig berücksichtigen.

Zusätzlich sämtliche relevanten Fachpläne und Entwicklungsberichte aus folgenden Projekten einbeziehen:

- CFS-zockt-Website-Neu.
- CFScord.
- CFS-AI.
- CFS-Compute.
- CFS Launcher.
- Relevante lokale, noch nicht veröffentlichte Entwicklungsstände.

Historische Statusangaben anhand neuerer Nachweise aktualisieren.

Keine abgeschlossenen Aufgaben erneut entwickeln.

Keine alten Aufgaben oder technischen Anforderungen verlieren.

Den bisherigen Masterplan als unveränderte historische Fassung archivieren.

Einen neuen verbindlichen Hauptmasterplan erstellen:

CFS_ECOSYSTEM_MASTERPLAN.md

Den bisherigen CFS_MASTERPLAN.md als Website-Fachplan erhalten und mit dem neuen Hauptmasterplan verknüpfen.

## 3. Bestand und Sicherung

Alle relevanten Projektordner, Git-Repositories, Branches, uncommitteten Änderungen, Backups, Datenbanken, Runtime-Dateien und Releaseartefakte erfassen.

Bestehende Speicherinventur weiterverwenden.

Keine erneute allgemeine Inventur ohne konkreten Integrationsbedarf.

Keine Projektordner löschen.

Keine lokalen Änderungen überschreiben.

Keine persönlichen Datenbanken ohne gesonderte Freigabe migrieren.

Für jeden relevanten Entwicklungsstand Quelle, Branch, Commit, lokale Abweichungen und Wiederherstellungsmöglichkeiten dokumentieren.

## 4. Gemeinsame Entwicklungsarchitektur

Einen gemeinsamen Entwicklungsworkspace vorbereiten.

Vorgeschlagene Struktur:

    CFS-Ecosystem/
        apps/
            website/
            cfscord/
            cfs-ai/
            launcher/
        services/
            compute/
            identity/
            media/
            integrations/
        shared/
            design-system/
            api-contracts/
            permissions/
            brand-assets/
        infrastructure/
        tests/
        docs/

Die tatsächliche Struktur anhand der vorhandenen Technologien und Abhängigkeiten festlegen.

Zunächst bestehende Repositories und Git-Historien erhalten.

Eine spätere Monorepo-Migration nur durchführen, wenn sie nachweisbare Vorteile bietet und separat freigegeben wird.

Ein gemeinsamer Workspace darf nicht zur Vermischung von produktiven Geheimnissen, Datenbanken oder Build-Artefakten führen.

## 5. Phase 1 – Bestandssicherung

Bestehende Projektstände vollständig schützen.

Relevante lokale Änderungen übernehmen beziehungsweise für eine kontrollierte Übernahme vorbereiten.

Git-Historien, Datenbankbackups, Schlüsselgrenzen und Wiederherstellung dokumentieren.

Keine alten Ordner entfernen, bevor neue Arbeitsstruktur, Builds und Wiederherstellung nachweislich funktionieren.

## 6. Phase 2 – Website-Grundlage

Die bereits veröffentlichte Website erhalten.

Navigation, Logo, Designsystem, Markenschreibweise und mobile Administration abschließend überprüfen.

Keine erneute grundlegende Website-Neugestaltung ohne konkreten Grund.

Alle sichtbaren Funktionen müssen einen verständlichen Zweck und erreichbare Bedienwege besitzen.

## 7. Phase 3 – Plattformanbindungen

Vorhandene Verbindungen nicht unnötig neu entwickeln.

Technisch und praktisch abschließen:

- YouTube.
- Twitch.
- TikTok.
- Instagram.
- Discord.
- Kick.
- PlayStation.
- Resend.
- Launcher-Geräteanbindung.

Zentrale Statusverwaltung für Verbindung, Scopes, Synchronisierung, Token-Aktualisierung, Trennung und Fehlerzustände.

Twitch-Secret-Rotation priorisieren.

YouTube-Fallback aus PR #199 unter realen Bedingungen und mit Datenschutzprüfung abnehmen.

Facebook bleibt unangetastet.

OBS bleibt bis zur gesonderten Betreiberfreigabe pausiert.

Persönlich notwendige Autorisierungen gesammelt vorbereiten.

## 8. Phase 4 – Universal Builder 2.0

Die vorhandenen PRs #195, #200 und #201 berücksichtigen.

Vorhandene 31 Designfamilien, 496 Farbvarianten und 26 Grundvorlagen erhalten.

Langfristig 60 bis 80 tatsächlich unterschiedliche professionelle Grundvorlagen anstreben.

Modulare, separat bearbeitbare Hintergründe, Rahmen, Overlays, Panels, Texte, Formen, Widgets, Logos und Szenenelemente bereitstellen.

Freie Arbeitsfläche, Ebenenverwaltung, Gruppierung, Ausrichtung, Transformationen, Hilfslinien, Rückgängig/Wiederholen und mehrere Szenen vervollständigen.

Eigene Vorlagen speichern, duplizieren, bearbeiten und wiederverwenden.

Vorlagen visuell abnehmen und tatsächliche Exporte kontrollieren.

Keine massenhafte unnötige Duplizierung von Grafikdateien.

## 9. Phase 5 – Gemeinsame Medienbibliothek

Kontobezogene Bibliothek für:

- Bilder.
- Logos.
- Hintergründe.
- Overlays.
- Musik.
- Videos.
- Audio.
- Vorlagen.
- Projekte.
- Branding-Sets.
- Exporte.
- Favoriten.

Dateien einmal hochladen und in allen berechtigten Werkzeugen wiederverwenden.

Gemeinsame Eigentümer- und Zugriffsprüfung.

Private und ausdrücklich freigegebene Inhalte unterscheiden.

Dateitypen, Dateigrößen, Auflösung, Dateianzahl, Gesamtspeicher, Exportdauer und parallele Uploads begrenzen.

Speicherverbrauch zentral in Benutzerkonto und Administration anzeigen.

Keine Production-Uploads aktivieren.

## 10. Phase 6 – Creator-Werkzeuge

Alle vorhandenen Werkzeuge abschließend entwickeln und praktisch abnehmen.

Universal Builder, Widget Studio, Audio Studio, Cut Studio, Media Converter, Scene Studio, Stream Maker und Website Studio miteinander verbinden.

Ein Projekt beziehungsweise dessen Medien und geeignete Bestandteile zwischen den Werkzeugen weiterverwenden können.

Keine voneinander unabhängigen Bibliothekskopien aufbauen.

Bestehende Projektformate kompatibel halten.

## 11. Phase 7 – Streaming und Launcher

CFS Launcher als kontrollierte lokale Verbindung zwischen Website, Geräten und lokalen Anwendungen verwenden.

Gerätebindung, Widerruf, lokale Exporte, sichere Auftragsübertragung und Statusnachweise vervollständigen.

OBS nur nach ausdrücklicher Freigabe praktisch anbinden.

Keine öffentlichen Teststreams.

Keine automatische Aufnahme oder Veröffentlichung.

## 12. Phase 8 – Creator Planner und Analytics

Bestehende Inhaltsplanung und Analysen vereinheitlichen.

Plattformdaten nur aus offiziell genehmigten Quellen verwenden.

Unbekannte Werte als unbekannt darstellen.

Creator-Projekte, Vorlagen, Musik, Videos und geplante Beiträge sinnvoll verknüpfen.

Publishing nur nach Anbieterfreigabe und ausdrücklicher Benutzerbestätigung.

## 13. Phase 9 – Gemeinsamer Entwicklungsworkspace

Website, CFScord, CFS AI und CFS Compute zusammenhängend weiterentwickeln.

Gemeinsame Komponenten und Schnittstellen definieren.

Bestehende Technologien weiterverwenden.

Unabhängige Builds, Tests und Veröffentlichungen ermöglichen.

Keine erzwungene Vereinheitlichung inkompatibler Technologien.

## 14. Phase 10 – CFS Account

Ein zentrales Benutzerkonto für das Ökosystem entwickeln.

- Gemeinsame Identität.
- Sichere produktübergreifende Anmeldung.
- E-Mail-Verifizierung.
- MFA und Recovery.
- Sitzungs- und Geräteverwaltung.
- Rollen und Berechtigungen.
- Produktfreigaben.
- Abonnementstatus.
- Speichergrenzen.
- Kontosperren.
- Datenschutz und Kontolöschung.

Vorhandene Website- und CFScord-Konten nicht ungeprüft zusammenführen.

Keine automatische Kontoverknüpfung allein aufgrund übereinstimmender E-Mail-Adressen.

Keine gemeinsame Weitergabe von Passwortdatenbanken oder Session-Secrets.

Standardisierte, sichere Authentifizierung zwischen den Anwendungen entwickeln.

## 15. Phase 11 – CFScord

Den vorhandenen fortgeschrittenen Entwicklungsstand übernehmen.

Folgende Bereiche erhalten und vervollständigen:

- Communitys und Kanäle.
- Direktnachrichten und Freunde.
- Gaming World.
- Music World.
- Stream Lounge.
- Creator Hub und Creator Studio.
- Events.
- Rollen und Moderation.
- Community-Designer.
- Operator- und Owner-Center.
- Windows- und Android-Anwendungen.
- Speicherverwaltung.
- Backups und Wiederherstellung.
- Sichere Release- und Update-Infrastruktur.

CFScord über die Website erreichbar machen.

Vorgeschlagene Subdomain:

cord.cfs-zockt.de

CFScord technisch als eigenständigen Dienst betreiben.

Gemeinsame Benutzerkonten und Produktberechtigungen über sichere Schnittstellen integrieren.

Keine öffentlichen Sprach- oder Videofunktionen aktivieren, solange deren Sicherheits- und Kapazitätsnachweise fehlen.

Bestehende persönliche CFScord-Installation und Daten erhalten.

## 16. Phase 12 – CFS AI

Alle relevanten CFS-AI-Entwicklungsbranches und lokalen Projektstände konsolidieren.

Vorhandene Website-Intelligence-Entwicklung aus PR #197 berücksichtigen.

CFS Guide und CFS AI über einen gemeinsamen Wissens- und Funktionsvertrag verbinden.

CFS AI als gemeinsamen Assistenten für Website und CFScord weiterentwickeln.

Anwendungsbereiche:

- Websitewissen.
- Bedienungsunterstützung.
- Designvorschläge.
- Content-Ideen.
- Musik- und Medienanalyse.
- Zusammenfassung echter Community-Bewertungen.
- Übersetzungen.
- Moderationsunterstützung.
- Plattformstatistiken.
- Administrative Systemberichte.

Lokale KI zunächst priorisieren.

Cloud-KI ausschließlich nach Kosten-, Datenschutz- und Sicherheitsfreigabe.

Keine erfundenen Ergebnisse.

Keine autonomen kritischen Änderungen, Veröffentlichungen oder Zahlungen.

Account-Isolation, Quoten, Audit, Kontextgrenzen und kontrollierte Werkzeugzugriffe implementieren.

## 17. Phase 13 – CFS Compute

Vorhandene Compute-Entwicklung und vNPU-Forschung erhalten.

Als technische Grundlage für lokale KI-Ausführung und geeignete Rechenaufgaben evaluieren.

Modellkompatibilität, RAM, CPU, GPU, Geschwindigkeit und Stabilität tatsächlich messen.

Keine nicht nachgewiesenen Beschleunigungsversprechen.

Keine Abhängigkeit des gesamten Ökosystems von experimenteller Forschung schaffen.

## 18. Phase 14 – Music Feedback Studio

Die vorhandene CFScord Music World mit der Website-Medienbibliothek und CFS AI verbinden.

Benutzer sollen eigene oder rechtmäßig nutzbare Musik, einschließlich geeigneter Suno-Musik, hochladen und gezielt zur Bewertung freigeben können.

Bewertungsmöglichkeiten:

- Melodie.
- Gesang.
- Text.
- Produktion.
- Emotion.
- Wiedererkennungswert.
- Gesamteindruck.
- Erneute Hörbereitschaft.
- Schriftliches Feedback.

Echte Bewertungen eindeutig von KI-Einschätzungen unterscheiden.

Keine erfundenen Hörer oder Bewertungen.

CFS AI soll tatsächliche Bewertungen zusammenfassen und Verbesserungsvorschläge entwickeln.

Musik anschließend in geeigneten Creator-Werkzeugen weiterverwenden.

Cover, Banner, Ankündigungen und Videoausschnitte erstellen können.

Private und communitybezogene Freigaben priorisieren.

Rechteprüfung, Meldesystem, Moderation, Löschung und Missbrauchsschutz vor öffentlicher Bereitstellung.

Keinen unkontrollierten öffentlichen Musikstreamingdienst aufbauen.

## 19. Phase 15 – Zentrale Administration

Die bestehende mobile Administration zu einem produktübergreifenden Ecosystem Control Center erweitern.

Zentral verwalten:

- Benutzer.
- Rollen.
- Creator-Zugänge.
- CFScord-Zugänge.
- CFS-AI-Kontingente.
- Abonnements.
- Plattformanbindungen.
- Geräte.
- Speicher.
- Serverstatus.
- Kosten.
- Bestellungen.
- Zahlungen.
- Downloads.
- Versionen.
- Support.
- Moderation.
- Sicherheit.
- Backups.
- Funktionsfreigaben.
- Wartungsmodus.

Mobile Bedienbarkeit erhalten.

Kritische Aktionen mit erneuter Authentifizierung schützen.

## 20. Phase 16 – Hosting und Infrastruktur

Die bestehende Website-Infrastruktur weiterverwenden.

CFScord nicht ungeprüft auf denselben kostenlosen Website-Server übernehmen.

Getrennte Dienste und Datenbankberechtigungen vorsehen.

Gemeinsame Domainstrategie vorbereiten.

Vorgeschlagen:

- cfs-zockt.de
- cord.cfs-zockt.de
- Website-Downloadcenter
- Website-Kontoverwaltung
- CFS-AI-Bereich
- Bei Bedarf getrennte API-Dienste

Tatsächlichen Ressourcenbedarf messen.

Serverkosten, Datenbankkosten, Speicher, Datentransfer, Musikhosting, Echtzeitkommunikation und KI-Rechenkosten kalkulieren.

Keine kostenpflichtigen Dienste eigenständig buchen.

## 21. Phase 17 – Creator-Pläne und Zahlungen

Ein gemeinsames Produkt- und Berechtigungssystem vorbereiten.

Mögliche Tarife zur späteren Prüfung:

- Free: 0 Euro monatlich.
- CFScord Plus: 2,99 Euro monatlich.
- Creator Pro: 4,99 Euro monatlich.
- Creator Complete: 7,99 Euro monatlich.

Diese Preise sind Vorschläge, keine Betreiberfreigabe.

Leistungsumfang und Kontingente anhand echter Betriebskosten festlegen.

Kostenlosen Community-Einstieg ermöglichen.

CFS AI Online nur mit kontrolliertem Kontingent.

PayPal-Sandbox vollständig abnehmen.

Bestellungen, Zahlungsstatus, Gebühren, Rückerstattungen, Kündigungen und Berechtigungen nachvollziehbar verwalten.

Steuern, Rechnungen, Verbraucherrechte und rechtliche Anforderungen vor kommerziellem Start klären.

Keine Live-Zahlungen aktivieren.

## 22. Phase 18 – Sicherheit und Datenschutz

Produktübergreifende Sicherheitsarchitektur entwickeln.

- Account-Isolation.
- Sichere Authentifizierung.
- Minimale Berechtigungen.
- Getrennte Datenbankrollen.
- Verschlüsselte Provider-Tokens.
- Secret-Verwaltung.
- Upload-Sicherheit.
- Rate-Limits.
- Missbrauchsschutz.
- Moderation.
- Datenlöschung und Export.
- Sicherheitsprotokolle.
- Verschlüsselte Backups.
- Tatsächliche Wiederherstellung.
- Abhängigkeitsprüfung.
- Notabschaltung.
- Kontrollierte Rückfallmöglichkeiten.

Offene Sicherheitsvorfälle aus bisherigen Fachplänen übernehmen und priorisieren.

Keine Sicherheitskontrollen umgehen.

Keine Secrets im Chat, Repository oder Prüfprotokoll ausgeben.

## 23. Phase 19 – Gesamtabnahme und TikTok-Review

Alle Produkte praktisch und zusammenhängend testen.

Website, Browser, Windows, Android und mobile Administration berücksichtigen.

Mindestens zwei getrennte synthetische Benutzerkonten für Isolationstests verwenden.

Echte Providerautorisierungen separat nachweisen.

TikTok bestehende Sandbox-Integration, Demonstrationsvideo und Review-Unterlagen erhalten.

Bestehende Scopes weiterverwenden:

- user.info.basic
- user.info.profile
- user.info.stats
- video.list

Voraussetzungen der offiziellen App-Review erfüllen.

Keine falschen Angaben über öffentliche Verfügbarkeit oder Nutzerzahlen.

TikTok-Review abschließen, sobald die erforderliche tatsächliche Einsatzbereitschaft und die bestehende bedingte Einreichungsfreigabe erfüllt sind.

Nicht auf sämtliche späteren Ecosystem-Erweiterungen warten, falls die bestehende Creator Suite bereits die Review-Voraussetzungen erfüllt.

Zusätzliche Upload- und Publishing-Scopes separat behandeln.

## 24. Phase 20 – Beta und Veröffentlichung

Zuerst interne vollständige Abnahme.

Danach gesonderte Betreiberentscheidung über eine geschlossene Beta.

Begrenzte Nutzerzahl, Speichergrenzen und Kostenlimits.

Feedback und Fehler systematisch erfassen.

Erst nach erfolgreicher Beta und ausdrücklicher Freigabe öffentliche Registrierung, weitere Uploads und kommerzielle Funktionen aktivieren.

## 25. Downloadcenter

Über die Hauptwebsite kontrollierte Downloads vorbereiten für:

- CFS Launcher.
- CFScord Windows-Installer.
- CFScord Portable.
- CFScord Android.
- Gegebenenfalls spätere CFS-AI-Desktopkomponenten.

Version, Betriebssystem, Systemanforderungen, Dateigröße, Prüfsummen, Signaturstatus und Änderungsprotokoll anzeigen.

Nur freigegebene, überprüfte und erforderlichenfalls signierte Releaseartefakte anbieten.

Keine Entwicklungsversionen als stabile öffentliche Downloads ausgeben.

## 26. Bestehende Pull Requests

Website:

- PR #195 – Designbibliothek.
- PR #200 – Universal Builder 2.0.
- PR #201 – Erweiterte Vorlagen und persönliche Bibliothek.
- PR #199 – YouTube-Fallback.
- PR #197 – CFS AI Website Intelligence.
- PR #189 – PayPal.
- PR #194 – Website Studio.

CFScord:

- Aktuellen Entwicklungsstand aus PR #3 übernehmen und vorhandene weitere relevante Branches berücksichtigen.

Gestapelte Builder-PRs in ihrer Abhängigkeitsreihenfolge behandeln.

PR #197 auf den tatsächlichen Production-Stand abstimmen; nicht ungeprüft den historischen Main-Stand übernehmen.

Migrationen 048 und 049 final gemeinsam vorbereiten und sicher prüfen.

Keine ungeprüften Merges oder Production-Migrationen.

## 27. Verbindliche Arbeitsweise

PC-Codex B übernimmt die aktive Umsetzung.

VS-Code-Codex A bleibt für gezielte unabhängige Prüfungen verfügbar.

Keine parallelen widersprüchlichen Änderungen an denselben Dateien oder Branches.

Arbeitsaufträge in umsetzbaren Entwicklungspaketen abarbeiten.

Keine unnötigen Wiederholungsprüfungen.

Keine reinen Planungsberichte, wenn konkrete technische Umsetzung möglich ist.

Jeder Bericht enthält:

- Tatsächlich umgesetzte Änderungen.
- Betroffene Projekte und Dateien.
- Branch, Commit und PR.
- Bestandene und fehlgeschlagene Prüfungen.
- Tatsächlich vorhandene Nachweise.
- Offene technische Blocker.
- Persönlich erforderliche Betreiberfreigaben.
- Nächsten konkreten Umsetzungsschritt.

## 28. Freigaberegeln

Dieser Masterplan stellt keine automatische Genehmigung dar für:

- Kostenpflichtige Dienste.
- Löschung alter Projektordner.
- Produktive Datenbankmigrationen.
- Öffentliche CFScord-Server.
- Öffentliche Musikuploads.
- Live-Zahlungen.
- Beta-Öffnung.
- Öffentliche Registrierung.
- Ungeprüfte Production-Deployments.

Bestehende ausdrücklich erteilte Einzelfreigaben bleiben in ihrem ursprünglichen Umfang gültig.

## 29. Sofortige nächste Aufgaben

### 29.1 – Neuen Masterplan verbindlich übernehmen

- Bisherigen Website-Masterplan unverändert archivieren.
- CFS_ECOSYSTEM_MASTERPLAN.md als zentralen Hauptmasterplan erstellen.
- Bestehende Website-, CFScord-, CFS-AI- und Compute-Fachpläne miteinander verknüpfen.
- Alle offenen und abgeschlossenen Aufgaben eindeutig zuordnen.
- Veraltete Statusangaben durch aktuelle technische Nachweise ersetzen.
- Einen gemeinsamen Fortschrittsstand für das gesamte Ökosystem führen.

### 29.2 – Entwicklungsstände konsolidieren

Die vorhandenen GitHub-Repositories und relevanten lokalen Projektordner gezielt überprüfen.

- Website.
- CFScord.
- CFS AI.
- CFS Compute.
- CFS Launcher.
- Vorhandene CFS-Designbibliothek.

Je Projekt den maßgeblichen Entwicklungsbranch, letzten geprüften Commit, offene Änderungen, aktuelle Version und vorhandene Releaseartefakte bestimmen.

Keine Entwicklungsstände verlieren oder überschreiben.

### 29.3 – Gemeinsame Entwicklungsstruktur vorbereiten

Einen zentralen CFS-Ecosystem-Workspace vorbereiten.

Die bestehenden Repositories zunächst erhalten und über eine gemeinsame Workspace-Konfiguration organisieren.

Gemeinsame Schnittstellen für folgende Bereiche definieren:

- Benutzeridentität.
- Authentifizierung.
- Produktberechtigungen.
- Medienbibliothek.
- Projektverwaltung.
- Plattformanbindungen.
- KI-Aufträge.
- Community-Feedback.
- Systemstatus.
- Administration.

Keine unnötigen Kopien großer Projektordner oder Grafikbibliotheken erzeugen.

### 29.4 – Bestehende Builder-Entwicklung abschließen

Die gestapelten PRs #195, #200 und #201 in ihrer Abhängigkeitsreihenfolge abschließen.

Folgende Funktionen vollständig abnehmen:

- 31 Designfamilien.
- 496 Hintergrundvarianten.
- 26 vorhandene Grundvorlagen.
- Frei gestaltbare Arbeitsfläche.
- Persönliche Vorlagenbibliothek.
- Eigene Bilddateien.
- Ebenenverwaltung.
- Formen und Texte.
- Speicherung und Wiederverwendung.
- OBS-kompatible Exporte.

Anschließend die modularen Originalelemente der CFS-Designbibliothek ressourcenschonend integrieren.

Weitere professionelle Grundvorlagen in kontrollierten Paketen ergänzen.

Echte Browser- und Datenbankprüfungen durchführen. Simulierte API-Daten allein gelten nicht als vollständige Abnahme.

### 29.5 – Plattformanbindungen und Sicherheitsaufgaben abschließen

Vorhandene Integrationen weiterverwenden.

Priorität:

1. Twitch-Secret-Rotation.
2. YouTube-Fallback aus PR #199.
3. TikTok-Review und bestehende Sandbox-Verbindung.
4. Instagram.
5. Discord.
6. Kick.
7. Launcher-Gerätekopplung.
8. PlayStation-Import.
9. Genehmigte Resend-Testzustellung.

Für jeden Anbieter Verbindung, Synchronisierung, Berechtigungen, Token-Aktualisierung, Trennung und Fehlerzustände prüfen.

Persönlich notwendige Autorisierungen gesammelt vorbereiten.

Keine bestehenden funktionierenden Verbindungen unnötig neu einrichten.

Facebook bleibt unangetastet. OBS bleibt pausiert.

### 29.6 – Offene Website-Migrationen vorbereiten

PR #189 und #194 berücksichtigen.

- Migration 048 – PayPal.
- Migration 049 – Website Studio.

Gemeinsame Reihenfolge und finales Migrationsmanifest bestätigen.

Historische Migrationen und Prüfsummen unverändert erhalten.

Vor einer späteren Production-Ausführung frische Sicherung, Wiederherstellbarkeit, Zielidentität und erforderliche Datenbankrechte bestätigen.

Keine Production-Migration ohne ausdrückliche Freigabe.

Weitere Ecosystem-Migrationen erst auf Grundlage des bestätigten Schema-Standes planen.

### 29.7 – CFScord-Integration vorbereiten

Vorhandene CFScord-Entwicklung aus dem maßgeblichen Entwicklungsbranch weiterverwenden.

Besonders berücksichtigen:

- Aktuelle persönliche Installation.
- Bestehende Community-Daten.
- Windows- und Android-Anwendungen.
- Music World.
- Creator Hub.
- Community-Designer.
- Betreiberverwaltung.
- Speicherverwaltung.
- Release- und Update-System.

Die noch offenen Sicherheits-, Backup-, Wiederherstellungs- und Abhängigkeitsprüfungen abschließen.

Die vorbereitete Downloadcenter-Schnittstelle für die Website übernehmen.

Eine lokale Testverbindung zwischen Website und CFScord implementieren.

Zunächst keine öffentliche Serverfreigabe.

### 29.8 – CFS AI konsolidieren

Die vorhandenen CFS-AI-Feature- und Forschungsbranches gezielt überprüfen.

Den geeigneten stabilen Entwicklungsstand aus den vorhandenen Komponenten zusammenführen.

Unterscheiden zwischen:

- Tatsächlich funktionsfähigen KI-Komponenten.
- Experimentellen Forschungsfunktionen.
- Lokaler Modellanbindung.
- Website-Intelligence.
- CFS Guide.
- CFS Compute.
- Noch nicht implementierten Funktionen.

Website-PR #197 auf den aktuellen Production-Stand abstimmen.

Die vorhandene Wissensbasis, den lokalen Musikplayer und die Befehlssteuerung erhalten.

Eine sichere lokale KI-Testanbindung für Website und CFScord vorbereiten.

Keine Cloud-KI-Kosten verursachen.

### 29.9 – CFS Compute integrieren

Vorhandene lokale Rechen- und Modellkomponenten als eigenständigen technischen Dienst erhalten.

Eine gemeinsame Schnittstelle für CFS AI vorbereiten.

Ressourcenverbrauch, Antwortzeiten und Modellkompatibilität messen.

Experimentelle vNPU-Funktionen nicht als Voraussetzung für den normalen Plattformbetrieb verwenden.

### 29.10 – Gemeinsames CFS Account-System vorbereiten

Bestehende Benutzerkonten der Website als mögliche zentrale Identitätsgrundlage prüfen.

Sicheren produktübergreifenden Authentifizierungsvertrag entwickeln.

Zunächst mit synthetischen Konten folgende Abläufe umsetzen:

- Anmeldung auf der Website.
- Autorisierter Wechsel zu CFScord.
- Zugriff auf freigeschaltete CFS-AI-Funktionen.
- Gemeinsamer Berechtigungsstatus.
- Abmeldung und Sitzungswiderruf.
- Kontosperrung.
- Geräteverwaltung.

Bestehende persönliche Konten nicht automatisch zusammenführen.

Keine Passwörter oder Session-Secrets zwischen Anwendungen teilen.

### 29.11 – Gemeinsame Medienbibliothek vorbereiten

Die vorhandenen Medienbibliotheken auf technische Wiederverwendung prüfen.

Eine gemeinsame Eigentümer- und Freigabestruktur entwickeln.

Medien sollen nur einmal gespeichert werden müssen und in berechtigten Anwendungen wiederverwendbar sein.

Dateizugriffe ausschließlich über überprüfte Berechtigungen ermöglichen.

Speichergrenzen, Dateitypen, Auflösungen und Ressourcenverbrauch zentral kontrollieren.

Private Dateien bleiben standardmäßig privat.

### 29.12 – Music Feedback Studio als erstes gemeinsames Integrationsprojekt

Einen vollständigen lokalen Testablauf zwischen Website, CFScord und CFS AI entwickeln.

Zielablauf:

1. Creator meldet sich an.
2. Creator importiert eine rechtmäßig nutzbare Musikdatei.
3. Musik erscheint in seiner persönlichen Bibliothek.
4. Creator gibt die Musik gezielt für eine ausgewählte CFScord-Community frei.
5. Berechtigte Mitglieder können die Musik anhören.
6. Mitglieder geben echte Bewertungen und Kommentare ab.
7. CFS AI wertet die tatsächlich vorhandenen Bewertungen aus.
8. Creator erhält eine Zusammenfassung und Verbesserungsvorschläge.
9. Creator erstellt im Universal Builder ein passendes Cover oder Banner.
10. Creator verwendet die Musik in geeigneten weiteren Creator-Werkzeugen.

Echte Nutzerbewertungen, synthetische Testbewertungen und KI-Einschätzungen eindeutig unterscheiden.

Keine erfundenen Bewertungsdaten.

Keine öffentlichen Musikuploads aktivieren.

### 29.13 – Gemeinsames Downloadcenter vorbereiten

Einen zentralen Downloadbereich in der Website entwickeln.

Vorbereiten für:

- CFS Launcher.
- CFScord Windows.
- CFScord Portable.
- CFScord Android.
- Spätere freigegebene CFS-AI-Komponenten.

Versionen, Systemanforderungen, Dateigrößen, Prüfsummen, Signaturstatus und Änderungsprotokolle anzeigen.

Noch nicht freigegebene Programme eindeutig als Entwicklungsversion kennzeichnen.

Keine unsignierten oder ungeprüften Installer öffentlich anbieten.

### 29.14 – Zentrales Ecosystem Control Center vorbereiten

Die vorhandene mobile Administration erweitern, ohne funktionierende Verwaltungsbereiche neu zu entwickeln.

Produktübergreifende Statusübersicht vorbereiten für:

- Website.
- CFScord.
- CFS AI.
- CFS Compute.
- CFS Launcher.
- Benutzer und Geräte.
- Plattformverbindungen.
- Medien und Speicher.
- Sicherheitsstatus.
- Backups.
- Downloads und Releases.
- Abonnements und Kosten.

Zentrale Statusschnittstellen implementieren.

Nicht verfügbare Informationen eindeutig als unbekannt oder nicht verbunden darstellen.

Keine unkontrollierten administrativen Vollzugriffe zwischen den Produkten einführen.

### 29.15 – Hosting- und Domainstrategie

Den tatsächlichen Ressourcenbedarf der einzelnen Anwendungen ermitteln.

Vorhandene Website-Infrastruktur weiterverwenden.

Folgende Zielarchitektur prüfen:

- Hauptwebsite: cfs-zockt.de.
- CFScord: cord.cfs-zockt.de.
- Gemeinsames Downloadcenter innerhalb der Hauptwebsite.
- CFS AI zunächst als lokale Integration.
- CFS Compute als lokaler Rechendienst.
- Optionaler separater Online-KI-Dienst zu einem späteren Zeitpunkt.

Keine zusätzlichen Server buchen.

Keine Subdomains produktiv einrichten, bevor Zielservice, HTTPS, Sicherheit und Kosten geklärt sind.

### 29.16 – Creator-Pläne und Wirtschaftlichkeit

Ein gemeinsames Produktberechtigungssystem vorbereiten.

Preisvorschläge prüfen:

- Free: 0 Euro.
- CFScord Plus: 2,99 Euro monatlich.
- Creator Pro: 4,99 Euro monatlich.
- Creator Complete: 7,99 Euro monatlich.

Leistungsumfang und Speichergrenzen anhand tatsächlicher Betriebskosten kalkulieren.

KI-Rechenkosten, Musik- und Medienhosting, Datentransfer, Zahlungsgebühren und Steuern berücksichtigen.

Monatliche Kostenobergrenzen vorbereiten.

Keine Preise verbindlich festlegen oder Zahlungen aktivieren.

### 29.17 – TikTok-Entwicklerfreigabe

Den bestehenden TikTok-Review-Stand erhalten.

Vorhandene Sandbox-Nachweise und Demonstrationsvideos weiterverwenden.

Die ausstehende Supportantwort kontrollieren.

Vorbereitete Berechtigungen:

- user.info.basic.
- user.info.profile.
- user.info.stats.
- video.list.

Tatsächliche Einsatzbereitschaft und offizielle Review-Voraussetzungen prüfen.

Sobald diese nachweislich erfüllt sind, die bestehende bedingte Einreichungsfreigabe nutzen.

Nicht unnötig auf die Fertigstellung des gesamten Ökosystems warten.

Keine zusätzlichen Scopes ohne konkreten Bedarf beantragen.

### 29.18 – Persönliche Betreiberfreigaben bündeln

Eine einzige übersichtliche Liste aller tatsächlich erforderlichen persönlichen Entscheidungen erstellen.

Ausschließlich Punkte aufnehmen, die Codex technisch oder rechtlich nicht selbst erledigen kann.

Insbesondere:

- Anbieteranmeldungen und Zwei-Faktor-Bestätigungen.
- Sichere Secret-Eingaben.
- Erforderliche OAuth-Zustimmungen.
- Visuelle Vorlagenfreigabe.
- Persönliche Smartphone-Abnahme.
- Production-Migrationen.
- Öffentliche Serverfreigaben.
- Kostenpflichtige Dienste.
- Spätere Beta-Freigabe.

Keine erneute Abfrage bereits erteilter und weiterhin gültiger Freigaben.

## 30. Verbindliche Ausführungsreihenfolge

### Arbeitspaket A – Projektgrundlage

- Masterplan 2.0 übernehmen.
- Bestehende Entwicklungsstände schützen.
- Gemeinsamen Workspace vorbereiten.
- Offene Aufgaben eindeutig zuordnen.

### Arbeitspaket B – Website abschließen

- Builder-PRs abschließen.
- Persönliche und modulare Bibliothek vervollständigen.
- Creator-Werkzeuge praktisch abnehmen.
- Bestehende Plattformanbindungen abschließen.
- Migrationen und PayPal vorbereiten.

### Arbeitspaket C – Ecosystem-Kern

- Gemeinsames CFS Account-System.
- Sichere produktübergreifende Schnittstellen.
- Gemeinsame Medienbibliothek.
- Gemeinsame Produktberechtigungen.

### Arbeitspaket D – Produktintegration

- CFScord mit der Website verbinden.
- CFS AI mit Website und CFScord verbinden.
- CFS Compute anbinden.
- Downloadcenter vorbereiten.
- Music Feedback Studio umsetzen.

### Arbeitspaket E – Gemeinsamer Betrieb

- Ecosystem Control Center.
- Hosting und Kapazitätsplanung.
- Sicherheits- und Datenschutzabnahme.
- Kostenplanung.
- Creator-Pläne und Zahlungsverwaltung.

### Arbeitspaket F – Veröffentlichung

- Vollständige lokale und isolierte Gesamtabnahme.
- Offizielle Anbieterfreigaben.
- Kontrollierte Production-Bereitstellung.
- Persönliche Betreiberabnahme.
- Gesondert genehmigte geschlossene Beta.
- Fehlerkorrekturen.
- Spätere öffentliche Freigabe.

Arbeiten ohne externe Abhängigkeiten dürfen bereits vorbereitet oder umgesetzt werden, während persönliche Freigaben anderer Bereiche noch ausstehen.

Sicherheit und Datenschutz sind durchgehend verpflichtend und nicht erst am Ende zu bearbeiten.

## 31. Gemeinsames Fortschrittssystem

Jede Aufgabe erhält eine eindeutige Kennung.

Zulässige Statusangaben:

- Geplant.
- In Arbeit.
- Implementiert.
- Lokal geprüft.
- CI bestanden.
- Integrationsgeprüft.
- Betreiberfreigabe erforderlich.
- Production-freigegeben.
- Live bestätigt.
- Blockiert.
- Pausiert.

Keine Aufgabe allein aufgrund vorhandener Dateien oder grüner CI als vollständig fertig markieren.

Der Hauptmasterplan enthält den aktuellen Gesamtstatus.

Die Fachpläne enthalten technische Einzelheiten und Nachweise.

## 32. Verbindliche Definition der Fertigstellung

Eine Funktion gilt erst dann als vollständig fertig, wenn:

- Die Implementierung vorhanden ist.
- Die Bedienung verständlich funktioniert.
- Berechtigungen serverseitig durchgesetzt werden.
- Daten gespeichert und erneut geladen werden können.
- Fehler verständlich behandelt werden.
- Mobile und Desktop-Darstellung geprüft sind.
- Relevante Sicherheitsprüfungen bestanden wurden.
- Tatsächliche Funktionen praktisch nachgewiesen sind.
- Betriebs- und Ressourcenanforderungen bekannt sind.
- Erforderliche Betreiber- und Anbieterfreigaben vorliegen.
- Eine sichere Rückfallmöglichkeit vorhanden ist.

Nicht benötigte experimentelle Funktionen dürfen deaktiviert bleiben, ohne die Fertigstellung des Kernprodukts zu blockieren.

## 33. Kriterien für die spätere Entfernung alter Projektordner

Alte Ordner dürfen erst nach einer gesonderten Betreiberentscheidung entfernt werden.

Vorher zwingend nachweisen:

- Vollständige Übernahme aller relevanten Quellcodes.
- Erhaltene Git-Historien.
- Erhaltene lokale Änderungen.
- Gesicherte persönliche Datenbanken.
- Funktionsfähige Wiederherstellung.
- Erhaltene Einstellungen und Releaseartefakte.
- Erfolgreiche Builds aus dem neuen Workspace.
- Erfolgreiche Integrationstests.
- Keine ausschließlich im alten Ordner vorhandenen Dateien.

Bis dahin bleiben alle bisherigen Projektordner erhalten.

## 34. Erster verbindlicher Arbeitsbericht

Nach Übernahme des Masterplans folgenden Bericht liefern:

BERICHT B – CFS_ZOCKT CREATOR ECOSYSTEM: MASTERPLAN 2.0 UND GEMEINSAME ENTWICKLUNGSGRUNDLAGE

Der Bericht enthält:

1. Speicherort und Git-Stand des neuen Masterplans.
2. Übernommene bisherige Fachpläne.
3. Maßgebliche Entwicklungsstände aller CFS-Produkte.
4. Gemeinsame Workspace-Struktur.
5. Bereits vorhandene Integrationsschnittstellen.
6. Tatsächlich neu umgesetzte Integrationsvorbereitungen.
7. Aktuelle offene Aufgaben und technische Blocker.
8. Ausschließlich notwendige Betreiberfreigaben.
9. Nächstes konkretes Umsetzungspaket.

Nicht bei der Erstellung des Masterplans stehen bleiben.

Anschließend unmittelbar mit den technisch möglichen Sofortaufgaben beginnen.

## 35. Übergeordnetes Entwicklungsziel

Ein gemeinsames cfs_zockt Creator Ecosystem mit:

- Einer zentralen Marke.
- Einem gemeinsamen Benutzerkonto.
- Einer gemeinsamen Medienbibliothek.
- Einer zentralen Administration.
- Einer verbundenen Creator Suite.
- Einer eigenständigen Community-Anwendung.
- Einer integrierten KI-Unterstützung.
- Einer kontrollierten lokalen Recheninfrastruktur.
- Gemeinsamen Produktberechtigungen.
- Nachhaltigen und nachvollziehbaren Betriebskosten.

Die Anwendungen bleiben technisch modular, werden aber als ein zusammenhängendes Produkt weiterentwickelt.

Sicherheit, Qualität, Benutzerfreundlichkeit und tatsächlicher Nutzen haben Vorrang vor der bloßen Anzahl neuer Funktionen.

**ENDE MASTERPLAN 2.0**
---

# 36. Verifizierter Ausgangsstand – 29.12.2026

Dieser Statusanhang ergänzt die vorstehenden Anforderungen. Er ersetzt keine späteren Laufzeit-, CI- oder Anbieterprüfungen. Lokale Pfade und Zugangsdaten stehen nicht in diesem versionierten Dokument.

## 36.1 Projekt- und PR-Stand

| Produkt/Quelle | Aktuell sichtbarer Stand | Status / Sicherheitsgrenze |
|---|---|---|
| Website – Builder-Arbeitsstand | `cstaudy/CFS-zockt-Website-Neu`, Branch `feat/universal-builder-2-templates-20261229`, Commit `cf1f68457b0fb2c0600049a4fc2f973effa041ae`, Arbeitsbaum sauber. PR #201 ist offen und Draft. | PR #201 ist auf PR #200 gestapelt. CI für `cf1f684` vollständig grün: Website-Check, s3mock, Loopback-HTTP und Gitleaks. Zusätzlich isolierter PG18-/Browserlauf für persönliche Vorlagen bestanden. Keine Aussage über Live-Bereitstellung. |
| Website – PR #200 | Offener Draft „Universal Builder 2 freeform creator core“, Head `f78d8622d738ee7f75d9309c1631dd30b947ca5a`. | Abhängigkeit vor #201; Merge weiterhin ausstehend. |
| Website – PR #195 | Offener Draft „Integrate CFS design library into creator tools“. | Vor #200/#201 einzuordnen. Kein Merge oder Deployment aus diesem Dokument. |
| Website – PR #199 | Offener Draft für den öffentlichen YouTube-Fallback. | Datenschutz, explizite öffentliche Freigabe und Kanalzuordnung bleiben Abnahmekriterien. |
| Website – PR #197 | Offener Draft für CFS-AI-Website-Intelligence, Head `0af06f446dc53ce1c423aae5fe5bb19875b4e7bc`. | Vergleich mit Production `e90b51a341e9b74ee2acafe86d9ea77586d84e1c`: diverged, 51 Commits voraus und 532 zurück. Nicht pauschal umbasieren oder mergen; erforderliche Dateien selektiv neu bewerten. |
| Website – PR #189 / #194 | Offene Drafts: PayPal-Migration 048 und Website-Studio-Migration 049. | Getrennte Migrationen; keine Production-Ausführung. Schema, Backup, Rechte, Rollback und CI erneut nur bei konkretem technischem Anlass aktualisieren. |
| CFScord | Repository `cstaudy/CFScord`, Branch `develop/phase-7-production`, Commit `bdcdda5e3818`; sechs lokale Änderungen. PR #3 offen, Phase 8.10.2. | README dokumentiert fehlende vollständige HTTP-/Geräteabnahme, unsignierte lokale Testartefakte sowie noch nicht freigegebene Update-Endpunkte. Uncommittete Dateien bleiben erhalten. |
| CFS AI | Repository `cstaudy/CFS-AI`, Branch `research/r82-compute-bridge`, Commit `97889afd7805`; 45 lokale Änderungen. | README beschreibt modellfreie Website-Planung und SVG-Vorschauen. Die lokale Service- und Forschungsarbeit ist getrennt von Website-PR #197. Änderungen bleiben erhalten; kein Cloud-KI-Aufruf. |
| CFS Compute | Repository `cstaudy/CFS-Compute`, Branch `fix/telemetry-sampling-plan-fixture`, Commit `519e515fd3b4`; Arbeitsbaum sauber. | README nennt Version 0.9.5 in Entwicklung, letzte geprüfte Alpha 0.9.4; Modellinferenz und Hardwarebeschleunigung sind nicht als abgenommen ausgewiesen. |
| CFS Compute r78 | Separater Worktree, Commit `aa0025f9ab61`, sieben lokale Änderungen, Branchzustand nicht benannt. | Als Forschungs-/Arbeitsstand erhalten; nicht als stabile Runtime oder Hardwarebeschleunigung darstellen. |
| CFS Launcher | Web-/Gerätecode liegt im Website-Repository unter `launcher/`. Ein lokal installiertes HUD-Studio-Artefakt hat am untersuchten Pfad kein eigenes Git-Root. | Installiertes Programm ist kein belegter Quellcode-Release. Gerätebindung und Produktionsverbindung gelten hier nicht als praktisch bestätigt. |
| Website-Hauptcheckout | Der ältere lokale Website-Checkout steht auf `codex/platform-design-20261212`, Commit `8f94d3fec49e`, mit 168 lokalen Änderungen. | Vollständig erhalten und aus der neuen gemeinsamen Bearbeitung ausgeschlossen, bis jede relevante Änderung gezielt gesichert und zugeordnet ist. |

## 36.2 Bestehende Basis und tatsächliche Integrationen

- Website-Login, Website-Projekte, Website-Medienbibliothek, Provideradapter und Launcher-Code sind innerhalb der Creator Suite vorhanden. Das belegt keine produktübergreifende SSO- oder Freigabeintegration.
- CFScord verwaltet seine eigene Anwendung und Datenhaltung. Ein gemeinsamer Identitätsdienst mit Website, gemeinsame Sitzungsverwaltung und automatische Kontoverknüpfung sind nicht nachgewiesen.
- CFS AI enthält lokale Planungs-/Vorschaukomponenten; CFS Compute dokumentiert eine lokale, token-geschützte API. Eine produktive Website-/CFScord-Verbindung ist nicht nachgewiesen.
- Ein kontenübergreifend gemeinsamer Medienkatalog besteht noch nicht. Die vorhandene Website-Bibliothek bleibt Website-spezifisch, bis ein getesteter und freigegebener Vertrag umgesetzt ist.
- Die bestehende Creator Suite hat 31 Designfamilien, 496 Hintergrundvarianten und im PR-Stack 26 Grundvorlagen. CFS-Originalelemente außerhalb der bereits eingebundenen Hintergründe sind nicht vollständig übernommen; generierte Massen-WebP-Dateien werden nicht in Git kopiert.

## 36.3 Arbeitsregeln für diese Ausgangslage

1. Lokale Änderungen an CFScord, CFS AI, CFS Compute r78 und dem älteren Website-Checkout nicht resetten, stashen, bereinigen oder überschreiben.
2. Jede Cross-Product-Schnittstelle bleibt Entwurf, bis Authentifizierung, Eigentümerbindung, Rechte, Tests und Fehlerverhalten praktisch nachgewiesen sind.
3. Die Builder-PR-Reihenfolge bleibt #195 → #200 → #201; offene Drafts nicht ungeprüft mergen.
4. Migrationen 048 und 049 getrennt halten und vor Production keine Migration ausführen.
5. Keine zusätzlichen Server, Cloud-KI, kostenpflichtigen Anbieter, öffentlichen Uploads, Registrierung, Beta oder Live-Zahlungen aktivieren.

## 36.4 Gemeinsame Entwicklungsgrundlage – 29.12.2026

- Ein lokaler Multi-Root-Workspace verweist auf bestehende Website-, CFScord-, CFS-AI- und CFS-Compute-Checkouts. Es wurden keine Repositories kopiert oder zusammengeführt.
- Die Workspace-Bedienhinweise liegen unter [docs/ecosystem/WORKSPACE_GUIDE.md](docs/ecosystem/WORKSPACE_GUIDE.md). Die vorgeschlagenen Verträge und der Implementierungsstatus stehen unter [docs/ecosystem/INTEGRATION_CONTRACTS_DRAFT.md](docs/ecosystem/INTEGRATION_CONTRACTS_DRAFT.md).
- Die Verträge sind Entwurf; sie erzeugen keine API-Routen oder Freigaben. Bestehende produktbezogene Authentifizierung und Datenhaltung bleiben getrennt.

## 36.5 Verknüpfte Fachpläne

Der commitfixierte Index der Website-, CFScord-, CFS-AI-, CFS-Compute-, Launcher- und Designbibliothek-Fachpläne liegt in [docs/ecosystem/SOURCE_PLAN_INDEX.md](docs/ecosystem/SOURCE_PLAN_INDEX.md).

## 37. Verbindlicher kontinuierlicher Umsetzungsauftrag – 29.12.2026

Der ergänzende Dauerauftrag gilt für die Umsetzung dieses Masterplans. Nach jedem abgeschlossenen Paket wird die nächste unabhängige Aufgabe begonnen, ohne auf einen neuen Einzelauftrag zu warten. Laufende CI und andere unabhängige Prüfungen blockieren keine nicht-konkurrierende Arbeit. Änderungen an denselben Dateien oder Branches bleiben sequenziell.

Für jede Aufgabe wird der tatsächliche Reifegrad gemäß Abschnitt 31 eingetragen. Dateien oder grüne CI allein gelten nicht als praktische Abnahme; Abschnitt 32 bleibt die Definition für „fertig“. Bei Blockaden werden mögliche Vorarbeiten erledigt, der konkrete Grund und erforderliche externe Schritt festgehalten und anschließend eine unabhängige Aufgabe fortgesetzt.

Der Handlungsspielraum umfasst Entwicklung, gezielte Tests, Dokumentation, isolierte lokale Datenbanken, Entwicklungsbranches, Commits, Pushes und Draft-PRs. Er erweitert keine bestehenden Grenzen für Production-Migrationen oder -Deployments, Providerautorisierungen, Kosten, Datenlöschungen, öffentliche Freigaben, Beta oder Live-Zahlungen. Bereits gültige Einzelfreigaben bleiben gültig.

### 37.1 Fortschritt seit dem Ausgangsstand

| Kennung | Aufgabe | Status | Nachweis / Grenze |
|---|---|---|---|
| WEB-UB2-PT-01 | Kontogebundene Universal-Builder-Vorlagen praktisch prüfen | CI bestanden; Integrationsgeprüft | Commit `cf1f68457b0fb2c0600049a4fc2f973effa041ae` in Draft PR #201. Isolierter PG18-Lauf: Speichern, erneutes Laden, Fremdkontozugriff abgewiesen, Versionskonflikt, Archivierung und Listenfilter bestanden. Browsermatrix 58 Seiten × 4 Viewports bestanden. Keine Production-Abnahme. |
| ECO-DOC-01 | Dauerauftrag und Fortschrittsregel im Ecosystem-Masterplan verankern | Implementiert | Commit `9bd3b64`; Draft PR #202. |
| ECO-IDENTITY-01 | CFScord-Anmeldungsgrenze und sichere Übergabeform prüfen | Lokal geprüft | Read-only Prüfung von CFScord `develop/phase-7-production` bei `bdcdda5e3818cfc9378f289e4375198a13a4f6e4`; Details in §37.3. Kein Repositoryinhalt geändert. |
| ECO-IDENTITY-02 | Produktgebundene Grant-Form und Grenzen synthetisch prüfen | Lokal geprüft | Vier Node-Tests bestanden. Schema prüft Claim-Form und höchstens fünf Minuten; Signatur, Code-Austausch, Consent und API sind nicht implementiert. |
| ECO-AI-LOCAL-01 | Vorhandene lokale CFS-AI-Planung und SVG-Vorschau starten | Lokal geprüft | `py -B -m cfs_ai website-plan --query "Navigation und Seitenstruktur"` meldete `model_used:false`, `actions_executed:false` und eine auf Website-Revision `0af06f4` gepinnte PR-#197-Quelle. Deterministische SVG-Vorschau mit lokalem CLI-Aufruf ausgegeben; kein Cloudmodell oder Remote-Asset verwendet. |
| ECO-COMPUTE-LOCAL-01 | CFS-Compute-Loopback-API und vorhandenen Node-Adapter prüfen | Lokale Validierung bestanden | Auf Commit `519e515fd3b4a42bf77108c5bfe50015ef42548f`: `VALIDATE-LOCAL.py --node` bestand Compile, Python-Tests, CLI-Version und Node-Integration. Zusätzlich API-Test: 4 Python- und 2 gezielte Node-Tests bestanden. Keine Modellinferenz, Windows-GUI- oder GPU-Abnahme. |
| ECO-AI-WEB-PR-01 | CFS-AI-Website-Intelligence-PR mit Production vergleichen | Blockiert – selektive Portierung nötig | PR #197 diverged: 51 Commits voraus / 532 zurück. Historische Quelle bleibt Referenz; kein Rebase oder Merge. |
| ECO-AI-BRIDGE-01 | Vorhandene lokale Outbound-Bridge als Integrationsbasis prüfen | Lokal geprüft; Laufzeitfreigabe offen | Der lokale v20-Worker beschreibt HTTPS nach Website und localhost zur AI-App; seine Dateien sind Teil der 45 nicht committeten CFS-AI-Änderungen. Kein Worker gestartet und kein Secret eingegeben. |

### 37.2 Unmittelbare Fortsetzung

1. PR #202 mit dieser Regel und dem verifizierten Teststand aktualisieren; Draft beibehalten.
2. PR #201 für den nachgewiesenen PG18-Vorlagenablauf aktualisieren; Draft beibehalten.
3. Als nächstes die aktuelle Website-Revision gegen die von CFS AI genutzte, auf PR #197 gepinnte Wissensquelle vergleichen. Erst danach eine Quelle aktualisieren; keine automatische Übernahme von Vorschlägen.
4. Die Website-/CFS-AI-Adapter an die tatsächlich getestete CFS-Compute-API angleichen und den Ablauf nur lokal mit Loopback, synthetischem Token und ausgeschaltetem Chat prüfen. Keine Hardwarebeschleunigung oder Modellinferenz behaupten, sofern sie nicht tatsächlich nachgewiesen wird.
5. Technische Arbeiten zu Provider- und Produktintegrationen weiterführen, wenn die notwendige Autorisierung fehlt: Adapter, Validierung, Fehlerzustände und synthetische Tests können fortgesetzt werden; echte Providerverbindungen bleiben als „Betreiberfreigabe erforderlich“ markiert.

Keine bestehenden Checkout-Änderungen werden durch diese Ergänzung überschrieben oder bereinigt.

### 37.3 CFScord-Identitätsgrenze – read-only Befund

Die Quelle `CFScord/lib/auth.ts` bei Commit `bdcdda5e3818cfc9378f289e4375198a13a4f6e4` setzt ein eigenes `cfscord_session`-Cookie. Das Cookie ist ein HS256-signiertes JWT mit `sub` und `jti`; jede Sitzung wird zusätzlich in der CFScord-Datenbank gegen Ablauf und Widerruf geprüft. Das Signing-Secret wird aus dem CFScord-Prozess gelesen. Damit ist das Weiterreichen oder serverseitige Wiederverwenden des CFScord-Cookies beziehungsweise Secrets keine geeignete Produktintegration.

Nächster Vertragsschritt: getrennten, kurzlebigen, einmal verwendbaren Code-Austausch mit PKCE und exakter Produkt-Audience spezifizieren; der Zielservice erzeugt anschließend seine eigene lokale Sitzung. Kontoverknüpfung benötigt bestätigte Benutzerzustimmung; gleiche E-Mail-Adressen genügen nicht. Das ist zunächst ein lokaler Vertragstest mit synthetischen Konten, keine livefähige SSO-Implementierung. Die sechs lokalen CFScord-Dateien bleiben unverändert.

Der ergänzende Claim-Formvertrag liegt in [docs/ecosystem/contracts/identity-grant-v0.1.schema.json](docs/ecosystem/contracts/identity-grant-v0.1.schema.json). Vier lokale Tests bestanden mit `node --test docs/ecosystem/contracts/test-identity-grant-contract.mjs`. Sie prüfen ausschließlich Form, Produktbindung und Zeitgrenzen; kryptografische Signatur, Authorization-Code-Austausch, Einwilligung und produktübergreifende Laufzeit sind damit nicht abgenommen.

### 37.4 CFS-Compute-API – lokaler Laufzeitbefund

Auf dem sauberen CFS-Compute-Checkout `519e515fd3b4a42bf77108c5bfe50015ef42548f` bestand `py -B VALIDATE-LOCAL.py --node`: Compile, kompletter Python-Testlauf, CLI-Version und Node-Integration; Exitcode 0. Gezielt bestanden außerdem die vier API-Unittests und zwei vorhandenen Node-Integrationstests (`integration/cfs-ai-compute.test.cjs`, `integration/cfs-ai-real-api.test.cjs`). Der echte Python-API-Prozess blieb loopback-gebunden; Tests nutzten synthetische Tokens und prüften Status/Ressourcen, Adapterantwort und Zurückweisung eines falschen Tokens. Chat/Inferenz wurde nicht aktiviert. Damit sind weder ein CFS-AI-End-to-End-Fluss noch Modellinferenz, Windows-GUI, GPU-Beschleunigung oder Produktivbetrieb bestätigt.

### 37.5 Website-Intelligence-Branch – selektive Übernahme statt Rebase

GitHub-Commitvergleich PR #197 Head `0af06f446dc53ce1c423aae5fe5bb19875b4e7bc` mit Production `e90b51a341e9b74ee2acafe86d9ea77586d84e1c` ergab `diverged`, `ahead_by=51`, `behind_by=532`. Wegen dieser Abweichung bleibt PR #197 unverändert. Spätere Übernahme beginnt mit Review einzelner relevanter Dateien und aktueller Regressionstests auf einem separaten, aktuellen Branch.

### 37.6 Vorhandene CFS-AI-Outbound-Bridge – read-only Befund

Im lokalen CFS-AI-Arbeitsstand liegt unter `CFS_AI_LOCAL_SERVICE_v20/` ein v20-Bridge-Worker. Die gelesene Dokumentation und der Worker sehen HTTPS zur Website, einen lokalen AI-Service auf loopback, einen erlaubten API-Pfad-Katalog und eine Umgebungsvariable für das Bridge-Token vor. Die lokalen Dateien gehören zum nicht committeten Arbeitsstand; nichts davon wurde gestartet oder verändert. Das belegt keine aktuelle Serverroute, keinen laufenden Dienst und keine Website-Verbindung.

Ein späterer lokaler Spike muss zuerst die exakte Website-Revision, serverseitige Admin-/Consent-Gates, die erlaubten mutierenden Routen, Fehlerredaktion, Tokenrotation/Widerruf, Lease- und Replay-Regeln sowie lokale Loopback-Bindung prüfen. Kein Token zwischen Browsern oder Produkten weitergeben. Der `autonomous/run-now`-Pfad darf ohne ausdrückliche einzelne Freigabe und unabhängigen Sicherheitsnachweis nicht aufgerufen werden.

# CFS Guide und CFS AI – Entscheidungsvorlage

Stand: 30.11.2026 · Grundlage: Auftrag 14.7.3 · geprüft gegen `808fa03c774a975f2877f510fc22bbcdc8f7e3ba`

Diese Vorlage dokumentiert die unabhängige Bestandsaufnahme. Sie trifft keine eigenständige Entfernung- oder Aktivierungsentscheidung. Auftrag 15 bleibt zurückgestellt.

## 17 Abschlussfragen

| Nr. | Eindeutige Antwort |
|---:|---|
| 1 | CFS Guide sollte neue Nutzer einführen und kontextbezogene, sichere Hilfe für Website und Creator-Werkzeuge bieten. |
| 2 | Er bietet aktuell lokale statische FAQ-/Kontextantworten, Hilfe-Drawer, vier Journeys und ein Dashboard-Onboarding mit einigen echten Statusabfragen. |
| 3 | Vollständige Guide/Help/Journey-Einbindung: `account`, `audio-studio`, `cfs-ai`, `cut-studio`, `dashboard`, `editor`, `games`, `integrations`, `launcher`, `launcher-connect`, `scene-studio`, `settings`, `setup`, `shop`, `shop-product`, `stream-maker`, `stream-studio`, `technical-status`, `tiktok`, `universal-builder`, `widget-studio`. Onboarding allein: `login`, `verify-email`. Alle übrigen Seiten und `index.html` haben keine Guide-Komponente. |
| 4 | Es fehlen freie semantische Hilfe, serverseitiger Fortschritt/Resume, technische Schrittverifikation, vollständige Tooltips/Tours, dedizierte Vertragstests und manuelle Screenreader-Abnahme. |
| 5 | Technisch ja: gemeinsame CSS-/Dialogschichten und Responsive-Verträge sind vorhanden. Eine finale visuelle Einzelabnahme ist noch offen. |
| 6 | CFS AI sollte Admin-Chat, Website-/Plattformwissen, Template-/Preview-Vault, Roadmap, menschlich freizugebende Proposals und eine sichere lokale Outbound-Bridge unterstützen. |
| 7 | Aktuell existieren nur UI, leere/konfigurationsabhängige Statusantworten und vorbereitete Fehlerpfade. Es gibt keine echte Inference. |
| 8 | Nein. Im Checkout existiert keine funktionsfähige KI-Anbindung und es wurden keine KI-API-Aufrufe ausgeführt. |
| 9 | Kein Provider und kein Modell ist im aktuellen Code produktiv unterstützt. Ollama wird nur als möglicher lokaler Dienst beschrieben; `CFS_AI_*` sind Konfigurationsnamen, kein implementierter Adapter. |
| 10 | Es fehlen Admin-API-Gate, Provider/Modelladapter, Bridge-RPC, Persistenz, Context-/Prompt-Schutz, Limits/Kostenkontrolle, Proposal-Ausführung/Rollback und Designfactory-Backend. |
| 11 | Derzeit keine KI-Laufkosten. Später: lokale Rechen-/Betriebskosten oder Provider-, Worker- und Netzwerkkosten; zusätzlich Datenschutz-/Betriebsaufwand. Provider-Preise sind noch nicht entscheidbar. |
| 12 | Beide Systeme sind nur über UI-Text und Links verbunden. Es gibt keine gemeinsame Wissensquelle oder Runtime-Kopplung. |
| 13 | Ja: kontextbezogene Navigation, Plattformhinweise und Creator-Erklärungen könnten sich überschneiden. Der Guide ist deterministisch; CFS AI wäre generativ. Diese Trennung ist noch nicht durch einen gemeinsamen Kontextvertrag abgesichert. |
| 14 | Guide redaktionell und testseitig vervollständigen; CFS AI zunächst pausiert lassen und erst nach Sicherheits-/Kosten-/Providerentscheidung als streng begrenzten, read-only Vorschlagsdienst bauen. |
| 15 | Empfehlung: behalten und gezielt verbessern, nicht entfernen. Der bestehende Guide liefert bereits risikoarme Orientierung. |
| 16 | Empfehlung: behalten, aber ausdrücklich als geplant/pausiert markieren. Weder aktivieren noch entfernen, bevor Architektur und Sicherheitsgrenzen entschieden sind. |
| 17 | CFS Guide ist ein technischer Teilblocker für Vollständigkeit (offene Tests/fehlende Dauerfunktionen), aber kein Grund für eine autonome Produktentscheidung. CFS AI ist derzeit kein produktives Feature und darf nicht als KI-Funktion freigegeben werden. Echte Provider-, Mail-, OBS-, Geräte- und manuelle Screenreader-Abnahmen bleiben Teil der späteren Gesamtabnahme. Migration 026 am Ziel-Ledger bleibt unabhängig davon ein Produktionsfreigabeblocker. |

## Optionen für CFS Guide

| Option | Nutzen | Nachteile/Umfang | Abhängigkeiten, Risiko, Kosten | Abnahmeauswirkung |
|---|---|---|---|---|
| A behalten | Sofort nutzbare, deterministische Orientierung | Text-/Linkreview und klare Statuskennzeichnung nötig | geringe Kosten; Risiko veralteter Hinweise und fehlender Tests | als teilweise technisch bereit dokumentierbar |
| B gezielt verbessern (Empfehlung) | Vollständige aktuelle Hilfe, belastbare Journeys und Accessibility | Vertragstests, Redaktionsprozess, ggf. Account-Fortschritt/API | zusätzliche Entwicklungs-/Reviewkosten; Persistenz erhöht Datenschutzumfang | offene Arbeiten bleiben messbar und abnehmbar |
| C mit AI zusammenführen | Gemeinsamer Einstieg und Kontext | gemeinsame Wissens-/Berechtigungsarchitektur nötig; höheres Sicherheitsrisiko | Provider-/Betriebskosten möglich; Prompt Injection und Datenabfluss | erst nach AI-Sicherheitsfreigabe |
| D entfernen | weniger Clientkomponenten | Dashboard-/Login-/Seitenreferenzen, Assets und Nutzerhilfe müssten bereinigt werden | Migrations- und Supportkosten; Funktionsverlust | nicht ohne Auftraggeberentscheidung |

## Optionen für CFS AI

| Option | Nutzen | Nachteile/Umfang | Abhängigkeiten, Risiko, Kosten | Abnahmeauswirkung |
|---|---|---|---|---|
| A Umfang behalten, pausiert | Kein falscher KI-Anspruch; UI kann als Konzept bleiben | weiterhin viele vorbereitete, nicht funktionale Pfade | keine aktuellen KI-Kosten; klare Deaktivierungsanzeige erforderlich | kein produktiver AI-Abnahmestatus |
| B gezielt verbessern | Echter, begrenzter read-only Vorschlagsdienst möglich | neue Architektur für Provider, Bridge, Persistenz, Guard, Limits und Audit | hohe Sicherheits-/Datenschutzprüfung; laufende lokale oder Providerkosten | eigener Sicherheits- und Realabnahmeblock |
| C mit Guide zusammenführen | eine Hilfeoberfläche und ein Kontextvertrag | Guide würde von AI-Verfügbarkeit abhängig; höhere Komplexität | Prompt Injection, Datenabfluss und widersprüchliche Antworten | erst nach gemeinsamer Runtime-/Sicherheitsabnahme |
| D entfernen | keine offenen AI-Versprechen und weniger Wartung | Admin-/Creator-Navigation, Assets, Katalog- und Dokumentationsverweise bereinigen | Entfernung selbst ist ein neuer Scope und muss geplant werden | nur nach expliziter Entscheidung |

## Empfehlung und Reihenfolge

1. CFS Guide behalten, veraltete/mehrdeutige Texte redaktionell prüfen, die fehlenden Contract-/Accessibility-Nachweise ergänzen und dabei keine entfernten Streamdesignpakete wieder einführen.
2. CFS AI als `BEWUSST PAUSIERT` belassen. Keine Providerkonten, Schlüssel oder Echtaufrufe verbinden.
3. Vor jeder AI-Weiterentwicklung zuerst serverseitige Admin-Autorisierung, Daten-/Löschmodell, Prompt-/Tool-Allowlist, Kostenbudget und Providerentscheidung festlegen.
4. Eine spätere Zusammenführung nur als gemeinsame Wissens-/Navigationsebene prüfen; Guide und AI dürfen keine gemeinsamen privilegierten Aktionen erhalten.
5. Auftraggeber und ChatGPT entscheiden anschließend über Behalten, gezielte Verbesserung oder Entfernung. Auftrag 15 wird nicht gestartet.

## Freigabeblocker und Nicht-Blocker

| Kategorie | Einstufung |
|---|---|
| Technisch fehlend | CFS AI-Inference, Provider/Modell, Bridge, Persistenz, serverseitiges Admin-Gate, Proposal-Ausführung, Guide-Dauerfortschritt und dedizierte Guide-Tests. |
| Lokaler Nachweis offen | Manuelle Mobile-/Screenreader-/geschützte Browserabnahme; Edge-CDP-`Page.enable`-Timeout bleibt dokumentiert. |
| Spätere gemeinsame Realabnahme | Provider, Mail, OBS, Zielgeräte, manuelle Screenreader sowie echte Konten bleiben außerhalb dieses Dokumentationsauftrags. |
| Unabhängiger Produktionsblocker | Migration 026 muss am tatsächlichen Ziel-Ledger geprüft werden. |
| Schutzgrenzen | Keine Funktionen entfernt/aktiviert, keine KI-Aufrufe, keine Schlüssel/Providerkonten, keine DB-/ACL-/PR-/Deploymentänderung. |

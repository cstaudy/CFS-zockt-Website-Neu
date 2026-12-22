# Auftrag 14.7.4 – CFS Guide und CFS AI

Stand: 30.11.2026  
Ausgangsstand: `d2b2aa7f41191124ff1bd70497baf565a6f8bd30`  
Geprüfter Commit: siehe `git rev-parse HEAD` im Paketmanifest; der Bericht wird gemeinsam mit diesem Commit ausgeliefert.

## Entscheidung und Umfang

Der CFS Guide ist die aktive Website-Hilfe. Er ist lokal, regelbasiert und ohne Provider- oder KI-Aufruf. Das Symbol ist diskret, standardmäßig geschlossen und öffnet sich nur nach einer bewussten Nutzeraktion. Es gibt keine automatische Begrüßung, kein Tour-Popup, keinen Blink-/Badge-Zwang und keine Layoutüberlagerung auf technischen OBS-, Launcher-, Studio-, Editor-, Runtime- oder Admin-Seiten. Journeys bleiben manuell startbar; ihr Fortschritt und die Guide-Anzeigeeinstellung bleiben lokal im Browser.

CFS AI ist bewusst pausiert. Die Chat-, Bridge-, Proposal-, Roadmap-, Harvest- und Designfactory-Oberflächen sind aus aktiven Einstiegen entfernt bzw. deaktiviert. `pages/cfs-ai.html` ist nur noch eine transparente Statusseite ohne aktive AI-Skripte. Alle Creator- und Admin-CFS-AI-API-Pfade liefern unabhängig von Session, Methode oder vorhandenen Umgebungsvariablen `410 CFS_AI_DISABLED`. Es gibt keine echten KI-Aufrufe, keine Providerkonten, keine Schlüssel und keine Kosten.

Eine spätere KI darf ausschließlich als optionale, sicher getrennte Erweiterung innerhalb des CFS Guide entstehen. Dafür sind vorab Architektur-, Datenschutz-, Prompt-Injection-, Kosten-, Quoten-, Lösch-, Audit-, Provider- und Realabnahmen erforderlich. Auftrag 15 bleibt zurückgestellt.

## Bestandsaufnahme Guide

| Bereich | Ist-Stand | Grenze / Nachweis |
|---|---|---|
| Regelhilfe | Kontextantworten und FAQ für Account, Sicherheit, Plattformen, Launcher, OBS, Shop, Admin und Support | lokale Antworten; keine freie KI |
| Einbindung | öffentliche Startseite, Auth-/Account-/Creator-/Plan-/PlayStation-/Security-/Support-Seiten sowie bestehende geeignete Creator-Seiten | technische Seiten werden per Pfad ausgeschlossen |
| Journeys | Maker, Shop, Cut und Help mit lokalem Fortschritt, Resume und Reset | keine geräteübergreifende Persistenz und keine automatische URL-Öffnung |
| Barrierearme Bedienung | Button mit zugänglichem Namen, Dialogstruktur, Escape-Schließen, Fokus auf Eingabe, sichtbare Tastaturfoki | manuelle Screenreader-Realabnahme bleibt offen |
| Settings | lokale Anzeigeoption in Guide und Einstellungen; Re-Enable über Einstellungen oder `CFSGuideV5.enable()` | keine serverseitige Präferenz |
| Aktualität | entfernte vorgefertigte Streamdesignpakete werden nicht mehr empfohlen; Einschränkungen werden als Grenzen formuliert | redaktionelle Gesamtprüfung bleibt Bestandteil der Realabnahme |

## CFS-AI-Bestandsaufnahme

| Prüfpunkt | Ergebnis |
|---|---|
| Echte KI-Anbindung | nicht vorhanden und bewusst deaktiviert |
| Aktive UI / Navigation | entfernt; direkte Statusseite enthält keine Chat-/Action-Steuerung |
| Serverroute | fail-closed `410 CFS_AI_DISABLED`, ohne Account- oder Datenbankprüfung |
| Sicherheit | keine Providerverbindung, keine Schlüssel, keine externen Requests; spätere Sicherheitsarchitektur offen |
| Datenschutz | keine AI-History, kein Prompt- oder Provider-Logging; Lösch-/Aufbewahrungskonzept für später offen |
| Kosten | keine laufenden AI-Kosten; Budget-/Quota-/Billing-Entscheidung für später offen |
| Zusammenspiel | Guide bleibt eigenständig; spätere KI wäre eine optionale, explizit getrennte Erweiterung, niemals stiller Fallback |

## Technische Funktionsgrenzen

Der Guide weist vorhandene Website-Funktionen nur als Orientierung aus. Twitch, TikTok, YouTube, Discord und PlayStation bleiben durch ihre jeweiligen Provider-, Scope-, Daten- und Realabnahmegrenzen eingeschränkt. Discord ist kein Community-Datenfeed mit Mitgliederliste: es gibt keinen Discord-OAuth-Login und keinen Nachweis eines vollständigen privaten Community-Datenabrufs. PlayStation besitzt keinen vollständig zugesicherten PSN-Livekatalog; sichtbar sind nur bestätigte Launcher-/Import-/manuelle Daten. OBS und der Windows-Launcher bleiben technische Integrationen mit separater Geräte- und manueller Abnahme.

Nicht vollständig implementiert bzw. nicht als vollständig auszuweisen bleiben insbesondere: echte Provider-OAuth-/Datenabnahmen, vollständige PSN-Livekatalog-Synchronisierung, Discord-Privatdaten, echte KI-Funktionen, serverseitiger Guide-Fortschritt und manuelle Screenreader-/Geräteabnahmen. Die vorgefertigten Streamdesignpakete bleiben entfernt.

## Ausgeführte Nachweise

| Test | Ergebnis |
|---|---|
| `node --check assets/js/cfs-guide-v5.js` | PASS |
| `node --check assets/js/cfs-guide-journeys.js` | PASS |
| `node --check assets/js/cfs-help-v6.js` | PASS |
| `node --check assets/js/page-admin-v197.js` | PASS |
| `node --check assets/js/cfs-r14-admin-overview.js` | PASS |
| `node scripts/test-cfs-ai-disabled.mjs` | PASS; 8 direkte GET-/POST-Anfragen, fail-closed 410 |
| `node scripts/test-website-function-inventory.mjs` | PASS; 58 Seiten, 26 Flows |
| `node scripts/test-html-integrity.mjs` | PASS; 55 Seiten, 2303 IDs, 87 lokale Anker |
| `node scripts/test-responsive-contract.mjs` | PASS; 58 Seiten, Breakpoints 980/760/520 |
| `node scripts/test-creator-module-catalog.mjs` | PASS |
| `git diff --check` | PASS |

Die bereits anerkannten PostgreSQL-, FFmpeg- und Launcher-Prüfungen wurden ohne Anlass nicht wiederholt. Echte Provider-, Mail-, OBS-, Geräte- und manuelle Screenreader-Prüfungen bleiben Bestandteil der späteren gemeinsamen Gesamtabnahme.

## Matrix- und Paketnachweis

Die SOLL-IST-Funktionsmatrix, das Website-Funktionsinventar, der Creator-Modulkatalog, die technische Abschlussmatrix und der Masterplan behalten historische Zeilen nachvollziehbar bei; dieser Bericht ist der aktuelle 14.7.4-Statuszusatz und überschreibt die alte CFS-AI-Platzhalterbewertung: aktiv ist nur der regelbasierte Guide, CFS AI ist pausiert und API-seitig deaktiviert.

## Schutzgrenzen

Kein Push, Merge, Deployment, Produktionsdatenbankzugriff, PR-Änderung, Migrationsänderung, ACL-Eingriff, Providerkonto, OBS-Schreibzugriff, Multi-Publisher, Billing oder Commerce. Die Haushalts-App bleibt ausgeschlossen. Keine Funktion wurde eigenständig entfernt; CFS AI wurde ausschließlich gemäß Auftrag deaktiviert und dokumentarisch für eine spätere Entscheidung abgegrenzt.

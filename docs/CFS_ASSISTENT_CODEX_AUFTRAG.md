# CFS Assistent – Entwicklungsauftrag, Phase 1

Status: Planung, keine Implementierung oder Freigabe. Basis: main 7808447a26fc51d906e97bfc81d7cae4baed83cd. Vor Änderungen AGENTS.md und die dort genannten Referenzen vollständig prüfen; aktuelle Produktions- und Entwicklungsstände vergleichen. Keine pauschale Zusammenführung.

## Ziel
Bestehende CFS AI als private, mobile Verwaltungszentrale aus dem vorhandenen Adminbereich weiterentwickeln. Keine zweite Website und keinen doppelten Assistenten bauen. CFS Backup bleibt ein eigenständiges System. Keine zusätzlichen laufenden Kosten in Phase 1, keine GitHub Actions, kein neuer Hosting-Dienst.

## Vorhandene Ansatzpunkte
- pages/admin.html und assets/js/page-admin-v197.js: Einstieg, Status und vorhandenes Admin-Terminal.
- pages/cfs-ai.html, assets/js/page-cfs-ai.js und assets/css/cfs-ai.css: vorhandene KI-Oberfläche mit Chat, Vorschlägen, Roadmap und Bridge.
- server.js: bestehende Status- und AI-Routen; Verhalten und Antwortverträge gegen die Oberfläche prüfen. Konfiguriert bedeutet nicht verbunden.
- Bestehende Authentifizierung, verifizierte Adminrolle und gegebenenfalls frische MFA-Freigabe serverseitig wiederverwenden. Vor einer privaten Freigabe die gesamte Zugriffskette einschließlich direkter API-Aufrufe prüfen. Eine versteckte HTML-Oberfläche oder eine E-Mail-Adresse alleine ist keine Zugriffsprüfung.

## Phase 1: ohne aktives KI-Modell
1. Bestandsaufnahme und Baseline-Tests lokal. Vorhandene UI und freigegebene Markenoptik beibehalten.
2. Bestehenden Admin-Einstieg zu CFS AI als zentrale Assistenzoberfläche weiterentwickeln. Keine duplizierten Chat-, Roadmap- oder Bridge-Module.
3. Private Projektübersicht, Aufgaben, Entscheidungsnotizen und vorbereitete Codex-Aufträge. Zunächst nur explizit eingetragene oder geprüfte interne Statusinformationen. Keine erfundenen Daten. Unbekannt, deaktiviert, veraltet, erreichbar und geprüft eindeutig unterscheiden.
4. Eine manuelle Übergabe an ChatGPT und Codex ermöglichen: kopierbarer, vom Betreiber kontrollierter Kontexttext ohne Secrets; keine automatische Übertragung von privaten Inhalten. Kein Einbetten von ChatGPT-Login oder Wiederverwenden von Sitzungsdaten. Kein Versprechen einer gemeinsamen ChatGPT-Erinnerung.
5. Austauschbare serverseitige Provider-Schnittstelle für eine spätere autorisierte KI-Anbindung; standardmäßig deaktiviert. Ohne Modell keine simulierten KI-Antworten. Keine externen Modellaufrufe und keine API-Schlüssel im Browser.
6. CFS Backup später nur lesend über die separat abgenommene Statusschnittstelle anbinden. Bis dahin Status nicht verbunden; keine Fernsteuerung, kein Zugriff auf Dumps, Schlüssel oder Passwortdateien. Externe Dienste nur nach individueller Freigabe anbinden.

## Sicherheit und Abnahmekriterien
- Nicht angemeldet: 401; Nicht-Admin: 403; fehlende erforderliche Sicherheitsfreigabe: gesperrt. Berechtigungen bei jedem Zugriff serverseitig testen.
- Keine öffentlichen persönlichen Aufgaben, Projektnotizen, Tokens, Logs oder Zugangsdaten. Dieses Repository ist öffentlich; echte Betriebsdaten gehören nicht in Git, auch nicht in Branches.
- Keine beliebigen Shell-Befehle, SQL-Ausführung, externen URL-Abrufe oder autonomen Schreiboperationen. Vorschläge bleiben Vorschläge; spätere Aktionen nur nach gesonderter Freigabe.
- Persistenz erst nach Prüfung der vorhandenen Datenmodelle; Entwurfsmigration nur lokal/isoliert. Eingaben begrenzen und validieren, Ausgaben sicher darstellen, keine privaten Inhalte in Logs oder Browser-Dauerspeicher.
- Tests: anonyme/Creator-/Admin-Zugriffe, direkte API-Aufrufe, deaktivierter Provider, Fehlerzustände, Datenminimierung, responsive iPhone-/Desktop-Ansicht und Regression bestehender Adminfunktionen. Nur tatsächliche Tests als bestanden melden.
- Kein Merge nach main, kein Deployment, keine Produktionsmigration, keine Tarifänderung. Arbeit auf separatem Branch mit Diff, Tests, offenen Risiken und Rückfallplan vorlegen.

## Spätere Phase
KI-Anbindung erst nach bewusster Wahl einer unterstützten Schnittstelle, Datenschutzprüfung, Kostenfreigabe und Sicherheitsabnahme. Das vorhandene Bridge-Konzept ist kein Nachweis eines laufenden lokalen Dienstes. ChatGPT und Codex bleiben zunächst separat nutzbare Werkzeuge.

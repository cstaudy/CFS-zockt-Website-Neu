# Auftrag 09 – Creator Dashboard, Creator Suite und Provider-Grundlagen

Stand: 29.11.2026
Repository: `CFS-zockt-Website-Neu`
Branch: `security/staging-neon-tls-20261125`
Ausgangs-HEAD: `ae136a6cb0b630f4c7b03f99bdb92660e01fc44b`

## Ergebnis

**Technischer Teil dieses Arbeitspakets: PASS.**

Der bestehende Creator-Dashboard-/Creator-Suite-Vertrag bleibt erhalten. Der
konkrete Admin-Creator-Blocker aus Auftrag 08 wurde behoben: Die Oberfläche
erhält nun einen echten, accountbezogenen read-only Überblick aus den bereits
vorhandenen Tabellen.

Die Gesamtplattform ist weiterhin **BLOCKIERT**, weil Provider-Realabnahmen,
PG18-/Browserabnahmen, Migration 026 und mehrere nicht modellierte Beta-,
Release- und Shopbereiche offen sind.

## Implementierte Korrektur

### Admin-Creator-Overview

Neu:

- `GET /api/admin/creator-suite/overview`
- `src/admin-creator-suite.js`
- `scripts/test-admin-creator-overview.mjs`

Die Route verlangt weiterhin die bestehende Admin-Bedingung. Sie liest nur:

- Accounts und E-Mail-Bestätigungsstatus;
- Creator-Projekte mit Widget-/Szenenanzahl und veröffentlichten Snapshots;
- Launcher-Gerät, Version, Heartbeat und gemeldeten OBS-Status;
- TikTok-Verbindungszeitpunkt und Ablaufmetadaten.

Nicht gelesen oder projiziert werden Access-/Refresh-Tokens, Provider-IDs,
Projekt-JSON, Passwörter oder andere Geheimnisse.

Die abgeleitete Readiness ist ausdrücklich auf vier lokale Nachweise begrenzt:
bestätigte E-Mail, veröffentlichtes Widget, veröffentlichte Szene und
aktueller Launcher-Heartbeat. Provider-LIVE wird daraus nicht abgeleitet.

Beta-, Live- und Profilwerte ohne vorhandene Datenquelle bleiben `null` oder
`unknown`. Die Admin-Oberfläche zeigt fehlende Followerdaten als `–` und
deaktiviert die nicht implementierte TikTok-Sync-Aktion.

## Tatsächlicher Providerstand

| Plattform | Ist-Stand | Status |
|---|---|---|
| Twitch | OAuth, verschlüsselte Tokenablage, Profil-/Status-Sync, öffentliche Projektion | IMPLEMENTIERT / externe Abnahme offen |
| TikTok | OAuth, verschlüsselte Tokenablage, Status, Videoabruf, Disconnect | IMPLEMENTIERT / persistenter Sync offen |
| YouTube | keine Website-3-OAuth-Implementierung | OFFEN |
| PlayStation | validierter, accountgebundener Launcher-Import | IMPLEMENTIERT / autorisierte Quelle offen |
| Discord | öffentliche Community-Verlinkung, keine Zahlenquelle | OFFEN |
| OBS | lokale Electron-/Launcher-Read-only-Grundlage | REALABNAHME OFFEN |

Die vollständige Zielarchitektur steht in
`docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md`.

## Bewusst nicht implementiert

Ohne neue Migration und ohne belastbare vorhandene Datenquelle wurden nicht
als fertig ausgegeben:

- Beta-Feedback, Beta-Sessions und Cohorts;
- Release-Acceptance und Go/No-Go-Ledger;
- TikTok-Profil-/Follower-Persistenz;
- YouTube-OAuth und Discord-Statistikquelle;
- PSN-Automatik außerhalb des Launcher-Imports;
- OBS-Schreibfunktionen, Live-Veröffentlichung und Multi-Publisher;
- Billing, Commerce und Shop-Factory.

Die entsprechenden Admin-Oberflächen bleiben deshalb teilweise
`UNVOLLSTÄNDIG` bzw. blockiert. Es wurden keine Schein-APIs und keine
erfundenen Erfolgszustände ergänzt.

## Sicherheitsprüfung

- Admin-Route nutzt die bestehende serverseitige Admin-Prüfung.
- Daten werden account-/projektbezogen aus SQL-Aggregaten gelesen.
- Keine Token-, Passwort-, Provider-ID- oder Rohantwort-Projektion.
- Keine neue Migration und keine Änderung bestehender Migrationen.
- Keine Änderung an TLS, Session-, CSRF-, Origin- oder Launcher-Sicherheit.
- Keine Produktionsdatenbank, Staging-Datenbank oder externe Providerzugänge
  verwendet.

## Tests

Der neue Regressionstest prüft synthetisch:

- Online-/Offline-Launcher und OBS-Evidence;
- frische und unbekannte TikTok-Verbindungen;
- Account-/Projektmetriken;
- Readiness-Berechnung;
- neutrale `null`-Zustände für Beta, LIVE und Providerprofil;
- Ausschluss von Token- und Provider-Secret-Spalten aus dem SQL-Vertrag.

Vollständige Testkette und Secret-Scan folgen nach der Dokumentationsänderung
erneut. Externe Realabnahmen werden nicht als lokale Tests ausgegeben.

## Rollback

Die Codeänderungen dieses Auftrags können einzeln mit
`git revert <Commit-SHA>` zurückgenommen werden. Es gibt keinen
Datenbank-Rollback, weil keine Migration und kein Datenbankzugriff ausgeführt
wurde.

## Folgeauftrag 10

Als nächstes sollten die einzelnen Editoren und ihre Projektlebenszyklen
authentifiziert abgenommen werden: Widget, Scene, Stream, Cut, Audio und
Universal Builder. Dabei zuerst atomare Revisionen, Besitzprüfung,
Fehlerzustände und mobile Bedienbarkeit abnehmen; Provider-LIVE und OBS-
Schreibfunktionen bleiben außerhalb des Umfangs.

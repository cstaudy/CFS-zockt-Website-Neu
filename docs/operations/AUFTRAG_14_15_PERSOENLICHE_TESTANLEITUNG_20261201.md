# Auftrag 14.15 - Zentrale persoenliche Testanleitung

Diese Anleitung ist fuer einen normalen lokalen Windows-Benutzerlauf gedacht. Sie verwendet ausschliesslich die isolierte PostgreSQL-18.6-Testumgebung, lokale synthetische Konten und lokale Provider-/Launcher-Testdaten. Keine Secrets in Chat, Git, Screenshots oder ZIPs eintragen.

## 1. Arbeitskopie und lokale Dienste

Im Repository PowerShell oeffnen:

```powershell
Set-Location 'C:\Users\cstau\OneDrive\Desktop\CFS-zockt-Website-Neu'
git status --short
```

Die erwartete lokale Website ist `http://localhost:10001`. Die isolierte Datenbank verwendet `127.0.0.1:64549`. Keine Produktions- oder externe Staging-Datenbank einsetzen.

## 2. PostgreSQL-Backup und Restore

Der vorhandene sichere Akzeptanztest erzeugt und entfernt seine eigene temporaere PostgreSQL-18-Instanz:

```powershell
$env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
npm.cmd run test:pg18-windows
```

Der Test prueft Migrationstand, `pg_dump`, Tamper-Erkennung, `pg_restore`, Schema-Katalog und synthetische Tabellen-Digests. Der Lauf darf nur mit dem expliziten Opt-in und nur lokal erfolgen. Bei Restricted-Token- oder Sandbox-Fehlern den Test nicht umgehen, sondern die Fehlermeldung dokumentieren.

## 3. Unregistrierte Schemaentwuerfe

Vor einer spaeteren Freigabe die beiden Dateien gemeinsam pruefen:

- `docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql`
- `docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql`

Die Entwuerfe sind nicht in `migrations/` registriert. Ohne ausdrueckliche Freigabe keine Nummern vergeben und keinen Ledger-Eintrag erzeugen.

## 4. Lokale Website und Browser

Nach erfolgreichem DB-Test die lokale Website regulär starten. Danach im Browser aufrufen:

1. `/`
2. `/pages/dashboard.html`
3. `/pages/creator-suite.html`
4. `/pages/creator-planner.html`
5. `/pages/analytics.html`
6. `/pages/stream-studio.html`
7. `/pages/media-converter.html`
8. `/pages/integrations.html`
9. `/pages/account.html`
10. `/pages/admin.html`
11. `/pages/shop.html`
12. `/pages/merch.html`

Je Seite pruefen: Logo, Hintergrund, Inter-Typografie, keine horizontale Desktop-Ueberbreite, mobile Navigation, Fokusbedienung, ehrliche Statusanzeigen und keine toten Links. Screenshots nur mit Datum und aktuellem Commit kennzeichnen, wenn sie wirklich in diesem Lauf aufgenommen wurden.

## 5. Zentraler Plattformassistent

Vorhandene verschluesselte Werte werden wiederverwendet. Eingaben erfolgen verborgen im lokalen PowerShell-Prozess:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
& .\scripts\configure-local-platforms.ps1 -NoBrowser -ShowMobileLanPreparation
```

Der Assistent umfasst Twitch, YouTube, TikTok, Instagram, Discord, Facebook, PlayStation, Launcher, OBS und E-Mail. Die Callback-Basis ist `http://localhost:10001`; die jeweiligen Callback-Pfade werden vom Assistenten ausgegeben. Discord benoetigt fuer den vorgesehenen Read-only-Widgetpfad keine OAuth-Anmeldung.

Der Assistent startet keine OAuth-Autorisierung automatisch, wenn `-NoBrowser` verwendet wird. Jede echte Anbieterautorisierung bleibt ein separater, persoenlich bestaetigter Browser-Schritt. Keine Schreib-, Publishing- oder Streamingberechtigung bestaetigen, wenn nur Lesedaten geprueft werden sollen.

## 6. Launcher und OBS

- Launcher: eigenes lokales Testgeraet koppeln, Claim-Code nur lokal eingeben, Job-Verarbeitung und FFmpeg-Export pruefen, danach Geraet wieder trennen.
- OBS: OBS 33.0.1 lokal starten und nur den WebSocket-Handshake beziehungsweise Lesestatus pruefen. `OBS_WRITE_ENABLED=false` beibehalten. Keine Szene wechseln, Quelle anlegen, Stream starten oder Chataktion ausfuehren.

## 7. iPhone-Test

Den lokalen Netzwerkzugriff erst nach gesonderter Zustimmung aktivieren. Dann Windows-Firewallregel, private Netzwerkadresse und Browserzugriff gemeinsam pruefen. Keine oeffentliche Freigabe und kein Port-Forwarding einrichten. Nach dem Test LAN-Freigabe wieder entfernen beziehungsweise deaktivieren.

## 8. Abschlussprotokoll

Festhalten: Datum, Commit-SHA, verwendete lokale Ports, Testkonten ohne Geheimnisse, echte Screenshots, Testergebnisse und externe Freigaben. Migration 026, nicht aktivierte Passkeys, Commerce/Billing, CFS AI, Provider-OAuth und Browser-/iPhone-Blocker getrennt als offen oder blockiert kennzeichnen.

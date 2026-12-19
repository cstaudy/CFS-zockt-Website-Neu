# Isolierter Resume-Upload-Test unter Windows PowerShell

Dieses Verfahren nutzt ausschließlich einen bereits gestarteten lokalen PostgreSQL-18.6-Server auf Loopback. Das Testprogramm legt unter `postgres` eine zufällig benannte Wegwerf-Datenbank an, spielt Migrationen 001–036 sowie den ausdrücklich nicht registrierten Entwurf `RESUMABLE_UPLOAD_SESSIONS_DRAFT.sql` ausschließlich dort ein und entfernt die Wegwerf-Datenbank am Ende. Es startet oder beendet keinen PostgreSQL-Prozess und berührt keine bestehende Anwendungsdatenbank.

## Voraussetzungen

- PostgreSQL läuft lokal unter `127.0.0.1:64549` (oder einem ausdrücklich übergebenen Loopback-Port).
- Der eingegebene lokale Benutzer darf temporäre Datenbanken anlegen.
- Es sind keine `DATABASE_URL`, Neon-, Render- oder TikTok-Review-Zielvariablen in der PowerShell-Sitzung gesetzt. Das Skript bricht andernfalls ab.
- Im Projektverzeichnis wurden `npm ci` und die regulären Abhängigkeiten installiert.

## Ausführung

In einer normalen PowerShell ohne Administratorrechte, im RC-Repository:

```powershell
.\scripts\test-upload-sessions-normal-user.ps1
```

Das lokale Datenbankpasswort wird verdeckt eingelesen. Es wird nur kurzzeitig zur Verbindungsherstellung als Prozessumgebung an den Test weitergereicht und danach entfernt. Die Datenbank-URL und das Passwort werden nicht ausgegeben. Der Test verifiziert unter anderem Kontentrennung, Prozessneustart, Part-Kollisionen, Prüfsummen, Finalisierung, Reservierungskonkurrenz und Ablaufbereinigung. Das Migrationsledger der Testdatenbank muss bei 036 bleiben; der Draft wird nicht registriert.

Bei einem Fehler liefert das Skript den nicht erfolgreichen Exitcode zurück. Die temporäre Datenbank wird im `finally`-Pfad entfernt und ihr Fehlen anschließend geprüft. Wenn PostgreSQL die DB-Erstellung wegen lokaler Rechte verweigert, Rechte oder ACLs nicht ändern; den normalen lokalen DBA-/Cluster-Owner-Ablauf verwenden.

## Grenzen des Nachweises

Dieser Test ist kein Neon-S3-, SigV4-, Netzwerk- oder Produktionsnachweis. Ein erfolgreicher isolierter Test erlaubt weder die Registrierung noch die Anwendung des Upload-Schemaentwurfs auf eine dauerhafte Datenbank. Die tatsächliche Neon-Kompatibilität erfordert eine separat freigegebene, temporäre Staging-Konfiguration und eine ausdrückliche persönliche Freigabe.

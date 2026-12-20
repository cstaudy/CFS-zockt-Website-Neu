# Isolierter Resume-Upload-Test unter Windows PowerShell

Dieses Verfahren nutzt ausschließlich einen bereits gestarteten lokalen PostgreSQL-18.6-Server auf Loopback. Das Testprogramm legt unter `postgres` eine zufällig benannte Wegwerf-Datenbank an und spielt die regulären Migrationen 001–037 ausschließlich dort ein. Der Uploadsession-Schemaentwurf ist als additive Migration 037 registriert; er wird in diesem Test nicht noch einmal separat ausgeführt. Die Wegwerf-Datenbank wird am Ende entfernt. Das Skript startet oder beendet keinen PostgreSQL-Prozess und verändert keine bestehende Anwendungsdatenbank.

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

Das lokale Datenbankpasswort wird verdeckt eingelesen. Es wird nur kurzzeitig zur Verbindungsherstellung als Prozessumgebung an den Test weitergereicht und danach entfernt. Datenbank-URL und Passwort werden nicht ausgegeben. Der Test verifiziert unter anderem Kontentrennung, Prozessneustart, Part-Kollisionen, Prüfsummen, Finalisierung, Reservierungskonkurrenz und Ablaufbereinigung. Das Testledger muss bei 037 enden und beim zweiten Lauf unverändert bleiben.

Bei einem Fehler liefert das Skript den nicht erfolgreichen Exitcode zurück. Die temporäre Datenbank wird im `finally`-Pfad entfernt und ihr Fehlen anschließend geprüft. Wenn PostgreSQL die DB-Erstellung wegen lokaler Rechte verweigert, Rechte oder ACLs nicht ändern; den normalen lokalen DBA-/Cluster-Owner-Ablauf verwenden.

## Grenzen des Nachweises

Dieser Test ist kein Neon-S3-, SigV4-, Netzwerk- oder Produktionsnachweis. Ein erfolgreicher isolierter Test erlaubt weder die Registrierung noch die Anwendung des Upload-Schemaentwurfs auf eine dauerhafte Datenbank. Die tatsächliche Neon-Kompatibilität erfordert eine separat freigegebene, temporäre Staging-Konfiguration und eine ausdrückliche persönliche Freigabe.

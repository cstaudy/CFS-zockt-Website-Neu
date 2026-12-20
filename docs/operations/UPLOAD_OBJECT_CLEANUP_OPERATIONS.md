# Upload-Objektbereinigung: sichere Betriebsanleitung

Dieses Werkzeug zeigt datensparsame Kennzahlen und kann nach einer ausdrücklichen Einzelaktion genau einen `unknown`-Journaldatensatz erneut prüfen. Es ist kein Dashboard, kein Bucket-Scanner und kein Ersatz für die Eigentums-, Referenz- und SHA-256-Prüfungen im Cleanup-Code.

## Voraussetzungen und Schutz

- PostgreSQL-Ziel muss lokal auf `127.0.0.1`, `localhost` oder `::1` liegen und vom Betreiber als lokale Datenbank bestätigt sein.
- Die Verbindung wird ausschließlich über `UPLOAD_CLEANUP_ADMIN_DATABASE_URL` übergeben. Keine allgemeinen `DATABASE_URL`-, Neon-, Render- oder TikTok-Review-Konfigurationen im selben Prozess setzen. Das Werkzeug verweigert diese Konfigurationen und `NODE_ENV=production` bzw. `CFS_RELEASE_MODE=yes`.
- Zugangsdaten nie als Argument an die Kommandozeile anhängen. Eine temporäre Prozessumgebungsvariable im normalen Windows-Benutzerkonto verwenden und nach dem Aufruf entfernen. Keine URL im Bericht ausgeben.
- Der Cleanup-Dienst bleibt standardmäßig deaktiviert. Sein bestehender `CFS_UPLOAD_OBJECT_CLEANUP_ENABLED=yes`-Schalter startet zuerst Dry-Run; wirkliche automatische Bereinigung benötigt separat `CFS_UPLOAD_OBJECT_CLEANUP_APPLY=yes`.

## Status lesen

Im RC-Verzeichnis, mit verdeckt eingegebenem lokalem Passwort:

```powershell
$dbUser = Read-Host 'Lokaler PostgreSQL-Benutzer'
$dbName = Read-Host 'Bestaetigter lokaler Datenbankname'
$securePassword = Read-Host 'Lokales PostgreSQL-Passwort' -AsSecureString
$bstr = [IntPtr]::Zero
try {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  $u = [Uri]::EscapeDataString($dbUser)
  $p = [Uri]::EscapeDataString($plain)
  $db = [Uri]::EscapeDataString($dbName)
  $env:UPLOAD_CLEANUP_ADMIN_DATABASE_URL = "postgresql://${u}:${p}@127.0.0.1:64549/${db}"
  node scripts/manage-upload-object-cleanup.mjs status
} finally {
  Remove-Item Env:UPLOAD_CLEANUP_ADMIN_DATABASE_URL -ErrorAction SilentlyContinue
  $plain = $null
  if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  $securePassword.Dispose()
}
```

Der Status enthält nur Zähler: Journalzustände, fällige Kandidaten, Rückstandsalter, Anzahl/Alter der `unknown`-Einträge, bereinigte Fehlerkategorien und Anzahl zuletzt aktualisierter `settling`-Zeilen. `oldestDueBacklogAgeSeconds` misst die Zeit seit der jüngsten Eligibility-Schranke: bei `registered` `max(cleanup_after,lease_until)`, bei den übrigen fälligen Zuständen `max(cleanup_after,next_attempt_at,lease_until)`. `oldestUnknownStateAgeSeconds` misst anhand von `updated_at` die Zeit seit dem Übergang in `unknown`; der Anwendungscode setzt dieses Feld bei jedem Eintritt in den Zustand und aktualisiert unbekannte Zeilen im Zustand nicht. `oldestUnknownJournalAgeSeconds` misst getrennt die Zeit seit `created_at`. Fehlerkategorien bleiben bereinigt; Objektpfade, Eigentümer-IDs, Providerdetails und Zugangsdaten werden nicht ausgegeben. `settling`-Aktualisierungen sind ein Beobachtungsindikator, kein dauerhaftes Ereignisprotokoll.

## Einträge einzeln prüfen

Ohne `--apply` ist eine konkrete Wiederaufnahme nur eine unverändernde Vorschau:

```powershell
node scripts/manage-upload-object-cleanup.mjs recheck '<Journal-UUID>'
```

Nur nach manueller Prüfung dieses einen Eintrags kann der Betreiber die erneute Prüfung ausdrücklich auslösen:

```powershell
node scripts/manage-upload-object-cleanup.mjs recheck '<Journal-UUID>' --apply
```

`--apply` betrifft ausschließlich die angegebene UUID, setzt deren `unknown`-Datensatz mit Zeilensperre und Lease kontrolliert zur erneuten Prüfung auf `cleanup_pending` und führt genau eine bestehende Referenz-/Eigentums-/Größen-/SHA-256-Prüfung aus. Bei Erfolg bleibt das Objekt bestehen und wird nur zur regulären Bereinigung vorgemerkt. Dieses Kommando löscht selbst nichts. Die tatsächliche Bereinigung bleibt separat über `CFS_UPLOAD_OBJECT_CLEANUP_APPLY=yes` freizuschalten. Andernfalls bleibt das Objekt erhalten bzw. wird erneut `unknown`. Nicht eindeutig zuordenbare Objekte werden niemals gelöscht. Der Rückgabestatus gibt keine Objektpfade oder Kontodaten preis.

## Kapazität und Betriebsgrenze

Der Server führt beim Start einen begrenzten Lauf aus und danach alle 15 Minuten, sofern explizit aktiviert. Ein Prozess bearbeitet höchstens 10 Einträge pro Lauf, sequenziell; dadurch beträgt die theoretische Obergrenze 40 Läufe bzw. 960 Einträge pro 24 Stunden. Render-Free-Schlafphasen, Ausfälle, Storage-Latenz und konkurrierende Datenbankarbeit reduzieren den realen Durchsatz. Ein Neustart holt Rückstände in begrenzten Läufen nach; es gibt keinen separaten Dauerprozess und keinen unbegrenzten catch-up-Lauf.

Jeder Tombstone wird bei Fälligkeit täglich erneut geprüft. Bei 100.000 Tombstones dauert eine vollständige Runde theoretisch mindestens 104 Tage, vor Abzügen durch Schlafzeiten und Fehler. Die Metriken zeigen aktuellen Rückstand und Alter; Serverlogs zeigen tatsächliche Zähler pro Lauf. Sie versprechen keine vollständige Räumung innerhalb eines Zeitfensters.

Für eine kleine geschlossene Beta: maximal **400 gleichzeitig `settling`-Tombstones** als vorsichtige Betriebsgrenze (unter der Hälfte der theoretischen Tageskapazität), Warnschwelle bei 200; fälligen Rückstand unter 100 halten und ältesten fälligen Eintrag täglich prüfen. `unknown`-Einträge täglich einzeln klassifizieren; Beta-Empfehlung: keine unbehandelten `unknown`-Einträge zulassen. Bei Überschreitung Uploadbereinigung pausieren/Uploads deaktivieren und erst nach Kapazitäts- und Kontingentprüfung fortsetzen. Diese Grenzen sind konservative Betriebsannahmen, keine gemessene Render-Free-Garantie.

Kein Schema-Upgrade: Migration 042 bleibt unverändert. Keine dauerhafte DB, Providerressource oder Kostenfreigabe ist durch diese Anleitung autorisiert.

## Spätere Neon-Staging-Wiederaufnahme (nur nach Zielbestätigung)

Der CLI-Weg kann zusätzlich einen konfigurierten S3-kompatiblen Adapter verwenden. Diese Ausführung wurde hier nur simuliert; keine Neon- oder Cloud-Zugangsdaten wurden verwendet. Vor einem realen Aufruf muss der Betreiber `UPLOAD_CLEANUP_TARGET_ENV=neon-staging` setzen und folgende nicht geheimen Zuordnungswerte nach Abgleich mit den getrennten Providerkonsolen setzen: `UPLOAD_CLEANUP_EXPECTED_DATABASE_HOST`, `UPLOAD_CLEANUP_EXPECTED_DATABASE_NAME`, `UPLOAD_CLEANUP_EXPECTED_STORAGE_ENDPOINT`, `UPLOAD_CLEANUP_EXPECTED_STORAGE_BUCKET` und `UPLOAD_CLEANUP_EXPECTED_STORAGE_REGION`. Die tatsächlichen Zugangsdaten bleiben in `UPLOAD_CLEANUP_ADMIN_DATABASE_URL` und den vorhandenen `ASSET_STORAGE_*` Variablen des normalen Benutzerprozesses. Die Datenbank-URL muss TLS mit `sslmode=require` (oder strenger) erzwingen; der CLI prüft Host, Datenbankname, HTTPS-Endpoint, Bucket, Region und `current_database()` und verweigert Produktions-/Render-Kontext sowie allgemeine oder widersprüchliche DB-URLs. Es wird keine Verbindung zu Production durch eine reine Namensannahme ausgeschlossen: Der Betreiber muss den tatsächlich angezeigten Branch/Datenbank- und Bucket-Zielstand zuvor in den Providerkonsolen bestätigen.

Der Mapping-Hash zur bewussten Zielbestätigung lässt sich ohne Ausgabe von Zugangsdaten berechnen:

```powershell
$mapping = "neon-staging|$($env:UPLOAD_CLEANUP_EXPECTED_DATABASE_HOST.ToLowerInvariant())|$($env:UPLOAD_CLEANUP_EXPECTED_DATABASE_NAME)|$($env:UPLOAD_CLEANUP_EXPECTED_STORAGE_ENDPOINT.TrimEnd('/'))|$($env:UPLOAD_CLEANUP_EXPECTED_STORAGE_BUCKET)|$($env:UPLOAD_CLEANUP_EXPECTED_STORAGE_REGION)"
$mappingHash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($mapping)))
```

Die Eingabe `--confirm-mapping` ist dieser Hash; zusätzlich sind `--target neon-staging` und `--confirm-target neon-staging` erforderlich. Standard bleibt Dry-Run:

```powershell
node scripts/manage-upload-object-cleanup.mjs recheck '<Journal-UUID>' --target neon-staging --confirm-target neon-staging --confirm-mapping $mappingHash
```

Nur für die eine explizit ausgewählte UUID und nach Kontrolle des Dry-Run-Ergebnisses kann `--apply` ergänzt werden. Der direkte S3-Adapter wird ohne lokalen Fallback aufgebaut. `--apply` führt weiterhin nur Eigentums-, Referenz-, Größen- und SHA-256-Prüfung aus und markiert verifizierte Daten zur späteren regulären Bereinigung; es sendet weder PUT noch DELETE. Ungeklärte Zielzuordnung oder fehlende Bestätigung führt zum Abbruch. Diese Konfiguration ist eine spätere persönliche Betreiberhandlung, keine hier erteilte Produktions- oder Staging-Freigabe.

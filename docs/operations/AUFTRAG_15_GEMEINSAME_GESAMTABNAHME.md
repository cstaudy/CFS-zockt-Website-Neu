# Auftrag 15 – Gemeinsame Gesamtabnahme

## Zweck und Status

Dieser Plan bereitet die gemeinsame Abnahme der CFS Zockt Website 3 vor. Er ist ein Ablauf- und Prüfplan, keine bereits ausgeführte Realabnahme. Auftrag 15 wird erst nach gesonderter Freigabe durchgeführt.

Es werden keine echten Zugangsdaten im Chat, Repository oder Bericht erfasst. Für lokale Vorprüfungen sind ausschließlich Wegwerfkonten, synthetische Daten und isolierte Loopback-Datenbanken zulässig.

## Gemeinsame Regeln

PASS gilt nur, wenn der konkrete Ablauf, die erwartete Antwort bzw. Darstellung, die Besitz-/Rechteprüfung und der Rückweg geprüft wurden. `GETESTET` aus lokalen Verträgen ist nicht automatisch eine externe Realabnahme. Provider-, Mail-, Zahlungs-, OBS- und Geräteprüfungen müssen mit einer verantwortlichen Person und einer freigegebenen Testumgebung erfolgen.

| ID | Bereich | Voraussetzung | Status vor Auftrag 15 |
|---|---|---|---|
| A15-LOCAL | Lokaler Start | isolierte PG18, Website, Testkonten | vorbereitet / lokal geprüft |
| A15-TWITCH | Twitch | freigegebene App, Redirects, read-only Scopes | externe Abnahme offen |
| A15-TIKTOK | TikTok | Login Kit / Display API, Scope- und Callbackfreigabe | externe Abnahme offen |
| A15-YOUTUBE | YouTube | Google-Projekt, OAuth, Quota | externe Abnahme offen |
| A15-PS | PlayStation | zulässige Datenquelle oder Importdatei | Direktanbindung offen |
| A15-DISCORD | Discord | öffentliche Widgetquelle | read-only-Prüfung offen |
| A15-OBS | OBS / Launcher | Windows-Testgerät, OBS-Testinstanz | read-only / Geräteabnahme offen |
| A15-STUDIOS | Creator Suite | synthetischer Creator und Testassets | lokale Verträge geprüft |
| A15-ACCOUNT | Account / Admin / Shop | synthetische Rollen, keine Käufe | lokale Prüfung vorbereitet |
| A15-DEVICE | Geräte / Accessibility | Windows, Android, iOS, Tastatur, Screenreader | manuell offen |
| A15-RELEASE | Release-Sicherheit | Ledgerfreigabe, Backup, Rollback | blockiert bis Freigabe |

## Abschnitt 1 – Lokaler Start

1. Prüfen, dass ausschließlich die freigegebene Branch und der erwartete lokale Abnahmekandidat gestartet werden.
2. Isolierte PostgreSQL-Instanz starten; Version, Loopback-Adresse und Datenbankname ohne PII protokollieren.
3. Migrationen nur in der Wegwerf- oder ausdrücklich freigegebenen Testumgebung ausführen.
4. Website starten und `/api/ready` prüfen.
5. Mit synthetischem Standardkonto anmelden, Creator Dashboard öffnen und Kontentrennung prüfen.
6. Windows-Launcher nur lokal koppeln; Geräte-Token, Claim, Ablauf und Revocation prüfen.

Erwartet: Website erreichbar, Standardkonto ohne Admin-/Creatorfremdrechte, Launcher ohne globale Secrets und ohne OBS-Schreiboperation.

## Abschnitt 2 – Twitch

App-Konfiguration, Redirect-URI, minimale OAuth-Scopes, Kanalinformationen, Follower, Livestatus, Clips, Videos und EventSub anhand echter, freigegebener Testantworten prüfen. EventSub-Signatur, Replay-Schutz, Deduplizierung und Kontobindung müssen nachgewiesen werden. Chat bleibt lesend; kein Senden, Moderieren oder Streamstart.

## Abschnitt 3 – TikTok

Login Kit, Display-API-Scopes, Callback, Profil, Statistiken, Videos, Cursor/Paginierung, TTL-Cover und Synchronisierung prüfen. Zwei Konten müssen strikt getrennt bleiben. Upload, Publish, LIVE, Streamkeys und inoffizielle Endpunkte bleiben verboten.

## Abschnitt 4 – YouTube

Google-Projekt, OAuth-State/S256-PKCE, Kanalverbindung, Uploads-Playlist, Videos, Playlists, Livestatus, Statistiken, Token-Refresh/Revoke und Quota-Verhalten prüfen. Upload, Publishing und Streamstart bleiben deaktiviert, sofern nicht separat freigegeben.

## Abschnitt 5 – PlayStation

Die zulässige Datenquelle dokumentieren und nur versionierte, validierte Importdaten verwenden. Vorschau, Deduplizierung, geschützter Merge, persönliche Spielzeiten/Trophäen soweit geliefert, öffentliche Freigabe und die letzten drei Spiele prüfen. Eine automatische PSN-Direktanbindung wird nicht behauptet.

## Abschnitt 6 – Discord

Community-Link, freigegebene öffentliche Widgetinformationen, Online-/Presence-Zahl und Aktualität prüfen. Keine Mitgliederliste, keine Gesamtmitgliederzahl aus nicht belegten Feldern und kein Discord-OAuth-Login.

## Abschnitt 7 – OBS und Windows-Launcher

Gerätekopplung, signierte Claim-Anfrage, Revocation, OBS-WebSocket-Verbindung, lesende Szeneninformationen, Creator-Widgets, Native-Export, Terminalzustände, Abbruch, Fehler und Prozessbereinigung prüfen. OBS darf ausschließlich lesen. Keine automatische Veröffentlichung und keine globalen Streamkeys.

## Abschnitt 8 – Creator Suite

Dashboard, Widget Studio, Scene Studio, Cut Studio, Audio Studio, Stream Maker, Universal Builder, Spielebereich, Medien/Assets und Projektverwaltung anhand der tatsächlich vorgesehenen Nutzerabläufe prüfen. Für jeden Ablauf gelten Owner-Prüfung, Größen-/Quotenlimits, Versionskonflikt, Draft-/Publish-Trennung und neutraler Offline-/Unknown-Zustand.

## Abschnitt 9 – Account, Admin und Shop

Registrierung, E-Mail-Verifizierung, Resend/Ablauf, Passwort-Recovery, MFA, Passkeys, Sessions, Admin-Elevation, Beta-Kohorten, Acceptance-/Release-Entscheidungen und technischer Shopkatalog prüfen. Admin-Schreibaktionen benötigen Step-up-Bestätigung. Billing, Commerce, Käufe und Zahlungen bleiben deaktiviert.

## Abschnitt 10 – Geräte und Accessibility

Windows-Desktop, Android, iOS, Smartphone und Tablet mit den vier Browserbreiten sowie Tastaturbedienung prüfen. Fokusreihenfolge, sichtbarer Fokus, Escape-/Zurück-Verhalten, Fehlermeldungen, Zoom, Kontrast und Formul verständlichkeit dokumentieren. Anschließend manuelle Screenreaderprüfung mit freigegebenem Gerät durchführen; automatisierte DOM-Prüfungen dürfen nicht als Ersatz gelten.

## Abschnitt 11 – Release-Sicherheit

Migration 026 darf erst nach Betreiberfreigabe geprüft werden. Vorab sind freigegebene Backup-ID, historische Migrationsprüfsummen, erwartete Ledger-Einträge, Zielhost/-datenbank, Maintenance-Fenster, Rollback-Befehl und Verantwortliche festzuhalten. Zuerst nur Read-only-Abfragen ausführen. Bei Abweichung: Abnahme stoppen, Befund sichern, keine Ledger- oder Checksum-Manipulation, Restore-/Rollback-Entscheidung durch Betreiber.

## Testprotokollvorlage

| Test-ID | Voraussetzung / Konfiguration | Durchführung | Erwartung | Nachweis | Ergebnis |
|---|---|---|---|---|---|
| A15-… | freigegebene Testumgebung | konkrete Schritte | PASS-Kriterium | Log/Screenshot ohne PII | offen |

Für Screenshots sind synthetische Kontonamen zu verwenden. Betreiberadressen, Tokens, Cookies, Private Keys, Dumpinhalte und reale Finanz-/Providerdaten gehören nicht in die Nachweise.

## Abschlusskriterien

Auftrag 15 ist nur dann PASS, wenn alle lokal möglichen Regressionen grün sind, externe Abnahmen mit verantwortlicher Freigabe dokumentiert wurden, kein offener Sicherheits- oder Datenschutzbefund besteht und die Migration-026-Zielprüfung samt Backup-/Rollback-Nachweis ausdrücklich freigegeben wurde. Ohne diese Voraussetzungen bleibt der Status BLOCKIERT bzw. OFFEN.


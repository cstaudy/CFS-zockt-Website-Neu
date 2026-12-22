# Website 3 – Plattform-Einrichtungsplan

Dieser Plan enthält nur Schritte, die später gemeinsam und ausdrücklich bestätigt werden. Keine Passwörter oder API-Secrets im Chat anfordern.

| Plattform | Lokale Vorbereitung | Gemeinsamer Realabnahmeschritt | Grenze |
|---|---|---|---|
| Twitch | OAuth-Start, Callback, Tokenbindung, read-only Projektionen und Statusvertrag vorhanden | App-/Callbackwerte prüfen und Autorisierung mit Testkonto durchführen | keine Provider-Schreibaktionen, keine Streamkeys |
| TikTok | OAuth-/Scope-/Refresh-/Sync-Verträge vorhanden | erlaubte App-Konfiguration und Testkonto autorisieren | LIVE nur offiziell verfügbar |
| YouTube | OAuth State/PKCE, verschlüsselte Tokens, Kanal-/Video-Readmodel vorhanden | Google-/YouTube-Testkonto autorisieren, Quota und Sichtbarkeit prüfen | kein Upload, kein Livestart |
| Discord | öffentliche, allowlist-basierte Read-Projektion und neutraler Fallback vorhanden | öffentliche Einladung/Quelle und Aktualität prüfen | kein OAuth-Login, keine privaten Mitgliederlisten, keine Bot-Schreibaktionen |
| PlayStation | versionierter JSON-Import, Launcher-Sync, Validierung und Konfliktschutz vorhanden | bestätigten Launcher-/Import-Datensatz mit Testkonto prüfen | kein zugesicherter automatischer PSN-Livekatalog |
| Windows Launcher | Claim-, Gerätebindungs-, HTTPS- und Jobverträge vorhanden | Launcher-GUI, Gerätekopplung, Heartbeat und nativen Export prüfen | Sandbox-/ACL-Blockade nicht umgehen |
| OBS | read-only Browserquelle, Renderer und sichere URL-Grenzen vorhanden | installierte OBS-Version, WebSocket-Lesen, Szenen-/Quellenliste prüfen | keine Streams, Aufnahmen oder Szenenänderungen |
| Mail | neutrale Recovery-/Verifizierungsverträge vorhanden | produktives Relay mit abgestimmtem Testkonto prüfen | keine echten Mails ohne Zustimmung |

Ergaenzung fuer Auftrag 14.13:

| Instagram | Meta-Business-Login, OAuth-Callback, verschluesselte Tokens, Profil-/Medien-Readmodel und Sichtbarkeit vorhanden | Meta-Testkonto autorisieren, Business-/Professional-Konto, Scopes und App-Review pruefen | kein Publishing, keine erfundenen Reach-/Interaktionswerte |
| Facebook | Graph-Page-Read-Adapter, OAuth-State/Callback, verschlüsselte Tokenablage, Feed/Insights-Projektion und Sichtbarkeit vorbereitet | nach Schemafreigabe Meta-App/Page-Aufgaben, Read-Scopes und getrenntes Creator-Testkonto gemeinsam autorisieren | Read-only bleibt getrennt von Publishing/Reels-Schreibpfad und Streaming; ohne echte Prüfung keine Verbindung als funktionsfähig anzeigen |

## Vorbereitung vor jeder externen Autorisierung

1. Getrenntes synthetisches Testkonto und Testbrowserprofil festlegen.
2. Callback-URL und benötigte Scopes gegen die lokale/staging-Konfiguration prüfen.
3. Sichtbarkeit und Datenpersistenz für das Testkonto festlegen.
4. Konkreten Autorisierungsschritt mit dem Auftraggeber bestätigen.
5. Nach der Prüfung Token widerrufen oder Testkonto bereinigen.

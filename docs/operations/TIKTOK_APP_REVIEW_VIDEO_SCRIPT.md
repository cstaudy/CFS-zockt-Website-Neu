# TikTok App Review: Videoablauf und Aufnahme-Checkliste

Stand: 11.12.2026 · Zielumgebung: ausschließlich Render Staging · Produktumfang: lesender Login Kit / Display API

## Drehbuch (ca. 2 Minuten)

### 1. Einstieg und Zweck (0:00–0:15)

**Bild:** Creator Suite, TikTok-Hub. Keine Login-Formulare oder Browser-Passwortspeicher filmen.

**Sprechertext:** „Die CFS_Zockt Creator Suite verbindet das eigene TikTok-Konto ausschließlich lesend. Der Creator kann sein Profil und seine öffentlichen Videos in seinem eigenen geschützten Arbeitsbereich ansehen. Die Verbindung erteilt keine LIVE- oder Veröffentlichungsrechte.“

### 2. Kontoverbindung und Berechtigungen (0:15–0:40)

**Bild:** Verbindungen → TikTok; Status „BESTÄTIGT“, Kontoname und die vier gewährten Scopes zeigen. Keine OAuth-URL, Codes, Tokens, Cookies, Environment-Variablen oder Entwicklerschlüssel aufnehmen.

**Sprechertext:** „TikTok bestätigt die angemeldete Provider-Identität. Angefragt und im Sandbox-Konto gewährt sind user.info.basic, user.info.profile, user.info.stats und video.list. Fehlende Berechtigungen werden getrennt ausgewiesen.“

### 3. Bestätigte Profilinformationen (0:40–1:00)

**Bild:** TikTok-Hub mit Profilbild, Anzeigename, Nutzername, Profilbeschreibung, Verifizierungsstatus und – falls von TikTok geliefert – offiziellem Profil-Link. Anschließend die von TikTok gelieferten Werte für Follower, gefolgte Konten, Profil-Likes und öffentliche Videoanzahl zeigen.

**Sprechertext:** „Diese Werte stammen aus dem authentifizierten TikTok-Profilabruf. Nicht gelieferte Werte erscheinen als nicht verfügbar und werden nicht als Nullwerte ergänzt.“

### 4. Eigene Videos über Display API (1:00–1:35)

**Bild:** Video-Bereich mit echten Vorschaubildern, Titeln, Beschreibungen, Veröffentlichungszeiten und den Links „Auf TikTok ansehen“. Statuszeile mit HTTP-Ergebnis, TikTok-Code, Videoanzahl und Hinweis auf weitere Seite zeigen. Bei Bedarf „MEHR VIDEOS LADEN“ anklicken.

**Sprechertext:** „Die Creator Suite ruft die öffentlichen Videos des autorisierten Kontos über TikToks Display API ab. Die Seite zeigt nur bestätigte Providerdaten. Die Daten bleiben dem angemeldeten Creator-Konto zugeordnet. Videos werden hier weder veröffentlicht noch verändert.“

### 5. Kontotrennung und Grenzen (1:35–2:00)

**Bild:** Zurück zur Integrationsseite. Öffentliche TikTok-Zuordnung bleibt deaktiviert. Datenschutz und Nutzungsbedingungen sind über die Links im Verbindungsbereich erreichbar. Keine Trennung während der Review-Aufnahme ausführen, sofern TikTok die Verbindung für weitere Tests benötigt.

**Sprechertext:** „Die öffentliche Website ist nicht mit diesem Konto verknüpft. Der Creator kann die Verbindung in den Integrationen trennen. TikTok LIVE ist eine getrennte spätere Erweiterung und nicht Teil dieser lesenden Profil- und Video-Revision.“

## Aufnahme-Checkliste

- [ ] Vor Aufnahme prüfen, dass Staging die aktuelle Revision ausliefert und der Sandbox-Creator verbunden bleibt.
- [ ] Desktop-Aufnahme mit lesbarer Statuszeile und Video-Karten; keine Entwicklertools, Portal-Geheimnisse oder Netzwerk-Header zeigen.
- [ ] TikTok-Hub aktualisieren und die echten Providerwerte sowie mindestens eine Videokarte abwarten.
- [ ] Mindestens ein Vorschaubild, Beschreibung, Veröffentlichungsdatum und offizieller TikTok-Link sichtbar prüfen.
- [ ] „MEHR VIDEOS LADEN“ nur verwenden, wenn die Display API `has_more` meldet.
- [ ] Optional eine kurze Mobilaufnahme erstellen; prüfen, dass Karten und Links ohne horizontales Scrollen bedienbar sind.
- [ ] Datenschutz und Nutzungsbedingungen öffentlich erreichbar zeigen, ohne sie als rechtlich freigegeben zu bezeichnen.
- [ ] Nicht auf „Verbindung trennen“ klicken, keine TikTok-Inhalte erstellen oder veröffentlichen, keine App-Revision absenden.
- [ ] Aufnahme vor Übergabe auf OAuth-Code, `state`, Access-/Refresh-Token, Cookies, Client Secret, `PROVIDER_TOKEN_KEY` und private Kontodaten prüfen.

## Tatsächlicher Staging-Nachweis

Beim authentifizierten `GET /api/creator/tiktok/content?max_count=6` wurden echte TikTok-Daten erfolgreich geliefert: Profilstatistiken, sechs Videos auf der ersten Seite, weitere Ergebnisse vorhanden und bestätigte Cover-Aktualisierung über Video Query. Ein leeres Video-Panel war zuvor ein Frontend-Validierungsfehler: TikToks offizielle `share_url` enthält Tracking-Queryparameter, die der UI-Linkprüfer fälschlich als ungültig verworfen hat. Die öffentliche Website-Antwort bleibt separat `not_configured`; keine öffentliche Kontozuordnung ist aktiviert.

TikTok beschreibt `/v2/video/list/` als paginierte Liste öffentlicher Videos des autorisierten Nutzers und verlangt `video.list`. Für Review-Aufnahmen den im UI aktuell bestätigten Ergebnisstand verwenden; Kontowerte und Videos können sich ändern.

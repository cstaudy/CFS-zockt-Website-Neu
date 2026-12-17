# TikTok App Review: End-to-End-Aufnahme-Anleitung

**Stand:** 12.12.2026
**Aktuelle Sandbox-Testumgebung:** https://cfs-zockt-staging.onrender.com
**Sicherheitsentscheidung:** kein Review-Pfad auf `cfs-zockt.de`; Root-Pfad und Production teilen einen Browser-Origin.
**Technische Alternative:** `https://review.cfs-zockt.de` direkt am bestehenden Staging-Service; DNS-/Render-Änderung und TikTok-Bestätigung noch offen.
**Website-URL im TikTok Production Draft:** https://cfs-zockt.de (Domain im TikTok-Portal verifiziert)
**Umfang:** TikTok Login Kit und Display API, lesender Zugriff, Sandbox
**Status:** Anleitung vorbereitet; keine TikTok-App-Revision eingereicht.

## Aufnahmevoraussetzungen und Domain-Blocker

- Die bestehende autorisierte Sandbox-Verbindung bleibt bis zur persönlichen Aufnahmefreigabe erhalten. Vorher weder trennen noch erneut autorisieren.
- TikTok verlangt, dass die Domain im Web-Demo-Video der Website-URL im Production Draft entspricht. Das Draft nennt `https://cfs-zockt.de`. Die offizielle Richtlinie erläutert nicht ausdrücklich, ob `review.cfs-zockt.de` bei diesem Root-URL-Eintrag genügt. Vor der Domainfestlegung ist eine Support-Bestätigung erforderlich.
- Ein Pfad unter `cfs-zockt.de` wird wegen desselben Browser-Origins nicht als Sicherheitsgrenze verwendet. Die isolierbare technische Alternative ist die direkte Auslieferung des bestehenden Staging-Service unter `review.cfs-zockt.de`, ohne Production-Proxy. Die Session-Cookies sind host-only (kein `Domain`-Attribut); Staging-Datenbank und Schlüssel bleiben getrennt. Domain-/DNS-Konfiguration ist noch nicht vorgenommen.
- Der Staging-Service bleibt im Free-Tarif und kann nach 15 Minuten Inaktivität einschlafen. Render bezeichnet Free-Web-Services als ungeeignet für Produktionsanwendungen. Daher lässt sich damit keine stabile öffentliche Creator-Suite-Verfügbarkeit zusichern; keine Kostenfreigabe liegt vor.
- TikTok erklärt außerdem, dass private/persönliche Apps und Anwendungen, die noch in Entwicklung oder Test sind, nicht genehmigt werden. Die offizielle Anmeldung zeigt derzeit „Beta-Zugang wird separat freigegeben“ und Registrierung erteilt keine Beta-Freigabe. Der echte öffentliche Angebotsstatus muss vor Einreichung geklärt sein; reine Textänderungen genügen nicht.
- Datenschutz und Nutzungsbedingungen sind noch nicht freigegeben. Erst nach Freigabe und Veröffentlichung die offiziellen URLs zeigen: `https://cfs-zockt.de/pages/datenschutz.html` und `https://cfs-zockt.de/pages/nutzungsbedingungen.html`.
- Keine Entwicklerkonsole, OAuth-URL, state, Autorisierungscode, Cookies, Tokens, Environment-Variablen, Schlüssel oder geheimen Portalwerte filmen.

## Aufnahmeablauf (ca. 3 Minuten)

### 1. Website und Rechtstexte (0:00–0:25)

**Aktion:** Erst nach TikTok-Bestätigung des Hosts, notwendiger Domain-/Sandbox-Konfiguration, geklärtem öffentlichen Produktstatus und Veröffentlichung der rechtlich freigegebenen Texte den freigegebenen Host öffnen. Datenschutz und Nutzungsbedingungen über die offiziellen Website-Links und den TikTok-Verbindungsdialog öffnen. Wenn TikTok exakt den Root-Host verlangt, ist die Aufnahme solange blockiert, bis eine sichere und autorisierte Lösung auf `cfs-zockt.de` besteht.

**Sprechertext:** „Dies ist die CFS_Zockt Creator Suite. Datenschutz und Nutzungsbedingungen sind vor der TikTok-Verbindung erreichbar. Die optionale Integration liest autorisierte Profil- und Videodaten und veröffentlicht oder verändert keine TikTok-Inhalte.“

### 2. Login Kit, Zustimmung und vier Scopes (0:25–1:00)

**Aktion:** „TikTok verbinden“ anklicken. TikTok-Autorisierungsseite und alle vier Scopes lesbar zeigen; das Testkonto stimmt selbst zu. Nach der Rückkehr zur Website den verbundenen Status zeigen. Codes und URL-Parameter aus dem Bild halten.

- `user.info.basic`
- `user.info.profile`
- `user.info.stats`
- `video.list`

**Sprechertext:** „Der Nutzer startet Login Kit selbst und autorisiert sein Testkonto für die angezeigten Berechtigungen. Danach kehrt er zur Creator Suite zurück.“

### 3. Autorisiertes Profil und Statistiken (1:00–1:25)

**Aktion:** Tatsächlich von TikTok gelieferte Profilinformationen zeigen: Anzeigename, Nutzername und Avatar sowie Biografie, Profil-Link oder Verifizierungsstatus, sofern vorhanden. Danach die Statistik-Karten für Follower, gefolgte Konten, Likes und Videoanzahl zeigen. Keine fehlenden Werte als echte Null darstellen.

**Sprechertext:** „Profil und Statistiken stammen aus der autorisierten TikTok-Verbindung. Nicht verfügbare Angaben werden nicht als Providerwerte ausgegeben.“

### 4. Display API, echte Videos und Pagination (1:25–2:15)

**Aktion:** Eine echte Videokarte mit Vorschaubild, Beschreibung, Veröffentlichungszeit und offiziellem TikTok-Link zeigen. Wenn eine weitere Seite verfügbar ist, „Mehr Videos laden“ anklicken und auf die nächste echte Antwort warten. Interne Diagnosedaten, Video-IDs und unnötige personenbezogene Inhalte nicht vergrößern.

**Sprechertext:** „Die Creator Suite ruft über die Display API Videos des autorisierten Kontos ab. Vorschaubilder und verfügbare Details werden angezeigt; weitere Ergebnisse werden über die Pagination geladen.“

### 5. Private Verbindung abgrenzen (2:15–2:30)

**Aktion:** Hinweis auf den privaten, angemeldeten Creator-Hub zeigen. Keine öffentliche Kontozuordnung aktivieren. TikTok LIVE nicht öffnen.

**Sprechertext:** „Diese Verbindung ist privat und dem angemeldeten CFS-Konto zugeordnet. Eine öffentliche Kontozuordnung ist deaktiviert. TikTok LIVE ist kein Teil dieser lesenden Integration.“

### 6. Kontotrennung (2:30–3:00)

**Aktion:** Erst nach ausdrücklicher Aufnahmefreigabe und nachdem alle übrigen Nachweise abgeschlossen sind, die TikTok-Verbindung trennen und die Bestätigung zeigen. Trennen löscht die bestehende Verbindung. Falls diese Sandbox-Verbindung erhalten bleiben muss, den Schritt mit einem separaten, entbehrlichen Testkonto aufnehmen. Nicht erneut autorisieren, sofern das nicht separat freigegeben wurde.

**Sprechertext:** „Die Verbindung kann im Creator-Bereich getrennt werden. Dabei werden die lokal gespeicherten TikTok-Verbindungsdaten entfernt und ein Widerruf bei TikTok wird versucht.“

## Checkliste vor Aufnahme

- [ ] Betreiber hat Rechtstexte und Aufnahme persönlich freigegeben.
- [ ] TikTok hat schriftlich bestätigt, dass der gewählte Aufnahmehost zur Production-Draft-Website-URL passt.
- [ ] Der Review-Host besitzt einen eigenen Browser-Origin und wird direkt vom getrennten Staging-Service geliefert; kein Production-Proxy.
- [ ] Die kostenlose Hosting-Verfügbarkeit reicht für die tatsächlichen TikTok-Betriebsanforderungen; andernfalls keine Stabilität behaupten.
- [ ] Rechtstexte sind veröffentlicht und über Website sowie TikTok-Verbindungsdialog erreichbar.
- [ ] Login Kit, persönliche Zustimmung und Rückkehr zur Creator Suite sind sichtbar.
- [ ] Alle vier Scopes sind lesbar: `user.info.basic`, `user.info.profile`, `user.info.stats`, `video.list`.
- [ ] Profil und alle vier Statistikwerte stammen sichtbar aus der echten autorisierten Verbindung.
- [ ] Mindestens ein echtes Video zeigt Vorschaubild, Beschreibung, Veröffentlichungsdatum und offiziellen TikTok-Link.
- [ ] Wenn verfügbar, wird die nächste Videoseite per Pagination tatsächlich nachgeladen.
- [ ] Kontotrennung wird nur nach der Zustimmung zur Aufnahme oder mit einem separaten Testkonto demonstriert.
- [ ] Keine TikTok-Inhalte werden erstellt, bearbeitet, gelöscht oder veröffentlicht; TikTok LIVE bleibt unberührt.
- [ ] Keine Secrets, Authentifizierungsparameter, Schlüssel oder unnötigen personenbezogenen Inhalte sind im Video.
- [ ] App-Symbol bleibt unverändert: 1024 × 1024 Pixel, PNG, ca. 1,29 MB; TikTok nennt 1024 × 1024 Pixel und bis 5 MB als Spezifikation.
- [ ] Keine App-Revision absenden.

## Bestätigter Funktionsstand für Sprecher-/Review-Notizen

- Im bisherigen Staging-Test lieferte der authentifizierte Abruf sechs Videos auf der ersten Seite und zeigte weitere Seiten an. Die Video- und Cover-Abfrage war erfolgreich.
- Profil, Scopes und Videos blieben nach Aktualisierung und manueller Synchronisierung verfügbar.
- Token-Erneuerung wurde mit synthetischen abgelaufenen Testdaten geprüft; das aktive Sandbox-Token wurde nicht absichtlich ablaufen gelassen.
- Die öffentliche Website-Kontozuordnung bleibt deaktiviert. Der private authentifizierte Videoabruf ist davon getrennt.
- Eine Aufnahme direkt auf der Staging-Domain weicht vom Production-Draft-Host ab. `review.cfs-zockt.de` wäre technisch isolierbar, ist aber für TikTok-Konformität noch nicht bestätigt. Kein Video als final behandeln, bevor Host und öffentliche Verfügbarkeit geklärt sind.

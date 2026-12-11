# TikTok App Review: End-to-End-Aufnahme-Anleitung

**Stand:** 11.12.2026
**Aktuelle Sandbox-Testumgebung:** https://cfs-zockt-staging.onrender.com
**Vorgesehener Review-Host:** https://review.cfs-zockt.de (noch nicht eingerichtet)
**Website-URL im TikTok Production Draft:** https://cfs-zockt.de (bis Hostwechsel unverändert)
**Umfang:** TikTok Login Kit und Display API, lesender Zugriff, Sandbox
**Status:** Anleitung vorbereitet; keine TikTok-App-Revision eingereicht.

## Aufnahmevoraussetzungen und Domain-Blocker

- Die bestehende autorisierte Sandbox-Verbindung bleibt bis zur persönlichen Aufnahmefreigabe erhalten. Vorher weder trennen noch erneut autorisieren.
- TikTok verlangt, dass der Web-Host in der Aufnahme mit der Website-URL im Production Draft übereinstimmt. Der Draft nennt derzeit `https://cfs-zockt.de`; der autorisierte Sandbox-Hub läuft auf `https://cfs-zockt-staging.onrender.com`. Diese Hosts stimmen nicht überein.
- Vorgeschlagene isolierte Lösung: `review.cfs-zockt.de` als Custom Domain direkt auf den Staging-Webservice routen. Nach DNS-/TLS-Aktivierung muss der Production Draft exakt `https://review.cfs-zockt.de` nennen und das Video denselben Host zeigen. Die Root-Domain und ihr Hosting bleiben unangetastet. Der Review-Host nutzt ausschließlich Staging-Datenbank, Sandbox-Zugangsdaten und Staging-Schlüssel; Cookies bleiben hostgebunden. Die App akzeptiert dafür nur den exakten zusätzlichen Origin und TikTok-Callback.
- Die Review-Domain ist noch nicht aktiv. Der Staging-Service läuft im Free-Tarif und schläft bei Inaktivität ein; vor der Aufnahme ist daher eine Betreiberfreigabe für einen geeigneten stabilen Tarif nötig. Der Review-Zugang muss für TikTok kostenlos bleiben.
- TikTok erklärt außerdem, dass private/persönliche Apps und Anwendungen, die noch in Entwicklung oder Test sind, nicht genehmigt werden. Die Creator Suite muss vor Einreichung tatsächlich öffentlich und stabil betrieben werden; reine Textänderungen genügen nicht.
- Datenschutz und Nutzungsbedingungen sind noch nicht freigegeben. Erst nach Freigabe und Veröffentlichung die offiziellen URLs zeigen: `https://cfs-zockt.de/pages/datenschutz.html` und `https://cfs-zockt.de/pages/nutzungsbedingungen.html`.
- Keine Entwicklerkonsole, OAuth-URL, state, Autorisierungscode, Cookies, Tokens, Environment-Variablen, Schlüssel oder geheimen Portalwerte filmen.

## Aufnahmeablauf (ca. 3 Minuten)

### 1. Website und Rechtstexte (0:00–0:25)

**Aktion:** Erst nach Domain-Aktivierung und Veröffentlichung der rechtlich freigegebenen Texte `https://review.cfs-zockt.de` öffnen. Datenschutz und Nutzungsbedingungen über die offiziellen Website-Links und den TikTok-Verbindungsdialog öffnen. Die Domain muss exakt der Website-URL im Production Draft entsprechen.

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
- [ ] Die im Video gezeigte Domain ist exakt `https://review.cfs-zockt.de` und stimmt mit der aktualisierten Website-URL im Production Draft überein.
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
- Eine Aufnahme auf der bisherigen Staging-Domain ist wegen des Domain-Unterschieds zum Production Draft nicht einreichungsfähig. Zuerst `review.cfs-zockt.de` aktivieren und im Draft exakt eintragen.

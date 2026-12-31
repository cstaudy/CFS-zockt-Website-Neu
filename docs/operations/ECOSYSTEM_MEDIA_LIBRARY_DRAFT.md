# CFS Ecosystem – gemeinsame Medienbibliothek (Entwurf)

Stand: 30.12.2026. Nur lokale Entwicklung; keine Migration, Freigabe oder Produktionsaktivierung.

## Bestehende Grundlage

Website PR #203: src/assets.js listAssets/uploadAsset/updateAsset/deleteAsset verwenden den angemeldeten Website-Account. Audio Studio nutzt bereits /api/creator/widget-studio/assets. Uploads werden nach MIME, Signatur und Quota geprüft. server.js prüft bei /assets/uploads/ den Eigentümer oder eine explizite Storage-Berechtigung; veröffentlichte Projekte besitzen gesonderte Ausnahmen. Diese generische Auslieferungsroute ist deshalb nicht automatisch ein privater Ecosystem-Medienkanal.

## Implementierungsstand (lokal, nicht für Production freigegeben)

- Website bleibt zunächst alleiniger Eigentümer und Speicherverwalter der Medien; keine zweite Kopie in CFScord und keine gemeinsame Datenbank.
- Music Feedback kann vorhandene eigene Audio-Assets auswählen; serverseitige Projekte referenzieren Asset-IDs, nicht URLs oder Storage-Keys. Eigentümer wird ausschließlich aus der geprüften Sitzung abgeleitet. Projekt-/Asset-Löschung und Referenzschutz sind geprüft.
- CFScord-Zugriff läuft ausschließlich über einen lokalen, produktgebundenen Vertrag. Eine Verknüpfung allein ist keine Medienfreigabe. Der Website-Eigentümer erteilt einen expliziten Grant pro Projekt/Asset und Empfänger; Grants sind optional befristet und widerrufbar. Neue Zugriffe prüfen Grant, Linkversion, Laufzeit und Eigentümer erneut. Keine generischen Storage-Tokens, öffentlichen URLs oder direkte DB-Verbindung aus CFScord.
- Konto- und Produktidentitäten getrennt halten; keine Zuordnung über E-Mail. Keine Medieninhalte oder privaten Notizen an die Knowledge-Engine senden.
- Neue Routen standardmäßig deaktiviert; Production/Render und nicht lokale Dienstziele ablehnen. Keine fremden KI-Modelle oder APIs integrieren.

## Lokale synthetische Abnahme

| Fall | Erwartung |
| --- | --- |
| Eigentümer A listet Audio | Nur eigene zulässige Audio-Assets |
| B fragt Asset-ID von A ab | Kein Zugriff; keine Metadatenoffenlegung |
| Abgemeldeter Benutzer | Keine privaten Daten |
| Gefälschte Account-ID im Request | Keine Änderung der serverseitigen Identität |
| Verknüpfung ohne Grant | Kein CFScord-Medienzugriff; lokale Testfälle bestanden |
| Grant widerrufen oder Verknüpfung aufgehoben | Neue Abrufe und Range-Requests verweigert; lokale Testfälle bestanden |
| Asset noch in Feedback-Projekt referenziert | Löschung kontrolliert blockiert oder atomar bereinigt |
| Ungültige MIME/Signatur, Quota überschritten | Bestehende Upload-Schutzmechanismen greifen |
| Neustart | Persistente Projekte erhalten, keine kontofremden Daten |
| Production/Render | Neue lokale Schnittstellen nicht verfügbar |

Mit drei synthetischen Konten, separaten temporären PostgreSQL-18-Datenbanken und isoliertem Storage getestet. Zusätzlich geprüft: explizite Befristung, Browser-Origin-Schutz bei Review-Schreibzugriffen, tatsächliche Review-Synchronisierung, Bewertungskonflikte und deterministic CFS-AI-Analyse. Bereits ausgelieferte Bytes können nicht rückwirkend widerrufen werden; keine langfristigen Download-Capabilities ausstellen. Private Antworten nicht in gemeinsam genutzten Caches speichern. Keine echten Medien oder Zugangsdaten in Testartefakten.

## Noch offene Freigaben

Die SQL-Entwürfe bleiben unregistriert. Die Implementierung wurde lokal geprüft, aber GitHub-CI auf den aktuellen Heads und die drei Draft-PRs #203, #4 und #19 müssen separat aktualisiert/abgenommen werden. Alle PRs bleiben Drafts; es gab keinen Merge, keine Production-Migration und kein Deployment. Account-Löschung und bestehende Veröffentlichungsregeln bleiben für spätere schema-/product-specific review relevant. Eine Aufhebung der CFScord-CI-Abrechnungsblockade ist nicht versucht worden.

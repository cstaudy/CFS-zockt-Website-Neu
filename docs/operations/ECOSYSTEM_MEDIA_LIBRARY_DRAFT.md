# CFS Ecosystem – gemeinsame Medienbibliothek (Entwurf)

Stand: 30.12.2026. Nur lokale Entwicklung; keine Migration, Freigabe oder Produktionsaktivierung.

## Bestehende Grundlage

Website PR #203: src/assets.js listAssets/uploadAsset/updateAsset/deleteAsset verwenden den angemeldeten Website-Account. Audio Studio nutzt bereits /api/creator/widget-studio/assets. Uploads werden nach MIME, Signatur und Quota geprüft. server.js prüft bei /assets/uploads/ den Eigentümer oder eine explizite Storage-Berechtigung; veröffentlichte Projekte besitzen gesonderte Ausnahmen. Diese generische Auslieferungsroute ist deshalb nicht automatisch ein privater Ecosystem-Medienkanal.

## Entscheidungsvorschlag

- Website bleibt zunächst alleiniger Eigentümer und Speicherverwalter der Medien; keine zweite Kopie in CFScord und keine gemeinsame Datenbank.
- Erste Implementierungsstufe: Music Feedback kann vorhandene eigene Audio-Assets auswählen; Notizen bleiben vorerst lokal. Keine automatische Übertragung bestehender IndexedDB-Projekte.
- Zweite Stufe: private serverseitige Feedback-Projekte referenzieren Asset-IDs, nicht URLs oder Storage-Keys. Eigentümer ausschließlich aus der geprüften Sitzung ableiten. Löschung und Referenzschutz in einer Transaktion mit dem vorhandenen Asset-Lebenszyklus abstimmen.
- Dritte Stufe: CFScord-Zugriff über separaten lokalen Dienstvertrag mit produktgebundener Authentifizierung und überprüfter aktiver Kontoverknüpfung. Eine Verknüpfung allein ist keine Medienfreigabe. Expliziter Grant pro Asset und Empfänger, standardmäßig verweigert; widerrufbar. Keine generischen Storage-Tokens oder öffentlichen Projekt-Ausnahmen für diesen Kanal. Keine direkte DB-Verbindung aus CFScord.
- Konto- und Produktidentitäten getrennt halten; keine Zuordnung über E-Mail. Keine Medieninhalte oder privaten Notizen an die Knowledge-Engine senden.
- Neue Routen standardmäßig deaktiviert; Production/Render und nicht lokale Dienstziele ablehnen. Keine fremden KI-Modelle oder APIs integrieren.

## Abnahme vor Implementierungsfreigabe / Merge

| Fall | Erwartung |
| --- | --- |
| Eigentümer A listet Audio | Nur eigene zulässige Audio-Assets |
| B fragt Asset-ID von A ab | Kein Zugriff; keine Metadatenoffenlegung |
| Abgemeldeter Benutzer | Keine privaten Daten |
| Gefälschte Account-ID im Request | Keine Änderung der serverseitigen Identität |
| Verknüpfung ohne Grant | Kein CFScord-Medienzugriff |
| Grant widerrufen oder Verknüpfung aufgehoben | Neue Abrufe und Range-Requests verweigert |
| Asset noch in Feedback-Projekt referenziert | Löschung kontrolliert blockiert oder atomar bereinigt |
| Ungültige MIME/Signatur, Quota überschritten | Bestehende Upload-Schutzmechanismen greifen |
| Neustart | Persistente Projekte erhalten, keine kontofremden Daten |
| Production/Render | Neue lokale Schnittstellen nicht verfügbar |

Mit zwei synthetischen Konten, separaten PostgreSQL-18-Datenbanken und temporärem Storage testen. Bereits ausgelieferte Bytes können nicht rückwirkend widerrufen werden; keine langfristigen Download-Capabilities ausstellen. Private Antworten nicht in gemeinsam genutzten Caches speichern. Keine echten Medien oder Zugangsdaten in Testartefakten.

## Offene Punkte

Schema, API-Vertrag, Grant-Lebenszyklus und konkrete Integration sind noch nicht implementiert. Vor einer Migration Referenzschutz, Account-Löschung und bestehende Veröffentlichungsregeln prüfen. Website-CI und CFScord-CI separat abschließen; lokale Tests ersetzen keine fehlende Remote-CI. Alle drei Ecosystem-PRs bleiben Drafts.

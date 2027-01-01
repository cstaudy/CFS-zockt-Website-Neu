# Ecosystem Auftrag 23 — Status und Freigabegrenzen

Stand: 2027-01-02. Drei bestehende Draft-PRs bleiben Drafts. Es gab keinen Merge, Production-Deploy oder Production-Migrationslauf.

## Website

Share-Expiry-Change und lokale Ablaufbatch implementiert. Die Website-Berechtigungsprüfung bleibt synchron und maßgeblich; der Worker ist opt-in und lokal begrenzt. Detail: `ECOSYSTEM_AUFTRAG_23_LOCAL.md`.

## CFScord

Der eigene Meldeverlauf ist authentifiziert, auf 100 Datensätze begrenzt und redigiert. Moderationsrouten verlangen serverseitige Trust-Berechtigungen; die bestehende Policy bleibt zentral. Das vollständige HTTP-Rollen-/Berechtigungsraster mit echten synthetischen Konten und persistiertem Datenbankzustand ist noch nicht abgenommen.

## PostgreSQL-18 / Outbox

Der Test-owned Harness besteht auf der Windows-PG18-Instanz mit getrennten Website-/CFScord-Datenbanken. Vier unabhängige Worker wurden über eine Startbarriere in Konkurrenz gesetzt. Die Messergebnisse und genau belegten Szenarien stehen in CFScord `docs/operations/AUFTRAG_23_ACCEPTANCE.md`. At-least-once plus idempotenter Empfänger, keine Exactly-once-Behauptung.

## CFS AI

Die vorhandene eigene EOS-korrigierte Byte-/EOS-Ausgabe und Forschungsarchitektur bleiben bestehen. Die geforderte 2/4/8-Sequenz-Prüfung sowie der korrigierte Drei-Seed-Optimizervergleich laufen getrennt von Produktdaten. Ergebnisse werden erst nach abgeschlossenem Lauf eingetragen; Timeout/Fehlschlag wird nicht als Testpass gewertet.

## Offene Abnahme

* Authentifizierte Moderations-HTTP-Matrix (anonymous, Nutzer/Melder/Eigentümer, Moderator, Admin, gesperrt, widerrufene Sitzung), einschließlich konkurrierender Entscheidungen und Audit-Datenbankprüfung.
* Durchgehende Website-/CFScord-Moderation bis zur sichtbaren Projektion und aktualisierten Feedbackstatistik.
* Kontolöschungs-HTTP-/Restore-Tests, Linux-Signalprüfung und vollständige Ausfallmatrix.
* Frische Remote CI auf den neuen Commit-Heads; vorhandene alte CI gilt nicht für spätere Commits.
* Rechtlich zu bestätigende Aufbewahrungsregeln bleiben Entscheidungen der Betreiber/Rechtsprüfung, keine automatischen Fristen wurden aktiviert.

## GitHub

PR #204, CFScord PR #4 und CFS-AI PR #23 sind offen und Draft. Website und CFScord zielen auf branches mit möglicher Production-Relevanz; Merge ist aus Sicherheitsgründen nicht erfolgt. Für CFS-AI PR #23 konnte die erforderliche Remote-CI und Branch-Protection nicht bestätigt werden. Ein Research-Merge ist deshalb nicht freigabefähig.

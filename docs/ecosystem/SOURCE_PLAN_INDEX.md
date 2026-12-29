# Verzeichnis der bestehenden CFS-Fachpläne

Dieser Index verbindet die getrennten Fachpläne mit `CFS_ECOSYSTEM_MASTERPLAN.md`. Die Links fixieren den untersuchten Commit, damit spätere Branch-Änderungen den damaligen Nachweis nicht still ersetzen.

## Website / Creator Suite

- [Website-Fachplan](../../CFS_MASTERPLAN.md) – aktuell auf Basis des Production-Branches, ergänzt um den Verweis auf den Ecosystem-Hauptplan.
- [Unveränderte Website-Fachplan-Fassung vom 29.12.2026](../archives/CFS_MASTERPLAN_WEBSITE_2026-12-29.md) – bytegenau gegen den ursprünglichen Git-Blob verifiziert.
- [Provider-Integrationsfachplan](../PROVIDER_INTEGRATIONS_MASTERPLAN.md) und [Gesamtabnahme-Fachplan](../operations/GESAMTABNAHME_MASTERPLAN.md).
- [PR #195 – Designbibliothek](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/195), [PR #200 – Builder-Grundlage](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/200), [PR #201 – 26 Vorlagen und persönliche Vorlagen](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/201).
- [PR #199 – YouTube-Fallback](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/199), [PR #197 – Website-Intelligence](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/197), [PR #189 – PayPal/048](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/189), [PR #194 – Website Studio/049](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/194).

## CFScord

Untersuchte Revision: `bdcdda5e3818cfc9378f289e4375198a13a4f6e4`, Branch `develop/phase-7-production`.

- [README / Entwicklungsstand](https://github.com/cstaudy/CFScord/blob/bdcdda5e3818cfc9378f289e4375198a13a4f6e4/README.md).
- [Aktueller Projektstatus](https://github.com/cstaudy/CFScord/blob/bdcdda5e3818cfc9378f289e4375198a13a4f6e4/docs/CURRENT-PROJECT-STATUS.md), [Sicherheitsprüfung](https://github.com/cstaudy/CFScord/blob/bdcdda5e3818cfc9378f289e4375198a13a4f6e4/docs/SECURITY-REVIEW.md), [Cross-Platform-Abnahme](https://github.com/cstaudy/CFScord/blob/bdcdda5e3818cfc9378f289e4375198a13a4f6e4/docs/CROSS-PLATFORM-ACCEPTANCE.md), [Beta-Readiness](https://github.com/cstaudy/CFScord/blob/bdcdda5e3818cfc9378f289e4375198a13a4f6e4/docs/BETA-READINESS.md).
- [PR #3 – sicherer PostgreSQL-Wiederanlauf](https://github.com/cstaudy/CFScord/pull/3); der PR-Text weist den isolierten Crash-/Persistenz-Smoke als weiterhin blockiert aus.

## CFS AI

Untersuchte Revision: `97889afd780511445897d60dd0436de1be296ff5`, Branch `research/r82-compute-bridge`.

- [CFS-AI-Fachplan](https://github.com/cstaudy/CFS-AI/blob/97889afd780511445897d60dd0436de1be296ff5/CFS_MASTERPLAN.md) – die dort notierte Website-Basis `main`/`1419719` ist historisch und nicht als Production-Basis zu verwenden.
- [Modellfreie Website-Planungsengine](https://github.com/cstaudy/CFS-AI/blob/97889afd780511445897d60dd0436de1be296ff5/docs/CFS_AI_WEBSITE_PLANNING_ENGINE.md).
- Die lokale CFS-AI-Arbeitskopie hatte am Prüftag 45 uncommittete Änderungen. Diese sind nicht Teil der verlinkten GitHub-Revision und bleiben geschützt.

## CFS Compute

Untersuchte Revision: `519e515fd3b4a42bf77108c5bfe50015ef42548f`, Branch `fix/telemetry-sampling-plan-fixture`.

- [README / Alpha-Grenzen](https://github.com/cstaudy/CFS-Compute/blob/519e515fd3b4a42bf77108c5bfe50015ef42548f/README.md), [Roadmap](https://github.com/cstaudy/CFS-Compute/blob/519e515fd3b4a42bf77108c5bfe50015ef42548f/ROADMAP.md), [Alpha-Abnahme](https://github.com/cstaudy/CFS-Compute/blob/519e515fd3b4a42bf77108c5bfe50015ef42548f/docs/alpha-acceptance.md), [Release-Gate](https://github.com/cstaudy/CFS-Compute/blob/519e515fd3b4a42bf77108c5bfe50015ef42548f/docs/release-gate.md), [CFS-AI-Integration](https://github.com/cstaudy/CFS-Compute/blob/519e515fd3b4a42bf77108c5bfe50015ef42548f/docs/cfs-ai-integration-v2.md).
- Der untersuchte README-Stand nennt Version 0.9.5 in Entwicklung und 0.9.4 als letzte geprüfte Alpha. Modellinferenz und Beschleunigung sind daher keine bestätigten Ecosystem-Fähigkeiten.

## CFS Launcher und Designbibliothek

- Launcher-Quellbereich: `launcher/` im Website-Repository; die installierte HUD-Studio-Anwendung ist kein nachgewiesenes Git-Quellrepository.
- [Designbibliothek-PR #195](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/195) und [Builder-Folge-PR #201](https://github.com/cstaudy/CFS-zockt-Website-Neu/pull/201) bleiben in ihrer Abhängigkeitsreihenfolge offen. Generierte Bulk-Assets nicht separat kopieren.

## Verbindlicher Umgang mit Abweichungen

Bei einer neuen Prüfung Commit, Branch und dirty status im betreffenden Repository erneut feststellen. Der Index erhebt keinen Anspruch, uncommittete Änderungen oder nicht getrackte Releaseartefakte in den GitHub-Links abzubilden.
# Gemeinsamer CFS-Ecosystem-Workspace

Die lokale Datei `CFS-Ecosystem.code-workspace` öffnet vorhandene Repositories als getrennte Ordner. Sie kopiert keine Git-Historie, Assets, Datenbanken oder Zugangsdaten und erzwingt kein Monorepo.

- Website: aktueller isolierter Builder-PR-Checkout; `launcher/` ist Teil dieses Repositories.
- CFScord: bestehender Checkout mit sechs nicht committeten Änderungen. Nur nach separater Sicherung und Zuordnung anfassen.
- CFS AI: bestehender Checkout mit 45 nicht committeten Änderungen. Änderungen erhalten; Forschungsstand nicht mit Website-PR #197 verwechseln.
- CFS Compute: sauberer Hauptcheckout; der r78-Worktree mit sieben Änderungen bleibt außerhalb der aktiven Schreibfläche erhalten.
- Der ältere Website-Checkout mit 168 lokalen Änderungen ist absichtlich nicht als normaler bearbeitbarer Workspace-Ordner aufgenommen. Sein Status bleibt unverändert und ist im Ecosystem-Masterplan erfasst.
- Das installierte HUD-Studio-Artefakt ohne Git-Root ist kein Source-of-Truth für Launcher-Änderungen.

Workspace-Settings schließen generierte Abhängigkeiten, Build-Ausgaben und Testresultate von Suche/Watchern aus. Sie sind keine Sicherheitsgrenze. Vor Änderungen an einem Produkt zuerst dessen eigenen Branch-, Worktree- und `git status`-Stand prüfen.

Die Datei enthält lokale Pfade und gehört nicht in GitHub. Zugangsdaten bleiben außerhalb dieses Workspace-Formats.

Der commitfixierte Index der relevanten Projekt-Fachpläne ist [SOURCE_PLAN_INDEX.md](SOURCE_PLAN_INDEX.md).

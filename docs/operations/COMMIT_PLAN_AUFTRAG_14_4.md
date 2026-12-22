# Lokaler Commitplan – Auftrag 14.4

Der Arbeitsbaum ist geprüft, aber Codex darf `.git/index.lock` in der verwalteten Umgebung nicht erstellen. Es wurden keine ACLs geändert und kein Sandbox-Umgehungsversuch unternommen. Der Commit muss daher in einer normalen lokalen PowerShell-Sitzung im Repository ausgeführt werden.

## Auftrag-14.4-Gruppe

Die folgende Liste ist absichtlich vollständig und explizit; kein `git add .` verwenden:

```powershell
git add -- `
  assets/css/admin-creators.css `
  scripts/test-authenticated-browser.mjs `
  docs/DEVELOPMENT_OVERVIEW.md `
  docs/PROVIDER_INTEGRATIONS_MASTERPLAN.md `
  docs/CREATOR_STUDIOS_FUNKTIONSMATRIX_14_4_ADDENDUM.csv `
  docs/operations/AUFTRAG_14_3_TECHNISCHE_GESAMTFERTIGSTELLUNG.md `
  docs/operations/AUFTRAG_14_4_TECHNISCHER_ABSCHLUSS.md `
  docs/operations/AUFTRAG_15_GEMEINSAME_GESAMTABNAHME.md `
  docs/operations/ARBEITSBAUM_SICHERUNG_99d1431.md `
  docs/operations/GESAMTABNAHME_MASTERPLAN.md `
  codex_handover/FORTSCHRITT_2026-11-11.md `
  codex_handover/FEATURE_ENTSCHEIDUNGSMATRIX_14_3_ADDENDUM.csv `
  docs/operations/browser-captures/20261130-authenticated

git diff --cached --name-status
git diff --cached --check
git commit -m "test: complete Auftrag 14.4 acceptance preparation"
git status --short --branch
```

Vor dem Commit muss die Liste geprüft werden. Bereits vorhandene, nicht in dieser Gruppe genannte Änderungen bleiben für separate Folgegruppen ungestaged. Danach keinen Push und keinen Merge ausführen.

## Technischer Nachweis

Der Auftrag-14.4-Commit umfasst keine Produktionsdatenbank, keine Providerzugänge, keine Secrets und keine Haushalts-App-Dateien. Die Browserartefakte enthalten keine Betreiberadresse. Der lokale Referenzstand bleibt Branch `security/staging-neon-tls-20261125`, HEAD vor dem Commit `99d1431`.


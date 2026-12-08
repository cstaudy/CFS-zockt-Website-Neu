[CmdletBinding()]
param(
  [string]$OutputZip = ''
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if ([string]::IsNullOrWhiteSpace($OutputZip)) {
  $OutputZip = Join-Path $repoRoot 'docs\operations\packages\AUFTRAG_14_17_15_FREIGABEPAKET_2026-12-02.zip'
}
$outputFull = [IO.Path]::GetFullPath($OutputZip)
$outputDir = Split-Path -Parent $outputFull
$manifestPath = [IO.Path]::ChangeExtension($outputFull, '.sha256')
$staging = Join-Path $env:TEMP ('cfs-zockt-release-package-' + [guid]::NewGuid().ToString('N'))

$relativeFiles = @(
  'package.json',
  'package-lock.json',
  'scripts/auftrag-14-16-start.ps1',
  'scripts/auftrag-14-16-lokal.ps1',
  'scripts/test-local-runtime-normal-user.ps1',
  'scripts/test-pg18-windows.ps1',
  'scripts/test-local-30m-stability.mjs',
  'scripts/backup-local-target-and-restore.ps1',
  'scripts/export-render-postgres-safe.ps1',
  'scripts/test-powershell-syntax.ps1',
  'scripts/test-auftrag-14-16-start.mjs',
  'scripts/test-paypal-safety.mjs',
  'scripts/test-authenticated-browser.mjs',
  'scripts/test-billing-disabled-runtime.mjs',
  'scripts/test-website-studio.mjs',
  'scripts/test-website-studio-schema-isolated.mjs',
  'scripts/test-combined-schema-isolated.mjs',
  'scripts/test-website-studio-existing-pg.mjs',
  'scripts/test-website-studio-playwright.mjs',
  'scripts/test-auftrag-14-14-drafts.mjs',
  'scripts/test-prepared-migrations.mjs',
  'scripts/test-auftrag-14-15-product-acceptance.mjs',
  'scripts/test-inventory-reconciliation.mjs',
  'scripts/test-website-function-inventory.mjs',
  'scripts/test-website3-schema-bundle.mjs',
  'scripts/test-additive-migration-package.mjs',
  'scripts/test-media-persistence-status.mjs',
  'scripts/test-technical-shop-catalog.mjs',
  'scripts/test-account-creator-flow.mjs',
  'scripts/test-provider-capabilities.mjs',
  'scripts/test-provider-architecture.mjs',
  'scripts/test-creator-status-evidence.mjs',
  'scripts/test-static-boundary.mjs',
  'scripts/test-restart-recovery.mjs',
  'scripts/test-browser-quality.mjs',
  'scripts/test-public-home.mjs',
  'scripts/measure-local-lighthouse.mjs',
  'scripts/test-lighthouse-normal-user.ps1',
  'scripts/create-auftrag-14-17-15-package.ps1',
  'server.js',
  'index.html',
  'pages/roadmap.html',
  'assets/img/brand/cfs-zockt-mark-clean-540.webp',
  'src/paypal.js',
  'src/provider-capabilities.js',
  'src/upload-storage.js',
  'src/website-studio.js',
  'assets/js/website-studio.js',
  'assets/js/shop-admin.js',
  'pages/website-studio.html',
  'pages/shop-admin.html',
  'docs/operations/AUFTRAG_14_16_FREIGABEMANIFEST.md',
  'docs/operations/AUFTRAG_14_16_FREIGABEPAKET_2026-12-02.sha256',
  'docs/operations/AUFTRAG_14_16_PERSOENLICHE_LOKALE_EINRICHTUNG.md',
  'docs/operations/AUFTRAG_14_16_LAUFZEITFEHLER_20261202.md',
  'docs/operations/AUFTRAG_14_17_CONTROL_CENTER.md',
  'docs/operations/AUFTRAG_14_17_LOKALE_BETRIEBSBEREITSCHAFT.md',
  'docs/operations/AUFTRAG_14_17_OFFENE_FREIGABEN.md',
  'docs/operations/AUFTRAG_14_17_PERSOENLICHE_GESAMTTESTANLEITUNG.md',
  'docs/operations/AUFTRAG_14_17_SCHEMAFREIGABE.md',
  'docs/operations/AUFTRAG_14_16_REGULAERE_MIGRATIONSFREIGABE.md',
  'docs/operations/AUFTRAG_14_17_TESTBERICHT.md',
  'docs/operations/AUFTRAG_14_17_LOKALES_BACKUP_RESTORE_20261202.json',
  'docs/operations/AUFTRAG_14_17_15_BETRIEBSARCHITEKTUR.md',
  'docs/operations/AUFTRAG_14_17_MEDIEN_PERSISTENZ.md',
  'docs/operations/AUFTRAG_14_17_15_FREIGABEMANIFEST.md',
  'docs/operations/AUFTRAG_15_ACCESSIBILITY_ABNAHME.md',
  'docs/operations/AUFTRAG_15_BROWSER_QUALITAET.json',
  'docs/operations/AUFTRAG_15_LIGHTHOUSE.json',
  'docs/operations/AUFTRAG_15_LIGHTHOUSE_BERICHT.md',
  'docs/operations/AUFTRAG_15_PLAYWRIGHT_ABNAHME.md',
  'docs/operations/AUFTRAG_15_PRODUKTIONSABNAHME.md',
  'docs/operations/AUFTRAG_15_QUALITAETSOPTIMIERUNG.md',
  'docs/operations/AUFTRAG_15_RELEASE_FREIGABE.md',
  'docs/operations/AUFTRAG_15_ROLLBACK_PLAN.md',
  'docs/operations/AUFTRAG_15_DEPLOYMENT_PLAN.md',
  'docs/operations/GENERALAUFTRAG_16_PRODUKTINVENTAR.md',
  'docs/operations/GENERALAUFTRAG_16_WERKZEUGE.md',
  'docs/operations/GENERALAUFTRAG_16_PERSOENLICHE_ABNAHME.md',
  'docs/operations/GENERALAUFTRAG_16_ABSCHLUSSBERICHT.md',
  'docs/operations/GENERALAUFTRAG_16_29_PHASEN_AUDIT.md',
  'docs/operations/GENERALAUFTRAG_16_WEBSITE_STUDIO_SHOP_BROWSER_20261203.md',
  'docs/operations/GENERALAUFTRAG_16_DOKUMENTATIONSINDEX.md',
  'docs/operations/GENERALAUFTRAG_16_LAUFZEITSTABILITAET_20261203.md',
  'docs/operations/GENERALAUFTRAG_16_INFRASTRUKTUR_READONLY_20261203.md',
  'docs/operations/GENERALAUFTRAG_16_RENDER_BACKUP_ANLEITUNG.md',
  'docs/operations/GENERALAUFTRAG_16_MIGRATION_026_ANALYSE.md',
  'docs/operations/AUFTRAG_30_ABSCHLUSSBERICHT.md',
  'docs/operations/AUFTRAG_31_ABSCHLUSSBERICHT.md',
  'docs/operations/RENDER_EXPORT_ANLEITUNG.md',
  'docs/operations/BACKUP_INTEGRITAET_NACHWEIS.md',
  'docs/operations/ISOLIERTER_RESTORE_PROTOKOLL.md',
  'docs/operations/INFRASTRUKTUR_SICHERHEITSMATRIX.md',
  'docs/operations/MEDIENBACKUP_STATUS.md',
  'docs/operations/GENERALAUFTRAG_31_45_MASTERPLAN.md',
  'docs/operations/GENERALAUFTRAG_31_45_FORTSCHRITT.md',
  'docs/operations/GENERALAUFTRAG_31_45_ABSCHLUSSBERICHT.md',
  'docs/operations/PROJEKT_GESAMTSTATUS.md',
  'docs/operations/PROJEKT_QUALITAETSMATRIX.md',
  'docs/operations/FUNKTIONSMATRIX.md',
  'docs/operations/INTEGRATIONSMATRIX.md',
  'docs/operations/ADMIN_FUNKTIONSMATRIX.md',
  'docs/operations/DESIGN_UX_AUDIT.md',
  'docs/operations/PERFORMANCE_BERICHT.md',
  'docs/operations/SEO_AUDIT.md',
  'docs/operations/BARRIEREFREIHEIT_AUDIT.md',
  'docs/operations/BROWSERKOMPATIBILITAET.md',
  'docs/operations/SICHERHEITSAUDIT.md',
  'docs/operations/DATENSCHUTZ_AUDIT.md',
  'docs/operations/LASTTEST_BERICHT.md',
  'docs/operations/MONITORING_BETRIEBSKONZEPT.md',
  'docs/operations/MEDIENABLAGE_DOKUMENTATION.md',
  'docs/operations/BEKANNTE_RESTRISIKEN.md',
  'docs/operations/CHANGELOG.md',
  'docs/operations/GENERALAUFTRAG_46_55_MASTERPLAN.md',
  'docs/operations/GENERALAUFTRAG_46_55_FORTSCHRITT.md',
  'docs/operations/GENERALAUFTRAG_46_55_ABSCHLUSSBERICHT.md',
  'docs/operations/PERFORMANCE_URSACHENANALYSE.md',
  'docs/operations/PERFORMANCE_VORHER_NACHHER.md',
  'docs/operations/PREMIUM_DESIGN_VERBESSERUNGEN.md',
  'docs/operations/ARBEITSBAUM_RELEASE_PRUEFUNG.md',
  'docs/operations/DEPLOYMENT_FREIGABEPLAN.md',
  'docs/operations/PRODUKTIVE_ABNAHME_CHECKLISTE.md',
  'docs/operations/MIGRATION_026_ANALYSE.md',
  'docs/operations/MIGRATION_037_039_FREIGABEPLAN.md',
  'docs/operations/NEON_RENDER_ZUORDNUNG.md',
  'docs/operations/BACKUP_WIEDERHERSTELLUNGSPLAN.md',
  'docs/operations/PERSOENLICHE_ABNAHME_CHECKLISTE.md',
  'docs/operations/MEDIENABLAGE_ENTSCHEIDUNG.md',
  'docs/operations/PRODUKTIONSFREIGABE_MASTERPLAN.md',
  'docs/operations/OFFENE_GENEHMIGUNGEN.md',
  'docs/operations/GENERALAUFTRAG_56_65_FORTSCHRITT.md',
  'docs/operations/GENERALAUFTRAG_56_65_ABSCHLUSSBERICHT.md',
  'docs/operations/GENERALAUFTRAG_66_80_ABSCHLUSSBERICHT.md',
  'docs/WEBSITE_FUNKTIONSINVENTAR.csv',
  'docs/WEBSITE_FUNKTIONSINVENTAR_STATUS.md',
  'docs/WEBSITE3_ADMIN_BEARBEITUNGSMATRIX.csv',
  'docs/WEBSITE3_INTEGRATIONSMATRIX.csv',
  'docs/CREATOR_STUDIOS_FUNKTIONSMATRIX.csv',
  'docs/operations/WEBSITE3_UX_INTEGRATION_ABSCHLUSSMATRIX.csv',
  'docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql',
  'docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql',
  'docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql',
  'docs/operations/AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json',
  'docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql',
  'docs/operations/RELEASE_READINESS_READ_ONLY.md',
  'docs/operations/CFS_WEBSITE_STUDIO_BEDIENUNGSANLEITUNG.md',
  'docs/operations/WEBSITE3_SHOP_VERWALTUNG.md'
)

$forbiddenArtifactPattern = '(?i)(^|[\\/])(?:.*(?:\.env(?:\..*)?|\.pem|\.key|\.pfx|\.p12|\.sqlite(?:3)?|\.db|\.dump|\.backup|browser-data|chromium-profile|cookies|sessions).*)$'
$secretPatterns = @(
  '-----BEGIN(?: [A-Z]+)? PRIVATE KEY-----',
  '\bAKIA[0-9A-Z]{16}\b',
  '\bgh[pousr]_[A-Za-z0-9]{20,}\b',
  '\bsk_live_[A-Za-z0-9]{16,}\b',
  '\bxox[baprs]-[A-Za-z0-9-]{16,}\b'
)

if (@($relativeFiles | Sort-Object -Unique).Count -ne $relativeFiles.Count) {
  throw 'Freigabepaket enthaelt doppelte Dateipfade.'
}
foreach ($relative in $relativeFiles) {
  if ([IO.Path]::IsPathRooted($relative) -or $relative -match '(^|[\\/])\.\.([\\/]|$)') {
    throw "Freigabepaket enthaelt einen unsicheren Pfad: $relative"
  }
  if ($relative -match $forbiddenArtifactPattern) {
    throw "Freigabepaket verweigert privates oder generiertes Artefakt: $relative"
  }
}

try {
  New-Item -ItemType Directory -Path $staging -Force | Out-Null
  foreach ($relative in $relativeFiles) {
    $source = Join-Path $repoRoot ($relative -replace '/', '\')
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Freigabepaket-Datei fehlt: $relative" }
    $extension = [IO.Path]::GetExtension($source).ToLowerInvariant()
    if (@('.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.zip') -notcontains $extension) {
      $text = Get-Content -LiteralPath $source -Raw -ErrorAction Stop
      foreach ($secretPattern in $secretPatterns) {
        if ($text -match $secretPattern) { throw "Freigabepaket verweigert Secret-Muster in: $relative" }
      }
    }
    $destination = Join-Path $staging ($relative -replace '/', '\')
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $destination -Force
  }
  New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
  if (Test-Path -LiteralPath $outputFull -PathType Leaf) { Remove-Item -LiteralPath $outputFull -Force }
  Compress-Archive -Path (Join-Path $staging '*') -DestinationPath $outputFull -CompressionLevel Optimal
  $zipHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $outputFull).Hash
  $fileLines = foreach ($relative in $relativeFiles) {
    $source = Join-Path $repoRoot ($relative -replace '/', '\')
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $source).Hash
    "$hash  $relative"
  }
  Set-Content -LiteralPath $manifestPath -Value (@("ZIP-SHA256  $zipHash", "FILES") + $fileLines) -Encoding UTF8
  Write-Host "ZIP: $outputFull"
  Write-Host "SHA-256: $zipHash"
  Write-Host "Dateien: $($relativeFiles.Count)"
} finally {
  if (Test-Path -LiteralPath $staging -PathType Container) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
}

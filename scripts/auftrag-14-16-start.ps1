[CmdletBinding()]
param(
  [int]$Port = 10001,
  [switch]$SystemCheck,
  [switch]$RunPg18,
  [switch]$SchemaPreview,
  [switch]$SchemaPreflight,
  [switch]$StartWebsite,
  [switch]$OpenWebsite,
  [switch]$OpenStudio,
  [switch]$OpenCreator,
  [switch]$OpenShop,
  [switch]$ConfigurePlatforms,
  [switch]$CheckLauncher,
  [switch]$CheckObs,
  [switch]$ShowStatus,
  [switch]$StopWebsite
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot
$runtimeRoot = Join-Path $env:TEMP 'cfs-zockt-auftrag-14-16'
$pidFile = Join-Path $runtimeRoot 'website.pid'
$stdoutFile = Join-Path $runtimeRoot 'website.stdout.log'
$stderrFile = Join-Path $runtimeRoot 'website.stderr.log'
$baseUrl = "http://127.0.0.1:$Port"

function Assert-LocalDatabaseTarget {
  if ($env:DATABASE_URL -and $env:DATABASE_URL -notmatch '(?i)(127\.0\.0\.1|localhost|\[::1\])') {
    throw 'REFUSED: DATABASE_URL zeigt nicht auf Loopback. Keine externe oder produktive Datenbank verwenden.'
  }
}

function Invoke-SystemCheck {
  Write-Host 'Systemprüfung und vollständige Regression laufen ...'
  & npm.cmd run check
  if ($LASTEXITCODE -ne 0) { throw "Regression fehlgeschlagen: Exit $LASTEXITCODE." }
}

function Invoke-Pg18Acceptance {
  Assert-LocalDatabaseTarget
  if ((Read-Host 'Isolierten PostgreSQL-18.6-Backup/Restore-Test ausführen? Bitte JA eingeben') -ne 'JA') { Write-Host 'PG18-Test nicht ausgeführt.'; return }
  $oldAcceptance = $env:CFS_PG18_WINDOWS_ACCEPTANCE
  try {
    $env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repoRoot 'scripts/test-pg18-windows.ps1')
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL-18.6-Test fehlgeschlagen: Exit $LASTEXITCODE." }
  } finally { $env:CFS_PG18_WINDOWS_ACCEPTANCE = $oldAcceptance }
}

function Show-SchemaPreview {
  $drafts = @(
    'docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql',
    'docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql',
    'docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql',
    'docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql'
  )
  Write-Host 'Schemafreigabe: NUR VORSCHAU; es wird nichts registriert oder angewendet.'
  Write-Host 'Reihenfolge: Facebook -> Planner/Analytics/Preflight/Shop -> Website Studio -> Transaktion.'
  Write-Host 'Reguläre Migrationen 001-036 und Ledger bleiben unverändert.'
  foreach ($draft in $drafts) {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $draft).Hash
    Write-Host ("{0}`t{1}" -f $hash, $draft)
  }
  Write-Host 'Eine spätere Anwendung benötigt eine separate ausdrückliche lokale Freigabe und eine verifizierte Loopback-DATABASE_URL.'
}

function Invoke-DurableSchemaPreflight {
  Assert-LocalDatabaseTarget
  Write-Host 'Dauerhafte lokale Schemaeinrichtung: VORBEREITUNG; keine Migration wird angewendet.'
  Show-SchemaPreview
  if (-not $env:DATABASE_URL) {
    Write-Host 'DATABASE_URL ist nicht gesetzt. Zielidentität und Migrationsstand können erst nach lokaler Konfiguration geprüft werden.'
    return
  }
  try {
    $target = [System.Uri]$env:DATABASE_URL
    $database = $target.AbsolutePath.TrimStart('/')
    Write-Host "Ziel: $($target.Host):$($target.Port)/$database (Loopback bestätigt; Zugangsdaten werden nicht ausgegeben)."
  } catch { throw 'DATABASE_URL konnte nicht sicher als lokale Zieladresse gelesen werden.' }
  $manifestCount = (& node.exe --input-type=module -e "import { migrationFiles } from './src/migrations.js'; console.log(migrationFiles.length)" | Select-Object -Last 1).Trim()
  Write-Host "Lokales Migrationsmanifest: $manifestCount reguläre Migrationen (001-036 erwartet)."
  if ($env:CFS_LOCAL_BACKUP_FILE -and (Test-Path -LiteralPath $env:CFS_LOCAL_BACKUP_FILE -PathType Leaf)) {
    $backupHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $env:CFS_LOCAL_BACKUP_FILE).Hash
    Write-Host "Backup vorhanden; SHA-256: $backupHash"
  } else {
    Write-Host 'Kein ausdrücklich gesetztes CFS_LOCAL_BACKUP_FILE gefunden; Schemaanwendung bleibt gesperrt.'
  }
  Write-Host 'Freigabevoraussetzungen: persönliche Zustimmung, verifiziertes Backup, Loopback-Ziel, Migrationstand-Prüfung und separate Registrierung der genehmigten 037-039.'
  Write-Host 'Diese Menüaktion prüft und dokumentiert nur; sie erzeugt keinen Ledger-Eintrag und verändert keine Datenbank.'
}

function Get-ManagedWebsitePid {
  if (-not (Test-Path -LiteralPath $pidFile -PathType Leaf)) { return $null }
  try { return [int](Get-Content -LiteralPath $pidFile -Raw).Trim() } catch { return $null }
}

function Test-ManagedWebsiteProcess([int]$Pid) {
  if ($Pid -le 0) { return $false }
  $process = Get-Process -Id $Pid -ErrorAction SilentlyContinue
  if ($null -eq $process -or $process.ProcessName -ne 'node') { return $false }
  try {
    $commandLine = (Get-CimInstance Win32_Process -Filter "ProcessId = $Pid" -ErrorAction Stop).CommandLine
    return $commandLine -match 'scripts[\\/]start\.js' -and $commandLine -like "*$repoRoot*"
  } catch { return $false }
}

function Start-ManagedWebsite {
  Assert-LocalDatabaseTarget
  if ($env:DATABASE_URL -and $env:CFS_LOCAL_SCHEMA_APPROVAL -ne 'yes') {
    throw 'REFUSED: DATABASE_URL ist gesetzt, aber CFS_LOCAL_SCHEMA_APPROVAL=yes fehlt. Erst lokale Schemafreigabe dokumentieren.'
  }
  New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
  $existing = Get-ManagedWebsitePid
  if ($existing -and (Test-ManagedWebsiteProcess $existing)) {
    Write-Host "Website läuft bereits unter $baseUrl (verwaltete PID $existing)."
    return
  }
  $listener = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
  if ($listener.Count -gt 0) { throw "REFUSED: Port $Port ist belegt; fremde Prozesse werden nicht beendet." }
  $server = Start-Process -FilePath 'node.exe' -ArgumentList @('scripts/start.js') -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile
  Set-Content -LiteralPath $pidFile -Value $server.Id -Encoding ASCII
  Start-Sleep -Milliseconds 500
  Write-Host "Website gestartet: $baseUrl/ (verwaltete PID $($server.Id))."
  Write-Host "Logs: $stdoutFile / $stderrFile"
}

function Stop-ManagedWebsite {
  $pid = Get-ManagedWebsitePid
  if (-not $pid) { Write-Host 'Keine verwaltete Website-PID vorhanden.'; return }
  if (-not (Test-ManagedWebsiteProcess $pid)) {
    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    Write-Host 'Verwaltete PID ist nicht mehr aktiv; kein fremder Prozess wurde beendet.'
    return
  }
  Stop-Process -Id $pid -Force
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
  Write-Host "Lokale Website kontrolliert beendet (PID $pid)."
}

function Open-LocalPage([string]$Path) {
  Start-Process "$baseUrl$Path"
  Write-Host "Geöffnet: $baseUrl$Path"
}

function Get-LocalJson([string]$Path) {
  try { return Invoke-RestMethod -Uri "$baseUrl$Path" -TimeoutSec 3 -ErrorAction Stop } catch { return $null }
}

function Show-LocalStatus {
  $ready = Get-LocalJson '/api/ready'
  $integrations = Get-LocalJson '/api/integrations/status'
  if ($null -eq $ready -and $null -eq $integrations) { Write-Host "Website nicht erreichbar unter $baseUrl."; return }
  Write-Host ("Readiness: {0}" -f ($(if ($ready) { $ready.ok } else { 'unbekannt' })))
  if ($integrations) { $integrations.integrations | Format-List }
  Write-Host 'Keine Secrets werden ausgegeben; Commerce, Billing, Publishing und Streaming bleiben deaktiviert.'
}

function Invoke-LauncherCheck {
  $pages = @('/pages/launcher.html', '/pages/launcher-connect.html')
  foreach ($page in $pages) {
    try { $response = Invoke-WebRequest -Uri "${baseUrl}${page}" -TimeoutSec 3 -UseBasicParsing; Write-Host "${page}: HTTP $($response.StatusCode)" } catch { Write-Host "${page}: nicht erreichbar" }
  }
  Write-Host 'Launcherprüfung ist read-only; kein Claim, keine Heartbeat-Schreibaktion und kein Geräte-Reset.'
}

function Invoke-ObsCheck {
  try { $response = Invoke-WebRequest -Uri "$baseUrl/pages/obs-setup.html" -TimeoutSec 3 -UseBasicParsing; Write-Host "/pages/obs-setup.html: HTTP $($response.StatusCode)" } catch { Write-Host 'OBS-Seite nicht erreichbar.' }
  Write-Host "OBS_WRITE_ENABLED=$($env:OBS_WRITE_ENABLED)"
  Write-Host 'OBS-Prüfung bleibt read-only; keine Szene, Quelle oder Aufnahme wird verändert.'
}

function Invoke-PlatformConfigurator {
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repoRoot 'scripts/configure-local-platforms.ps1') -NoBrowser -ShowMobileLanPreparation
  if ($LASTEXITCODE -ne 0) { throw "Plattformassistent fehlgeschlagen: Exit $LASTEXITCODE." }
}

function Show-Menu {
  do {
    Write-Host ''
    Write-Host 'CFS ZOCKT WEBSITE 3 – LOKALE EINRICHTUNG 14.16' -ForegroundColor Cyan
    Write-Host '1 Systemprüfung / vollständige Regression'
    Write-Host '2 PostgreSQL 18.6 Backup + Restore (isoliert; Opt-in)'
    Write-Host '3 Schemafreigabe anzeigen (keine Anwendung)'
    Write-Host '4 Dauerhafte lokale Schemaeinrichtung vorbereiten (keine Anwendung)'
    Write-Host '5 Website starten'
    Write-Host '6 Website öffnen'
    Write-Host '7 Website Studio öffnen'
    Write-Host '8 Creator-Werkzeuge öffnen'
    Write-Host '9 Shop-Verwaltung öffnen'
    Write-Host '10 Plattformassistent (DPAPI; keine automatische OAuth-Zustimmung)'
    Write-Host '11 Launcher read-only prüfen'
    Write-Host '12 OBS read-only prüfen'
    Write-Host '13 Systemstatus anzeigen'
    Write-Host '14 Website kontrolliert beenden'
    Write-Host '0 Beenden'
    $choice = Read-Host 'Auswahl'
    try {
      switch ($choice) {
        '1' { Invoke-SystemCheck }
        '2' { Invoke-Pg18Acceptance }
        '3' { Show-SchemaPreview }
        '4' { Invoke-DurableSchemaPreflight }
        '5' { Start-ManagedWebsite }
        '6' { Open-LocalPage '/' }
        '7' { Open-LocalPage '/pages/website-studio.html' }
        '8' { Open-LocalPage '/pages/creator-suite.html' }
        '9' { Open-LocalPage '/pages/shop-admin.html' }
        '10' { Invoke-PlatformConfigurator }
        '11' { Invoke-LauncherCheck }
        '12' { Invoke-ObsCheck }
        '13' { Show-LocalStatus }
        '14' { Stop-ManagedWebsite }
        '0' { return }
        default { Write-Host 'Ungültige Auswahl.' }
      }
    } catch { Write-Host "ABGEBROCHEN: $($_.Exception.Message)" -ForegroundColor Yellow }
  } while ($true)
}

if (-not ($SystemCheck -or $RunPg18 -or $SchemaPreview -or $SchemaPreflight -or $StartWebsite -or $OpenWebsite -or $OpenStudio -or $OpenCreator -or $OpenShop -or $ConfigurePlatforms -or $CheckLauncher -or $CheckObs -or $ShowStatus -or $StopWebsite)) {
  Show-Menu
  exit 0
}

if ($SystemCheck) { Invoke-SystemCheck }
if ($RunPg18) { Invoke-Pg18Acceptance }
if ($SchemaPreview) { Show-SchemaPreview }
if ($SchemaPreflight) { Invoke-DurableSchemaPreflight }
if ($StartWebsite) { Start-ManagedWebsite }
if ($OpenWebsite) { Open-LocalPage '/' }
if ($OpenStudio) { Open-LocalPage '/pages/website-studio.html' }
if ($OpenCreator) { Open-LocalPage '/pages/creator-suite.html' }
if ($OpenShop) { Open-LocalPage '/pages/shop-admin.html' }
if ($ConfigurePlatforms) { Invoke-PlatformConfigurator }
if ($CheckLauncher) { Invoke-LauncherCheck }
if ($CheckObs) { Invoke-ObsCheck }
if ($ShowStatus) { Show-LocalStatus }
if ($StopWebsite) { Stop-ManagedWebsite }

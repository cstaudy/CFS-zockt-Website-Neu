param(
  [switch]$LaunchExistingPostgres,
  [switch]$ExerciseLifecycle,
  [switch]$ExercisePostgresRecovery,
  [switch]$StopPostgres
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$runtimeRoot = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime'
$dataDir = Join-Path $runtimeRoot 'data'
$stateFile = Join-Path $runtimeRoot 'runtime-state.json'
$passwordFile = Join-Path $runtimeRoot 'initdb-password.txt'
$postgresLog = Join-Path $runtimeRoot 'postgres-normal-user.log'
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
$pgCtl = Join-Path $pgBin 'pg_ctl.exe'
$pgIsReady = Join-Path $pgBin 'pg_isready.exe'
$pgPort = 64549
$webPort = 10001
$websiteScript = Join-Path $repoRoot 'scripts\auftrag-14-16-start.ps1'

function Invoke-LocalControl([string[]]$Arguments) {
  $controlRoot = Join-Path $runtimeRoot 'control-center-test'
  New-Item -ItemType Directory -Path $controlRoot -Force | Out-Null
  $runId = [guid]::NewGuid().ToString('N')
  $stdoutFile = Join-Path $controlRoot ($runId + '.stdout.log')
  $stderrFile = Join-Path $controlRoot ($runId + '.stderr.log')
  $controlProcess = $null
  $controlOutput = @()
  $controlExitCode = 1
  try {
    $controlArguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $websiteScript) + $Arguments
    $controlProcess = Start-Process -FilePath 'powershell.exe' -ArgumentList $controlArguments -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile
    # Do not use Process.WaitForExit(timeout) here. On Windows PowerShell 5.1
    # it can remain blocked when a detached child inherits one of the redirected
    # handles, even though the control-center process itself has already ended.
    # Poll the exact helper instead and keep the timeout bounded.
    $deadline = (Get-Date).AddSeconds(120)
    while ($true) {
      try { $controlProcess.Refresh() } catch { break }
      if ($controlProcess.HasExited) { break }
      if ((Get-Date) -ge $deadline) {
        try { $controlProcess.Kill() } catch { }
        throw 'CONTROL_CENTER_TIMEOUT: Der verwaltete Control-Center-Helfer antwortete innerhalb von 120 Sekunden nicht; Website und PostgreSQL wurden nicht durch den Timeout beendet.'
      }
      Start-Sleep -Milliseconds 200
    }
    $controlProcess.Refresh()
    if (Test-Path -LiteralPath $stdoutFile -PathType Leaf) { $controlOutput += @(Get-Content -LiteralPath $stdoutFile -Encoding OEM -ErrorAction SilentlyContinue) }
    if (Test-Path -LiteralPath $stderrFile -PathType Leaf) { $controlOutput += @(Get-Content -LiteralPath $stderrFile -Encoding OEM -ErrorAction SilentlyContinue) }
    $controlExitCode = [int]$controlProcess.ExitCode
  } finally {
    Remove-Item -LiteralPath $stdoutFile,$stderrFile -Force -ErrorAction SilentlyContinue
  }
  $controlOutput | ForEach-Object { Write-Host ([string]$_) }
  $controlDetails = ($controlOutput | ForEach-Object { [string]$_ }) -join ' '
  # Windows PowerShell can report exit 0 for an uncaught error raised by a
  # nested -File invocation. Inspect the captured diagnostics as well as the
  # process exit code so a failed control-center action cannot be mistaken for
  # a successful lifecycle step.
  if ($controlDetails -match '(?i)POSTGRES_STOP_NOT_PERMITTED') {
    throw 'POSTGRES_STOP_NOT_PERMITTED: Der lokale PostgreSQL-Prozess darf aus dieser Windows-Sitzung nicht beendet werden; Quelle unverändert, keine ACL-/Sandbox-Umgehung.'
  }
  if ($controlDetails -match '(?i)Restricted-Token|restricted token|error code 87|PostgreSQL-Start durch Windows') {
    throw 'POSTGRES_START_RESTRICTED_TOKEN: PostgreSQL konnte in dieser Windows-Sitzung nicht gestartet werden; bitte denselben Einstieg als normaler Benutzer ausführen. Keine ACL-/Sandbox-Umgehung.'
  }
  if ($controlExitCode -ne 0) {
    throw "Lokale Control-Center-Aktion fehlgeschlagen: Exit $controlExitCode."
  }
}

function Test-PostgresReady {
  & $pgIsReady -h 127.0.0.1 -p $pgPort -U cfs_local_14_9 -d postgres 2>$null | Out-Null
  return $LASTEXITCODE -eq 0
}

function Get-PostgresPid {
  $lockFile = Join-Path $dataDir 'postmaster.pid'
  if (-not (Test-Path -LiteralPath $lockFile -PathType Leaf)) { return $null }
  try { return [int](Get-Content -LiteralPath $lockFile -TotalCount 1).Trim() } catch { return $null }
}

function Assert-PostgresReady([string]$Label) {
  if (-not (Test-PostgresReady)) { throw "${Label}: PostgreSQL ist auf 127.0.0.1:$pgPort/postgres nicht erreichbar." }
  $postgresProcessId = Get-PostgresPid
  if (-not $postgresProcessId) { throw "${Label}: postmaster.pid fehlt trotz erfolgreicher Bereitschaftsprüfung." }
  $process = Get-Process -Id $postgresProcessId -ErrorAction SilentlyContinue
  if ($null -eq $process -or $process.ProcessName -ne 'postgres') { throw "${Label}: postmaster.pid gehört nicht zu einem laufenden PostgreSQL-Prozess." }
  Write-Host "${Label}: PostgreSQL bereit (verwaltete PID $postgresProcessId)."
}

function Assert-WebsiteReady([string]$Label) {
  try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:$webPort/api/ready" -TimeoutSec 3 -ErrorAction Stop
  } catch { throw "${Label}: Website-Readiness unter http://127.0.0.1:$webPort nicht erreichbar." }
  if ($health.ok -ne $true -or $health.checks.database.connected -ne $true) {
    throw "${Label}: Website meldet keine Datenbank-Readiness (ok=$($health.ok), connected=$($health.checks.database.connected))."
  }
  Write-Host "${Label}: Website und Datenbank bereit."
}

if (-not (Test-Path -LiteralPath $dataDir -PathType Container)) { throw "Vorhandene lokale Datenablage fehlt: $dataDir" }
if (-not (Test-Path -LiteralPath $pgCtl -PathType Leaf)) { throw "PostgreSQL-18 pg_ctl.exe fehlt: $pgCtl" }
if (-not (Test-Path -LiteralPath $pgIsReady -PathType Leaf)) { throw "PostgreSQL-18 pg_isready.exe fehlt: $pgIsReady" }
if (-not (Test-Path -LiteralPath $passwordFile -PathType Leaf)) { throw "Lokale Zugangsdaten-Datei fehlt: $passwordFile" }
if (Test-Path -LiteralPath $stateFile -PathType Leaf) {
  $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
  if ($state.data_dir -and [IO.Path]::GetFullPath([string]$state.data_dir) -ne [IO.Path]::GetFullPath($dataDir)) {
    throw 'REFUSED: runtime-state.json zeigt auf eine andere Datenablage.'
  }
  if ($state.postgres_port -and [int]$state.postgres_port -ne $pgPort) { throw 'REFUSED: runtime-state.json zeigt auf einen anderen PostgreSQL-Port.' }
}

if ($LaunchExistingPostgres -and -not (Test-PostgresReady)) {
  Invoke-LocalControl @('-StartPostgres')
}

Assert-PostgresReady 'Vor dem Lauf'

if ($ExercisePostgresRecovery) {
  Invoke-LocalControl @('-StopPostgres')
  if (Test-PostgresReady) { throw 'PostgreSQL wurde nach kontrolliertem Stop nicht beendet.' }
  Write-Host 'PostgreSQL kontrolliert beendet; die Quelldatenbank blieb unverändert.'
  Invoke-LocalControl @('-StartPostgres')
  Assert-PostgresReady 'Nach dem PostgreSQL-Neustart'
}

if (-not (Test-PostgresReady)) {
  throw "Lokales PostgreSQL ist nicht bereit auf 127.0.0.1:$pgPort. Mit -LaunchExistingPostgres ausführen; es wird keine Datenbank angelegt."
}

if ($ExerciseLifecycle) {
  Invoke-LocalControl @('-SchemaPreflight')
  Invoke-LocalControl @('-StartWebsite')
  Assert-WebsiteReady 'Nach Website-Start'
  Invoke-LocalControl @('-StartWebsite')
  Assert-WebsiteReady 'Nach idempotentem Website-Start'
  Invoke-LocalControl @('-ShowStatus')
  Invoke-LocalControl @('-SchemaPreflight')
  Invoke-LocalControl @('-StopWebsite')
  Invoke-LocalControl @('-StartWebsite')
  Assert-WebsiteReady 'Nach Website-Neustart'
  Invoke-LocalControl @('-ShowStatus')
} else {
  Invoke-LocalControl @('-SchemaPreflight')
}

if ($StopPostgres) {
  Invoke-LocalControl @('-StopPostgres')
}

Write-Host 'Lokaler Normalbenutzer-Lauf abgeschlossen; keine Migration, kein Ledger-Eintrag und keine externe Verbindung wurde erzeugt.'

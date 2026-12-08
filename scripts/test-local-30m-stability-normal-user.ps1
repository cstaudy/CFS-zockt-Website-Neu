[CmdletBinding()]
param(
  [int]$DurationMinutes = 30,
  [string]$BaseUrl = 'http://127.0.0.1:10001',
  [string]$ResultPath = '',
  [switch]$KeepResult
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot
try { $baseUri = [Uri]$BaseUrl } catch { throw 'REFUSED: BaseUrl ist keine gültige URL.' }
if ($baseUri.Scheme -ne 'http' -or @('127.0.0.1', 'localhost', '::1') -notcontains $baseUri.Host -or $baseUri.Port -ne 10001) {
  throw 'REFUSED: Der Stabilitätstest darf nur die lokale Website auf 127.0.0.1:10001 verwenden.'
}

$runtimeRoot = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime'
$passwordFile = Join-Path $runtimeRoot 'initdb-password.txt'
$sourceUrl = $env:DATABASE_URL
if ([string]::IsNullOrWhiteSpace($sourceUrl) -and (Test-Path -LiteralPath $passwordFile -PathType Leaf)) {
  $localPassword = (Get-Content -LiteralPath $passwordFile -Raw).Trim()
  if (-not [string]::IsNullOrWhiteSpace($localPassword)) {
    $sourceUrl = "postgresql://cfs_local_14_9:$([Uri]::EscapeDataString($localPassword))@127.0.0.1:64549/postgres"
  }
}
if ([string]::IsNullOrWhiteSpace($sourceUrl)) { throw 'REFUSED: DATABASE_URL ist nicht gesetzt und die vorhandene lokale Passwortdatei fehlt.' }
try { $databaseUri = [Uri]$sourceUrl } catch { throw 'REFUSED: DATABASE_URL ist ungültig.' }
if ($databaseUri.Scheme -ne 'postgresql' -or @('127.0.0.1', 'localhost', '::1') -notcontains $databaseUri.Host -or $databaseUri.Port -ne 64549 -or $databaseUri.AbsolutePath -ne '/postgres') {
  throw 'REFUSED: Es wird ausschließlich die lokale Datenbank 127.0.0.1:64549/postgres akzeptiert.'
}

$ffmpegRoot = Join-Path $env:USERPROFILE 'Desktop\CFS_Zockt HUD Studio\resources\video-studio\bin\ffmpeg'
$ffmpegPath = if (Test-Path -LiteralPath (Join-Path $ffmpegRoot 'ffmpeg.exe')) { Join-Path $ffmpegRoot 'ffmpeg.exe' } else { '' }
$ffprobePath = if (Test-Path -LiteralPath (Join-Path $ffmpegRoot 'ffprobe.exe')) { Join-Path $ffmpegRoot 'ffprobe.exe' } else { '' }
$old = @{}
foreach ($name in @('DATABASE_URL', 'CFS_STABILITY_USE_EXISTING_WEBSITE', 'CFS_STABILITY_BASE_URL', 'CFS_STABILITY_DURATION_MS', 'CFS_STABILITY_REPORT_PATH', 'CFS_STABILITY_WEBSITE_PID', 'CFS_FFMPEG_PATH', 'CFS_FFPROBE_PATH')) { $old[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }

try {
  $env:DATABASE_URL = $sourceUrl
  $env:CFS_STABILITY_USE_EXISTING_WEBSITE = 'yes'
  $env:CFS_STABILITY_BASE_URL = $BaseUrl.TrimEnd('/')
  $env:CFS_STABILITY_DURATION_MS = [string]($DurationMinutes * 60 * 1000)
  $resultPath = if ([string]::IsNullOrWhiteSpace($ResultPath)) { Join-Path $env:TEMP ('cfs-zockt-stability-result-' + [guid]::NewGuid().ToString('N') + '.json') } else { [IO.Path]::GetFullPath($ResultPath) }
  $env:CFS_STABILITY_REPORT_PATH = $resultPath
  $env:CFS_FFMPEG_PATH = $ffmpegPath
  $env:CFS_FFPROBE_PATH = $ffprobePath
  $websitePidLine = @(netstat.exe -ano -p tcp 2>$null | Select-String -Pattern ('^\s*TCP\s+127\.0\.0\.1:' + [regex]::Escape([string]$baseUri.Port) + '\s+\S+\s+\S+\s+(\d+)\s*$') | Select-Object -First 1)
  if ($websitePidLine.Count -eq 1) {
    $websitePid = (($websitePidLine[0].ToString().Trim() -split '\s+') | Select-Object -Last 1)
    if ($websitePid -match '^\d+$' -and [int]$websitePid -gt 0) { $env:CFS_STABILITY_WEBSITE_PID = $websitePid }
  }
  $ready = Invoke-RestMethod -Uri (($BaseUrl.TrimEnd('/')) + '/api/ready') -TimeoutSec 5 -ErrorAction Stop
  if ($ready.ok -ne $true -or $ready.checks.database.connected -ne $true) { throw 'REFUSED: Die bereits laufende Website meldet keine verbundene Datenbank.' }
  Write-Output "NORMAL_USER_STABILITY: beobachtet $($BaseUrl.TrimEnd('/')) für $DurationMinutes Minuten; der Website-Prozess wird nicht beendet."
  & node.exe 'scripts/test-local-30m-stability.mjs'
  if ($LASTEXITCODE -ne 0) { throw "STABILITY_FAILED: node.exe beendete den Stabilitätstest mit Exit $LASTEXITCODE." }
  if (-not (Test-Path -LiteralPath $resultPath -PathType Leaf)) { throw 'STABILITY_RESULT_MISSING: Der abschließende Messdatensatz fehlt.' }
  Write-Output 'STABILITY_FINAL_RESULT:'
  Get-Content -LiteralPath $resultPath -Raw
} finally {
  if (-not $KeepResult -and $resultPath -and (Test-Path -LiteralPath $resultPath -PathType Leaf)) { Remove-Item -LiteralPath $resultPath -Force -ErrorAction SilentlyContinue }
  foreach ($name in @('DATABASE_URL', 'CFS_STABILITY_USE_EXISTING_WEBSITE', 'CFS_STABILITY_BASE_URL', 'CFS_STABILITY_DURATION_MS', 'CFS_STABILITY_REPORT_PATH', 'CFS_STABILITY_WEBSITE_PID', 'CFS_FFMPEG_PATH', 'CFS_FFPROBE_PATH')) {
    [Environment]::SetEnvironmentVariable($name, $old[$name], 'Process')
  }
}

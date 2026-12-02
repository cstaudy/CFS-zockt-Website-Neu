[CmdletBinding()]
param(
  [switch]$RunPg18,
  [switch]$StartWebsite,
  [int]$Port = 10001
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot

if ($env:DATABASE_URL -and $env:DATABASE_URL -notmatch '127\.0\.0\.1|localhost') {
  throw 'REFUSED: DATABASE_URL zeigt nicht auf Loopback. Keine externe oder produktive Datenbank verwenden.'
}

Write-Host 'Auftrag 14.16: lokale, nicht-produktive Einrichtung.'
Write-Host 'Keine regulären Migrationen werden durch dieses Skript registriert.'

if ($RunPg18) {
  $oldAcceptance = $env:CFS_PG18_WINDOWS_ACCEPTANCE
  try {
    $env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repoRoot 'scripts/test-pg18-windows.ps1')
    if ($LASTEXITCODE -ne 0) { throw "PG18 acceptance failed with exit code $LASTEXITCODE." }
  } finally { $env:CFS_PG18_WINDOWS_ACCEPTANCE = $oldAcceptance }
}

& npm.cmd run check
if ($LASTEXITCODE -ne 0) { throw "Regression failed with exit code $LASTEXITCODE." }

if ($StartWebsite) {
  $env:PORT = [string]$Port
  if (-not $env:DATABASE_URL) { $env:DATABASE_URL = '' }
  Write-Host "Website startet lokal auf http://127.0.0.1:$Port/ . Mit STRG+C beenden."
  & node.exe scripts/start.js
} else {
  Write-Host 'Regression bestanden. Für den manuellen Lauf: -StartWebsite verwenden.'
}

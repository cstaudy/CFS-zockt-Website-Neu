[CmdletBinding()]
param(
  [switch]$RunPg18,
  [switch]$StartWebsite,
  [int]$Port = 10001
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$central = Join-Path $repoRoot 'scripts\auftrag-14-16-start.ps1'
if (-not (Test-Path -LiteralPath $central -PathType Leaf)) { throw "Zentraler Einrichtungsassistent fehlt: $central" }

$arguments = @()
if ($RunPg18) { $arguments += '-RunPg18' }
if ($StartWebsite) {
  $arguments += '-StartWebsite'
  if ($Port -ne 10001) { $arguments += @('-Port', [string]$Port) }
}
if ($arguments.Count -eq 0) { $arguments += '-SystemCheck' }

Write-Host 'Kompatibilitätsaufruf: Verwende den zentralen lokalen 14.17-Einstieg.'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $central @arguments
exit $LASTEXITCODE

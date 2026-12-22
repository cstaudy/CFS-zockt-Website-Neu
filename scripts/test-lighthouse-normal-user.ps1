[CmdletBinding()]
param(
  [string]$BaseUrl = 'http://127.0.0.1:10001'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot

try { $uri = [Uri]$BaseUrl } catch { throw 'REFUSED: BaseUrl ist keine gueltige URL.' }
if ($uri.Scheme -ne 'http' -or @('127.0.0.1', 'localhost', '::1') -notcontains $uri.Host) {
  throw 'REFUSED: Lighthouse darf nur gegen eine lokale Loopback-URL laufen.'
}

$readiness = $null
try { $readiness = Invoke-RestMethod -Uri (($BaseUrl.TrimEnd('/')) + '/api/ready') -TimeoutSec 5 -ErrorAction Stop } catch { }
if ($null -eq $readiness -or $readiness.ok -ne $true -or $readiness.checks.database.connected -ne $true) {
  Write-Output 'LIGHTHOUSE_BLOCKED: Lokale Website- oder Datenbank-Readiness ist nicht bestaetigt.'
  exit 2
}

$oldBaseUrl = $env:CFS_BROWSER_BASE_URL
try {
  $env:CFS_BROWSER_BASE_URL = $BaseUrl.TrimEnd('/')
  $output = @(& node.exe 'scripts/measure-local-lighthouse.mjs' 2>&1)
  $exitCode = $LASTEXITCODE
} finally {
  $env:CFS_BROWSER_BASE_URL = $oldBaseUrl
}

$output | ForEach-Object { Write-Output $_ }
if ($exitCode -eq 0) { exit 0 }
if ($exitCode -eq 2 -and (($output -join ' ') -match '(?i)Restricted|DevTools|webSocket|Sandbox')) {
  Write-Error 'LIGHTHOUSE_RESTRICTED_TOKEN_BLOCKED: Chromium/Lighthouse konnte im aktuellen Windows-Ausfuehrungskontext nicht ueber den DevTools-WebSocket erreicht werden. Keine Sandbox-/ACL-Umgehung verwendet.'
  exit 2
}
Write-Error ("LIGHTHOUSE_FAILED: node.exe beendete die lokale Messung mit Exit $exitCode.")
exit 1

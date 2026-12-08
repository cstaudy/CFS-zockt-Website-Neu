[CmdletBinding()]
param(
  [string]$SourceDatabaseUrl = $env:DATABASE_URL
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot

if ([string]::IsNullOrWhiteSpace($SourceDatabaseUrl)) {
  $runtimeRoot = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime'
  $passwordFile = Join-Path $runtimeRoot 'initdb-password.txt'
  if (Test-Path -LiteralPath $passwordFile -PathType Leaf) {
    $localPassword = (Get-Content -LiteralPath $passwordFile -Raw).Trim()
    if (-not [string]::IsNullOrWhiteSpace($localPassword)) {
      $escapedPassword = [Uri]::EscapeDataString($localPassword)
      $SourceDatabaseUrl = "postgresql://cfs_local_14_9:$escapedPassword@127.0.0.1:64549/postgres"
    }
  }
}

if ([string]::IsNullOrWhiteSpace($SourceDatabaseUrl)) {
  throw 'REFUSED: DATABASE_URL ist nicht gesetzt. Setze nur eine lokale PostgreSQL-URL fuer den normalen Benutzerkontext.'
}

try { $databaseUri = [Uri]$SourceDatabaseUrl } catch { throw 'REFUSED: DATABASE_URL ist keine gueltige PostgreSQL-URL.' }
if ($databaseUri.Scheme -ne 'postgresql' -or @('127.0.0.1', 'localhost', '::1') -notcontains $databaseUri.Host -or $databaseUri.Port -ne 64549 -or $databaseUri.AbsolutePath -ne '/postgres') {
  throw 'REFUSED: Es wird ausschliesslich 127.0.0.1:64549/postgres als lokale Quelldatenbank akzeptiert.'
}

$names = @('DATABASE_URL', 'WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL', 'CFS_CI_DATABASE_ACCEPTANCE', 'CFS_BROWSER_ACCEPTANCE', 'CFS_BROWSER_ENGINE', 'CFS_BROWSER_TEST_SCRIPT', 'MIGRATION_BASELINE_ON_START', 'SESSION_SECRET')
$old = @{}
foreach ($name in $names) { $old[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }

try {
  $env:DATABASE_URL = $SourceDatabaseUrl
  $env:WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL = $SourceDatabaseUrl
  $env:CFS_CI_DATABASE_ACCEPTANCE = 'yes'
  $env:CFS_BROWSER_ACCEPTANCE = 'yes'
  $env:CFS_BROWSER_ENGINE = 'native'
  $env:CFS_BROWSER_TEST_SCRIPT = 'scripts/test-authenticated-browser.mjs'
  $env:MIGRATION_BASELINE_ON_START = 'no'
  if ([string]::IsNullOrWhiteSpace($env:SESSION_SECRET)) { $env:SESSION_SECRET = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')) }

  Write-Output 'NORMAL_USER_BROWSER_ACCEPTANCE: lokale, isolierte Datenbank wird erstellt und nach dem Test verworfen.'
  & node.exe 'scripts/test-website-studio-existing-pg.mjs'
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) { throw "AUTHENTICATED_BROWSER_FAILED: node.exe beendete den Test mit Exit $exitCode." }
} finally {
  foreach ($name in $names) {
    $value = $old[$name]
    [Environment]::SetEnvironmentVariable($name, $value, 'Process')
  }
}

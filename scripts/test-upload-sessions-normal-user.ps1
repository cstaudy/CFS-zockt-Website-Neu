[CmdletBinding()]
param(
  [string]$HostAddress = '127.0.0.1',
  [int]$Port = 64549
)

$ErrorActionPreference = 'Stop'
$externalKeys = @('DATABASE_URL', 'WEBSITE_STUDIO_LOCAL_SOURCE_DATABASE_URL', 'NEON_DATABASE_URL', 'TIKTOK_REVIEW_DATABASE_URL', 'RENDER')
foreach ($key in $externalKeys) {
  if ([Environment]::GetEnvironmentVariable($key)) { throw "Refusing to run while external/website database configuration '$key' is present." }
}
if ($env:UPLOAD_SESSION_SCHEMA_TEST_DATABASE_URL) { throw 'Refusing to overwrite an existing upload-session test target.' }
if ($HostAddress -notin @('127.0.0.1', 'localhost', '::1')) { throw 'Only loopback PostgreSQL is allowed.' }

$probe = [System.Net.Sockets.TcpClient]::new()
try {
  $connect = $probe.BeginConnect($HostAddress, $Port, $null, $null)
  if (-not $connect.AsyncWaitHandle.WaitOne(1500)) { throw "Local PostgreSQL is not reachable at ${HostAddress}:$Port." }
  $probe.EndConnect($connect)
} finally { $probe.Dispose() }

$dbUser = Read-Host 'Lokaler PostgreSQL-Benutzer mit CREATEDB-Recht'
if ([string]::IsNullOrWhiteSpace($dbUser) -or $dbUser -match '[:/@?#]') { throw 'Invalid local PostgreSQL username.' }
$securePassword = Read-Host 'Lokales PostgreSQL-Passwort (Eingabe verborgen; leer bei Trust-Authentifizierung)' -AsSecureString
$bstr = [IntPtr]::Zero
$plainPassword = ''
$previousSsl = $env:DATABASE_SSL
$exitCode = 1
try {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  $userPart = [Uri]::EscapeDataString($dbUser)
  $passwordPart = if ($plainPassword.Length) { ':' + [Uri]::EscapeDataString($plainPassword) } else { '' }
  $env:UPLOAD_SESSION_SCHEMA_TEST_DATABASE_URL = "postgresql://${userPart}${passwordPart}@${HostAddress}:${Port}/postgres"
  $env:DATABASE_SSL = 'false'
  Push-Location -LiteralPath (Join-Path $PSScriptRoot '..')
  try {
    & npm.cmd run test:upload-sessions
    $exitCode = $LASTEXITCODE
  } finally { Pop-Location }
} finally {
  Remove-Item Env:UPLOAD_SESSION_SCHEMA_TEST_DATABASE_URL -ErrorAction SilentlyContinue
  if ($null -eq $previousSsl) { Remove-Item Env:DATABASE_SSL -ErrorAction SilentlyContinue } else { $env:DATABASE_SSL = $previousSsl }
  $plainPassword = $null
  if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  $securePassword.Dispose()
}
if ($exitCode -ne 0) { throw "Isolated upload-session/object-lifecycle test failed with exit code $exitCode. Review the sanitized Node error; the harness verifies that each owned temporary database was removed." }
Write-Host 'Isolated upload-session and crash-safe object-lifecycle tests passed. Temporary PostgreSQL databases were removed and verified; the existing local PostgreSQL cluster was left running.'

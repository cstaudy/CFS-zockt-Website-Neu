[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$HostName,

  [Parameter(Mandatory = $true)]
  [ValidateRange(1, 65535)]
  [int]$Port,

  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$DatabaseName,

  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$UserName,

  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$OutputDirectory,

  [Parameter(Mandatory = $true)]
  [ValidateSet('cfs-zockt-db')]
  [string]$ConfirmTarget
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$outputRoot = [IO.Path]::GetFullPath($OutputDirectory)
$repoPrefix = $repoRoot.TrimEnd('\') + '\'
$dumpCommand = Get-Command 'pg_dump.exe' -ErrorAction SilentlyContinue
$restoreCommand = Get-Command 'pg_restore.exe' -ErrorAction SilentlyContinue
$readyCommand = Get-Command 'pg_isready.exe' -ErrorAction SilentlyContinue
$pgDump = if ($dumpCommand) { $dumpCommand.Source } else { 'C:\Program Files\PostgreSQL\18\bin\pg_dump.exe' }
$pgRestore = if ($restoreCommand) { $restoreCommand.Source } else { 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe' }
$pgIsReady = if ($readyCommand) { $readyCommand.Source } else { 'C:\Program Files\PostgreSQL\18\bin\pg_isready.exe' }

function Invoke-PgTool([string]$Path, [string[]]$Arguments) {
  $captured = @(& $Path @Arguments 2>&1)
  $script:lastNativeOutput = @($captured | ForEach-Object { [string]$_ } | Select-Object -Last 12)
  if ($LASTEXITCODE -ne 0) { throw 'POSTGRES_TOOL_FAILED' }
}

function Assert-SafeTarget {
  if (-not (Test-Path -LiteralPath $pgDump -PathType Leaf)) { throw 'PG_DUMP_NOT_FOUND' }
  if (-not (Test-Path -LiteralPath $pgRestore -PathType Leaf)) { throw 'PG_RESTORE_NOT_FOUND' }
  if (-not (Test-Path -LiteralPath $pgIsReady -PathType Leaf)) { throw 'PG_ISREADY_NOT_FOUND' }
  if ($HostName -notmatch '(?i)\.render\.com$') { throw 'REFUSED_HOST_NOT_RENDER' }
  if ($outputRoot -eq $repoRoot -or $outputRoot.StartsWith($repoPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'REFUSED_OUTPUT_INSIDE_REPOSITORY'
  }
  if ($DatabaseName.IndexOf([char]13) -ge 0 -or $DatabaseName.IndexOf([char]10) -ge 0 -or
      $UserName.IndexOf([char]13) -ge 0 -or $UserName.IndexOf([char]10) -ge 0 -or
      $HostName.IndexOf([char]13) -ge 0 -or $HostName.IndexOf([char]10) -ge 0) {
    throw 'REFUSED_INVALID_TARGET_TEXT'
  }
}

$oldPassword = $env:PGPASSWORD
$plainPassword = $null
$dumpPath = $null
$reportPath = $null
$phase = 'INITIALIZATION'
$lastNativeOutput = @()

try {
  Assert-SafeTarget
  New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $dumpPath = Join-Path $outputRoot ('cfs-zockt-db-' + $stamp + '.pgdump')
  $reportPath = Join-Path $outputRoot ('cfs-zockt-db-' + $stamp + '.json')

  $phase = 'SOURCE_READINESS'
  Invoke-PgTool $pgIsReady @('-h', $HostName, '-p', "$Port", '-d', $DatabaseName)

  $securePassword = Read-Host 'Render-PostgreSQL-Passwort (wird nicht ausgegeben)' -AsSecureString
  $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  try {
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  if ([string]::IsNullOrEmpty($plainPassword)) { throw 'REFUSED_EMPTY_PASSWORD' }
  $env:PGPASSWORD = $plainPassword

  $phase = 'BACKUP_DUMP'
  Invoke-PgTool $pgDump @('-h', $HostName, '-p', "$Port", '-U', $UserName, '-d', $DatabaseName, '-Fc', '--no-owner', '--no-acl', '-f', $dumpPath)
  $dumpInfo = Get-Item -LiteralPath $dumpPath -PathType Leaf
  if ($dumpInfo.Length -le 1024) { throw 'BACKUP_TOO_SMALL' }

  $phase = 'BACKUP_VERIFY'
  Invoke-PgTool $pgRestore @('--list', $dumpPath)
  $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $dumpPath).Hash
  $report = [ordered]@{
    status = 'PASS'
    generated_at = (Get-Date).ToUniversalTime().ToString('o')
    target = [ordered]@{ label = $ConfirmTarget; host = $HostName; port = $Port; database = $DatabaseName; user = $UserName }
    backup = [ordered]@{ path = $dumpPath; bytes = $dumpInfo.Length; sha256 = $hash; format = 'PostgreSQL custom'; owner_acl = 'excluded'; verified_with = 'pg_restore --list' }
    media = [ordered]@{ status = 'NOT_INCLUDED'; note = 'Render-Medien werden nicht automatisch aus der Datenbank exportiert; der autorisierte Medienpfad muss separat bestaetigt werden.' }
    safety = [ordered]@{ read_only_tool = $true; schema_changes = $false; migrations_applied = $false; secrets_written_to_report = $false }
  }
  Set-Content -LiteralPath $reportPath -Value ($report | ConvertTo-Json -Depth 6) -Encoding UTF8
  Write-Output 'Render-PostgreSQL-Backup: PASS'
  Write-Output "Dump: $dumpPath"
  Write-Output "Report: $reportPath"
  Write-Output "SHA-256: $hash"
}
catch {
  $message = [string]$_.Exception.Message
  $nativeMessage = ($lastNativeOutput -join ' ')
  $class = switch -Regex ("$message $nativeMessage") {
    'REFUSED_HOST_NOT_RENDER' { 'TARGET_HOST_REFUSED'; break }
    'REFUSED_OUTPUT_INSIDE_REPOSITORY' { 'OUTPUT_PATH_REFUSED'; break }
    'REFUSED_INVALID_TARGET_TEXT|REFUSED_EMPTY_PASSWORD' { 'INPUT_REFUSED'; break }
    'PG_(DUMP|RESTORE|ISREADY)_NOT_FOUND' { 'LOCAL_TOOL_MISSING'; break }
    'password authentication failed|no password supplied|authentication failed|role .* does not exist' { 'AUTHENTICATION_FAILED'; break }
    'could not translate host name|connection refused|timeout expired|no route to host|server closed the connection' { 'SOURCE_UNREACHABLE_OR_REJECTING'; break }
    default { switch ($phase) {
    'SOURCE_READINESS' { 'SOURCE_UNREACHABLE_OR_REJECTING' }
    'BACKUP_DUMP' { 'BACKUP_DUMP_FAILED' }
    'BACKUP_VERIFY' { 'BACKUP_VERIFY_FAILED' }
    default { 'PRECHECK_FAILED' }
    } }
  }
  Write-Error ("RENDER_BACKUP_$class")
  exit 2
}
finally {
  if ($null -eq $oldPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue } else { $env:PGPASSWORD = $oldPassword }
  $plainPassword = $null
  $lastNativeOutput = @()
}

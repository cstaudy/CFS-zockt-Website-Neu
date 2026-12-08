[CmdletBinding()]
param(
  [switch]$KeepArtifacts,
  [string]$UploadRoot = ''
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$runtimeRoot = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime'
$statePath = Join-Path $runtimeRoot 'runtime-state.json'
$passwordPath = Join-Path $runtimeRoot 'initdb-password.txt'
$expectedDataDir = Join-Path $runtimeRoot 'data'
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
$pgIsReady = Join-Path $pgBin 'pg_isready.exe'
$pgDump = Join-Path $pgBin 'pg_dump.exe'
$pgRestore = Join-Path $pgBin 'pg_restore.exe'
$pgCtl = Join-Path $pgBin 'pg_ctl.exe'
$initDb = Join-Path $pgBin 'initdb.exe'
$sourcePort = 64549
$sourceDatabase = 'postgres'
$sourceUser = 'cfs_local_14_9'
$configuredUploadRoot = if (-not [string]::IsNullOrWhiteSpace($UploadRoot)) { $UploadRoot } elseif (-not [string]::IsNullOrWhiteSpace($env:ASSET_UPLOAD_ROOT)) { $env:ASSET_UPLOAD_ROOT } else { Join-Path $repoRoot 'assets\uploads' }
if (-not [IO.Path]::IsPathRooted($configuredUploadRoot)) { throw 'REFUSED: UploadRoot muss ein absoluter Pfad sein.' }
$uploadRoot = [IO.Path]::GetFullPath($configuredUploadRoot)
$reportPath = Join-Path $repoRoot 'docs\operations\AUFTRAG_14_17_LOKALES_BACKUP_RESTORE_20261202.json'
$artifactRoot = Join-Path $env:TEMP ('cfs-zockt-local-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$testRoot = Join-Path $env:TEMP ('cfs-zockt-local-restore-' + [guid]::NewGuid().ToString('N'))
$archivePath = Join-Path $artifactRoot 'local-target.pgdump'
$mediaArchivePath = Join-Path $artifactRoot 'assets-uploads.zip'
$restoreDataDir = Join-Path $testRoot 'data'
$restoreLog = Join-Path $testRoot 'postgres.log'
$restorePgCtlStdout = Join-Path $testRoot 'pg_ctl-start.stdout.log'
$restorePgCtlStderr = Join-Path $testRoot 'pg_ctl-start.stderr.log'
$restorePasswordPath = Join-Path $testRoot 'restore-password.txt'
$restoreMediaRoot = Join-Path $testRoot 'uploads-restored'
$restoreUser = 'cfs_local_restore'
$restoreDatabase = 'postgres'
$restorePortProbe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$restorePortProbe.Start()
$restorePort = $restorePortProbe.LocalEndpoint.Port
$restorePortProbe.Stop()
$restoreStarted = $false
$oldPassword = $env:PGPASSWORD
$phase = 'INITIALIZATION'

function Invoke-Native([string]$path, [string[]]$arguments) {
  $output = @(& $path @arguments 2>&1)
  if ($LASTEXITCODE -ne 0) {
    $details = (($output | ForEach-Object { [string]$_ }) -join ' ').Trim()
    if ([string]::IsNullOrWhiteSpace($details)) { $details = 'Keine native Fehlermeldung ausgegeben.' }
    throw "NATIVE_TOOL_FAILED:$([IO.Path]::GetFileName($path)):EXIT=${LASTEXITCODE}:$details"
  }
  return $output
}

function Invoke-Psql([string]$hostName, [int]$port, [string]$userName, [string]$databaseName, [string]$sql) {
  $output = @(& (Join-Path $pgBin 'psql.exe') -h $hostName -p $port -U $userName -d $databaseName -v ON_ERROR_STOP=1 -At -c $sql 2>&1)
  if ($LASTEXITCODE -ne 0) {
    $details = (($output | ForEach-Object { [string]$_ }) -join ' ').Trim()
    if ([string]::IsNullOrWhiteSpace($details)) { $details = 'Keine native Fehlermeldung ausgegeben.' }
    throw "SOURCE_QUERY_FAILED:Read-only PostgreSQL-Prüfung fehlgeschlagen für Port ${port}:$details"
  }
  return ($output -join "`n").Trim()
}

function Get-PostgresFailureClass([string]$message, [string]$currentPhase) {
  $isRestore = $currentPhase -like 'RESTORE_*'
  if ($message -match '(?i)(28P01|password authentication failed|no password supplied|authentication failed)') {
    return $(if ($isRestore) { 'RESTORE_AUTHENTICATION' } else { 'SOURCE_AUTHENTICATION' })
  }
  if ($message -match '(?i)(3D000|database [^ ]+ does not exist|unknown database)') {
    return $(if ($isRestore) { 'RESTORE_DATABASE_MISSING' } else { 'SOURCE_DATABASE_MISSING' })
  }
  return $null
}

function Get-MediaFingerprint([string]$root) {
  if (-not (Test-Path -LiteralPath $root -PathType Container)) {
    return [ordered]@{ status = 'EMPTY'; file_count = 0; bytes = 0; digest = $null }
  }
  $rows = @()
  $files = @(Get-ChildItem -LiteralPath $root -File -Recurse)
  foreach ($file in ($files | Sort-Object FullName)) {
    $relative = $file.FullName.Substring($root.Length).TrimStart('\')
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file.FullName).Hash
    $rows += "$relative|$($file.Length)|$hash"
  }
  $payload = [Text.Encoding]::UTF8.GetBytes(($rows -join "`n"))
  $digest = ([BitConverter]::ToString(([Security.Cryptography.SHA256]::Create()).ComputeHash($payload))).Replace('-', '')
  return [ordered]@{ status = if ($files.Count) { 'PRESENT' } else { 'EMPTY' }; file_count = $files.Count; bytes = [int64](($files | Measure-Object Length -Sum).Sum); digest = $digest }
}

function Assert-LocalTarget {
  if (-not (Test-Path -LiteralPath $statePath -PathType Leaf)) { throw 'Lokaler runtime-state.json fehlt.' }
  if (-not (Test-Path -LiteralPath $passwordPath -PathType Leaf)) { throw 'Lokale DPAPI-/Passwortdatei fehlt.' }
  $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
  if ([IO.Path]::GetFullPath([string]$state.data_dir) -ne [IO.Path]::GetFullPath($expectedDataDir)) { throw 'REFUSED: runtime-state.json zeigt auf ein anderes Datenverzeichnis.' }
  if ([int]$state.postgres_port -ne $sourcePort) { throw 'REFUSED: runtime-state.json zeigt auf einen anderen PostgreSQL-Port.' }
  foreach ($binary in @($pgIsReady, $pgDump, $pgRestore, $pgCtl, $initDb)) {
    if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) { throw "PostgreSQL-18-Binary fehlt: $binary" }
  }
}

try {
  $phase = 'SOURCE_VALIDATION'
  Assert-LocalTarget
  $env:PGPASSWORD = (Get-Content -LiteralPath $passwordPath -Raw).Trim()
  $probeOutput = @(& $pgIsReady -h 127.0.0.1 -p $sourcePort -U $sourceUser -d $sourceDatabase 2>&1)
  $probeExitCode = $LASTEXITCODE
  if ($probeExitCode -ne 0) {
    if ($probeExitCode -eq 1) { throw 'SOURCE_DATABASE_REJECTING: PostgreSQL antwortet, nimmt aber noch keine Verbindungen an (pg_isready Exit 1).' }
    if ($probeExitCode -eq 2) { throw "SOURCE_DATABASE_UNREACHABLE: Keine Antwort von 127.0.0.1:$sourcePort/$sourceDatabase (pg_isready Exit 2)." }
    throw "SOURCE_DATABASE_PROBE_FAILED: pg_isready Exit $probeExitCode."
  }

  $phase = 'SOURCE_QUERY'
  $sourceVersion = Invoke-Psql '127.0.0.1' $sourcePort $sourceUser $sourceDatabase "select current_setting('server_version')"
  $sourceIdentity = Invoke-Psql '127.0.0.1' $sourcePort $sourceUser $sourceDatabase "select current_database() || '|' || current_user"
  if ($sourceVersion -notmatch '^18\.') { throw "Unerwartete lokale PostgreSQL-Version: $sourceVersion" }
  if ($sourceIdentity -ne 'postgres|cfs_local_14_9') { throw 'Lokale Zielidentität stimmt nicht mit 127.0.0.1:64549/postgres überein.' }
  $ledgerCount = [int](Invoke-Psql '127.0.0.1' $sourcePort $sourceUser $sourceDatabase "select count(*) from public.schema_migrations")
  $schemaDigest = Invoke-Psql '127.0.0.1' $sourcePort $sourceUser $sourceDatabase "select md5(coalesce(string_agg(table_name || ':' || column_name || ':' || data_type, ',' order by table_name, ordinal_position),'')) from information_schema.columns where table_schema='public'"

  New-Item -ItemType Directory -Path $artifactRoot -Force | Out-Null
  $phase = 'BACKUP_DUMP'
  Invoke-Native $pgDump @('-h','127.0.0.1','-p',"$sourcePort",'-U',$sourceUser,'-d',$sourceDatabase,'-Fc','--no-owner','--no-acl','-f',$archivePath) | Out-Null
  $archiveInfo = Get-Item -LiteralPath $archivePath
  if ($archiveInfo.Length -le 1024) { throw 'Lokales Backup ist unerwartet klein.' }
  $archiveHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $archivePath).Hash
  $phase = 'BACKUP_VERIFY'
  Invoke-Native $pgRestore @('--list',$archivePath) | Out-Null

  $media = Get-MediaFingerprint $uploadRoot
  if ($media.status -eq 'PRESENT') {
    Compress-Archive -Path (Join-Path $uploadRoot '*') -DestinationPath $mediaArchivePath -CompressionLevel Optimal -Force
  }

  $phase = 'RESTORE_INITDB'
  New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
  $restorePassword = 'CfsLocalRestore_' + [guid]::NewGuid().ToString('N')
  Set-Content -LiteralPath $restorePasswordPath -Value $restorePassword -NoNewline -Encoding ASCII
  Invoke-Native $initDb @('-D',$restoreDataDir,'-U',$restoreUser,"--pwfile=$restorePasswordPath",'--auth-host=scram-sha-256','--auth-local=scram-sha-256','--encoding=UTF8','--no-locale') | Out-Null
  $phase = 'RESTORE_START'
  $restorePgCtlArguments = "-D `"$restoreDataDir`" -o `"-h 127.0.0.1 -p $restorePort`" -l `"$restoreLog`" -w start"
  $restorePgCtl = Start-Process -FilePath $pgCtl -ArgumentList $restorePgCtlArguments -WorkingDirectory $testRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $restorePgCtlStdout -RedirectStandardError $restorePgCtlStderr
  $restoreReady = $false
  for ($attempt = 0; $attempt -lt 120; $attempt++) {
    & $pgIsReady -h 127.0.0.1 -p $restorePort -U $restoreUser -d $restoreDatabase 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $restoreReady = $true; break }
    $restorePgCtl.Refresh()
    if ($restorePgCtl.HasExited) { break }
    Start-Sleep -Milliseconds 250
  }
  if (-not $restoreReady) {
    $startDetails = @()
    if (Test-Path -LiteralPath $restorePgCtlStdout -PathType Leaf) { $startDetails += @(Get-Content -LiteralPath $restorePgCtlStdout -ErrorAction SilentlyContinue) }
    if (Test-Path -LiteralPath $restorePgCtlStderr -PathType Leaf) { $startDetails += @(Get-Content -LiteralPath $restorePgCtlStderr -ErrorAction SilentlyContinue) }
    throw "RESTORE_START_FAILED: Isolierter Restore wurde auf Port $restorePort nicht bereit; $($startDetails -join ' ')"
  }
  $restoreStarted = $true
  $env:PGPASSWORD = $restorePassword
  $phase = 'RESTORE_IMPORT'
  Invoke-Native $pgRestore @('-h','127.0.0.1','-p',"$restorePort",'-U',$restoreUser,'-d',$restoreDatabase,'--no-owner','--no-acl','--exit-on-error',$archivePath) | Out-Null
  $phase = 'RESTORE_VERIFY'
  $restoreLedgerCount = [int](Invoke-Psql '127.0.0.1' $restorePort $restoreUser $restoreDatabase "select count(*) from public.schema_migrations")
  $restoreSchemaDigest = Invoke-Psql '127.0.0.1' $restorePort $restoreUser $restoreDatabase "select md5(coalesce(string_agg(table_name || ':' || column_name || ':' || data_type, ',' order by table_name, ordinal_position),'')) from information_schema.columns where table_schema='public'"
  if ($restoreLedgerCount -ne $ledgerCount) { throw 'Restore-Ledgerstand weicht von der lokalen Quelle ab.' }
  if ($restoreSchemaDigest -ne $schemaDigest) { throw 'Restore-Schemafingerprint weicht von der lokalen Quelle ab.' }

  $restoredMedia = [ordered]@{ status = $media.status; file_count = 0; bytes = 0; digest = $null; verified = $false }
  if ($media.status -eq 'PRESENT') {
    if (-not (Test-Path -LiteralPath $mediaArchivePath -PathType Leaf)) { throw 'RESTORE_MEDIA_ARCHIVE_MISSING: Medienarchiv fehlt trotz vorhandener Quellmedien.' }
    New-Item -ItemType Directory -Path $restoreMediaRoot -Force | Out-Null
    Expand-Archive -LiteralPath $mediaArchivePath -DestinationPath $restoreMediaRoot -Force
    $restoredInventory = Get-MediaFingerprint $restoreMediaRoot
    if ($restoredInventory.file_count -ne $media.file_count -or
        $restoredInventory.bytes -ne $media.bytes -or
        $restoredInventory.digest -ne $media.digest) {
      throw 'RESTORE_MEDIA_VERIFY_FAILED: Das isolierte Medieninventar weicht von der Quelle ab.'
    }
    $restoredMedia = [ordered]@{ status = $restoredInventory.status; file_count = $restoredInventory.file_count; bytes = $restoredInventory.bytes; digest = $restoredInventory.digest; verified = $true }
  } else {
    $restoredMedia.verified = $true
  }

  $report = [ordered]@{
    status = 'PASS'
    generated_at = (Get-Date).ToUniversalTime().ToString('o')
    source_unchanged = $true
    source = [ordered]@{ host = '127.0.0.1'; port = $sourcePort; database = $sourceDatabase; user = $sourceUser; server_version = $sourceVersion; ledger_count = $ledgerCount; schema_digest = $schemaDigest }
    backup = [ordered]@{ path = '<local-temp>/local-target.pgdump'; bytes = $archiveInfo.Length; sha256 = $archiveHash; format = 'PostgreSQL custom'; owner_acl = 'excluded' }
    media = [ordered]@{ source_root = '<configured-upload-root>'; inventory = $media; archive = if ($media.status -eq 'PRESENT') { '<local-temp>/assets-uploads.zip' } else { $null } }
    media_restore = $restoredMedia
    restore = [ordered]@{ host = '127.0.0.1'; port = $restorePort; database = $restoreDatabase; ledger_count = $restoreLedgerCount; schema_digest = $restoreSchemaDigest; isolated_cluster = $true; source_unchanged = $true; media_verified = $restoredMedia.verified }
    note = 'Keine Migration, Ledgeränderung oder Anwendung von 037-039. Backup und Restore wurden nur lokal und isoliert geprüft.'
  }
  New-Item -ItemType Directory -Path (Split-Path -Parent $reportPath) -Force | Out-Null
  Set-Content -LiteralPath $reportPath -Value ($report | ConvertTo-Json -Depth 6) -Encoding UTF8
  Write-Output "Lokales Backup/Restore: PASS; Quelle 127.0.0.1:$sourcePort/$sourceDatabase; Ledger $ledgerCount; Restore isoliert auf Port $restorePort."
  Write-Output "Backup-Artefakt: $archivePath"
  if ($media.status -eq 'EMPTY') { Write-Output 'Medienablage: EMPTY; assets/uploads enthält aktuell keine Dateien.' } else { Write-Output "Medienarchiv: $mediaArchivePath" }
  if (-not $KeepArtifacts) { Write-Output 'Hinweis: -KeepArtifacts nicht gesetzt; Backup-Artefakte werden nach dem Lauf entfernt.' }
}
catch {
  $existingArchive = Test-Path -LiteralPath $archivePath -PathType Leaf
  $message = [string]$_.Exception.Message
  $failureClass = switch ($phase) {
    'SOURCE_VALIDATION' {
      switch -Regex ($message) {
        'SOURCE_DATABASE_UNREACHABLE' { 'SOURCE_DATABASE_UNREACHABLE'; break }
        'SOURCE_DATABASE_REJECTING' { 'SOURCE_DATABASE_REJECTING'; break }
        'SOURCE_DATABASE_PROBE_FAILED' { 'SOURCE_DATABASE_PROBE_FAILED'; break }
        default {
          $classified = Get-PostgresFailureClass $message $phase
          if ($classified) { $classified } else { 'SOURCE_VALIDATION_FAILED' }
        }
      }
      break
    }
    'SOURCE_QUERY' {
      $classified = Get-PostgresFailureClass $message $phase
      if ($classified) { $classified } else { 'SOURCE_QUERY_FAILED' }
      break
    }
    'BACKUP_DUMP' {
      $classified = Get-PostgresFailureClass $message $phase
      if ($classified) { $classified } else { 'BACKUP_DUMP_FAILED' }
      break
    }
    'BACKUP_VERIFY' { 'BACKUP_VERIFY_FAILED'; break }
    'RESTORE_INITDB' {
      if ($message -match '(?i)restricted token|error code 87') { 'RESTORE_INITDB_RESTRICTED_TOKEN' }
      else { 'RESTORE_INITDB_FAILED' }
      break
    }
    'RESTORE_START' { 'RESTORE_START_FAILED'; break }
    'RESTORE_IMPORT' {
      $classified = Get-PostgresFailureClass $message $phase
      if ($classified) { $classified } else { 'RESTORE_IMPORT_FAILED' }
      break
    }
    'RESTORE_VERIFY' {
      $classified = Get-PostgresFailureClass $message $phase
      if ($classified) { $classified } else { 'RESTORE_VERIFY_FAILED' }
      break
    }
    default {
      switch -Regex ($message) {
        'SOURCE_DATABASE_UNREACHABLE' { 'SOURCE_DATABASE_UNREACHABLE'; break }
        'SOURCE_DATABASE_REJECTING' { 'SOURCE_DATABASE_REJECTING'; break }
        'SOURCE_DATABASE_PROBE_FAILED' { 'SOURCE_DATABASE_PROBE_FAILED'; break }
        default {
          $classified = Get-PostgresFailureClass $message $phase
          if ($classified) { $classified } else { 'UNCLASSIFIED' }
        }
      }
    }
  }
  $blockedReport = [ordered]@{
    status = if ($failureClass -like 'SOURCE_*') { 'SOURCE_UNAVAILABLE' } else { 'BLOCKED' }
    generated_at = (Get-Date).ToUniversalTime().ToString('o')
    source_unchanged = $true
    source = [ordered]@{ host = '127.0.0.1'; port = $sourcePort; database = $sourceDatabase; user = $sourceUser; server_version = $sourceVersion; ledger_count = $ledgerCount; schema_digest = $schemaDigest }
    backup = if ($existingArchive) { [ordered]@{ path = '<local-temp>/local-target.pgdump'; bytes = (Get-Item -LiteralPath $archivePath).Length; sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $archivePath).Hash; format = 'PostgreSQL custom'; owner_acl = 'excluded' } } else { $null }
    media = if ($null -ne $media) { [ordered]@{ source_root = '<configured-upload-root>'; inventory = $media; archive = if ($media.status -eq 'PRESENT' -and (Test-Path -LiteralPath $mediaArchivePath -PathType Leaf)) { '<local-temp>/assets-uploads.zip' } else { $null } } } else { $null }
    restore = [ordered]@{ isolated_cluster = $true; status = if ($failureClass -like 'SOURCE_*') { 'NOT_STARTED' } else { 'BLOCKED' }; source_unchanged = $true }
    phase = $phase
    failure_class = $failureClass
    reason = switch ($failureClass) {
      'SOURCE_DATABASE_UNREACHABLE' { 'Die laufende Quelldatenbank war vor dem Backup nicht erreichbar; es wurde kein Backup und kein Restore gestartet.'; break }
      'SOURCE_DATABASE_MISSING' { 'Die erwartete Quelldatenbank wurde nicht gefunden; es wurde kein Backup und kein Restore gestartet.'; break }
      'SOURCE_AUTHENTICATION' { 'Die Authentifizierung zur Quelldatenbank ist fehlgeschlagen; es wurde kein gültiges Backup als erfolgreich bestätigt.'; break }
      'RESTORE_INITDB_RESTRICTED_TOKEN' { 'Windows-Restricted-Token blockiert initdb in dieser Ausführungsumgebung; Quelle und Backup bleiben unangetastet.'; break }
      'RESTORE_AUTHENTICATION' { 'Die Authentifizierung zum isolierten Restore ist fehlgeschlagen; die laufende Quelle bleibt unangetastet.'; break }
      'RESTORE_DATABASE_MISSING' { 'Die isolierte Restore-Datenbank wurde nicht gefunden; die laufende Quelle bleibt unangetastet.'; break }
      default { 'Der Fehler trat nach der Quellprüfung im Backup-/Restore-Ablauf auf; keine Sandbox- oder ACL-Umgehung wurde ausgeführt.' }
    }
    technical_error = $message.Substring(0, [Math]::Min(240, $message.Length))
  }
  New-Item -ItemType Directory -Path (Split-Path -Parent $reportPath) -Force | Out-Null
  Set-Content -LiteralPath $reportPath -Value ($blockedReport | ConvertTo-Json -Depth 6) -Encoding UTF8
  if ($failureClass -like 'SOURCE_*') { Write-Output "Lokales Backup/Restore: SOURCE_UNAVAILABLE vor Backup; es wurde kein Backup-/Restore-Schritt gestartet." }
  else { Write-Output 'Lokales Backup/Restore: BLOCKED nach Quellprüfung; das Backup selbst wurde erstellt, sofern ein Backup-Artefakt genannt wird.' }
  Write-Output "Nachweis: $reportPath"
  exit 2
}
finally {
  $env:PGPASSWORD = $oldPassword
  if ($restoreStarted) { & $pgCtl -D $restoreDataDir -w stop -m fast 2>$null | Out-Null }
  if (Test-Path -LiteralPath $testRoot -PathType Container) { Remove-Item -LiteralPath $testRoot -Recurse -Force -ErrorAction SilentlyContinue }
  if (-not $KeepArtifacts -and (Test-Path -LiteralPath $artifactRoot -PathType Container)) { Remove-Item -LiteralPath $artifactRoot -Recurse -Force -ErrorAction SilentlyContinue }
}

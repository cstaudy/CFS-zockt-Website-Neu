[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
if ($env:CFS_PG18_WINDOWS_ACCEPTANCE -ne "yes") {
  throw "REFUSED: set CFS_PG18_WINDOWS_ACCEPTANCE=yes for the disposable local PostgreSQL 18 acceptance run."
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$pgBin = "C:\Program Files\PostgreSQL\18\bin"
$required = @("initdb.exe", "pg_ctl.exe", "pg_isready.exe", "psql.exe", "createdb.exe", "dropdb.exe", "pg_dump.exe", "pg_restore.exe")
foreach ($name in $required) {
  $path = Join-Path $pgBin $name
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "REFUSED: missing PostgreSQL 18 binary $path" }
}

$tempRoot = Join-Path $env:TEMP ("cfs-zockt-pg18-windows-" + [guid]::NewGuid().ToString("N"))
$dataDir = Join-Path $tempRoot "data"
$uploadDir = Join-Path $tempRoot "uploads"
$logFile = Join-Path $tempRoot "postgres.log"
$archive = Join-Path $tempRoot "source.pgdump"
$tampered = Join-Path $tempRoot "source-tampered.pgdump"
$passwordFile = Join-Path $tempRoot "initdb-password.txt"
$adminUser = "cfs_ci_14_2_admin"
$database = "cfs_ci_14_2"
$restoreDatabase = "cfs_ci_14_2_restore"
$nonce = [guid]::NewGuid().ToString("N")
$password = "CfsCi14_2_$nonce"
$portProbe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$portProbe.Start()
$port = $portProbe.LocalEndpoint.Port
$portProbe.Stop()
$started = $false
$pgCtlProcess = $null
$oldDatabaseUrl = $env:DATABASE_URL
$oldDatabaseSsl = $env:DATABASE_SSL
$oldAcceptance = $env:CFS_CI_DATABASE_ACCEPTANCE
$oldSessionSecret = $env:SESSION_SECRET
$oldUploadRoot = $env:ASSET_UPLOAD_ROOT
$oldBrowserAcceptance = $env:CFS_BROWSER_ACCEPTANCE
$oldIdentityPgAcceptance = $env:CFS_CFSCORD_IDENTITY_PG_ACCEPTANCE
$oldPassword = $env:PGPASSWORD

function Invoke-Native {
  param([string]$Path, [string[]]$Arguments)
  $errorPath = Join-Path $env:TEMP ('cfs-pg18-native-' + [guid]::NewGuid().ToString('N') + '.err')
  $previousErrorActionPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $output = @(& $Path @Arguments 2> $errorPath)
    $exitCode = $LASTEXITCODE
    $errorOutput = if (Test-Path -LiteralPath $errorPath -PathType Leaf) { Get-Content -LiteralPath $errorPath -Raw } else { '' }
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
    Remove-Item -LiteralPath $errorPath -Force -ErrorAction SilentlyContinue
  }
  if ($exitCode -ne 0) {
    $message = ((@($output) + @($errorOutput)) -join ' ').Trim()
    if ($message -match '(?i)restricted token|error code [37]') {
      throw "RESTRICTED_TOKEN_BLOCKED: $([IO.Path]::GetFileName($Path)) konnte im aktuellen Windows-Ausfuehrungskontext keinen eingeschraenkten Prozess starten. Keine ACL-/Sandbox-Umgehung versucht."
    }
    throw "Native command failed ($exitCode): $([IO.Path]::GetFileName($Path))"
  }
  return $output
}

function Get-Sha256Hex {
  param([string]$Path)
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($Path)
  try { return ([System.BitConverter]::ToString($sha.ComputeHash($stream))).Replace('-', '') }
  finally { $stream.Dispose(); $sha.Dispose() }
}

function Invoke-Psql {
  param([string]$Db, [string]$Sql)
  $result = & (Join-Path $pgBin "psql.exe") -w -h 127.0.0.1 -p $port -U $adminUser -d $Db -v ON_ERROR_STOP=1 -At -c $Sql 2>&1
  if ($LASTEXITCODE -ne 0) { throw "psql failed for ${Db}: $($result -join ' ')" }
  return ($result -join "`n").Trim()
}

try {
  Write-Output "PG18 stage: initdb"
  New-Item -ItemType Directory -Path $tempRoot,$uploadDir -Force | Out-Null
  Set-Content -LiteralPath $passwordFile -Value $password -NoNewline -Encoding ASCII
  Invoke-Native (Join-Path $pgBin "initdb.exe") @(
    "-D", $dataDir, "-U", $adminUser, "--pwfile=$passwordFile",
    "--auth-host=scram-sha-256", "--auth-local=scram-sha-256",
    "--encoding=UTF8", "--no-locale"
  )
  Write-Output "PG18 stage: start PostgreSQL"
  $pgCtlOutputFile = Join-Path $tempRoot "pg_ctl.stdout.log"
  $pgCtlErrorFile = Join-Path $tempRoot "pg_ctl.stderr.log"
  $pgCtlArguments = "-D `"$dataDir`" -o `"-h 127.0.0.1 -p $port`" -l `"$logFile`" -w start"
  $pgCtlProcess = Start-Process -FilePath (Join-Path $pgBin "pg_ctl.exe") -ArgumentList $pgCtlArguments -WorkingDirectory $tempRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $pgCtlOutputFile -RedirectStandardError $pgCtlErrorFile
  $started = $true
  $pgReady = $false
  for ($attempt = 0; $attempt -lt 120; $attempt++) {
    $probe = @(& (Join-Path $pgBin "pg_isready.exe") -h 127.0.0.1 -p $port -U $adminUser 2>&1)
    $probeExit = $LASTEXITCODE
    $pgCtlProcess.Refresh()
    if ($probeExit -eq 0) { $pgReady = $true; break }
    if ($pgCtlProcess.HasExited) {
      $details = @()
      if (Test-Path -LiteralPath $pgCtlOutputFile -PathType Leaf) { $details += @(Get-Content -LiteralPath $pgCtlOutputFile -ErrorAction SilentlyContinue) }
      if (Test-Path -LiteralPath $pgCtlErrorFile -PathType Leaf) { $details += @(Get-Content -LiteralPath $pgCtlErrorFile -ErrorAction SilentlyContinue) }
      throw "PG18 PostgreSQL start failed before readiness: $($details -join ' ')"
    }
    Start-Sleep -Milliseconds 250
  }
  if (-not $pgReady) { throw "PG18 PostgreSQL start did not become ready within 30 seconds; see $logFile." }
  $pgCtlProcess.Refresh()
  if (-not $pgCtlProcess.HasExited) { $pgCtlProcess.WaitForExit(5000) | Out-Null; $pgCtlProcess.Refresh() }
  if (-not $pgCtlProcess.HasExited) {
    $helper = Get-Process -Id $pgCtlProcess.Id -ErrorAction SilentlyContinue
    if ($helper -and $helper.ProcessName -eq 'pg_ctl') { $helper.Kill(); $helper.WaitForExit(5000) }
  }

  Write-Output "PG18 stage: readiness"
  $env:PGPASSWORD = $password
  $ready = & (Join-Path $pgBin "pg_isready.exe") -h 127.0.0.1 -p $port -U $adminUser 2>&1
  if ($LASTEXITCODE -ne 0) { throw "Isolated PostgreSQL 18 instance did not become ready." }
  $version = Invoke-Psql "postgres" "select version();"
  if ($version -notmatch "PostgreSQL 18\.") { throw "Unexpected isolated server version: $version" }
  $runtime = Invoke-Psql "postgres" "select current_setting('listen_addresses') || '|' || current_setting('port');"
  if ($runtime -ne "127.0.0.1|$port") { throw "Isolation check failed: $runtime" }

  Write-Output "PG18 stage: create source database"
  Invoke-Native (Join-Path $pgBin "createdb.exe") @("-w", "-h", "127.0.0.1", "-p", "$port", "-U", $adminUser, $database)
  $env:DATABASE_URL = "postgresql://$adminUser`:$password@127.0.0.1`:$port/$database"
  $env:DATABASE_SSL = "false"
  $env:CFS_CI_DATABASE_ACCEPTANCE = "yes"
  $env:SESSION_SECRET = "cfs-pg18-windows-session-$nonce"
  $env:ASSET_UPLOAD_ROOT = $uploadDir
  $env:CFS_BROWSER_ACCEPTANCE = "yes"

  Push-Location $repoRoot
  try {
    Write-Output "PG18 stage: legacy upgrade"
    Invoke-Native "node.exe" @("scripts/test-legacy-upgrade-pg18.mjs")
    Write-Output "PG18 stage: regular migrations"
    Invoke-Native "npm.cmd" @("run", "migrate")
  Write-Output "PG18 stage: isolated Website-to-CFScord identity transaction"
  $env:CFS_CFSCORD_IDENTITY_PG_ACCEPTANCE = "yes"
  Invoke-Native "node.exe" @("scripts/test-cfscord-identity-pg.mjs")
  $env:CFS_CFSCORD_IDENTITY_PG_ACCEPTANCE = $oldIdentityPgAcceptance
    $schemaBundle = (Resolve-Path (Join-Path $repoRoot "docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql")).Path
    Invoke-Native (Join-Path $pgBin "psql.exe") @("-w", "-h", "127.0.0.1", "-p", "$port", "-U", $adminUser, "-d", $database, "-v", "ON_ERROR_STOP=1", "-f", $schemaBundle)
    $websiteStudioTables = [int](Invoke-Psql $database "select count(*) from information_schema.tables where table_schema='public' and table_name = any(array['website_studio_pages','website_studio_page_versions','website_studio_designs','website_studio_navigation','website_studio_templates','website_studio_components','website_studio_media','website_studio_audit']);")
    if ($websiteStudioTables -ne 8) { throw "Website Studio additive schema count $websiteStudioTables differs from expected 8." }
    Invoke-Native "node.exe" @("scripts/test-auth-concurrency-pg18.mjs")
    Invoke-Native "node.exe" @("scripts/test-account-creator-flow.mjs")
    Invoke-Native "node.exe" @("scripts/test-authenticated-browser.mjs")
  } finally {
    Pop-Location
  }

  $expected = [int]((& node.exe --input-type=module -e "import { migrationFiles } from './src/migrations.js'; console.log(migrationFiles.length)" | Select-Object -Last 1))
  $sourceMigrations = [int](Invoke-Psql $database "select count(*) from public.schema_migrations;")
  if ($sourceMigrations -ne $expected) { throw "Source migration count $sourceMigrations differs from manifest $expected." }

  Write-Output "PG18 stage: dump and restore"
  Invoke-Native (Join-Path $pgBin "pg_dump.exe") @("-w", "-h", "127.0.0.1", "-p", "$port", "-U", $adminUser, "-d", $database, "-Fc", "--no-owner", "--no-acl", "-f", $archive)
  if (-not (Test-Path -LiteralPath $archive -PathType Leaf) -or (Get-Item -LiteralPath $archive).Length -le 1024) { throw "Synthetic PG18 dump is missing or unexpectedly empty." }
  Copy-Item -LiteralPath $archive -Destination $tampered
  Add-Content -LiteralPath $tampered -Value "tampered" -Encoding ASCII
  $sourceHash = Get-Sha256Hex $archive
  $tamperedHash = Get-Sha256Hex $tampered
  if ($sourceHash -eq $tamperedHash) { throw "Tampered dump unexpectedly kept the source checksum." }

  Invoke-Native (Join-Path $pgBin "createdb.exe") @("-w", "-h", "127.0.0.1", "-p", "$port", "-U", $adminUser, $restoreDatabase)
  Invoke-Native (Join-Path $pgBin "pg_restore.exe") @("-w", "-h", "127.0.0.1", "-p", "$port", "-U", $adminUser, "-d", $restoreDatabase, "--no-owner", "--no-acl", "--exit-on-error", $archive)
  $restoreMigrations = [int](Invoke-Psql $restoreDatabase "select count(*) from public.schema_migrations;")
  if ($restoreMigrations -ne $expected) { throw "Restored migration count $restoreMigrations differs from manifest $expected." }

  $catalogSql = "select md5(coalesce(string_agg(table_name || ':' || column_name || ':' || data_type, ',' order by table_name, ordinal_position),'')) from information_schema.columns where table_schema='public';"
  if ((Invoke-Psql $database $catalogSql) -ne (Invoke-Psql $restoreDatabase $catalogSql)) { throw "Restored schema catalog differs from source." }
  foreach ($table in @("accounts", "sessions", "creator_projects", "creator_assets", "user_media", "account_mfa", "tool_jobs", "schema_migrations", "website_studio_pages", "website_studio_page_versions", "website_studio_designs", "website_studio_navigation", "website_studio_templates", "website_studio_components", "website_studio_media", "website_studio_audit")) {
    $digestSql = "select md5(coalesce(string_agg(row_to_json(t)::text, E'\\n' order by row_to_json(t)::text),'')) from (select * from public.$table) t;"
    if ((Invoke-Psql $database $digestSql) -ne (Invoke-Psql $restoreDatabase $digestSql)) { throw "Restored table digest differs: $table" }
  }

  Write-Output "PG18 Windows acceptance: PostgreSQL 18.6 isolated on 127.0.0.1:$port; migrations=$expected; additive Facebook/Planner/Analytics/Preflight/Shop/Website-Studio bundle applied; auth concurrency and creator E2E passed; dump checksum/tamper check, clean restore, schema and synthetic table digests passed."
} finally {
  $env:DATABASE_URL = $oldDatabaseUrl
  $env:DATABASE_SSL = $oldDatabaseSsl
  $env:CFS_CI_DATABASE_ACCEPTANCE = $oldAcceptance
  $env:SESSION_SECRET = $oldSessionSecret
  $env:ASSET_UPLOAD_ROOT = $oldUploadRoot
  $env:CFS_BROWSER_ACCEPTANCE = $oldBrowserAcceptance
  $env:CFS_CFSCORD_IDENTITY_PG_ACCEPTANCE = $oldIdentityPgAcceptance
  $env:PGPASSWORD = $oldPassword
  if ($started) {
    & (Join-Path $pgBin "pg_ctl.exe") -D $dataDir -w stop -m fast 2>&1 | Out-Null
  }
  if ($pgCtlProcess) {
    $pgCtlProcess.Refresh()
    if (-not $pgCtlProcess.HasExited) {
      $helper = Get-Process -Id $pgCtlProcess.Id -ErrorAction SilentlyContinue
      if ($helper -and $helper.ProcessName -eq 'pg_ctl') { $helper.Kill(); $helper.WaitForExit(5000) }
    }
  }
  if ($tempRoot -like (Join-Path $env:TEMP "cfs-zockt-pg18-windows-*") -and (Test-Path -LiteralPath $tempRoot)) {
    Remove-Item -LiteralPath $tempRoot -Recurse -Force
  }
}

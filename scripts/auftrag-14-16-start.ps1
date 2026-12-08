[CmdletBinding()]
param(
  [int]$Port = 10001,
  [switch]$SystemCheck,
  [switch]$RunPg18,
  [switch]$StartPostgres,
  [switch]$SchemaPreview,
  [switch]$SchemaPreflight,
  [switch]$StartWebsite,
  [switch]$OpenWebsite,
  [switch]$OpenStudio,
  [switch]$OpenCreator,
  [switch]$OpenShop,
  [switch]$ConfigurePlatforms,
  [switch]$CheckLauncher,
  [switch]$CheckObs,
  [switch]$CheckNativeMedia,
  [switch]$RunBrowserQuality,
  [switch]$RunLighthouse,
  [switch]$RunCreatorE2E,
  [switch]$RunAuthenticatedBrowser,
  [switch]$RunBillingSafetyE2E,
  [switch]$RunLocalTestMode,
  [switch]$RunThirtyMinuteStability,
  [switch]$PrepareMobile,
  [switch]$GuidedSetup,
  [switch]$WriteTestReport,
  [switch]$ShowStatus,
  [switch]$StopWebsite,
  [switch]$BackupLocalTargetRestore,
  [switch]$ExportRenderPostgres,
  [string]$RenderHostName = '',
  [int]$RenderPort = 5432,
  [string]$RenderDatabaseName = '',
  [string]$RenderUserName = '',
  [string]$RenderBackupDirectory = '',
  [switch]$StopPostgres
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot
$runtimeRoot = Join-Path $env:TEMP 'cfs-zockt-auftrag-14-16'
$pidFile = Join-Path $runtimeRoot 'website.pid'
$stdoutFile = Join-Path $runtimeRoot 'website.stdout.log'
$stderrFile = Join-Path $runtimeRoot 'website.stderr.log'
$baseUrl = "http://127.0.0.1:$Port"
$localRuntimeRoot = Join-Path $env:TEMP 'cfs-zockt-pg18-local-14-9-runtime'
$localStateFile = Join-Path $localRuntimeRoot 'runtime-state.json'
$localDbPasswordFile = Join-Path $localRuntimeRoot 'initdb-password.txt'
$localConfigFile = Join-Path $env:LOCALAPPDATA 'CFS-Zockt\platform-config.xml'
$localLegacyConfigFile = Join-Path $localRuntimeRoot 'twitch-local-config.xml'
$localDbUser = 'cfs_local_14_9'
$localDbName = 'postgres'
$localDbPort = 64549
$localDataDir = Join-Path $localRuntimeRoot 'data'
$localPostgresLog = Join-Path $localRuntimeRoot 'postgres-control-center.log'
$localPgBin = 'C:\Program Files\PostgreSQL\18\bin'
$localPgCtl = Join-Path $localPgBin 'pg_ctl.exe'
$localPgIsReady = Join-Path $localPgBin 'pg_isready.exe'
$testReportFile = Join-Path $repoRoot 'docs\operations\AUFTRAG_14_17_TESTBERICHT.md'

function Convert-SecureStringToPlain([System.Security.SecureString]$Value) {
  if ($null -eq $Value) { return '' }
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function New-LocalProcessKey {
  return ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
}

function Get-LocalStoredValue([object]$Config, [string]$Name) {
  if ($null -eq $Config) { return '' }
  $property = $Config.PSObject.Properties[$Name]
  if ($null -eq $property) {
    $aliases = @{
      TwitchClientId = 'ClientId'
      TwitchClientSecret = 'ClientSecret'
    }
    if ($aliases.ContainsKey($Name)) { $property = $Config.PSObject.Properties[$aliases[$Name]] }
  }
  if ($null -eq $property) { return '' }
  $value = $property.Value
  if ($value -is [System.Security.SecureString]) { return Convert-SecureStringToPlain $value }
  return [string]$value
}

function Set-LocalStoredEnvironment([object]$Config) {
  $mapping = [ordered]@{
    TwitchClientId = 'TWITCH_CLIENT_ID'
    TwitchClientSecret = 'TWITCH_CLIENT_SECRET'
    YouTubeClientId = 'YOUTUBE_CLIENT_ID'
    YouTubeClientSecret = 'YOUTUBE_CLIENT_SECRET'
    YouTubeApiKey = 'YOUTUBE_API_KEY'
    TikTokClientKey = 'TIKTOK_CLIENT_KEY'
    TikTokClientSecret = 'TIKTOK_CLIENT_SECRET'
    InstagramAppId = 'INSTAGRAM_APP_ID'
    InstagramAppSecret = 'INSTAGRAM_APP_SECRET'
    FacebookAppId = 'FACEBOOK_APP_ID'
    FacebookAppSecret = 'FACEBOOK_APP_SECRET'
    FacebookPageId = 'FACEBOOK_PAGE_ID'
    DiscordGuildId = 'DISCORD_GUILD_ID'
    ResendApiKey = 'RESEND_API_KEY'
    MailFrom = 'MAIL_FROM'
    LauncherDeviceSigningSecret = 'LAUNCHER_DEVICE_SIGNING_SECRET'
    PlayStationProvider = 'PSN_PROVIDER'
    PlayStationClientId = 'PSN_CLIENT_ID'
    OBSWebsocketUrl = 'OBS_WEBSOCKET_URL'
  }
  foreach ($name in $mapping.Keys) {
    $value = Get-LocalStoredValue $Config $name
    if (-not [string]::IsNullOrWhiteSpace($value)) { Set-Item -Path ("Env:" + $mapping[$name]) -Value $value }
  }
}

function Resolve-LocalNativeMediaPath([string]$ToolName, [string]$ConfiguredPath = '') {
  if (-not [string]::IsNullOrWhiteSpace($ConfiguredPath) -and (Test-Path -LiteralPath $ConfiguredPath -PathType Leaf)) {
    return [IO.Path]::GetFullPath($ConfiguredPath)
  }
  $command = Get-Command $ToolName -ErrorAction SilentlyContinue
  if ($command -and (Test-Path -LiteralPath $command.Source -PathType Leaf)) {
    return [IO.Path]::GetFullPath($command.Source)
  }
  # Reuse the previously verified portable user installation when it exists;
  # do not download, copy, install, or trust a non-local provider path.
  $portableRoot = Join-Path $env:USERPROFILE 'Desktop\CFS_Zockt HUD Studio\resources\video-studio\bin\ffmpeg'
  $portablePath = Join-Path $portableRoot $ToolName
  if (Test-Path -LiteralPath $portablePath -PathType Leaf) {
    return [IO.Path]::GetFullPath($portablePath)
  }
  return ''
}

function Import-SharedLocalConfiguration {
  if ($env:DATABASE_URL) {
    Assert-LocalDatabaseTarget
  } else {
    if (-not (Test-Path -LiteralPath $localDbPasswordFile -PathType Leaf)) {
      throw "LOKALE KONFIGURATION FEHLT: PostgreSQL-Passwortdatei nicht gefunden ($localDbPasswordFile)."
    }
    if (Test-Path -LiteralPath $localStateFile -PathType Leaf) {
      try {
        $state = Get-Content -LiteralPath $localStateFile -Raw | ConvertFrom-Json
        if ($state.postgres_port) { $script:localDbPort = [int]$state.postgres_port }
        elseif ($state.pg_port) { $script:localDbPort = [int]$state.pg_port }
      } catch {
        throw 'LOKALE KONFIGURATION UNLESBAR: runtime-state.json konnte nicht geprüft werden.'
      }
    }
    $password = (Get-Content -LiteralPath $localDbPasswordFile -Raw).Trim()
    if ([string]::IsNullOrWhiteSpace($password)) { throw 'LOKALE KONFIGURATION UNVOLLSTÄNDIG: PostgreSQL-Zugangsdaten sind leer.' }
    $env:DATABASE_URL = "postgresql://$localDbUser`:$password@127.0.0.1:$localDbPort/$localDbName"
  }

  Assert-LocalDatabaseTarget
  $env:DATABASE_SSL = 'false'
  $env:CFS_CI_DATABASE_ACCEPTANCE = 'yes'
  $env:CFS_CI_ADMIN_EMAILS = 'admin-14-9@example.test'
  $env:HOST = '127.0.0.1'
  $env:PORT = [string]$Port
  $env:NODE_ENV = 'development'
  $env:MIGRATION_BASELINE_ON_START = 'no'
  $env:ASSET_UPLOAD_ROOT = Join-Path $localRuntimeRoot 'uploads'
  $env:ASSET_STORAGE_PROVIDER = 'local'
  $env:APP_BASE_URL = $baseUrl
  $env:OBS_WRITE_ENABLED = 'false'
  $env:TWITCH_PUBLISHING_ENABLED = 'false'
  $env:TWITCH_STREAMING_ENABLED = 'false'
  $env:PROVIDER_PUBLISHING_ENABLED = 'false'

  $stored = $null
  foreach ($configPath in @($localConfigFile, $localLegacyConfigFile)) {
    if ($stored -or -not (Test-Path -LiteralPath $configPath -PathType Leaf)) { continue }
    try { $stored = Import-Clixml -LiteralPath $configPath -ErrorAction Stop } catch { $stored = $null }
  }
  Set-LocalStoredEnvironment $stored
  if (-not $env:SESSION_SECRET) { $env:SESSION_SECRET = Get-LocalStoredValue $stored 'SessionSecret' }
  if (-not $env:PROVIDER_TOKEN_KEY) { $env:PROVIDER_TOKEN_KEY = Get-LocalStoredValue $stored 'ProviderTokenKey' }
  if (-not $env:SESSION_SECRET -or $env:SESSION_SECRET.Length -lt 32) { $env:SESSION_SECRET = New-LocalProcessKey }
  if (-not $env:PROVIDER_TOKEN_KEY -or $env:PROVIDER_TOKEN_KEY.Length -lt 32) { $env:PROVIDER_TOKEN_KEY = New-LocalProcessKey }
  if (-not $env:CFS_FFMPEG_PATH) { $env:CFS_FFMPEG_PATH = Resolve-LocalNativeMediaPath 'ffmpeg.exe' }
  if (-not $env:CFS_FFPROBE_PATH) { $env:CFS_FFPROBE_PATH = Resolve-LocalNativeMediaPath 'ffprobe.exe' }
}

function Get-LocalSchemaState {
  $query = @'
import { getPool, closeDatabase } from './src/db.js';
const pool = getPool();
if (!pool) throw new Error('database_not_configured');
try {
  const history = (await pool.query('select to_regclass($$public.schema_migrations$$) as name')).rows[0].name;
  if (!history) { console.log(JSON.stringify({ history: false, applied: 0 })); }
  else {
    const row = (await pool.query('select count(*)::int as applied from public.schema_migrations')).rows[0];
    console.log(JSON.stringify({ history: true, applied: row.applied }));
  }
} finally { await closeDatabase(); }
'@
  $previousErrorAction = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    # Pipe the module through stdin: Windows PowerShell 5.1 strips quote
    # characters from native -e arguments and corrupts embedded SQL/JS.
    $output = @($query | & node.exe --input-type=module - 2>$null)
    $nodeExitCode = $LASTEXITCODE
  } finally { $ErrorActionPreference = $previousErrorAction }
  if ($nodeExitCode -ne 0) { throw "LOKALE DATENBANK NICHT ERREICHBAR: Verbindung oder Schema konnte nicht geprüft werden (Node-Exit $nodeExitCode)." }
  try { return (($output | Select-Object -Last 1) | ConvertFrom-Json) } catch { throw 'LOKALE DATENBANKPRÜFUNG UNLESBAR: kein gültiger Prüfergebnisdatensatz.' }
}

function Assert-ExistingLocalSchema {
  # CFS_LOCAL_SCHEMA_APPROVAL remains a separate human approval concept;
  # this runtime path only accepts an already complete local ledger and never applies migrations.
  $schema = Get-LocalSchemaState
  if (-not $schema.history -or [int]$schema.applied -ne 36) {
    throw "LOKALES SCHEMA NICHT STARTBEREIT: Ledgerstand $($schema.applied) von 36. Es wurde keine Migration automatisch angewendet."
  }
  return $schema
}

function Assert-LocalDatabaseTarget {
  if (-not $env:DATABASE_URL) { return }
  try { $target = [Uri]$env:DATABASE_URL } catch { throw 'REFUSED: DATABASE_URL ist keine gültige PostgreSQL-Zieladresse.' }
  $targetHost = $target.Host.Trim('[', ']')
  $targetDatabase = $target.AbsolutePath.Trim('/')
  if (@('127.0.0.1', 'localhost', '::1') -notcontains $targetHost) {
    throw 'REFUSED: DATABASE_URL zeigt nicht auf Loopback. Keine externe oder produktive Datenbank verwenden.'
  }
  if ($target.Port -ne $localDbPort -or $targetDatabase -ne $localDbName) {
    throw "REFUSED: DATABASE_URL muss auf 127.0.0.1:$localDbPort/$localDbName zeigen; keine andere lokale Datenbank verwenden."
  }
}

function Get-LocalRuntimeState {
  if (-not (Test-Path -LiteralPath $localStateFile -PathType Leaf)) { return $null }
  try { return Get-Content -LiteralPath $localStateFile -Raw | ConvertFrom-Json }
  catch { throw 'LOKALE KONFIGURATION UNLESBAR: runtime-state.json konnte nicht geprüft werden.' }
}

function Test-LocalPostgresReady {
  if (-not (Test-Path -LiteralPath $localPgIsReady -PathType Leaf)) { return $false }
  & $localPgIsReady -h 127.0.0.1 -p $localDbPort -U $localDbUser -d $localDbName 2>$null | Out-Null
  return $LASTEXITCODE -eq 0
}

function Test-VerifiedLocalPostgresProcess {
  if (-not (Test-LocalPostgresReady)) { return $false }
  $currentPostgresPid = Get-LocalPostgresPid
  if (-not $currentPostgresPid) { return $false }
  try {
    $currentPostgresProcess = Get-Process -Id $currentPostgresPid -ErrorAction Stop
  } catch {
    return $false
  }
  return $currentPostgresProcess.ProcessName -eq 'postgres'
}

function Get-LocalPostgresPid {
  $lockFile = Join-Path $localDataDir 'postmaster.pid'
  if (-not (Test-Path -LiteralPath $lockFile -PathType Leaf)) { return $null }
  try { return [int](Get-Content -LiteralPath $lockFile -TotalCount 1).Trim() } catch { return $null }
}

function Write-LocalPostgresRuntimeState {
  $postgresProcessId = Get-LocalPostgresPid
  $current = Get-LocalRuntimeState
  [ordered]@{
    generated_at = (Get-Date).ToUniversalTime().ToString('o')
    server_pid = if ($current) { $current.server_pid } else { $null }
    postgres_pid = $postgresProcessId
    postgres_port = $localDbPort
    web_port = if ($current -and $current.web_port) { [int]$current.web_port } else { $Port }
    runtime_root = $localRuntimeRoot
    data_dir = $localDataDir
  } | ConvertTo-Json | Set-Content -LiteralPath $localStateFile -Encoding UTF8
}

function Move-StalePostmasterLock {
  $lockFile = Join-Path $localDataDir 'postmaster.pid'
  if (-not (Test-Path -LiteralPath $lockFile -PathType Leaf)) { return }
  $postmasterProcessId = 0
  try {
    $pidText = ([string](Get-Content -LiteralPath $lockFile -TotalCount 1)).Trim()
    if ($pidText -notmatch '^[1-9][0-9]*$') { throw 'invalid pid' }
    $postmasterProcessId = [int]$pidText
    if ($postmasterProcessId -le 0) { throw 'invalid pid' }
  } catch {
    throw 'BLOCKED: postmaster.pid ist leer, ungültig oder nicht lesbar; die PID-Datei bleibt unverändert.'
  }
  $runningProcess = $null
  if ($postmasterProcessId -gt 0) {
    try {
      $runningProcess = Get-Process -Id $postmasterProcessId -ErrorAction Stop
    } catch {
      $processDetails = "$(($_.FullyQualifiedErrorId)) $([string]$_.Exception.Message)"
      if ($processDetails -notmatch '(?i)NoProcessFoundForGivenId|cannot find a process|kein Prozess mit der Prozess-ID|prozess.*nicht gefunden') {
        throw 'BLOCKED: Die verwaltete postmaster.pid kann wegen eingeschränkter Prozesssicht nicht sicher geprüft werden; die PID-Datei bleibt unverändert.'
      }
    }
  }
  if ($runningProcess -and $runningProcess.ProcessName -ne 'postgres') {
    throw "REFUSED: postmaster.pid verweist auf einen laufenden Nicht-PostgreSQL-Prozess (PID $postmasterProcessId); die PID-Datei bleibt unverändert."
  }
  if ($runningProcess) { throw 'REFUSED: postmaster.pid gehört zu einem laufenden PostgreSQL-Prozess; Datenverzeichnis wird nicht parallel verwendet.' }
  $staleCopy = Join-Path $localDataDir ('postmaster.pid.stale.' + (Get-Date -Format 'yyyyMMddHHmmss'))
  Move-Item -LiteralPath $lockFile -Destination $staleCopy -ErrorAction Stop
  Write-Host "Veraltete PostgreSQL-Sperrdatei recoverable verschoben: $staleCopy"
}

function Start-ExistingLocalPostgres {
  $state = Get-LocalRuntimeState
  if ($state -and $state.data_dir -and [IO.Path]::GetFullPath([string]$state.data_dir) -ne [IO.Path]::GetFullPath($localDataDir)) {
    throw 'REFUSED: runtime-state.json zeigt auf ein anderes PostgreSQL-Datenverzeichnis.'
  }
  if ($state -and $state.postgres_port -and [int]$state.postgres_port -ne $localDbPort) {
    throw 'REFUSED: runtime-state.json zeigt auf einen anderen PostgreSQL-Port.'
  }
  if (-not (Test-Path -LiteralPath $localDataDir -PathType Container)) { throw "Lokales PostgreSQL-Datenverzeichnis fehlt: $localDataDir" }
  if (-not (Test-Path -LiteralPath $localPgCtl -PathType Leaf)) { throw "PostgreSQL-18 pg_ctl.exe fehlt: $localPgCtl" }
  if (Test-LocalPostgresReady) {
    $currentPostgresPid = Get-LocalPostgresPid
    if (-not $currentPostgresPid) { throw 'REFUSED: PostgreSQL meldet Bereitschaft, aber die lokale postmaster.pid ist nicht lesbar.' }
    $currentPostgresProcess = Get-Process -Id $currentPostgresPid -ErrorAction SilentlyContinue
    if ($null -eq $currentPostgresProcess -or $currentPostgresProcess.ProcessName -ne 'postgres') {
      throw 'REFUSED: postmaster.pid gehört trotz erreichbarer Datenbank nicht zu einem laufenden PostgreSQL-Prozess.'
    }
    Write-LocalPostgresRuntimeState
    Write-Host "Lokales PostgreSQL ist bereits bereit auf 127.0.0.1:$localDbPort (verwaltete PID $currentPostgresPid)."
    return
  }
  Move-StalePostmasterLock
  $previousErrorAction = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $pgOutputFile = Join-Path $localRuntimeRoot 'pg_ctl-start.stdout.log'
    $pgErrorFile = Join-Path $localRuntimeRoot 'pg_ctl-start.stderr.log'
    # Windows PowerShell 5.1 reparses an ArgumentList array when Start-Process
    # creates the command line. Keep the -o value quoted as one pg_ctl option.
    $pgArguments = "-D `"$localDataDir`" -o `"-p $localDbPort`" -l `"$localPostgresLog`" -w start"
    # Start pg_ctl in its own hidden process. A direct call from the control
    # PowerShell can leave the postmaster attached to the caller's Windows
    # console; a later Ctrl+C/console teardown then reaches PostgreSQL as
    # 0xC000013A and shuts down the otherwise healthy cluster. The controller
    # is short-lived; pg_ctl starts and detaches the verified postmaster.
    $pgController = Start-Process -FilePath $localPgCtl -ArgumentList $pgArguments -WorkingDirectory $localRuntimeRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $pgOutputFile -RedirectStandardError $pgErrorFile
    $pgDeadline = (Get-Date).AddSeconds(90)
    while ($true) {
      try { $pgController.Refresh() } catch { break }
      if ($pgController.HasExited) { break }
      if ((Get-Date) -ge $pgDeadline) {
        try { $pgController.Kill() } catch { }
        throw 'BLOCKED: pg_ctl antwortete innerhalb von 90 Sekunden nicht; der PostgreSQL-Start wurde nicht als erfolgreich übernommen.'
      }
      Start-Sleep -Milliseconds 200
    }
    try { $pgController.Refresh() } catch { }
    $pgExitCode = if ($pgController.HasExited) { [int]$pgController.ExitCode } else { 1 }
    $pgOutput = @()
    if (Test-Path -LiteralPath $pgOutputFile -PathType Leaf) { $pgOutput += @(Get-Content -LiteralPath $pgOutputFile -ErrorAction SilentlyContinue) }
    if (Test-Path -LiteralPath $pgErrorFile -PathType Leaf) { $pgOutput += @(Get-Content -LiteralPath $pgErrorFile -ErrorAction SilentlyContinue) }
  } finally { $ErrorActionPreference = $previousErrorAction }
  if ($pgExitCode -ne 0) {
    $details = ($pgOutput | Out-String)
    if (Test-VerifiedLocalPostgresProcess) {
      Write-LocalPostgresRuntimeState
      Write-Host "Lokales PostgreSQL ist bereit auf 127.0.0.1:$localDbPort; pg_ctl meldete nach dem Start nur Exitcode $pgExitCode."
      return
    }
    if ($details -match 'restricted token|error code 87|error code 3') {
      throw 'BLOCKED: PostgreSQL-Start durch Windows-Restricted-Token blockiert. Diesen zentralen Einstieg in einer normalen Windows-PowerShell erneut ausführen; keine ACL- oder Sandbox-Umgehung.'
    }
    throw "PostgreSQL konnte nicht gestartet werden; siehe lokale Logdatei $localPostgresLog."
  }
  for ($attempt = 0; $attempt -lt 40 -and -not (Test-LocalPostgresReady); $attempt++) { Start-Sleep -Milliseconds 250 }
  if (-not (Test-LocalPostgresReady)) { throw "PostgreSQL wurde nicht bereit auf 127.0.0.1:$localDbPort; siehe $localPostgresLog." }
  Write-LocalPostgresRuntimeState
  Write-Host "Lokales PostgreSQL gestartet und erreichbar auf 127.0.0.1:$localDbPort."
}

function Stop-ExistingLocalPostgres {
  $state = Get-LocalRuntimeState
  if ($state -and $state.data_dir -and [IO.Path]::GetFullPath([string]$state.data_dir) -ne [IO.Path]::GetFullPath($localDataDir)) { throw 'REFUSED: runtime-state.json zeigt auf ein anderes PostgreSQL-Datenverzeichnis.' }
  if (-not (Test-LocalPostgresReady)) { Write-Host "Lokales PostgreSQL ist bereits nicht erreichbar auf 127.0.0.1:$localDbPort."; return }
  $postgresProcessId = Get-LocalPostgresPid
  if (-not $postgresProcessId) { throw 'REFUSED: laufende PostgreSQL-Instanz hat keine prüfbare postmaster.pid.' }
  $postgresProcess = Get-Process -Id $postgresProcessId -ErrorAction SilentlyContinue
  if ($null -eq $postgresProcess -or $postgresProcess.ProcessName -ne 'postgres') { throw 'REFUSED: postmaster.pid gehört nicht zu einem laufenden PostgreSQL-Prozess.' }
  $stopOutput = @()
  $stopExitCode = 1
  try {
    $stopOutput = @(& $localPgCtl -D $localDataDir -m fast -w stop 2>&1)
    $stopExitCode = $LASTEXITCODE
  } catch {
    $stopOutput += $_.Exception.Message
    $stopExitCode = 1
  }
  if ($stopExitCode -ne 0) {
    $stopDetails = ($stopOutput -join ' ').Trim()
    if ($stopDetails -match '(?i)operation not permitted|access is denied|permission denied|zugriff verweigert|nicht erlaubt') {
      throw "BLOCKED: POSTGRES_STOP_NOT_PERMITTED: PostgreSQL ist bereit, aber der verwaltete Clusterprozess darf aus dieser Windows-Sitzung nicht beendet werden. Quelle bleibt unverändert; erneut aus derselben normalen Benutzerumgebung starten, die den Cluster gestartet hat. Keine ACL-/Sandbox-Umgehung und keine Fremdprozessbeendigung."
    }
    throw "PostgreSQL konnte nicht kontrolliert beendet werden; siehe $localPostgresLog (Exit $stopExitCode)."
  }
  Write-Host "Lokales PostgreSQL kontrolliert beendet (verwaltete PID $postgresProcessId)."
}

function Invoke-PostgresCheck {
  $state = Get-LocalRuntimeState
  Write-Host "PostgreSQL-Binary: $(if (Test-Path -LiteralPath $localPgCtl -PathType Leaf) { 'vorhanden' } else { 'fehlt' })"
  Write-Host "Datenverzeichnis: $(if (Test-Path -LiteralPath $localDataDir -PathType Container) { 'vorhanden' } else { 'fehlt' })"
  Write-Host "Ziel: 127.0.0.1:$localDbPort/$localDbName (keine Zugangsdaten ausgegeben)"
  Write-Host "Bereitschaft: $(if (Test-LocalPostgresReady) { 'BEREIT' } else { 'NICHT BEREIT' })"
  if ($state) { Write-Host "Runtime-State: vorhanden; Website-Port $($state.web_port)" }
  Write-Host 'Keine fremde PostgreSQL-Instanz wurde verändert.'
}

function Invoke-SystemCheck {
  Write-Host 'Systemprüfung und vollständige Regression laufen ...'
  & npm.cmd run check
  if ($LASTEXITCODE -ne 0) { throw "Regression fehlgeschlagen: Exit $LASTEXITCODE." }
}

function Invoke-Pg18Acceptance {
  Assert-LocalDatabaseTarget
  if ((Read-Host 'Isolierten PostgreSQL-18.6-Backup/Restore-Test ausführen? Bitte JA eingeben') -ne 'JA') { Write-Host 'PG18-Test nicht ausgeführt.'; return }
  $oldAcceptance = $env:CFS_PG18_WINDOWS_ACCEPTANCE
  try {
    $env:CFS_PG18_WINDOWS_ACCEPTANCE = 'yes'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repoRoot 'scripts/test-pg18-windows.ps1')
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL-18.6-Test fehlgeschlagen: Exit $LASTEXITCODE." }
  } finally { $env:CFS_PG18_WINDOWS_ACCEPTANCE = $oldAcceptance }
}

function Show-SchemaPreview {
  $preparedManifestPath = Join-Path $repoRoot 'docs\operations\AUFTRAG_14_16_MIGRATIONEN_037_039_VORBEREITUNG.json'
  $drafts = @(
    'docs/operations/FACEBOOK_ADDITIVE_MIGRATION_DRAFT.sql',
    'docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql',
    'docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql',
    'docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql'
  )
  Write-Host 'Schemafreigabe: NUR VORSCHAU; es wird nichts registriert oder angewendet.'
  Write-Host 'Reihenfolge: Facebook -> Planner/Analytics/Preflight/Shop -> Website Studio -> Transaktion.'
  Write-Host 'Reguläre Migrationen 001-036 und Ledger bleiben unverändert.'
  if (Test-Path -LiteralPath $preparedManifestPath -PathType Leaf) {
    $preparedManifest = Get-Content -LiteralPath $preparedManifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Host 'Vorgesehene reguläre Dateinamen (weiterhin unregistriert):'
    foreach ($preparedMigration in @($preparedManifest.migrations)) {
      Write-Host ("{0}`t{1}`t{2}" -f $preparedMigration.number, $preparedMigration.intended_filename, $preparedMigration.source_draft)
    }
  }
  foreach ($draft in $drafts) {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $draft).Hash
    Write-Host ("{0}`t{1}" -f $hash, $draft)
  }
  Write-Host 'Eine spätere Anwendung benötigt eine separate ausdrückliche lokale Freigabe und eine verifizierte Loopback-DATABASE_URL.'
}

function Invoke-DurableSchemaPreflight {
  Import-SharedLocalConfiguration
  Assert-LocalDatabaseTarget
  Write-Host 'Dauerhafte lokale Schemaeinrichtung: VORBEREITUNG; keine Migration wird angewendet.'
  Show-SchemaPreview
  try {
    $target = [System.Uri]$env:DATABASE_URL
    $database = $target.AbsolutePath.TrimStart('/')
    Write-Host "Ziel: $($target.Host):$($target.Port)/$database (Loopback bestätigt; Zugangsdaten werden nicht ausgegeben)."
  } catch { throw 'DATABASE_URL konnte nicht sicher als lokale Zieladresse gelesen werden.' }
  $schema = Assert-ExistingLocalSchema
  Write-Host "Vorhandener lokaler Ledgerstand: $($schema.applied)/36; keine Migration ausgeführt."
  $manifestCount = (& node.exe --input-type=module -e "import { migrationFiles } from './src/migrations.js'; console.log(migrationFiles.length)" | Select-Object -Last 1).Trim()
  Write-Host "Lokales Migrationsmanifest: $manifestCount reguläre Migrationen (001-036 erwartet)."
  if ($env:CFS_LOCAL_BACKUP_FILE -and (Test-Path -LiteralPath $env:CFS_LOCAL_BACKUP_FILE -PathType Leaf)) {
    $backupHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $env:CFS_LOCAL_BACKUP_FILE).Hash
    Write-Host "Backup vorhanden; SHA-256: $backupHash"
  } else {
    Write-Host 'Kein ausdrücklich gesetztes CFS_LOCAL_BACKUP_FILE gefunden; Schemaanwendung bleibt gesperrt.'
  }
  Write-Host 'Freigabevoraussetzungen: persönliche Zustimmung, verifiziertes Backup, Loopback-Ziel, Migrationstand-Prüfung und separate Registrierung der genehmigten 037-039.'
  Write-Host 'Diese Menüaktion prüft und dokumentiert nur; sie erzeugt keinen Ledger-Eintrag und verändert keine Datenbank.'
}

function Get-ManagedWebsitePid {
  if (-not (Test-Path -LiteralPath $pidFile -PathType Leaf)) { return $null }
  try { return [int](Get-Content -LiteralPath $pidFile -Raw).Trim() } catch { return $null }
}

function Test-ManagedWebsiteProcess([int]$processId) {
  if ($processId -le 0) { return $false }
  $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
  if ($null -eq $process -or $process.ProcessName -ne 'node') { return $false }
  try {
    $commandLine = (Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction Stop).CommandLine
    if ($commandLine) { return $commandLine -match 'scripts[\\/]start\.js' }
  } catch { }
  $listener = @(Get-LocalPortListenerPids | Where-Object { $_ -eq $processId })
  return $listener.Count -gt 0
}

function Get-LocalPortListenerPids {
  $owners = @()
  try {
    $lines = @(netstat.exe -ano -p tcp 2>$null | Where-Object { $_ -match (':{0}\s+\S+\s+(?:LISTENING|ABH.REN)\s+(\d+)\s*$' -f [regex]::Escape([string]$Port)) })
    foreach ($line in $lines) {
      if ($line -match '\s(\d+)\s*$') { $owners += [int]$Matches[1] }
    }
    if ($owners.Count -gt 0) { return @($owners | Select-Object -Unique) }
  } catch { }
  try { $owners += @(Get-NetTCPConnection -LocalAddress '127.0.0.1' -LocalPort $Port -State Listen -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess) } catch { }
  return @($owners | Select-Object -Unique)
}

function Wait-ManagedWebsiteStopped([int]$processId, [int]$timeoutMs = 60000) {
  $attempts = [Math]::Max(1, [Math]::Ceiling($timeoutMs / 100))
  for ($attempt = 0; $attempt -lt $attempts; $attempt++) {
    $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
    $listeners = @(Get-LocalPortListenerPids)
    if (($null -eq $process -or $process.HasExited) -and $listeners.Count -eq 0) { return $true }
    Start-Sleep -Milliseconds 100
  }
  return $false
}

function Start-ManagedWebsite {
  if (-not (Test-LocalPostgresReady)) { Start-ExistingLocalPostgres }
  Import-SharedLocalConfiguration
  Assert-LocalDatabaseTarget
  Assert-ExistingLocalSchema | Out-Null
  New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
  $existing = Get-ManagedWebsitePid
  if ($existing -and (Test-ManagedWebsiteProcess $existing)) {
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
      $health = Get-LocalJson '/api/ready'
      if ($health -and $health.ok -eq $true -and $health.checks.database.connected -eq $true) {
        Write-Host "Website läuft bereits und ist bereit unter $baseUrl (verwaltete PID $existing)."
        return
      }
      Start-Sleep -Milliseconds 250
    }
    throw "WEBSITE_PROCESS_EXISTS_BUT_NOT_READY: Verwaltete Website-PID $existing läuft, aber /api/ready bestätigt keine Datenbankverbindung. Es wird kein zweiter Prozess gestartet."
  }
  $listener = @(Get-LocalPortListenerPids)
  if ($listener.Count -gt 0) { throw "REFUSED: Port $Port ist belegt (PID $($listener -join ', ')); fremde Prozesse werden nicht beendet." }
  $server = Start-Process -FilePath 'node.exe' -ArgumentList @('scripts/start.js') -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile
  Set-Content -LiteralPath $pidFile -Value $server.Id -Encoding ASCII
  $ready = $false
  for ($attempt = 0; $attempt -lt 40; $attempt++) {
    $health = Get-LocalJson '/api/ready'
    if ($health -and $health.ok -eq $true -and $health.checks.database.connected -eq $true) { $ready = $true; break }
    if ($server.HasExited) { break }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) {
    if (Test-ManagedWebsiteProcess $server.Id) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    throw "Lokale Website wurde nicht bereit; siehe lokale Logdatei $stderrFile."
  }
  $listenerPids = @(Get-LocalPortListenerPids)
  if ($listenerPids.Count -eq 1) {
    Set-Content -LiteralPath $pidFile -Value ([int]$listenerPids[0]) -Encoding ASCII
  }
  $managedPid = Get-ManagedWebsitePid
  Write-Host "Website gestartet und Datenbank-Readiness bestätigt: $baseUrl/ (verwaltete PID $managedPid)."
  Write-Host "Logs: $stdoutFile / $stderrFile"
}

function Stop-ManagedWebsite {
  $managedProcessId = Get-ManagedWebsitePid
  if (-not $managedProcessId) { Write-Host 'Keine verwaltete Website-PID vorhanden.'; return }
  if (-not (Test-ManagedWebsiteProcess $managedProcessId)) {
    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    Write-Host 'Verwaltete PID ist nicht mehr aktiv; kein fremder Prozess wurde beendet.'
    return
  }
  Stop-Process -Id $managedProcessId -Force
  if (-not (Wait-ManagedWebsiteStopped $managedProcessId)) {
    $listeners = @(Get-LocalPortListenerPids)
    throw "REFUSED: Verwaltete Website-PID $managedProcessId wurde beendet, aber Port $Port ist noch belegt (PID $($listeners -join ', ')); fremde Prozesse werden nicht beendet."
  }
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
  Write-Host "Lokale Website kontrolliert beendet (PID $managedProcessId)."
}

function Open-LocalPage([string]$Path) {
  Start-Process "$baseUrl$Path"
  Write-Host "Geöffnet: $baseUrl$Path"
}

function Get-LocalJson([string]$Path) {
  try { return Invoke-RestMethod -Uri "$baseUrl$Path" -TimeoutSec 3 -ErrorAction Stop }
  catch {
    if ($_.Exception.Response) {
      try {
        $reader = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())
        $body = $reader.ReadToEnd()
        if ($body) { return ($body | ConvertFrom-Json) }
      } catch { }
    }
    return $null
  }
}

function Show-LocalStatus {
  try {
    Import-SharedLocalConfiguration
    $schema = Get-LocalSchemaState
    Write-Host "Lokale Datenbank: Loopback konfiguriert; Ledgerstand $($schema.applied)/36."
  } catch {
    Write-Host "Lokale Datenbank: nicht startbereit ($($_.Exception.Message))." -ForegroundColor Yellow
  }
  $ready = Get-LocalJson '/api/ready'
  $integrations = Get-LocalJson '/api/integrations/status'
  if ($null -eq $ready -and $null -eq $integrations) { Write-Host "Website: nicht erreichbar unter $baseUrl (kein verwalteter Bereitschaftsdienst aktiv)."; return }
  if ($ready -and $ready.ok -ne $true) { Write-Host "Website: HTTP erreichbar, aber nicht bereit ($($ready.status)); Datenbank-/Readinessfehler werden nicht als Website-Ausfall verschleiert." -ForegroundColor Yellow }
  Write-Host ("Readiness: {0}" -f ($(if ($ready) { $ready.ok } else { 'unbekannt' })))
  if ($integrations) { $integrations.integrations | Format-List }
  Write-Host 'Keine Secrets werden ausgegeben; Commerce, Billing, Publishing und Streaming bleiben deaktiviert.'
}

function Invoke-LauncherCheck {
  $pages = @('/pages/launcher.html', '/pages/launcher-connect.html')
  foreach ($page in $pages) {
    try { $response = Invoke-WebRequest -Uri "${baseUrl}${page}" -TimeoutSec 3 -UseBasicParsing; Write-Host "${page}: HTTP $($response.StatusCode)" } catch { Write-Host "${page}: nicht erreichbar" }
  }
  Write-Host 'Launcherprüfung ist read-only; kein Claim, keine Heartbeat-Schreibaktion und kein Geräte-Reset.'
}

function Invoke-ObsCheck {
  try { $response = Invoke-WebRequest -Uri "$baseUrl/pages/obs-setup.html" -TimeoutSec 3 -UseBasicParsing; Write-Host "/pages/obs-setup.html: HTTP $($response.StatusCode)" } catch { Write-Host 'OBS-Seite nicht erreichbar.' }
  Write-Host "OBS_WRITE_ENABLED=$($env:OBS_WRITE_ENABLED)"
  Write-Host 'OBS-Prüfung bleibt read-only; keine Szene, Quelle oder Aufnahme wird verändert.'
}

function Invoke-PlatformConfigurator {
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repoRoot 'scripts/configure-local-platforms.ps1') -NoBrowser -ShowMobileLanPreparation
  if ($LASTEXITCODE -ne 0) { throw "Plattformassistent fehlgeschlagen: Exit $LASTEXITCODE." }
}

function Invoke-NativeMediaCheck {
  $tools = @(
    @{ Name = 'FFmpeg'; Binary = 'ffmpeg.exe'; Path = (Resolve-LocalNativeMediaPath 'ffmpeg.exe' $env:CFS_FFMPEG_PATH) },
    @{ Name = 'FFprobe'; Binary = 'ffprobe.exe'; Path = (Resolve-LocalNativeMediaPath 'ffprobe.exe' $env:CFS_FFPROBE_PATH) }
  )
  foreach ($tool in $tools) {
    $path = $tool.Path
    if ([string]::IsNullOrWhiteSpace($path) -or -not (Test-Path -LiteralPath $path -PathType Leaf)) {
      Write-Host "$($tool.Name): NICHT EINGERICHTET" -ForegroundColor Yellow
      continue
    }
    if ($tool.Name -eq 'FFmpeg') { $env:CFS_FFMPEG_PATH = $path }
    if ($tool.Name -eq 'FFprobe') { $env:CFS_FFPROBE_PATH = $path }
    $previousErrorAction = $ErrorActionPreference
    try {
      $ErrorActionPreference = 'Continue'
      $versionLines = @(& $path -version 2>&1)
      $exitCode = $LASTEXITCODE
      $version = @($versionLines | Select-Object -First 1)
    } finally { $ErrorActionPreference = $previousErrorAction }
    if ($exitCode -eq 0) { Write-Host "$($tool.Name): BEREIT ($($version -join ' '))" }
    else { Write-Host "$($tool.Name): FEHLER; lokale Installation konnte nicht ausgeführt werden." -ForegroundColor Yellow }
  }
  Write-Host 'Native Medienprüfung ist read-only; es werden keine externen Medien verarbeitet.'
}

function Invoke-NormalUserLifecycle {
  $helper = Join-Path $repoRoot 'scripts\test-local-runtime-normal-user.ps1'
  if (-not (Test-Path -LiteralPath $helper -PathType Leaf)) { Write-Host 'Normalbenutzer-Lifecycle: NOT TESTED (Skript fehlt)' -ForegroundColor Yellow; return 'NOT TESTED' }
  $controlRoot = Join-Path $localRuntimeRoot 'full-mode-normal-user'
  New-Item -ItemType Directory -Path $controlRoot -Force | Out-Null
  $runId = [guid]::NewGuid().ToString('N')
  $stdoutFile = Join-Path $controlRoot ($runId + '.stdout.log')
  $stderrFile = Join-Path $controlRoot ($runId + '.stderr.log')
  $lifecycleProcess = $null
  $controlOutput = @()
  $exitCode = 1
  $diagnosticFailure = $false
  try {
    $arguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $helper, '-LaunchExistingPostgres', '-ExerciseLifecycle', '-ExercisePostgresRecovery')
    $lifecycleProcess = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile
    $deadline = (Get-Date).AddSeconds(180)
    while ($true) {
      try { $lifecycleProcess.Refresh() } catch { break }
      if ($lifecycleProcess.HasExited) { break }
      if ((Get-Date) -ge $deadline) {
        try { $lifecycleProcess.Kill() } catch { }
        Write-Host 'Normalbenutzer-Lifecycle: BLOCKED/FAIL (Control-Center-Timeout nach 180 Sekunden; keine Fremdprozesse beendet).' -ForegroundColor Yellow
        return 'BLOCKED/FAIL'
      }
      Start-Sleep -Milliseconds 200
    }
    $lifecycleProcess.Refresh()
    if (Test-Path -LiteralPath $stdoutFile -PathType Leaf) { $controlOutput += @(Get-Content -LiteralPath $stdoutFile -Encoding OEM -ErrorAction SilentlyContinue) }
    if (Test-Path -LiteralPath $stderrFile -PathType Leaf) { $controlOutput += @(Get-Content -LiteralPath $stderrFile -Encoding OEM -ErrorAction SilentlyContinue) }
    $controlDetails = ($controlOutput | ForEach-Object { [string]$_ }) -join ' '
    # A nested Windows PowerShell -File invocation can expose a terminating
    # error in its redirected diagnostics while still reporting exit 0. Keep
    # the outer lifecycle from turning that diagnostic into a false PASS.
    $diagnosticFailure = $controlDetails -match '(?i)POSTGRES_STOP_NOT_PERMITTED|CONTROL_CENTER_TIMEOUT|\bBLOCKED(?:/FAIL)?\b'
    $exitCode = [int]$lifecycleProcess.ExitCode
  } finally {
    if ($exitCode -eq 0 -and -not $diagnosticFailure) { Remove-Item -LiteralPath $stdoutFile,$stderrFile -Force -ErrorAction SilentlyContinue }
  }
  $controlOutput | ForEach-Object { Write-Host ([string]$_) }
  if ($diagnosticFailure) {
    Write-Host "Normalbenutzer-Lifecycle: BLOCKED/FAIL (diagnostischer Fehler trotz Exit $exitCode); keine Umgehung ausgeführt." -ForegroundColor Yellow
    return 'BLOCKED/FAIL'
  }
  if ($exitCode -eq 0) { Write-Host 'Normalbenutzer-Lifecycle: PASS'; return 'PASS' }
  Write-Host "Normalbenutzer-Lifecycle: BLOCKED/FAIL (Exit $exitCode); keine Umgehung ausgeführt." -ForegroundColor Yellow
  return 'BLOCKED/FAIL'
}

function Invoke-ThirtyMinuteStability {
  if (-not (Test-LocalPostgresReady)) { Start-ExistingLocalPostgres }
  Import-SharedLocalConfiguration
  Assert-LocalDatabaseTarget
  Assert-ExistingLocalSchema | Out-Null
  $stabilityScript = Join-Path $repoRoot 'scripts\test-local-30m-stability.mjs'
  if (-not (Test-Path -LiteralPath $stabilityScript -PathType Leaf)) { throw '30-Minuten-Stabilitätsskript fehlt.' }
  $previousDuration = $env:CFS_STABILITY_DURATION_MS
  try {
    $env:CFS_STABILITY_DURATION_MS = '1800000'
    Write-Host '30-Minuten-Stabilitätstest startet mit lokaler Loopback-Datenbank; synthetische Testdaten werden am Ende entfernt.'
    & node.exe $stabilityScript
    if ($LASTEXITCODE -ne 0) { throw "30-Minuten-Stabilitätstest fehlgeschlagen oder blockiert: Exit $LASTEXITCODE." }
  } finally { $env:CFS_STABILITY_DURATION_MS = $previousDuration }
}

function Invoke-LocalTargetBackupRestore {
  $helper = Join-Path $repoRoot 'scripts\backup-local-target-and-restore.ps1'
  if (-not (Test-Path -LiteralPath $helper -PathType Leaf)) { throw 'Lokales Backup-/Restore-Skript fehlt.' }
  Import-SharedLocalConfiguration
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $helper -KeepArtifacts -UploadRoot $env:ASSET_UPLOAD_ROOT
  $exitCode = $LASTEXITCODE
  $reportPath = Join-Path $repoRoot 'docs\operations\AUFTRAG_14_17_LOKALES_BACKUP_RESTORE_20261202.json'
  if (Test-Path -LiteralPath $reportPath -PathType Leaf) {
    try {
      $report = Get-Content -LiteralPath $reportPath -Raw -Encoding UTF8 | ConvertFrom-Json
      $backupReady = $null -ne $report.backup -and -not [string]::IsNullOrWhiteSpace([string]$report.backup.sha256) -and $report.source_unchanged -eq $true
      if ($backupReady) {
        Write-Host "Lokales Backup: PASS (Quelldump erstellt, Quelle unverändert)." -ForegroundColor Green
        $restoreIsolated = $null -ne $report.restore -and $report.restore.isolated_cluster -eq $true
        $restoreUnchanged = $null -ne $report.restore -and $report.restore.source_unchanged -eq $true
        if ($report.status -eq 'PASS' -and $restoreIsolated -and $restoreUnchanged) {
          Write-Host "Isolierter Restore: PASS (Ledger $($report.restore.ledger_count); Medien verifiziert: $($report.restore.media_verified))." -ForegroundColor Green
        } else {
          $restoreStatus = [string]$report.restore.status
          if ([string]::IsNullOrWhiteSpace($restoreStatus)) { $restoreStatus = [string]$report.status }
          $failureClass = [string]$report.failure_class
          if ([string]::IsNullOrWhiteSpace($failureClass)) { $failureClass = 'UNCLASSIFIED' }
          Write-Host "Isolierter Restore: $restoreStatus / $failureClass" -ForegroundColor Yellow
        }
      }
    } catch { Write-Host 'Backup-/Restore-Diagnosebericht konnte nicht gelesen werden.' -ForegroundColor Yellow }
  }
  if ($exitCode -ne 0) { throw "Lokales Backup/Restore blockiert oder fehlgeschlagen: Exit $exitCode." }
}

function Invoke-RenderPostgresExport {
  if ([string]::IsNullOrWhiteSpace($RenderHostName) -or
      [string]::IsNullOrWhiteSpace($RenderDatabaseName) -or
      [string]::IsNullOrWhiteSpace($RenderUserName) -or
      [string]::IsNullOrWhiteSpace($RenderBackupDirectory)) {
    throw 'Render-Export benötigt RenderHostName, RenderDatabaseName, RenderUserName und RenderBackupDirectory.'
  }
  $helper = Join-Path $repoRoot 'scripts\export-render-postgres-safe.ps1'
  if (-not (Test-Path -LiteralPath $helper -PathType Leaf)) { throw 'Render-Export-Skript fehlt.' }
  Write-Host 'Achtung: Es wird jetzt nur nach ausdrücklicher Ziel- und Ausführungsbestätigung ein read-only Render-Export gestartet.' -ForegroundColor Yellow
  if ((Read-Host 'Render-Datenbankexport wirklich starten? Bitte JA eingeben') -ne 'JA') {
    Write-Host 'Render-Export übersprungen.'
    return
  }
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $helper `
    -HostName $RenderHostName -Port $RenderPort -DatabaseName $RenderDatabaseName `
    -UserName $RenderUserName -OutputDirectory $RenderBackupDirectory -ConfirmTarget 'cfs-zockt-db'
  if ($LASTEXITCODE -ne 0) { throw "Render-Export blockiert oder fehlgeschlagen: Exit $LASTEXITCODE." }
}

function Invoke-InteractiveRenderPostgresExport {
  $script:RenderHostName = Read-Host 'Externer Render-PostgreSQL-Host (ohne Geheimniswerte)'
  $portText = Read-Host 'Render-Port (Standard 5432)'
  $script:RenderPort = if ([string]::IsNullOrWhiteSpace($portText)) { 5432 } else { [int]$portText }
  $script:RenderDatabaseName = Read-Host 'Render-Datenbankname'
  $script:RenderUserName = Read-Host 'Render-Datenbankbenutzer'
  $script:RenderBackupDirectory = Read-Host 'Backup-Ordner außerhalb des Repositories'
  Invoke-RenderPostgresExport
}

function Invoke-MobilePreparation {
  Write-Host "Lokale Desktop-Adresse: $baseUrl/"
  Write-Host 'Mobile Testvorbereitung: BEREIT für Browser-Emulation.'
  Write-Host 'iPhone/LAN: AUSSTEHEND; LAN-Bindung, Firewall und öffentliche Freigabe bleiben deaktiviert.' -ForegroundColor Yellow
  Write-Host 'Nach gesonderter persönlicher LAN-Freigabe kann die lokale Adresse im selben Netzwerk geprüft werden.'
}

function Invoke-LocalQualityScript([string]$ScriptName, [string]$Label) {
  $scriptPath = Join-Path $repoRoot (Join-Path 'scripts' $ScriptName)
  if (-not (Test-Path -LiteralPath $scriptPath -PathType Leaf)) { Write-Host "${Label}: NOT TESTED (Skript fehlt)" -ForegroundColor Yellow; return 'NOT TESTED' }
  $output = @()
  $output = @(& node.exe $scriptPath 2>&1)
  $exitCode = $LASTEXITCODE
  $output | ForEach-Object { Write-Host ([string]$_) }
  if ($exitCode -eq 0) { Write-Host "${Label}: abgeschlossen"; return 'PASS/WARN laut Bericht' }
  if ($exitCode -eq 2) {
    $diagnostic = ($output | ForEach-Object { [string]$_ }) -join ' '
    if ($ScriptName -eq 'measure-local-lighthouse.mjs' -and $diagnostic -match '(?i)LIGHTHOUSE_RESTRICTED_TOKEN_BLOCKED|DevTools|webSocket|Restricted') {
      Write-Host "${Label}: BLOCKED – Chromium/DevTools im eingeschränkten Ausführungskontext nicht erreichbar; Website-Readiness war separat bestätigt." -ForegroundColor Yellow
    } elseif ($ScriptName -eq 'measure-local-lighthouse.mjs' -and $diagnostic -match '(?i)LIGHTHOUSE_BLOCKED|Readiness') {
      Write-Host "${Label}: BLOCKED – lokale Website/Readiness nicht verfügbar" -ForegroundColor Yellow
    } else {
      Write-Host "${Label}: BLOCKED (Exit 2; siehe Diagnoseausgabe)" -ForegroundColor Yellow
    }
    return 'BLOCKED'
  }
  Write-Host "${Label}: FAIL (Exit $exitCode)" -ForegroundColor Yellow
  return 'FAIL'
}

function Invoke-CreatorE2E {
  Import-SharedLocalConfiguration
  $e2eRoot = Join-Path $env:TEMP ('cfs-zockt-creator-e2e-' + [guid]::NewGuid().ToString('N'))
  $saved = [ordered]@{}
  foreach ($name in @('ASSET_UPLOAD_ROOT', 'CFS_CI_DATABASE_ACCEPTANCE', 'APP_BASE_URL')) {
    $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
  }
  try {
    New-Item -ItemType Directory -Path $e2eRoot -Force | Out-Null
    $env:ASSET_UPLOAD_ROOT = $e2eRoot
    $env:CFS_CI_DATABASE_ACCEPTANCE = 'yes'
    Remove-Item -Path 'Env:APP_BASE_URL' -ErrorAction SilentlyContinue
    & node.exe (Join-Path $repoRoot 'scripts\test-account-creator-flow.mjs')
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) { throw "Creator-E2E fehlgeschlagen (Exit $exitCode)." }
    Write-Host 'Creator-E2E: PASS (lokale synthetische Abnahme; externe Aktionen deaktiviert).'
  } finally {
    foreach ($name in $saved.Keys) {
      if ($null -eq $saved[$name]) { Remove-Item -Path ("Env:" + $name) -ErrorAction SilentlyContinue }
      else { Set-Item -Path ("Env:" + $name) -Value $saved[$name] }
    }
    if (Test-Path -LiteralPath $e2eRoot -PathType Container) {
      Remove-Item -LiteralPath $e2eRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}

function Invoke-AuthenticatedBrowser {
  Import-SharedLocalConfiguration
  $saved = [ordered]@{}
  foreach ($name in @('CFS_BROWSER_ACCEPTANCE', 'CFS_CI_DATABASE_ACCEPTANCE', 'APP_BASE_URL')) {
    $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
  }
  try {
    $env:CFS_BROWSER_ACCEPTANCE = 'yes'
    $env:CFS_CI_DATABASE_ACCEPTANCE = 'yes'
    Remove-Item -Path 'Env:APP_BASE_URL' -ErrorAction SilentlyContinue
    & node.exe (Join-Path $repoRoot 'scripts\test-authenticated-browser.mjs')
    $exitCode = $LASTEXITCODE
    if ($exitCode -eq 0) {
      Write-Host 'Authentifizierte Browserabnahme: PASS (lokal; keine externe Aktion).'
      return
    }
    if ($exitCode -eq 2) {
      Write-Host 'Authentifizierte Browserabnahme: BLOCKED – isoliertes Website-Studio-Schema fehlt; keine Migration angewendet.' -ForegroundColor Yellow
      return
    }
    throw "Authentifizierte Browserabnahme fehlgeschlagen (Exit $exitCode)."
  } finally {
    foreach ($name in $saved.Keys) {
      if ($null -eq $saved[$name]) { Remove-Item -Path ("Env:" + $name) -ErrorAction SilentlyContinue }
      else { Set-Item -Path ("Env:" + $name) -Value $saved[$name] }
    }
  }
}

function Invoke-BillingSafetyE2E {
  Import-SharedLocalConfiguration
  & node.exe (Join-Path $repoRoot 'scripts\test-billing-disabled-runtime.mjs')
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) { throw "Billing-Sicherheitslauf fehlgeschlagen (Exit $exitCode)." }
  Write-Host 'Billing-Sicherheitslauf: PASS (lokal, Commerce/Billing weiterhin deaktiviert).'
}

function Get-QualityReportStatus([string]$ReportName) {
  $path = Join-Path $repoRoot (Join-Path 'docs\operations' $ReportName)
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return 'NOT TESTED' }
  try { return [string]((Get-Content -LiteralPath $path -Raw | ConvertFrom-Json).status) } catch { return 'NOT TESTED' }
}

function Write-LocalTestReport([string]$RegressionState = 'NOT TESTED') {
  $gitCommit = ((& git rev-parse HEAD 2>$null) | Select-Object -Last 1).Trim()
  $gitStatus = ((& git status --short 2>$null) | Out-String).Trim()
  $pgReady = Test-LocalPostgresReady
  $websiteReady = Get-LocalJson '/api/ready'
  $normalUserLifecycleState = if ($script:lastNormalUserLifecycleState) { $script:lastNormalUserLifecycleState } else { 'NOT TESTED' }
  $browserQualityState = Get-QualityReportStatus 'AUFTRAG_15_BROWSER_QUALITAET.json'
  $lighthouseState = Get-QualityReportStatus 'AUFTRAG_15_LIGHTHOUSE.json'
  $databaseState = 'NOT TESTED'
  $ffmpegAvailable = -not [string]::IsNullOrWhiteSpace((Resolve-LocalNativeMediaPath 'ffmpeg.exe' $env:CFS_FFMPEG_PATH))
  $ffprobeAvailable = -not [string]::IsNullOrWhiteSpace((Resolve-LocalNativeMediaPath 'ffprobe.exe' $env:CFS_FFPROBE_PATH))
  try {
    Import-SharedLocalConfiguration
    $schema = Get-LocalSchemaState
    $databaseState = if ($schema.history -and [int]$schema.applied -eq 36) { 'PASS: Loopback und Ledger 001-036' } else { "WARN: Ledger $($schema.applied)/36" }
  } catch { $databaseState = 'BLOCKED: lokale Datenbank nicht erreichbar' }
  $lines = @(
    '# Auftrag 14.17 – zentraler lokaler Testbericht'
    ''
    "Erstellt: $((Get-Date).ToUniversalTime().ToString('o'))"
    "Ausgangs-Commit: $gitCommit"
    "Arbeitsbaum: $(if ([string]::IsNullOrWhiteSpace($gitStatus)) { 'clean' } else { 'lokale Änderungen vorhanden' })"
    ''
    '## Status'
    "Regression: $RegressionState"
    "PostgreSQL 18.6: $(if ($pgReady) { 'PASS: erreichbar auf Loopback' } else { 'BLOCKED/NOT READY; bei Restricted-Token den Normalbenutzerlauf verwenden' })"
    "Datenbankkonfiguration: $databaseState"
    "Normalbenutzer-Lifecycle: $normalUserLifecycleState"
    "Website HTTP/Readiness: $(if ($websiteReady -and $websiteReady.ok -eq $true) { 'PASS' } else { 'NOT TESTED oder BLOCKED' })"
    "FFmpeg: $(if ($ffmpegAvailable) { 'vorhanden' } else { 'NICHT EINGERICHTET' }); FFprobe: $(if ($ffprobeAvailable) { 'vorhanden' } else { 'NICHT EINGERICHTET' })"
    "Playwright/axe-core: $browserQualityState (lokaler Browserlauf; keine persönliche Anmeldung behauptet)"
    "Lighthouse: $lighthouseState (lokaler Desktop-/Mobil-Lauf; Zielwerte werden separat ausgewiesen)"
    'Website Studio: persönliche Bedienabnahme erforderlich; statische Verträge sind kein Bediennachweis.'
    'Creator-/Shop-/Publisher-/Multistreaming-Abnahme: persönliche bzw. isolierte lokale Prüfung erforderlich.'
    'Launcher: read-only/Vertragsprüfung; keine Geräteaktion.'
    'OBS: read-only; keine Schreibaktion.'
    'Mobile: Browser-Emulation vorbereitet; LAN/iPhone-Freigabe ausstehend.'
    ''
    '## Schutzgrenzen'
    'Keine externen Datenbankverbindungen, Migrationen, Ledgeränderungen, OAuth-Zustimmungen, Uploads, LIVE-Streams, OBS-Schreibaktionen, Commerce- oder Billing-Aktionen.'
    'Migration 026 bleibt Produktionsfreigabeblocker.'
  )
  Set-Content -LiteralPath $testReportFile -Value $lines -Encoding UTF8
  Write-Host "Zentraler Testbericht geschrieben: $testReportFile"
}

function Invoke-FullLocalTestMode {
  $regressionState = 'FAIL'
  try { Invoke-SystemCheck; $regressionState = 'PASS' } catch { Write-Host "Regression: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Invoke-PostgresCheck } catch { Write-Host "PostgreSQL-Prüfung: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { $script:lastNormalUserLifecycleState = Invoke-NormalUserLifecycle } catch { $script:lastNormalUserLifecycleState = 'BLOCKED/FAIL'; Write-Host "Normalbenutzer-Lifecycle: BLOCKED/FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Invoke-NativeMediaCheck } catch { Write-Host "Native Medienprüfung: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Show-LocalStatus } catch { Write-Host "Website-Status: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Invoke-LocalQualityScript 'test-browser-quality.mjs' 'Playwright/axe-core' | Out-Null } catch { Write-Host "Playwright/axe-core: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Invoke-LocalQualityScript 'measure-local-lighthouse.mjs' 'Lighthouse' | Out-Null } catch { Write-Host "Lighthouse: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Invoke-LauncherCheck } catch { Write-Host "Launcherprüfung: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Invoke-ObsCheck } catch { Write-Host "OBS-Prüfung: FAIL – $($_.Exception.Message)" -ForegroundColor Yellow }
  Invoke-MobilePreparation
  Write-LocalTestReport $regressionState
  Write-Host 'Vollständiger lokaler Testmodus beendet; unabhängige Warnungen wurden nicht verschwiegen.'
}

function Invoke-GuidedSetup {
  Write-Host 'Geführter Gesamtmodus 14.17 – nur lokale, ausdrücklich bestätigte Schritte.' -ForegroundColor Cyan
  if (-not (Test-LocalPostgresReady)) {
    if ((Read-Host 'Vorhandenen lokalen PostgreSQL-Cluster auf 127.0.0.1:64549 starten? Bitte JA eingeben') -eq 'JA') {
      try { Start-ExistingLocalPostgres } catch { Write-Host "PostgreSQL: $($_.Exception.Message)" -ForegroundColor Yellow }
    } else { Write-Host 'PostgreSQL-Start übersprungen.' }
  } else { Write-Host 'PostgreSQL ist bereits bereit; kein Neustart.' }
  try { Invoke-DurableSchemaPreflight } catch { Write-Host "Schema-Preflight: $($_.Exception.Message)" -ForegroundColor Yellow }
  try { Start-ManagedWebsite } catch { Write-Host "Website-Start: $($_.Exception.Message)" -ForegroundColor Yellow }
  Show-LocalStatus
  Invoke-NativeMediaCheck
  Invoke-LauncherCheck
  Invoke-ObsCheck
  Invoke-MobilePreparation
  Write-LocalTestReport 'NOT TESTED: vollständige Regression separat über Menü 1'
  Write-Host 'Persönliche Schritte bleiben offen: Admin-Anmeldung, Provider-OAuth, Launcher-Geräteprüfung, OBS-Handshake und iPhone nach LAN-Freigabe.'
}

function Read-MenuChoice {
  Write-Host 'Auswahl: ' -NoNewline
  try {
    $line = [Console]::ReadLine()
    if ($null -eq $line) { return '0' }
    return $line.Trim()
  } catch { return '0' }
}

function Show-Menu {
  do {
    Write-Host ''
    Write-Host 'CFS ZOCKT WEBSITE 3 – ZENTRALE LOKALE EINRICHTUNG 14.17' -ForegroundColor Cyan
    Write-Host '1 Systemprüfung / vollständige Regression'
    Write-Host '2 PostgreSQL 18.6 Backup + Restore (isoliert; Opt-in)'
    Write-Host '3 Schemafreigabe anzeigen (keine Anwendung)'
    Write-Host '4 Dauerhafte lokale Schemaeinrichtung vorbereiten (keine Anwendung)'
    Write-Host '5 Website starten'
    Write-Host '6 Website öffnen'
    Write-Host '7 Website Studio öffnen'
    Write-Host '8 Creator-Werkzeuge öffnen'
    Write-Host '9 Shop-Verwaltung öffnen'
    Write-Host '10 Plattformassistent (DPAPI; keine automatische OAuth-Zustimmung)'
    Write-Host '11 Launcher read-only prüfen'
    Write-Host '12 OBS read-only prüfen'
    Write-Host '13 Systemstatus anzeigen'
    Write-Host '14 Website kontrolliert beenden'
    Write-Host '15 Vorhandenen PostgreSQL-Cluster prüfen/starten'
    Write-Host '16 Native Medienverarbeitung prüfen'
    Write-Host '17 Vollständigen lokalen Testmodus ausführen'
    Write-Host '18 Mobile Prüfung vorbereiten'
    Write-Host '19 Zentralen Testbericht erzeugen'
    Write-Host '20 Geführten Gesamtmodus ausführen'
    Write-Host '21 Playwright/axe-core lokal prüfen'
    Write-Host '22 Lighthouse lokal messen'
    Write-Host '23 Lokales Backup und isolierten Restore prüfen'
    Write-Host '24 PostgreSQL kontrolliert beenden'
    Write-Host '25 30-Minuten-Stabilitätstest mit lokaler Datenbank'
    Write-Host '26 Autorisierten Render-Datenbankexport ausführen (Opt-in)'
    Write-Host '27 Lokalen Creator-End-to-End-Test ausführen'
    Write-Host '28 Authentifizierte Browserabnahme ausführen (lokal; Schema-Guard)'
    Write-Host '29 Billing-Sicherheitslauf ausführen (lokal; Checkout gesperrt)'
    Write-Host '0 Beenden'
    $choice = Read-MenuChoice
    try {
      switch ($choice) {
        '1' { Invoke-SystemCheck }
        '2' { Invoke-Pg18Acceptance }
        '3' { Show-SchemaPreview }
        '4' { Invoke-DurableSchemaPreflight }
        '5' { Start-ManagedWebsite }
        '6' { Open-LocalPage '/' }
        '7' { Open-LocalPage '/pages/website-studio.html' }
        '8' { Open-LocalPage '/pages/creator-suite.html' }
        '9' { Open-LocalPage '/pages/shop-admin.html' }
        '10' { Invoke-PlatformConfigurator }
        '11' { Invoke-LauncherCheck }
        '12' { Invoke-ObsCheck }
        '13' { Show-LocalStatus }
        '14' { Stop-ManagedWebsite }
        '15' {
          if ((Read-Host 'Vorhandenen lokalen PostgreSQL-Cluster starten? Bitte JA eingeben') -eq 'JA') { Start-ExistingLocalPostgres } else { Write-Host 'PostgreSQL-Start übersprungen.' }
        }
        '16' { Invoke-NativeMediaCheck }
        '17' { Invoke-FullLocalTestMode }
        '18' { Invoke-MobilePreparation }
        '19' { Write-LocalTestReport }
        '20' { Invoke-GuidedSetup }
        '21' { Invoke-LocalQualityScript 'test-browser-quality.mjs' 'Playwright/axe-core' | Out-Null }
        '22' { Invoke-LocalQualityScript 'measure-local-lighthouse.mjs' 'Lighthouse' | Out-Null }
        '23' { Invoke-LocalTargetBackupRestore }
        '24' { Stop-ExistingLocalPostgres }
        '25' { Invoke-ThirtyMinuteStability }
        '26' { Invoke-InteractiveRenderPostgresExport }
        '27' { Invoke-CreatorE2E }
        '28' { Invoke-AuthenticatedBrowser }
        '29' { Invoke-BillingSafetyE2E }
        '0' { return }
        default { Write-Host 'Ungültige Auswahl.' }
      }
    } catch { Write-Host "ABGEBROCHEN: $($_.Exception.Message)" -ForegroundColor Yellow }
  } while ($true)
}

if (-not ($SystemCheck -or $RunPg18 -or $StartPostgres -or $SchemaPreview -or $SchemaPreflight -or $StartWebsite -or $OpenWebsite -or $OpenStudio -or $OpenCreator -or $OpenShop -or $ConfigurePlatforms -or $CheckLauncher -or $CheckObs -or $CheckNativeMedia -or $RunBrowserQuality -or $RunLighthouse -or $RunCreatorE2E -or $RunAuthenticatedBrowser -or $RunBillingSafetyE2E -or $RunLocalTestMode -or $RunThirtyMinuteStability -or $PrepareMobile -or $GuidedSetup -or $WriteTestReport -or $ShowStatus -or $StopWebsite -or $BackupLocalTargetRestore -or $ExportRenderPostgres -or $StopPostgres)) {
  Show-Menu
  exit 0
}

try {
  if ($SystemCheck) { Invoke-SystemCheck }
  if ($RunPg18) { Invoke-Pg18Acceptance }
  if ($StopPostgres) { Stop-ExistingLocalPostgres }
  if ($StartPostgres) { Start-ExistingLocalPostgres }
  if ($SchemaPreview) { Show-SchemaPreview }
  if ($SchemaPreflight) { Invoke-DurableSchemaPreflight }
  if ($StopWebsite) { Stop-ManagedWebsite }
  if ($StartWebsite) { Start-ManagedWebsite }
  if ($OpenWebsite) { Open-LocalPage '/' }
  if ($OpenStudio) { Open-LocalPage '/pages/website-studio.html' }
  if ($OpenCreator) { Open-LocalPage '/pages/creator-suite.html' }
  if ($OpenShop) { Open-LocalPage '/pages/shop-admin.html' }
  if ($ConfigurePlatforms) { Invoke-PlatformConfigurator }
  if ($CheckLauncher) { Invoke-LauncherCheck }
  if ($CheckObs) { Invoke-ObsCheck }
  if ($CheckNativeMedia) { Invoke-NativeMediaCheck }
  if ($RunBrowserQuality) { Invoke-LocalQualityScript 'test-browser-quality.mjs' 'Playwright/axe-core' | Out-Null }
  if ($RunLighthouse) { Invoke-LocalQualityScript 'measure-local-lighthouse.mjs' 'Lighthouse' | Out-Null }
  if ($RunCreatorE2E) { Invoke-CreatorE2E }
  if ($RunAuthenticatedBrowser) { Invoke-AuthenticatedBrowser }
  if ($RunBillingSafetyE2E) { Invoke-BillingSafetyE2E }
  if ($RunLocalTestMode) { Invoke-FullLocalTestMode }
  if ($RunThirtyMinuteStability) { Invoke-ThirtyMinuteStability }
  if ($PrepareMobile) { Invoke-MobilePreparation }
  if ($GuidedSetup) { Invoke-GuidedSetup }
  if ($WriteTestReport) { Write-LocalTestReport }
  if ($ShowStatus) { Show-LocalStatus }
  if ($BackupLocalTargetRestore) { Invoke-LocalTargetBackupRestore }
  if ($ExportRenderPostgres) { Invoke-RenderPostgresExport }
} catch {
  # Force a non-zero status for callers that launch this script through a
  # second powershell.exe. Do not attempt cleanup or process termination here;
  # the caller decides which verified managed process may be controlled.
  [Console]::Error.WriteLine([string]$_.Exception.Message)
  exit 1
}

[CmdletBinding()]
param(
  [ValidateSet("Twitch", "YouTube", "TikTok", "Instagram", "Discord", "Facebook", "PlayStation", "Launcher", "OBS", "E-Mail")]
  [string[]]$Platforms = @("Twitch", "YouTube", "TikTok", "Instagram", "Discord", "Facebook", "PlayStation", "Launcher", "OBS", "E-Mail"),
  [ValidateSet("Twitch", "YouTube", "TikTok", "Instagram", "Discord", "Facebook", "PlayStation", "Launcher", "OBS", "E-Mail")]
  [string[]]$SkipPlatforms = @(),
  [switch]$NoBrowser,
  [switch]$ShowMobileLanPreparation
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runtimeRoot = Join-Path $env:TEMP "cfs-zockt-pg18-local-14-9-runtime"
$configRoot = Join-Path $env:LOCALAPPDATA "CFS-Zockt"
$configFile = Join-Path $configRoot "platform-config.xml"
$legacyConfigFile = Join-Path $runtimeRoot "twitch-local-config.xml"
$stateFile = Join-Path $runtimeRoot "runtime-state.json"
$dbPasswordFile = Join-Path $runtimeRoot "initdb-password.txt"
$serverOut = Join-Path $runtimeRoot "website.stdout.log"
$serverErr = Join-Path $runtimeRoot "website.stderr.log"
$webPort = 10001
$pgPort = 64549
$localBase = "http://localhost:$webPort"
$localIpBase = "http://127.0.0.1:$webPort"

if (-not (Test-Path -LiteralPath $runtimeRoot -PathType Container)) { throw "Lokales Runtime-Verzeichnis fehlt: $runtimeRoot" }
if (-not (Test-Path -LiteralPath $dbPasswordFile -PathType Leaf)) { throw "Lokales PostgreSQL-Passwort fehlt: $dbPasswordFile" }
New-Item -ItemType Directory -Path $configRoot -Force | Out-Null

function Convert-SecureStringToPlain([System.Security.SecureString]$Value) {
  if ($null -eq $Value) { return "" }
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function New-LocalKey { return ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")) }
function Get-ProcessEnvironmentValue([string]$Name) { return [Environment]::GetEnvironmentVariable($Name, "Process") }
function Set-ProcessEnvironmentValue([string]$Name, [string]$Value) { Set-Item -Path ("Env:" + $Name) -Value $Value }

function Read-StoredConfig([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
  try { return Import-Clixml -LiteralPath $Path -ErrorAction Stop } catch { return $null }
}

function Get-StoredPlain([object]$Config, [string]$Name) {
  if ($null -eq $Config -or $null -eq $Config.PSObject.Properties[$Name]) { return "" }
  $value = $Config.PSObject.Properties[$Name].Value
  if ($value -is [System.Security.SecureString]) { return Convert-SecureStringToPlain $value }
  return [string]$value
}

function Read-Secret([string]$Label, [string]$Stored, [string]$EnvironmentName) {
  if (-not [string]::IsNullOrWhiteSpace($Stored)) { return $Stored }
  $fromEnvironment = Get-ProcessEnvironmentValue $EnvironmentName
  if (-not [string]::IsNullOrWhiteSpace($fromEnvironment)) { return $fromEnvironment }
  $secure = Read-Host "$Label (verborgen; Enter beendet den Schritt)" -AsSecureString
  $plain = Convert-SecureStringToPlain $secure
  if ([string]::IsNullOrWhiteSpace($plain)) { throw "$Label wurde nicht gesetzt." }
  return $plain
}

function Read-OptionalSecret([string]$Label, [string]$Stored, [string]$EnvironmentName) {
  if (-not [string]::IsNullOrWhiteSpace($Stored)) { return $Stored }
  $fromEnvironment = Get-ProcessEnvironmentValue $EnvironmentName
  if (-not [string]::IsNullOrWhiteSpace($fromEnvironment)) { return $fromEnvironment }
  $secure = Read-Host "$Label (optional, verborgen; Enter überspringt)" -AsSecureString
  return Convert-SecureStringToPlain $secure
}

function Read-Text([string]$Label, [string]$Stored, [string]$EnvironmentName, [bool]$Required) {
  if (-not [string]::IsNullOrWhiteSpace($Stored)) { return $Stored }
  $fromEnvironment = Get-ProcessEnvironmentValue $EnvironmentName
  if (-not [string]::IsNullOrWhiteSpace($fromEnvironment)) { return $fromEnvironment }
  $value = Read-Host "$Label (Enter überspringt)"
  if ($Required -and [string]::IsNullOrWhiteSpace($value)) { throw "$Label wurde nicht gesetzt." }
  return [string]$value
}

function Protect-ConfigFile([string]$Path) {
  $acl = Get-Acl -LiteralPath $Path
  $acl.SetAccessRuleProtection($true, $false)
  $identity = "$env:USERDOMAIN\$env:USERNAME"
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($identity, "FullControl", "Allow")
  $acl.SetAccessRule($rule)
  Set-Acl -LiteralPath $Path -AclObject $acl
}

function Get-ListeningProcessId([int]$Port) {
  $lines = @(netstat.exe -ano -p tcp 2>$null | Select-String (":$Port\s"))
  foreach ($line in $lines) {
    $parts = ($line.Line.Trim() -split "\s+")
    if ($parts.Count -ge 5 -and $parts[3] -match "(?i)LISTENING|ABH.R|ÉCOUTE") { return [int]$parts[-1] }
  }
  return $null
}

function Get-ProcessCommandLine([int]$Id) {
  try { return (Get-CimInstance Win32_Process -Filter "ProcessId = $Id" -ErrorAction Stop).CommandLine } catch { return "" }
}

function Test-ManagedWebsiteProcess([int]$Id) {
  if ($Id -le 0) { return $false }
  $process = Get-Process -Id $Id -ErrorAction SilentlyContinue
  if ($null -eq $process -or $process.ProcessName -ne "node") { return $false }
  $commandLine = Get-ProcessCommandLine $Id
  return $commandLine -match "scripts[\\/]start\.js" -and $commandLine -like "*$repoRoot*"
}

function Get-Json([string]$Uri) {
  try { return Invoke-RestMethod -Uri $Uri -TimeoutSec 3 -ErrorAction Stop } catch { return $null }
}

function Test-WebsiteReady {
  $health = Get-Json "$localBase/api/ready"
  if ($null -eq $health -or $health.ok -ne $true) { $health = Get-Json "$localIpBase/api/ready" }
  return $health -ne $null -and $health.ok -eq $true -and $health.checks.database.connected -eq $true
}

function Test-PostgresReady {
  $password = (Get-Content -LiteralPath $dbPasswordFile -Raw).Trim()
  $env:PGPASSWORD = $password
  & "C:\Program Files\PostgreSQL\18\bin\pg_isready.exe" -h 127.0.0.1 -p $pgPort -U cfs_local_14_9 2>$null | Out-Null
  $ready = $LASTEXITCODE -eq 0
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  return $ready
}

function Write-RuntimeState([int]$ServerPid) {
  $old = if (Test-Path -LiteralPath $stateFile -PathType Leaf) { Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json } else { $null }
  $postgresPid = if ($null -ne $old -and $old.postgres_pid) { [int]$old.postgres_pid } else { $null }
  @{
    server_pid = $ServerPid; postgres_pid = $postgresPid; postgres_port = $pgPort; pg_port = $pgPort;
    web_port = $webPort; host = "localhost"; callback = "http://localhost:$webPort/auth/twitch/callback";
    runtime_root = $runtimeRoot; data_dir = Join-Path $runtimeRoot "data";
    generated_at = (Get-Date).ToUniversalTime().ToString("o")
  } | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding UTF8
}

function Start-OrReuseWebsite([hashtable]$Desired) {
  $listener = Get-ListeningProcessId $webPort
  $ready = Test-WebsiteReady
  if ($ready -and $listener) {
    $currentStatus = Get-Json "$localBase/api/integrations/status"
    $matches = $null -ne $currentStatus
    foreach ($key in @("twitch", "youtube", "tiktok", "instagram", "discord", "facebook", "playstation", "launcher", "obs", "email")) {
      $currentValue = $currentStatus.integrations.$key
      if ($null -ne $Desired[$key] -and (($Desired[$key] -eq $true -and $null -eq $currentValue) -or ($null -ne $currentValue -and $currentValue -ne $Desired[$key]))) { $matches = $false }
    }
    if (-not $Desired.force_restart -and $matches -and ((Test-ManagedWebsiteProcess $listener) -or $listener -eq [int]$script:previousServerPid -or ($null -ne $currentStatus -and $currentStatus.integrations.twitch -eq $true))) {
      Write-RuntimeState $listener
      Write-Output "Bereite Website auf Port $webPort wiederverwendet; kein fremder Prozess wurde beendet."
      return
    }
    throw "Port $webPort ist durch einen nicht verifizierten Prozess belegt; dieser Prozess wurde nicht beendet."
  }
  if ($listener) {
    if (-not (Test-ManagedWebsiteProcess $listener) -and $listener -ne [int]$script:previousServerPid) {
      throw "Port $webPort ist durch einen nicht verifizierten Prozess belegt; dieser Prozess wurde nicht beendet."
    }
    Stop-Process -Id $listener -Force -ErrorAction Stop
    Start-Sleep -Milliseconds 500
  }
  $server = Start-Process -FilePath "node.exe" -ArgumentList "scripts/start.js" -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $serverOut -RedirectStandardError $serverErr
  for ($attempt = 0; $attempt -lt 80; $attempt++) {
    if (Test-WebsiteReady) { Write-RuntimeState $server.Id; return }
    Start-Sleep -Milliseconds 250
  }
  throw "Lokale Website wurde nicht bereit; siehe lokale Logdatei $serverErr"
}

$previousServerPid = $null
if (Test-Path -LiteralPath $stateFile -PathType Leaf) {
  try { $previousServerPid = [int](Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json).server_pid } catch { $previousServerPid = $null }
}
$script:previousServerPid = $previousServerPid

$stored = Read-StoredConfig $configFile
if ($null -eq $stored) { $stored = Read-StoredConfig $legacyConfigFile }
$selected = @($Platforms | Where-Object { $SkipPlatforms -notcontains $_ } | Select-Object -Unique)

# Migrate the field names used by configure-local-twitch.ps1 without exposing
# or rewriting the DPAPI-protected values in cleartext storage.
if ($null -ne $stored -and $null -eq $stored.PSObject.Properties["TwitchClientId"] -and $null -ne $stored.PSObject.Properties["ClientId"]) {
  Add-Member -InputObject $stored -NotePropertyName TwitchClientId -NotePropertyValue $stored.ClientId
  Add-Member -InputObject $stored -NotePropertyName TwitchClientSecret -NotePropertyValue $stored.ClientSecret
}

$sessionSecret = Get-StoredPlain $stored "SessionSecret"
$providerTokenKey = Get-StoredPlain $stored "ProviderTokenKey"
if ($sessionSecret.Length -lt 32) { $sessionSecret = Get-ProcessEnvironmentValue "SESSION_SECRET" }
if ($providerTokenKey.Length -lt 32) { $providerTokenKey = Get-ProcessEnvironmentValue "PROVIDER_TOKEN_KEY" }
if ($sessionSecret.Length -lt 32) { $sessionSecret = New-LocalKey }
if ($providerTokenKey.Length -lt 32) { $providerTokenKey = New-LocalKey }

$twitchClientId = Get-StoredPlain $stored "TwitchClientId"
$twitchClientSecret = Get-StoredPlain $stored "TwitchClientSecret"
$youtubeClientId = Get-StoredPlain $stored "YouTubeClientId"
$youtubeClientSecret = Get-StoredPlain $stored "YouTubeClientSecret"
$youtubeApiKey = Get-StoredPlain $stored "YouTubeApiKey"
$tiktokClientKey = Get-StoredPlain $stored "TikTokClientKey"
$tiktokClientSecret = Get-StoredPlain $stored "TikTokClientSecret"
$instagramAppId = Get-StoredPlain $stored "InstagramAppId"
$instagramAppSecret = Get-StoredPlain $stored "InstagramAppSecret"
$facebookAppId = Get-StoredPlain $stored "FacebookAppId"
$facebookAppSecret = Get-StoredPlain $stored "FacebookAppSecret"
$facebookPageId = Get-StoredPlain $stored "FacebookPageId"
$discordGuildId = Get-StoredPlain $stored "DiscordGuildId"
$mailResendApiKey = Get-StoredPlain $stored "ResendApiKey"
$mailFrom = Get-StoredPlain $stored "MailFrom"
$launcherSigningSecret = Get-StoredPlain $stored "LauncherDeviceSigningSecret"
$playStationProvider = Get-StoredPlain $stored "PlayStationProvider"
$playStationClientId = Get-StoredPlain $stored "PlayStationClientId"
$obsWebsocketUrl = Get-StoredPlain $stored "OBSWebsocketUrl"

if ([string]::IsNullOrWhiteSpace($mailResendApiKey)) { $mailResendApiKey = Get-ProcessEnvironmentValue "RESEND_API_KEY" }
if ([string]::IsNullOrWhiteSpace($mailFrom)) { $mailFrom = Get-ProcessEnvironmentValue "MAIL_FROM" }
if ([string]::IsNullOrWhiteSpace($launcherSigningSecret)) { $launcherSigningSecret = Get-ProcessEnvironmentValue "LAUNCHER_DEVICE_SIGNING_SECRET" }
if ([string]::IsNullOrWhiteSpace($playStationProvider)) { $playStationProvider = Get-ProcessEnvironmentValue "PSN_PROVIDER" }
if ([string]::IsNullOrWhiteSpace($playStationClientId)) { $playStationClientId = Get-ProcessEnvironmentValue "PSN_CLIENT_ID" }
if ([string]::IsNullOrWhiteSpace($obsWebsocketUrl)) { $obsWebsocketUrl = Get-ProcessEnvironmentValue "OBS_WEBSOCKET_URL" }
if ([string]::IsNullOrWhiteSpace($obsWebsocketUrl)) { $obsWebsocketUrl = Get-ProcessEnvironmentValue "OBS_WS_URL" }
if ([string]::IsNullOrWhiteSpace($facebookAppId)) { $facebookAppId = Get-ProcessEnvironmentValue "FACEBOOK_APP_ID" }
if ([string]::IsNullOrWhiteSpace($facebookAppSecret)) { $facebookAppSecret = Get-ProcessEnvironmentValue "FACEBOOK_APP_SECRET" }
if ([string]::IsNullOrWhiteSpace($facebookPageId)) { $facebookPageId = Get-ProcessEnvironmentValue "FACEBOOK_PAGE_ID" }

if ($selected -contains "Twitch") {
  $twitchClientId = Read-Secret "Twitch Client-ID" $twitchClientId "TWITCH_CLIENT_ID"
  $twitchClientSecret = Read-Secret "Twitch Client-Secret" $twitchClientSecret "TWITCH_CLIENT_SECRET"
  if ($twitchClientId -notmatch '^[A-Za-z0-9]{10,80}$') { throw "Die Twitch Client-ID hat nicht das erwartete Format." }
}
if ($selected -contains "YouTube") {
  $youtubeClientId = Read-Secret "YouTube OAuth Client-ID" $youtubeClientId "YOUTUBE_CLIENT_ID"
  $youtubeClientSecret = Read-Secret "YouTube OAuth Client-Secret" $youtubeClientSecret "YOUTUBE_CLIENT_SECRET"
  $youtubeApiKey = Read-OptionalSecret "YouTube API-Key für öffentliche Daten" $youtubeApiKey "YOUTUBE_API_KEY"
}
if ($selected -contains "TikTok") {
  $tiktokClientKey = Read-Secret "TikTok Client-Key" $tiktokClientKey "TIKTOK_CLIENT_KEY"
  $tiktokClientSecret = Read-Secret "TikTok Client-Secret" $tiktokClientSecret "TIKTOK_CLIENT_SECRET"
}
if ($selected -contains "Instagram") {
  $instagramAppId = Read-Secret "Instagram App-ID" $instagramAppId "INSTAGRAM_APP_ID"
  $instagramAppSecret = Read-Secret "Instagram App-Secret" $instagramAppSecret "INSTAGRAM_APP_SECRET"
  if ($instagramAppId -notmatch '^[0-9]{5,32}$') { throw "Die Instagram App-ID hat nicht das erwartete Format." }
}
if ($selected -contains "Facebook") {
  $facebookAppId = Read-Secret "Facebook/Meta App-ID" $facebookAppId "FACEBOOK_APP_ID"
  $facebookAppSecret = Read-Secret "Facebook/Meta App-Secret" $facebookAppSecret "FACEBOOK_APP_SECRET"
  $facebookPageId = Read-Text "Facebook Page-ID (optional; leer = erste berechtigte Page)" $facebookPageId "FACEBOOK_PAGE_ID" $false
  if ($facebookAppId -notmatch '^[0-9]{5,32}$') { throw "Die Facebook/Meta App-ID hat nicht das erwartete Format." }
  if (-not [string]::IsNullOrWhiteSpace($facebookPageId) -and $facebookPageId -notmatch '^\d{5,40}$') { throw "Die Facebook Page-ID hat nicht das erwartete Format." }
}
if ($selected -contains "Discord") {
  $discordGuildId = Read-Text "Discord Guild-ID für das öffentliche Widget" $discordGuildId "DISCORD_GUILD_ID" $true
  if ($discordGuildId -notmatch '^\d{5,25}$') { throw "Die Discord Guild-ID hat nicht das erwartete Format." }
}

if ($selected -contains "E-Mail") {
  # The existing implementation uses an optional Resend relay. This assistant
  # only stores/reuses local configuration and never sends an email.
  $mailResendApiKey = Read-OptionalSecret "Resend API-Key (optional)" $mailResendApiKey "RESEND_API_KEY"
  $mailFrom = Read-Text "MAIL_FROM Absender (optional)" $mailFrom "MAIL_FROM" $false
}
if ($selected -contains "OBS" -and -not [string]::IsNullOrWhiteSpace($obsWebsocketUrl)) {
  if ($obsWebsocketUrl -notmatch '^(?i:ws|wss)://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(/.*)?$') {
    throw "OBS wird nur gegen einen lokalen ws/wss-Endpunkt vorbereitet. Keine externe OBS-Adresse wird gespeichert."
  }
}

[pscustomobject]@{
  Version = 3
  TwitchClientId = (ConvertTo-SecureString $twitchClientId -AsPlainText -Force)
  TwitchClientSecret = (ConvertTo-SecureString $twitchClientSecret -AsPlainText -Force)
  YouTubeClientId = (ConvertTo-SecureString $youtubeClientId -AsPlainText -Force)
  YouTubeClientSecret = (ConvertTo-SecureString $youtubeClientSecret -AsPlainText -Force)
  YouTubeApiKey = (ConvertTo-SecureString $youtubeApiKey -AsPlainText -Force)
  TikTokClientKey = (ConvertTo-SecureString $tiktokClientKey -AsPlainText -Force)
  TikTokClientSecret = (ConvertTo-SecureString $tiktokClientSecret -AsPlainText -Force)
  InstagramAppId = (ConvertTo-SecureString $instagramAppId -AsPlainText -Force)
  InstagramAppSecret = (ConvertTo-SecureString $instagramAppSecret -AsPlainText -Force)
  FacebookAppId = (ConvertTo-SecureString $facebookAppId -AsPlainText -Force)
  FacebookAppSecret = (ConvertTo-SecureString $facebookAppSecret -AsPlainText -Force)
  FacebookPageId = $facebookPageId
  SessionSecret = (ConvertTo-SecureString $sessionSecret -AsPlainText -Force)
  ProviderTokenKey = (ConvertTo-SecureString $providerTokenKey -AsPlainText -Force)
  DiscordGuildId = $discordGuildId
  ResendApiKey = (ConvertTo-SecureString $mailResendApiKey -AsPlainText -Force)
  MailFrom = $mailFrom
  LauncherDeviceSigningSecret = (ConvertTo-SecureString $launcherSigningSecret -AsPlainText -Force)
  PlayStationProvider = $playStationProvider
  PlayStationClientId = $playStationClientId
  OBSWebsocketUrl = $obsWebsocketUrl
  TwitchRedirectUri = "http://localhost:$webPort/auth/twitch/callback"
  TikTokRedirectUri = "http://localhost:$webPort/api/auth/tiktok/callback"
  YouTubeRedirectUri = "http://localhost:$webPort/auth/youtube/callback"
  InstagramRedirectUri = "http://localhost:$webPort/auth/instagram/callback"
  FacebookRedirectUri = "http://localhost:$webPort/auth/facebook/callback"
} | Export-Clixml -LiteralPath $configFile -Force
Protect-ConfigFile $configFile

$dbPassword = (Get-Content -LiteralPath $dbPasswordFile -Raw).Trim()
Set-ProcessEnvironmentValue "DATABASE_URL" "postgresql://cfs_local_14_9:$dbPassword@127.0.0.1:$pgPort/postgres"
Set-ProcessEnvironmentValue "DATABASE_SSL" "false"
Set-ProcessEnvironmentValue "CFS_CI_DATABASE_ACCEPTANCE" "yes"
Set-ProcessEnvironmentValue "CFS_CI_ADMIN_EMAILS" "admin-14-9@example.test"
Set-ProcessEnvironmentValue "SESSION_SECRET" $sessionSecret
Set-ProcessEnvironmentValue "PROVIDER_TOKEN_KEY" $providerTokenKey
Set-ProcessEnvironmentValue "APP_BASE_URL" $localBase
Set-ProcessEnvironmentValue "HOST" "127.0.0.1"
Set-ProcessEnvironmentValue "PORT" "$webPort"
Set-ProcessEnvironmentValue "NODE_ENV" "development"
Set-ProcessEnvironmentValue "MIGRATION_BASELINE_ON_START" "no"
Set-ProcessEnvironmentValue "ASSET_UPLOAD_ROOT" (Join-Path $runtimeRoot "uploads")
Set-ProcessEnvironmentValue "ASSET_STORAGE_PROVIDER" "local"
Set-ProcessEnvironmentValue "DISCORD_WIDGET_ENABLED" "true"

if (-not [string]::IsNullOrWhiteSpace($twitchClientId)) { Set-ProcessEnvironmentValue "TWITCH_CLIENT_ID" $twitchClientId }
if (-not [string]::IsNullOrWhiteSpace($twitchClientSecret)) { Set-ProcessEnvironmentValue "TWITCH_CLIENT_SECRET" $twitchClientSecret }
Set-ProcessEnvironmentValue "TWITCH_REDIRECT_URI" "http://localhost:$webPort/auth/twitch/callback"
Set-ProcessEnvironmentValue "TWITCH_EVENTSUB_SECRET" ""
Set-ProcessEnvironmentValue "TWITCH_EVENTSUB_INGESTION_ENABLED" "false"
Set-ProcessEnvironmentValue "TWITCH_EVENTSUB_CHAT_RETENTION_DAYS" "7"
if (-not [string]::IsNullOrWhiteSpace($youtubeClientId)) { Set-ProcessEnvironmentValue "YOUTUBE_CLIENT_ID" $youtubeClientId }
if (-not [string]::IsNullOrWhiteSpace($youtubeClientSecret)) { Set-ProcessEnvironmentValue "YOUTUBE_CLIENT_SECRET" $youtubeClientSecret }
if (-not [string]::IsNullOrWhiteSpace($youtubeApiKey)) { Set-ProcessEnvironmentValue "YOUTUBE_API_KEY" $youtubeApiKey }
Set-ProcessEnvironmentValue "YOUTUBE_REDIRECT_URI" "http://localhost:$webPort/auth/youtube/callback"
if (-not [string]::IsNullOrWhiteSpace($tiktokClientKey)) { Set-ProcessEnvironmentValue "TIKTOK_CLIENT_KEY" $tiktokClientKey }
if (-not [string]::IsNullOrWhiteSpace($tiktokClientSecret)) { Set-ProcessEnvironmentValue "TIKTOK_CLIENT_SECRET" $tiktokClientSecret }
Set-ProcessEnvironmentValue "TIKTOK_REDIRECT_URI" "http://localhost:$webPort/api/auth/tiktok/callback"
if (-not [string]::IsNullOrWhiteSpace($instagramAppId)) { Set-ProcessEnvironmentValue "INSTAGRAM_APP_ID" $instagramAppId }
if (-not [string]::IsNullOrWhiteSpace($instagramAppSecret)) { Set-ProcessEnvironmentValue "INSTAGRAM_APP_SECRET" $instagramAppSecret }
Set-ProcessEnvironmentValue "INSTAGRAM_REDIRECT_URI" "http://localhost:$webPort/auth/instagram/callback"
if (-not [string]::IsNullOrWhiteSpace($facebookAppId)) { Set-ProcessEnvironmentValue "FACEBOOK_APP_ID" $facebookAppId }
if (-not [string]::IsNullOrWhiteSpace($facebookAppSecret)) { Set-ProcessEnvironmentValue "FACEBOOK_APP_SECRET" $facebookAppSecret }
if (-not [string]::IsNullOrWhiteSpace($facebookPageId)) { Set-ProcessEnvironmentValue "FACEBOOK_PAGE_ID" $facebookPageId }
Set-ProcessEnvironmentValue "FACEBOOK_REDIRECT_URI" "http://localhost:$webPort/auth/facebook/callback"
if (-not [string]::IsNullOrWhiteSpace($discordGuildId)) { Set-ProcessEnvironmentValue "DISCORD_GUILD_ID" $discordGuildId }
if (-not [string]::IsNullOrWhiteSpace($mailResendApiKey)) { Set-ProcessEnvironmentValue "RESEND_API_KEY" $mailResendApiKey }
if (-not [string]::IsNullOrWhiteSpace($mailFrom)) { Set-ProcessEnvironmentValue "MAIL_FROM" $mailFrom }
if (-not [string]::IsNullOrWhiteSpace($launcherSigningSecret)) { Set-ProcessEnvironmentValue "LAUNCHER_DEVICE_SIGNING_SECRET" $launcherSigningSecret }
if (-not [string]::IsNullOrWhiteSpace($playStationProvider)) { Set-ProcessEnvironmentValue "PSN_PROVIDER" $playStationProvider }
if (-not [string]::IsNullOrWhiteSpace($playStationClientId)) { Set-ProcessEnvironmentValue "PSN_CLIENT_ID" $playStationClientId }
if (-not [string]::IsNullOrWhiteSpace($obsWebsocketUrl)) { Set-ProcessEnvironmentValue "OBS_WEBSOCKET_URL" $obsWebsocketUrl }
Set-ProcessEnvironmentValue "OBS_WRITE_ENABLED" "false"
Set-ProcessEnvironmentValue "TWITCH_PUBLISHING_ENABLED" "false"
Set-ProcessEnvironmentValue "TWITCH_STREAMING_ENABLED" "false"
Set-ProcessEnvironmentValue "PROVIDER_PUBLISHING_ENABLED" "false"

if (-not (Test-PostgresReady)) { throw "Lokales PostgreSQL auf 127.0.0.1:$pgPort ist nicht bereit." }
$desiredStatus = @{
  twitch = (-not [string]::IsNullOrWhiteSpace($twitchClientId) -and -not [string]::IsNullOrWhiteSpace($twitchClientSecret))
  youtube = ((-not [string]::IsNullOrWhiteSpace($youtubeClientId) -and -not [string]::IsNullOrWhiteSpace($youtubeClientSecret)) -or -not [string]::IsNullOrWhiteSpace($youtubeApiKey))
  tiktok = (-not [string]::IsNullOrWhiteSpace($tiktokClientKey) -and -not [string]::IsNullOrWhiteSpace($tiktokClientSecret))
  instagram = (-not [string]::IsNullOrWhiteSpace($instagramAppId) -and -not [string]::IsNullOrWhiteSpace($instagramAppSecret))
  facebook = (-not [string]::IsNullOrWhiteSpace($facebookAppId) -and -not [string]::IsNullOrWhiteSpace($facebookAppSecret))
  discord = (-not [string]::IsNullOrWhiteSpace($discordGuildId))
  facebook = $false
  playstation = (-not [string]::IsNullOrWhiteSpace($playStationProvider) -and -not [string]::IsNullOrWhiteSpace($playStationClientId))
  launcher = (-not [string]::IsNullOrWhiteSpace($launcherSigningSecret))
  obs = (-not [string]::IsNullOrWhiteSpace($obsWebsocketUrl))
  email = (-not [string]::IsNullOrWhiteSpace($mailResendApiKey) -and -not [string]::IsNullOrWhiteSpace($mailFrom))
  force_restart = $false
}
Start-OrReuseWebsite $desiredStatus
$status = Get-Json "$localBase/api/integrations/status"
if ($null -eq $status) { throw "Die lokale Integrationsstatus-Prüfung ist fehlgeschlagen." }

Write-Output "Zentrale lokale Plattformkonfiguration DPAPI-geschützt gespeichert."
Write-Output "Website: $localBase"
Write-Output "Twitch: $($status.integrations.twitch)"
Write-Output "YouTube: $($status.integrations.youtube)"
Write-Output "TikTok: $($status.integrations.tiktok)"
Write-Output "Instagram: $($status.integrations.instagram)"
Write-Output "Discord: $([bool](-not [string]::IsNullOrWhiteSpace($discordGuildId)))"
Write-Output "Facebook: $($status.integrations.facebook) (Read-Adapter; Publishing/Streaming bleiben gesperrt)"
Write-Output "PlayStation: $($status.integrations.playstation)"
Write-Output "Launcher: $($status.integrations.launcher)"
Write-Output "OBS read-only: $($status.integrations.obs)"
Write-Output "E-Mail: $($status.integrations.email)"
Write-Output "Datenbank: $($status.integrations.database)"
Write-Output "Publishing, Streaming, EventSub, Discord-OAuth und OBS-Schreibzugriff bleiben deaktiviert."
if ($ShowMobileLanPreparation) {
  Write-Output "Mobile LAN bleibt deaktiviert; keine Firewall- oder Bindungsänderung wurde vorgenommen."
  Write-Output "Persönlicher Schritt: lokale IPv4-Adresse ermitteln und Website nur nach gesonderter Zustimmung mit HOST=0.0.0.0 testen."
}
Write-Output "OAuth wurde nicht gestartet. Jede Provider-Autorisierung bleibt ein separater, ausdrücklicher Browser-Schritt."
if (-not $NoBrowser) { try { Start-Process "$localBase/pages/integrations.html" } catch { Write-Output "Browser konnte nicht automatisch geöffnet werden; die URL wurde ausgegeben." } }

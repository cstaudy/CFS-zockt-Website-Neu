[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runtimeRoot = Join-Path $env:TEMP "cfs-zockt-pg18-local-14-9-runtime"
$configFile = Join-Path $runtimeRoot "twitch-local-config.xml"
$stateFile = Join-Path $runtimeRoot "runtime-state.json"
$dbPasswordFile = Join-Path $runtimeRoot "initdb-password.txt"
$serverOut = Join-Path $runtimeRoot "website.stdout.log"
$serverErr = Join-Path $runtimeRoot "website.stderr.log"
$webPort = 10001
$pgPort = 64549
$callback = "http://localhost:$webPort/auth/twitch/callback"

if (-not (Test-Path -LiteralPath $runtimeRoot -PathType Container)) {
  throw "Lokales Runtime-Verzeichnis fehlt: $runtimeRoot"
}
if (-not (Test-Path -LiteralPath $dbPasswordFile -PathType Leaf)) {
  throw "Lokales PostgreSQL-Passwort fehlt: $dbPasswordFile"
}

function Read-DpapiValue([object]$value) {
  if ($null -eq $value) { return "" }
  $credential = [System.Net.NetworkCredential]::new("", [System.Security.SecureString]$value)
  return $credential.Password
}

function New-LocalKey {
  return ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N"))
}

$stored = $null
if (Test-Path -LiteralPath $configFile -PathType Leaf) {
  $stored = Import-Clixml -LiteralPath $configFile
}
$storedClientId = Read-DpapiValue $stored.ClientId
$storedClientSecret = Read-DpapiValue $stored.ClientSecret
$storedSessionSecret = Read-DpapiValue $stored.SessionSecret
$storedProviderTokenKey = Read-DpapiValue $stored.ProviderTokenKey

$clientIdSecure = Read-Host "Twitch Client-ID eingeben (Eingabe bleibt verborgen; Enter nutzt den lokalen gespeicherten Wert)" -AsSecureString
$clientSecretSecure = Read-Host "Twitch Client-Secret eingeben (Eingabe bleibt verborgen; Enter nutzt den lokalen gespeicherten Wert)" -AsSecureString
$clientId = Read-DpapiValue $clientIdSecure
$clientSecret = Read-DpapiValue $clientSecretSecure
if (-not $clientId) { $clientId = $storedClientId }
if (-not $clientSecret) { $clientSecret = $storedClientSecret }
if ($clientId -notmatch '^[A-Za-z0-9]{10,80}$') { throw "Die Twitch Client-ID hat nicht das erwartete Format." }
if ([string]::IsNullOrWhiteSpace($clientSecret)) { throw "Ein Twitch Client-Secret wurde nicht eingegeben." }

$sessionSecret = if ($storedSessionSecret.Length -ge 32) { $storedSessionSecret } elseif ($env:SESSION_SECRET.Length -ge 32) { $env:SESSION_SECRET } else { New-LocalKey }
$providerTokenKey = if ($storedProviderTokenKey.Length -ge 32) { $storedProviderTokenKey } elseif ($env:PROVIDER_TOKEN_KEY.Length -ge 32) { $env:PROVIDER_TOKEN_KEY } else { New-LocalKey }

[pscustomobject]@{
  Version = 1
  ClientId = (ConvertTo-SecureString $clientId -AsPlainText -Force)
  ClientSecret = (ConvertTo-SecureString $clientSecret -AsPlainText -Force)
  SessionSecret = (ConvertTo-SecureString $sessionSecret -AsPlainText -Force)
  ProviderTokenKey = (ConvertTo-SecureString $providerTokenKey -AsPlainText -Force)
  Callback = $callback
} | Export-Clixml -LiteralPath $configFile -Force

$dbPassword = (Get-Content -LiteralPath $dbPasswordFile -Raw).Trim()
$env:DATABASE_URL = "postgresql://cfs_local_14_9:$dbPassword@127.0.0.1:$pgPort/postgres"
$env:DATABASE_SSL = "false"
$env:CFS_CI_DATABASE_ACCEPTANCE = "yes"
$env:CFS_CI_ADMIN_EMAILS = "admin-14-9@example.test"
$env:SESSION_SECRET = $sessionSecret
$env:PROVIDER_TOKEN_KEY = $providerTokenKey
$env:TWITCH_CLIENT_ID = $clientId
$env:TWITCH_CLIENT_SECRET = $clientSecret
$env:TWITCH_REDIRECT_URI = $callback
$env:TWITCH_EVENTSUB_SECRET = ""
$env:TWITCH_EVENTSUB_INGESTION_ENABLED = "false"
$env:TWITCH_EVENTSUB_CHAT_RETENTION_DAYS = "7"
$env:APP_BASE_URL = "http://localhost:$webPort"
$env:HOST = "127.0.0.1"
$env:PORT = "$webPort"
$env:NODE_ENV = "development"
$env:MIGRATION_BASELINE_ON_START = "no"
$env:ASSET_UPLOAD_ROOT = Join-Path $runtimeRoot "uploads"
$env:ASSET_STORAGE_PROVIDER = "local"
$env:DISCORD_WIDGET_ENABLED = "true"

$state = $null
if (Test-Path -LiteralPath $stateFile -PathType Leaf) { $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json }
if ($null -ne $state -and $state.server_pid) { Stop-Process -Id ([int]$state.server_pid) -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 500 }

$server = Start-Process -FilePath "node.exe" -ArgumentList "scripts/start.js" -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $serverOut -RedirectStandardError $serverErr
$ready = $false
for ($attempt = 0; $attempt -lt 80; $attempt++) {
  try {
    $health = Invoke-RestMethod -Uri "http://localhost:$webPort/api/ready" -TimeoutSec 2
    if ($health.ok -eq $true) { $ready = $true; break }
  } catch { Start-Sleep -Milliseconds 250 }
}
if (-not $ready) { throw "Lokale Website wurde nicht bereit; siehe lokale Logdatei $serverErr" }

@{
  server_pid = $server.Id; postgres_port = $pgPort; web_port = $webPort;
  host = "localhost"; callback = $callback; runtime_root = $runtimeRoot;
  data_dir = Join-Path $runtimeRoot "data"; generated_at = (Get-Date).ToUniversalTime().ToString("o")
} | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding UTF8

$status = Invoke-RestMethod -Uri "http://localhost:$webPort/api/integrations/status" -TimeoutSec 5
Write-Output "Lokale Twitch-Konfiguration verschlüsselt unter %TEMP% gespeichert."
Write-Output "Website: http://localhost:$webPort"
Write-Output "Callback: $callback"
Write-Output "Twitch konfiguriert: $($status.integrations.twitch)"
Write-Output "OAuth wurde noch nicht gestartet. Für den nächsten Schritt ist die ausdrückliche Zustimmung erforderlich."

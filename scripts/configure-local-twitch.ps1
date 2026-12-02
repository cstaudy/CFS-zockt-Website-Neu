[CmdletBinding()]
param()

$central = Join-Path $PSScriptRoot "configure-local-platforms.ps1"
if (-not (Test-Path -LiteralPath $central -PathType Leaf)) { throw "Zentraler Einrichtungsassistent fehlt: $central" }
Write-Output "Kompatibilitätsaufruf: Verwende künftig scripts/configure-local-platforms.ps1."
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $central -Platforms Twitch
exit $LASTEXITCODE

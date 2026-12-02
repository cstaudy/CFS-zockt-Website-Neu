$ErrorActionPreference = 'Stop'
$scriptRoot = (Resolve-Path (Join-Path $PSScriptRoot '.')).Path
$failures = @()

foreach ($file in (Get-ChildItem -LiteralPath $scriptRoot -Filter '*.ps1' | Sort-Object Name)) {
  $tokens = $null
  $errors = $null
  [System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$tokens, [ref]$errors) | Out-Null
  if ($errors.Count -gt 0) {
    $failures += $file.Name
    $errors | ForEach-Object { Write-Error ("$($file.Name): $($_.Message)") }
  }
}

if ($failures.Count -gt 0) { throw "PowerShell 5.1 parser failed: $($failures -join ', ')" }
Write-Output "PowerShell 5.1 parser: PASS ($((Get-ChildItem -LiteralPath $scriptRoot -Filter '*.ps1').Count) scripts)"

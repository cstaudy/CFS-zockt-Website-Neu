$ErrorActionPreference = 'Stop'
$scriptRoot = (Resolve-Path (Join-Path $PSScriptRoot '.')).Path
$failures = @()

foreach ($file in (Get-ChildItem -LiteralPath $scriptRoot -Filter '*.ps1' | Sort-Object Name)) {
  $tokens = $null
  $errors = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$tokens, [ref]$errors)
  if ($errors.Count -gt 0) {
    $failures += $file.Name
    $errors | ForEach-Object { Write-Error ("$($file.Name): $($_.Message)") }
  }
  $pidWrites = $ast.FindAll({
      param($node)
      if ($node -is [System.Management.Automation.Language.AssignmentStatementAst]) {
        return $node.Left.Extent.Text -imatch '^\$pid$'
      }
      if ($node -is [System.Management.Automation.Language.ParameterAst]) {
        return $node.Name.VariablePath.UserPath -ieq 'pid'
      }
      return $false
    }, $true)
  if ($pidWrites.Count -gt 0) {
    $failures += $file.Name
    $pidWrites | ForEach-Object { Write-Error ("$($file.Name): exakte Schreib-/Parameterverwendung von `$PID ist nicht zulässig bei $($_.Extent.Text)") }
  }
}

if ($failures.Count -gt 0) { throw "PowerShell 5.1 parser failed: $($failures -join ', ')" }
Write-Output "PowerShell 5.1 parser: PASS ($((Get-ChildItem -LiteralPath $scriptRoot -Filter '*.ps1').Count) scripts)"

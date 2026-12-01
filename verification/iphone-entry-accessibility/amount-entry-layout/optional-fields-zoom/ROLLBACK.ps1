param([Parameter(Mandatory=$true)][string]$TargetRoot)
$ErrorActionPreference = 'Stop'
$baseline = Join-Path $PSScriptRoot 'BASELINE_FILE'
foreach($f in 'src\LedgerHome.tsx','src\style.css','tests\quick-entry-layout.test.mjs','tests\quick-entry-amount.test.mjs') {
  Copy-Item (Join-Path $baseline $f) (Join-Path $TargetRoot $f) -Force
}

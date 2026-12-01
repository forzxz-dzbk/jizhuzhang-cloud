param([Parameter(Mandatory=$true)][string]$TargetRoot)
$ErrorActionPreference = 'Stop'
$baseline = Join-Path $PSScriptRoot 'BASELINE_FILE'
Copy-Item (Join-Path $baseline 'LedgerHome.tsx') (Join-Path $TargetRoot 'src\LedgerHome.tsx') -Force
Copy-Item (Join-Path $baseline 'ledger-default-categories.test.mjs') (Join-Path $TargetRoot 'tests\ledger-default-categories.test.mjs') -Force

param([Parameter(Mandatory=$true)][string]$TargetRoot)
$ErrorActionPreference = 'Stop'
$baseline = Join-Path $PSScriptRoot 'BASELINE_FILE'
Copy-Item (Join-Path $baseline 'LedgerHome.tsx') (Join-Path $TargetRoot 'src\LedgerHome.tsx') -Force
Copy-Item (Join-Path $baseline 'style.css') (Join-Path $TargetRoot 'src\style.css') -Force
Copy-Item (Join-Path $baseline 'ledger-default-categories.test.mjs') (Join-Path $TargetRoot 'tests\ledger-default-categories.test.mjs') -Force
Remove-Item (Join-Path $TargetRoot 'src\quick-entry-amount.mjs') -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $TargetRoot 'src\quick-entry-amount.d.mts') -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $TargetRoot 'tests\quick-entry-amount.test.mjs') -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $TargetRoot 'tests\quick-entry-layout.test.mjs') -Force -ErrorAction SilentlyContinue
